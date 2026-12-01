import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  ChevronRight,
  Clock,
  QrCode,
  Activity,
  Apple,
  TrendingUp,
  ShoppingBag,
  CreditCard,
  Plus,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { packageService } from '../../services/packageService';
import { bookingService } from '../../services/bookingService';
import { userService } from '../../services/userService';
import { progressService } from '../../services/progressService';
import { nutritionService } from '../../services/nutritionService';
import { diaryService } from '../../services/diaryService';
import { getRemainingDays } from '../../services/checkinService';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import Badge from '../../components/common/Badge';
import PageHeader from '../../components/common/PageHeader';
import StatCard from '../../components/common/StatCard';
import { PageSkeleton } from '../../components/common/Skeleton';
import MemberQrSheet from '../../components/common/MemberQrSheet';
import ReminderBanner from '../../components/common/ReminderBanner';
import { formatDate, formatDateTime } from '../../utils/dateUtils';

const WEEKDAY = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: '2-digit', month: '2-digit' });

const bmiInfo = (bmi) => {
  if (bmi === null) return null;
  if (bmi < 18.5) return { label: 'Underweight', tone: 'down' };
  if (bmi < 25) return { label: 'Okay', tone: 'up' };
  if (bmi < 30) return { label: 'Overweight', tone: 'down' };
  return { label: 'Obese', tone: 'down' };
};

// Vòng tròn calo đã nạp so với mục tiêu
const CalorieRing = ({ consumed, target }) => {
  const r = 44;
  const c = 2 * Math.PI * r;
  const pct = target > 0 ? Math.min(1, consumed / target) : 0;
  return (
    <svg width="112" height="112" viewBox="0 0 112 112" role="img" aria-label={`Consumed ${consumed} out of ${target} kcal`} className="shrink-0">
      <circle cx="56" cy="56" r={r} fill="none" stroke="#f4f4f5" strokeWidth="10" />
      {pct > 0 && <circle
        cx="56"
        cy="56"
        r={r}
        fill="none"
        stroke="#F97316"
        strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray={`${c * pct} ${c}`}
        transform="rotate(-90 56 56)"
      />}
      <text x="56" y="56" textAnchor="middle" className="font-display" fontSize="24" fontWeight="700" fill="#111418">
        {new Intl.NumberFormat('en-GB').format(consumed)}
      </text>
      <text x="56" y="74" textAnchor="middle" fontSize="11" fill="#71717a">
        / {new Intl.NumberFormat('en-GB').format(target)} kcal
      </text>
    </svg>
  );
};

const SHORTCUTS = [
  { to: '/client/workout-plan', label: 'Workout plan', icon: Activity },
  { to: '/client/nutrition-plan', label: 'Meal plan', icon: Apple },
  { to: '/client/progress', label: 'Body progress', icon: TrendingUp },
  { to: '/client/my-orders', label: 'Orders', icon: ShoppingBag },
  { to: '/client/payment-history', label: 'Payment history', icon: CreditCard },
];

