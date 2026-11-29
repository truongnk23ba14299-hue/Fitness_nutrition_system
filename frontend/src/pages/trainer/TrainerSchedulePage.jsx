import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Clock, User, Sparkles, Lock, Unlock, Users } from 'lucide-react';
import { trainerService } from '../../services/trainerService';
import { getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';
import Spinner from '../../components/common/Spinner';
import { formatDate } from '../../utils/dateUtils';
import { formatScheduleDaysLabel, toLocalDateInputValue } from '../../utils/ptSchedule';

const toShortTime = (t) => (t ? String(t).slice(0, 5) : '--:--');

export const TrainerSchedulePage = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [selectedDate, setSelectedDate] = useState(() => toLocalDateInputValue());
  const [schedule, setSchedule] = useState(null);
  const [loading, setLoading] = useState(true);
  const [togglingTime, setTogglingTime] = useState('');

  const loadSchedule = useCallback(async () => {
    setLoading(true);
    try {
      const data = await trainerService.getMyTrainerSchedule(selectedDate);
      setSchedule(data);
    } catch (e) {
      showToast(getApiErrorMessage(e, 'Couldn’t load your class schedule.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [selectedDate, showToast]);

  useEffect(() => {
    loadSchedule();
  }, [loadSchedule]);

  const findSlotBookings = (slot) => {
    const list = Array.isArray(schedule?.busyBookings) ? schedule.busyBookings : [];
    const slotCode = slot.code || `${toShortTime(slot.startTime)}-${toShortTime(slot.endTime)}`;
    return list.filter((b) => {
      if (b.timeSlot) return b.timeSlot === slotCode;
      if (!b?.bookingDateTime) return false;
      const dt = new Date(b.bookingDateTime);
      if (isNaN(dt.getTime())) return false;
      const hm = `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
      return hm === toShortTime(slot.startTime);
    });
  };

  const handleToggleSlot = async (slot) => {
    const matches = findSlotBookings(slot);
    if (matches.length > 0) return;
    const isBlocked = String(slot.status).toUpperCase() === 'BLOCKED';
    const rawTime = String(slot.startTime || '');
    const normalizedTime = rawTime.length === 5 ? `${rawTime}:00` : rawTime.slice(0, 8);
    const slotStart = `${selectedDate}T${normalizedTime}`;

    setTogglingTime(rawTime);
    try {
      await trainerService.updateBlockedSlot({
        slotStart,
        reason: isBlocked ? '' : 'Trainer blocked this slot',
        blocked: !isBlocked,
      });
      await loadSchedule();
      showToast(
        isBlocked ? 'Slot reopened for course requests.' : 'Slot blocked as busy.',
        'success'
      );
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t update the slot status.'), 'error');
    } finally {
      setTogglingTime('');
    }
  };

  const maxClasses = Number(schedule?.maxClasses ?? 5);
  const activeClasses = Number(schedule?.activeClasses ?? 0);

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <div className="mb-1">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-3.5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-sky-50 border border-sky-200 text-sky-700 text-xs font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-sky-700" />
              <span>Coaching operations &amp; class load</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight leading-tight text-zinc-900">
              My class{' '}
              <span className="text-brand-700">schedule &amp; capacity</span>
            </h2>
            <p className="text-zinc-600 text-xs sm:text-sm max-w-xl leading-relaxed">
              Manage your 6 fixed 90-minute time slots and track active private classes within your capacity limit.
            </p>
          </div>

          <div className="shrink-0 flex flex-wrap items-center gap-3">
            <div className="bg-white px-4 py-2.5 rounded-2xl border border-zinc-200 shadow-sm flex items-center gap-2 text-xs font-bold text-zinc-800">
              <Users className="w-4 h-4 text-brand-600" />
              <span>Active classes: {activeClasses}/{maxClasses}</span>
            </div>
            <div className="flex items-center gap-2.5 bg-white px-4 py-2.5 rounded-2xl border border-zinc-200 shadow-sm">
              <Calendar className="w-4 h-4 text-sky-700" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-transparent text-zinc-900 font-semibold text-xs outline-none cursor-pointer"
              />
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <Spinner size="lg" className="my-12" />
      ) : (
        <Card className="p-6 border-zinc-200/80 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-zinc-100">
            <div>
              <h3 className="text-sm font-bold text-zinc-800">
                Fixed 90-minute slots ({formatDate(selectedDate)})
              </h3>
              <p className="text-xs text-zinc-500">Trainer: {schedule?.trainerName || user?.fullName}</p>
            </div>
            <div className="flex items-center gap-4 text-xs font-medium">
              <span className="flex items-center gap-1.5 text-brand-700">
                <span className="w-2.5 h-2.5 rounded-full bg-brand-500" /> Open
              </span>
              <span className="flex items-center gap-1.5 text-amber-700">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Partial / Blocked
              </span>
              <span className="flex items-center gap-1.5 text-sky-700">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-500" /> Class booked
              </span>
            </div>
          </div>

          {!schedule?.slots?.length ? (
            <div className="py-10 text-center text-xs text-zinc-500">
              No slot data available.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {schedule.slots.map((slot, idx) => {
                const st = String(slot.status || 'AVAILABLE').toUpperCase();
                const slotBookings = findSlotBookings(slot);
                const hasClass = slotBookings.length > 0;
                const isBlocked = st === 'BLOCKED';
                const slotTimeLabel = `${toShortTime(slot.startTime)} - ${toShortTime(slot.endTime)}`;
                const isBusyThisSlot = togglingTime === String(slot.startTime || '');

                return (
                  <div
                    key={idx}
                    className={`p-4 rounded-2xl border transition-all flex flex-col justify-between ${
                      hasClass
                        ? 'bg-sky-50/70 border-sky-200 text-zinc-700'
                        : isBlocked
                        ? 'bg-zinc-50 border-zinc-200 text-zinc-700'
                        : 'bg-green-50/40 border-green-200 text-zinc-800 shadow-sm'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-zinc-400" /> {slotTimeLabel}
                        </span>
                        <Badge size="sm" status={st}>
                          {st}
                        </Badge>
                      </div>

                      <div className="text-xs font-medium text-zinc-600 mb-2 space-y-1.5">
                        {hasClass ? (
                          slotBookings.map((b) => (
                            <div key={b.id} className="p-2 rounded-xl bg-white border border-sky-100 space-y-0.5">
                              <div className="flex items-center justify-between gap-1">
                                <span className="flex items-center gap-1 font-bold text-zinc-900 truncate">
                                  <User className="w-3 h-3 text-blue-600 shrink-0" />
                                  {b.userName || `Client #${b.userId}`}
                                </span>
                                <Badge size="sm" status={b.status}>{b.status}</Badge>
                              </div>
                              <p className="text-xs text-brand-700 font-semibold">
                                {formatScheduleDaysLabel(b.scheduleDays)}
                                {b.durationWeeks ? ` · ${b.durationWeeks}w` : ''}
                              </p>
                              {b.note && <p className="text-xs text-zinc-500 truncate">{b.note}</p>}
                            </div>
                          ))
                        ) : isBlocked ? (
                          'Blocked for this date (not bookable)'
                        ) : (
                          'Open for new PT class requests'
                        )}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-zinc-200/60 mt-2">
                      {hasClass && slotBookings.some((b) => String(b.status).toUpperCase() === 'PENDING') ? (
                        <Link to="/trainer/sessions" className="block w-full">
                          <Button variant="primary" size="sm" className="w-full text-xs">
                            Review pending request
                          </Button>
                        </Link>
                      ) : hasClass ? (
                        <Button variant="secondary" size="sm" className="w-full text-xs" disabled>
                          Has active class
                        </Button>
                      ) : (
                        <Button
                          variant={isBlocked ? 'secondary' : 'outline'}
                          size="sm"
                          disabled={isBusyThisSlot}
                          className="w-full text-xs"
                          onClick={() => handleToggleSlot(slot)}
                        >
                          {isBlocked ? (
                            <>
                              <Unlock className="w-3.5 h-3.5" />
                              {isBusyThisSlot ? 'Opening...' : 'Reopen slot'}
                            </>
                          ) : (
                            <>
                              <Lock className="w-3.5 h-3.5" />
                              {isBusyThisSlot ? 'Blocking...' : 'Block this slot'}
                            </>
                          )}
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}
    </div>
  );
};

export default TrainerSchedulePage;
