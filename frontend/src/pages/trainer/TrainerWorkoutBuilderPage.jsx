import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Trash2, Sparkles, Copy, Save, FilePlus2, CalendarDays } from 'lucide-react';
import { trainerService } from '../../services/trainerService';
import { equipmentService } from '../../services/equipmentService';
import { workoutPlanService, WEEK_DAYS, dayName } from '../../services/workoutPlanService';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import Card from '../../components/common/Card';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
import Spinner from '../../components/common/Spinner';

const newExercise = () => ({ exerciseName: '', equipmentId: '', sets: '3', reps: '10-12', restSeconds: '60', note: '' });

// Trạng thái soạn thảo: 7 ngày, ngày nào bật "có buổi tập" mới được gửi lên server
const emptyDays = () =>
  WEEK_DAYS.map((d) => ({ dayIndex: d.index, enabled: false, title: '', focus: '', exercises: [] }));

const emptyForm = () => ({
  id: null,
  title: '',
  goal: '',
  status: 'ACTIVE',
  startDate: '',
  endDate: '',
  days: emptyDays(),
});

// WorkoutPlanResponse -> state form
const planToForm = (plan) => {
  const days = emptyDays().map((d) => {
    const found = (plan.days || []).find((x) => x.dayIndex === d.dayIndex);
    if (!found) return d;
    return {
      dayIndex: d.dayIndex,
      enabled: true,
      title: found.title || '',
      focus: found.focus || '',
      exercises: (found.exercises || []).map((ex) => ({
        exerciseName: ex.exerciseName || '',
        equipmentId: ex.equipmentId ? String(ex.equipmentId) : '',
        sets: ex.sets != null ? String(ex.sets) : '',
        reps: ex.reps || '',
        restSeconds: ex.restSeconds != null ? String(ex.restSeconds) : '',
        note: ex.note || '',
      })),
    };
  });
  return {
    id: plan.id,
    title: plan.title || '',
    goal: plan.goal || '',
    status: plan.status === 'DRAFT' ? 'DRAFT' : 'ACTIVE',
    startDate: plan.startDate || '',
    endDate: plan.endDate || '',
    days,
  };
};

const STATUS_LABEL = { ACTIVE: 'Active', DRAFT: 'Draft', ARCHIVED: 'Archived' };
const fieldCls =
  'w-full bg-white text-zinc-800 text-sm rounded-xl border border-zinc-200 px-3 py-2.5 outline-none focus:border-brand-500';

