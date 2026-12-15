import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  CheckCircle2,
  Clock,
  Calendar,
  Sparkles,
  XCircle,
  Search,
  Eye,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { bookingService } from '../../services/bookingService';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';
import Spinner from '../../components/common/Spinner';
import Modal from '../../components/common/Modal';
import Avatar from '../../components/common/Avatar';
import { formatDate } from '../../utils/dateUtils';
import { formatScheduleDaysLabel } from '../../utils/ptSchedule';

const FILTER_TABS = [
  { key: 'ALL', label: 'All' },
  { key: 'PENDING', label: 'Pending' },
  { key: 'CONFIRMED', label: 'Confirmed' },
  { key: 'COMPLETED', label: 'Completed' },
  { key: 'REJECTED', label: 'Rejected' },
  { key: 'CANCELLED', label: 'Cancelled' },
];

const PAGE_SIZE = 10;

const formatTimeHm = (iso) => {
  const d = new Date(iso);
  return isNaN(d.getTime())
      ? '--:--'
      : d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
};

export const TrainerSessionManagePage = () => {
  const { showToast } = useToast();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState(null);

  const [detailTarget, setDetailTarget] = useState(null);
  const [completingTarget, setCompletingTarget] = useState(null);
  const [trainerNote, setTrainerNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedNotes, setSubmittedNotes] = useState({});

  const [rejectingTarget, setRejectingTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');

  const loadSessions = useCallback(async () => {
    setLoading(true);
    try {
      const list = await bookingService.getMyTrainerBookings();
      const sorted = [...list].sort(
          (a, b) => new Date(b.bookingDateTime) - new Date(a.bookingDateTime)
      );
      setSessions(sorted);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t load the trainer’s sessions.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  useEffect(() => {
    setPage(1);
  }, [filterStatus, search]);

  const handleApprove = async (booking) => {
    setBusyId(booking.id);
    try {
      const updated = await bookingService.trainerUpdateBookingStatus(booking.id, 'CONFIRMED');
      setSessions((prev) =>
          prev.map((s) => (s.id === booking.id ? { ...s, ...(updated || {}), status: 'CONFIRMED' } : s))
      );
      showToast(`Confirmed PT request #${booking.id} for ${booking.userName}.`, 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t confirm this PT request.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmReject = async (e) => {
    e.preventDefault();
    if (!rejectingTarget) return;
    setBusyId(rejectingTarget.id);
    try {
      const updated = await bookingService.trainerUpdateBookingStatus(
          rejectingTarget.id,
          'REJECTED',
          rejectReason
      );
      setSessions((prev) =>
          prev.map((s) =>
              s.id === rejectingTarget.id
                  ? { ...s, ...(updated || {}), status: 'REJECTED', rejectReason: updated?.rejectReason || rejectReason }
                  : s
          )
      );
      showToast(`Rejected PT request #${rejectingTarget.id}.`, 'info');
      setRejectingTarget(null);
      setRejectReason('');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t reject this PT request.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmComplete = async (e) => {
    e.preventDefault();
    if (!completingTarget) return;
    setSubmitting(true);
    try {
      const updated = await bookingService.completeTrainerBooking(completingTarget.id, trainerNote);
      const savedNote = trainerNote.trim();
      if (savedNote) {
        setSubmittedNotes((prev) => ({ ...prev, [completingTarget.id]: savedNote }));
      }
      setSessions((prev) =>
          prev.map((s) =>
              s.id === completingTarget.id
                  ? { ...s, ...(updated || {}), status: updated?.status || 'COMPLETED' }
                  : s
          )
      );
      showToast('Session marked as completed.', 'success');
      setCompletingTarget(null);
      setTrainerNote('');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t mark the session as completed.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const statusCounts = useMemo(
      () =>
          sessions.reduce(
              (acc, s) => {
                acc.ALL += 1;
                if (s.status) acc[s.status] = (acc[s.status] || 0) + 1;
                return acc;
              },
              { ALL: 0 }
          ),
      [sessions]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sessions.filter((s) => {
      if (filterStatus !== 'ALL' && s.status !== filterStatus) return false;
      if (!q) return true;
      return (
          String(s.id).includes(q) ||
          String(s.userName || '').toLowerCase().includes(q) ||
          String(s.userEmail || '').toLowerCase().includes(q) ||
          String(s.note || '').toLowerCase().includes(q)
      );
    });
  }, [sessions, filterStatus, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="mb-1">
          <div className="relative z-10 space-y-3">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-50 border border-brand-200 text-brand-700 text-xs font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-brand-700" />
              <span>Professional 1-on-1 coaching</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight leading-tight text-zinc-900">
              Approvals &amp; <span className="text-brand-700">client PT sessions</span>
            </h2>
            <p className="text-zinc-600 text-xs sm:text-sm max-w-xl leading-relaxed">
              Review incoming PT requests, approve or reject by capacity, and mark confirmed sessions as completed.
            </p>
          </div>
        </div>

        {/* Search + Status Tabs */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-4 rounded-2xl bg-white border border-zinc-200/80">
          <div className="relative w-full lg:w-80">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
            <input
                type="text"
                placeholder="Search by client name, email, #ID or goal..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-zinc-50 text-xs pl-10 pr-4 py-2.5 rounded-xl border border-zinc-200 outline-none focus:border-brand-500"
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0">
            {FILTER_TABS.map((t) => {
              const count = statusCounts[t.key] || 0;
              const highlightPending = t.key === 'PENDING' && count > 0;
              return (
                  <button
                      key={t.key}
                      type="button"
                      onClick={() => setFilterStatus(t.key)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-all whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 ${
                          filterStatus === t.key
                              ? 'bg-zinc-900 text-white'
                              : highlightPending
                                  ? 'bg-amber-50 text-amber-900 border border-amber-300 hover:bg-amber-100'
                                  : 'bg-white text-zinc-600 border border-zinc-200 hover:bg-zinc-50'
                      }`}
                  >
                    <span>{t.label}</span>
                    <span
                        className={`px-1.5 py-0.5 rounded-md text-xs font-bold ${
                            filterStatus === t.key
                                ? 'bg-white/20 text-white'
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
        ) : filtered.length === 0 ? (
            <Card className="p-10 text-center border-zinc-200/80 text-xs text-zinc-500">
              No classes or requests match the current filter.
            </Card>
        ) : (
            <>
              {/* Mobile Compact Card List (< md) */}
              <div className="grid grid-cols-1 gap-3 md:hidden">
                {paginated.map((s) => (
                    <Card key={s.id} className="p-4 space-y-3 border-zinc-200/90">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Avatar name={s.userName || 'Client'} size="sm" />
                          <div className="min-w-0">
                      <span className="font-bold text-zinc-900 text-sm block truncate">
                        #{s.id} · {s.userName || `Member #${s.userId}`}
                      </span>
                            <span className="text-xs text-zinc-500 block truncate">
                        {formatDate(s.bookingDateTime)} · {s.timeSlot || formatTimeHm(s.bookingDateTime)}
                      </span>
                          </div>
                        </div>
                        <Badge size="sm" status={s.status}>{s.status}</Badge>
                      </div>

                      <div className="text-xs text-zinc-600 bg-zinc-50 p-2.5 rounded-xl space-y-1">
                        <div>
                    <span className="font-semibold text-brand-700">
                      {formatScheduleDaysLabel(s.scheduleDays)}
                      {s.durationWeeks ? ` • ${s.durationWeeks} weeks` : ''}
                    </span>
                        </div>
                        <p className="truncate">Goal: {s.note || 'No note'}</p>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <div className="relative group">
                          <button
                              type="button"
                              onClick={() => setDetailTarget(s)}
                              aria-label="Details"
                              className="w-8 h-8 rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900 transition-colors cursor-pointer inline-flex items-center justify-center"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-zinc-900 px-2 py-1 text-[11px] font-medium text-white shadow z-20">
                      Details
                    </span>
                        </div>

                        {s.status === 'PENDING' && (
                            <>
                              <Button
                                  variant="primary"
                                  size="sm"
                                  className="flex-1"
                                  disabled={busyId === s.id}
                                  onClick={() => handleApprove(s)}
                              >
                                Approve
                              </Button>
                              <Button
                                  variant="danger"
                                  size="sm"
                                  className="flex-1"
                                  disabled={busyId === s.id}
                                  onClick={() => {
                                    setRejectingTarget(s);
                                    setRejectReason('');
                                  }}
                              >
                                Reject
                              </Button>
                            </>
                        )}

                        {s.status === 'CONFIRMED' && (
                            <div className="relative group">
                              <button
                                  type="button"
                                  onClick={() => {
                                    setCompletingTarget(s);
                                    setTrainerNote('');
                                  }}
                                  aria-label="Complete"
                                  className="w-8 h-8 rounded-lg bg-brand-600 text-white hover:bg-brand-700 transition-colors cursor-pointer inline-flex items-center justify-center"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                              </button>
                              <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-zinc-900 px-2 py-1 text-[11px] font-medium text-white shadow z-20">
                        Complete
                      </span>
                            </div>
                        )}
                      </div>
                    </Card>
                ))}
              </div>

              {/* Desktop Admin-Style Table (>= md) */}
              <Card className="hidden md:block p-6 border-zinc-200/80">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                    <tr className="border-b border-zinc-100 text-zinc-500 uppercase font-semibold">
                      <th className="pb-3 whitespace-nowrap">Class</th>
                      <th className="pb-3 whitespace-nowrap">Client</th>
                      <th className="pb-3 whitespace-nowrap">Schedule &amp; slot</th>
                      <th className="pb-3 whitespace-nowrap">Goal / Note</th>
                      <th className="pb-3 whitespace-nowrap">Status</th>
                      <th className="pb-3 whitespace-nowrap text-right">Actions</th>
                    </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 text-zinc-700 font-medium">
                    {paginated.map((s) => {
                      const comment = submittedNotes[s.id] || s.trainerNote;
                      return (
                          <tr key={s.id} className="hover:bg-zinc-50/60 transition-colors">
                            <td className="py-3.5 font-bold text-zinc-900 whitespace-nowrap">#{s.id}</td>
                            <td className="py-3.5 whitespace-nowrap">
                              <div className="flex items-center gap-2.5">
                                <Avatar name={s.userName || 'Client'} size="sm" />
                                <div>
                              <span className="font-bold text-zinc-900 block">
                                {s.userName || `Member #${s.userId}`}
                              </span>
                                  <span className="text-xs text-zinc-500">{s.userEmail || '—'}</span>
                                </div>
                              </div>
                            </td>
                            <td className="py-3.5 whitespace-nowrap">
                              <div className="font-semibold text-zinc-900 flex items-center gap-1.5">
                                <Calendar className="w-3.5 h-3.5 text-brand-600" />
                                <span>
                              {formatDate(s.bookingDateTime)}
                                  {s.endDate ? ` → ${formatDate(s.endDate)}` : ''}
                            </span>
                              </div>
                              <div className="text-zinc-500 flex items-center gap-1.5 mt-0.5">
                                <Clock className="w-3.5 h-3.5 text-sky-600" />
                                <span>{s.timeSlot || formatTimeHm(s.bookingDateTime)}</span>
                                <span className="text-brand-700 font-semibold">
                              · {formatScheduleDaysLabel(s.scheduleDays)}
                                  {s.durationWeeks ? ` (${s.durationWeeks}w)` : ''}
                            </span>
                              </div>
                            </td>
                            <td className="py-3.5 max-w-[240px]">
                              <p className="truncate text-zinc-700" title={s.note || ''}>
                                {s.note || 'No note'}
                              </p>
                              {comment && (
                                  <p className="text-xs text-green-700 truncate mt-0.5" title={comment}>
                                    Note: {comment}
                                  </p>
                              )}
                              {s.status === 'REJECTED' && s.rejectReason && (
                                  <p className="text-xs text-rose-700 truncate mt-0.5" title={s.rejectReason}>
                                    Reason: {s.rejectReason}
                                  </p>
                              )}
                            </td>
                            <td className="py-3.5 whitespace-nowrap">
                              <Badge size="sm" status={s.status}>{s.status}</Badge>
                            </td>
                            <td className="py-3.5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <div className="relative group">
                                  <button
                                      type="button"
                                      onClick={() => setDetailTarget(s)}
                                      aria-label="Details"
                                      className="w-8 h-8 rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900 transition-colors cursor-pointer inline-flex items-center justify-center"
                                  >
                                    <Eye className="w-4 h-4" />
                                  </button>
                                  <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-zinc-900 px-2 py-1 text-[11px] font-medium text-white shadow z-20">
                                Details
                              </span>
                                </div>

                                {s.status === 'PENDING' && (
                                    <>
                                      <Button
                                          variant="primary"
                                          size="sm"
                                          disabled={busyId === s.id}
                                          onClick={() => handleApprove(s)}
                                      >
                                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                                      </Button>
                                      <Button
                                          variant="ghost"
                                          size="sm"
                                          disabled={busyId === s.id}
                                          className="text-rose-700 hover:bg-rose-50"
                                          onClick={() => {
                                            setRejectingTarget(s);
                                            setRejectReason('');
                                          }}
                                      >
                                        <XCircle className="w-3.5 h-3.5" /> Reject
                                      </Button>
                                    </>
                                )}

                                {s.status === 'CONFIRMED' && (
                                    <div className="relative group">
                                      <button
                                          type="button"
                                          onClick={() => {
                                            setCompletingTarget(s);
                                            setTrainerNote('');
                                          }}
                                          aria-label="Complete"
                                          className="w-8 h-8 rounded-lg bg-brand-600 text-white hover:bg-brand-700 transition-colors cursor-pointer inline-flex items-center justify-center"
                                      >
                                        <CheckCircle2 className="w-4 h-4" />
                                      </button>
                                      <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-zinc-900 px-2 py-1 text-[11px] font-medium text-white shadow z-20">
                                  Complete
                                </span>
                                    </div>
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

              {/* Pagination Bar */}
              {filtered.length > PAGE_SIZE && (
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 bg-white rounded-2xl border border-zinc-200/80 text-xs">
              <span className="text-zinc-500 font-medium">
                Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} of{' '}
                <strong className="text-zinc-900">{filtered.length}</strong> sessions
              </span>
                    <div className="flex items-center gap-2">
                      <Button
                          variant="secondary"
                          size="sm"
                          disabled={safePage <= 1}
                          onClick={() => setPage((p) => Math.max(1, p - 1))}
                      >
                        <ChevronLeft className="w-3.5 h-3.5" /> Prev
                      </Button>
                      <span className="px-2.5 font-bold text-zinc-800">
                  Page {safePage} / {totalPages}
                </span>
                      <Button
                          variant="secondary"
                          size="sm"
                          disabled={safePage >= totalPages}
                          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      >
                        Next <ChevronRight className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
              )}
            </>
        )}

        {/* Session Details Modal */}
        <Modal
            isOpen={Boolean(detailTarget)}
            onClose={() => setDetailTarget(null)}
            title={detailTarget ? `Class details #${detailTarget.id}` : 'Class details'}
            maxWidth="max-w-md"
            footer={
              <Button variant="secondary" size="sm" onClick={() => setDetailTarget(null)}>
                Close
              </Button>
            }
        >
          {detailTarget && (
              <div className="space-y-3 text-xs">
                <div className="p-3.5 bg-zinc-50 rounded-xl border border-zinc-100 space-y-1.5">
                  <div className="flex justify-between gap-2">
                    <span className="text-zinc-500">Client:</span>
                    <strong className="text-zinc-900">{detailTarget.userName || `Member #${detailTarget.userId}`}</strong>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-zinc-500">Email:</span>
                    <span className="text-zinc-800">{detailTarget.userEmail || '—'}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-zinc-500">Schedule:</span>
                    <span className="font-semibold text-zinc-800">
                  {formatDate(detailTarget.bookingDateTime)}
                      {detailTarget.endDate ? ` → ${formatDate(detailTarget.endDate)}` : ''}
                </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-zinc-500">Time slot:</span>
                    <span className="font-semibold text-zinc-800">
                  {detailTarget.timeSlot || formatTimeHm(detailTarget.bookingDateTime)} ·{' '}
                      {formatScheduleDaysLabel(detailTarget.scheduleDays)}
                </span>
                  </div>
                  <div className="flex justify-between items-center gap-2">
                    <span className="text-zinc-500">Status:</span>
                    <Badge size="sm" status={detailTarget.status}>{detailTarget.status}</Badge>
                  </div>
                </div>

                <div className="p-3.5 bg-zinc-50 rounded-xl border border-zinc-100">
                  <span className="font-bold text-zinc-800 block mb-1">Client goal / note:</span>
                  <p className="text-zinc-600 leading-relaxed">{detailTarget.note || 'No note provided.'}</p>
                </div>

                {(submittedNotes[detailTarget.id] || detailTarget.trainerNote) && (
                    <div className="p-3.5 bg-green-50 rounded-xl border border-green-100 text-green-800">
                      <strong className="block mb-1">Trainer’s comment:</strong>
                      {submittedNotes[detailTarget.id] || detailTarget.trainerNote}
                    </div>
                )}

                {detailTarget.status === 'REJECTED' && detailTarget.rejectReason && (
                    <div className="p-3.5 bg-rose-50 rounded-xl border border-rose-100 text-rose-800">
                      <strong className="block mb-1">Rejection reason:</strong>
                      {detailTarget.rejectReason}
                    </div>
                )}
              </div>
          )}
        </Modal>

        {/* Reject Request Modal */}
        <Modal
            isOpen={Boolean(rejectingTarget)}
            onClose={() => setRejectingTarget(null)}
            title={rejectingTarget ? `Reject PT request #${rejectingTarget.id}` : 'Reject PT request'}
            maxWidth="max-w-md"
        >
          {rejectingTarget && (
              <form onSubmit={handleConfirmReject} className="space-y-4">
                <p className="text-xs text-zinc-500">Client: <strong>{rejectingTarget.userName}</strong></p>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    Reason for rejection *
                  </label>
                  <textarea
                      rows={3}
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      required
                      placeholder="e.g. Already mentoring full class load at this slot, please try 18:00-19:30..."
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-zinc-200 focus:border-brand-500 outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <Button type="button" variant="secondary" size="sm" onClick={() => setRejectingTarget(null)}>
                    Cancel
                  </Button>
                  <Button type="submit" variant="danger" size="sm" disabled={busyId === rejectingTarget.id}>
                    {busyId === rejectingTarget.id ? 'Rejecting...' : 'Confirm rejection'}
                  </Button>
                </div>
              </form>
          )}
        </Modal>

        {/* Complete Session Modal */}
        <Modal
            isOpen={Boolean(completingTarget)}
            onClose={() => setCompletingTarget(null)}
            title={completingTarget ? `Complete class #${completingTarget.id}` : 'Complete class'}
            maxWidth="max-w-md"
        >
          {completingTarget && (
              <form onSubmit={handleConfirmComplete} className="space-y-4">
                <p className="text-xs text-zinc-500">Client: <strong>{completingTarget.userName}</strong></p>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    Comment / session result (optional)
                  </label>
                  <textarea
                      rows={3}
                      value={trainerNote}
                      onChange={(e) => setTrainerNote(e.target.value)}
                      placeholder="e.g. Finished all 4 sets of squats, back stayed stable..."
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-zinc-200 focus:border-brand-500 outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <Button type="button" variant="secondary" size="sm" onClick={() => setCompletingTarget(null)}>
                    Close
                  </Button>
                  <Button type="submit" variant="primary" size="sm" disabled={submitting}>
                    {submitting ? 'Saving...' : 'Confirm completion'}
                  </Button>
                </div>
              </form>
          )}
        </Modal>
      </div>
  );
};

export default TrainerSessionManagePage;
