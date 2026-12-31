import React, { useState, useEffect, useCallback } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { Calendar, Star } from 'lucide-react';
import { trainerService } from '../../services/trainerService';
import { bookingService } from '../../services/bookingService';
import { getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Card from '../../components/common/Card';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
import Spinner from '../../components/common/Spinner';
import Avatar from '../../components/common/Avatar';
import Badge from '../../components/common/Badge';
import { formatDateWithWeekday } from '../../utils/dateUtils';
import {
  PT_FIXED_SLOTS,
  PT_WEEKLY_SCHEDULES,
  PT_COURSE_DURATIONS,
  formatScheduleDaysLabel,
  isPatternConflictingWithOccupiedDays,
  toLocalDateInputValue,
  isSlotInPast,
} from '../../utils/ptSchedule';

const toShortTime = (t) => (t ? String(t).slice(0, 5) : '--:--');

export const BookPtPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();

  const queryParams = new URLSearchParams(location.search);
  const initialTrainerId = queryParams.get('trainerId');

  const [trainers, setTrainers] = useState([]);
  const [selectedTrainerId, setSelectedTrainerId] = useState(initialTrainerId || '');
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return toLocalDateInputValue(d);
  });
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [scheduleDays, setScheduleDays] = useState('MON,WED,FRI');
  const [durationWeeks, setDurationWeeks] = useState(4);
  const [schedule, setSchedule] = useState(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedTimeSlot, setSelectedTimeSlot] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    trainerService
      .getAllTrainers()
      .then((data) => {
        const active = data.filter((t) => t.isActive !== false);
        setTrainers(active);
        if (!selectedTrainerId && active.length > 0) {
          setSelectedTrainerId(String(active[0].id));
        }
      })
      .catch((e) => showToast(getApiErrorMessage(e, 'Couldn’t load trainers.'), 'error'))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadSlots = useCallback(async () => {
    if (!selectedTrainerId || !startDate) return;
    setLoadingSlots(true);
    try {
      const res = await trainerService.getTrainerSchedule(selectedTrainerId, startDate);
      setSchedule(res);
    } catch (err) {
      setSchedule(null);
      setSelectedTimeSlot('');
      showToast(getApiErrorMessage(err, 'Couldn’t load the trainer’s class schedule.'), 'error');
    } finally {
      setLoadingSlots(false);
    }
  }, [selectedTrainerId, startDate, showToast]);

  useEffect(() => {
    loadSlots();
  }, [loadSlots]);

  useEffect(() => {
    const timer = setInterval(() => setNowTick(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  const selectedTrainer = trainers.find((t) => String(t.id) === String(selectedTrainerId)) || trainers[0];
  const maxClasses = Number(schedule?.maxClasses ?? selectedTrainer?.maxClasses ?? 5);
  const activeClasses = Number(schedule?.activeClasses ?? selectedTrainer?.activeClasses ?? 0);
  const remainingClasses = Math.max(0, maxClasses - activeClasses);
  const isTrainerFull = remainingClasses <= 0;

  const rawSlots =
    Array.isArray(schedule?.slots) && schedule.slots.length > 0
      ? schedule.slots
      : PT_FIXED_SLOTS.map((s) => ({ ...s, available: true, status: 'AVAILABLE', occupiedDays: [] }));

  const now = new Date(nowTick);
  const slotsWithConflict = rawSlots.map((slot) => {
    const code = slot.code || `${toShortTime(slot.startTime)}-${toShortTime(slot.endTime)}`;
    const baseStatus = String(slot.status || 'AVAILABLE').toUpperCase();
    const patternConflict = isPatternConflictingWithOccupiedDays(scheduleDays, slot.occupiedDays);
    const isBlocked = baseStatus === 'BLOCKED';
    const isPast = isSlotInPast(startDate, slot.startTime || code.split('-')[0], now);
    const isAvailable = !isTrainerFull && !isBlocked && !isPast && baseStatus !== 'BOOKED' && !patternConflict;
    return {
      ...slot,
      code,
      baseStatus,
      isBlocked,
      isPast,
      patternConflict,
      isAvailable,
    };
  });

  useEffect(() => {
    const current = slotsWithConflict.find((s) => s.code === selectedTimeSlot);
    if (!current || !current.isAvailable) {
      const firstOpen = slotsWithConflict.find((s) => s.isAvailable);
      setSelectedTimeSlot(firstOpen ? firstOpen.code : '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schedule, scheduleDays, selectedTrainerId, startDate, nowTick]);

  const handleBooking = async (e) => {
    e.preventDefault();
    if (isTrainerFull) {
      showToast('This trainer has reached their maximum class capacity. Please pick another trainer.', 'warning');
      return;
    }
    if (!selectedTrainerId || !selectedTimeSlot) {
      showToast('Choose a trainer and an open fixed time slot.', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      const slotStartHm = selectedTimeSlot.split('-')[0];
      const payload = {
        userId: user?.id,
        trainerId: Number(selectedTrainerId),
        startDate,
        bookingDateTime: `${startDate}T${slotStartHm}:00`,
        timeSlot: selectedTimeSlot,
        scheduleDays,
        durationWeeks: Number(durationWeeks),
        note: note.trim() || `PT course (${formatScheduleDaysLabel(scheduleDays)}, ${durationWeeks} weeks)`,
      };

      await bookingService.bookPt(payload);
      showToast(
        `Request sent to ${selectedTrainer?.fullName}! Waiting for front desk or trainer approval.`,
        'success'
      );
      navigate('/client/training?tab=my-bookings');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Booking request failed.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <Spinner size="lg" className="my-12" />;

  return (
    <form onSubmit={handleBooking} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <Card className="lg:col-span-8 p-5 sm:p-8 border-zinc-200/80 divide-y divide-zinc-100">
        <section className="pb-7">
          <div className="flex items-center justify-between gap-3 mb-3">
            <label htmlFor="pt-trainer" className="text-sm font-semibold text-zinc-900">
              1. Trainer
            </label>
            <Link to="/trainers" className="text-xs font-semibold text-brand-700 hover:underline">
              View all trainers
            </Link>
          </div>
          <select
            id="pt-trainer"
            value={selectedTrainerId}
            onChange={(e) => setSelectedTrainerId(e.target.value)}
            className="w-full bg-white text-zinc-800 text-sm rounded-xl border border-zinc-200 px-3.5 py-2.5 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30"
            required
          >
            {trainers.map((tr) => (
              <option key={tr.id} value={tr.id}>
                {tr.fullName} — {tr.specialty}
              </option>
            ))}
          </select>

          {selectedTrainer && (
            <div className="mt-4 flex items-center gap-3">
              <Avatar
                name={selectedTrainer.fullName}
                src={selectedTrainer.avatarUrl}
                role="ROLE_TRAINER"
                size="md"
              />
              <span className="inline-flex items-center gap-1 text-sm font-bold text-zinc-900">
                <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-700" />
                {Number(selectedTrainer.rating || 0).toFixed(1)}
              </span>
              <Badge size="sm" status={isTrainerFull ? 'FULL' : 'ACTIVE'}>
                {isTrainerFull ? 'Full' : `${remainingClasses} open`}
              </Badge>
            </div>
          )}

          {isTrainerFull && (
            <p className="mt-3 text-sm text-rose-700">This trainer is full. Please choose another one.</p>
          )}
        </section>

        <section className="py-7">
          <span className="block text-sm font-semibold text-zinc-900 mb-3">2. Schedule</span>
          <div className="grid grid-cols-3 gap-3">
            {PT_WEEKLY_SCHEDULES.map((p) => (
              <button
                key={p.code}
                type="button"
                aria-pressed={scheduleDays === p.code}
                onClick={() => setScheduleDays(p.code)}
                className={`py-2.5 px-2 rounded-xl border text-xs font-bold text-center transition-all cursor-pointer ${
                  scheduleDays === p.code
                    ? 'bg-green-50 text-green-900 border-brand-500 ring-2 ring-brand-500/30'
                    : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Start date"
              type="date"
              icon={Calendar}
              value={startDate}
              min={toLocalDateInputValue()}
              onChange={(e) => setStartDate(e.target.value)}
              required
            />

            <div>
              <label htmlFor="pt-duration" className="block text-[13px] font-medium text-zinc-800 mb-1.5">
                Course duration
              </label>
              <select
                id="pt-duration"
                value={durationWeeks}
                onChange={(e) => setDurationWeeks(Number(e.target.value))}
                className="w-full h-11 bg-white text-zinc-800 text-sm rounded-[10px] border border-zinc-300 px-3.5 outline-none focus:border-brand-500 focus:ring-[3px] focus:ring-brand-500/20"
              >
                {PT_COURSE_DURATIONS.map((d) => (
                  <option key={d.weeks} value={d.weeks}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        <section className="pt-7">
          <span className="block text-sm font-semibold text-zinc-900 mb-3">3. Time slot (90 min)</span>
            {loadingSlots ? (
              <Spinner size="sm" className="my-8" />
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {slotsWithConflict.map((slot) => {
                  const selected = selectedTimeSlot === slot.code;
                  const badgeText = isTrainerFull
                    ? 'Full'
                    : slot.isBlocked
                    ? 'Blocked'
                    : slot.patternConflict || slot.baseStatus === 'BOOKED'
                    ? 'Taken'
                    : slot.isPast
                    ? 'Passed'
                    : 'Open';
                  const badgeStatus = isTrainerFull
                    ? 'FULL'
                    : slot.isBlocked
                    ? 'BLOCKED'
                    : slot.patternConflict || slot.baseStatus === 'BOOKED'
                    ? 'BOOKED'
                    : slot.isPast
                    ? 'PAST'
                    : 'AVAILABLE';

                  return (
                    <button
                      key={slot.code}
                      type="button"
                      disabled={!slot.isAvailable}
                      onClick={() => setSelectedTimeSlot(slot.code)}
                      className={`px-3 py-3 rounded-xl border text-sm font-semibold transition-all flex flex-col items-center gap-1 ${
                        !slot.isAvailable
                          ? 'bg-zinc-100 text-zinc-500 border-zinc-200 cursor-not-allowed'
                          : selected
                          ? 'bg-green-50 text-green-900 border-brand-500 ring-2 ring-brand-500/30 cursor-pointer'
                          : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50 cursor-pointer'
                      }`}
                    >
                      <span className="tabular-nums">
                        {toShortTime(slot.startTime)}–{toShortTime(slot.endTime)}
                      </span>
                      {!slot.isAvailable && (
                        <Badge size="sm" status={badgeStatus}>
                          {badgeText}
                        </Badge>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {!loadingSlots && !isTrainerFull && slotsWithConflict.every((s) => s.isPast) && (
              <p className="text-xs text-amber-700 font-medium">
                All fixed slots for {formatDateWithWeekday(startDate)} have already passed. Pick a later start date.
              </p>
            )}
        </section>
      </Card>

      <Card className="lg:col-span-4 lg:sticky lg:top-24 p-5 sm:p-6 border-zinc-200/80 space-y-5">
        <h3 className="text-sm font-bold text-zinc-900">Your booking</h3>

        <dl className="space-y-3 text-sm">
          {[
            ['Trainer', selectedTrainer?.fullName || '—'],
            ['Days', formatScheduleDaysLabel(scheduleDays)],
            ['Starts', formatDateWithWeekday(startDate)],
            ['Time', selectedTimeSlot || 'Not selected'],
            ['Duration', `${durationWeeks} weeks`],
          ].map(([term, value]) => (
            <div key={term} className="flex justify-between gap-4">
              <dt className="text-zinc-500">{term}</dt>
              <dd className="font-semibold text-zinc-900 text-right">{value}</dd>
            </div>
          ))}
        </dl>

        <details>
          <summary className="cursor-pointer text-sm font-medium text-zinc-600 hover:text-zinc-900">
            Add a note (optional)
          </summary>
          <textarea
            rows={3}
            aria-label="Training goals and notes"
            placeholder="Goals, injury history..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="mt-3 w-full bg-white text-zinc-800 text-sm rounded-xl border border-zinc-200 px-3 py-2 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30"
          />
        </details>

        <Button
          type="submit"
          variant="primary"
          size="md"
          disabled={!selectedTimeSlot || isTrainerFull}
          isLoading={submitting}
          className="w-full font-bold"
        >
          Send request
        </Button>
        <p className="text-xs text-zinc-500 text-center">Your trainer or front desk will confirm it.</p>
      </Card>
    </form>
  );
};

export default BookPtPage;
