import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, Eye, EyeOff, Flame, Pencil, Plus, Salad, Save, Send, Trash2 } from 'lucide-react';
import { adminMealService } from '../../services/adminMealService';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';
import { NUTRITION_GOALS } from '../../utils/nutritionCalc';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import EmptyState from '../../components/common/EmptyState';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import Spinner from '../../components/common/Spinner';
import MealLibrary from '../../components/nutrition/MealLibrary';
import NutritionPlanView, { MEAL_SLOTS } from '../../components/nutrition/NutritionPlanView';

const FORM_ID = 'sample-menu-form';
const fieldCls =
  'h-10 px-3 text-sm rounded-[10px] bg-white border border-zinc-300 outline-none focus:border-brand-500';

const STATUS_FILTERS = [
  { id: '', label: 'All' },
  { id: 'PUBLISHED', label: 'Published' },
  { id: 'DRAFT', label: 'Draft' },
];

const goalLabel = (id) => NUTRITION_GOALS.find((g) => g.id === id)?.label;

let rowSeq = 0;
const toRow = (data) => ({ key: ++rowSeq, ...data });

const emptyForm = () => ({ title: '', description: '', goal: '', rows: [] });

const toForm = (menu) => ({
  title: menu.title,
  description: menu.description || '',
  goal: menu.goal || '',
  rows: menu.items.map((item) =>
    toRow({
      mealId: item.mealId,
      name: item.name,
      serving: item.serving,
      inactive: item.mealActive === false,
      mealSlot: item.mealSlot,
      servings: String(item.servings),
      unitCalories: null,
    })
  ),
});

const rowCalories = (row) => Math.round((row.unitCalories || 0) * (Number(row.servings) || 0));

// NutritionPlanView already draws a meal plan, so a menu only needs its labels adapted
const toPlanView = (menu) => ({
  ...menu,
  status: menu.status === 'PUBLISHED' ? 'Published' : 'Draft',
  items: menu.items.map((item) => ({
    ...item,
    serving: `${Number(item.servings)} × ${item.serving || 'serving'}`,
  })),
});

const StatusBadge = ({ status }) => (
  <Badge tone={status === 'PUBLISHED' ? 'success' : 'neutral'}>{status === 'PUBLISHED' ? 'Published' : 'Draft'}</Badge>
);

