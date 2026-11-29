import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Star,
  Calendar,
  ArrowLeft,
  Mail,
  Phone,
  ShieldCheck,
  MessageSquareText,
  Award,
  ArrowRight,
} from 'lucide-react';
import { trainerService } from '../../services/trainerService';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';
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

  return (
    <div className="bg-zinc-50/90 py-8 md:py-14 min-h-screen border-b border-zinc-200/70">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <Link
          to="/trainers"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-zinc-200/90 shadow-2xs text-xs font-semibold text-zinc-700 hover:text-brand-700 hover:border-green-300 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to trainers
        </Link>

        {/* Profile Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left Column */}
          <div className="lg:col-span-5 space-y-6">
            <div className="relative rounded-3xl overflow-hidden border-2 border-zinc-200/90 ring-4 ring-white shadow-elevated bg-zinc-900">
              {trainer.avatarUrl ? (
                <img
                  src={trainer.avatarUrl}
                  alt={trainer.fullName}
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-full h-96 sm:h-[440px] object-cover object-top"
                />
              ) : (
                <div className="w-full h-96 flex items-center justify-center bg-zinc-800">
                  <Avatar name={trainer.fullName} size="xl" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/65 via-transparent to-transparent pointer-events-none" />
              <div className="absolute bottom-4 left-4 right-4 p-3.5 rounded-2xl bg-white/95 border border-white shadow-xs flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-green-100 text-green-700 flex items-center justify-center shrink-0">
                    <Award className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-extrabold text-zinc-900">
                      {trainer.experienceYears} years of experience
                    </div>
                    <div className="text-xs text-brand-700 font-semibold">
                      FitLife trainer
                    </div>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-xs font-extrabold text-amber-700">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  {rating.toFixed(1)}
                </span>
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-zinc-200/95 shadow-card overflow-hidden">
              <div className="h-1.5 w-full bg-brand-500 " />
              <div className="p-5 sm:p-6 space-y-3">
                <h4 className="text-xs font-extrabold text-zinc-800 uppercase tracking-wider">
                  Contact &amp; bookings
                </h4>
                <div className="space-y-2.5 text-xs text-zinc-700">
                  {trainer.email && (
                    <div className="flex items-center gap-3 p-2.5 rounded-xl bg-zinc-50 border border-zinc-200/70">
                      <div className="w-7 h-7 rounded-lg bg-green-100 text-green-700 flex items-center justify-center shrink-0">
                        <Mail className="w-3.5 h-3.5" />
                      </div>
                      <span className="font-semibold">{trainer.email}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-3 p-2.5 rounded-xl bg-zinc-50 border border-zinc-200/70">
                    <div className="w-7 h-7 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                      <Phone className="w-3.5 h-3.5" />
                    </div>
                    <span className="font-semibold">
                      {trainer.phone || 'Book via the club hotline 1900 8899'}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 p-2.5 rounded-xl bg-green-50/70 border border-green-200/80 text-green-800">
                    <div className="w-7 h-7 rounded-lg bg-brand-500 text-ink flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-3.5 h-3.5" />
                    </div>
                    <span className="font-bold">
                      {trainer.isActive === false
                        ? 'Not taking new bookings'
                        : isFull
                        ? `Class capacity full (${activeClasses}/${maxClasses} classes)`
                        : `Accepting students (${activeClasses}/${maxClasses} classes)`}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white rounded-3xl border border-zinc-200/95 shadow-elevated overflow-hidden">
              <div className="h-1.5 w-full bg-ink" />
              <div className="p-6 sm:p-8 space-y-5">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-2.5">
                    <Badge status="ROLE_TRAINER">Personal trainer</Badge>
                    <div className="flex items-center gap-1 text-xs font-bold text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
                      <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                      <span>{rating.toFixed(1)} / 5.0</span>
                    </div>
                  </div>

                  <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-900">{trainer.fullName}</h1>
                  <p className="text-sm font-bold text-brand-700 mt-1">
                    {trainer.experienceYears} years of fitness &amp; nutrition coaching
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-green-50/70 border border-green-200/80 text-xs sm:text-sm font-semibold text-green-950">
                  <strong>Specialties:</strong> {trainer.specialty}
                </div>

                <div className="space-y-1.5">
                  <h3 className="text-xs font-extrabold text-zinc-800 uppercase tracking-wider">
                    Coaching philosophy &amp; experience
                  </h3>
                  <p className="text-sm text-zinc-600 leading-relaxed">{trainer.bio}</p>
                </div>
              </div>
            </div>

            {/* Live Backend Schedule Preview */}
            <div className="bg-white rounded-3xl border border-zinc-200/95 shadow-card p-6 sm:p-7 space-y-5">
              <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
                <h3 className="text-sm font-extrabold text-zinc-900 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-brand-600" /> Fixed 90-minute slots &amp; class load
                </h3>
                <span className="px-2.5 py-1 rounded-lg bg-zinc-100 text-xs text-zinc-700 font-bold">
                  {activeClasses}/{maxClasses} classes
                </span>
              </div>

              {slots.length === 0 ? (
                <p className="text-xs text-zinc-500 text-center py-4">
                  No slots to show right now. Check the booking page to pick a weekly routine.
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {slots.map((slot, idx) => {
                    const st = String(slot.status || (slot.available ? 'AVAILABLE' : 'BOOKED')).toUpperCase();
                    const isAvailable = Boolean(slot.available) && (st === 'AVAILABLE' || st === 'PARTIAL');
                    return (
                      <div
                        key={idx}
                        className={`p-3 rounded-xl border text-center ${
                          !isAvailable
                            ? 'bg-zinc-50 border-zinc-200 text-zinc-500'
                            : st === 'PARTIAL'
                            ? 'bg-amber-50/70 border-amber-200 text-amber-900 font-bold'
                            : 'bg-green-50/70 border-green-300 text-green-900 font-bold'
                        }`}
                      >
                        <span className="block text-xs">
                          {toShortTime(slot.startTime)} - {toShortTime(slot.endTime)}
                        </span>
                        <span className="block text-xs mt-0.5 font-semibold">
                          {st === 'BLOCKED'
                            ? 'Trainer busy'
                            : st === 'FULL' || isFull
                            ? 'Class full'
                            : st === 'BOOKED'
                            ? 'Fully booked'
                            : st === 'PARTIAL'
                            ? 'Some days open'
                            : '● Open'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="pt-1">
                {isFull || trainer.isActive === false ? (
                  <Button variant="secondary" size="lg" disabled className="w-full">
                    {trainer.isActive === false ? 'Trainer currently inactive' : `Trainer full (${activeClasses}/${maxClasses} classes)`}
                  </Button>
                ) : (
                  <Link to={`/client/book-pt?trainerId=${trainer.id}`} className="block w-full">
                    <Button
                      variant="emerald"
                      size="lg"
                      className="w-full bg-brand-500 font-extrabold shadow-md"
                    >
                      <span>Request PT course with {trainer.fullName}</span>
                      <ArrowRight className="w-4 h-4" />
                    </Button>
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Rating Section */}
        <section aria-labelledby="trainer-reviews-heading">
          <div className="bg-white rounded-3xl border border-zinc-200/95 shadow-card p-6 sm:p-8">
            <div className="flex items-center gap-2 border-b border-zinc-100 pb-3 mb-6">
              <MessageSquareText className="w-4 h-4 text-brand-600" />
              <h2 id="trainer-reviews-heading" className="text-base font-extrabold text-zinc-900">
                Trainer reviews &amp; rating
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-4">
                <div className="p-5 rounded-3xl bg-zinc-50 border border-amber-200/80 text-center space-y-2">
                  <div className="text-5xl font-extrabold text-zinc-900 tracking-tight tabular-nums">
                    {rating.toFixed(1)}
                  </div>
                  <StarRating value={rating} size="md" className="justify-center" />
                  <p className="text-xs text-zinc-600">Profile rating</p>
                </div>
              </div>

              <div className="lg:col-span-8">
                {reviews.length === 0 ? (
                  <div className="flex flex-col items-center justify-center text-center p-6 rounded-3xl border border-dashed border-zinc-200 bg-zinc-50/70">
                    <MessageSquareText className="w-8 h-8 text-zinc-300 mb-2" />
                    <p className="text-sm font-bold text-zinc-700">No client reviews yet</p>
                    <p className="text-xs text-zinc-500 mt-1 max-w-md leading-relaxed">
                      Clients can rate and review each completed session on the &ldquo;My bookings&rdquo; page.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs text-zinc-500 pb-1">
                      <span className="font-bold text-zinc-700">Client reviews ({reviews.length})</span>
                    </div>
                    <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                      {reviews.map((r) => (
                        <div
                          key={r.id}
                          className="p-4 rounded-2xl bg-zinc-50/80 border border-zinc-200/80 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-2.5">
                              <Avatar name={r.userName || 'Member'} size="sm" />
                              <div>
                                <p className="text-xs font-bold text-zinc-900">{r.userName || 'FitLife member'}</p>
                                {r.createdAt && (
                                  <p className="text-xs text-zinc-500">{formatDate(r.createdAt)}</p>
                                )}
                              </div>
                            </div>
                            <StarRating value={Number(r.rating || 0)} size="sm" />
                          </div>
                          {r.comment && (
                            <p className="text-xs text-zinc-700 leading-relaxed">{r.comment}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default TrainerDetailPage;