export const ClientDashboard = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [profile, setProfile] = useState(null);
  const [enrollments, setEnrollments] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [records, setRecords] = useState([]);
  const [nutritionTarget, setNutritionTarget] = useState(null);
  const [todayLogs, setTodayLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [qrOpen, setQrOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      const [profRes, enrRes, bookRes, recRes, targetRes, diaryRes] = await Promise.allSettled([
        userService.getMyProfile(),
        packageService.getMyEnrollments(),
        bookingService.getMyBookings(),
        progressService.getRecords(),
        user?.id ? nutritionService.getTarget(user.id) : Promise.resolve(null),
        diaryService.getByDate(),
      ]);
      if (!active) return;

      const list = (res) => (res.status === 'fulfilled' && Array.isArray(res.value) ? res.value : []);
      if (profRes.status === 'fulfilled') setProfile(profRes.value);
      setEnrollments(list(enrRes));
      setBookings(list(bookRes));
      setRecords(list(recRes));
      setTodayLogs(list(diaryRes));
      if (targetRes.status === 'fulfilled') setNutritionTarget(targetRes.value);

      if (profRes.status === 'rejected' && enrRes.status === 'rejected') {
        showToast(getApiErrorMessage(profRes.reason, 'Couldn’t load the overview.'), 'error');
      }
      setLoading(false);
    };
    load();
    return () => {
      active = false;
    };
  }, [user?.id, showToast]);

  const latestRecord = records.length > 0 ? records[records.length - 1] : null;
  const heightCm = latestRecord?.heightCm ?? profile?.heightCm ?? null;
  const weightKg = latestRecord?.weight ?? profile?.weightKg ?? null;
  const heightM = heightCm ? Number(heightCm) / 100 : 0;
  const bmi = heightM > 0 && weightKg > 0 ? Number((Number(weightKg) / (heightM * heightM)).toFixed(1)) : null;
  const bmiMeta = bmiInfo(bmi);

  const activePackage = enrollments.find((e) => e.status === 'ACTIVE') || enrollments[0] || null;
  const remainingDays = activePackage?.endDate ? getRemainingDays(activePackage.endDate) : null;
  const packageUsedPct = useMemo(() => {
    if (!activePackage?.startDate || !activePackage?.endDate) return 0;
    const start = new Date(activePackage.startDate).getTime();
    const end = new Date(activePackage.endDate).getTime();
    if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return 0;
    return Math.max(0, Math.min(100, Math.round(((Date.now() - start) / (end - start)) * 100)));
  }, [activePackage]);

  const upcoming = useMemo(() => {
    const now = Date.now();
    return bookings
      .filter((b) => (b.status === 'CONFIRMED' || b.status === 'PENDING') && new Date(b.bookingDateTime).getTime() >= now)
      .sort((a, b) => new Date(a.bookingDateTime) - new Date(b.bookingDateTime));
  }, [bookings]);

  const consumed = todayLogs.filter((l) => l.entryType === 'MEAL').reduce((sum, l) => sum + (Number(l.calories) || 0), 0);
  const targetCalories = Number(nutritionTarget?.targetCalories) || 0;
  // Bỏ phần chú thích trong ngoặc, ví dụ "Cao Tuấn (Hội viên VIP)" → "Tuấn"
  const firstName = (profile?.fullName || user?.fullName || '').replace(/\(.*?\)/g, '').trim().split(/\s+/).pop();

  if (loading) return <PageSkeleton />;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={WEEKDAY.format(new Date())}
        title={firstName ? `Hi ${firstName}` : 'Hi there'}
        description={upcoming[0] ? `Next PT session: ${formatDateTime(upcoming[0].bookingDateTime)} with ${upcoming[0].trainerName}.` : undefined}
        actions={
          <>
            <button
              type="button"
              onClick={() => setQrOpen(true)}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-[10px] bg-ink hover:bg-ink-700 text-white text-sm font-semibold cursor-pointer"
            >
              <QrCode className="w-4 h-4" aria-hidden="true" /> Check-in code
            </button>
            <Link
              to="/client/book-pt"
              className="inline-flex items-center gap-2 h-10 px-4 rounded-[10px] bg-brand-500 hover:bg-brand-600 text-ink text-sm font-semibold"
            >
              <Calendar className="w-4 h-4" aria-hidden="true" /> Book a PT
            </Link>
          </>
        }
      />

      <ReminderBanner />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Package days left"
          value={remainingDays !== null ? Math.max(0, remainingDays) : '—'}
          unit={remainingDays !== null ? 'days' : undefined}
          hint={activePackage?.endDate ? `Expired ${formatDate(activePackage.endDate)}` : 'No package yet'}
          hintTone={remainingDays !== null && remainingDays <= 7 ? 'down' : 'muted'}
          to="/client/my-packages"
        />
        <StatCard
          label="Weight"
          value={weightKg ? Number(weightKg).toLocaleString('en-GB') : '—'}
          unit={weightKg ? 'kg' : undefined}
          hint={bmiMeta ? `BMI ${bmi} · ${bmiMeta.label}` : 'Add measurements to calculate BMI'}
          hintTone={bmiMeta?.tone || 'muted'}
          to="/client/progress"
        />
        <StatCard
          label="Upcoming PT sessions"
          value={upcoming.length}
          unit="sessions"
          hint={upcoming[0] ? formatDate(upcoming[0].bookingDateTime) : 'No bookings yet'}
          to="/client/my-bookings"
        />
        <StatCard
          label="Calories today"
          value={new Intl.NumberFormat('en-GB').format(consumed)}
          unit="kcal"
          hint={targetCalories ? `Goal ${new Intl.NumberFormat('en-GB').format(targetCalories)} kcal` : 'No calorie target'}
          to="/client/diary"
        />
      </div>

      <div className="grid lg:grid-cols-3 gap-3">
        <div className="lg:col-span-2 space-y-3">
          {/* Gói tập */}
          <section className="bg-white rounded-xl border border-zinc-200 p-5">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h3 className="text-base font-semibold">Your package</h3>
              <Link to="/client/my-packages" className="text-sm font-semibold text-brand-700 hover:text-brand-800 inline-flex items-center gap-1 min-h-[40px]">
                Details <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
            {activePackage ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-lg font-semibold text-zinc-900">{activePackage.packageTitle}</p>
                  <Badge status={activePackage.status} />
                </div>
                <div className="mt-4 h-2 rounded-full bg-zinc-100 overflow-hidden" role="progressbar" aria-valuenow={packageUsedPct} aria-valuemin={0} aria-valuemax={100} aria-label="Package time used">
                  <div className="h-full bg-brand-500 rounded-full" style={{ width: `${packageUsedPct}%` }} />
                </div>
                <div className="mt-2 flex justify-between text-xs text-zinc-500">
                  <span>{activePackage.startDate ? formatDate(activePackage.startDate) : 'Awaiting activation'}</span>
                  <span>{activePackage.endDate ? formatDate(activePackage.endDate) : '—'}</span>
                </div>
              </>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-sm text-zinc-600">You don’t have a package yet. Choose one to get your check-in code.</p>
                <Link to="/packages" className="inline-flex items-center justify-center h-10 px-4 rounded-[10px] bg-brand-500 hover:bg-brand-600 text-ink text-sm font-semibold">
                  Choose a package
                </Link>
              </div>
            )}
          </section>

          {/* Lịch PT */}
          <section className="bg-white rounded-xl border border-zinc-200 p-5">
            <div className="flex items-center justify-between gap-3 mb-2">
              <h3 className="text-base font-semibold">Sessions with your trainer</h3>
              <Link to="/client/my-bookings" className="text-sm font-semibold text-brand-700 hover:text-brand-800 inline-flex items-center gap-1 min-h-[40px]">
                All <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
            {upcoming.length === 0 ? (
              <div className="py-6 text-center">
                <p className="text-sm text-zinc-600">No upcoming PT sessions.</p>
                <Link to="/client/book-pt" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:text-brand-800 min-h-[40px]">
                  <Plus className="w-4 h-4" aria-hidden="true" /> Book your first session
                </Link>
              </div>
            ) : (
              <ul className="divide-y divide-zinc-100">
                {upcoming.slice(0, 4).map((b) => (
                  <li key={b.id} className="flex items-center gap-3 py-3">
                    <div className="w-11 h-11 rounded-[10px] bg-brand-50 text-brand-800 flex flex-col items-center justify-center shrink-0 leading-none">
                      <span className="font-display font-bold text-lg">{new Date(b.bookingDateTime).getDate()}</span>
                      <span className="text-[11px]">th{new Date(b.bookingDateTime).getMonth() + 1}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-zinc-900 truncate">{b.trainerName}</p>
                      <p className="text-xs text-zinc-500 flex items-center gap-1.5 mt-0.5">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        {formatDateTime(b.bookingDateTime)}
                      </p>
                    </div>
                    <Badge status={b.status} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="space-y-3">
          {/* Dinh dưỡng */}
          <section className="bg-white rounded-xl border border-zinc-200 p-5">
            <h3 className="text-base font-semibold mb-4">Nutrition today</h3>
            {targetCalories ? (
              <div className="flex items-center gap-4">
                <CalorieRing consumed={consumed} target={targetCalories} />
                <dl className="flex-1 space-y-2 text-sm">
                  {[
                    ['Protein', nutritionTarget.proteinG],
                    ['Carb', nutritionTarget.carbsG],
                    ['Fat', nutritionTarget.fatG],
                  ].map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-2">
                      <dt className="text-zinc-600">{k}</dt>
                      <dd className="font-semibold tabular-nums">{v || 0} g</dd>
                    </div>
                  ))}
                  <p className="text-xs text-zinc-500 pt-1">Daily macro targets</p>
                </dl>
              </div>
            ) : (
              <p className="text-sm text-zinc-600">Your trainer hasn’t set a calorie target yet. You can still log your meals.</p>
            )}
            <Link
              to="/client/diary"
              className="mt-4 w-full inline-flex items-center justify-center gap-2 h-10 rounded-[10px] border border-zinc-300 hover:bg-zinc-50 text-sm font-semibold"
            >
              <Plus className="w-4 h-4" aria-hidden="true" /> Log a meal
            </Link>
          </section>

          {/* Lối tắt */}
          <nav aria-label="Shortcuts" className="bg-white rounded-xl border border-zinc-200 p-2">
            {SHORTCUTS.map(({ to, label, icon: Icon }) => (
              <Link key={to} to={to} className="flex items-center gap-3 px-3 min-h-[44px] rounded-[10px] text-sm text-zinc-800 hover:bg-zinc-50">
                <Icon className="w-4 h-4 text-zinc-500" aria-hidden="true" />
                <span className="flex-1">{label}</span>
                <ChevronRight className="w-4 h-4 text-zinc-300" aria-hidden="true" />
              </Link>
            ))}
          </nav>
        </div>
      </div>

      <MemberQrSheet isOpen={qrOpen} onClose={() => setQrOpen(false)} />
    </div>
  );
};

export default ClientDashboard;
