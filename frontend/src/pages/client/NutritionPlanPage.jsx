import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Flame,
  Utensils,
  PieChart,
  Sparkles,
  Info,
  Target,
  Droplets,
  AlertCircle,
  ChefHat,
  MessagesSquare,
  Salad,
} from 'lucide-react';
import NutritionPlanView from '../../components/nutrition/NutritionPlanView';
import Spinner from '../../components/common/Spinner';
import NutritionCalculator from '../../components/common/NutritionCalculator';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { userService } from '../../services/userService';
import { nutritionService, NUTRITION_SAVE_SUPPORTED } from '../../services/nutritionService';
import { buildCalculatorPrefill, toNutritionTarget, getGoal } from '../../utils/nutritionCalc';
import { getApiErrorMessage } from '../../services/api';

export const NutritionPlanPage = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [goal, setGoal] = useState('LEAN_BULK');
  const [profile, setProfile] = useState(null);
  const [savedTarget, setSavedTarget] = useState(null);
  const [previewTarget, setPreviewTarget] = useState(null);
  const [plans, setPlans] = useState([]);
  const [plansLoading, setPlansLoading] = useState(true);

  const userId = user?.id ?? profile?.id;

  useEffect(() => {
    let active = true;
    userService
      .getMyProfile()
      .then((p) => active && setProfile(p))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    nutritionService
      .getMyPlans()
      .then((list) => active && setPlans(list))
      .catch(() => {})
      .finally(() => active && setPlansLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const activePlans = plans.filter((p) => p.status === 'ACTIVE');
  const archivedPlans = plans.filter((p) => p.status !== 'ACTIVE');

  useEffect(() => {
    if (userId === undefined || userId === null) return undefined;
    let active = true;
    nutritionService
      .getTarget(userId)
      .then((t) => active && setSavedTarget(t))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [userId]);

  const calculatorPrefill = useMemo(
    () => buildCalculatorPrefill(profile, savedTarget || previewTarget),
    [profile, savedTarget, previewTarget]
  );

  const handlePreviewTarget = async (result) => {
    const computed = toNutritionTarget(result);
    if (!NUTRITION_SAVE_SUPPORTED || userId === undefined || userId === null) {
      setPreviewTarget(computed);
      showToast(
        `Preview calculated: ${computed.targetCalories} kcal/day (not saved to the server).`,
        'info'
      );
      return;
    }
    try {
      const saved = await nutritionService.saveTarget(userId, {
        ...computed,
        recommendation: savedTarget?.recommendation ?? null,
      });
      setSavedTarget(saved);
      setPreviewTarget(null);
      showToast(`Saved target of ${computed.targetCalories} kcal/day.`, 'success');
    } catch (err) {
      setPreviewTarget(computed);
      showToast(getApiErrorMessage(err, 'Couldn’t save your nutrition target. Showing the preview.'), 'error');
    }
  };

  const displayTarget = savedTarget || previewTarget;

  const sampleGoals = [
    { id: 'LEAN_BULK', label: 'Lean muscle gain (reference)', calories: 2350, protein: 160, carbs: 260, fat: 65 },
    { id: 'FAT_LOSS', label: 'Fat loss (reference)', calories: 1800, protein: 175, carbs: 150, fat: 50 },
    { id: 'MAINTAIN', label: 'Maintenance (reference)', calories: 2050, protein: 140, carbs: 220, fat: 60 },
  ];

  const currentGoal = sampleGoals.find((g) => g.id === goal) || sampleGoals[0];

  const sampleMeals = [
    {
      time: 'Breakfast (reference)',
      name: 'Oatmeal with almond milk & fried eggs',
      calories: 520,
      macros: '35g Protein • 55g Carb • 18g Fat',
      ingredients: '60g rolled oats, 200ml unsweetened milk, 3 eggs (2 whites), 1 banana.',
      badgeColor: 'bg-green-50 text-green-800 border-green-200',
    },
    {
      time: 'Lunch (reference)',
      name: 'Pan-seared chicken breast & brown rice',
      calories: 680,
      macros: '55g Protein • 75g Carb • 16g Fat',
      ingredients: '200g lean chicken breast, 1 bowl brown rice, 150g steamed broccoli, 1 tsp extra-virgin olive oil.',
      badgeColor: 'bg-sky-50 text-sky-800 border-sky-200',
    },
    {
      time: 'Pre-workout snack (reference)',
      name: 'Whey protein & fruit',
      calories: 240,
      macros: '26g Protein • 28g Carb • 2g Fat',
      ingredients: '1 scoop whey isolate in 300ml cold water, 1 small apple.',
      badgeColor: 'bg-amber-50 text-amber-800 border-amber-200',
    },
    {
      time: 'Dinner (reference)',
      name: 'Pan-seared salmon & mixed salad',
      calories: 580,
      macros: '44g Protein • 35g Carb • 22g Fat',
      ingredients: '180g salmon fillet, lettuce, cherry tomatoes, cucumber with balsamic dressing.',
      badgeColor: 'bg-zinc-50 text-zinc-800 border-zinc-200',
    },
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* 1. Header Banner */}
      <div className="mb-1">

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-lime-50 text-lime-700 border border-lime-200 text-xs font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-lime-700" />
              <span>Evidence-based nutrition &amp; macros</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-semibold text-zinc-900 tracking-tight leading-tight">
              Nutrition{' '}
              <span className="text-brand-700">
                plan &amp; BMR/TDEE
              </span>
            </h2>
            <p className="text-xs sm:text-sm text-zinc-600 max-w-xl leading-relaxed">
              See your nutrition target from the system and estimate your calorie / macro needs from your profile height and weight.
            </p>
          </div>
          <div className="text-left sm:text-right p-4.5 rounded-2xl bg-white border border-zinc-200 shrink-0 shadow-lg">
            <span className="text-xs text-zinc-600 uppercase tracking-wider block font-bold">
              {savedTarget ? 'Target from server' : previewTarget ? 'Preview' : 'Reference suggestion'}
            </span>
            {displayTarget ? (
              <>
                <span className="text-lg sm:text-xl font-semibold text-lime-700 block">
                  {getGoal(displayTarget.goal).label}
                </span>
                <span className="text-xs font-bold text-zinc-600">{displayTarget.targetCalories} kcal / day</span>
              </>
            ) : (
              <span className="text-lg sm:text-xl font-semibold text-lime-700">{currentGoal.label.split('(')[0]}</span>
            )}
          </div>
        </div>
      </div>

      {!NUTRITION_SAVE_SUPPORTED && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            The server currently only reads existing targets (<code className="font-mono">GET /api/users/{'{id}'}/nutrition-target</code>) and doesn’t yet expose an API <code className="font-mono">PUT</code> to save changes from the browser. The BMR/TDEE calculator below shows a live preview.
          </span>
        </div>
      )}

      {/* Saved / Preview target */}
      <div className="bg-white rounded-3xl p-6 border border-zinc-200/80 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-100 pb-3">
          <h3 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
            <Target className="w-4 h-4 text-brand-600" />
            {savedTarget
              ? 'Nutrition target in the system'
              : previewTarget
              ? 'BMR/TDEE preview (not saved)'
              : 'Personal nutrition target'}
          </h3>
        </div>

        {displayTarget ? (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="p-4 rounded-2xl bg-zinc-900 text-white col-span-2 sm:col-span-1">
              <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider block">Target calories</span>
              <div className="text-2xl font-extrabold text-white mt-1">
                {displayTarget.targetCalories} <span className="text-xs font-normal text-zinc-400">kcal</span>
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-green-50/70 border border-green-200/80">
              <span className="text-xs font-bold text-brand-700 uppercase tracking-wider block">Protein</span>
              <div className="text-2xl font-extrabold text-zinc-900 mt-1">
                {displayTarget.protein ?? displayTarget.proteinG ?? '—'}{' '}
                <span className="text-xs font-bold text-brand-700">g</span>
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-sky-50/70 border border-sky-200/80">
              <span className="text-xs font-bold text-sky-800 uppercase tracking-wider block">Carbs</span>
              <div className="text-2xl font-extrabold text-sky-900 mt-1">
                {displayTarget.carbs ?? displayTarget.carbsG ?? '—'}{' '}
                <span className="text-xs font-bold text-sky-700">g</span>
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/80">
              <span className="text-xs font-bold text-amber-800 uppercase tracking-wider block">Fat</span>
              <div className="text-2xl font-extrabold text-amber-900 mt-1">
                {displayTarget.fat ?? displayTarget.fatG ?? '—'}{' '}
                <span className="text-xs font-bold text-amber-700">g</span>
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-cyan-50/70 border border-cyan-200/80">
              <span className="text-xs font-bold text-cyan-800 uppercase tracking-wider flex items-center gap-1">
                <Droplets className="w-3 h-3" /> Water
              </span>
              <div className="text-2xl font-extrabold text-cyan-900 mt-1">
                {displayTarget.waterMl
                  ? (displayTarget.waterMl / 1000).toLocaleString('en-GB', { maximumFractionDigits: 1 })
                  : '—'}{' '}
                <span className="text-xs font-bold text-cyan-700">L</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3 p-4 rounded-2xl bg-zinc-50 border border-dashed border-zinc-200 text-sm text-zinc-500">
            <Info className="w-4 h-4 text-zinc-400 shrink-0" />
            No nutrition plan has been assigned to you yet. Use the BMR / TDEE calculator below for suggested numbers.
          </div>
        )}
      </div>

      {/* Trainer-assigned meal plans */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-base font-extrabold text-zinc-900 flex items-center gap-2">
            <ChefHat className="w-4 h-4 text-brand-600" /> Meal plan from your trainer
          </h3>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/client/consultation"
              className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-xl bg-green-50 text-green-800 border border-green-200 hover:bg-green-100"
            >
              <MessagesSquare className="w-3.5 h-3.5" /> Ask trainer
            </Link>
            <Link
              to="/client/meals"
              className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-xl bg-green-50 text-green-800 border border-green-200 hover:bg-green-100"
            >
              <Salad className="w-3.5 h-3.5" /> Meal library
            </Link>
          </div>
        </div>

        {plansLoading ? (
          <Spinner />
        ) : activePlans.length > 0 ? (
          activePlans.map((p) => <NutritionPlanView key={p.id} plan={p} />)
        ) : (
          <div className="flex items-center gap-3 p-4 rounded-2xl bg-zinc-50 border border-dashed border-zinc-200 text-sm text-zinc-500">
            <Info className="w-4 h-4 text-zinc-400 shrink-0" />
            Your trainer hasn’t assigned a meal plan yet. You can message them via "Ask trainer" or check the sample plan below.
          </div>
        )}

        {archivedPlans.length > 0 && (
          <details className="group rounded-2xl border border-zinc-200/80 bg-white">
            <summary className="cursor-pointer select-none px-5 py-3 text-sm font-bold text-zinc-700">
              Previous plans ({archivedPlans.length})
            </summary>
            <div className="p-4 pt-0 space-y-4">
              {archivedPlans.map((p) => (
                <NutritionPlanView key={p.id} plan={p} />
              ))}
            </div>
          </details>
        )}
      </div>

      {/* BMR / TDEE calculator (Preview only) */}
      <NutritionCalculator
        initialValues={calculatorPrefill}
        onApply={handlePreviewTarget}
        applyLabel={NUTRITION_SAVE_SUPPORTED ? 'Calculate & save target' : 'Calculate preview'}
        subtitle="Height and weight come from your profile."
      />

      {/* Reference Templates */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {sampleGoals.map((g) => (
          <button
            key={g.id}
            onClick={() => setGoal(g.id)}
            className={`p-4 rounded-3xl border text-left transition-all cursor-pointer ${
              goal === g.id
                ? 'bg-zinc-900 text-white border-zinc-900 shadow-md'
                : 'bg-white text-zinc-700 border-zinc-200/80 hover:bg-zinc-50'
            }`}
          >
            <span className="block text-xs font-bold uppercase tracking-wider opacity-75">
              Sample
            </span>
            <span className="block text-base font-extrabold mt-1">{g.label}</span>
            <span
              className={`inline-block mt-2 text-xs font-bold px-2 py-0.5 rounded-full ${
                goal === g.id ? 'bg-brand-500 text-ink border border-brand-500' : 'bg-green-50 text-green-700'
              }`}
            >
              {g.calories} kcal / day
            </span>
          </button>
        ))}
      </div>

      <div className="bg-white rounded-3xl p-6 border border-zinc-200/80 shadow-2xs space-y-4">
        <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
          <h3 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
            <PieChart className="w-4 h-4 text-brand-600" /> Reference macro split
          </h3>
          <span className="text-xs text-zinc-500 font-medium">General guideline</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
          <div className="p-4 rounded-2xl bg-zinc-50 border border-zinc-200/80 shadow-2xs">
            <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider block">Total energy</span>
            <div className="text-2xl font-extrabold text-zinc-900 mt-1">
              {currentGoal.calories} <span className="text-xs font-normal text-zinc-400">kcal</span>
            </div>
          </div>
          <div className="p-4 rounded-2xl bg-green-50/70 border border-green-200/80 shadow-2xs">
            <span className="text-xs font-bold text-brand-700 uppercase tracking-wider block">Protein</span>
            <div className="text-2xl font-extrabold text-zinc-900 mt-1">
              {currentGoal.protein} <span className="text-xs font-bold text-brand-700">g / day</span>
            </div>
          </div>
          <div className="p-4 rounded-2xl bg-sky-50/70 border border-sky-200/80 shadow-2xs">
            <span className="text-xs font-bold text-sky-800 uppercase tracking-wider block">Carbs</span>
            <div className="text-2xl font-extrabold text-sky-900 mt-1">
              {currentGoal.carbs} <span className="text-xs font-bold text-sky-700">g / day</span>
            </div>
          </div>
          <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/80 shadow-2xs">
            <span className="text-xs font-bold text-amber-800 uppercase tracking-wider block">Fat</span>
            <div className="text-2xl font-extrabold text-amber-900 mt-1">
              {currentGoal.fat} <span className="text-xs font-bold text-amber-700">g / day</span>
            </div>
          </div>
        </div>
      </div>

      {activePlans.length === 0 && (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-extrabold text-zinc-900 flex items-center gap-2">
            <Utensils className="w-4 h-4 text-brand-600" /> Sample daily meal plan
          </h3>
          <span className="text-xs text-zinc-500 font-medium">Reference data</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {sampleMeals.map((meal, idx) => (
            <div
              key={idx}
              className="bg-white rounded-3xl p-5 sm:p-6 border border-zinc-200/80 shadow-2xs hover:shadow-card transition-all flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-bold px-3 py-0.5 rounded-full border ${meal.badgeColor}`}>
                    {meal.time}
                  </span>
                  <span className="text-xs font-extrabold text-zinc-900 flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 text-amber-500 fill-amber-500" /> {meal.calories} kcal
                  </span>
                </div>

                <h4 className="text-base font-extrabold text-zinc-900">{meal.name}</h4>
                <p className="text-xs text-green-700 font-bold bg-green-50/50 p-2 rounded-xl border border-green-100">
                  Macros: {meal.macros}
                </p>
                <div className="p-3 rounded-2xl bg-zinc-50 border border-zinc-200/70 text-xs text-zinc-600 leading-relaxed">
                  <strong className="text-zinc-900">Suggested ingredients:</strong> {meal.ingredients}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
      )}
    </div>
  );
};

export default NutritionPlanPage;
