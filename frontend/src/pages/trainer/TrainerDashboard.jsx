import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Calendar,
  Clock,
  Star,
  Activity,
  Award,
  CheckCircle2,
  ChevronRight,
  Apple,
  Sparkles,
  MessageSquare,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { bookingService } from '../../services/bookingService';
import { trainerService } from '../../services/trainerService';
import { getApiErrorMessage } from '../../services/api';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Spinner from '../../components/common/Spinner';
import Avatar from '../../components/common/Avatar';
import StarRating from '../../components/common/StarRating';
import { formatDateTime } from '../../utils/dateUtils';

const isSameDay = (a, b) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

const isInCurrentWeek = (dateVal) => {
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return false;
  const now = new Date();
  const day = now.getDay() === 0 ? 7 : now.getDay();
  const monday = new Date(now);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(now.getDate() - day + 1);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);
  return d >= monday && d <= sunday;
};

export const TrainerDashboard = () => {
  const { user } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [clients, setClients] = useState([]);
  const [trainerProfile, setTrainerProfile] = useState(null);
  const [sessionTab, setSessionTab] = useState('TODAY'); // TODAY | UPCOMING
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setErrorMsg('');
      const [profileRes, bookingRes, clientRes] = await Promise.allSettled([
        trainerService.getMyTrainerProfile(),
        bookingService.getMyTrainerBookings(),
        trainerService.getMyClients(),
      ]);

      if (cancelled) return;

      if (profileRes.status === 'fulfilled') {
        setTrainerProfile(profileRes.value);
      } else {
        setErrorMsg(
          getApiErrorMessage(profileRes.reason, 'Couldn’t load the trainer profile from the server.')
        );
      }

      if (bookingRes.status === 'fulfilled') {
        setBookings(Array.isArray(bookingRes.value) ? bookingRes.value : []);
      }

      if (clientRes.status === 'fulfilled') {
        setClients(Array.isArray(clientRes.value) ? clientRes.value : []);
      }

      setLoading(false);
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const stats = useMemo(() => {
    const now = new Date();
    const todayList = [...bookings]
      .filter((b) => {
        const dt = new Date(b.bookingDateTime);
        return !isNaN(dt.getTime()) && isSameDay(dt, now) && b.status !== 'CANCELLED';
      })
      .sort((a, b) => new Date(a.bookingDateTime) - new Date(b.bookingDateTime));

    const upcomingList = [...bookings]
      .filter((b) => b.status === 'CONFIRMED' || b.status === 'PENDING')
      .sort((a, b) => new Date(a.bookingDateTime) - new Date(b.bookingDateTime));

    const weekList = bookings.filter(
      (b) => isInCurrentWeek(b.bookingDateTime) && b.status !== 'CANCELLED'
    );
    const weekCompleted = weekList.filter((b) => b.status === 'COMPLETED').length;
    const completedTotal = bookings.filter((b) => b.status === 'COMPLETED').length;
    const confirmedUpcoming = bookings.filter((b) => b.status === 'CONFIRMED').length;
    const pendingCount = bookings.filter((b) => b.status === 'PENDING').length;

    const activeClientsList = [...clients].sort((a, b) => {
      const aActive = String(a.status).toUpperCase() === 'ACTIVE' ? 0 : 1;
      const bActive = String(b.status).toUpperCase() === 'ACTIVE' ? 0 : 1;
      if (aActive !== bActive) return aActive - bActive;
      return (a.ptSessionsRemaining ?? 999) - (b.ptSessionsRemaining ?? 999);
    });
    const activeClients = clients.filter(
      (c) => String(c.status).toUpperCase() === 'ACTIVE'
    ).length;
    const ratingVal = Number(trainerProfile?.rating || 0);

    return {
      todayCount: todayList.length,
      todayList,
      upcomingList,
      weekTotal: weekList.length,
      weekCompleted,
      weekPct: weekList.length > 0 ? Math.round((weekCompleted / weekList.length) * 100) : 0,
      completedTotal,
      confirmedUpcoming,
      pendingCount,
      activeClients,
      activeClientsList,
      ratingVal,
    };
  }, [bookings, clients, trainerProfile]);

  const visibleSessions = sessionTab === 'TODAY' ? stats.todayList : stats.upcomingList;

  if (loading) return <Spinner size="lg" className="my-12" />;

  return (
    <div className="max-w-7xl mx-auto flex flex-col gap-4 lg:h-[calc(100dvh-8rem)] lg:overflow-hidden">
      {/* 1. Compact Header Bar */}
      <div className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white rounded-2xl px-4 py-3 border border-zinc-200/80 shadow-2xs">
        <div className="flex items-center gap-3 min-w-0">
          <Avatar
            name={trainerProfile?.fullName || user?.fullName || 'Trainer'}
            src={trainerProfile?.avatarUrl || user?.avatarUrl}
            role="ROLE_TRAINER"
            size="md"
            className="ring-2 ring-brand-500/40 shrink-0"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-zinc-900 truncate">
                Coach {trainerProfile?.fullName || user?.fullName || 'FitLife'}
              </h2>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-brand-50 text-brand-700 border border-brand-200 text-[11px] font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                {trainerProfile?.specialty || 'Personal trainer'}
              </span>
            </div>
            <p className="text-xs text-zinc-500 truncate mt-0.5">
              {stats.todayCount} sessions today · {stats.confirmedUpcoming} confirmed upcoming · {stats.pendingCount} pending
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link to="/trainer/schedule">
            <Button variant="dark" size="sm">
              <Calendar className="w-3.5 h-3.5" /> My schedule
            </Button>
          </Link>
          <Link to="/trainer/clients">
            <Button variant="secondary" size="sm">
              <Users className="w-3.5 h-3.5" /> Client list
            </Button>
          </Link>
        </div>
      </div>

      {errorMsg && (
        <div className="shrink-0 px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 font-semibold">
          {errorMsg}
        </div>
      )}

      {/* 2. Compact 4 KPI Cards */}
      <div className="shrink-0 grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Link
          to="/trainer/schedule"
          className="p-3.5 rounded-2xl bg-white border border-zinc-200/90 hover:border-sky-300 shadow-2xs transition-colors flex flex-col justify-between"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-sky-800 uppercase tracking-wider">
              Sessions this week
            </span>
            <div className="w-6 h-6 rounded-lg bg-sky-600 text-white flex items-center justify-center shrink-0">
              <Clock className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="flex items-baseline justify-between gap-2 mt-1.5">
            <span className="text-2xl font-extrabold text-zinc-900">
              {stats.weekTotal}{' '}
              <span className="text-xs font-normal text-zinc-500">sessions</span>
            </span>
            <span className="text-[11px] px-1.5 py-0.5 rounded bg-sky-50 text-sky-800 font-bold">
              {stats.weekCompleted} done ({stats.weekPct}%)
            </span>
          </div>
        </Link>

        <Link
          to="/trainer/clients"
          className="p-3.5 rounded-2xl bg-white border border-zinc-200/90 hover:border-zinc-400 shadow-2xs transition-colors flex flex-col justify-between"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-zinc-800 uppercase tracking-wider">
              Private clients
            </span>
            <div className="w-6 h-6 rounded-lg bg-ink text-white flex items-center justify-center shrink-0">
              <Users className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="flex items-baseline justify-between gap-2 mt-1.5">
            <span className="text-2xl font-extrabold text-zinc-900">
              {clients.length}{' '}
              <span className="text-xs font-normal text-zinc-500">clients</span>
            </span>
            <span className="text-[11px] px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-800 font-bold">
              {stats.activeClients} active
            </span>
          </div>
        </Link>

        <Link
          to="/trainer/sessions"
          className="p-3.5 rounded-2xl bg-white border border-zinc-200/90 hover:border-brand-300 shadow-2xs transition-colors flex flex-col justify-between"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-brand-700 uppercase tracking-wider">
              Completed sessions
            </span>
            <div className="w-6 h-6 rounded-lg bg-brand-500 text-ink flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="flex items-baseline justify-between gap-2 mt-1.5">
            <span className="text-2xl font-extrabold text-zinc-900">
              {stats.completedTotal}{' '}
              <span className="text-xs font-normal text-zinc-500">total</span>
            </span>
            <span className="text-[11px] px-1.5 py-0.5 rounded bg-brand-50 text-brand-800 font-bold">
              {stats.confirmedUpcoming} upcoming · {stats.pendingCount} pending
            </span>
          </div>
        </Link>

        <Link
          to="/trainer/profile"
          className="p-3.5 rounded-2xl bg-white border border-zinc-200/90 hover:border-amber-300 shadow-2xs transition-colors flex flex-col justify-between"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-amber-800 uppercase tracking-wider">
              Rating &amp; experience
            </span>
            <div className="w-6 h-6 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0">
              <Star className="w-3.5 h-3.5 fill-current" />
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 mt-1.5">
            <span className="text-2xl font-extrabold text-zinc-900">
              {stats.ratingVal.toFixed(1)}{' '}
              <span className="text-xs font-normal text-zinc-500">/ 5.0</span>
            </span>
            <div className="flex flex-col items-end">
              <StarRating value={stats.ratingVal} size="xs" />
              <span className="text-[11px] text-zinc-500 font-semibold">
                {trainerProfile?.experienceYears ?? 0} yrs exp.
              </span>
            </div>
          </div>
        </Link>
      </div>

      {/* 3. Single-Screen 3-Column Workspace (fills remaining viewport height on lg+) */}
      <div className="lg:flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Column 1 (5/12): Today & Upcoming Sessions */}
        <div className="lg:col-span-5 bg-white rounded-2xl p-4 border border-zinc-200/80 shadow-2xs flex flex-col lg:min-h-0">
          <div className="shrink-0 flex items-center justify-between gap-2 pb-3 border-b border-zinc-100">
            <div className="flex items-center gap-1.5 bg-zinc-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setSessionTab('TODAY')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  sessionTab === 'TODAY'
                    ? 'bg-white text-zinc-900 shadow-2xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                Today ({stats.todayList.length})
              </button>
              <button
                type="button"
                onClick={() => setSessionTab('UPCOMING')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  sessionTab === 'UPCOMING'
                    ? 'bg-white text-zinc-900 shadow-2xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                Upcoming ({stats.upcomingList.length})
              </button>
            </div>
            <Link
              to="/trainer/schedule"
              className="text-xs font-semibold text-brand-700 hover:underline flex items-center gap-0.5 shrink-0"
            >
              Schedule <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-zinc-100 pr-1 mt-1">
            {visibleSessions.length === 0 ? (
              <div className="h-full min-h-[160px] flex flex-col items-center justify-center text-center text-xs text-zinc-500 gap-1">
                <Calendar className="w-6 h-6 text-zinc-300" />
                <span>
                  {sessionTab === 'TODAY'
                    ? 'No sessions scheduled for today.'
                    : 'No upcoming sessions booked.'}
                </span>
              </div>
            ) : (
              visibleSessions.map((b) => (
                <div
                  key={b.id}
                  className="py-2.5 flex items-center justify-between gap-3 hover:bg-zinc-50/70 rounded-xl px-2 -mx-2 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar name={b.userName || 'Client'} size="sm" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-zinc-900 truncate">
                          {b.userName || `Member #${b.userId}`}
                        </span>
                        <Badge size="sm" status={b.status}>{b.status}</Badge>
                      </div>
                      <p className="text-[11px] text-zinc-500 flex items-center gap-1 mt-0.5">
                        <Clock className="w-3 h-3 text-zinc-400 shrink-0" />
                        <span>{formatDateTime(b.bookingDateTime)}</span>
                      </p>
                      {b.note && (
                        <p className="text-[11px] text-zinc-500 italic truncate max-w-[230px]">
                          Goal: {b.note}
                        </p>
                      )}
                    </div>
                  </div>
                  <Link to="/trainer/sessions" className="shrink-0">
                    <Button variant="secondary" size="sm">
                      Attend
                    </Button>
                  </Link>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Column 2 (4/12): Assigned Clients Watchlist */}
        <div className="lg:col-span-4 bg-white rounded-2xl p-4 border border-zinc-200/80 shadow-2xs flex flex-col lg:min-h-0">
          <div className="shrink-0 flex items-center justify-between gap-2 pb-3 border-b border-zinc-100">
            <div>
              <h3 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">
                Clients watchlist ({stats.activeClientsList.length})
              </h3>
              <p className="text-[11px] text-zinc-500">Remaining PT sessions &amp; latest weight</p>
            </div>
            <Link
              to="/trainer/clients"
              className="text-xs font-semibold text-brand-700 hover:underline flex items-center gap-0.5 shrink-0"
            >
              All <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-zinc-100 pr-1 mt-1">
            {stats.activeClientsList.length === 0 ? (
              <div className="h-full min-h-[160px] flex flex-col items-center justify-center text-center text-xs text-zinc-500 gap-1">
                <Users className="w-6 h-6 text-zinc-300" />
                <span>No private clients assigned yet.</span>
              </div>
            ) : (
              stats.activeClientsList.map((c) => {
                const rem = Number(c.ptSessionsRemaining ?? 0);
                const tot = Number(c.ptSessionsTotal ?? 0);
                const lowSessions = String(c.status).toUpperCase() === 'ACTIVE' && tot > 0 && rem <= 2;
                return (
                  <div
                    key={c.enrollmentId || c.userId}
                    className="py-2.5 flex items-center justify-between gap-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar name={c.fullName} src={c.avatarUrl} size="sm" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-zinc-900 truncate">
                            {c.fullName}
                          </span>
                          <Badge size="sm" status={c.status}>{c.status}</Badge>
                        </div>
                        <p className="text-[11px] text-zinc-500 truncate">
                          {c.packageName || 'PT Package'}
                          {c.latestWeightKg ? ` · ${c.latestWeightKg}kg` : ''}
                          {c.latestBodyFatPct ? ` (${c.latestBodyFatPct}% fat)` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-lg text-[11px] font-bold border ${
                          lowSessions
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-zinc-50 text-zinc-700 border-zinc-200'
                        }`}
                      >
                        {rem}/{tot} left
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Column 3 (3/12): Quick PT Tools + Safety Reminder */}
        <div className="lg:col-span-3 flex flex-col gap-3 lg:min-h-0">
          <div className="flex-1 bg-white rounded-2xl p-4 border border-zinc-200/80 shadow-2xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between border-b border-zinc-100 pb-2.5 mb-2.5">
                <h3 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">
                  Coaching tools
                </h3>
                {trainerProfile?.trainerId && (
                  <Link
                    to={`/trainers/${trainerProfile.trainerId}`}
                    className="text-[11px] font-semibold text-brand-700 hover:underline"
                  >
                    Public profile
                  </Link>
                )}
              </div>

              <div className="space-y-2">
                <Link to="/trainer/workout-builder" className="block group">
                  <div className="p-2.5 rounded-xl bg-zinc-50 hover:bg-brand-50/70 border border-zinc-100 hover:border-brand-200 transition-all flex items-center justify-between text-xs font-semibold text-zinc-800">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-brand-100 text-brand-700 flex items-center justify-center shrink-0">
                        <Activity className="w-3.5 h-3.5" />
                      </div>
                      <span>Workout builder</span>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-brand-700" />
                  </div>
                </Link>

                <Link to="/trainer/nutrition-builder" className="block group">
                  <div className="p-2.5 rounded-xl bg-zinc-50 hover:bg-amber-50/70 border border-zinc-100 hover:border-amber-200 transition-all flex items-center justify-between text-xs font-semibold text-zinc-800">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                        <Apple className="w-3.5 h-3.5" />
                      </div>
                      <span>Meal plan builder</span>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-amber-600" />
                  </div>
                </Link>

                <Link to="/trainer/consultations" className="block group">
                  <div className="p-2.5 rounded-xl bg-zinc-50 hover:bg-sky-50/70 border border-zinc-100 hover:border-sky-200 transition-all flex items-center justify-between text-xs font-semibold text-zinc-800">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                        <MessageSquare className="w-3.5 h-3.5" />
                      </div>
                      <span>Nutrition coaching</span>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-sky-600" />
                  </div>
                </Link>

                <Link to="/trainer/profile" className="block group">
                  <div className="p-2.5 rounded-xl bg-zinc-50 hover:bg-zinc-100/80 border border-zinc-100 hover:border-zinc-200 transition-all flex items-center justify-between text-xs font-semibold text-zinc-800">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-zinc-200/70 text-zinc-700 flex items-center justify-center shrink-0">
                        <Award className="w-3.5 h-3.5" />
                      </div>
                      <span>Update profile &amp; bio</span>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-zinc-700" />
                  </div>
                </Link>
              </div>
            </div>
          </div>

          <div className="shrink-0 p-3.5 rounded-2xl bg-ink text-white space-y-1.5 border border-white/10">
            <div className="flex items-center justify-between">
              <h4 className="text-[11px] font-bold text-brand-400 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Coaching note</span>
              </h4>
              <span className="text-[11px] text-zinc-400">Joint safety</span>
            </div>
            <p className="text-[11px] text-zinc-300 leading-relaxed italic">
              &quot;Check each client’s injury history in their profile before every heavy session.&quot;
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TrainerDashboard;