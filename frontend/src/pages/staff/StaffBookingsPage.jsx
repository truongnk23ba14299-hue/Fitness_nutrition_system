import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Calendar, CheckCircle2, Plus, Search, Sparkles, Clock, Trash2, ShieldAlert, X } from 'lucide-react';
import { bookingService } from '../../services/bookingService';
import { trainerService } from '../../services/trainerService';
import { userService } from '../../services/userService';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Spinner from '../../components/common/Spinner';
import CreatePtBookingModal from './CreatePtBookingModal';
import { formatDate } from '../../utils/dateUtils';
import {
  PT_FIXED_SLOTS,
  PT_WEEKLY_SCHEDULES,
  formatScheduleDaysLabel,
  toLocalDateInputValue,
} from '../../utils/ptSchedule';

const STATUS_FILTERS = [
  { key: 'ALL', label: 'All' },
  { key: 'PENDING', label: 'Pending approval' },
  { key: 'CONFIRMED', label: 'Confirmed' },
  { key: 'COMPLETED', label: 'Completed' },
  { key: 'REJECTED', label: 'Rejected' },
  { key: 'CANCELLED', label: 'Cancelled' },
];

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const FILTER_CLASS =
  'w-full bg-zinc-50 text-xs px-3 py-2.5 rounded-xl border border-zinc-200 outline-none focus:border-brand-500 disabled:opacity-50';

const defaultFilters = () => {
  const now = new Date();
  return { trainerId: '', clientId: '', month: String(now.getMonth() + 1), year: String(now.getFullYear()) };
};

// Năm hiện tại ± vài năm, luôn kèm năm đang chọn
const yearOptions = (selected) => {
  const current = new Date().getFullYear();
  const years = new Set([Number(selected)]);
  for (let y = current - 3; y <= current + 1; y += 1) years.add(y);
  return [...years].sort((a, b) => b - a);
};

