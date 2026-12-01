import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ClipboardList,
  Plus,
  Flame,
  Dumbbell,
  Trash2,
  Calendar,
  Target,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';
import { useAuth } from '../../context/AuthContext';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import Spinner from '../../components/common/Spinner';
import { formatDateWithWeekday } from '../../utils/dateUtils';
import { nutritionService } from '../../services/nutritionService';
import { diaryService, toIsoDate } from '../../services/diaryService';
import { getApiErrorMessage } from '../../services/api';

const DEFAULT_TARGET_CALORIES = 2200;

const nowHHmm = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

const shiftDate = (iso, days) => {
  const [y, m, d] = iso.split('-').map(Number);
  return toIsoDate(new Date(y, m - 1, d + days));
};

export const DiaryLogPage = () => {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const { user } = useAuth();
  const today = toIsoDate(new Date());

  const [savedTarget, setSavedTarget] = useState(null);
  const [selectedDate, setSelectedDate] = useState(today);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [logType, setLogType] = useState('MEAL');
  const [title, setTitle] = useState('');
  const [calories, setCalories] = useState('');
  const [loggedTime, setLoggedTime] = useState(nowHHmm());
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  // Mục tiêu calo từ hồ sơ dinh dưỡng
  useEffect(() => {
    if (user?.id === undefined || user?.id === null) return undefined;
    let active = true;
    nutritionService
      .getTarget(user.id)
      .then((t) => active && setSavedTarget(t))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?.id]);

  // Nhật ký của ngày đang chọn (GET /api/diary?date=)
  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      setLogs(await diaryService.getByDate(selectedDate));
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t load your diary.'), 'error');
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, [selectedDate, showToast]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const hasSavedTarget = Number(savedTarget?.targetCalories) > 0;
  const targetCalories = hasSavedTarget ? Math.round(Number(savedTarget.targetCalories)) : DEFAULT_TARGET_CALORIES;
  const consumed = logs.filter((l) => l.entryType === 'MEAL').reduce((sum, l) => sum + (Number(l.calories) || 0), 0);
  const burned = logs.filter((l) => l.entryType === 'WORKOUT').reduce((sum, l) => sum + (Number(l.calories) || 0), 0);
  const remaining = targetCalories - consumed + burned;
  const progressPercent = Math.min(100, Math.round((consumed / targetCalories) * 100));
  const isToday = selectedDate === today;
  const selectedDateObj = (() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    return new Date(y, m - 1, d);
  })();

  const openAddModal = () => {
    setLogType('MEAL');
    setTitle('');
    setCalories('');
    setLoggedTime(isToday ? nowHHmm() : '12:00');
    setModalOpen(true);
  };

  const handleAddLog = async (e) => {
    e.preventDefault();
    const cal = Math.abs(Math.round(Number(calories)));
    if (!title.trim() || !cal) return;
    setSaving(true);
    try {
      await diaryService.create({
        entryDate: selectedDate,
        entryType: logType,
        title: title.trim(),
        calories: cal,
        loggedTime,
      });
      setModalOpen(false);
      showToast('Saved to your diary.', 'success');
      loadLogs();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t save the diary entry.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (log) => {
    if (!await confirm(`Delete "${log.title}" from your diary?`)) return;
    setDeletingId(log.id);
    try {
      await diaryService.remove(log.id);
      setLogs((prev) => prev.filter((l) => l.id !== log.id));
      showToast('Diary entry deleted.', 'info');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t delete the diary entry.'), 'error');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* 1. Header Banner */}
      <div className="mb-1">

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200 text-xs font-bold uppercase tracking-wider">
              <Calendar className="w-3.5 h-3.5 text-orange-700" />
              <span>{formatDateWithWeekday(selectedDateObj)}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-semibold text-zinc-900 tracking-tight leading-tight">
              Diary{' '}
              <span className="text-brand-700">
                Energy &amp; calories
              </span>
            </h2>
            <p className="text-xs sm:text-sm text-zinc-600 max-w-xl leading-relaxed">
              Log calories in and out every day and compare them with your nutrition target.
            </p>
          </div>

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-2xl bg-brand-500 text-zinc-950 font-semibold text-sm shadow-[0_0_25px_rgba(249,115,22,0.45)] border border-orange-200 transition-all hover:scale-105 active:scale-95 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Add to diary</span>
          </button>
        </div>
      </div>

      {/* Chọn ngày */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSelectedDate((d) => shiftDate(d, -1))}
          className="w-10 h-10 rounded-xl bg-white border border-zinc-200 hover:bg-zinc-50 flex items-center justify-center cursor-pointer"
          aria-label="Previous day"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <input
          type="date"
          value={selectedDate}
          max={today}
          onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
          className="h-10 bg-white text-sm font-semibold rounded-xl border border-zinc-200 px-3 outline-none focus:border-orange-400"
        />
        <button
          type="button"
          onClick={() => setSelectedDate((d) => shiftDate(d, 1))}
          disabled={isToday}
          className="w-10 h-10 rounded-xl bg-white border border-zinc-200 hover:bg-zinc-50 flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          aria-label="Next day"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
        {!isToday && (
          <button
            type="button"
            onClick={() => setSelectedDate(today)}
            className="h-10 px-3.5 rounded-xl bg-orange-50 text-orange-800 border border-orange-200 text-xs font-bold cursor-pointer hover:bg-orange-100"
          >
            Back to today
          </button>
        )}
      </div>

      {/* 2. Energy Balance Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl bg-zinc-50 border border-zinc-200/80 shadow-2xs">
          <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider block">Intake target</span>
          <div className="text-2xl font-extrabold text-zinc-900 mt-1">
            {targetCalories} <span className="text-xs font-normal text-zinc-500">kcal</span>
          </div>
          <span className="block text-xs text-zinc-500 mt-0.5">
            {hasSavedTarget ? 'From your target on the server' : 'Default reference'}
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-green-50/70 border border-green-200/80 shadow-2xs">
          <span className="text-xs font-bold text-brand-700 uppercase tracking-wider block">Consumed</span>
          <div className="text-2xl font-extrabold text-zinc-900 mt-1">
            {consumed} <span className="text-xs font-bold text-brand-700">kcal</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/80 shadow-2xs">
          <span className="text-xs font-bold text-amber-800 uppercase tracking-wider block">Burned in workouts</span>
          <div className="text-2xl font-extrabold text-amber-900 mt-1">
            -{burned} <span className="text-xs font-bold text-amber-700">kcal</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-sky-50/70 border border-sky-200/80 shadow-2xs">
          <span className="text-xs font-bold text-sky-800 uppercase tracking-wider block">
            {isToday ? 'Left today' : 'Left for the day'}
          </span>
          <div className="text-2xl font-extrabold text-sky-900 mt-1">
            {remaining} <span className="text-xs font-bold text-sky-700">kcal</span>
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="bg-white rounded-3xl p-5 border border-zinc-200/80 shadow-2xs space-y-2">
        <div className="flex items-center justify-between text-xs font-bold">
          <span className="text-zinc-700">Calorie intake progress today</span>
          <span className="text-brand-700">
            {progressPercent}% of target ({consumed}/{targetCalories} kcal)
          </span>
        </div>
        <div className="w-full bg-zinc-100 rounded-full h-2.5 overflow-hidden">
          <div
            style={{ width: `${progressPercent}%` }}
            className="h-full rounded-full bg-brand-500 transition-all duration-300"
          />
        </div>
        {hasSavedTarget ? (
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
            <span className="inline-flex items-center gap-1 font-bold text-zinc-500">
              <Target className="w-3 h-3 text-brand-600" /> Macro targets:
            </span>
            {savedTarget.protein !== undefined && (
              <span className="px-2 py-0.5 rounded-full bg-green-50 text-green-700 border border-green-200 font-bold">
                P {savedTarget.protein}g
              </span>
            )}
            {savedTarget.carbs !== undefined && (
              <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 font-bold">
                C {savedTarget.carbs}g
              </span>
            )}
            {savedTarget.fat !== undefined && (
              <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-bold">
                F {savedTarget.fat}g
              </span>
            )}
          </div>
        ) : (
          <p className="pt-1 text-xs text-zinc-500">
            Using the default of {DEFAULT_TARGET_CALORIES} kcal.{' '}
            <Link to="/client/consultation" className="text-brand-700 hover:text-brand-700 font-bold">
              Ask your trainer for a target →
            </Link>
          </p>
        )}
      </div>

      {/* 3. Logs List */}
      <div className="bg-white rounded-3xl p-6 border border-zinc-200/80 shadow-2xs divide-y divide-zinc-100">
        <div className="flex items-center justify-between pb-4">
          <div className="flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-brand-600" />
            <h3 className="text-sm font-bold text-zinc-900">Diary for {isToday ? 'workout' : 'of the day'}</h3>
          </div>
          <span className="text-xs text-zinc-500 font-medium">{logs.length} items</span>
        </div>

        {loading ? (
          <Spinner />
        ) : logs.length === 0 ? (
          <p className="py-8 text-center text-xs text-zinc-500">
            No entries for this day. Click &quot;Add to diary&quot; to log a meal or workout.
          </p>
        ) : (
          logs.map((log) => {
            const isMeal = log.entryType === 'MEAL';
            return (
              <div
                key={log.id}
                className="py-3.5 flex items-center justify-between gap-4 hover:bg-zinc-50/70 rounded-xl px-2 -mx-2 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      isMeal ? 'bg-green-50 text-green-600' : 'bg-amber-50 text-amber-600'
                    }`}
                  >
                    {isMeal ? <Flame className="w-4 h-4" /> : <Dumbbell className="w-4 h-4" />}
                  </div>
                  <div>
                    <span className="text-sm font-bold text-zinc-900">{log.title}</span>
                    <span className="block text-xs text-zinc-500 mt-0.5">
                      {log.loggedTime || '—'} · {isMeal ? 'Meals' : 'Exercises'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <span className={`text-sm font-extrabold ${isMeal ? 'text-zinc-900' : 'text-amber-700'}`}>
                    {isMeal ? `+${log.calories}` : `-${log.calories}`} kcal
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDelete(log)}
                    disabled={deletingId === log.id}
                    className="text-zinc-500 hover:text-rose-500 p-1.5 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-40"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Modal Add Log */}
      {modalOpen && (
        <Modal
          isOpen={modalOpen}
          onClose={() => !saving && setModalOpen(false)}
          title={`Add to diary — ${formatDateWithWeekday(selectedDateObj)}`}
          maxWidth="max-w-md"
        >
          <form onSubmit={handleAddLog} className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setLogType('MEAL')}
                className={`py-2.5 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
                  logType === 'MEAL'
                    ? 'bg-brand-500 text-ink border-brand-500 shadow-sm'
                    : 'bg-white text-zinc-600 border-zinc-200'
                }`}
              >
                Meal (calories in)
              </button>
              <button
                type="button"
                onClick={() => setLogType('WORKOUT')}
                className={`py-2.5 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
                  logType === 'WORKOUT'
                    ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                    : 'bg-white text-zinc-600 border-zinc-200'
                }`}
              >
                Workout (calories out)
              </button>
            </div>

            <Input
              label="Meal or exercise name *"
              placeholder={logType === 'MEAL' ? 'e.g. Salmon with rice 200g' : 'e.g. 30-minute run'}
              value={title}
              maxLength={200}
              onChange={(e) => setTitle(e.target.value)}
              required
            />

            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Calories (kcal) *"
                type="number"
                min="1"
                max="10000"
                placeholder="e.g. 450"
                value={calories}
                onChange={(e) => setCalories(e.target.value)}
                required
              />
              <Input
                label="Time"
                type="time"
                value={loggedTime}
                onChange={(e) => setLoggedTime(e.target.value)}
                required
              />
            </div>

            <Button type="submit" variant="primary" className="w-full font-bold" disabled={saving}>
              {saving ? 'Saving...' : 'Save to diary'}
            </Button>
          </form>
        </Modal>
      )}
    </div>
  );
};

export default DiaryLogPage;
