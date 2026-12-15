import React from 'react';
import { Flame, UtensilsCrossed, UserCheck, CalendarDays } from 'lucide-react';
import { NUTRITION_GOALS } from '../../utils/nutritionCalc';

export const MEAL_SLOTS = ['Breakfast', 'Morning snack', 'Lunch', 'Afternoon snack', 'Dinner', 'Evening snack'];

// Backward-compatible mapping for any legacy Vietnamese meal_slot rows
export const MEAL_SLOT_LABELS = {
  'Sáng': 'Breakfast',
  'Phụ sáng': 'Morning snack',
  'Trưa': 'Lunch',
  'Phụ chiều': 'Afternoon snack',
  'Tối': 'Dinner',
  'Phụ tối': 'Evening snack',
  Breakfast: 'Breakfast',
  'Morning snack': 'Morning snack',
  Lunch: 'Lunch',
  'Afternoon snack': 'Afternoon snack',
  Dinner: 'Dinner',
  'Evening snack': 'Evening snack',
};
export const mealSlotLabel = (s) => MEAL_SLOT_LABELS[s] || s;

const SLOT_STYLES = {
  Breakfast: 'bg-green-50 text-green-800 border-green-200',
  'Sáng': 'bg-green-50 text-green-800 border-green-200',
  Lunch: 'bg-sky-50 text-sky-800 border-sky-200',
  'Trưa': 'bg-sky-50 text-sky-800 border-sky-200',
  Dinner: 'bg-zinc-50 text-zinc-800 border-zinc-200',
  'Tối': 'bg-zinc-50 text-zinc-800 border-zinc-200',
};
const slotStyle = (slot) => SLOT_STYLES[slot] || 'bg-amber-50 text-amber-800 border-amber-200';

const STATUS_LABEL = { ACTIVE: 'Active', ARCHIVED: 'Archived', DRAFT: 'Draft' };

const fmt = (v) => (v === null || v === undefined ? null : Number(v).toLocaleString('en-GB', { maximumFractionDigits: 1 }));

/** Gom món theo bữa, giữ thứ tự xuất hiện đầu tiên của mỗi bữa */
const groupBySlot = (items = []) => {
  const groups = [];
  const index = new Map();
  items.forEach((it) => {
    const key = it.mealSlot || 'Other';
    if (!index.has(key)) {
      index.set(key, groups.length);
      groups.push({ slot: key, items: [] });
    }
    groups[index.get(key)].items.push(it);
  });
  return groups;
};

/** Hiển thị 1 thực đơn HLV giao (dữ liệu NutritionPlanResponse) */
export const NutritionPlanView = ({ plan, compact = false }) => {
  if (!plan) return null;
  const groups = groupBySlot(plan.items);
  const created = plan.createdAt ? new Date(plan.createdAt) : null;
  const goalLabel = plan.goal ? NUTRITION_GOALS.find((g) => g.id === plan.goal)?.label || plan.goal : null;

  return (
    <div className="bg-white rounded-3xl border border-zinc-200/80 shadow-2xs overflow-hidden">
      <div className="p-5 sm:p-6 border-b border-zinc-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                plan.status === 'ACTIVE'
                  ? 'bg-green-50 text-green-700 border-green-200'
                  : 'bg-zinc-100 text-zinc-600 border-zinc-200'
              }`}
            >
              {STATUS_LABEL[plan.status] || plan.status}
            </span>
            {goalLabel && (
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-lime-50 text-lime-800 border border-lime-200">
                {goalLabel}
              </span>
            )}
          </div>
          <h3 className="text-base sm:text-lg font-extrabold text-zinc-900">{plan.title}</h3>
          <p className="text-xs text-zinc-500 flex flex-wrap items-center gap-x-3 gap-y-1">
            {plan.trainerName && (
              <span className="inline-flex items-center gap-1">
                <UserCheck className="w-3.5 h-3.5" /> Trainer {plan.trainerName}
              </span>
            )}
            {created && !Number.isNaN(created.getTime()) && (
              <span className="inline-flex items-center gap-1">
                <CalendarDays className="w-3.5 h-3.5" /> {created.toLocaleDateString('en-GB')}
              </span>
            )}
          </p>
        </div>
        <div className="shrink-0 px-4 py-3 rounded-2xl bg-zinc-900 text-white">
          <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider block">Total energy</span>
          <span className="text-xl font-extrabold">{plan.totalCalories ?? 0}</span>
          <span className="text-xs text-zinc-500"> kcal/day</span>
        </div>
      </div>

      <div className={`p-5 sm:p-6 grid grid-cols-1 ${compact ? '' : 'md:grid-cols-2'} gap-4`}>
        {groups.map((g) => {
          const slotCalories = g.items.reduce((sum, it) => sum + (Number(it.calories) || 0), 0);
          return (
            <div key={g.slot} className="rounded-2xl border border-zinc-200/80 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className={`text-xs font-bold px-3 py-0.5 rounded-full border ${slotStyle(g.slot)}`}>
                  {mealSlotLabel(g.slot)}
                </span>
                <span className="text-xs font-extrabold text-zinc-900 flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5 text-amber-500 fill-amber-500" /> {slotCalories} kcal
                </span>
              </div>
              {g.items.map((it) => {
                const macros = [
                  fmt(it.proteinG) && `${fmt(it.proteinG)}g P`,
                  fmt(it.carbsG) && `${fmt(it.carbsG)}g C`,
                  fmt(it.fatG) && `${fmt(it.fatG)}g F`,
                ].filter(Boolean);
                return (
                  <div key={it.id ?? `${g.slot}-${it.name}`} className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-zinc-100 overflow-hidden shrink-0 flex items-center justify-center">
                      {it.imageUrl ? (
                        <img src={it.imageUrl} alt={it.name} loading="lazy" className="w-full h-full object-cover" />
                      ) : (
                        <UtensilsCrossed className="w-5 h-5 text-zinc-300" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-zinc-900 truncate">{it.name}</p>
                      <p className="text-xs text-zinc-500 truncate">
                        {[it.serving, macros.join(' • ')].filter(Boolean).join(' — ') || 'Custom dish'}
                      </p>
                    </div>
                    <span className="text-xs font-bold text-zinc-700 shrink-0">{it.calories ?? '—'} kcal</span>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default NutritionPlanView;
