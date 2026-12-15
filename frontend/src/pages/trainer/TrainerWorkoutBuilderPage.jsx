import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Trash2, Copy, Save, FilePlus2 } from 'lucide-react';
import { trainerService } from '../../services/trainerService';
import { equipmentService } from '../../services/equipmentService';
import { workoutPlanService, WEEK_DAYS, dayName } from '../../services/workoutPlanService';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Spinner from '../../components/common/Spinner';

const newExercise = () => ({
  exerciseName: '',
  equipmentId: '',
  sets: '3',
  reps: '10-12',
  restSeconds: '60',
  note: '',
});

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
const compactField =
    'h-9 bg-white text-zinc-800 text-xs rounded-lg border border-zinc-200 px-2.5 outline-none focus:border-rose-500';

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
  }, [requestedClientId, showToast]);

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
          setActiveDay(pick?.days?.[0]?.dayIndex || 1);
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

  const toggleDay = (dayIndex, enabled) => {
    const day = form.days.find((d) => d.dayIndex === dayIndex);
    updateDay(dayIndex, {
      enabled,
      exercises: enabled && (!day?.exercises || day.exercises.length === 0) ? [newExercise()] : day?.exercises || [],
    });
  };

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
        if (!ex.exerciseName.trim()) {
          return { error: `${dayName(d.dayIndex)}, exercise #${i + 1}: enter an exercise name.`, day: d.dayIndex };
        }
        if (!Number.isInteger(sets) || sets < 1) {
          return { error: `${dayName(d.dayIndex)}, exercise #${i + 1}: sets must be ≥ 1.`, day: d.dayIndex };
        }
        if (!ex.reps.trim()) {
          return { error: `${dayName(d.dayIndex)}, exercise #${i + 1}: enter the reps.`, day: d.dayIndex };
        }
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
      <div className="max-w-6xl mx-auto space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-zinc-900">
            Workout <span className="text-brand-700">builder</span>
          </h2>
          <span className="text-xs text-zinc-500">
          {form.id ? `Editing plan #${form.id}` : 'New plan'}
        </span>
        </div>

        {loadingClients ? (
            <Spinner size="lg" className="my-10" />
        ) : clients.length === 0 ? (
            <Card className="p-8 text-center text-sm text-zinc-500 border-zinc-200/80">
              You don’t have any private clients to build plans for.
            </Card>
        ) : (
            <Card className="p-4 space-y-4 border-zinc-200/80">
              {/* Single row combining Client + Plan + Plan name + Goal + Start/End date */}
              <div className="overflow-x-auto pb-1">
                <div className="min-w-[920px] flex items-center gap-2">
                  <select
                      value={selectedClient}
                      onChange={(e) => setSelectedClient(e.target.value)}
                      className={`${compactField} w-52 shrink-0`}
                      title="Client"
                  >
                    {clients.map((c) => (
                        <option key={c.userId} value={c.userId}>
                          {c.fullName} ({c.packageName || 'PT'})
                        </option>
                    ))}
                  </select>

                  <select
                      value={form.id ?? ''}
                      onChange={(e) => {
                        const p = plans.find((x) => String(x.id) === e.target.value);
                        if (p) {
                          setForm(planToForm(p));
                          setActiveDay(p.days?.[0]?.dayIndex || 1);
                        } else startNewPlan();
                      }}
                      className={`${compactField} w-44 shrink-0`}
                      disabled={loadingPlans}
                      title="Client's plans"
                  >
                    <option value="">+ New plan</option>
                    {plans.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title} ({STATUS_LABEL[p.status] || p.status})
                        </option>
                    ))}
                  </select>

                  <button
                      type="button"
                      onClick={startNewPlan}
                      className="h-9 px-2.5 rounded-lg border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-zinc-700 shrink-0 cursor-pointer inline-flex items-center justify-center"
                      title="Create new plan"
                  >
                    <FilePlus2 className="w-4 h-4" />
                  </button>

                  <input
                      type="text"
                      placeholder="Plan name *"
                      value={form.title}
                      maxLength={150}
                      onChange={(e) => setField('title', e.target.value)}
                      className={`${compactField} flex-1 min-w-[150px]`}
                  />

                  <input
                      type="text"
                      placeholder="Goal"
                      value={form.goal}
                      maxLength={50}
                      onChange={(e) => setField('goal', e.target.value)}
                      className={`${compactField} w-36 shrink-0`}
                  />

                  <input
                      type="date"
                      value={form.startDate}
                      onChange={(e) => setField('startDate', e.target.value)}
                      className={`${compactField} w-32 shrink-0`}
                      title="Start date"
                  />

                  <input
                      type="date"
                      value={form.endDate}
                      min={form.startDate || undefined}
                      onChange={(e) => setField('endDate', e.target.value)}
                      className={`${compactField} w-32 shrink-0`}
                      title="End date"
                  />
                </div>
              </div>

              {loadingPlans ? (
                  <Spinner />
              ) : (
                  <form onSubmit={handleSave} className="space-y-4">
                    {/* Compact one-row 7-day bar */}
                    <div className="grid grid-cols-7 gap-1.5">
                      {form.days.map((d) => {
                        const isSelected = activeDay === d.dayIndex;
                        return (
                            <button
                                key={d.dayIndex}
                                type="button"
                                onClick={() => setActiveDay(d.dayIndex)}
                                className={`py-2 px-1.5 rounded-lg border text-center cursor-pointer transition-colors ${
                                    isSelected
                                        ? 'border-rose-500 bg-rose-50/80 text-rose-900 ring-1 ring-rose-500'
                                        : d.enabled
                                            ? 'border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50'
                                            : 'border-zinc-200/70 bg-zinc-50/70 text-zinc-400 hover:bg-zinc-50'
                                }`}
                            >
                              <span className="block text-xs font-semibold truncate">{dayName(d.dayIndex)}</span>
                              <span className="block text-[10px]">{d.enabled ? `${d.exercises.length} ex` : 'Rest'}</span>
                            </button>
                        );
                      })}
                    </div>

                    {/* Edit exercises for the selected day */}
                    {currentDay && (
                        <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/80 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-3">
                              <span className="text-sm font-bold text-zinc-900">{dayName(currentDay.dayIndex)}</span>
                              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-700 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={currentDay.enabled}
                                    onChange={(e) => toggleDay(currentDay.dayIndex, e.target.checked)}
                                    className="w-4 h-4 accent-rose-600"
                                />
                                Training day
                              </label>
                            </div>

                            {currentDay.enabled && (
                                <div className="flex flex-wrap items-center gap-2">
                                  <input
                                      type="text"
                                      placeholder="Session (e.g. Push)"
                                      value={currentDay.title}
                                      maxLength={100}
                                      onChange={(e) => updateDay(currentDay.dayIndex, { title: e.target.value })}
                                      className={`${compactField} w-40`}
                                  />
                                  <input
                                      type="text"
                                      placeholder="Focus (e.g. Chest)"
                                      value={currentDay.focus}
                                      maxLength={100}
                                      onChange={(e) => updateDay(currentDay.dayIndex, { focus: e.target.value })}
                                      className={`${compactField} w-40`}
                                  />
                                </div>
                            )}
                          </div>

                          {!currentDay.enabled ? (
                              <p className="text-xs text-zinc-500">Rest day. Tick "Training day" to add exercises.</p>
                          ) : (
                              <>
                                <div className="space-y-2.5">
                                  {currentDay.exercises.map((ex, idx) => (
                                      <div key={idx} className="p-3 rounded-xl bg-white border border-zinc-200/80 space-y-2.5">
                                        <div className="flex items-center justify-between gap-2">
                                          <span className="text-xs font-semibold text-zinc-700">#{idx + 1}</span>
                                          <button
                                              type="button"
                                              onClick={() => removeExercise(currentDay.dayIndex, idx)}
                                              className="text-zinc-400 hover:text-rose-600 transition-colors cursor-pointer"
                                              title="Remove exercise"
                                          >
                                            <Trash2 className="w-4 h-4" />
                                          </button>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2">
                                          <input
                                              type="text"
                                              placeholder="Exercise name *"
                                              value={ex.exerciseName}
                                              onChange={(e) =>
                                                  updateExercise(currentDay.dayIndex, idx, { exerciseName: e.target.value })
                                              }
                                              className={`${compactField} lg:col-span-4`}
                                          />
                                          <select
                                              value={ex.equipmentId}
                                              onChange={(e) => pickEquipment(currentDay.dayIndex, idx, e.target.value)}
                                              className={`${compactField} lg:col-span-3`}
                                          >
                                            <option value="">— No machine —</option>
                                            {equipments.map((eq) => (
                                                <option key={eq.id} value={eq.id}>
                                                  {eq.name}
                                                </option>
                                            ))}
                                          </select>
                                          <input
                                              type="number"
                                              min="1"
                                              placeholder="Sets"
                                              value={ex.sets}
                                              onChange={(e) => updateExercise(currentDay.dayIndex, idx, { sets: e.target.value })}
                                              className={`${compactField} lg:col-span-1`}
                                              title="Sets"
                                          />
                                          <input
                                              type="text"
                                              placeholder="Reps"
                                              value={ex.reps}
                                              onChange={(e) => updateExercise(currentDay.dayIndex, idx, { reps: e.target.value })}
                                              className={`${compactField} lg:col-span-2`}
                                              title="Reps"
                                          />
                                          <input
                                              type="number"
                                              min="0"
                                              placeholder="Rest (s)"
                                              value={ex.restSeconds}
                                              onChange={(e) =>
                                                  updateExercise(currentDay.dayIndex, idx, { restSeconds: e.target.value })
                                              }
                                              className={`${compactField} lg:col-span-2`}
                                              title="Rest (sec)"
                                          />
                                        </div>

                                        <input
                                            type="text"
                                            placeholder="Technique note..."
                                            value={ex.note}
                                            onChange={(e) => updateExercise(currentDay.dayIndex, idx, { note: e.target.value })}
                                            className={compactField}
                                        />
                                      </div>
                                  ))}
                                </div>

                                <Button type="button" variant="secondary" size="sm" onClick={() => addExercise(currentDay.dayIndex)}>
                                  <Plus className="w-3.5 h-3.5" /> Add exercise
                                </Button>
                              </>
                          )}
                        </div>
                    )}

                    {/* Compact one-row bottom action bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={form.status === 'DRAFT'}
                            onChange={(e) => setField('status', e.target.checked ? 'DRAFT' : 'ACTIVE')}
                            className="w-4 h-4 accent-zinc-700"
                        />
                        Save as draft
                      </label>

                      <div className="flex items-center gap-2">
                        <Button type="button" variant="secondary" onClick={handleCopyWorkout}>
                          <Copy className="w-4 h-4" /> Copy
                        </Button>
                        <Button type="submit" variant="primary" disabled={saving}>
                          <Save className="w-4 h-4" />{' '}
                          {saving
                              ? 'Saving...'
                              : form.status === 'DRAFT'
                                  ? 'Save draft'
                                  : form.id
                                      ? 'Update plan'
                                      : 'Assign plan'}
                        </Button>
                      </div>
                    </div>
                  </form>
              )}
            </Card>
        )}
      </div>
  );
};

export default TrainerWorkoutBuilderPage;
