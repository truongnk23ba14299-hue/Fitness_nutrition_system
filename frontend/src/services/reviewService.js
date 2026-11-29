import api from './api';

export const REVIEW_COMMENT_MAX = 500;

/** Bỏ hậu tố vai trò, ví dụ "Trần Văn Hoàng (PT)" -> "Trần Văn Hoàng" */
export const cleanPersonName = (name = '') =>
  String(name || '').replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim();

const normalizeName = (name = '') => cleanPersonName(name).normalize('NFC').toLowerCase();

const normalizeReview = (raw = {}) => ({
  id: raw.id,
  bookingId: raw.bookingId,
  trainerId: raw.trainerId,
  trainerName: raw.trainerName || '',
  rating: Math.min(5, Math.max(0, Math.round(Number(raw.rating) || 0))),
  comment: raw.comment || '',
  reviewerId: raw.userId ?? raw.reviewerId ?? null,
  reviewerName: cleanPersonName(raw.userName || raw.reviewerName) || 'Clients',
  createdAt: raw.createdAt || null,
});

/**
 * Backend TrainerBookingService.createReview yêu cầu booking.status === 'COMPLETED'
 */
export const isBookingReviewable = (booking) => {
  if (!booking) return false;
  return String(booking.status || '').toUpperCase() === 'COMPLETED';
};

/** Tính tổng hợp điểm từ danh sách đánh giá */
export const computeRatingSummary = (reviews = [], fallbackRating = 0) => {
  const valid = reviews.filter((r) => r.rating >= 1 && r.rating <= 5);
  const count = valid.length;
  const distribution = [5, 4, 3, 2, 1].map((star) => {
    const c = valid.filter((r) => r.rating === star).length;
    return { star, count: c, percent: count ? Math.round((c / count) * 100) : 0 };
  });

  if (count === 0) {
    const fb = Number(fallbackRating) || 0;
    return { average: Math.round(fb * 10) / 10, count: 0, distribution };
  }

  const sum = valid.reduce((acc, r) => acc + r.rating, 0);
  return {
    average: Math.round((sum / count) * 10) / 10,
    count,
    distribution,
  };
};

export const findTrainerForUser = (user, trainers = []) => {
  if (!Array.isArray(trainers) || trainers.length === 0 || !user) return null;
  const name = normalizeName(user.fullName);
  if (name) {
    const byName = trainers.find((t) => normalizeName(t.fullName) === name);
    if (byName) return byName;
  }
  return null;
};

export const reviewService = {
  /** GET /api/bookings/{id}/review (trả về null nếu 404 chưa có đánh giá) */
  getReviewByBooking: async (bookingId) => {
    try {
      const response = await api.get(`/api/bookings/${bookingId}/review`, { skipCache: true });
      return response.data ? normalizeReview(response.data) : null;
    } catch (error) {
      if (error?.response?.status === 404) {
        return null;
      }
      throw error;
    }
  },

  /** POST /api/bookings/{id}/review (ReviewRequest: { rating, comment }) */
  submitReview: async ({ bookingId, rating, comment = '' }) => {
    const numericRating = Number(rating);
    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      throw new Error('Choose a rating from 1 to 5 stars.');
    }
    if (bookingId === undefined || bookingId === null) {
      throw new Error('Session details are missing.');
    }
    const trimmed = String(comment || '').trim().slice(0, REVIEW_COMMENT_MAX);
    const response = await api.post(`/api/bookings/${bookingId}/review`, {
      rating: numericRating,
      comment: trimmed,
    });
    return normalizeReview(response.data);
  },

  /** PUT /api/bookings/{id}/review (cập nhật đánh giá đã gửi) */
  updateReview: async ({ bookingId, rating, comment = '' }) => {
    const numericRating = Number(rating);
    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      throw new Error('Choose a rating from 1 to 5 stars.');
    }
    if (bookingId === undefined || bookingId === null) {
      throw new Error('Session details are missing.');
    }
    const trimmed = String(comment || '').trim().slice(0, REVIEW_COMMENT_MAX);
    const response = await api.put(`/api/bookings/${bookingId}/review`, {
      rating: numericRating,
      comment: trimmed,
    });
    return normalizeReview(response.data);
  },
};

export default reviewService;
