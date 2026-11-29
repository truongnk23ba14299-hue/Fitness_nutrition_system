import React, { useState, useEffect, useCallback } from 'react';
import { CheckCircle2, Clock, Calendar, Sparkles, X, XCircle } from 'lucide-react';
import { bookingService } from '../../services/bookingService';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';
import Spinner from '../../components/common/Spinner';
import { formatDate } from '../../utils/dateUtils';
import { formatScheduleDaysLabel } from '../../utils/ptSchedule';

const FILTER_TABS = [
  { key: 'ALL', label: 'All' },
  { key: 'PENDING', label: 'Pending approval' },
  { key: 'CONFIRMED', label: 'Confirmed' },
  { key: 'COMPLETED', label: 'Completed' },
  { key: 'REJECTED', label: 'Rejected' },
  { key: 'CANCELLED', label: 'Cancelled' },
];

const formatTimeHm = (iso) => {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? '--:--' : d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
};

export const TrainerSessionManagePage = () => {
  const { showToast } = useToast();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [busyId, setBusyId] = useState(null);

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
      const sorted = [...list].sort((a, b) => new Date(b.bookingDateTime) - new Date(a.bookingDateTime));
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
          s.id === completingTarget.id ? { ...s, ...(updated || {}), status: updated?.status || 'COMPLETED' } : s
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

  const statusCounts = sessions.reduce(
    (acc, s) => {
      acc.ALL += 1;
      if (s.status) acc[s.status] = (acc[s.status] || 0) + 1;
      return acc;
    },
    { ALL: 0 }
  );
  const filtered = sessions.filter((s) => filterStatus === 'ALL' || s.status === filterStatus);

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="mb-1">
        <div className="relative z-10 space-y-3.5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-50 border border-brand-200 text-brand-700 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-brand-700" />
            <span>Professional 1-on-1 coaching</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight leading-tight text-zinc-900">
            Approvals &amp;{' '}
            <span className="text-brand-700">client PT classes</span>
          </h2>
          <p className="text-zinc-600 text-xs sm:text-sm max-w-xl leading-relaxed">
            Review incoming PT course requests (PENDING), approve or reject them based on your class capacity, and mark confirmed classes as completed.
          </p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {FILTER_TABS.map((t) => {
          const count = statusCounts[t.key] || 0;
          const highlightPending = t.key === 'PENDING' && count > 0;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setFilterStatus(t.key)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-all whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 ${
                filterStatus === t.key
                  ? 'bg-brand-500 text-ink'
                  : highlightPending
                  ? 'bg-amber-50 text-amber-900 border border-amber-300 hover:bg-amber-100'
                  : 'bg-white text-zinc-600 border border-zinc-200 hover:bg-zinc-50'
              }`}
            >
              <span>{t.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-md text-[11px] font-bold ${
                  filterStatus === t.key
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

      {loading ? (
        <Spinner size="lg" className="my-12" />
      ) : filtered.length === 0 ? (
        <Card className="p-10 text-center border-zinc-200/80 text-xs text-zinc-500">
          No classes or requests match the current filter.
        </Card>
      ) : (
        <div className="space-y-4">
          {filtered.map((s) => (
            <Card key={s.id} className="p-6 border-zinc-200/80 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider">
                    Class #{s.id}
                  </span>
                  <h3 className="text-base font-extrabold text-zinc-900 mt-0.5">
                    Client: {s.userName || `Member #${s.userId}`}
                  </h3>
                  {s.userEmail && <p className="text-xs text-zinc-500">{s.userEmail}</p>}
                </div>
                <Badge status={s.status}>{s.status}</Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 bg-zinc-50 rounded-xl border border-zinc-100 text-xs">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-brand-600" />
                  <span>
                    Starts: <strong>{formatDate(s.bookingDateTime)}</strong>
                    {s.endDate ? ` → ${formatDate(s.endDate)}` : ''}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-blue-600" />
                  <span>
                    Slot: <strong>{s.timeSlot || formatTimeHm(s.bookingDateTime)}</strong>
                  </span>
                </div>
                <div className="font-semibold text-brand-700">
                  {formatScheduleDaysLabel(s.scheduleDays)}
                  {s.durationWeeks ? ` • ${s.durationWeeks} weeks` : ''}
                </div>
              </div>

              <div className="text-xs text-zinc-600 space-y-1">
                <div>
                  <strong>Goal / note:</strong> {s.note || 'No note'}
                </div>
                {(submittedNotes[s.id] || s.trainerNote) && (
                  <div className="text-green-700 bg-green-50 p-2.5 rounded-lg border border-green-100 mt-1">
                    <strong>Trainer’s comment:</strong> {submittedNotes[s.id] || s.trainerNote}
                  </div>
                )}
                {s.status === 'REJECTED' && s.rejectReason && (
                  <div className="text-rose-700 bg-rose-50 p-2.5 rounded-lg border border-rose-100 mt-1">
                    <strong>Rejection reason:</strong> {s.rejectReason}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-zinc-100 flex flex-wrap items-center justify-end gap-2">
                {s.status === 'PENDING' ? (
                  <>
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
                      <XCircle className="w-4 h-4" /> Reject
                    </Button>
                    <Button
                      variant="emerald"
                      size="sm"
                      disabled={busyId === s.id}
                      onClick={() => handleApprove(s)}
                    >
                      <CheckCircle2 className="w-4 h-4" /> Approve class
                    </Button>
                  </>
                ) : s.status === 'CONFIRMED' ? (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setCompletingTarget(s);
                      setTrainerNote('');
                    }}
                  >
                    <CheckCircle2 className="w-4 h-4" /> Mark attended &amp; complete
                  </Button>
                ) : s.status === 'COMPLETED' ? (
                  <span className="text-xs font-bold text-brand-700 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" /> Completed
                  </span>
                ) : (
                  <span className="text-xs text-zinc-500">
                    {s.status === 'REJECTED' ? 'Request rejected' : 'Booking cancelled'}
                  </span>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Reject Request Modal */}
      {rejectingTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-zinc-200 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-zinc-900">
                  Reject PT request #{rejectingTarget.id}
                </h3>
                <p className="text-xs text-zinc-500">Client: {rejectingTarget.userName}</p>
              </div>
              <button
                type="button"
                onClick={() => setRejectingTarget(null)}
                className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmReject} className="space-y-4">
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
          </div>
        </div>
      )}

      {/* Complete Session Modal */}
      {completingTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-zinc-200 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-zinc-900">
                  Complete class #{completingTarget.id}
                </h3>
                <p className="text-xs text-zinc-500">Client: {completingTarget.userName}</p>
              </div>
              <button
                type="button"
                onClick={() => setCompletingTarget(null)}
                className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmComplete} className="space-y-4">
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
          </div>
        </div>
      )}
    </div>
  );
};

export default TrainerSessionManagePage;
