import { packageService } from './packageService';
import { bookingService } from './bookingService';
import { formatDate } from '../utils/dateUtils';

/**
 * Reminder service (client) — builds "upcoming session" & "package renewal" reminders
 * from real enrollment / booking data, relative to the current time.
 *
 * Reminder shape:
 * { id, type: 'PACKAGE' | 'BOOKING', severity: 'info' | 'warning' | 'danger',
 *   title, message, link, linkLabel, date }
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const PACKAGE_WARNING_DAYS = 7;
const BOOKING_WINDOW_HOURS = 48;
export const REMINDERS_CHANGED_EVENT = 'fitlife:reminders-changed';

const SEVERITY_ORDER = { danger: 0, warning: 1, info: 2 };

// ---------- helpers ----------

const getStoredUser = () => {
  try {
    const raw = sessionStorage.getItem('user') || localStorage.getItem('user');
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
};

const resolveUser = (user) => user || getStoredUser();

const dismissKey = (user) => `fitlife_dismissed_reminders_${user?.id ?? user?.email ?? 'guest'}`;

/** Parse 'YYYY-MM-DD', ISO strings, Spring LocalDate(Time) arrays or Date objects as LOCAL time. */
const toDate = (value) => {
  if (!value) return null;
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value;
  if (Array.isArray(value)) {
    const [y, m = 1, d = 1, hh = 0, mm = 0, ss = 0] = value;
    return new Date(y, m - 1, d, hh, mm, ss);
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
    if (dateOnly) {
      return new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]));
    }
  }
  const d = new Date(value);
  return isNaN(d.getTime()) ? null : d;
};

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

const dayDiff = (from, to) => Math.round((startOfDay(to) - startOfDay(from)) / DAY_MS);

const pad = (n) => String(n).padStart(2, '0');

