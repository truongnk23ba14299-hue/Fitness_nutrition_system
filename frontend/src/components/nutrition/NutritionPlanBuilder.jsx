import React, { useState } from 'react';
import { ChefHat, Plus, Trash2, BookOpen, Send, Flame } from 'lucide-react';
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
  mealSlot: 'Sáng',
  mealId: null,
  mealName: '',
  customName: '',
  calories: '',
  ...patch,
});

const fieldCls =
  'w-full bg-white text-zinc-800 text-sm rounded-xl border border-zinc-200 px-3 py-2 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30';

/**
 * HLV thiết kế & giao thực đơn cho 1 học viên (POST /api/trainer/nutrition-plans).
 */
export const NutritionPlanBuilder = ({ clientId, clientName, targetCalories, defaultGoal }) => {
  const { showToast } = useToast();
  const [title, setTitle] = useState('');
  const [goal, setGoal] = useState(defaultGoal || '');
  const [rows, setRows] = useState([]);
  const [pickSlot, setPickSlot] = useState('Sáng');
  const [libraryOpen, setLibraryOpen] = useState(false);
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
    showToast(`Added "${meal.name}" to ${pickSlot}.`, 'success');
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

    // Sắp theo thứ tự bữa trong ngày, giữ thứ tự thêm trong cùng 1 bữa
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
    <div className="p-4 sm:p-5 rounded-2xl bg-white border border-zinc-200/80 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h4 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
          <ChefHat className="w-4 h-4 text-brand-600" /> Design a meal plan for your client
        </h4>
        <span className="text-xs font-extrabold text-zinc-900 flex items-center gap-1">
          <Flame className="w-3.5 h-3.5 text-amber-500 fill-amber-500" /> {totalCalories} kcal
          {target > 0 && (
            <span className={`ml-1 font-bold ${Math.abs(diff) <= target * 0.05 ? 'text-brand-700' : 'text-amber-700'}`}>
              ({diff > 0 ? '+' : ''}
              {diff} vs. target {target})
            </span>
          )}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5">Meal plan name *</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={150}
            placeholder="e.g. Week 1 cutting plan"
            className={fieldCls}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5">Goal</label>
          <select value={goal} onChange={(e) => setGoal(e.target.value)} className={fieldCls}>
            <option value="">— None —</option>
            {NUTRITION_GOALS.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Danh sách món */}
      <div className="space-y-2.5">
        {rows.length === 0 ? (
          <p className="text-xs text-zinc-500 text-center py-5 rounded-2xl border border-dashed border-zinc-200">
            No dishes yet. Pick from the library or add your own.
          </p>
        ) : (
          rows.map((r, idx) => (
            <div key={r.key} className="grid grid-cols-12 gap-2 items-center p-2.5 rounded-2xl bg-zinc-50 border border-zinc-100">
              <span className="col-span-1 text-xs font-bold text-zinc-500 text-center">{idx + 1}</span>
              <select
                value={r.mealSlot}
                onChange={(e) => updateRow(r.key, { mealSlot: e.target.value })}
                className={`${fieldCls} col-span-11 sm:col-span-3`}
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
                  <div className="text-sm font-semibold text-zinc-800 truncate px-1" title={r.mealName}>
                    {r.mealName}
                    <span className="ml-2 text-xs font-bold px-1.5 py-0.5 rounded bg-green-100 text-green-700 align-middle">
                      Library
                    </span>
                  </div>
                ) : (
                  <input
                    value={r.customName}
                    onChange={(e) => updateRow(r.key, { customName: e.target.value })}
                    maxLength={150}
                    placeholder="Dish name (e.g. 2 boiled eggs)"
                    className={fieldCls}
                  />
                )}
              </div>
              <input
                type="number"
                min={0}
                value={r.calories}
                onChange={(e) => updateRow(r.key, { calories: e.target.value })}
                placeholder="kcal"
                className={`${fieldCls} col-span-3 sm:col-span-2`}
                aria-label="Calo"
              />
              <button
                type="button"
                onClick={() => removeRow(r.key)}
                className="col-span-1 w-8 h-8 mx-auto rounded-lg text-zinc-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
                aria-label="Remove dish"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="flex gap-2 flex-1">
          <select value={pickSlot} onChange={(e) => setPickSlot(e.target.value)} className={`${fieldCls} sm:w-40`} aria-label="Add to meal">
            {MEAL_SLOTS.map((s) => (
              <option key={s} value={s}>
                {mealSlotLabel(s)}
              </option>
            ))}
          </select>
          <Button type="button" variant="secondary" className="flex-1 whitespace-nowrap" onClick={() => setLibraryOpen(true)}>
            <BookOpen className="w-4 h-4" /> Pick from library
          </Button>
        </div>
        <Button
          type="button"
          variant="secondary"
          className="whitespace-nowrap"
          onClick={() => setRows((prev) => [...prev, newRow({ mealSlot: pickSlot })])}
        >
          <Plus className="w-4 h-4" /> Custom dish
        </Button>
      </div>

      <Button type="button" variant="primary" size="lg" className="w-full" onClick={handleSubmit} disabled={submitting}>
        <Send className="w-4 h-4" /> {submitting ? 'Assigning meal plan...' : 'Assign meal plan to client'}
      </Button>

      {lastCreated && (
        <div className="space-y-2">
          <p className="text-xs font-bold text-brand-700">Just assigned:</p>
          <NutritionPlanView plan={lastCreated} compact />
        </div>
      )}

      <Modal
        isOpen={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        title={`Meal library — add to a meal ${pickSlot}`}
        maxWidth="max-w-4xl"
      >
        <MealLibrary onPick={handlePickMeal} pickLabel={`Add to meal ${pickSlot}`} compact />
      </Modal>
    </div>
  );
};

export default NutritionPlanBuilder;