export const TrainerWorkoutBuilderPage = () => {
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();
  const requestedClientId = searchParams.get('client');
  const [clients, setClients] = useState([]);
  const [loadingClients, setLoadingClients] = useState(true);
  const [selectedClient, setSelectedClient] = useState('');
  const [equipments, setEquipments] = useState([]);

  const [plans, setPlans] = useState([]);
  const [loadingPlans, setLoadingPlans] = useState(false);
  const [form, setForm] = useState(emptyForm());
  const [activeDay, setActiveDay] = useState(1);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    setLoadingClients(true);
    Promise.allSettled([trainerService.getMyClients(), equipmentService.getAllEquipments()])
      .then(([clientRes, eqRes]) => {
        if (!active) return;
        if (clientRes.status === 'fulfilled') {
          const list = clientRes.value;
          setClients(list);
          if (list.length > 0) {
            const matched = requestedClientId
              ? list.find((c) => String(c.userId) === String(requestedClientId))
              : null;
            setSelectedClient(String((matched || list[0]).userId));
          }
        } else {
          showToast(getApiErrorMessage(clientRes.reason, 'Couldn’t load PT clients.'), 'error');
        }
        if (eqRes.status === 'fulfilled' && Array.isArray(eqRes.value)) setEquipments(eqRes.value);
      })
      .finally(() => active && setLoadingClients(false));
    return () => {
      active = false;
    };
  }, [showToast]);

  // Tải giáo án đã soạn cho học viên; mở sẵn giáo án đang áp dụng (nếu có) để sửa
  const loadPlans = useCallback(
    async (clientId, preferPlanId) => {
      if (!clientId) return;
      setLoadingPlans(true);
      try {
        const list = await workoutPlanService.getPlansForClient(clientId);
        setPlans(list);
        const pick =
          list.find((p) => p.id === preferPlanId) ||
          list.find((p) => p.status === 'ACTIVE') ||
          list.find((p) => p.status === 'DRAFT') ||
          null;
        setForm(pick ? planToForm(pick) : emptyForm());
        const firstDay = pick?.days?.[0]?.dayIndex;
        setActiveDay(firstDay || 1);
      } catch (err) {
        showToast(getApiErrorMessage(err, 'Couldn’t load the client’s workout plans.'), 'error');
        setPlans([]);
        setForm(emptyForm());
      } finally {
        setLoadingPlans(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    loadPlans(selectedClient);
  }, [selectedClient, loadPlans]);

  // ---- cập nhật form ----
  const setField = (field, value) => setForm((f) => ({ ...f, [field]: value }));
  const updateDay = (dayIndex, patch) =>
    setForm((f) => ({ ...f, days: f.days.map((d) => (d.dayIndex === dayIndex ? { ...d, ...patch } : d)) }));
  const updateExercise = (dayIndex, exIdx, patch) =>
    setForm((f) => ({
      ...f,
      days: f.days.map((d) =>
        d.dayIndex === dayIndex
          ? { ...d, exercises: d.exercises.map((ex, i) => (i === exIdx ? { ...ex, ...patch } : ex)) }
          : d
      ),
    }));

  const toggleDay = (dayIndex, enabled) =>
    updateDay(dayIndex, {
      enabled,
      exercises: enabled && form.days.find((d) => d.dayIndex === dayIndex)?.exercises.length === 0
        ? [newExercise()]
        : form.days.find((d) => d.dayIndex === dayIndex)?.exercises || [],
    });

  const addExercise = (dayIndex) => {
    const day = form.days.find((d) => d.dayIndex === dayIndex);
    updateDay(dayIndex, { exercises: [...day.exercises, newExercise()] });
  };
  const removeExercise = (dayIndex, exIdx) => {
    const day = form.days.find((d) => d.dayIndex === dayIndex);
    updateDay(dayIndex, { exercises: day.exercises.filter((_, i) => i !== exIdx) });
  };

  const pickEquipment = (dayIndex, exIdx, equipmentId) => {
    const ex = form.days.find((d) => d.dayIndex === dayIndex).exercises[exIdx];
    const eq = equipments.find((e) => String(e.id) === String(equipmentId));
    updateExercise(dayIndex, exIdx, {
      equipmentId,
      exerciseName: ex.exerciseName.trim() ? ex.exerciseName : eq?.name || '',
    });
  };

  const startNewPlan = () => {
    setForm(emptyForm());
    setActiveDay(1);
  };

  // ---- kiểm tra & gửi ----
  const buildPayload = () => {
    const enabledDays = form.days.filter((d) => d.enabled);
    if (!form.title.trim()) return { error: 'Enter a plan name.' };
    if (form.startDate && form.endDate && form.endDate < form.startDate) {
      return { error: 'End date can’t be before the start date.' };
    }
    if (enabledDays.length === 0) return { error: 'A plan needs at least 1 training day.' };
    for (const d of enabledDays) {
      if (d.exercises.length === 0) return { error: `${dayName(d.dayIndex)}: needs at least 1 exercise.`, day: d.dayIndex };
      for (let i = 0; i < d.exercises.length; i += 1) {
        const ex = d.exercises[i];
        const sets = Number(ex.sets);
        if (!ex.exerciseName.trim()) return { error: `${dayName(d.dayIndex)}, exercise #${i + 1}: enter an exercise name.`, day: d.dayIndex };
        if (!Number.isInteger(sets) || sets < 1) return { error: `${dayName(d.dayIndex)}, exercise #${i + 1}: sets must be ≥ 1.`, day: d.dayIndex };
        if (!ex.reps.trim()) return { error: `${dayName(d.dayIndex)}, exercise #${i + 1}: enter the reps.`, day: d.dayIndex };
      }
    }
    return {
      payload: {
        clientId: Number(selectedClient),
        title: form.title.trim(),
        goal: form.goal.trim() || null,
        status: form.status,
        startDate: form.startDate || null,
        endDate: form.endDate || null,
        days: enabledDays.map((d) => ({
          dayIndex: d.dayIndex,
          title: d.title.trim() || null,
          focus: d.focus.trim() || null,
          exercises: d.exercises.map((ex, i) => ({
            exerciseName: ex.exerciseName.trim(),
            equipmentId: ex.equipmentId ? Number(ex.equipmentId) : null,
            sets: Number(ex.sets),
            reps: ex.reps.trim(),
            restSeconds: ex.restSeconds === '' ? null : Math.max(0, Math.round(Number(ex.restSeconds))),
            note: ex.note.trim() || null,
            sortOrder: i,
          })),
        })),
      },
    };
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const { payload, error, day } = buildPayload();
    if (error) {
      if (day) setActiveDay(day);
      showToast(error, 'warning');
      return;
    }
    setSaving(true);
    try {
      const saved = form.id
        ? await workoutPlanService.updatePlan(form.id, payload)
        : await workoutPlanService.createPlan(payload);
      showToast(
        form.status === 'DRAFT'
          ? 'Draft plan saved.'
          : form.id
          ? 'Plan updated; your client has been notified.'
          : 'Plan assigned to the client. The previous plan (if any) was archived.',
        'success'
      );
      await loadPlans(selectedClient, saved?.id);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t save the plan.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyWorkout = async () => {
    const picked = clients.find((c) => String(c.userId) === String(selectedClient));
    const lines = [`WORKOUT PLAN: ${form.title || '(untitled)'}`, picked ? `Client: ${picked.fullName}` : ''];
    form.days
      .filter((d) => d.enabled)
      .forEach((d) => {
        lines.push('', `--- ${dayName(d.dayIndex)}${d.title ? ` · ${d.title}` : ''}${d.focus ? ` (${d.focus})` : ''} ---`);
        d.exercises.forEach((ex, i) =>
          lines.push(
            `${i + 1}. ${ex.exerciseName || 'Exercises'} — ${ex.sets} sets x ${ex.reps} reps${
              ex.restSeconds ? `, rest ${ex.restSeconds}s` : ''
            }${ex.note ? ` (${ex.note})` : ''}`
          )
        );
      });
    try {
      await navigator.clipboard.writeText(lines.filter((l) => l !== null).join('\n'));
      showToast('Workout plan copied to the clipboard.', 'success');
    } catch {
      showToast('Couldn’t copy the plan from the browser.', 'warning');
    }
  };

  const currentDay = form.days.find((d) => d.dayIndex === activeDay);

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      {/* Hero Banner Block: Theme Đỏ Cam / Crimson & Coral */}
      <div className="mb-1">

        <div className="relative z-10 space-y-3.5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-rose-700" />
            <span>Professional workout design tool</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight leading-tight text-zinc-900">
            Workout{' '}
            <span className="text-brand-700">
              builder
            </span>
          </h2>
          <p className="text-zinc-600 text-xs sm:text-sm max-w-xl leading-relaxed">
            Build a day-by-day plan (sets, reps, rest, machines) and assign it straight to your private
            client. They get a notification and see it right away under Workout plan.
          </p>
        </div>
      </div>

      {loadingClients ? (
        <Spinner size="lg" className="my-12" />
      ) : clients.length === 0 ? (
        <Card className="p-10 text-center text-sm text-zinc-500 border-zinc-200/80">
          You don’t have any private clients to build plans for.
        </Card>
      ) : (
        <Card className="p-6 sm:p-8 space-y-6 border-zinc-200/80">
          {/* Học viên + giáo án đã có */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5">
                Client
              </label>
              <select value={selectedClient} onChange={(e) => setSelectedClient(e.target.value)} className={fieldCls}>
                {clients.map((c) => (
                  <option key={c.userId} value={c.userId}>
                    {c.fullName} — {c.packageName || 'PT package'}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5">
                This client’s plans
              </label>
              <div className="flex gap-2">
                <select
                  value={form.id ?? ''}
                  onChange={(e) => {
                    const p = plans.find((x) => String(x.id) === e.target.value);
                    if (p) {
                      setForm(planToForm(p));
                      setActiveDay(p.days?.[0]?.dayIndex || 1);
                    } else startNewPlan();
                  }}
                  className={fieldCls}
                  disabled={loadingPlans}
                >
                  <option value="">+ New plan</option>
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({STATUS_LABEL[p.status] || p.status})
                    </option>
                  ))}
                </select>
                <Button type="button" variant="secondary" onClick={startNewPlan} title="Create a new plan">
                  <FilePlus2 className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </div>

          {loadingPlans ? (
            <Spinner />
          ) : (
            <form onSubmit={handleSave} className="space-y-6">
              <div className="flex items-center gap-2 text-xs font-semibold">
                <span
                  className={`px-2.5 py-1 rounded-full border ${
                    form.id ? 'bg-sky-50 text-sky-800 border-sky-200' : 'bg-green-50 text-green-800 border-green-200'
                  }`}
                >
                  {form.id ? `Editing plan #${form.id}` : 'Creating a new plan'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Plan name *"
                  placeholder="e.g. 4-day muscle gain plan"
                  value={form.title}
                  maxLength={150}
                  onChange={(e) => setField('title', e.target.value)}
                  required
                />
                <Input
                  label="Goal"
                  placeholder="e.g. Muscle gain, fat loss..."
                  value={form.goal}
                  maxLength={50}
                  onChange={(e) => setField('goal', e.target.value)}
                />
                <Input
                  label="Start date"
                  type="date"
                  value={form.startDate}
                  onChange={(e) => setField('startDate', e.target.value)}
                />
                <Input
                  label="End date"
                  type="date"
                  value={form.endDate}
                  min={form.startDate || undefined}
                  onChange={(e) => setField('endDate', e.target.value)}
                />
              </div>

              {/* Chọn ngày trong tuần */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-zinc-800 uppercase tracking-wider flex items-center gap-1.5">
                  <CalendarDays className="w-4 h-4 text-rose-600" /> Weekly schedule
                </h3>
                <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                  {form.days.map((d) => (
                    <button
                      key={d.dayIndex}
                      type="button"
                      onClick={() => setActiveDay(d.dayIndex)}
                      className={`p-2 rounded-xl border text-center cursor-pointer transition-all ${
                        activeDay === d.dayIndex
                          ? 'bg-zinc-900 text-white border-zinc-900'
                          : d.enabled
                          ? 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'
                          : 'bg-white text-zinc-500 border-zinc-200 hover:bg-zinc-50'
                      }`}
                    >
                      <span className="block text-xs font-bold">{dayName(d.dayIndex)}</span>
                      <span className="block text-xs mt-0.5">
                        {d.enabled ? `${d.exercises.length} exercises` : 'Rest'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Soạn ngày đang chọn */}
              {currentDay && (
                <div className="p-4 sm:p-5 rounded-2xl bg-zinc-50 border border-zinc-200/80 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h4 className="text-sm font-extrabold text-zinc-900">{dayName(currentDay.dayIndex)}</h4>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={currentDay.enabled}
                        onChange={(e) => toggleDay(currentDay.dayIndex, e.target.checked)}
                        className="w-4 h-4 accent-rose-600"
                      />
                      Training on this day
                    </label>
                  </div>

                  {!currentDay.enabled ? (
                    <p className="text-xs text-zinc-500">Rest day. Tick "Training on this day" to add exercises.</p>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <Input
                          label="Session name"
                          placeholder="e.g. Chest & triceps (Push)"
                          value={currentDay.title}
                          maxLength={100}
                          onChange={(e) => updateDay(currentDay.dayIndex, { title: e.target.value })}
                        />
                        <Input
                          label="Focus muscles"
                          placeholder="e.g. Chest, triceps"
                          value={currentDay.focus}
                          maxLength={100}
                          onChange={(e) => updateDay(currentDay.dayIndex, { focus: e.target.value })}
                        />
                      </div>

                      <div className="space-y-3">
                        {currentDay.exercises.map((ex, idx) => (
                          <div key={idx} className="p-4 rounded-2xl bg-white border border-zinc-200/80 space-y-3">
                            <div className="flex items-center justify-between gap-3">
                              <span className="text-xs font-extrabold text-green-700 bg-green-100/60 px-2.5 py-0.5 rounded-md">
                                Exercise #{idx + 1}
                              </span>
                              <button
                                type="button"
                                onClick={() => removeExercise(currentDay.dayIndex, idx)}
                                className="text-zinc-500 hover:text-rose-600 transition-colors cursor-pointer"
                                title="Remove exercise"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <Input
                                label="Exercise name *"
                                placeholder="e.g. Barbell Bench Press"
                                value={ex.exerciseName}
                                onChange={(e) => updateExercise(currentDay.dayIndex, idx, { exerciseName: e.target.value })}
                              />
                              <div>
                                <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5">
                                  Machine (library)
                                </label>
                                <select
                                  value={ex.equipmentId}
                                  onChange={(e) => pickEquipment(currentDay.dayIndex, idx, e.target.value)}
                                  className={fieldCls}
                                >
                                  <option value="">— No machine / free weights —</option>
                                  {equipments.map((eq) => (
                                    <option key={eq.id} value={eq.id}>
                                      {eq.name}
                                      {eq.targetMuscle ? ` (${eq.targetMuscle})` : ''}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>

                            <div className="grid grid-cols-3 gap-3">
                              <Input
                                label="Sets *"
                                type="number"
                                min="1"
                                value={ex.sets}
                                onChange={(e) => updateExercise(currentDay.dayIndex, idx, { sets: e.target.value })}
                              />
                              <Input
                                label="Reps *"
                                placeholder="10-12"
                                value={ex.reps}
                                onChange={(e) => updateExercise(currentDay.dayIndex, idx, { reps: e.target.value })}
                              />
                              <Input
                                label="Rest (sec)"
                                type="number"
                                min="0"
                                value={ex.restSeconds}
                                onChange={(e) => updateExercise(currentDay.dayIndex, idx, { restSeconds: e.target.value })}
                              />
                            </div>

                            <Input
                              label="Technique note"
                              placeholder="e.g. Squeeze at the top, don’t lock the elbows..."
                              value={ex.note}
                              onChange={(e) => updateExercise(currentDay.dayIndex, idx, { note: e.target.value })}
                            />
                          </div>
                        ))}
                      </div>

                      <Button type="button" variant="secondary" size="sm" onClick={() => addExercise(currentDay.dayIndex)}>
                        <Plus className="w-3.5 h-3.5" /> Add exercise to {dayName(currentDay.dayIndex)}
                      </Button>
                    </>
                  )}
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.status === 'DRAFT'}
                    onChange={(e) => setField('status', e.target.checked ? 'DRAFT' : 'ACTIVE')}
                    className="w-4 h-4 accent-zinc-700"
                  />
                  Save as draft (client can’t see it)
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Button type="submit" variant="primary" size="lg" className="sm:col-span-2 shadow-lg" disabled={saving}>
                  <Save className="w-4 h-4" />{' '}
                  {saving
                    ? 'Saving...'
                    : form.status === 'DRAFT'
                    ? 'Save draft'
                    : form.id
                    ? 'Update plan'
                    : 'Assign plan to client'}
                </Button>
                <Button type="button" variant="secondary" size="lg" onClick={handleCopyWorkout}>
                  <Copy className="w-4 h-4" /> Copy
                </Button>
              </div>
            </form>
          )}
        </Card>
      )}
    </div>
  );
};

export default TrainerWorkoutBuilderPage;