const formatTimeDate = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())} ${formatDate(d)}`;

const relativeDayLabel = (now, d) => {
  const diff = dayDiff(now, d);
  if (diff === 0) return 'workout';
  if (diff === 1) return 'tomorrow';
  if (diff === 2) return 'the day after tomorrow';
  return null;
};

/** Keep only records that belong to the current user (when the record exposes ownership info). */
const belongsToUser = (record, user) => {
  if (!user) return true;
  const recordEmail = record.userEmail || record.email;
  if (recordEmail && user.email) {
    return String(recordEmail).toLowerCase() === String(user.email).toLowerCase();
  }
  if (record.userId != null && user.id != null) {
    return Number(record.userId) === Number(user.id);
  }
  return true;
};

/** 'Standard Gym' → 'Package Standard Gym'; avoids 'Package Package ...' when the title already starts with 'Package' (or legacy Vietnamese 'Gói'). */
const packageLabel = (e) => {
  const raw = String(e.packageTitle || e.title || '').trim();
  if (!raw) return 'Packages';
  return /^(gói|package)\s/i.test(raw) ? raw : `Package ${raw}`;
};

// ---------- builders ----------

export const buildPackageReminders = (enrollments = [], now = new Date()) => {
  const reminders = [];
  const valid = enrollments.filter((e) => e && e.status !== 'CANCELLED' && toDate(e.endDate));

  const active = valid.filter((e) => e.status === 'ACTIVE' && dayDiff(now, toDate(e.endDate)) >= 0);

  active.forEach((e) => {
    const end = toDate(e.endDate);
    const daysLeft = dayDiff(now, end);
    const enrollmentId = e.enrollmentId ?? e.id ?? e.packageId;
    const title = packageLabel(e);

    if (daysLeft === 0) {
      reminders.push({
        id: `pkg-today-${enrollmentId}-${formatDate(end)}`,
        type: 'PACKAGE',
        severity: 'danger',
        title: 'Package expires today',
        message: `${title} expires today (${formatDate(end)}). Renew now to keep training without a break.`,
        link: '/packages',
        linkLabel: 'Renew now',
        date: end.toISOString(),
      });
    } else if (daysLeft <= PACKAGE_WARNING_DAYS) {
      reminders.push({
        id: `pkg-expiring-${enrollmentId}-${formatDate(end)}`,
        type: 'PACKAGE',
        severity: 'warning',
        title: 'Package expiring soon',
        message: `${title} expires in ${daysLeft} days (${formatDate(end)}).`,
        link: '/packages',
        linkLabel: 'Renew',
        date: end.toISOString(),
      });
    }
  });

  // Expired: no active package left and the most recent one has expired
  if (active.length === 0 && valid.length > 0) {
    const latest = [...valid].sort((a, b) => toDate(b.endDate) - toDate(a.endDate))[0];
    const end = toDate(latest.endDate);
    const isExpired = latest.status === 'EXPIRED' || dayDiff(now, end) < 0;
    if (isExpired) {
      const enrollmentId = latest.enrollmentId ?? latest.id ?? latest.packageId;
      const title = packageLabel(latest);
      reminders.push({
        id: `pkg-expired-${enrollmentId}-${formatDate(end)}`,
        type: 'PACKAGE',
        severity: 'danger',
        title: 'Package expired',
        message: `${title} expired on ${formatDate(end)}. Renew or buy a new package to keep training.`,
        link: '/packages',
        linkLabel: 'Renew package',
        date: end.toISOString(),
      });
    }
  }

  return reminders;
};

export const buildBookingReminders = (bookings = [], now = new Date()) => {
  const windowEnd = now.getTime() + BOOKING_WINDOW_HOURS * 60 * 60 * 1000;

  return bookings
    .filter((b) => b && (b.status === 'CONFIRMED' || b.status === 'PENDING'))
    .map((b) => ({ booking: b, at: toDate(b.bookingDateTime) }))
    .filter(({ at }) => at && at.getTime() > now.getTime() && at.getTime() <= windowEnd)
    .sort((a, b) => a.at - b.at)
    .map(({ booking, at }) => {
      const pending = booking.status === 'PENDING';
      const rel = relativeDayLabel(now, at);
      const trainer = booking.trainerName || 'personal';
      return {
        id: `booking-${booking.id ?? at.getTime()}-${at.getTime()}-${booking.status}`,
        type: 'BOOKING',
        severity: pending ? 'warning' : 'info',
        title: pending ? 'Upcoming PT session (awaiting confirmation)' : 'PT session coming up',
        message:
          `Session with ${trainer} at ${formatTimeDate(at)}${rel ? ` (${rel})` : ''}.` +
          (pending ? ' The booking is still awaiting the trainer’s confirmation.' : ' Arrive 10 minutes early to warm up.'),
        link: '/client/my-bookings',
        linkLabel: 'View booking',
        date: at.toISOString(),
      };
    });
};

// ---------- dismissals ----------

export const getDismissedIds = (user) => {
  try {
    const raw = localStorage.getItem(dismissKey(resolveUser(user)));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
};

const notifyChanged = () => {
  try {
    window.dispatchEvent(new Event(REMINDERS_CHANGED_EVENT));
  } catch (e) {}
};

// ---------- public API ----------

export const reminderService = {
  /**
   * Returns active (non-dismissed) reminders for the logged-in client,
   * sorted by severity (danger → warning → info) then by date.
   */
  getReminders: async (user, { includeDismissed = false } = {}) => {
    const currentUser = resolveUser(user);
    if (!currentUser || (currentUser.role && currentUser.role !== 'ROLE_CLIENT')) return [];

    const now = new Date();
    const [enrollments, bookings] = await Promise.all([
      packageService.getMyEnrollments().catch(() => []),
      bookingService.getMyBookings().catch(() => []),
    ]);

    const myEnrollments = (Array.isArray(enrollments) ? enrollments : []).filter((e) => belongsToUser(e, currentUser));
    const myBookings = (Array.isArray(bookings) ? bookings : []).filter((b) => belongsToUser(b, currentUser));

    const all = [...buildPackageReminders(myEnrollments, now), ...buildBookingReminders(myBookings, now)];
    const dismissed = new Set(getDismissedIds(currentUser));

    return all
      .filter((r) => includeDismissed || !dismissed.has(r.id))
      .sort(
        (a, b) =>
          SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] ||
          new Date(a.date) - new Date(b.date)
      );
  },

  dismissReminder: (id, user) => {
    const currentUser = resolveUser(user);
    const ids = getDismissedIds(currentUser);
    if (!ids.includes(id)) {
      // keep at most the 200 most recent ids
      const next = [...ids, id].slice(-200);
      try {
        localStorage.setItem(dismissKey(currentUser), JSON.stringify(next));
      } catch (e) {}
    }
    notifyChanged();
  },

  clearDismissed: (user) => {
    try {
      localStorage.removeItem(dismissKey(resolveUser(user)));
    } catch (e) {}
    notifyChanged();
  },

  /** Subscribe to dismiss/clear changes (same tab + other tabs). Returns an unsubscribe fn. */
  subscribe: (callback) => {
    const onStorage = (e) => {
      if (!e.key || e.key.startsWith('fitlife_dismissed_reminders_')) callback();
    };
    window.addEventListener(REMINDERS_CHANGED_EVENT, callback);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(REMINDERS_CHANGED_EVENT, callback);
      window.removeEventListener('storage', onStorage);
    };
  },
};

export default reminderService;
