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
  MessageSquareText,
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
        setErrorMsg(getApiErrorMessage(profileRes.reason, 'Couldn’t load the trainer profile from the server.'));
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
    const todayList = bookings.filter((b) => {
      const dt = new Date(b.bookingDateTime);
      return !isNaN(dt.getTime()) && isSameDay(dt, now);
    });
    const weekList = bookings.filter((b) => isInCurrentWeek(b.bookingDateTime) && b.status !== 'CANCELLED');
    const weekCompleted = weekList.filter((b) => b.status === 'COMPLETED').length;
    const completedTotal = bookings.filter((b) => b.status === 'COMPLETED').length;
    const confirmedUpcoming = bookings.filter((b) => b.status === 'CONFIRMED').length;
    const pendingCount = bookings.filter((b) => b.status === 'PENDING').length;

    const upcomingOrToday = [...bookings]
      .filter((b) => b.status === 'CONFIRMED' || b.status === 'PENDING' || isSameDay(new Date(b.bookingDateTime), now))
      .sort((a, b) => new Date(a.bookingDateTime) - new Date(b.bookingDateTime))
      .slice(0, 6);

    const activeClients = clients.filter((c) => String(c.status).toUpperCase() === 'ACTIVE').length;
    const ratingVal = Number(trainerProfile?.rating || 0);

    return {
      todayCount: todayList.length,
      weekTotal: weekList.length,
      weekCompleted,
      weekPct: weekList.length > 0 ? Math.round((weekCompleted / weekList.length) * 100) : 0,
      completedTotal,
      confirmedUpcoming,
      pendingCount,
      upcomingOrToday,
      activeClients,
      ratingVal,
    };
  }, [bookings, clients, trainerProfile]);

  if (loading) return <Spinner size="lg" className="my-12" />;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* 1. Header Banner */}
      <div className="mb-1">

        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="relative shrink-0">
              <Avatar
                name={trainerProfile?.fullName || user?.fullName || 'Trainer'}
                src={trainerProfile?.avatarUrl || user?.avatarUrl}
                role="ROLE_TRAINER"
                size="lg"
                className="ring-2 ring-sky-400/60 shadow-md"
              />
              <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-brand-500 border-2 border-zinc-950 flex items-center justify-center">
                <span className="w-1.5 h-1.5 rounded-full bg-white" />
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-50 text-sky-700 border border-sky-200 text-xs font-bold uppercase tracking-wider">
                  Trainer portal
                </span>
                <span className="text-brand-700 text-xs font-semibold flex items-center gap-1.5 bg-brand-50 px-2.5 py-0.5 rounded-full border border-brand-200">
                  <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                  {trainerProfile?.specialty || 'Personal trainer'}
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-semibold text-zinc-900 tracking-tight leading-tight">
                Hi coach{' '}
                <span className="text-brand-700">
                  {trainerProfile?.fullName || user?.fullName || 'HLV FitLife'}
                </span>
              </h2>
              <p className="text-xs sm:text-sm text-zinc-600 max-w-xl leading-relaxed">
                Today you have {stats.todayCount} 1-on-1 sessions ({stats.confirmedUpcoming} still to do). Check your schedule and follow your clients’ progress.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 w-full sm:w-auto">
            <Link to="/trainer/schedule" className="flex-1 sm:flex-none">
              <button className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-ink text-white font-bold text-xs shadow-md hover:scale-102 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer select-none">
                <Calendar className="w-4 h-4" />
                <span>My schedule</span>
              </button>
            </Link>
            <Link to="/trainer/clients" className="flex-1 sm:flex-none">
              <button className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-white hover:bg-zinc-50 text-zinc-900 font-semibold text-xs border border-zinc-200 hover:scale-102 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer select-none">
                <Users className="w-4 h-4" />
                <span>Client list</span>
              </button>
            </Link>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-800 font-semibold">
          {errorMsg}
        </div>
      )}

      {/* 2. Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Ca Dạy Tuần Này */}
        <div className="p-4 sm:p-5 rounded-2xl bg-zinc-50 border border-sky-200/90 shadow-2xs hover:shadow-card transition-all flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-bold text-sky-800 uppercase tracking-wider">Sessions this week</span>
              <div className="w-7 h-7 rounded-lg bg-sky-600 text-white flex items-center justify-center shadow-xs shrink-0">
                <Clock className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-3xl font-extrabold text-zinc-900 tracking-tight">
              {stats.weekTotal} <span className="text-xs font-normal text-zinc-500">ca</span>
            </div>
          </div>
          <div className="text-xs text-sky-700 font-semibold mt-3 pt-2.5 border-t border-sky-100 flex items-center justify-between">
            <span>Completed {stats.weekCompleted} ca</span>
            <span className="text-xs px-1.5 py-0.2 rounded bg-sky-100 text-sky-800 font-bold">{stats.weekPct}%</span>
          </div>
        </div>

        {/* Học Viên Kèm Riêng */}
        <div className="p-4 sm:p-5 rounded-2xl bg-zinc-50 border border-zinc-200/90 shadow-2xs hover:shadow-card transition-all flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-bold text-zinc-800 uppercase tracking-wider">Private clients</span>
              <div className="w-7 h-7 rounded-lg bg-ink text-white flex items-center justify-center shadow-xs shrink-0">
                <Users className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-3xl font-extrabold text-zinc-900 tracking-tight">
              {clients.length} <span className="text-xs font-normal text-zinc-500">client</span>
            </div>
          </div>
          <div className="text-xs text-zinc-700 font-semibold mt-3 pt-2.5 border-t border-zinc-100 flex items-center justify-between">
            <span>{stats.activeClients} currently active</span>
            <span className="text-xs px-1.5 py-0.2 rounded bg-zinc-100 text-zinc-800 font-bold">Live</span>
          </div>
        </div>

        {/* Điểm Đánh Giá */}
        <div className="p-4 sm:p-5 rounded-2xl bg-zinc-50 border border-amber-200/90 shadow-2xs hover:shadow-card transition-all flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-bold text-amber-800 uppercase tracking-wider">Rating</span>
              <div className="w-7 h-7 rounded-lg bg-amber-500 text-white flex items-center justify-center shadow-xs shrink-0">
                <Star className="w-3.5 h-3.5 fill-current" />
              </div>
            </div>
            <div className="text-3xl font-extrabold text-zinc-900 tracking-tight flex items-center gap-1.5">
              {stats.ratingVal.toFixed(1)} <span className="text-xs font-normal text-zinc-500">/ 5.0</span>
            </div>
          </div>
          <div className="text-xs text-amber-700 font-semibold mt-3 pt-2.5 border-t border-amber-100 flex items-center justify-between gap-2">
            <span>{stats.ratingVal > 0 ? 'Trainer profile score' : 'No ratings yet'}</span>
            <StarRating value={stats.ratingVal} size="xs" />
          </div>
        </div>

        {/* Tổng Ca Hoàn Thành */}
        <div className="p-4 sm:p-5 rounded-2xl bg-zinc-50 border border-green-200/90 shadow-2xs hover:shadow-card transition-all flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-bold text-brand-700 uppercase tracking-wider">Completed sessions</span>
              <div className="w-7 h-7 rounded-lg bg-brand-500 text-ink flex items-center justify-center shadow-xs shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-3xl font-extrabold text-zinc-900 tracking-tight">
              {stats.completedTotal} <span className="text-xs font-normal text-zinc-500">sessions</span>
            </div>
          </div>
          <div className="text-xs text-brand-700 font-semibold mt-3 pt-2.5 border-t border-green-100 flex items-center justify-between">
            <span>{stats.pendingCount} pending • {stats.confirmedUpcoming} upcoming</span>
          </div>
        </div>
      </div>

      {/* 3. Main Grid (8 : 4 Ratio) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Schedule */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white rounded-2xl p-5 border border-zinc-200/80 shadow-2xs hover:shadow-card transition-all space-y-3">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-sky-50 text-sky-700 flex items-center justify-center font-bold">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-zinc-900">Recent &amp; upcoming sessions</h3>
                  <p className="text-xs text-zinc-500">PT sessions assigned to you</p>
                </div>
              </div>
              <Link
                to="/trainer/schedule"
                className="text-xs font-semibold text-brand-700 hover:text-brand-700 flex items-center gap-1 transition-colors"
              >
                Full schedule <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="divide-y divide-zinc-100">
              {stats.upcomingOrToday.length === 0 ? (
                <div className="py-8 text-center text-xs text-zinc-500">No sessions booked yet</div>
              ) : (
                stats.upcomingOrToday.map((b) => (
                  <div
                    key={b.id}
                    className="py-3.5 flex items-center justify-between gap-4 hover:bg-zinc-50/60 rounded-xl px-2.5 -mx-2.5 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={b.userName || 'Clients'} size="sm" />
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-zinc-900 truncate">
                            {b.userName || `Member #${b.userId}`}
                          </span>
                          <Badge size="sm" status={b.status}>{b.status}</Badge>
                        </div>
                        <p className="text-xs text-zinc-500 flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                          <span>{formatDateTime(b.bookingDateTime)}</span>
                        </p>
                        {b.note && <p className="text-xs text-zinc-500 italic mt-0.5 truncate">Goal: {b.note}</p>}
                      </div>
                    </div>

                    <Link to="/trainer/sessions" className="shrink-0">
                      <Button variant="secondary" size="sm" className="hover:border-zinc-400">
                        Take attendance
                      </Button>
                    </Link>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Professional Tools & Profile Summary */}
        <div className="lg:col-span-4 space-y-6">
          {/* Student Rating Summary */}
          <div className="bg-white rounded-2xl p-5 border border-zinc-200/80 shadow-2xs hover:shadow-card transition-all space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-2.5">
              <h3 className="text-xs font-bold text-zinc-900 uppercase tracking-wider flex items-center gap-1.5">
                <MessageSquareText className="w-3.5 h-3.5 text-amber-500" />
                <span>Trainer profile rating</span>
              </h3>
              {trainerProfile?.trainerId && (
                <Link
                  to={`/trainers/${trainerProfile.trainerId}`}
                  className="text-xs font-semibold text-brand-700 hover:text-brand-700 flex items-center gap-0.5 transition-colors"
                >
                  Public profile <ChevronRight className="w-3 h-3" />
                </Link>
              )}
            </div>

            <div className="flex items-center gap-4 p-3.5 rounded-2xl bg-zinc-50 border border-amber-100">
              <div className="text-4xl font-extrabold text-zinc-900 tracking-tight tabular-nums">
                {stats.ratingVal.toFixed(1)}
              </div>
              <div className="space-y-1">
                <StarRating value={stats.ratingVal} size="sm" />
                <p className="text-xs text-zinc-500">
                  Experience: {trainerProfile?.experienceYears ?? 0} year
                </p>
              </div>
            </div>

            <p className="text-xs text-zinc-500 leading-relaxed">
              Clients rate a session once it’s marked as completed (COMPLETED).
            </p>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-zinc-200/80 shadow-2xs hover:shadow-card transition-all space-y-3.5">
            <h3 className="text-xs font-bold text-zinc-900 uppercase tracking-wider border-b border-zinc-100 pb-2.5 flex items-center justify-between">
              <span>PT tools</span>
              <Sparkles className="w-3.5 h-3.5 text-sky-600" />
            </h3>

            <div className="space-y-2">
              <Link to="/trainer/workout-builder" className="block group">
                <div className="p-3 rounded-xl bg-zinc-50 hover:bg-green-50/70 border border-zinc-100 hover:border-green-200 transition-all flex items-center justify-between text-xs font-semibold text-zinc-800">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-green-100 text-green-700 flex items-center justify-center shrink-0">
                      <Activity className="w-4 h-4" />
                    </div>
                    <span>Design workout plans</span>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-brand-700 transition-colors shrink-0" />
                </div>
              </Link>

              <Link to="/trainer/nutrition-builder" className="block group">
                <div className="p-3 rounded-xl bg-zinc-50 hover:bg-amber-50/70 border border-zinc-100 hover:border-amber-200 transition-all flex items-center justify-between text-xs font-semibold text-zinc-800">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                      <Apple className="w-4 h-4" />
                    </div>
                    <span>Nutrition &amp; macro calculator</span>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-amber-600 transition-colors shrink-0" />
                </div>
              </Link>

              <Link to="/trainer/sessions" className="block group">
                <div className="p-3 rounded-xl bg-zinc-50 hover:bg-sky-50/70 border border-zinc-100 hover:border-sky-200 transition-all flex items-center justify-between text-xs font-semibold text-zinc-800">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                    <span>Session attendance</span>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-sky-600 transition-colors shrink-0" />
                </div>
              </Link>

              <Link to="/trainer/profile" className="block group">
                <div className="p-3 rounded-xl bg-zinc-50 hover:bg-zinc-50/70 border border-zinc-100 hover:border-zinc-200 transition-all flex items-center justify-between text-xs font-semibold text-zinc-800">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-zinc-100 text-zinc-700 flex items-center justify-center shrink-0">
                      <Award className="w-4 h-4" />
                    </div>
                    <span>Update profile &amp; bio</span>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-zinc-600 transition-colors shrink-0" />
                </div>
              </Link>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-ink text-white space-y-2.5 border border-sky-500/25 shadow-sm relative overflow-hidden">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-brand-400 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Coaching note</span>
              </h4>
              <span className="text-xs text-zinc-400">Joint safety</span>
            </div>
            <p className="text-xs text-zinc-200 leading-relaxed italic">
              &quot;Check each client’s injury history in their profile before every heavy session.&quot;
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TrainerDashboard;
