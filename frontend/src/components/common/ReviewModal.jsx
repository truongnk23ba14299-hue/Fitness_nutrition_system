import React, { useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import Modal from './Modal';
import Button from './Button';
import StarRating, { RATING_LABELS } from './StarRating';
import { REVIEW_COMMENT_MAX } from '../../services/reviewService';

/**
 * ReviewModal – đánh giá HLV sau buổi tập.
 * @param {boolean} isOpen
 * @param {() => void} onClose
 * @param {(data: {rating: number, comment: string}) => Promise<void>|void} onSubmit
 * @param {string} trainerName
 * @param {string} sessionLabel  ví dụ "09:00 • 18-11-2026"
 * @param {object|null} initialReview  đánh giá đã có (chế độ sửa)
 */
export const ReviewModal = ({
  isOpen,
  onClose,
  onSubmit,
  trainerName = 'Trainer',
  sessionLabel = '',
  initialReview = null,
}) => {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const isEdit = !!initialReview;

  useEffect(() => {
    if (isOpen) {
      setRating(initialReview?.rating || 0);
      setComment(initialReview?.comment || '');
      setError('');
      setSubmitting(false);
    }
  }, [isOpen, initialReview]);

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (!rating || rating < 1 || rating > 5) {
      setError('Pick a rating (1–5 stars) before submitting.');
      return;
    }
    if (comment.trim().length > REVIEW_COMMENT_MAX) {
      setError(`Comments can be at most ${REVIEW_COMMENT_MAX} characters.`);
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await onSubmit?.({ rating, comment: comment.trim() });
    } catch (err) {
      setError(err?.message || 'Couldn’t submit your review. Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const remaining = REVIEW_COMMENT_MAX - comment.length;

  return (
    <Modal
      isOpen={isOpen}
      onClose={submitting ? () => {} : onClose}
      title={isEdit ? 'Edit trainer review' : 'Rate your trainer'}
      maxWidth="max-w-md"
      footer={
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Later
          </Button>
          <Button variant="emerald" isLoading={submitting} onClick={handleSubmit}>
            {isEdit ? 'Update review' : 'Submit review'}
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        <div className="text-center space-y-1">
          <p className="text-sm text-zinc-600">
            How was your session with <strong className="text-zinc-900">{trainerName}</strong> ?
          </p>
          {sessionLabel && <p className="text-xs text-zinc-500">{sessionLabel}</p>}
        </div>

        <div className="flex flex-col items-center gap-2 py-3 rounded-2xl bg-amber-50/60 border border-amber-100">
          <StarRating
            value={rating}
            onChange={(v) => {
              setRating(v);
              if (error) setError('');
            }}
            size="xl"
            label={`Pick a star rating for your trainer ${trainerName}`}
            disabled={submitting}
          />
          <span className="text-xs font-bold text-amber-700 min-h-[1rem]" aria-live="polite">
            {rating ? `${rating}/5 – ${RATING_LABELS[rating]}` : 'Tap a star to choose'}
          </span>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="review-comment" className="text-xs font-bold text-zinc-700">
            Comment <span className="font-normal text-zinc-500">(optional)</span>
          </label>
          <textarea
            id="review-comment"
            rows={4}
            maxLength={REVIEW_COMMENT_MAX}
            value={comment}
            onChange={(e) => setComment(e.target.value.slice(0, REVIEW_COMMENT_MAX))}
            disabled={submitting}
            placeholder="Share your experience: coaching technique, energy, punctuality..."
            aria-describedby="review-comment-count"
            className="w-full text-sm px-3.5 py-2.5 rounded-2xl border border-zinc-200 bg-white outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 transition-all resize-none"
          />
          <div
            id="review-comment-count"
            className={`text-xs text-right ${remaining <= 50 ? 'text-amber-700' : 'text-zinc-500'}`}
          >
            {comment.length}/{REVIEW_COMMENT_MAX} characters
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-px" />
            <span>{error}</span>
          </div>
        )}
      </form>
    </Modal>
  );
};

export default ReviewModal;
