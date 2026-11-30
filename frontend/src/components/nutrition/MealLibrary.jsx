import React, { useEffect, useMemo, useState } from 'react';
import { Search, Flame, Plus, UtensilsCrossed } from 'lucide-react';
import { nutritionService } from '../../services/nutritionService';
import { getApiErrorMessage } from '../../services/api';
import Spinner from '../common/Spinner';
import EmptyState from '../common/EmptyState';

const fmt = (v) => (v === null || v === undefined ? '—' : Number(v).toLocaleString('en-GB', { maximumFractionDigits: 1 }));

export const MealCard = ({ meal, onPick, pickLabel = 'Add' }) => (
  <div className="bg-white rounded-3xl border border-zinc-200/80 shadow-2xs overflow-hidden flex flex-col hover:shadow-card transition-shadow">
    <div className="relative h-36 bg-zinc-100">
      {meal.imageUrl ? (
        <img src={meal.imageUrl} alt={meal.name} loading="lazy" className="w-full h-full object-cover" />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-zinc-500">
          <UtensilsCrossed className="w-10 h-10" />
        </div>
      )}
      <span className="absolute top-3 left-3 text-xs font-bold px-2.5 py-0.5 rounded-full bg-white/90 text-zinc-800 border border-zinc-200">
        {meal.category}
      </span>
      <span className="absolute top-3 right-3 text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-zinc-900/85 text-white flex items-center gap-1">
        <Flame className="w-3 h-3 text-amber-400 fill-amber-400" /> {meal.calories} kcal
      </span>
    </div>
    <div className="p-4 flex flex-col gap-2.5 flex-1">
      <h4 className="text-sm font-extrabold text-zinc-900 leading-snug">{meal.name}</h4>
      {meal.serving && <p className="text-xs text-zinc-500">Serving: {meal.serving}</p>}
      <div className="grid grid-cols-3 gap-1.5 text-center">
        <div className="rounded-xl bg-green-50 border border-green-100 py-1.5">
          <div className="text-xs font-bold text-brand-700 uppercase">Protein</div>
          <div className="text-xs font-extrabold text-zinc-900">{fmt(meal.proteinG)}g</div>
        </div>
        <div className="rounded-xl bg-sky-50 border border-sky-100 py-1.5">
          <div className="text-xs font-bold text-sky-700 uppercase">Carbs</div>
          <div className="text-xs font-extrabold text-sky-900">{fmt(meal.carbsG)}g</div>
        </div>
        <div className="rounded-xl bg-amber-50 border border-amber-100 py-1.5">
          <div className="text-xs font-bold text-amber-700 uppercase">Fat</div>
          <div className="text-xs font-extrabold text-amber-900">{fmt(meal.fatG)}g</div>
        </div>
      </div>
      {meal.description && <p className="text-xs text-zinc-600 leading-relaxed line-clamp-3">{meal.description}</p>}
      {onPick && (
        <button
          type="button"
          onClick={() => onPick(meal)}
          className="mt-auto inline-flex items-center justify-center gap-1.5 text-xs font-bold px-3 py-2 rounded-xl bg-brand-500 hover:bg-brand-600 text-ink cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> {pickLabel}
        </button>
      )}
    </div>
  </div>
);

/**
 * Lưới thư viện món ăn có lọc theo nhóm bữa + tìm kiếm.
 * Truyền onPick để biến thành bộ chọn món (dùng trong trang HLV lên thực đơn).
 */
export const MealLibrary = ({ onPick, pickLabel, compact = false }) => {
  const [meals, setMeals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [category, setCategory] = useState('ALL');
  const [keyword, setKeyword] = useState('');

  useEffect(() => {
    let active = true;
    nutritionService
      .getMeals()
      .then((list) => active && setMeals(list))
      .catch((err) => active && setError(getApiErrorMessage(err, 'Couldn’t load the meal library.')))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const categories = useMemo(() => ['ALL', ...Array.from(new Set(meals.map((m) => m.category).filter(Boolean)))], [meals]);

  const filtered = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return meals.filter(
      (m) =>
        (category === 'ALL' || m.category === category) &&
        (!kw || m.name.toLowerCase().includes(kw) || (m.description || '').toLowerCase().includes(kw))
    );
  }, [meals, category, keyword]);

  if (loading) return <Spinner size="lg" className="my-8" />;
  if (error) {
    return <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">{error}</div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Search meals..."
            className="w-full bg-white text-sm rounded-xl border border-zinc-200 pl-10 pr-3.5 py-2.5 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`text-xs font-bold px-3 py-1.5 rounded-full border cursor-pointer transition-colors ${
                category === c
                  ? 'bg-zinc-900 text-white border-zinc-900'
                  : 'bg-white text-zinc-600 border-zinc-200 hover:bg-zinc-50'
              }`}
            >
              {c === 'ALL' ? 'All' : c}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={UtensilsCrossed}
          title="No matching meals"
          description={meals.length === 0 ? 'The meal library is empty.' : 'Try another meal group or search term.'}
        />
      ) : (
        <div className={`grid grid-cols-1 sm:grid-cols-2 ${compact ? '' : 'lg:grid-cols-3'} gap-4`}>
          {filtered.map((m) => (
            <MealCard key={m.id} meal={m} onPick={onPick} pickLabel={pickLabel} />
          ))}
        </div>
      )}
    </div>
  );
};

export default MealLibrary;
