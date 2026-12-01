import React, { useEffect, useMemo, useState } from 'react';
import { Calculator, Flame, Droplets, Info, AlertTriangle, CheckCircle2, Activity, Target } from 'lucide-react';
import Input from './Input';
import Button from './Button';
import {
  GENDERS,
  ACTIVITY_LEVELS,
  NUTRITION_GOALS,
  INPUT_LIMITS,
  DEFAULT_ACTIVITY_LEVEL,
  DEFAULT_GOAL,
  calculateNutrition,
} from '../../utils/nutritionCalc';

const MACRO_STYLES = {
  protein: { label: 'Protein', bar: 'bg-brand-500 ', dot: 'bg-brand-500 ', text: 'text-brand-700', box: 'bg-green-50/70 border-green-200/80' },
  carbs: { label: 'Carbs', bar: 'bg-sky-500', dot: 'bg-sky-500', text: 'text-sky-700', box: 'bg-sky-50/70 border-sky-200/80' },
  fat: { label: 'Fat', bar: 'bg-amber-500', dot: 'bg-amber-500', text: 'text-amber-700', box: 'bg-amber-50/70 border-amber-200/80' },
};

const toFormState = (v = {}) => ({
  gender: v.gender || 'MALE',
  age: v.age !== undefined && v.age !== null ? String(v.age) : '',
  heightCm: v.heightCm !== undefined && v.heightCm !== null ? String(v.heightCm) : '',
  weightKg: v.weightKg !== undefined && v.weightKg !== null ? String(v.weightKg) : '',
  activityLevel: v.activityLevel || DEFAULT_ACTIVITY_LEVEL,
  goal: v.goal || DEFAULT_GOAL,
});

