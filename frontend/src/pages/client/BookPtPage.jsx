import React, { useState, useEffect, useCallback } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { Calendar, Clock, Star, ArrowLeft, Sparkles, Users, ShieldAlert } from 'lucide-react';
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
    <div className="max-w-7xl mx-auto space-y-4">
      {/* Compact Header Strip */}
      <div className="bg-white rounded-2xl border border-zinc-200/80 px-5 py-3.5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-zinc-900">
              Enroll with a <span className="text-brand-700">personal trainer</span>
            </h2>
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-sky-700 text-[11px] font-bold uppercase tracking-wider">
              <Sparkles className="w-3 h-3" /> 1-on-1 course
            </span>
          </div>
          <p className="text-zinc-500 text-xs">
            Pick an available trainer, weekly schedule and fixed 90-minute slot.
          </p>
        </div>

        <div className="shrink-0 flex items-center gap-2">
          <Link
            to="/trainers"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-zinc-50 text-zinc-800 font-semibold text-xs border border-zinc-200 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Trainers</span>
          </Link>
          <Link
            to="/client/training?tab=my-bookings"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-ink hover:bg-ink/90 text-white font-semibold text-xs transition-colors"
          >
            <Clock className="w-3.5 h-3.5" />
            <span>My bookings</span>
          </Link>
        </div>
      </div>

      {/* Balanced 2-Column Booking Form */}
      <form onSubmit={handleBooking} className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left Column: Trainer + Schedule + Date/Duration + Note */}
        <Card className="lg:col-span-7 p-4 sm:p-5 border-zinc-200/80 flex flex-col justify-between gap-3.5">
          <div className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5">
                Choose a trainer *
              </label>
              <select
                value={selectedTrainerId}
                onChange={(e) => setSelectedTrainerId(e.target.value)}
                className="w-full bg-white text-zinc-800 text-sm rounded-xl border border-zinc-200 px-3.5 py-2 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30"
                required
              >
                {trainers.map((tr) => {
                  const max = tr.maxClasses ?? 5;
                  const active = tr.activeClasses ?? 0;
                  return (
                    <option key={tr.id} value={tr.id}>
                      {tr.fullName} — {tr.specialty} ({active}/{max} classes · {Number(tr.rating || 0).toFixed(1)}★)
                    </option>
                  );
                })}
              </select>
            </div>

            {/* Inline Selected Trainer Preview */}
            {selectedTrainer && (
              <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/80 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar
                      name={selectedTrainer.fullName}
                      src={selectedTrainer.avatarUrl}
                      role="ROLE_TRAINER"
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-bold text-zinc-900 truncate">{selectedTrainer.fullName}</h4>
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-amber-700 shrink-0">
                          <Star className="w-3 h-3 fill-amber-500" />
                          {Number(selectedTrainer.rating || 0).toFixed(1)}
                        </span>
                      </div>
                      <p className="text-xs text-brand-700 font-semibold truncate">{selectedTrainer.specialty}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-zinc-500 inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-brand-600" />
                      {remainingClasses > 0 ? `${remainingClasses} open` : 'Full'}
                    </span>
                    <Badge size="sm" status={isTrainerFull ? 'FULL' : 'ACTIVE'}>
                      {activeClasses}/{maxClasses} classes
                    </Badge>
                  </div>
                </div>

                <div className="h-1.5 w-full rounded-full bg-zinc-200 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${isTrainerFull ? 'bg-rose-500' : 'bg-brand-500'}`}
                    style={{ width: `${Math.min(100, Math.round((activeClasses / Math.max(1, maxClasses)) * 100))}%` }}
                  />
                </div>

                {selectedTrainer.bio && (
                  <p className="text-xs text-zinc-600 leading-relaxed line-clamp-2">{selectedTrainer.bio}</p>
                )}
              </div>
            )}

            {isTrainerFull && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 text-rose-600" />
                <span>
                  <strong>{selectedTrainer?.fullName}</strong> is at full capacity ({activeClasses}/{maxClasses}). Please choose another trainer.
                </span>
              </div>
            )}

            {/* Weekly Schedule Pattern */}
            <div>
              <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5">
                Weekly schedule *
              </label>
              <div className="grid grid-cols-3 gap-2">
                {PT_WEEKLY_SCHEDULES.map((p) => (
                  <button
                    key={p.code}
                    type="button"
                    onClick={() => setScheduleDays(p.code)}
                    className={`py-2 px-2.5 rounded-xl border text-xs font-bold text-center transition-all cursor-pointer ${
                      scheduleDays === p.code
                        ? 'bg-green-50 text-green-900 border-brand-500 ring-2 ring-brand-500/30'
                        : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Start date *"
                labelRight={
                  startDate ? (
                    <span className="text-[11px] font-semibold text-green-800 bg-green-50 px-2 py-0.5 rounded-md border border-green-200">
                      {formatDateWithWeekday(startDate)}
                    </span>
                  ) : null
                }
                type="date"
                icon={Calendar}
                value={startDate}
                min={toLocalDateInputValue()}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />

              <div>
                <label className="block text-[13px] font-medium text-zinc-800 mb-1.5">
                  Course duration *
                </label>
                <select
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

            <div>
              <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1">
                Training goals &amp; notes
              </label>
              <textarea
                rows={2}
                placeholder="e.g. Muscle gain & posture correction, knee injury history..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full bg-white text-zinc-800 text-sm rounded-xl border border-zinc-200 px-3 py-2 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30"
              />
            </div>
          </div>
        </Card>

        {/* Right Column: Fixed Time Slots + Summary + Submit */}
        <Card className="lg:col-span-5 p-4 sm:p-5 border-zinc-200/80 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-2.5">
              <label className="text-xs font-bold text-zinc-800 uppercase tracking-wider">
                Fixed time slot (90 min) *
              </label>
              <span className="text-[11px] font-medium text-zinc-500">Pick 1 open slot</span>
            </div>

            {loadingSlots ? (
              <Spinner size="sm" className="my-8" />
            ) : (
              <div className="grid grid-cols-2 gap-2">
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
                      className={`px-2.5 py-2.5 rounded-xl border text-xs font-semibold text-left transition-all flex items-center justify-between gap-1.5 ${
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
                      <Badge size="sm" status={badgeStatus}>
                        {badgeText}
                      </Badge>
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
          </div>

          <div className="space-y-3 pt-2 border-t border-zinc-100">
            <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/80 space-y-1.5 text-xs">
              <div className="flex justify-between text-zinc-600">
                <span>Selected slot:</span>
                <span className="font-bold text-zinc-900">{selectedTimeSlot || 'None selected'} (90m)</span>
              </div>
              <div className="flex justify-between text-zinc-600">
                <span>Schedule:</span>
                <span className="font-bold text-zinc-900">{formatScheduleDaysLabel(scheduleDays)}</span>
              </div>
              <div className="flex justify-between text-zinc-600">
                <span>Duration:</span>
                <span className="font-bold text-zinc-900">{durationWeeks} weeks</span>
              </div>
              <div className="pt-1.5 mt-1 border-t border-zinc-200/70 text-[11px] text-amber-800">
                Starts as <strong>Pending approval</strong> until confirmed by your trainer or front desk.
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={!selectedTimeSlot || isTrainerFull}
              isLoading={submitting}
              className="w-full font-bold"
            >
              Submit PT request (Pending approval)
            </Button>
          </div>
        </Card>
      </form>
    </div>
  );
};

export default BookPtPage;