export const StaffBookingsPage = () => {
  const { showToast } = useToast();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState(defaultFilters);
  const [trainers, setTrainers] = useState([]);
  const [clients, setClients] = useState([]);
  const [createOpen, setCreateOpen] = useState(false);
  const latestRequest = useRef(0);
  const [updatingId, setUpdatingId] = useState(null);

  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleSlot, setRescheduleSlot] = useState(PT_FIXED_SLOTS[0].code);
  const [rescheduleDays, setRescheduleDays] = useState('MON,WED,FRI');
  const [rescheduling, setRescheduling] = useState(false);

  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');

  const loadBookings = useCallback(async () => {
    // Bỏ qua kết quả của request cũ khi người dùng đổi bộ lọc liên tục
    latestRequest.current += 1;
    const requestId = latestRequest.current;
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await bookingService.getAdminBookings({
        ...(filters.trainerId ? { trainerId: filters.trainerId } : {}),
        ...(filters.clientId ? { userId: filters.clientId } : {}),
        ...(filters.month ? { year: filters.year, month: filters.month } : { allMonths: true }),
      });
      if (requestId !== latestRequest.current) return;
      setBookings(data);
      setForbidden(false);
    } catch (e) {
      if (requestId !== latestRequest.current) return;
      setBookings([]);
      if (e?.response?.status === 403) {
        setForbidden(true);
      } else {
        setErrorMsg(getApiErrorMessage(e, 'Couldn’t load PT bookings.'));
      }
    } finally {
      if (requestId === latestRequest.current) setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      trainerService.getAllTrainers(),
      userService.getAllUsersForAdmin('CLIENT'),
    ]).then(([trainerRes, clientRes]) => {
      if (!active) return;
      if (trainerRes.status === 'fulfilled') setTrainers(trainerRes.value);
      if (clientRes.status === 'fulfilled') setClients(clientRes.value);
      if (trainerRes.status === 'rejected' || clientRes.status === 'rejected') {
        showToast('Couldn’t load the trainer or client list. Reload the page to try again.', 'error');
      }
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setFilter = (name) => (e) => {
    const { value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  // Chuyển bộ lọc tới tháng của booking vừa tạo để lễ tân thấy ngay kết quả
  const handleCreated = (created) => {
    const [year, month] = String(created.bookingDateTime).split('-');
    setCreateOpen(false);
    setFilterStatus('ALL');
    setSearch('');
    setFilters((prev) => ({
      trainerId: prev.trainerId && String(created.trainerId),
      clientId: prev.clientId && String(created.userId),
      month: prev.month && String(Number(month)),
      year,
    }));
  };

  const handleUpdateStatus = async (id, status, reason = null) => {
    setUpdatingId(id);
    try {
      const updated = await bookingService.updateBookingStatus(id, status, reason);
      setBookings((prev) =>
        prev.map((b) => (b.id === id ? { ...b, ...(updated || {}), status: updated?.status || status } : b))
      );
      showToast(`Updated booking #${id} to ${status}!`, 'success');
      if (status === 'REJECTED') {
        setRejectTarget(null);
        setRejectReason('');
      }
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t update the booking status.'), 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const openReschedule = (booking) => {
    setRescheduleTarget(booking);
    const todayStr = toLocalDateInputValue();
    const rawDate = booking.bookingDateTime ? String(booking.bookingDateTime).slice(0, 10) : '';
    setRescheduleDate(rawDate && rawDate >= todayStr ? rawDate : todayStr);
    setRescheduleSlot(booking.timeSlot || PT_FIXED_SLOTS[0].code);
    setRescheduleDays(booking.scheduleDays || 'MON,WED,FRI');
  };

  const handleConfirmReschedule = async (e) => {
    e.preventDefault();
    if (!rescheduleTarget || !rescheduleDate || !rescheduleSlot) return;
    setRescheduling(true);
    try {
      const startHm = rescheduleSlot.split('-')[0];
      const payload = {
        bookingDateTime: `${rescheduleDate}T${startHm}:00`,
        timeSlot: rescheduleSlot,
        scheduleDays: rescheduleDays,
      };
      const updated = await bookingService.rescheduleBooking(rescheduleTarget.id, payload);
      showToast(
        `Rescheduled session #${rescheduleTarget.id} to ${formatDate(updated.bookingDateTime)}.`,
        'success'
      );
      setRescheduleTarget(null);
      // Tải lại vì booking có thể đã chuyển sang tháng khác với bộ lọc đang chọn
      loadBookings();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t reschedule the booking.'), 'error');
    } finally {
      setRescheduling(false);
    }
  };

  const statusCounts = bookings.reduce(
    (acc, b) => {
      acc.ALL += 1;
      if (b.status) acc[b.status] = (acc[b.status] || 0) + 1;
      return acc;
    },
    { ALL: 0 }
  );

  const filtered = bookings.filter((b) => {
    const matchStatus = filterStatus === 'ALL' || b.status === filterStatus;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      String(b.userName || '').toLowerCase().includes(q) ||
      String(b.userEmail || '').toLowerCase().includes(q) ||
      String(b.trainerName || '').toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Hero Banner Block: Theme Cyan & Teal Điều Phối Lịch PT */}
      <div className="mb-1">
        <div className="relative z-10 space-y-3.5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cyan-50 border border-cyan-200 text-cyan-700 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-cyan-700" />
            <span>Coaching schedule &amp; PT slots</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight leading-tight text-zinc-900">
            Manage <span className="text-brand-700">All trainer bookings</span>
          </h2>
          <p className="text-zinc-600 text-xs sm:text-sm max-w-xl leading-relaxed">
            Create, confirm, reject or reschedule sessions at the request of members and personal trainers.
          </p>
          {!forbidden && (
            <Button icon={Plus} onClick={() => setCreateOpen(true)}>
              Create booking
            </Button>
          )}
        </div>
      </div>

      {forbidden && (
        <Card className="p-6 border-amber-200 bg-amber-50/70">
          <div className="flex items-start gap-3 text-amber-900">
            <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs">
              <p className="font-extrabold text-sm">You don’t have permission to view gym-wide bookings</p>
              <p className="text-amber-800 leading-relaxed">
                Sign in with a Front desk (Staff) or Administrator (Admin) account to review and confirm PT bookings.
              </p>
            </div>
          </div>
        </Card>
      )}

      {errorMsg && (
        <Card className="p-4 border-rose-200 bg-rose-50 text-xs text-rose-700 font-semibold flex items-center justify-between">
          <span>{errorMsg}</span>
          <Button variant="secondary" size="sm" onClick={loadBookings}>
            Try again
          </Button>
        </Card>
      )}

      {!forbidden && (
        <>
          {/* Lọc theo PT, học viên, tháng bắt đầu */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 p-4 rounded-2xl bg-white border border-zinc-200/80">
            <label className="text-xs font-semibold text-zinc-700 space-y-1.5">
              <span className="block">Trainer</span>
              <select value={filters.trainerId} onChange={setFilter('trainerId')} className={FILTER_CLASS}>
                <option value="">All PTs</option>
                {trainers.map((t) => (
                  <option key={t.id} value={t.id}>{t.fullName}</option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-zinc-700 space-y-1.5">
              <span className="block">Client</span>
              <select value={filters.clientId} onChange={setFilter('clientId')} className={FILTER_CLASS}>
                <option value="">All Clients</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName} ({c.phone || c.email || `#${c.id}`})
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-zinc-700 space-y-1.5">
              <span className="block">Start month</span>
              <select value={filters.month} onChange={setFilter('month')} className={FILTER_CLASS}>
                <option value="">All months</option>
                {MONTH_NAMES.map((name, i) => (
                  <option key={name} value={i + 1}>{name}</option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-zinc-700 space-y-1.5">
              <span className="block">Year</span>
              <select
                value={filters.year}
                onChange={setFilter('year')}
                disabled={!filters.month}
                className={FILTER_CLASS}
              >
                {yearOptions(filters.year).map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </label>
          </div>

          {/* Filter and Search */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-2xl bg-white border border-zinc-200/80">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
              <input
                type="text"
                placeholder="Search by member name, email or trainer..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-zinc-50 text-xs pl-10 pr-4 py-2.5 rounded-xl border border-zinc-200 outline-none focus:border-brand-500"
              />
            </div>

            <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto">
              {STATUS_FILTERS.map((st) => {
                const count = statusCounts[st.key] || 0;
                const highlightPending = st.key === 'PENDING' && count > 0;
                return (
                  <button
                    key={st.key}
                    onClick={() => setFilterStatus(st.key)}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-all whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 ${
                      filterStatus === st.key
                        ? 'bg-brand-500 text-ink'
                        : highlightPending
                        ? 'bg-amber-50 text-amber-900 border border-amber-300 hover:bg-amber-100'
                        : 'bg-white text-zinc-600 border border-zinc-200 hover:bg-zinc-50'
                    }`}
                  >
                    <span>{st.label}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-xs font-bold ${
                        filterStatus === st.key
                          ? 'bg-black/15 text-ink'
                          : highlightPending
                          ? 'bg-amber-200 text-amber-950'
                          : 'bg-zinc-100 text-zinc-600'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {loading ? (
            <Spinner size="lg" className="my-12" />
          ) : errorMsg ? null : filtered.length === 0 ? (
            <Card className="p-10 text-center border-zinc-200/80 text-xs text-zinc-500">
              <Calendar className="w-8 h-8 mx-auto mb-2 text-zinc-300" />
              No PT bookings match the current filter.
            </Card>
          ) : (
            <>
              {/* Mobile Card List (< md) */}
              <div className="grid grid-cols-1 gap-3.5 md:hidden">
                {filtered.map((b) => {
                  const canAct = b.status === 'PENDING' || b.status === 'CONFIRMED';
                  return (
                    <Card key={b.id} className="p-4 space-y-3 border-zinc-200/90">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-xs font-bold text-zinc-500">Session #{b.id}</span>
                          <h4 className="font-bold text-zinc-900 text-sm">{b.userName || `Member #${b.userId}`}</h4>
                          <span className="text-xs text-brand-700 font-semibold">
                            Trainer: {b.trainerName || '—'}
                          </span>
                        </div>
                        <Badge size="sm" status={b.status}>{b.status}</Badge>
                      </div>

                      <div className="p-2.5 rounded-xl bg-zinc-50 text-xs flex items-center justify-between text-zinc-700">
                        <span>{formatScheduleDaysLabel(b.scheduleDays)}</span>
                        <span className="font-bold">
                          {formatDate(b.bookingDateTime)} ·{' '}
                          {b.timeSlot ||
                            new Date(b.bookingDateTime).toLocaleTimeString('en-GB', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                        </span>
                      </div>

                      {canAct && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {b.status === 'PENDING' && (
                            <>
                              <Button
                                variant="emerald"
                                size="sm"
                                disabled={updatingId === b.id}
                                className="flex-1 py-2"
                                onClick={() => handleUpdateStatus(b.id, 'CONFIRMED')}
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" /> Confirm
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={updatingId === b.id}
                                className="flex-1 py-2 text-rose-700 bg-rose-50/50 hover:bg-rose-100"
                                onClick={() => {
                                  setRejectTarget(b);
                                  setRejectReason('');
                                }}
                              >
                                Reject
                              </Button>
                            </>
                          )}
                          <button
                            type="button"
                            title="Reschedule"
                            aria-label="Reschedule"
                            disabled={updatingId === b.id}
                            onClick={() => openReschedule(b)}
                            className="group relative inline-flex items-center justify-center p-2 rounded-lg border border-zinc-200/80 bg-white text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Clock className="w-4 h-4" />
                            <span className="pointer-events-none absolute -top-8 right-0 z-10 whitespace-nowrap rounded-md bg-zinc-900 px-2 py-1 text-xs font-medium text-white opacity-0 shadow-sm transition-opacity duration-150 group-hover:opacity-100">
                              Reschedule
                            </span>
                          </button>
                          <button
                            type="button"
                            title="Remove"
                            aria-label="Remove"
                            disabled={updatingId === b.id}
                            onClick={() => handleUpdateStatus(b.id, 'CANCELLED')}
                            className="group relative inline-flex items-center justify-center p-2 rounded-lg border border-rose-200 bg-rose-50/70 text-rose-600 hover:bg-rose-100 hover:text-rose-700 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 className="w-4 h-4" />
                            <span className="pointer-events-none absolute -top-8 right-0 z-10 whitespace-nowrap rounded-md bg-zinc-900 px-2 py-1 text-xs font-medium text-white opacity-0 shadow-sm transition-opacity duration-150 group-hover:opacity-100">
                              Remove
                            </span>
                          </button>
                        </div>
                      )}
                    </Card>
                  );
                })}
              </div>

              {/* Bookings Desktop Table (>= md) */}
              <Card className="hidden md:block p-6 border-zinc-200/80">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-zinc-100 text-zinc-500 uppercase font-semibold">
                        <th className="pb-3 whitespace-nowrap">Session ID</th>
                        <th className="pb-3 whitespace-nowrap">Clients</th>
                        <th className="pb-3 whitespace-nowrap">Trainer</th>
                        <th className="pb-3 whitespace-nowrap">Session time</th>
                        <th className="pb-3 whitespace-nowrap">Note</th>
                        <th className="pb-3 whitespace-nowrap">Status</th>
                        <th className="pb-3 whitespace-nowrap text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 text-zinc-700 font-medium">
                      {filtered.map((b) => {
                        const canAct = b.status === 'PENDING' || b.status === 'CONFIRMED';
                        return (
                          <tr key={b.id} className="hover:bg-zinc-50/50">
                            <td className="py-3.5 font-bold text-zinc-900 whitespace-nowrap">#{b.id}</td>
                            <td className="py-3.5 whitespace-nowrap">
                              <span className="font-bold text-zinc-900 block whitespace-nowrap">
                                {b.userName || `Member #${b.userId}`}
                              </span>
                              <span className="text-xs text-zinc-500 whitespace-nowrap">{b.userEmail || '—'}</span>
                            </td>
                            <td className="py-3.5 font-bold text-zinc-800 whitespace-nowrap">{b.trainerName || '—'}</td>
                            <td className="py-3.5 whitespace-nowrap">
                              <span className="block font-bold text-zinc-800 whitespace-nowrap">
                                {formatDate(b.bookingDateTime)}
                              </span>
                              <span className="text-xs text-zinc-500 whitespace-nowrap">
                                {b.timeSlot ||
                                  new Date(b.bookingDateTime).toLocaleTimeString('en-GB', {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                {b.scheduleDays ? ` · ${formatScheduleDaysLabel(b.scheduleDays)}` : ''}
                              </span>
                            </td>
                            <td className="py-3.5 max-w-[200px] truncate text-zinc-500">{b.note || '—'}</td>
                            <td className="py-3.5 whitespace-nowrap">
                              <Badge size="sm" status={b.status}>{b.status}</Badge>
                            </td>
                            <td className="py-3.5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                {b.status === 'PENDING' && (
                                  <>
                                    <Button
                                      variant="primary"
                                      size="sm"
                                      disabled={updatingId === b.id}
                                      onClick={() => handleUpdateStatus(b.id, 'CONFIRMED')}
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5" /> Confirm
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      disabled={updatingId === b.id}
                                      className="text-rose-700 hover:bg-rose-50"
                                      onClick={() => {
                                        setRejectTarget(b);
                                        setRejectReason('');
                                      }}
                                    >
                                      Reject
                                    </Button>
                                  </>
                                )}
                                {canAct && (
                                  <>
                                    <button
                                      type="button"
                                      title="Reschedule"
                                      aria-label="Reschedule"
                                      disabled={updatingId === b.id}
                                      onClick={() => openReschedule(b)}
                                      className="group relative inline-flex items-center justify-center p-2 rounded-lg border border-zinc-200/80 bg-white text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50 transition-colors cursor-pointer disabled:opacity-50"
                                    >
                                      <Clock className="w-4 h-4" />
                                      <span className="pointer-events-none absolute -top-8 right-0 z-10 whitespace-nowrap rounded-md bg-zinc-900 px-2 py-1 text-xs font-medium text-white opacity-0 shadow-sm transition-opacity duration-150 group-hover:opacity-100">
                                        Reschedule
                                      </span>
                                    </button>
                                    <button
                                      type="button"
                                      title="Remove"
                                      aria-label="Remove"
                                      disabled={updatingId === b.id}
                                      onClick={() => handleUpdateStatus(b.id, 'CANCELLED')}
                                      className="group relative inline-flex items-center justify-center p-2 rounded-lg border border-rose-200 bg-rose-50/70 text-rose-600 hover:bg-rose-100 hover:text-rose-700 transition-colors cursor-pointer disabled:opacity-50"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                      <span className="pointer-events-none absolute -top-8 right-0 z-10 whitespace-nowrap rounded-md bg-zinc-900 px-2 py-1 text-xs font-medium text-white opacity-0 shadow-sm transition-opacity duration-150 group-hover:opacity-100">
                                        Remove
                                      </span>
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
            </>
          )}
        </>
      )}

      {createOpen && (
        <CreatePtBookingModal
          trainers={trainers}
          clients={clients}
          initialTrainerId={filters.trainerId}
          initialClientId={filters.clientId}
          onClose={() => setCreateOpen(false)}
          onCreated={handleCreated}
        />
      )}

      {/* Reject Request Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-zinc-200 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-zinc-900">Reject booking #{rejectTarget.id}</h3>
                <p className="text-xs text-zinc-500">
                  {rejectTarget.userName} • Trainer {rejectTarget.trainerName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleUpdateStatus(rejectTarget.id, 'REJECTED', rejectReason);
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  Rejection reason *
                </label>
                <textarea
                  rows={3}
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  required
                  placeholder="e.g. Trainer reached class capacity or schedule conflict..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-zinc-200 focus:border-brand-500 outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" size="sm" onClick={() => setRejectTarget(null)}>
                  Close
                </Button>
                <Button type="submit" variant="danger" size="sm" disabled={updatingId === rejectTarget.id}>
                  {updatingId === rejectTarget.id ? 'Rejecting...' : 'Confirm rejection'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-zinc-200 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-zinc-900">Reschedule session #{rescheduleTarget.id}</h3>
                <p className="text-xs text-zinc-500">
                  {rescheduleTarget.userName} • Trainer {rescheduleTarget.trainerName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmReschedule} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  New start date *
                </label>
                <input
                  type="date"
                  value={rescheduleDate}
                  min={toLocalDateInputValue()}
                  onChange={(e) => setRescheduleDate(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-zinc-200 focus:border-brand-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  Fixed 90-minute slot *
                </label>
                <select
                  value={rescheduleSlot}
                  onChange={(e) => setRescheduleSlot(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-zinc-200 focus:border-brand-500 outline-none bg-white"
                  required
                >
                  {PT_FIXED_SLOTS.map((slot) => (
                    <option key={slot.code} value={slot.code}>
                      {slot.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  Weekly schedule *
                </label>
                <select
                  value={rescheduleDays}
                  onChange={(e) => setRescheduleDays(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-zinc-200 focus:border-brand-500 outline-none bg-white"
                  required
                >
                  {PT_WEEKLY_SCHEDULES.map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" size="sm" onClick={() => setRescheduleTarget(null)}>
                  Close
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={rescheduling}>
                  {rescheduling ? 'Updating...' : 'Save new time'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default StaffBookingsPage;