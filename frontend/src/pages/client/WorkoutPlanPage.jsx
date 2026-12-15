import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Flame, Info, Sparkles, Package, ClipboardCheck, UserCheck } from 'lucide-react';
import { packageService } from '../../services/packageService';
import { workoutPlanService, WEEK_DAYS, dayName } from '../../services/workoutPlanService';
import { equipmentService } from '../../services/equipmentService';
import { formatDate } from '../../utils/dateUtils';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Spinner from '../../components/common/Spinner';
import ExerciseDetailModal from '../../components/common/ExerciseDetailModal';

const SAMPLE_SCHEDULE = [
  { day: 1, name: 'Monday', title: 'Chest & triceps (Push)', exercisesCount: 4, duration: '60 min', burnCal: '450 kcal' },
  { day: 2, name: 'Tuesday', title: 'Back & biceps (Pull)', exercisesCount: 3, duration: '65 min', burnCal: '480 kcal' },
  { day: 3, name: 'Wednesday', title: 'Stretching & recovery', exercisesCount: 2, duration: '40 min', burnCal: '200 kcal' },
  { day: 4, name: 'Thursday', title: 'Legs & glutes (Leg day)', exercisesCount: 3, duration: '75 min', burnCal: '550 kcal' },
  { day: 5, name: 'Friday', title: 'Shoulders & core', exercisesCount: 2, duration: '55 min', burnCal: '400 kcal' },
  { day: 6, name: 'Saturday', title: 'Cardio & HIIT', exercisesCount: 2, duration: '45 min', burnCal: '500 kcal' },
  { day: 7, name: 'Sunday', title: 'Rest day', exercisesCount: 0, duration: '0 min', burnCal: '0 kcal' },
];

const SAMPLE_EXERCISES = {
  1: [
    {
      id: 1,
      name: 'Barbell Bench Press',
      sets: '4 sets',
      reps: '8 - 10 reps',
      rest: '90s',
      target: 'Mid chest',
      guide: 'Lower the bar to lightly touch your chest, elbows at 45–60°, press straight up without locking out.',
    },
    {
      id: 2,
      name: 'Incline Dumbbell Press',
      sets: '3 sets',
      reps: '10 - 12 reps',
      rest: '60s',
      target: 'Upper chest',
      guide: 'Bench at 30°, squeeze the upper chest at the top of the movement.',
    },
    {
      id: 3,
      name: 'Pec Fly Machine',
      sets: '3 sets',
      reps: '12 - 15 reps',
      rest: '60s',
      target: 'Inner chest',
      guide: 'Keep elbows slightly bent, bring hands together and hold for 1 second.',
    },
    {
      id: 4,
      name: 'Triceps Cable Pushdown',
      sets: '4 sets',
      reps: '12 reps',
      rest: '45s',
      target: 'Triceps',
      guide: 'Pin your elbows to your sides and fully extend the triceps.',
    },
  ],
  2: [
    {
      id: 5,
      name: 'Pull-up / Lat Pulldown',
      sets: '4 sets',
      reps: '8 - 10 reps',
      rest: '90s',
      target: 'Lats',
      guide: 'Pull the bar toward your upper chest and control it on the way up.',
    },
    {
      id: 6,
      name: 'Barbell Bent-Over Row',
      sets: '4 sets',
      reps: '10 reps',
      rest: '75s',
      target: 'Mid back',
      guide: 'Keep a neutral spine and row the bar toward your lower abdomen.',
    },
    {
      id: 7,
      name: 'Dumbbell Biceps Curl',
      sets: '3 sets',
      reps: '12 reps',
      rest: '60s',
      target: 'Biceps',
      guide: 'Don’t swing your body; focus on squeezing the biceps.',
    },
  ],
};

// Current weekday per backend convention: 1 = Monday ... 7 = Sunday
const todayIndex = () => {
  const js = new Date().getDay(); // 0 = CN
  return js === 0 ? 7 : js;
};

const formatRest = (sec) => {
  if (sec === null || sec === undefined || sec === '') return null;
  const n = Number(sec);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n >= 60 && n % 60 === 0 ? `${n / 60} min` : `${n}s`;
};

const STATUS_LABEL = { ACTIVE: 'Active', ARCHIVED: 'Archived' };

