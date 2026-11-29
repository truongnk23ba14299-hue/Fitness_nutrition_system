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

  const rawSlots = Array.isArray(schedule?.slots) && schedule.slots.length > 0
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
      navigate('/client/my-bookings');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Booking request failed.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <Spinner size="lg" className="my-12" />;

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      {/* Hero Banner */}
      <div className="mb-1">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-3.5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-sky-50 border border-sky-200 text-sky-700 text-xs font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-sky-700" />
              <span>1-on-1 coaching course</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight leading-tight text-zinc-900">
              Enroll with a{' '}
              <span className="text-brand-700">personal trainer</span>
            </h2>
            <p className="text-zinc-600 text-xs sm:text-sm max-w-xl leading-relaxed">
              Pick a trainer with open class capacity, choose your weekly routine and fixed 90-minute time slot. Your request will be confirmed by the trainer or front desk.
            </p>
          </div>

          <div className="shrink-0 flex flex-wrap gap-3">
            <Link to="/trainers">
              <button
                type="button"
                className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-white hover:bg-zinc-50 text-zinc-900 font-bold text-xs border border-zinc-200 shadow-md transition-all hover:scale-105 active:scale-95 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Trainers</span>
              </button>
            </Link>
            <Link to="/client/my-bookings">
              <button
                type="button"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-ink text-white font-semibold text-xs shadow-[0_0_20px_rgba(56,189,248,0.4)] border border-sky-200 transition-all hover:scale-105 active:scale-95 cursor-pointer"
              >
                <Clock className="w-4 h-4 stroke-[2.5]" />
                <span>My bookings</span>
              </button>
            </Link>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Course Request Form */}
        <div className="lg:col-span-7">
          <Card className="p-6 sm:p-8 space-y-6 border-zinc-200/80">
            <form onSubmit={handleBooking} className="space-y-5">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5">
                  Choose a trainer *
                </label>
                <select
                  value={selectedTrainerId}
                  onChange={(e) => setSelectedTrainerId(e.target.value)}
                  className="w-full bg-white text-zinc-800 text-sm rounded-xl border border-zinc-200 px-3.5 py-2.5 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30"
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

              {isTrainerFull && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2.5">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <span>
                    <strong>{selectedTrainer?.fullName}</strong> is currently at full capacity ({activeClasses}/{maxClasses} classes). Please choose another trainer.
                  </span>
                </div>
              )}

              {/* Weekly Schedule Pattern */}
              <div>
                <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-2">
                  Weekly schedule *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {PT_WEEKLY_SCHEDULES.map((p) => (
                    <button
                      key={p.code}
                      type="button"
                      onClick={() => setScheduleDays(p.code)}
                      className={`p-3 rounded-xl border text-xs font-bold text-center transition-all cursor-pointer ${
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Input
                    label="Course start date *"
                    type="date"
                    icon={Calendar}
                    value={startDate}
                    min={toLocalDateInputValue()}
                    onChange={(e) => setStartDate(e.target.value)}
                    required
                  />
                  {startDate && (
                    <div className="text-xs font-semibold text-green-800 bg-green-50 px-2.5 py-1 rounded-lg border border-green-200 inline-flex items-center gap-1.5">
                      <span>{formatDateWithWeekday(startDate)}</span>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5">
                    Course duration *
                  </label>
                  <select
                    value={durationWeeks}
                    onChange={(e) => setDurationWeeks(Number(e.target.value))}
                    className="w-full bg-white text-zinc-800 text-sm rounded-xl border border-zinc-200 px-3.5 py-2.5 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30"
                  >
                    {PT_COURSE_DURATIONS.map((d) => (
                      <option key={d.weeks} value={d.weeks}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* 6 Fixed 90-minute Slots */}
              <div>
                <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-2">
                  Fixed time slot (90 minutes) *
                </label>
                {loadingSlots ? (
                  <Spinner size="sm" className="my-6" />
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {slotsWithConflict.map((slot) => {
                      const selected = selectedTimeSlot === slot.code;
                      const badgeText = isTrainerFull
                        ? 'Full'
                        : slot.isBlocked
                        ? 'Blocked'
                        : slot.patternConflict || slot.baseStatus === 'BOOKED'
                        ? 'Class taken'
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
                          className={`p-3 rounded-xl border text-xs font-semibold text-left transition-all flex items-center justify-between gap-2 ${
                            !slot.isAvailable
                              ? 'bg-zinc-100 text-zinc-500 border-zinc-200 cursor-not-allowed'
                              : selected
                              ? 'bg-green-50 text-green-900 border-brand-500 ring-2 ring-brand-500/30 cursor-pointer'
                              : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50 cursor-pointer'
                          }`}
                        >
                          <span>
                            {toShortTime(slot.startTime)} - {toShortTime(slot.endTime)}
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
                  <p className="mt-2 text-xs text-amber-700 font-medium">
                    All fixed slots for {formatDateWithWeekday(startDate)} have already passed. Pick a later start date.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5">
                  Training goals &amp; notes
                </label>
                <textarea
                  rows={3}
                  placeholder="e.g. Muscle gain & posture correction, knee injury history..."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full bg-white text-zinc-800 text-sm rounded-xl border border-zinc-200 p-3.5 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30"
                />
              </div>

              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                Your booking starts as <strong>Pending approval</strong> and will be confirmed by the front desk or your trainer.
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                disabled={!selectedTimeSlot || isTrainerFull}
                isLoading={submitting}
                className="w-full shadow-lg"
              >
                Submit PT request (Pending approval)
              </Button>
            </form>
          </Card>
        </div>

        {/* Right Column: Trainer Preview Card */}
        <div className="lg:col-span-5 space-y-6">
          <Card className="p-6 border-zinc-200/80 space-y-4">
            <h3 className="text-sm font-bold text-zinc-900 border-b border-zinc-100 pb-3">
              Your trainer
            </h3>

            {selectedTrainer && (
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <Avatar
                    name={selectedTrainer.fullName}
                    src={selectedTrainer.avatarUrl}
                    role="ROLE_TRAINER"
                    size="lg"
                  />
                  <div>
                    <h4 className="text-base font-bold text-zinc-900">{selectedTrainer.fullName}</h4>
                    <p className="text-xs text-brand-700 font-semibold">{selectedTrainer.specialty}</p>
                    <div className="flex items-center gap-2 text-xs font-bold text-amber-700 mt-1">
                      <span className="inline-flex items-center gap-1">
                        <Star className="w-3.5 h-3.5 fill-amber-500" />
                        {Number(selectedTrainer.rating || 0).toFixed(1)} / 5.0
                      </span>
                    </div>
                  </div>
                </div>

                {/* Class Capacity Bar */}
                <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/80 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-zinc-600 flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-brand-600" /> Active class load
                    </span>
                    <Badge size="sm" status={isTrainerFull ? 'FULL' : 'ACTIVE'}>
                      {activeClasses}/{maxClasses} classes
                    </Badge>
                  </div>
                  <div className="h-2 w-full rounded-full bg-zinc-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${isTrainerFull ? 'bg-rose-500' : 'bg-brand-500'}`}
                      style={{ width: `${Math.min(100, Math.round((activeClasses / Math.max(1, maxClasses)) * 100))}%` }}
                    />
                  </div>
                  <p className="text-zinc-500">
                    {isTrainerFull
                      ? 'No remaining class slots right now.'
                      : `${remainingClasses} open class slot${remainingClasses > 1 ? 's' : ''} available.`}
                  </p>
                </div>

                {selectedTrainer.bio && (
                  <div className="p-3.5 bg-zinc-50 rounded-xl border border-zinc-100 text-xs text-zinc-600 leading-relaxed">
                    {selectedTrainer.bio}
                  </div>
                )}

                <div className="border-t border-zinc-100 pt-3 space-y-2 text-xs">
                  <div className="flex justify-between text-zinc-600">
                    <span>Session length:</span>
                    <span className="font-bold text-zinc-800">90 minutes</span>
                  </div>
                  <div className="flex justify-between text-zinc-600">
                    <span>Schedule:</span>
                    <span className="font-bold text-zinc-800">{formatScheduleDaysLabel(scheduleDays)}</span>
                  </div>
                  <div className="flex justify-between text-zinc-600">
                    <span>Duration:</span>
                    <span className="font-bold text-zinc-800">{durationWeeks} weeks</span>
                  </div>
                  <div className="flex justify-between text-zinc-600">
                    <span>Confirmation:</span>
                    <span className="font-bold text-amber-700">Trainer or front desk approval</span>
                  </div>
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};

export default BookPtPage;
