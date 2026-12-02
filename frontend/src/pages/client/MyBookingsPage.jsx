import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Calendar,
  Clock,
  Plus,
  Sparkles,
  MapPin,
  Star,
  Pencil,
  Search,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { bookingService } from '../../services/bookingService';
import { reviewService, isBookingReviewable } from '../../services/reviewService';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/common/Modal';
import StarRating from '../../components/common/StarRating';
import ReviewModal from '../../components/common/ReviewModal';
import { formatDate, formatDateWithWeekday, formatDateTime } from '../../utils/dateUtils';
import { formatScheduleDaysLabel } from '../../utils/ptSchedule';

const PAGE_SIZE = 10;

export const MyBookingsPage = () => {
  const navigate = useNavigate();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [cancellingBooking, setCancellingBooking] = useState(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [reviewsByBooking, setReviewsByBooking] = useState({});
  const [reviewingBooking, setReviewingBooking] = useState(null);
  const { showToast } = useToast();
  const { user } = useAuth();

  useEffect(() => {
    loadBookings();
  }, []);

  useEffect(() => {
    setPage(1);
  }, [statusFilter, search]);

  const loadBookings = async () => {
    try {
      const data = await bookingService.getMyBookings();
      setBookings(data);
      await loadReviews(data);
    } catch (e) {
      showToast(getApiErrorMessage(e, 'Couldn’t load bookings.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  const loadReviews = async (list = []) => {
    const reviewable = list.filter((b) => isBookingReviewable(b));
    if (reviewable.length === 0) return;
    const results = await Promise.all(
      reviewable.map((b) => reviewService.getReviewByBooking(b.id).catch(() => null))
    );
    const map = {};
    reviewable.forEach((b, i) => {
      if (results[i]) map[b.id] = results[i];
    });
    setReviewsByBooking(map);
  };

  const handleSubmitReview = async ({ rating, comment }) => {
    if (!reviewingBooking) return;
    const isEdit = !!reviewsByBooking[reviewingBooking.id];
    try {
      const saved = isEdit
        ? await reviewService.updateReview({
            bookingId: reviewingBooking.id,
            rating,
            comment,
          })
        : await reviewService.submitReview({
            bookingId: reviewingBooking.id,
            rating,
            comment,
          });
      setReviewsByBooking((prev) => ({
        ...prev,
        [reviewingBooking.id]: saved || {
          bookingId: reviewingBooking.id,
          rating,
          comment,
          reviewerName: user?.fullName || reviewingBooking.userName,
        },
      }));
      setReviewingBooking(null);
      showToast(
        isEdit ? 'Your review was updated.' : 'Thanks for rating your trainer!',
        'success'
      );
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t submit your review.'), 'error');
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancellingBooking) return;
    setIsCancelling(true);
    try {
      await bookingService.cancelBooking(cancellingBooking.id);
      showToast('Booking cancelled.', 'info');
      setBookings((prev) =>
        prev.map((b) => (b.id === cancellingBooking.id ? { ...b, status: 'CANCELLED' } : b))
      );
      setCancellingBooking(null);
    } catch (e) {
      showToast(getApiErrorMessage(e, 'Couldn’t cancel this booking.'), 'error');
    } finally {
      setIsCancelling(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((b) => {
      if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
      if (!q) return true;
      return (
        String(b.id).includes(q) ||
        String(b.trainerName || '').toLowerCase().includes(q) ||
        String(b.note || '').toLowerCase().includes(q) ||
        String(b.timeSlot || '').toLowerCase().includes(q)
      );
    });
  }, [bookings, statusFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(
    () => filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filtered, safePage]
  );

  if (loading) return <Spinner size="lg" className="my-12" />;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-50 text-sky-700 border border-sky-200 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-sky-700" />
            <span>Professional 1-on-1 coaching</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold text-zinc-900 tracking-tight leading-tight">
            My <span className="text-brand-700">training sessions</span>
          </h2>
          <p className="text-xs sm:text-sm text-zinc-600 max-w-xl leading-relaxed">
            Track your 1-on-1 sessions, their confirmation status and your training history with your trainer.
          </p>
        </div>

        <Link to="/client/training?tab=book-pt" className="shrink-0">
          <Button variant="primary" size="md" className="w-full sm:w-auto">
            <Plus className="w-4 h-4" />
            <span>Book another session</span>
          </Button>
        </Link>
      </div>

      {/* Search & Filter Bar (Admin-style) */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-zinc-200/80">
        <div className="relative w-full lg:w-72 shrink-0">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder="Search by trainer, session # or note..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-zinc-50 text-xs pl-10 pr-4 py-2.5 rounded-xl border border-zinc-200 outline-none focus:border-brand-500"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0">
          {[
            { id: 'ALL', label: 'All', count: bookings.length },
            { id: 'PENDING', label: 'Pending', count: bookings.filter((b) => b.status === 'PENDING').length },
            { id: 'CONFIRMED', label: 'Confirmed', count: bookings.filter((b) => b.status === 'CONFIRMED').length },
            { id: 'COMPLETED', label: 'Completed', count: bookings.filter((b) => b.status === 'COMPLETED').length },
            { id: 'REJECTED', label: 'Rejected', count: bookings.filter((b) => b.status === 'REJECTED').length },
            { id: 'CANCELLED', label: 'Cancelled', count: bookings.filter((b) => b.status === 'CANCELLED').length },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                statusFilter === tab.id
                  ? 'bg-zinc-900 text-white'
                  : 'bg-white text-zinc-600 border border-zinc-200 hover:bg-zinc-50'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[11px] px-1.5 py-0.5 rounded-full font-bold ${
                  statusFilter === tab.id ? 'bg-white/20 text-white' : 'bg-zinc-100 text-zinc-600'
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title="No bookings found"
          description="You have no bookings matching this filter."
          actionLabel="Book now"
          onAction={() => navigate('/client/training?tab=book-pt')}
        />
      ) : (
        <>
          {/* Mobile Vertical Card List (< md) */}
          <div className="grid grid-cols-1 gap-3.5 md:hidden">
            {paginated.map((b) => {
              const reviewable = isBookingReviewable(b);
              const review = reviewsByBooking[b.id];
              return (
                <Card key={b.id} className="p-4 space-y-3 border-zinc-200/90">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-brand-500 text-ink font-extrabold text-xs flex items-center justify-center shrink-0">
                        PT
                      </div>
                      <div className="min-w-0">
                        <span className="text-[11px] font-bold text-zinc-500 uppercase">Session #{b.id}</span>
                        <h3 className="text-sm font-bold text-zinc-900 truncate">HLV: {b.trainerName}</h3>
                      </div>
                    </div>
                    <Badge size="sm" status={b.status}>{b.status}</Badge>
                  </div>

                  <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/60 space-y-1.5 text-xs">
                    <div className="flex items-center gap-2 font-semibold text-zinc-800">
                      <Calendar className="w-3.5 h-3.5 text-brand-600 shrink-0" />
                      <span>{formatDateWithWeekday(b.bookingDateTime)}</span>
                    </div>
                    <div className="flex items-center gap-2 font-bold text-zinc-800">
                      <Clock className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                      <span>
                        {b.timeSlot ||
                          new Date(b.bookingDateTime).toLocaleTimeString('en-GB', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}{' '}
                        • 90 mins
                      </span>
                    </div>
                    {(b.scheduleDays || b.durationWeeks) && (
                      <p className="text-zinc-600 pt-1 border-t border-zinc-200/60">
                        <span className="font-semibold text-brand-700">{formatScheduleDaysLabel(b.scheduleDays)}</span>
                        {b.durationWeeks ? ` • ${b.durationWeeks} weeks` : ''}
                      </p>
                    )}
                  </div>

                  {b.status === 'REJECTED' && b.rejectReason && (
                    <p className="text-xs text-rose-700 bg-rose-50 p-2.5 rounded-xl border border-rose-200">
                      <strong>Rejection reason:</strong> {b.rejectReason}
                    </p>
                  )}

                  {b.note && (
                    <p className="text-xs text-zinc-600 line-clamp-2">
                      <strong className="text-zinc-800">Note:</strong> {b.note}
                    </p>
                  )}

                  {reviewable && review && (
                    <div className="p-2.5 rounded-xl bg-amber-50/60 border border-amber-200/70 flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-amber-800">Your review</span>
                      <StarRating value={review.rating} size="sm" showValue />
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-100">
                    <span className="text-xs text-zinc-500 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-zinc-400" /> PT room, 2nd floor
                    </span>
                    {reviewable ? (
                      <Button
                        variant={review ? 'secondary' : 'emerald'}
                        size="sm"
                        onClick={() => setReviewingBooking(b)}
                      >
                        {review ? <Pencil className="w-3.5 h-3.5" /> : <Star className="w-3.5 h-3.5" />}
                        {review ? 'Edit review' : 'Rate trainer'}
                      </Button>
                    ) : (
                      (b.status === 'PENDING' || b.status === 'CONFIRMED') && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-rose-700 bg-rose-50/50 hover:bg-rose-100"
                          onClick={() => setCancellingBooking(b)}
                        >
                          Cancel booking
                        </Button>
                      )
                    )}
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Desktop Vertical Table (>= md, Admin-style) */}
          <Card className="hidden md:block p-6 border-zinc-200/80">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-100 text-zinc-500 uppercase font-semibold">
                    <th className="pb-3 pr-3">Session &amp; Trainer</th>
                    <th className="pb-3 pr-3">Date &amp; Slot</th>
                    <th className="pb-3 pr-3">Schedule</th>
                    <th className="pb-3 pr-3">Note / Review</th>
                    <th className="pb-3 pr-3">Status</th>
                    <th className="pb-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-zinc-700 font-medium">
                  {paginated.map((b) => {
                    const reviewable = isBookingReviewable(b);
                    const review = reviewsByBooking[b.id];
                    const timeText =
                      b.timeSlot ||
                      new Date(b.bookingDateTime).toLocaleTimeString('en-GB', {
                        hour: '2-digit',
                        minute: '2-digit',
                      });

                    return (
                      <tr key={b.id} className="hover:bg-zinc-50/60 align-middle">
                        <td className="py-3.5 pr-3">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-brand-500 text-ink font-extrabold text-xs flex items-center justify-center shrink-0">
                              PT
                            </div>
                            <div className="min-w-0">
                              <span className="font-bold text-zinc-900 block truncate">
                                HLV: {b.trainerName}
                              </span>
                              <span className="text-[11px] text-zinc-500">
                                Session #{b.id} • PT room, 2nd floor
                              </span>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 pr-3 whitespace-nowrap">
                          <span className="font-bold text-zinc-900 block">
                            {formatDateWithWeekday(b.bookingDateTime)}
                          </span>
                          <span className="text-zinc-500">
                            {timeText} • 90 mins
                          </span>
                        </td>

                        <td className="py-3.5 pr-3">
                          {b.scheduleDays || b.durationWeeks ? (
                            <div>
                              <span className="font-semibold text-brand-700 block">
                                {formatScheduleDaysLabel(b.scheduleDays) || 'Single session'}
                              </span>
                              {b.durationWeeks && (
                                <span className="text-zinc-500">
                                  {b.durationWeeks} weeks{b.endDate ? ` (until ${formatDate(b.endDate)})` : ''}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-zinc-400">—</span>
                          )}
                        </td>

                        <td className="py-3.5 pr-3 max-w-[260px]">
                          {b.status === 'REJECTED' && b.rejectReason ? (
                            <span className="text-rose-700 line-clamp-2" title={b.rejectReason}>
                              <strong>Reason:</strong> {b.rejectReason}
                            </span>
                          ) : reviewable && review ? (
                            <div className="space-y-1">
                              <StarRating value={review.rating} size="sm" showValue />
                              {review.comment && (
                                <p className="text-zinc-500 line-clamp-1 italic" title={review.comment}>
                                  “{review.comment}”
                                </p>
                              )}
                            </div>
                          ) : b.note ? (
                            <span className="text-zinc-600 line-clamp-2" title={b.note}>
                              {b.note}
                            </span>
                          ) : (
                            <span className="text-zinc-400">—</span>
                          )}
                        </td>

                        <td className="py-3.5 pr-3 whitespace-nowrap">
                          <Badge size="sm" status={b.status}>
                            {b.status}
                          </Badge>
                        </td>

                        <td className="py-3.5 text-right whitespace-nowrap">
                          {reviewable ? (
                            review ? (
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => setReviewingBooking(b)}
                              >
                                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                Edit review
                              </Button>
                            ) : (
                              <Button
                                variant="emerald"
                                size="sm"
                                onClick={() => setReviewingBooking(b)}
                              >
                                <Star className="w-3.5 h-3.5" aria-hidden="true" />
                                Rate trainer
                              </Button>
                            )
                          ) : b.status === 'PENDING' || b.status === 'CONFIRMED' ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-rose-700 hover:bg-rose-50 hover:text-rose-700"
                              onClick={() => setCancellingBooking(b)}
                            >
                              Cancel booking
                            </Button>
                          ) : (
                            <span className="text-zinc-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 rounded-2xl bg-white border border-zinc-200/80 text-xs text-zinc-600">
              <span>
                Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} of{' '}
                {filtered.length} bookings
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Prev
                </Button>
                <span className="px-2.5 font-bold text-zinc-800">
                  {safePage} / {totalPages}
                </span>
                <Button
                  type="button"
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

      {/* Review Modal */}
      <ReviewModal
        isOpen={!!reviewingBooking}
        onClose={() => setReviewingBooking(null)}
        onSubmit={handleSubmitReview}
        trainerName={reviewingBooking?.trainerName}
        sessionLabel={reviewingBooking ? `Session at ${formatDateTime(reviewingBooking.bookingDateTime)}` : ''}
        initialReview={reviewingBooking ? reviewsByBooking[reviewingBooking.id] || null : null}
      />

      {/* Cancel Confirmation Modal */}
      {cancellingBooking && (
        <Modal
          isOpen={!!cancellingBooking}
          onClose={() => setCancellingBooking(null)}
          title="Cancel this session?"
          maxWidth="max-w-md"
          footer={
            <div className="flex items-center gap-2">
              <Button variant="secondary" onClick={() => setCancellingBooking(null)}>
                Keep it
              </Button>
              <Button variant="danger" isLoading={isCancelling} onClick={handleConfirmCancel}>
                Yes, cancel
              </Button>
            </div>
          }
        >
          <div className="space-y-3">
            <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed">
              Cancel your session with trainer <strong>{cancellingBooking.trainerName}</strong> at{' '}
              <strong className="text-zinc-900">{formatDateTime(cancellingBooking.bookingDateTime)}</strong> ?
            </p>
            <p className="text-xs text-zinc-500">
              * Buổi tập sẽ được mở lại cho các học viên khác đăng ký.
            </p>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default MyBookingsPage;