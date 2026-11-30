import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, BellRing, CalendarClock, ArrowRight, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { reminderService } from '../../services/reminderService';

/** Visual config per severity — shared by banner, notifications page, etc. */
export const REMINDER_SEVERITY_STYLES = {
  danger: {
    container: 'bg-rose-50 border-rose-200 text-rose-900',
    icon: 'bg-rose-600 text-white',
    message: 'text-rose-800',
    action: 'bg-rose-600 hover:bg-rose-700 text-white',
    dismiss: 'text-rose-700 hover:text-rose-700 hover:bg-rose-100',
    label: 'Urgent',
    labelClass: 'bg-rose-100 text-rose-700 border-rose-200',
  },
  warning: {
    container: 'bg-amber-50 border-amber-200 text-amber-900',
    icon: 'bg-amber-500 text-white',
    message: 'text-amber-800',
    action: 'bg-amber-500 hover:bg-amber-600 text-white',
    dismiss: 'text-amber-700 hover:text-amber-700 hover:bg-amber-100',
    label: 'Heads-up',
    labelClass: 'bg-amber-100 text-amber-700 border-amber-200',
  },
  info: {
    container: 'bg-green-50 border-green-200 text-green-900',
    icon: 'bg-brand-500 text-ink',
    message: 'text-brand-700',
    action: 'bg-brand-500 hover:bg-brand-600 text-ink',
    dismiss: 'text-brand-700 hover:text-brand-700 hover:bg-green-100',
    label: 'Reminder',
    labelClass: 'bg-green-100 text-green-700 border-green-200',
  },
};

export const ReminderIcon = ({ reminder, className = 'w-4 h-4' }) => {
  if (reminder.type === 'BOOKING') return <CalendarClock className={className} />;
  if (reminder.severity === 'danger') return <AlertTriangle className={className} />;
  return <BellRing className={className} />;
};

/**
 * Loads reminders for the current client and keeps them in sync with dismissals.
 * `refreshKey` lets callers force a reload (e.g. on route change).
 */
export const useReminders = (refreshKey) => {
  const { user } = useAuth();
  const [reminders, setReminders] = useState([]);
  const [loading, setLoading] = useState(true);

  const isClient = user?.role === 'ROLE_CLIENT';

  const load = useCallback(async () => {
    if (!isClient) {
      setReminders([]);
      setLoading(false);
      return;
    }
    try {
      const list = await reminderService.getReminders(user);
      setReminders(list);
    } catch (e) {
      setReminders([]);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isClient, user?.id, user?.email]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  useEffect(() => reminderService.subscribe(load), [load]);

  const dismiss = useCallback(
    (id) => {
      setReminders((prev) => prev.filter((r) => r.id !== id));
      reminderService.dismissReminder(id, user);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user?.id, user?.email]
  );

  return { reminders, loading, dismiss, reload: load };
};

/**
 * Compact, colour-coded reminder list. Renders nothing when there are no reminders.
 */
export const ReminderBanner = ({ className = '', max = 3 }) => {
  const { reminders, dismiss } = useReminders();

  if (!reminders.length) return null;

  const visible = reminders.slice(0, max);
  const hiddenCount = reminders.length - visible.length;

  return (
    <div className={`space-y-2.5 ${className}`} role="region" aria-label="Reminders & renewals">
      {visible.map((r) => {
        const s = REMINDER_SEVERITY_STYLES[r.severity] || REMINDER_SEVERITY_STYLES.info;
        return (
          <div
            key={r.id}
            className={`flex flex-col sm:flex-row sm:items-center gap-3 px-4 py-3 rounded-2xl border shadow-2xs ${s.container}`}
          >
            <div className="flex items-start gap-3 flex-1 min-w-0">
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${s.icon}`}>
                <ReminderIcon reminder={r} />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold leading-snug">{r.title}</p>
                <p className={`text-xs mt-0.5 leading-relaxed ${s.message}`}>{r.message}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
              {r.link && (
                <Link
                  to={r.link}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${s.action}`}
                >
                  <span>{r.linkLabel || 'View details'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}
              <button
                type="button"
                onClick={() => dismiss(r.id)}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${s.dismiss}`}
                title="Hide reminders"
                aria-label="Hide reminders"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        );
      })}

      {hiddenCount > 0 && (
        <Link
          to="/client/notifications"
          className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline pl-1"
        >
          Show {hiddenCount} more reminders
          <ArrowRight className="w-3 h-3" />
        </Link>
      )}
    </div>
  );
};

export default ReminderBanner;
