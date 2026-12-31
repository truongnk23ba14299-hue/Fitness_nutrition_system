import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
} from 'lucide-react';
import { trainerService } from '../../services/trainerService';
import Button from '../../components/common/Button';
import Spinner from '../../components/common/Spinner';
import Avatar from '../../components/common/Avatar';
import StarRating from '../../components/common/StarRating';
import { formatDate } from '../../utils/dateUtils';

const toShortTime = (t) => (t ? String(t).slice(0, 5) : '--:--');

export const TrainerDetailPage = () => {
  const { id } = useParams();
  const [trainer, setTrainer] = useState(null);
  const [schedule, setSchedule] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.allSettled([
      trainerService.getTrainerById(id),
      trainerService.getTrainerSchedule(id),
      trainerService.getTrainerReviews(id),
    ])
      .then(([tRes, sRes, rRes]) => {
        if (!active) return;
        if (tRes.status === 'fulfilled') setTrainer(tRes.value);
        if (sRes.status === 'fulfilled') setSchedule(sRes.value);
        if (rRes.status === 'fulfilled') setReviews(Array.isArray(rRes.value) ? rRes.value : []);
      })
      .catch((err) => console.error(err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) return <Spinner size="lg" className="my-20" />;

  if (!trainer) {
    return (
      <div className="max-w-3xl mx-auto py-20 text-center">
        <p className="text-zinc-500 mb-4">Trainer not found.</p>
        <Link to="/trainers">
          <Button variant="secondary">Back to list</Button>
        </Link>
      </div>
    );
  }

  const rating = Number(trainer.rating || 0);
  const slots = Array.isArray(schedule?.slots) ? schedule.slots : [];
  const maxClasses = Number(schedule?.maxClasses ?? trainer.maxClasses ?? 5);
  const activeClasses = Number(schedule?.activeClasses ?? trainer.activeClasses ?? 0);
  const remainingClasses = Math.max(0, maxClasses - activeClasses);
  const isFull = remainingClasses <= 0;

  // Dữ liệu có sẵn hậu tố "(PT)" trong tên, không cần lặp lại ở tiêu đề lớn
  const displayName = String(trainer.fullName || '').replace(/\s*\(PT\)\s*$/i, '');
  const inactive = trainer.isActive === false;
  const hasPartial = slots.some((slot) => String(slot.status || '').toUpperCase() === 'PARTIAL');

  const stats = [
    { value: `${rating.toFixed(1)}★`, label: `${reviews.length} review${reviews.length === 1 ? '' : 's'}` },
    { value: trainer.experienceYears, label: 'years coaching' },
    { value: remainingClasses, label: `of ${maxClasses} class spots open` },
  ];

  return (
    <div className="bg-zinc-50 min-h-screen">
      <header className="bg-ink text-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 md:py-12">
          <Link to="/trainers" className="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-white">
            <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Trainers
          </Link>

          <div className="mt-6 grid gap-8 md:grid-cols-[minmax(0,1fr)_320px] md:items-center">
            <div className="space-y-7">
              <div>
                <h1 className="heading-display text-5xl sm:text-7xl">{displayName}</h1>
                <p className="mt-3 text-lg text-brand-500 font-semibold">{trainer.specialty}</p>
              </div>

              <dl className="flex flex-wrap gap-x-10 gap-y-4">
                {stats.map((stat) => (
                  <div key={stat.label} className="flex flex-col-reverse">
                    <dt className="text-xs text-zinc-400">{stat.label}</dt>
                    <dd className="heading-display text-4xl tabular-nums">{stat.value}</dd>
                  </div>
                ))}
              </dl>

              <div className="space-y-3">
                {isFull || inactive ? (
                  <p className="text-sm font-semibold text-rose-300">
                    {inactive ? 'Not taking new bookings' : 'All class spots are taken'}
                  </p>
                ) : (
                  <Link to={`/client/book-pt?trainerId=${trainer.id}`} className="inline-block">
                    <Button variant="primary" size="lg">
                      Book a course <ArrowRight className="w-4 h-4" />
                    </Button>
                  </Link>
                )}
                <p className="text-xs text-zinc-500">
                  Or call {trainer.phone || '1900 8899'}
                  {trainer.email ? ` · ${trainer.email}` : ''}
                </p>
              </div>
            </div>

            <div className="order-first md:order-none aspect-[4/5] max-w-[320px] w-full mx-auto rounded-2xl overflow-hidden bg-zinc-800">
              {trainer.avatarUrl ? (
                <img
                  src={trainer.avatarUrl}
                  alt={trainer.fullName}
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <Avatar name={trainer.fullName} size="xl" />
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 md:py-14 divide-y divide-zinc-200">
        {trainer.bio && (
          <section className="pb-10 grid gap-3 md:grid-cols-[200px_minmax(0,1fr)]">
            <h2 className="heading-display text-2xl text-zinc-900">About</h2>
            <p className="text-base text-zinc-700 leading-relaxed max-w-2xl">{trainer.bio}</p>
          </section>
        )}

        <section className="py-10 grid gap-3 md:grid-cols-[200px_minmax(0,1fr)]">
          <h2 className="heading-display text-2xl text-zinc-900">Time slots</h2>
          {slots.length === 0 ? (
            <p className="text-sm text-zinc-500">No slots to show right now.</p>
          ) : (
            <div className="space-y-3">
              <ul className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-w-lg text-center">
                {slots.map((slot, idx) => {
                  const st = String(slot.status || (slot.available ? 'AVAILABLE' : 'BOOKED')).toUpperCase();
                  const isAvailable = !isFull && Boolean(slot.available) && (st === 'AVAILABLE' || st === 'PARTIAL');
                  return (
                    <li
                      key={idx}
                      className={`whitespace-nowrap px-3 py-2 rounded-full border text-sm font-semibold tabular-nums ${
                        isAvailable
                          ? 'bg-white border-zinc-300 text-zinc-900'
                          : 'border-zinc-200 text-zinc-400 line-through'
                      }`}
                    >
                      {toShortTime(slot.startTime)}–{toShortTime(slot.endTime)}
                      {isAvailable && st === 'PARTIAL' && <span className="text-brand-600"> *</span>}
                      {!isAvailable && <span className="sr-only"> not available</span>}
                    </li>
                  );
                })}
              </ul>
              <p className="text-xs text-zinc-500">
                90 minutes each.{hasPartial ? ' * Open on some days only.' : ''}
              </p>
            </div>
          )}
        </section>

        <section className="pt-10 grid gap-3 md:grid-cols-[200px_minmax(0,1fr)]">
          <h2 className="heading-display text-2xl text-zinc-900">Reviews</h2>
          {reviews.length === 0 ? (
            <p className="text-sm text-zinc-500">No client reviews yet.</p>
          ) : (
            <ul className="space-y-8 max-w-2xl">
              {reviews.map((r) => (
                <li key={r.id} className="space-y-2">
                  <StarRating value={Number(r.rating || 0)} size="sm" />
                  {r.comment && <p className="text-lg text-zinc-800 leading-relaxed">“{r.comment}”</p>}
                  <p className="text-xs text-zinc-500">
                    {r.userName || 'FitLife member'}
                    {r.createdAt ? ` · ${formatDate(r.createdAt)}` : ''}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};

export default TrainerDetailPage;
