import React, { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Save, Search, UtensilsCrossed } from 'lucide-react';
import { adminMealService } from '../../services/adminMealService';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import EmptyState from '../../components/common/EmptyState';
import ImageUpload from '../../components/common/ImageUpload';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import Spinner from '../../components/common/Spinner';

const CATEGORIES = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];

const SORT_OPTIONS = [
  { id: 'name:asc', label: 'Name A–Z' },
  { id: 'name:desc', label: 'Name Z–A' },
  { id: 'calories:asc', label: 'Calories: low to high' },
  { id: 'calories:desc', label: 'Calories: high to low' },
  { id: 'category:asc', label: 'Category' },
  { id: 'id:desc', label: 'Newest first' },
];

const FORM_ID = 'meal-form';
const selectCls =
  'h-10 px-3 text-xs rounded-xl bg-white border border-zinc-200 outline-none focus:border-brand-500 cursor-pointer';

const toForm = (meal = {}) => ({
  name: meal.name || '',
  category: meal.category || 'Breakfast',
  calories: meal.calories ?? '',
  proteinG: meal.proteinG ?? '',
  carbsG: meal.carbsG ?? '',
  fatG: meal.fatG ?? '',
  serving: meal.serving || '',
  imageUrl: meal.imageUrl || '',
  description: meal.description || '',
});

const numberOrNull = (value) => (value === '' ? null : Number(value));
const grams = (value) => (value === null || value === undefined ? '—' : `${value}g`);

const MealThumb = ({ meal }) => (
  <div className="w-11 h-11 rounded-xl bg-zinc-100 ring-1 ring-zinc-200 overflow-hidden shrink-0 flex items-center justify-center">
    {meal.imageUrl ? (
      <img src={meal.imageUrl} alt="" loading="lazy" className="w-full h-full object-cover" />
    ) : (
      <UtensilsCrossed className="w-5 h-5 text-zinc-400" />
    )}
  </div>
);

const StatusSelect = ({ meal, disabled, onChange }) => (
  <select
    aria-label={`Status of ${meal.name}`}
    value={meal.isActive ? 'ACTIVE' : 'INACTIVE'}
    disabled={disabled}
    onChange={(e) => onChange(meal, e.target.value === 'ACTIVE')}
    className={`rounded-full border px-2.5 py-1 text-xs font-semibold outline-none cursor-pointer disabled:opacity-50 ${
      meal.isActive ? 'bg-green-50 text-green-800 border-green-200' : 'bg-zinc-100 text-zinc-700 border-zinc-200'
    }`}
  >
    <option value="ACTIVE">Active</option>
    <option value="INACTIVE">Inactive</option>
  </select>
);