export const NutritionCalculator = ({
  initialValues,
  onApply,
  applyLabel = 'Apply',
  applying = false,
  title = 'Calculate BMR / TDEE and nutrition targets',
  subtitle = 'Enter your body details to estimate daily energy needs and macros.',
  compact = false,
  className = '',
}) => {
  const [form, setForm] = useState(() => toFormState(initialValues));

  const iv = initialValues || {};
  useEffect(() => {
    setForm(toFormState(initialValues));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [iv.gender, iv.age, iv.heightCm, iv.weightKg, iv.activityLevel, iv.goal]);

  const setField = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e?.target ? e.target.value : e }));

  const result = useMemo(() => calculateNutrition(form), [form]);
  const errors = result.valid ? {} : result.errors;
  const fieldError = (field) => (form[field] !== '' ? errors[field] : undefined);
  const selectedActivity = ACTIVITY_LEVELS.find((a) => a.id === form.activityLevel);

  if (compact) {
    return (
      <div className={`bg-white rounded-2xl border border-zinc-200/80 shadow-2xs overflow-hidden ${className}`}>
        <div className="px-4 py-2.5 border-b border-zinc-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-xl bg-green-50 text-green-600 border border-green-100 flex items-center justify-center shrink-0">
              <Calculator className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-zinc-900 truncate">{title}</h3>
              {subtitle && <p className="text-[11px] text-zinc-500 truncate">{subtitle}</p>}
            </div>
          </div>
          {onApply && result.valid && (
            <Button
              type="button"
              variant="emerald"
              size="sm"
              isLoading={applying}
              icon={CheckCircle2}
              onClick={() => onApply(result)}
              className="shrink-0 whitespace-nowrap"
            >
              {applyLabel}
            </Button>
          )}
        </div>

        <div className="p-4 space-y-3">
          {/* Row 1: Sex + Age + Height + Weight */}
          <div className="grid grid-cols-12 gap-2 items-end">
            <div className="col-span-12 sm:col-span-4">
              <span className="block text-[11px] font-semibold text-zinc-600 uppercase tracking-wider mb-1">Sex</span>
              <div className="grid grid-cols-2 gap-1.5">
                {GENDERS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setField('gender')(g.id)}
                    className={`h-9 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                      form.gender === g.id
                        ? 'bg-brand-500 text-ink border-brand-500 shadow-xs'
                        : 'bg-white text-zinc-600 border-zinc-200 hover:bg-zinc-50'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="col-span-4 sm:col-span-2">
              <Input
                label="Age"
                type="number"
                inputMode="numeric"
                placeholder="25"
                className="!h-9 text-xs px-2.5"
                value={form.age}
                onChange={setField('age')}
                error={fieldError('age')}
              />
            </div>
            <div className="col-span-4 sm:col-span-3">
              <Input
                label="Height (cm)"
                type="number"
                inputMode="decimal"
                placeholder="170"
                className="!h-9 text-xs px-2.5"
                value={form.heightCm}
                onChange={setField('heightCm')}
                error={fieldError('heightCm')}
              />
            </div>
            <div className="col-span-4 sm:col-span-3">
              <Input
                label="Weight (kg)"
                type="number"
                inputMode="decimal"
                step="any"
                placeholder="65"
                className="!h-9 text-xs px-2.5"
                value={form.weightKg}
                onChange={setField('weightKg')}
                error={fieldError('weightKg')}
              />
            </div>
          </div>

          {/* Row 2: Activity + Goal */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
            <div className="sm:col-span-5">
              <label className="block text-[11px] font-semibold text-zinc-600 uppercase tracking-wider mb-1">Activity</label>
              <select
                value={form.activityLevel}
                onChange={setField('activityLevel')}
                className="w-full h-9 bg-white text-zinc-900 text-xs rounded-lg border border-zinc-200 px-2.5 outline-none focus:border-brand-500"
              >
                {ACTIVITY_LEVELS.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label} (×{a.factor})
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-7">
              <span className="block text-[11px] font-semibold text-zinc-600 uppercase tracking-wider mb-1">Goal</span>
              <div className="grid grid-cols-3 gap-1.5">
                {NUTRITION_GOALS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setField('goal')(g.id)}
                    className={`h-9 px-1.5 rounded-lg border text-center transition-all cursor-pointer flex items-center justify-center gap-1 ${
                      form.goal === g.id
                        ? 'bg-zinc-900 text-white border-zinc-900'
                        : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
                    }`}
                  >
                    <span className="text-[11px] font-bold truncate">{g.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Results */}
          <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/70 space-y-2.5">
            {!result.valid ? (
              <div className="py-4 text-center text-xs text-zinc-500 space-y-1">
                <Target className="w-5 h-5 mx-auto text-zinc-400" />
                <p className="font-semibold">Enter valid age, height &amp; weight to calculate.</p>
                <p className="text-[11px]">
                  Age {INPUT_LIMITS.age.min}–{INPUT_LIMITS.age.max} • Height {INPUT_LIMITS.heightCm.min}–{INPUT_LIMITS.heightCm.max} cm • Weight{' '}
                  {INPUT_LIMITS.weightKg.min}–{INPUT_LIMITS.weightKg.max} kg
                </p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-2">
                  <div className="px-2.5 py-2 rounded-xl bg-white border border-zinc-200/80">
                    <span className="text-[10px] font-bold text-zinc-500 uppercase block">BMR</span>
                    <span className="text-sm font-extrabold text-zinc-900">{result.bmr.toLocaleString('en-GB')} kcal</span>
                  </div>
                  <div className="px-2.5 py-2 rounded-xl bg-white border border-zinc-200/80">
                    <span className="text-[10px] font-bold text-zinc-500 uppercase block">TDEE</span>
                    <span className="text-sm font-extrabold text-zinc-900">{result.tdee.toLocaleString('en-GB')} kcal</span>
                  </div>
                  <div className="px-2.5 py-2 rounded-xl bg-brand-500 border border-brand-500 text-ink">
                    <span className="text-[10px] font-bold text-brand-950 uppercase flex items-center gap-1">
                      <Flame className="w-3 h-3" /> Target
                    </span>
                    <span className="text-sm font-extrabold text-ink">{result.targetCalories.toLocaleString('en-GB')} kcal</span>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  {['protein', 'carbs', 'fat'].map((k) => (
                    <div key={k} className={`px-2.5 py-1.5 rounded-xl border ${MACRO_STYLES[k].box}`}>
                      <span className={`text-[10px] font-bold uppercase block ${MACRO_STYLES[k].text}`}>
                        {MACRO_STYLES[k].label}
                      </span>
                      <span className="text-xs font-extrabold text-zinc-900">
                        {result.macros[k].grams}g <span className="font-normal text-zinc-500">({result.macros[k].percent}%)</span>
                      </span>
                    </div>
                  ))}
                  <div className="px-2.5 py-1.5 rounded-xl bg-sky-50/70 border border-sky-200/80">
                    <span className="text-[10px] font-bold uppercase text-sky-700 flex items-center gap-1">
                      <Droplets className="w-3 h-3" /> Water
                    </span>
                    <span className="text-xs font-extrabold text-sky-900">
                      {result.water.liters.toLocaleString('en-GB')} L
                    </span>
                  </div>
                </div>

                {result.warnings.length > 0 && (
                  <div className="px-2.5 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800">
                    {result.warnings.map((w) => (
                      <p key={w} className="flex items-start gap-1">
                        <AlertTriangle className="w-3 h-3 mt-0.5 shrink-0" /> {w}
                      </p>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`bg-white rounded-3xl border border-zinc-200/80 shadow-2xs overflow-hidden ${className}`}>
      <div className="px-6 pt-6 pb-4 border-b border-zinc-100 flex items-start gap-3">
        <div className="w-10 h-10 rounded-2xl bg-green-50 text-green-600 border border-green-100 flex items-center justify-center shrink-0">
          <Calculator className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-base font-extrabold text-zinc-900">{title}</h3>
          {subtitle && <p className="text-xs text-zinc-500 mt-0.5 leading-relaxed">{subtitle}</p>}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-0">
        {/* ----- Inputs ----- */}
        <div className="lg:col-span-2 p-6 space-y-4 lg:border-r border-zinc-100">
          <div>
            <span className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5">Sex</span>
            <div className="grid grid-cols-2 gap-2">
              {GENDERS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setField('gender')(g.id)}
                  className={`py-2 text-sm font-bold rounded-xl border transition-all cursor-pointer ${
                    form.gender === g.id
                      ? 'bg-brand-500 text-ink border-brand-500 shadow-sm'
                      : 'bg-white text-zinc-600 border-zinc-200 hover:bg-zinc-50'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Age"
              type="number"
              inputMode="numeric"
              placeholder="25"
              value={form.age}
              onChange={setField('age')}
              error={fieldError('age')}
            />
            <Input
              label="Cao (cm)"
              type="number"
              inputMode="decimal"
              placeholder="170"
              value={form.heightCm}
              onChange={setField('heightCm')}
              error={fieldError('heightCm')}
            />
            <Input
              label="Weight (kg)"
              type="number"
              inputMode="decimal"
              step="any"
              placeholder="65"
              value={form.weightKg}
              onChange={setField('weightKg')}
              error={fieldError('weightKg')}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5">Activity level</label>
            <select
              value={form.activityLevel}
              onChange={setField('activityLevel')}
              className="w-full bg-white text-zinc-900 text-sm rounded-xl border border-zinc-200 px-3.5 py-2 outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500/30"
            >
              {ACTIVITY_LEVELS.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label} (×{a.factor})
                </option>
              ))}
            </select>
            {selectedActivity && (
              <p className="mt-1 text-xs text-zinc-500 flex items-center gap-1">
                <Activity className="w-3 h-3" /> {selectedActivity.description}
              </p>
            )}
          </div>

          <div>
            <span className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5">Goal</span>
            <div className="grid grid-cols-3 gap-2">
              {NUTRITION_GOALS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setField('goal')(g.id)}
                  className={`px-2 py-2 rounded-xl border text-center transition-all cursor-pointer ${
                    form.goal === g.id
                      ? 'bg-zinc-900 text-white border-zinc-900 shadow-sm'
                      : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
                  }`}
                >
                  <span className="block text-sm font-bold">{g.label}</span>
                  <span className={`block text-xs mt-0.5 ${form.goal === g.id ? 'text-zinc-300' : 'text-zinc-600'}`}>
                    {g.calorieAdjustment === 0 ? '= TDEE' : `${g.calorieAdjustment > 0 ? '+' : '−'}${Math.abs(g.calorieAdjustment * 100)}%`}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* ----- Results ----- */}
        <div className="lg:col-span-3 p-6 bg-zinc-50/60 space-y-4">
          {!result.valid ? (
            <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center gap-2 text-zinc-500">
              <Target className="w-8 h-8" />
              <p className="text-sm font-semibold text-zinc-500">Fill in every field with valid values to see results</p>
              <p className="text-xs">
                Age {INPUT_LIMITS.age.min}–{INPUT_LIMITS.age.max} • Height {INPUT_LIMITS.heightCm.min}–{INPUT_LIMITS.heightCm.max} cm • Weight{' '}
                {INPUT_LIMITS.weightKg.min}–{INPUT_LIMITS.weightKg.max} kg
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3.5 rounded-2xl bg-white border border-zinc-200/80">
                  <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider block">BMR</span>
                  <div className="text-xl font-extrabold text-zinc-900 mt-0.5">
                    {result.bmr.toLocaleString('en-GB')} <span className="text-xs font-normal text-zinc-500">kcal</span>
                  </div>
                  <span className="text-xs text-zinc-500">Resting energy</span>
                </div>
                <div className="p-3.5 rounded-2xl bg-white border border-zinc-200/80">
                  <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider block">TDEE</span>
                  <div className="text-xl font-extrabold text-zinc-900 mt-0.5">
                    {result.tdee.toLocaleString('en-GB')} <span className="text-xs font-normal text-zinc-500">kcal</span>
                  </div>
                  <span className="text-xs text-zinc-500">Total burn per day</span>
                </div>
                <div className="p-3.5 rounded-2xl bg-brand-500 border border-brand-500 text-ink shadow-sm">
                  <span className="text-xs font-bold text-brand-950 uppercase tracking-wider flex items-center gap-1">
                    <Flame className="w-3 h-3" /> Target calories
                  </span>
                  <div className="text-xl font-extrabold text-ink mt-0.5">
                    {result.targetCalories.toLocaleString('en-GB')} <span className="text-xs font-normal text-brand-950">kcal</span>
                  </div>
                  <span className="text-xs text-brand-950">
                    {NUTRITION_GOALS.find((g) => g.id === result.input.goal)?.label}
                  </span>
                </div>
              </div>

              {/* Macro bar */}
              <div className="p-4 rounded-2xl bg-white border border-zinc-200/80 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-700">Daily macro split</span>
                  <span className="text-xs text-zinc-500">{result.macros.totalKcal.toLocaleString('en-GB')} kcal</span>
                </div>
                <div className="w-full h-3 rounded-full bg-zinc-100 overflow-hidden flex">
                  {['protein', 'carbs', 'fat'].map((k) => (
                    <div
                      key={k}
                      className={`${MACRO_STYLES[k].bar} h-full transition-all duration-300`}
                      style={{ width: `${result.macros[k].percent}%` }}
                      title={`${MACRO_STYLES[k].label}: ${result.macros[k].percent}%`}
                    />
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {['protein', 'carbs', 'fat'].map((k) => (
                    <div key={k} className={`p-3 rounded-xl border ${MACRO_STYLES[k].box}`}>
                      <span className={`flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider ${MACRO_STYLES[k].text}`}>
                        <span className={`w-2 h-2 rounded-full ${MACRO_STYLES[k].dot}`} />
                        {MACRO_STYLES[k].label}
                      </span>
                      <div className="text-lg font-extrabold text-zinc-900 mt-0.5">
                        {result.macros[k].grams}
                        <span className="text-xs font-bold text-zinc-500"> g</span>
                      </div>
                      <span className="text-xs text-zinc-500">
                        {result.macros[k].percent}% • {result.macros[k].perKg} g/kg
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-sky-50/70 border border-sky-200/80">
                <div className="w-9 h-9 rounded-xl bg-white text-sky-600 border border-sky-100 flex items-center justify-center shrink-0">
                  <Droplets className="w-4 h-4" />
                </div>
                <div className="text-xs text-sky-900">
                  <span className="font-bold">Recommended water: ~{result.water.liters.toLocaleString('en-GB')} L/day</span>
                  <span className="block text-sky-700">≈ 35 ml × {result.input.weightKg} kg (drink more on hard training days or in hot weather)</span>
                </div>
              </div>

              {result.warnings.length > 0 && (
                <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-800 space-y-1">
                  {result.warnings.map((w) => (
                    <p key={w} className="flex items-start gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" /> {w}
                    </p>
                  ))}
                </div>
              )}

              {onApply && (
                <Button
                  type="button"
                  variant="emerald"
                  size="lg"
                  className="w-full font-bold"
                  isLoading={applying}
                  icon={CheckCircle2}
                  onClick={() => onApply(result)}
                >
                  {applyLabel}
                </Button>
              )}
            </>
          )}

          <div className="flex items-start gap-2 text-xs text-zinc-500 leading-relaxed">
            <Info className="w-3.5 h-3.5 mt-0.5 shrink-0 text-zinc-400" />
            <p>
              BMR uses the Mifflin-St Jeor formula, TDEE = BMR × activity factor. Protein is g/kg of body weight, fat ~25% of
              energy (at least 0.8 g/kg), carbs make up the rest. <strong className="text-zinc-600">Results are estimates only</strong>,
              and don’t replace advice from a doctor or dietitian — track your weight for 2–3 weeks and adjust.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default NutritionCalculator;