/** Real workout plans assigned by the trainer (GET /api/workout-plans/my) */
const AssignedPlanView = ({ plan, onOpenExercise }) => {
  const planDays = plan.days || [];
  const initialDay =
    planDays.find((d) => d.dayIndex === todayIndex())?.dayIndex ?? planDays[0]?.dayIndex ?? 1;
  const [selectedDay, setSelectedDay] = useState(initialDay);
  const day = planDays.find((d) => d.dayIndex === selectedDay);
  const exercises = day?.exercises || [];

  return (
    <div className="space-y-4">
      <Card className="p-5 border-rose-200/80 bg-rose-50/30 space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4 text-rose-600" />
            <h3 className="text-base font-extrabold text-zinc-900">{plan.title}</h3>
            <span
              className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                plan.status === 'ACTIVE'
                  ? 'bg-green-50 text-green-700 border-green-200'
                  : 'bg-zinc-100 text-zinc-600 border-zinc-200'
              }`}
            >
              {STATUS_LABEL[plan.status] || plan.status}
            </span>
          </div>
          {plan.trainerName && (
            <span className="text-xs text-zinc-600 flex items-center gap-1">
              <UserCheck className="w-3.5 h-3.5" /> Trainer {plan.trainerName}
            </span>
          )}
        </div>
        <p className="text-xs text-zinc-600">
          {plan.goal && <span className="font-semibold">Goal: {plan.goal} · </span>}
          {plan.startDate || plan.endDate
            ? `Apply ${plan.startDate ? formatDate(plan.startDate) : '...'} → ${plan.endDate ? formatDate(plan.endDate) : '...'}`
            : 'Weekly'}
        </p>
      </Card>

      {/* Weekday picker */}
      <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
        {WEEK_DAYS.map((wd) => {
          const d = planDays.find((x) => x.dayIndex === wd.index);
          const isSelected = selectedDay === wd.index;
          return (
            <button
              key={wd.index}
              type="button"
              onClick={() => setSelectedDay(wd.index)}
              className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                isSelected
                  ? 'bg-zinc-900 text-white border-zinc-900 shadow-2xs font-semibold'
                  : d
                  ? 'bg-white text-zinc-700 border-zinc-200/80 hover:bg-zinc-50'
                  : 'bg-zinc-50 text-zinc-500 border-zinc-200 hover:bg-zinc-100'
              }`}
            >
              <span className={`block text-xs font-semibold uppercase ${isSelected ? 'text-zinc-300' : 'text-zinc-600'}`}>
                {wd.name}
                {wd.index === todayIndex() && ' · Today'}
              </span>
              <span className="block text-xs font-bold mt-0.5 line-clamp-1">
                {d ? d.title || d.focus || `${d.exercises?.length || 0} exercises` : 'Rest'}
              </span>
            </button>
          );
        })}
      </div>

      <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200/80 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div>
          <h3 className="text-sm font-bold text-zinc-900">
            {dayName(selectedDay)}
            {day?.title ? ` — ${day.title}` : day ? '' : ' — Rest day'}
          </h3>
          {day?.focus && <p className="text-zinc-500 mt-0.5">Focus muscles: {day.focus}</p>}
        </div>
        <span className="font-semibold text-green-800 bg-green-50 px-2.5 py-1 rounded-lg border border-green-200">
          {exercises.length} exercises
        </span>
      </div>

      {exercises.length === 0 ? (
        <Card className="p-8 text-center text-sm text-zinc-500 border-zinc-200/80">
          No exercises for this day. Rest, stretch lightly and sleep well to recover.
        </Card>
      ) : (
        <div className="space-y-3">
          {exercises.map((ex, idx) => {
            const rest = formatRest(ex.restSeconds);
            return (
              <Card key={ex.id ?? idx} className="p-4 sm:p-5 border-zinc-200/80 hover:border-zinc-300 transition-colors">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className="w-8 h-8 rounded-lg bg-zinc-100 text-zinc-900 font-bold text-xs flex items-center justify-center shrink-0 border border-zinc-200 mt-0.5">
                      #{idx + 1}
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-zinc-900">{ex.exerciseName}</h4>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 mt-1">
                        {ex.equipmentName && (
                          <span className="font-semibold text-green-700 bg-green-50 px-2 py-0.5 rounded-md border border-green-100">
                            {ex.equipmentName}
                          </span>
                        )}
                        <span>• {ex.sets} sets</span>
                        <span>• {ex.reps} reps</span>
                        {rest && <span>• Rest: {rest}</span>}
                      </div>
                      {ex.note && <p className="text-xs text-zinc-500 mt-1.5 italic">Note: {ex.note}</p>}
                    </div>
                  </div>
                  {ex.equipmentId && (
                    <Button variant="secondary" size="sm" onClick={() => onOpenExercise(ex)}>
                      <Info className="w-3.5 h-3.5" /> Machine guide
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const WorkoutPlanPage = () => {
  const [selectedDay, setSelectedDay] = useState(1);
  const [activeExerciseModal, setActiveExerciseModal] = useState(null);
  const [activePackage, setActivePackage] = useState(null);
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [equipmentModal, setEquipmentModal] = useState({ open: false, item: null, loading: false });

  useEffect(() => {
    let active = true;
    Promise.allSettled([packageService.getMyEnrollments(), workoutPlanService.getMyPlans()])
      .then(([enrRes, planRes]) => {
        if (!active) return;
        if (enrRes.status === 'fulfilled') {
          const list = enrRes.value;
          setActivePackage(list.find((e) => e.status === 'ACTIVE') || list[0] || null);
        }
        if (planRes.status === 'fulfilled') setPlans(planRes.value);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const currentPlan = plans.find((p) => p.status === 'ACTIVE') || null;
  const olderPlans = plans.filter((p) => p !== currentPlan);

  const openEquipmentGuide = async (ex) => {
    setEquipmentModal({ open: true, item: { name: ex.equipmentName || ex.exerciseName }, loading: true });
    try {
      const eq = await equipmentService.getEquipmentById(ex.equipmentId);
      setEquipmentModal({ open: true, item: eq, loading: false });
    } catch {
      setEquipmentModal({
        open: true,
        item: { name: ex.equipmentName || ex.exerciseName, workoutGuide: ex.note || '' },
        loading: false,
      });
    }
  };

  const currentDayObj = SAMPLE_SCHEDULE.find((s) => s.day === selectedDay) || SAMPLE_SCHEDULE[0];
  const currentExercises = SAMPLE_EXERCISES[selectedDay] || SAMPLE_EXERCISES[1];

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Hero Banner Block */}
      <div className="mb-1">

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-3.5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-rose-700" />
              <span>Your schedule &amp; workout plan</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight leading-tight text-zinc-900">
              Weekly{' '}
              <span className="text-brand-700">
                workout plan
              </span>
            </h2>
            <p className="text-zinc-600 text-xs sm:text-sm max-w-xl leading-relaxed">
              See the day-by-day plan your trainer built for you, along with your package’s program details.
            </p>
          </div>

          <div className="shrink-0 flex items-center gap-3.5 bg-white px-5 py-3.5 rounded-2xl border border-zinc-200 shadow-lg">
            <div className="w-10 h-10 rounded-xl bg-orange-50 flex items-center justify-center text-orange-700 shadow-xs">
              <Flame className="w-6 h-6" />
            </div>
            <div>
              <span className="block text-xs font-bold text-zinc-600 uppercase tracking-wider">Membership</span>
              <span className="text-sm sm:text-base font-semibold text-amber-700">
                {activePackage?.packageTitle || 'No active package'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Real Package Schedule from Backend */}
      {loading ? (
        <Spinner size="md" className="my-6" />
      ) : activePackage ? (
        <Card className="p-5 border-green-200/80 bg-green-50/40 space-y-2 text-xs">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <span className="font-bold text-brand-700 flex items-center gap-1.5">
              <Package className="w-4 h-4 text-brand-600" />
              Schedule info from your package: {activePackage.packageTitle}
            </span>
            <Link to="/client/my-packages" className="text-brand-700 font-bold hover:underline">
              View package details →
            </Link>
          </div>
          {activePackage.scheduleDetails && (
            <p className="text-zinc-700">
              <strong>Suggested schedule for this package:</strong> {activePackage.scheduleDetails}
            </p>
          )}
          {activePackage.benefits && (
            <p className="text-zinc-600">
              <strong>Benefits:</strong> {activePackage.benefits}
            </p>
          )}
        </Card>
      ) : null}

      {loading ? null : currentPlan ? (
        <AssignedPlanView plan={currentPlan} onOpenExercise={openEquipmentGuide} />
      ) : (
        <>
          <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200 text-sky-900 text-xs flex items-start gap-2.5">
            <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
            <span>
              Your trainer hasn’t assigned a personal plan yet. Meanwhile you can follow the{' '}
              <strong>sample weekly plan</strong> below. When your trainer assigns one, your own schedule will appear
              here and you’ll get a notification.
            </span>
          </div>

        {/* Week Day Selector Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {SAMPLE_SCHEDULE.map((s) => (
            <button
              key={s.day}
              onClick={() => setSelectedDay(s.day)}
              className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                selectedDay === s.day
                  ? 'bg-zinc-900 text-white border-zinc-900 shadow-2xs font-semibold'
                  : 'bg-white text-zinc-700 border-zinc-200/80 hover:bg-zinc-50'
              }`}
            >
              <span className="block text-xs font-semibold uppercase text-zinc-500">{s.name}</span>
              <span className="block text-xs font-bold mt-0.5 line-clamp-1">{s.title.split('(')[0]}</span>
              <span className={`block text-xs mt-0.5 ${selectedDay === s.day ? 'text-zinc-500' : 'text-zinc-500'}`}>
                {s.duration}
              </span>
            </button>
          ))}
        </div>

        {/* Daily Overview Banner */}
        <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200/80 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div>
            <h3 className="text-sm font-bold text-zinc-900">{currentDayObj.title}</h3>
            <p className="text-zinc-500 mt-0.5">
              Recommended duration (reference): {currentDayObj.duration} • Estimated: {currentDayObj.burnCal}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-semibold text-green-800 bg-green-50 px-2.5 py-1 rounded-lg border border-green-200">
              {currentExercises.length} Suggested exercises
            </span>
          </div>
        </div>

        {/* Exercises List Cards */}
        <div className="space-y-3">
          {currentExercises.map((ex, idx) => (
            <Card key={ex.id} className="p-4 sm:p-5 border-zinc-200/80 hover:border-zinc-300 transition-colors">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="w-8 h-8 rounded-lg bg-zinc-100 text-zinc-900 font-bold text-xs flex items-center justify-center shrink-0 border border-zinc-200 mt-0.5">
                    #{idx + 1}
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-zinc-900">{ex.name}</h4>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 mt-1">
                      <span className="font-semibold text-green-700 bg-green-50 px-2 py-0.5 rounded-md border border-green-100">
                        {ex.target}
                      </span>
                      <span>• {ex.sets}</span>
                      <span>• {ex.reps}</span>
                      <span>• Rest: {ex.rest}</span>
                    </div>
                    <p className="text-xs text-zinc-500 mt-1.5 line-clamp-1 italic">Form tip: {ex.guide}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button variant="secondary" size="sm" onClick={() => setActiveExerciseModal(ex)}>
                    <Info className="w-3.5 h-3.5" /> Technique guide
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
        </>
      )}

      {olderPlans.length > 0 && (
        <details className="rounded-2xl border border-zinc-200/80 bg-white">
          <summary className="cursor-pointer select-none px-5 py-3 text-sm font-bold text-zinc-700">
            Previous plans ({olderPlans.length})
          </summary>
          <div className="px-5 pb-4 space-y-2">
            {olderPlans.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 text-xs border-t border-zinc-100 pt-2">
                <span className="font-semibold text-zinc-800">{p.title}</span>
                <span className="text-zinc-500">
                  {p.trainerName ? `Trainer ${p.trainerName} · ` : ''}
                  {p.days?.length || 0} training days · {STATUS_LABEL[p.status] || p.status}
                </span>
              </div>
            ))}
          </div>
        </details>
      )}

      {activeExerciseModal && (
        <ExerciseDetailModal
          isOpen={!!activeExerciseModal}
          onClose={() => setActiveExerciseModal(null)}
          item={{
            name: activeExerciseModal.name,
            targetMuscle: activeExerciseModal.target,
            workoutGuide: activeExerciseModal.guide,
            brand: 'FitLife Reference Guide',
          }}
        />
      )}

      {equipmentModal.open && (
        <ExerciseDetailModal
          isOpen={equipmentModal.open}
          loading={equipmentModal.loading}
          onClose={() => setEquipmentModal({ open: false, item: null, loading: false })}
          item={equipmentModal.item}
        />
      )}
    </div>
  );
};

export default WorkoutPlanPage;
