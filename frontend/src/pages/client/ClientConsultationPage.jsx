import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessagesSquare, Sparkles, Apple, Salad, Info, Dumbbell, Clock } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { userService } from '../../services/userService';
import { nutritionService } from '../../services/nutritionService';
import { bookingService } from '../../services/bookingService';
import ConsultationChat, { CONSULTATION_POLL_MS } from '../../components/nutrition/ConsultationChat';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';
import Avatar from '../../components/common/Avatar';
import Button from '../../components/common/Button';

export const ClientConsultationPage = () => {
  const { user } = useAuth();
  const [profileId, setProfileId] = useState(null);
  const [trainers, setTrainers] = useState([]);
  const [summaries, setSummaries] = useState([]);
  const [selectedTrainerId, setSelectedTrainerId] = useState('');
  const [hasPendingBooking, setHasPendingBooking] = useState(false);
  const [loadingTrainers, setLoadingTrainers] = useState(true);
  const clientId = user?.id ?? profileId;

  const refreshSummaries = useCallback(async () => {
    try {
      const list = await nutritionService.getUnreadSummary();
      setSummaries(Array.isArray(list) ? list : []);
    } catch {
      // Bỏ qua lỗi polling nền
    }
  }, []);

  useEffect(() => {
    if (user?.id) return undefined;
    let active = true;
    userService
      .getMyProfile()
      .then((p) => active && setProfileId(p?.id ?? null))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?.id]);

  useEffect(() => {
    let active = true;
    setLoadingTrainers(true);
    Promise.allSettled([
      nutritionService.getMyConsultationTrainers(),
      bookingService.getMyBookings(),
      nutritionService.getUnreadSummary(),
    ])
      .then(([trainerRes, bookingRes, summaryRes]) => {
        if (!active) return;
        const list = trainerRes.status === 'fulfilled' && Array.isArray(trainerRes.value)
          ? trainerRes.value
          : [];
        const sumList = summaryRes.status === 'fulfilled' && Array.isArray(summaryRes.value)
          ? summaryRes.value
          : [];
        setTrainers(list);
        setSummaries(sumList);
        if (list.length > 0) {
          const sumMap = new Map(sumList.map((s) => [String(s.trainerId), s]));
          const sorted = [...list].sort((a, b) => {
            const sa = sumMap.get(String(a.trainerId));
            const sb = sumMap.get(String(b.trainerId));
            const ua = Number(sa?.unreadCount || 0) > 0 ? 1 : 0;
            const ub = Number(sb?.unreadCount || 0) > 0 ? 1 : 0;
            if (ub !== ua) return ub - ua;
            const ta = sa?.lastMessageAt ? new Date(sa.lastMessageAt).getTime() : 0;
            const tb = sb?.lastMessageAt ? new Date(sb.lastMessageAt).getTime() : 0;
            return tb - ta;
          });
          setSelectedTrainerId(String(sorted[0].trainerId));
        }
        const bookings = bookingRes.status === 'fulfilled' && Array.isArray(bookingRes.value)
          ? bookingRes.value
          : [];
        setHasPendingBooking(bookings.some((b) => String(b.status || '').toUpperCase() === 'PENDING'));
      })
      .finally(() => {
        if (active) setLoadingTrainers(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') refreshSummaries();
    }, 10000);
    return () => clearInterval(timer);
  }, [refreshSummaries]);

  useEffect(() => {
    if (!selectedTrainerId) return;
    const t = setTimeout(refreshSummaries, 500);
    return () => clearTimeout(t);
  }, [selectedTrainerId, refreshSummaries]);

  const summaryMap = useMemo(
    () => new Map(summaries.map((s) => [String(s.trainerId), s])),
    [summaries]
  );

  const selectedTrainer =
    trainers.find((t) => String(t.trainerId) === String(selectedTrainerId)) || trainers[0] || null;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="mb-1">
        <div className="relative z-10 space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-brand-50 text-brand-700 border border-brand-200 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-brand-700" />
            <span>1-on-1 chat with your trainer</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight leading-tight flex items-center gap-3">
            <MessagesSquare className="w-8 h-8 text-brand-700" /> Nutrition coaching
          </h2>
          <p className="text-xs sm:text-sm text-zinc-600 max-w-xl leading-relaxed">
            Ask your trainer about meal plans, calories, supplements or what to eat around workouts.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-4">
          {!clientId || loadingTrainers ? (
            <Spinner size="lg" className="my-12" />
          ) : !selectedTrainer ? (
            <div className="bg-white rounded-3xl border border-zinc-200/80 p-8 shadow-2xs">
              {hasPendingBooking ? (
                <EmptyState
                  icon={Clock}
                  title="Your PT request is pending approval"
                  description="Once your trainer or the front desk confirms your PT course request, 1-on-1 chat with your trainer will open here automatically."
                  action={
                    <Link to="/client/my-bookings">
                      <Button variant="primary" size="sm">View my bookings</Button>
                    </Link>
                  }
                />
              ) : (
                <EmptyState
                  icon={Dumbbell}
                  title="No assigned personal trainer yet"
                  description="Book a PT course and wait for confirmation (or enroll in a package with a trainer) to start 1-on-1 coaching."
                  action={
                    <Link to="/client/book-pt">
                      <Button variant="primary" size="sm">Book a PT course</Button>
                    </Link>
                  }
                />
              )}
            </div>
          ) : (
            <>
              {trainers.length > 1 && (
                <div className="bg-white rounded-2xl border border-zinc-200/80 p-3 flex flex-wrap gap-2">
                  {trainers.map((t) => {
                    const active = String(t.trainerId) === String(selectedTrainer.trainerId);
                    const unread = Number(summaryMap.get(String(t.trainerId))?.unreadCount || 0);
                    return (
                      <button
                        key={t.trainerId}
                        type="button"
                        onClick={() => setSelectedTrainerId(String(t.trainerId))}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                          active
                            ? 'bg-green-50 text-green-900 border-brand-500 ring-2 ring-brand-500/20'
                            : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-white'
                        }`}
                      >
                        <Avatar src={t.avatarUrl} name={t.fullName} size="xs" />
                        <span>{t.fullName}</span>
                        {unread > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold">
                            {unread > 9 ? '9+' : unread}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              <ConsultationChat
                key={selectedTrainer.trainerId}
                clientId={clientId}
                trainerId={selectedTrainer.trainerId}
                title={selectedTrainer.fullName}
                subtitle={
                  selectedTrainer.specialty
                    ? `${selectedTrainer.specialty} • Refreshes every ${CONSULTATION_POLL_MS / 1000}s`
                    : `New messages refresh every ${CONSULTATION_POLL_MS / 1000} seconds`
                }
                emptyHint={`Send ${selectedTrainer.fullName} a first question, for example: 'What should I eat before an evening workout?'`}
              />
            </>
          )}
        </div>

        <div className="space-y-4">
          <div className="bg-white rounded-3xl border border-zinc-200/80 p-5 space-y-3">
            <h4 className="text-xs font-bold text-zinc-800 uppercase tracking-wider flex items-center gap-2">
              <Info className="w-4 h-4 text-brand-600" /> Heads-up
            </h4>
            <ul className="text-xs text-zinc-600 leading-relaxed space-y-2 list-disc pl-4">
              <li>Messages go to the trainer of your confirmed PT course or active package.</li>
              <li>Your trainer replies during working hours; a green ✓✓ means they’ve read it.</li>
              <li>Medical issues should be discussed with a doctor.</li>
            </ul>
          </div>
          <Link
            to="/client/nutrition-plan"
            className="flex items-center gap-3 p-4 rounded-3xl bg-white border border-zinc-200/80 hover:border-green-300 hover:bg-green-50/50 transition-colors"
          >
            <span className="w-10 h-10 rounded-2xl bg-lime-100 text-lime-800 flex items-center justify-center">
              <Apple className="w-5 h-5" />
            </span>
            <span className="text-sm font-bold text-zinc-800">Meal plan from your trainer</span>
          </Link>
          <Link
            to="/client/meals"
            className="flex items-center gap-3 p-4 rounded-3xl bg-white border border-zinc-200/80 hover:border-green-300 hover:bg-green-50/50 transition-colors"
          >
            <span className="w-10 h-10 rounded-2xl bg-green-100 text-green-800 flex items-center justify-center">
              <Salad className="w-5 h-5" />
            </span>
            <span className="text-sm font-bold text-zinc-800">Meal library</span>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default ClientConsultationPage;
