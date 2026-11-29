import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Users,
  Calendar,
  Receipt,
  Search,
  ChevronRight,
  Clock,
  AlertCircle,
  AlertTriangle,
  QrCode,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Avatar from '../../components/common/Avatar';
import { formatDate } from '../../utils/dateUtils';
import { getApiErrorMessage } from '../../services/api';
import {
  checkinService,
  resolveMember,
  formatMemberCode,
  CHECKIN_UPDATED_EVENT,
} from '../../services/checkinService';
import { bookingService } from '../../services/bookingService';
import { posService } from '../../services/posService';

const formatTime = (iso) => {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? '' : d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
};

const isToday = (iso) => {
  const d = new Date(iso);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
};

export const StaffDashboard = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [quickPhone, setQuickPhone] = useState('');
  const [checkInResult, setCheckInResult] = useState(null);
  const [checking, setChecking] = useState(false);

  const [todayCheckIns, setTodayCheckIns] = useState([]);
  const [recentRecords, setRecentRecords] = useState([]);
  const [memberStats, setMemberStats] = useState({ total: 0, active: 0, expired: 0 });
  const [todayBookings, setTodayBookings] = useState([]);
  const [bookingsForbidden, setBookingsForbidden] = useState(false);
  const [todayPosSales, setTodayPosSales] = useState(0);
  const [updatingBookingId, setUpdatingBookingId] = useState(null);

  const loadDashboardData = useCallback(async () => {
    const [todayRes, recentRes, membersRes, bookingsRes, posRes] = await Promise.allSettled([
      checkinService.getTodayCheckIns(),
      checkinService.getRecentCheckIns(6),
      checkinService.searchMembers(''),
      bookingService.getAdminBookings(),
      posService.getTodaySummary(),
    ]);

    if (todayRes.status === 'fulfilled') {
      setTodayCheckIns(Array.isArray(todayRes.value) ? todayRes.value : []);
    }
    if (recentRes.status === 'fulfilled') {
      setRecentRecords(Array.isArray(recentRes.value) ? recentRes.value : []);
    }
    if (membersRes.status === 'fulfilled') {
      const members = Array.isArray(membersRes.value) ? membersRes.value : [];
      setMemberStats({
        total: members.length,
        active: members.filter((m) => String(m.status).toUpperCase() === 'ACTIVE').length,
        expired: members.filter((m) => String(m.status).toUpperCase() === 'EXPIRED').length,
      });
    }

    if (bookingsRes.status === 'fulfilled') {
      setBookingsForbidden(false);
      const all = Array.isArray(bookingsRes.value) ? bookingsRes.value : [];
      const pendingOrToday = all
        .filter((b) => isToday(b.bookingDateTime) || b.status === 'PENDING')
        .sort((a, b) => new Date(a.bookingDateTime) - new Date(b.bookingDateTime));
      setTodayBookings(pendingOrToday);
    } else if (bookingsRes.reason?.response?.status === 403) {
      setBookingsForbidden(true);
      setTodayBookings([]);
    }

    if (posRes.status === 'fulfilled') {
      setTodayPosSales(Number(posRes.value?.todaySalesCount) || 0);
    }
  }, []);

  useEffect(() => {
    loadDashboardData();
    const onUpdate = () => loadDashboardData();
    window.addEventListener(CHECKIN_UPDATED_EVENT, onUpdate);
    return () => {
      window.removeEventListener(CHECKIN_UPDATED_EVENT, onUpdate);
    };
  }, [loadDashboardData]);

  const todayCount = todayCheckIns.length;
  const recentCheckIns = recentRecords.map((r) => ({
    id: r.id,
    name: r.fullName,
    time: isToday(r.checkedInAt)
      ? formatTime(r.checkedInAt)
      : `${formatTime(r.checkedInAt)} ${formatDate(r.checkedInAt)}`,
    package: r.packageTitle || 'No package',
    status: r.status || 'VALID',
    avatarUrl: r.avatarUrl,
    method: r.method,
  }));

  const pendingBookingsCount = todayBookings.filter((b) => b.status === 'PENDING').length;

  const handleQuickCheckIn = async (e) => {
    e.preventDefault();
    if (!quickPhone || checking) return;
    setChecking(true);
    try {
      const resolved = await resolveMember(quickPhone);

      if (resolved.status === 'VALID') {
        const res = await checkinService.recordCheckIn(resolved, {
          method: /^(FITLIFE|FL)\s*[:\-_/]?\s*\d+$/i.test(quickPhone.trim()) ? 'SCANNER' : 'MANUAL',
          staffName: user?.fullName || '',
        });
        const base = {
          name: resolved.member.fullName,
          memberCode: resolved.member.memberCode || formatMemberCode(resolved.member.id),
          package: resolved.enrollment?.packageTitle,
          expiryDate: resolved.enrollment?.endDate,
          remainingDays: resolved.remainingDays,
        };
        if (res.duplicate) {
          setCheckInResult({
            ...base,
            success: true,
            duplicate: true,
            previousTime: formatTime(res.record?.checkedInAt),
            message: res.message,
          });
          showToast(res.message || `${base.name} checked in within the last 2 hours.`, 'warning');
          setQuickPhone('');
        } else if (res.phoneNotVerified) {
          setCheckInResult({
            ...base,
            success: false,
            phoneNotVerified: true,
            message:
              res.message ||
              'This member’s phone isn’t verified. Go to the Check-in page to verify it before letting them in.',
          });
          showToast(res.message || 'Member’s phone isn’t verified — can’t check in.', 'warning');
        } else {
          setCheckInResult({ ...base, success: true });
          showToast('Checked in. Let the member in.', 'success');
          loadDashboardData();
          setQuickPhone('');
        }
      } else {
        const messages = {
          EXPIRED: `Package of ${resolved.member?.fullName || 'member'} has expired${
            resolved.enrollment?.endDate ? ` (${formatDate(resolved.enrollment.endDate)})` : ''
          }!`,
          NO_PACKAGE: `${resolved.member?.fullName || 'Member'} has no package.`,
          LOCKED: 'This member account is locked.',
          INVALID: 'Invalid QR code or search term.',
        };
        setCheckInResult({
          success: false,
          message: messages[resolved.status] || 'Member not found in the system.',
        });
        showToast('Can’t check in this member', 'error');
      }
    } catch (err) {
      console.error(err);
      const msg = getApiErrorMessage(err, 'Something went wrong looking up or checking in the member.');
      setCheckInResult({ success: false, message: msg });
      showToast(msg, 'error');
    } finally {
      setChecking(false);
    }
  };

  const handleConfirmBooking = async (id) => {
    setUpdatingBookingId(id);
    try {
      const updated = await bookingService.updateBookingStatus(id, 'CONFIRMED');
      setTodayBookings((prev) =>
        prev.map((b) => (b.id === id ? { ...b, ...(updated || {}), status: 'CONFIRMED' } : b))
      );
      showToast(`Approved booking #${id} .`, 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err, `Couldn’t approve booking #${id}.`), 'error');
    } finally {
      setUpdatingBookingId(null);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* 1. Header Banner */}
      <div className="mb-1">

        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="relative shrink-0">
              <Avatar
                name={user?.fullName || 'Front desk staff'}
                src={user?.avatarUrl}
                role={user?.role || 'ROLE_STAFF'}
                size="lg"
                className="ring-2 ring-amber-400/60 shadow-md"
              />
              <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-brand-500 border-2 border-zinc-950 flex items-center justify-center">
                <span className="w-1.5 h-1.5 rounded-full bg-white" />
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-xs font-bold uppercase tracking-wider">
                  Front desk operations
                </span>
                <span className="text-brand-700 text-xs font-semibold flex items-center gap-1.5 bg-brand-50 px-2.5 py-0.5 rounded-full border border-brand-200">
                  <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                  On shift
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-semibold text-zinc-900 tracking-tight leading-tight">
                Hello,{' '}
                <span className="text-brand-700">
                  {user?.fullName || 'FitLife front desk'}
                </span>
              </h2>
              <p className="text-xs sm:text-sm text-zinc-600 max-w-xl leading-relaxed">
                Today the system has recorded {todayCount} member check-ins. Scan a member’s QR code or issue a POS invoice below.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 w-full sm:w-auto">
            <Link to="/staff/check-in" className="flex-1 sm:flex-none">
              <button className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-brand-500 text-zinc-950 font-bold text-xs shadow-md hover:scale-102 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer select-none">
                <CheckCircle2 className="w-4 h-4" />
                <span>Member check-in</span>
              </button>
            </Link>
            <Link to="/staff/pos" className="flex-1 sm:flex-none">
              <button className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-white hover:bg-zinc-50 text-zinc-900 font-semibold text-xs border border-zinc-200 hover:scale-102 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer select-none">
                <Receipt className="w-4 h-4" />
                <span>Point of sale (POS)</span>
              </button>
            </Link>
          </div>
        </div>
      </div>

      {/* 2. Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Lượt Check-in */}
        <div className="p-4 sm:p-5 rounded-2xl bg-zinc-50 border border-green-200/90 shadow-2xs hover:shadow-card transition-all flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-bold text-brand-700 uppercase tracking-wider">Check-ins today</span>
              <div className="w-7 h-7 rounded-lg bg-brand-500 text-ink flex items-center justify-center shadow-xs shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-3xl font-extrabold text-zinc-900 tracking-tight">
              {todayCount} <span className="text-xs font-normal text-zinc-500">uses left</span>
            </div>
          </div>
          <div className="text-xs text-brand-700 font-semibold mt-3 pt-2.5 border-t border-green-100 flex items-center justify-between">
            <span>QR / manual</span>
            <span className="text-xs px-1.5 py-0.2 rounded bg-green-100 text-green-800 font-bold">Live</span>
          </div>
        </div>

        {/* Hội viên còn hiệu lực */}
        <div className="p-4 sm:p-5 rounded-2xl bg-zinc-50 border border-sky-200/90 shadow-2xs hover:shadow-card transition-all flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-bold text-sky-800 uppercase tracking-wider">Active members</span>
              <div className="w-7 h-7 rounded-lg bg-sky-600 text-white flex items-center justify-center shadow-xs shrink-0">
                <Users className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-3xl font-extrabold text-zinc-900 tracking-tight">
              {memberStats.active}{' '}
              <span className="text-xs font-normal text-zinc-500">/ {memberStats.total} HV</span>
            </div>
          </div>
          <div className="text-xs text-sky-700 font-semibold mt-3 pt-2.5 border-t border-sky-100 flex items-center justify-between">
            <span>{memberStats.expired} expired cards</span>
            <Link to="/staff/lookup" className="text-xs px-1.5 py-0.2 rounded bg-sky-100 text-sky-800 font-bold hover:underline">
              Lookup
            </Link>
          </div>
        </div>

        {/* Lịch PT Cần Duyệt */}
        <div className="p-4 sm:p-5 rounded-2xl bg-zinc-50 border border-amber-200/90 shadow-2xs hover:shadow-card transition-all flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-bold text-amber-800 uppercase tracking-wider">PT bookings to review</span>
              <div className="w-7 h-7 rounded-lg bg-amber-500 text-white flex items-center justify-center shadow-xs shrink-0">
                <Clock className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-3xl font-extrabold text-zinc-900 tracking-tight">
              {bookingsForbidden ? '—' : pendingBookingsCount}{' '}
              <span className="text-xs font-normal text-zinc-500">ca</span>
            </div>
          </div>
          <div className="text-xs text-amber-700 font-semibold mt-3 pt-2.5 border-t border-amber-100 flex items-center justify-between">
            <span>{bookingsForbidden ? 'Requires admin API access' : 'Confirm soon'}</span>
            <span className="text-xs px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 font-bold">
              {bookingsForbidden ? '403' : 'PT'}
            </span>
          </div>
        </div>

        {/* Thao tác nhanh Quầy POS */}
        <Link
          to="/staff/pos"
          className="p-4 sm:p-5 rounded-2xl bg-zinc-50 border border-zinc-200/90 shadow-2xs hover:shadow-card transition-all flex flex-col justify-between group"
        >
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-bold text-zinc-800 uppercase tracking-wider">Tickets &amp; packages (POS)</span>
              <div className="w-7 h-7 rounded-lg bg-ink text-white flex items-center justify-center shadow-xs shrink-0">
                <Receipt className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-lg sm:text-xl font-extrabold text-zinc-900 tracking-tight group-hover:text-zinc-700 transition-colors">
              Open the till
            </div>
            <p className="text-xs font-semibold text-zinc-700 mt-1">
              Today: <strong>{todayPosSales}</strong> sign-ups
            </p>
          </div>
          <div className="text-xs text-zinc-700 font-semibold mt-3 pt-2.5 border-t border-zinc-100 flex items-center justify-between">
            <span>Cash &amp; VietQR SePay</span>
            <span className="text-xs px-1.5 py-0.2 rounded bg-zinc-100 text-zinc-800 font-bold">POS →</span>
          </div>
        </Link>
      </div>

      {/* 3. Main Grid (7 : 5 Ratio) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Quick Check-in & Recent Access List */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white rounded-2xl p-5 border border-zinc-200/80 shadow-2xs hover:shadow-card transition-all space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-green-50 text-green-700 flex items-center justify-center font-bold">
                  <QrCode className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-zinc-900">Quick scan / check-in</h3>
                  <p className="text-xs text-zinc-500">Check validity and package expiry directly from the server</p>
                </div>
              </div>
              <span className="text-xs font-semibold text-zinc-500">QR, FL-ID, phone or email</span>
            </div>

            <form onSubmit={handleQuickCheckIn} className="flex flex-col sm:flex-row gap-2.5">
              <div className="flex-1">
                <Input
                  placeholder="FITLIFE:7, FL-00007, phone or email..."
                  value={quickPhone}
                  onChange={(e) => setQuickPhone(e.target.value)}
                  icon={Search}
                  autoComplete="off"
                  required
                />
              </div>
              <Button type="submit" variant="primary" className="shrink-0 font-bold" disabled={checking}>
                {checking ? 'Checking...' : 'Check & let in'}
              </Button>
            </form>

            {/* Check-in feedback result */}
            {checkInResult && (
              <div
                className={`p-4 rounded-xl border transition-all text-xs ${
                  checkInResult.success
                    ? checkInResult.duplicate
                      ? 'bg-amber-50/80 border-amber-300 text-amber-950'
                      : 'bg-green-50/80 border-green-300 text-green-950'
                    : 'bg-rose-50/80 border-rose-300 text-rose-950'
                }`}
              >
                {checkInResult.success ? (
                  <div className="space-y-1">
                    {checkInResult.duplicate ? (
                      <div className="flex items-center gap-2 font-bold text-sm text-amber-800">
                        <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
                        <span>
                          {checkInResult.message ||
                            `Checked in${checkInResult.previousTime ? ` at ${checkInResult.previousTime}` : ''} — not recorded twice`}
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 font-bold text-sm text-brand-700">
                        <CheckCircle2 className="w-4 h-4 shrink-0 text-brand-600" /> Check-in VALID!
                      </div>
                    )}
                    <p className="font-extrabold text-zinc-900">
                      {checkInResult.name} ({checkInResult.memberCode})
                    </p>
                    <p className="text-zinc-600">{checkInResult.package}</p>
                    {checkInResult.expiryDate && (
                      <p className="text-zinc-500 font-medium">
                        Valid until:{' '}
                        <span className="font-bold text-brand-700">{formatDate(checkInResult.expiryDate)}</span>{' '}
                        {checkInResult.remainingDays !== null && checkInResult.remainingDays !== undefined
                          ? `( ${checkInResult.remainingDays} days left)`
                          : ''}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 font-semibold text-rose-800">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                    <span>{checkInResult.message}</span>
                  </div>
                )}
              </div>
            )}

            {/* Recent Check-ins Table */}
            <div className="pt-2">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-zinc-600 uppercase tracking-wider">
                  Latest check-ins
                </span>
                <span className="text-xs text-zinc-500">Live data from the system</span>
              </div>

              {recentCheckIns.length === 0 ? (
                <div className="py-6 text-center text-xs text-zinc-500 border border-dashed border-zinc-200 rounded-xl">
                  No check-ins recorded yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <tbody className="divide-y divide-zinc-100 text-zinc-700">
                      {recentCheckIns.map((item, idx) => (
                        <tr key={item.id || idx} className="hover:bg-zinc-50/70 transition-colors">
                          <td className="py-2.5 font-bold text-zinc-900 whitespace-nowrap">
                            <span className="inline-flex items-center gap-2">
                              <Avatar name={item.name} src={item.avatarUrl} size="xs" />
                              {item.name}
                            </span>
                          </td>
                          <td className="py-2.5 text-zinc-500 whitespace-nowrap">{item.package}</td>
                          <td className="py-2.5 text-zinc-500 whitespace-nowrap">{item.time}</td>
                          <td className="py-2.5 text-right whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-green-50 text-green-700 border border-green-200">
                              {item.status === 'VALID' ? 'VALID' : item.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: PT Bookings Needing Approval & Quick Lookup */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-2xl p-5 border border-zinc-200/80 shadow-2xs hover:shadow-card transition-all space-y-3">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center font-bold">
                  <Calendar className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-zinc-900">PT bookings to schedule</h3>
                  <p className="text-xs text-zinc-500">Confirm sessions for members</p>
                </div>
              </div>
              <Link
                to="/staff/bookings"
                className="text-xs font-semibold text-brand-700 hover:text-brand-700 flex items-center gap-1 transition-colors"
              >
                All <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {bookingsForbidden ? (
              <div className="p-4 rounded-xl bg-amber-50/80 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-bold">No access to the gym-wide PT booking API</p>
                  <p className="text-amber-800 leading-relaxed">
                    Endpoint <code className="font-mono">/api/admin/bookings</code> is currently restricted to <code className="font-mono">ROLE_ADMIN</code> in the backend. Sign in as Admin or grant access to <code className="font-mono">ROLE_STAFF</code> to approve bookings here.
                  </p>
                </div>
              </div>
            ) : todayBookings.length === 0 ? (
              <div className="py-6 text-center text-xs text-zinc-500 border border-dashed border-zinc-200 rounded-xl">
                No PT bookings today or awaiting approval.
              </div>
            ) : (
              <div className="divide-y divide-zinc-100">
                {todayBookings.slice(0, 6).map((b) => (
                  <div key={b.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-xs font-bold text-zinc-900 truncate">{b.userName || `Member #${b.userId}`}</p>
                      <p className="text-xs text-zinc-500 truncate">
                        HLV: <span className="font-semibold text-zinc-700">{b.trainerName || '—'}</span> •{' '}
                        {formatDate(b.bookingDateTime)} {formatTime(b.bookingDateTime)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Badge size="sm" status={b.status}>{b.status}</Badge>
                      {b.status === 'PENDING' && (
                        <Button
                          variant="emerald"
                          size="sm"
                          disabled={updatingBookingId === b.id}
                          onClick={() => handleConfirmBooking(b.id)}
                          className="font-bold shadow-xs"
                        >
                          Approve
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick Lookup Card */}
          <div className="bg-white rounded-2xl p-5 border border-zinc-200/80 shadow-2xs hover:shadow-card transition-all space-y-2.5">
            <h3 className="text-xs font-bold text-zinc-900 uppercase tracking-wider border-b border-zinc-100 pb-2">
              Urgent member lookup
            </h3>
            <p className="text-xs text-zinc-500 leading-relaxed">
              Member forgot their card, or need to check package expiry, days left and contact info?
            </p>
            <Link to="/staff/lookup" className="block pt-1">
              <Button variant="secondary" size="sm" className="w-full font-semibold hover:border-zinc-400">
                <Search className="w-4 h-4 shrink-0" />
                <span>Open lookup</span>
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StaffDashboard;
