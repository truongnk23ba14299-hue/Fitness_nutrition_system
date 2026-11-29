import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Calendar, Clock, Plus, Sparkles, MapPin, Star, Pencil } from 'lucide-react';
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

export const MyBookingsPage = () => {
  const navigate = useNavigate();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [cancellingBooking, setCancellingBooking] = useState(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [reviewsByBooking, setReviewsByBooking] = useState({});
  const [reviewingBooking, setReviewingBooking] = useState(null);
  const { showToast } = useToast();
  const { user } = useAuth();

  useEffect(() => {
    loadBookings();
  }, []);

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

  const filtered = bookings.filter((b) => {
    if (statusFilter === 'ALL') return true;
    return b.status === statusFilter;
  });

  if (loading) return <Spinner size="lg" className="my-12" />;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      
      {/* 1. Header Banner */}
      <div className="mb-1">

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 text-xs font-bold uppercase tracking-wider">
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
          <Link to="/client/book-pt" className="shrink-0">
            <button
              type="button"
              className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-2xl bg-ink text-white font-semibold text-sm shadow-[0_0_25px_rgba(56,189,248,0.45)] border border-sky-200 transition-all hover:scale-105 active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Book another session</span>
            </button>
          </Link>
        </div>
      </div>

      {/* 2. Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {[
          { id: 'ALL', label: 'All bookings', count: bookings.length },
          { id: 'PENDING', label: 'Pending approval', count: bookings.filter(b => b.status === 'PENDING').length },
          { id: 'CONFIRMED', label: 'Confirmed', count: bookings.filter(b => b.status === 'CONFIRMED').length },
          { id: 'COMPLETED', label: 'Completed', count: bookings.filter(b => b.status === 'COMPLETED').length },
          { id: 'REJECTED', label: 'Rejected', count: bookings.filter(b => b.status === 'REJECTED').length },
          { id: 'CANCELLED', label: 'Cancelled', count: bookings.filter(b => b.status === 'CANCELLED').length },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setStatusFilter(tab.id)}
            className={`px-4 py-2 text-xs font-bold rounded-2xl transition-all whitespace-nowrap cursor-pointer flex items-center gap-2 ${
              statusFilter === tab.id
                ? 'bg-zinc-900 text-white shadow-sm'
                : 'bg-white text-zinc-600 border border-zinc-200/80 hover:bg-zinc-50'
            }`}
          >
            <span>{tab.label}</span>
            <span className={`text-xs px-1.5 py-0.2 rounded-full font-extrabold ${
              statusFilter === tab.id ? 'bg-white/20 text-white' : 'bg-zinc-100 text-zinc-600'
            }`}>
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title="No bookings found"
          description="You have no bookings with this status."
          actionLabel="Book now"
          onAction={() => navigate('/client/book-pt')}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((b) => {
            const reviewable = isBookingReviewable(b);
            const review = reviewsByBooking[b.id];
            return (
            <div
              key={b.id}
              className="bg-white rounded-3xl p-5 sm:p-6 border border-zinc-200/80 shadow-2xs hover:shadow-card transition-all flex flex-col justify-between"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-brand-500 text-ink font-extrabold text-sm flex items-center justify-center shadow-xs shrink-0">
                      PT
                    </div>
                    <div>
                      <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider block">
                        Session #{b.id}
                      </span>
                      <h3 className="text-base font-extrabold text-zinc-900 mt-0.5">
                        HLV: {b.trainerName}
                      </h3>
                    </div>
                  </div>
                  <Badge status={b.status}>{b.status}</Badge>
                </div>

                {/* Session DateTime info */}
                <div className="p-4 bg-zinc-50 rounded-2xl border border-zinc-200/60 space-y-2.5 text-xs">
                  <div className="flex items-center gap-2.5 text-zinc-800">
                    <div className="w-6 h-6 rounded-lg bg-green-100 text-green-700 flex items-center justify-center shrink-0">
                      <Calendar className="w-3.5 h-3.5" />
                    </div>
                    <span className="font-bold">
                      {formatDateWithWeekday(b.bookingDateTime)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5 text-zinc-800">
                    <div className="w-6 h-6 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                      <Clock className="w-3.5 h-3.5" />
                    </div>
                    <span className="font-extrabold">
                      {b.timeSlot ||
                        new Date(b.bookingDateTime).toLocaleTimeString('en-GB', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}{' '}
                      <span className="text-zinc-500 font-normal">• 90 minutes</span>
                    </span>
                  </div>
                  {(b.scheduleDays || b.durationWeeks) && (
                    <div className="text-xs text-zinc-600 pt-1 border-t border-zinc-200/60 flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-brand-700">
                        {formatScheduleDaysLabel(b.scheduleDays)}
                      </span>
                      {b.durationWeeks && (
                        <span>
                          {b.durationWeeks} weeks{b.endDate ? ` (until ${formatDate(b.endDate)})` : ''}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {b.status === 'REJECTED' && b.rejectReason && (
                  <p className="text-xs text-rose-700 bg-rose-50 p-3 rounded-2xl border border-rose-200">
                    <strong>Rejection reason:</strong> {b.rejectReason}
                  </p>
                )}

                {b.note && (
                  <p className="text-xs text-zinc-600 bg-zinc-50 p-3 rounded-2xl border border-zinc-200/60">
                    <strong className="text-zinc-800">Session goal:</strong> {b.note}
                  </p>
                )}

                {/* Submitted review */}
                {reviewable && review && (
                  <div className="p-3.5 rounded-2xl bg-amber-50/60 border border-amber-200/70 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-amber-800 uppercase tracking-wider">
                        Your review
                      </span>
                      <StarRating value={review.rating} size="sm" showValue />
                    </div>
                    {review.comment ? (
                      <p className="text-xs text-zinc-700 leading-relaxed line-clamp-3 italic">
                        “{review.comment}”
                      </p>
                    ) : (
                      <p className="text-xs text-zinc-500">No comment.</p>
                    )}
                  </div>
                )}
              </div>

              {/* Actions Footer */}
              <div className="pt-4 border-t border-zinc-100 mt-4 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-zinc-500 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-zinc-400" /> PT room, 2nd floor
                </span>
                {reviewable ? (
                  review ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      className="text-xs font-semibold"
                      onClick={() => setReviewingBooking(b)}
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      Edit review
                    </Button>
                  ) : (
                    <Button
                      variant="emerald"
                      size="sm"
                      className="text-xs font-bold"
                      onClick={() => setReviewingBooking(b)}
                    >
                      <Star className="w-3.5 h-3.5" aria-hidden="true" />
                      Rate trainer
                    </Button>
                  )
                ) : (
                  (b.status === 'PENDING' || b.status === 'CONFIRMED') && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-rose-700 hover:bg-rose-50 hover:text-rose-700 text-xs font-semibold"
                      onClick={() => setCancellingBooking(b)}
                    >
                      Cancel booking
                    </Button>
                  )
                )}
              </div>
            </div>
            );
          })}
        </div>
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