export const AdminSampleMenusPage = () => {
  const { showToast } = useToast();
  const confirm = useConfirm();

  const [menus, setMenus] = useState([]);
  const [caloriesByMeal, setCaloriesByMeal] = useState({});
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [viewing, setViewing] = useState(null);

  // editing: null = closed, {} = new menu, menu = edit
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [pickSlot, setPickSlot] = useState('Breakfast');
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadMenus = useCallback(async () => {
    try {
      const [menuList, meals] = await Promise.all([adminMealService.getMenus(), adminMealService.getMeals()]);
      setMenus(menuList);
      setCaloriesByMeal(Object.fromEntries(meals.map((m) => [m.id, m.calories])));
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t load sample menus.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadMenus();
  }, [loadMenus]);

  const visibleMenus = useMemo(
    () => menus.filter((m) => !statusFilter || m.status === statusFilter),
    [menus, statusFilter]
  );

  const openForm = (menu) => {
    const next = menu ? toForm(menu) : emptyForm();
    next.rows = next.rows.map((r) => ({ ...r, unitCalories: caloriesByMeal[r.mealId] ?? 0 }));
    setForm(next);
    setEditing(menu || {});
  };

  const updateRow = (key, patch) =>
    setForm((prev) => ({ ...prev, rows: prev.rows.map((r) => (r.key === key ? { ...r, ...patch } : r)) }));

  const handlePickMeal = (meal) => {
    const row = toRow({
      mealId: meal.id,
      name: meal.name,
      serving: meal.serving,
      inactive: false,
      mealSlot: pickSlot,
      servings: '1',
      unitCalories: meal.calories,
    });
    setForm((prev) => ({ ...prev, rows: [...prev.rows, row] }));
    showToast(`Added "${meal.name}" to ${pickSlot}.`, 'success');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.rows.length === 0) {
      showToast('Add at least 1 meal to the menu.', 'warning');
      return;
    }
    const payload = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      goal: form.goal || null,
      // Array.sort is stable, so meals keep their order inside each slot
      items: [...form.rows]
        .sort((a, b) => MEAL_SLOTS.indexOf(a.mealSlot) - MEAL_SLOTS.indexOf(b.mealSlot))
        .map((r) => ({ mealId: r.mealId, mealSlot: r.mealSlot, servings: Number(r.servings) })),
    };
    setSaving(true);
    try {
      if (editing.id) await adminMealService.updateMenu(editing.id, payload);
      else await adminMealService.createMenu(payload);
      showToast(editing.id ? 'Menu updated.' : 'Menu saved as a draft.', 'success');
      setEditing(null);
      await loadMenus();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t save the menu.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const runOnMenu = async (menu, action, successMessage) => {
    setBusyId(menu.id);
    try {
      await action();
      showToast(successMessage, 'success');
      await loadMenus();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t update the menu.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleTogglePublish = (menu) => {
    const next = menu.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
    return runOnMenu(
      menu,
      () => adminMealService.updateMenuStatus(menu.id, next),
      next === 'PUBLISHED' ? `Published "${menu.title}".` : `"${menu.title}" is a draft again.`
    );
  };

  const handleDelete = async (menu) => {
    const ok = await confirm({
      title: 'Delete sample menu',
      message: `Are you sure you want to permanently delete "${menu.title}"?`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (ok) await runOnMenu(menu, () => adminMealService.deleteMenu(menu.id), `Deleted "${menu.title}".`);
  };

  const formTotal = form.rows.reduce((sum, r) => sum + rowCalories(r), 0);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-900">
          Manage <span className="text-brand-700">Sample menus</span>
        </h2>
        <Button icon={Plus} onClick={() => openForm(null)}>Create menu</Button>
      </div>

      <div className="p-4 rounded-2xl bg-white border border-zinc-200/80 flex flex-wrap items-center gap-2">
        {STATUS_FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setStatusFilter(f.id)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-xl cursor-pointer ${
              statusFilter === f.id ? 'bg-zinc-900 text-white' : 'bg-white text-zinc-600 border border-zinc-200 hover:bg-zinc-50'
            }`}
          >
            {f.label}
          </button>
        ))}
        <span className="text-xs text-zinc-500 font-semibold ml-auto">Total: {visibleMenus.length}</span>
      </div>

      {loading ? (
        <Spinner size="lg" className="my-12" />
      ) : visibleMenus.length === 0 ? (
        <EmptyState icon={Salad} title="No sample menus" description="Create a menu from the meal library, then publish it." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {visibleMenus.map((menu) => (
            <Card key={menu.id} className="p-5 flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={menu.status} />
                {menu.goal && <Badge tone="brand">{goalLabel(menu.goal) || menu.goal}</Badge>}
              </div>
              <div className="flex-1">
                <h3 className="text-base font-bold text-zinc-900">{menu.title}</h3>
                {menu.description && <p className="text-xs text-zinc-600 mt-1 line-clamp-2">{menu.description}</p>}
              </div>
              <p className="text-xs text-zinc-600 flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-amber-500" />
                <strong className="text-zinc-900">{menu.totalCalories} kcal</strong> · {menu.items.length}{' '}
                {menu.items.length === 1 ? 'meal' : 'meals'}
              </p>
              <div className="flex flex-wrap gap-2 pt-3 border-t border-zinc-100">
                <Button variant="secondary" size="sm" icon={Eye} onClick={() => setViewing(menu)}>View</Button>
                <Button variant="secondary" size="sm" icon={Pencil} onClick={() => openForm(menu)}>Edit</Button>
                <Button
                  variant={menu.status === 'PUBLISHED' ? 'secondary' : 'primary'}
                  size="sm"
                  icon={menu.status === 'PUBLISHED' ? EyeOff : Send}
                  disabled={busyId === menu.id}
                  onClick={() => handleTogglePublish(menu)}
                >
                  {menu.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={Trash2}
                  aria-label={`Delete ${menu.title}`}
                  disabled={busyId === menu.id}
                  onClick={() => handleDelete(menu)}
                />
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal isOpen={Boolean(viewing)} onClose={() => setViewing(null)} title="Sample menu" maxWidth="max-w-3xl">
        {viewing && (
          <div className="space-y-4">
            {viewing.description && <p className="text-sm text-zinc-700">{viewing.description}</p>}
            <NutritionPlanView plan={toPlanView(viewing)} />
          </div>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(editing) && !libraryOpen}
        onClose={() => setEditing(null)}
        title={editing?.id ? 'Edit sample menu' : 'Create sample menu'}
        maxWidth="max-w-3xl"
        footer={
          <>
            <span className="mr-auto text-sm font-bold text-zinc-900">Total: {formTotal} kcal</span>
            <Button variant="secondary" size="sm" disabled={saving} onClick={() => setEditing(null)}>Cancel</Button>
            <Button type="submit" form={FORM_ID} size="sm" icon={Save} isLoading={saving}>
              {editing?.id ? 'Save menu' : 'Save draft'}
            </Button>
          </>
        }
      >
        <form id={FORM_ID} onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Menu name *"
              containerClassName="sm:col-span-2"
              value={form.title}
              onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
              maxLength={150}
              placeholder="e.g. Fat-loss menu 1500 kcal"
              required
            />
            <div>
              <label htmlFor="menu-goal" className="block text-sm font-medium text-zinc-800 mb-1.5">Goal</label>
              <select
                id="menu-goal"
                value={form.goal}
                onChange={(e) => setForm((prev) => ({ ...prev, goal: e.target.value }))}
                className={`${fieldCls} w-full !h-11`}
              >
                <option value="">None</option>
                {NUTRITION_GOALS.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="menu-description" className="block text-sm font-medium text-zinc-800 mb-1.5">Description</label>
            <textarea
              id="menu-description"
              rows={2}
              maxLength={2000}
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              className="w-full text-sm rounded-[10px] border border-zinc-300 p-3 outline-none focus:border-brand-500"
            />
          </div>

          <div className="space-y-2">
            {form.rows.length === 0 && (
              <p className="p-6 text-center text-sm text-zinc-500 rounded-xl border border-dashed border-zinc-300">
                No meals yet. Choose a meal slot below, then pick from the library.
              </p>
            )}
            {form.rows.map((row) => (
              <div key={row.key} className="flex flex-wrap sm:flex-nowrap items-center gap-2 p-2.5 rounded-xl border border-zinc-200">
                <div className="w-full sm:flex-1 min-w-0">
                  <p className="text-sm font-semibold text-zinc-900 truncate" title={row.name}>{row.name}</p>
                  <p className="text-xs text-zinc-500">
                    {row.serving || '1 serving'} · {row.unitCalories} kcal
                    {row.inactive && <span className="text-amber-700 font-semibold"> · Inactive meal</span>}
                  </p>
                </div>
                <select
                  aria-label={`Meal slot of ${row.name}`}
                  value={row.mealSlot}
                  onChange={(e) => updateRow(row.key, { mealSlot: e.target.value })}
                  className={`${fieldCls} w-40`}
                >
                  {MEAL_SLOTS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <label className="flex items-center gap-1.5 text-xs text-zinc-500">
                  <input
                    type="number"
                    aria-label={`Servings of ${row.name}`}
                    min={0.01}
                    max={99}
                    step={0.01}
                    required
                    value={row.servings}
                    onChange={(e) => updateRow(row.key, { servings: e.target.value })}
                    className={`${fieldCls} w-20`}
                  />
                  servings
                </label>
                <span className="w-20 text-right text-sm font-bold text-zinc-900 whitespace-nowrap">{rowCalories(row)} kcal</span>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={Trash2}
                  aria-label={`Remove ${row.name}`}
                  onClick={() => setForm((prev) => ({ ...prev, rows: prev.rows.filter((r) => r.key !== row.key) }))}
                />
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select aria-label="Add to meal slot" value={pickSlot} onChange={(e) => setPickSlot(e.target.value)} className={`${fieldCls} w-44`}>
              {MEAL_SLOTS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <Button variant="secondary" icon={BookOpen} onClick={() => setLibraryOpen(true)}>Pick from library</Button>
          </div>
        </form>
      </Modal>

      {/* The form above is hidden while picking, so Escape only closes the library */}
      <Modal
        isOpen={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        title={`Meal library — add to ${pickSlot}`}
        maxWidth="max-w-6xl"
        footer={
          <>
            <span className="mr-auto text-sm text-zinc-600">{form.rows.length} in this menu · {formTotal} kcal</span>
            <Button size="sm" onClick={() => setLibraryOpen(false)}>Done</Button>
          </>
        }
      >
        <MealLibrary onPick={handlePickMeal} pickLabel={`Add to ${pickSlot}`} />
      </Modal>
    </div>
  );
};

export default AdminSampleMenusPage;