export const AdminMealsPage = () => {
  const { showToast } = useToast();
  const [meals, setMeals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState('name:asc');
  const [busyId, setBusyId] = useState(null);

  // editing: null = closed, {} = new meal, meal = edit
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(toForm());
  const [saving, setSaving] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      const [sortBy, sortDir] = sort.split(':');
      const params = { sortBy, sortDir };
      if (keyword.trim()) params.keyword = keyword.trim();
      if (category) params.category = category;
      if (status) params.isActive = status === 'ACTIVE';
      try {
        const data = await adminMealService.getMeals(params);
        if (active) setMeals(data);
      } catch (err) {
        if (active) showToast(getApiErrorMessage(err, 'Couldn’t load meals.'), 'error');
      } finally {
        if (active) setLoading(false);
      }
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [keyword, category, status, sort, reloadKey, showToast]);

  const openForm = (meal) => {
    setEditing(meal || {});
    setForm(toForm(meal || {}));
  };

  const setField = (name) => (e) => setForm((prev) => ({ ...prev, [name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const payload = {
      name: form.name.trim(),
      category: form.category,
      calories: Number(form.calories),
      proteinG: numberOrNull(form.proteinG),
      carbsG: numberOrNull(form.carbsG),
      fatG: numberOrNull(form.fatG),
      serving: form.serving.trim() || null,
      imageUrl: form.imageUrl.trim() || null,
      description: form.description.trim() || null,
    };
    setSaving(true);
    try {
      if (editing.id) await adminMealService.updateMeal(editing.id, payload);
      else await adminMealService.createMeal(payload);
      showToast(editing.id ? 'Meal updated.' : 'Meal added.', 'success');
      setEditing(null);
      reload();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t save the meal.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (meal, isActive) => {
    setBusyId(meal.id);
    try {
      await adminMealService.updateMealStatus(meal.id, isActive);
      showToast(`"${meal.name}" is now ${isActive ? 'active' : 'inactive'}.`, 'success');
      reload();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t change the meal’s status.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-900">
          Manage <span className="text-brand-700">Meal library</span>
        </h2>
        <Button icon={Plus} onClick={() => openForm(null)}>Add meal</Button>
      </div>

      <div className="p-4 rounded-2xl bg-white border border-zinc-200/80 flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
          <input
            type="text"
            aria-label="Search by meal name"
            placeholder="Search by meal name..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            className="w-full h-10 bg-zinc-50 text-xs pl-10 pr-4 rounded-xl border border-zinc-200 outline-none focus:border-brand-500"
          />
        </div>
        <select aria-label="Filter by category" value={category} onChange={(e) => setCategory(e.target.value)} className={selectCls}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)} className={selectCls}>
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
        </select>
        <select aria-label="Sort meals" value={sort} onChange={(e) => setSort(e.target.value)} className={selectCls}>
          {SORT_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
        <span className="text-xs text-zinc-500 font-semibold sm:ml-auto">Total: {meals.length}</span>
      </div>

      {loading ? (
        <Spinner size="lg" className="my-12" />
      ) : meals.length === 0 ? (
        <EmptyState icon={UtensilsCrossed} title="No meals found" description="Try another search or filter, or add a new meal." />
      ) : (
        <>
          {/* Mobile (< md) */}
          <div className="grid grid-cols-1 gap-3.5 md:hidden">
            {meals.map((meal) => (
              <Card key={meal.id} className="p-4 space-y-3">
                <div className="flex items-start gap-3">
                  <MealThumb meal={meal} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-zinc-900">{meal.name}</p>
                    <p className="text-xs text-zinc-500">
                      {meal.category} · {meal.calories} kcal{meal.serving ? ` · ${meal.serving}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <StatusSelect meal={meal} disabled={busyId === meal.id} onChange={handleStatusChange} />
                  <Button variant="secondary" size="sm" icon={Pencil} onClick={() => openForm(meal)}>Edit</Button>
                </div>
              </Card>
            ))}
          </div>

          {/* Desktop (>= md) */}
          <Card className="hidden md:block p-6">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-100 text-zinc-500 uppercase font-semibold">
                    <th className="pb-3 pr-4">Meal</th>
                    <th className="pb-3 pr-4">Category</th>
                    <th className="pb-3 pr-4">Calories</th>
                    <th className="pb-3 pr-4 whitespace-nowrap">Protein / Carbs / Fat</th>
                    <th className="pb-3 pr-4">Status</th>
                    <th className="pb-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-zinc-700 font-medium">
                  {meals.map((meal) => (
                    <tr key={meal.id} className="hover:bg-zinc-50/70">
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-3">
                          <MealThumb meal={meal} />
                          <div>
                            <span className="font-bold text-zinc-900 block">{meal.name}</span>
                            <span className="text-zinc-500">{meal.serving || '—'}</span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 pr-4"><Badge>{meal.category}</Badge></td>
                      <td className="py-3 pr-4 font-bold text-zinc-900 whitespace-nowrap">{meal.calories} kcal</td>
                      <td className="py-3 pr-4 whitespace-nowrap">
                        {grams(meal.proteinG)} / {grams(meal.carbsG)} / {grams(meal.fatG)}
                      </td>
                      <td className="py-3 pr-4">
                        <StatusSelect meal={meal} disabled={busyId === meal.id} onChange={handleStatusChange} />
                      </td>
                      <td className="py-3 text-right">
                        <Button variant="secondary" size="sm" icon={Pencil} onClick={() => openForm(meal)}>Edit</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      <Modal
        isOpen={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing?.id ? 'Edit meal' : 'Add meal'}
        maxWidth="max-w-2xl"
        footer={
          <>
            <Button variant="secondary" size="sm" disabled={saving} onClick={() => setEditing(null)}>Cancel</Button>
            <Button type="submit" form={FORM_ID} size="sm" icon={Save} isLoading={saving}>Save meal</Button>
          </>
        }
      >
        <form id={FORM_ID} onSubmit={handleSubmit} className="space-y-4">
          <Input label="Meal name *" value={form.name} onChange={setField('name')} maxLength={150} required />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="meal-category" className="block text-sm font-medium text-zinc-800 mb-1.5">Category *</label>
              <select
                id="meal-category"
                value={form.category}
                onChange={setField('category')}
                className="w-full h-11 px-3.5 text-sm rounded-[10px] bg-white border border-zinc-300 outline-none focus:border-brand-500"
              >
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <Input label="Serving" value={form.serving} onChange={setField('serving')} maxLength={60} placeholder="1 bowl (350ml)" />
            <Input label="Calories per serving *" type="number" min={0} max={10000} step={1} value={form.calories} onChange={setField('calories')} required />
            <Input label="Protein (g)" type="number" min={0} max={999.9} step={0.1} value={form.proteinG} onChange={setField('proteinG')} />
            <Input label="Carbs (g)" type="number" min={0} max={999.9} step={0.1} value={form.carbsG} onChange={setField('carbsG')} />
            <Input label="Fat (g)" type="number" min={0} max={999.9} step={0.1} value={form.fatG} onChange={setField('fatG')} />
          </div>
          <ImageUpload label="Meal image" value={form.imageUrl} onChange={(imageUrl) => setForm((prev) => ({ ...prev, imageUrl }))} />
          <div>
            <label htmlFor="meal-description" className="block text-sm font-medium text-zinc-800 mb-1.5">Description</label>
            <textarea
              id="meal-description"
              rows={3}
              maxLength={2000}
              value={form.description}
              onChange={setField('description')}
              className="w-full text-sm rounded-[10px] border border-zinc-300 p-3 outline-none focus:border-brand-500"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default AdminMealsPage;
