import React, { useState } from 'react';
import { ChefHat, Plus, Trash2, BookOpen, Send, Flame, Eye, CheckCircle2 } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { nutritionService } from '../../services/nutritionService';
import { getApiErrorMessage } from '../../services/api';
import { NUTRITION_GOALS } from '../../utils/nutritionCalc';
import Modal from '../common/Modal';
import Button from '../common/Button';
import MealLibrary from './MealLibrary';
import NutritionPlanView, { MEAL_SLOTS, mealSlotLabel } from './NutritionPlanView';

let rowSeq = 0;
const newRow = (patch = {}) => ({
  key: ++rowSeq,
  mealSlot: 'Breakfast',
  mealId: null,
  mealName: '',
  customName: '',
  calories: '',
  ...patch,
});

const fieldCls =
  'w-full bg-white text-zinc-800 text-xs sm:text-sm rounded-xl border border-zinc-200 px-3 py-1.5 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20';

export const NutritionPlanBuilder = ({ clientId, clientName, targetCalories, defaultGoal }) => {
  const { showToast } = useToast();
  const [title, setTitle] = useState('');
  const [goal, setGoal] = useState(defaultGoal || '');
  const [rows, setRows] = useState([]);
  const [pickSlot, setPickSlot] = useState('Breakfast');
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [lastCreated, setLastCreated] = useState(null);

  const totalCalories = rows.reduce((sum, r) => sum + (Number(r.calories) || 0), 0);
  const target = Number(targetCalories) || 0;
  const diff = target ? totalCalories - target : 0;

  const updateRow = (key, patch) => setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const removeRow = (key) => setRows((prev) => prev.filter((r) => r.key !== key));

  const handlePickMeal = (meal) => {
    setRows((prev) => [
      ...prev,
      newRow({ mealSlot: pickSlot, mealId: meal.id, mealName: meal.name, calories: String(meal.calories ?? '') }),
    ]);
    showToast(`Added "${meal.name}" to ${mealSlotLabel(pickSlot)}.`, 'success');
  };

  const handleSubmit = async () => {
    if (!clientId) return;
    if (!title.trim()) {
      showToast('Enter a meal plan name.', 'warning');
      return;
    }
    if (rows.length === 0) {
      showToast('A meal plan needs at least 1 dish.', 'warning');
      return;
    }
    const invalid = rows.findIndex((r) => !r.mealId && !r.customName.trim());
    if (invalid >= 0) {
      showToast(`Dish ${invalid + 1}: enter a dish name.`, 'warning');
      return;
    }

    const slotRank = (s) => {
      const i = MEAL_SLOTS.indexOf(s);
      return i < 0 ? MEAL_SLOTS.length : i;
    };
    const ordered = rows
      .map((r, i) => ({ r, i }))
      .sort((a, b) => slotRank(a.r.mealSlot) - slotRank(b.r.mealSlot) || a.i - b.i)
      .map(({ r }) => r);

    setSubmitting(true);
    try {
      const created = await nutritionService.createPlan({
        clientId: Number(clientId),
        title: title.trim(),
        goal: goal || null,
        status: 'ACTIVE',
        items: ordered.map((r, idx) => ({
          mealSlot: r.mealSlot,
          mealId: r.mealId || null,
          customName: r.mealId ? null : r.customName.trim(),
          calories: r.calories === '' ? null : Math.round(Number(r.calories)),
          sortOrder: idx,
        })),
      });
      setLastCreated(created);
      setRows([]);
      setTitle('');
      showToast(`Meal plan assigned to ${clientName || 'client'}. The previous plan (if any) was archived.`, 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t assign the meal plan.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="h-full flex flex-col justify-between p-4 rounded-2xl bg-white border border-zinc-200/80 shadow-2xs space-y-3">
      <div className="space-y-3">
        {/* Header + Total kcal */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-zinc-100">
          <h4 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
            <ChefHat className="w-4 h-4 text-brand-600" />
            <span>Design meal plan {clientName ? `for ${clientName}` : ''}</span>
          </h4>
          <span className="text-xs font-extrabold text-zinc-900 flex items-center gap-1 bg-zinc-50 border border-zinc-200/80 px-2.5 py-1 rounded-full">
            <Flame className="w-3.5 h-3.5 text-amber-500 fill-amber-500" /> {totalCalories} kcal
            {target > 0 && (
              <span className={`ml-1 font-bold ${Math.abs(diff) <= target * 0.05 ? 'text-brand-700' : 'text-amber-700'}`}>
                ({diff > 0 ? '+' : ''}
                {diff} vs {target})
              </span>
            )}
          </span>
        </div>

        {/* Plan Name & Goal */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="sm:col-span-8">
            <label className="block text-[11px] font-semibold text-zinc-600 uppercase tracking-wider mb-1">
              Meal plan name *
            </label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={150}
              placeholder="e.g. Week 1 cutting plan"
              className={`${fieldCls} h-9`}
            />
          </div>
          <div className="sm:col-span-4">
            <label className="block text-[11px] font-semibold text-zinc-600 uppercase tracking-wider mb-1">
              Goal
            </label>
            <select value={goal} onChange={(e) => setGoal(e.target.value)} className={`${fieldCls} h-9`}>
              <option value="">— None —</option>
              {NUTRITION_GOALS.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Scrollable Dish Table Container */}
        <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/50 overflow-hidden">
          <div className="hidden sm:grid grid-cols-12 gap-2 px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-zinc-500 bg-zinc-100/70 border-b border-zinc-200/70">
            <span className="col-span-1 text-center">#</span>
            <span className="col-span-3">Meal</span>
            <span className="col-span-5">Dish</span>
            <span className="col-span-2">Kcal</span>
            <span className="col-span-1 text-center">Del</span>
          </div>

          <div className="max-h-[280px] xl:max-h-[340px] min-h-[190px] overflow-y-auto p-2 space-y-1.5">
            {rows.length === 0 ? (
              <div className="h-[170px] flex flex-col items-center justify-center text-center text-xs text-zinc-500 px-4">
                <p className="font-semibold text-zinc-600">No dishes yet</p>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Choose a meal slot below and click “Pick from library” or “Custom dish”.
                </p>
              </div>
            ) : (
              rows.map((r, idx) => (
                <div
                  key={r.key}
                  className="grid grid-cols-12 gap-2 items-center p-1.5 rounded-xl bg-white border border-zinc-200/70"
                >
                  <span className="col-span-1 text-xs font-bold text-zinc-400 text-center">{idx + 1}</span>
                  <select
                    value={r.mealSlot}
                    onChange={(e) => updateRow(r.key, { mealSlot: e.target.value })}
                    className={`${fieldCls} h-8 col-span-11 sm:col-span-3`}
                    aria-label="Meals"
                  >
                    {MEAL_SLOTS.map((s) => (
                      <option key={s} value={s}>
                        {mealSlotLabel(s)}
                      </option>
                    ))}
                  </select>
                  <div className="col-span-8 sm:col-span-5 min-w-0">
                    {r.mealId ? (
                      <div className="text-xs sm:text-sm font-semibold text-zinc-800 truncate px-1" title={r.mealName}>
                        {r.mealName}
                        <span className="ml-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-green-100 text-green-700 align-middle">
                          Library
                        </span>
                      </div>
                    ) : (
                      <input
                        value={r.customName}
                        onChange={(e) => updateRow(r.key, { customName: e.target.value })}
                        maxLength={150}
                        placeholder="Dish name (e.g. 2 boiled eggs)"
                        className={`${fieldCls} h-8`}
                      />
                    )}
                  </div>
                  <input
                    type="number"
                    min={0}
                    value={r.calories}
                    onChange={(e) => updateRow(r.key, { calories: e.target.value })}
                    placeholder="kcal"
                    className={`${fieldCls} h-8 col-span-3 sm:col-span-2`}
                    aria-label="Calo"
                  />
                  <button
                    type="button"
                    onClick={() => removeRow(r.key)}
                    className="col-span-1 w-7 h-7 mx-auto rounded-lg text-zinc-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
                    aria-label="Remove dish"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Bottom Controls + Assign + Compact Last-Created Bar */}
      <div className="space-y-2.5 pt-1">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <select
            value={pickSlot}
            onChange={(e) => setPickSlot(e.target.value)}
            className={`${fieldCls} h-9 sm:w-40`}
            aria-label="Add to meal"
          >
            {MEAL_SLOTS.map((s) => (
              <option key={s} value={s}>
                {mealSlotLabel(s)}
              </option>
            ))}
          </select>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="flex-1 whitespace-nowrap h-9"
            onClick={() => setLibraryOpen(true)}
          >
            <BookOpen className="w-3.5 h-3.5" /> Pick from library
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="whitespace-nowrap h-9"
            onClick={() => setRows((prev) => [...prev, newRow({ mealSlot: pickSlot })])}
          >
            <Plus className="w-3.5 h-3.5" /> Custom dish
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            className="whitespace-nowrap h-9 px-4"
            onClick={handleSubmit}
            disabled={submitting}
          >
            <Send className="w-3.5 h-3.5" /> {submitting ? 'Assigning...' : 'Assign meal plan'}
          </Button>
        </div>

        {lastCreated && (
          <div className="px-3 py-2 rounded-xl bg-green-50 border border-green-200 flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-green-800 flex items-center gap-1.5 truncate">
              <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
              Assigned “{lastCreated.title}” ({lastCreated.totalCalories ?? 0} kcal)
            </span>
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="inline-flex items-center gap-1 font-bold text-green-800 hover:text-green-950 px-2.5 py-1 rounded-lg bg-white border border-green-200 shrink-0 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" /> Preview
            </button>
          </div>
        )}
      </div>

      <Modal
        isOpen={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        title={`Meal library — add to ${mealSlotLabel(pickSlot)}`}
        maxWidth="max-w-6xl"
      >
        <MealLibrary onPick={handlePickMeal} pickLabel={`Add to ${mealSlotLabel(pickSlot)}`} />
      </Modal>

      <Modal
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title="Assigned meal plan"
        maxWidth="max-w-3xl"
      >
        <NutritionPlanView plan={lastCreated} />
      </Modal>
    </div>
  );
};

export default NutritionPlanBuilder;