import React, { useEffect, useMemo, useState } from 'react';
import { TrendingUp, Plus, Calendar, Activity, Sparkles, Scale, Trash2 } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';
import { useAuth } from '../../context/AuthContext';
import Card from '../../components/common/Card';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import Spinner from '../../components/common/Spinner';
import LineChart from '../../components/charts/LineChart';
import { formatNumberVi } from '../../components/charts/chartFormat';
import { formatDate } from '../../utils/dateUtils';
import { progressService, calcBmi } from '../../services/progressService';
import { getApiErrorMessage } from '../../services/api';

// Phân loại BMI theo chuẩn châu Á (WHO – IDI & WPRO)
const bmiCategory = (bmi) => {
  if (bmi === null || bmi === undefined) return { label: '—', cls: 'bg-zinc-100 text-zinc-600' };
  if (bmi < 18.5) return { label: 'Underweight', cls: 'bg-sky-50 text-sky-700' };
  if (bmi < 23) return { label: 'Okay', cls: 'bg-green-50 text-green-700' };
  if (bmi < 25) return { label: 'Overweight', cls: 'bg-amber-50 text-amber-700' };
  return { label: 'Obese', cls: 'bg-rose-50 text-rose-700' };
};

const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const shortDate = (iso) => formatDate(iso).slice(0, 5).replace('-', '/');

const fmtDiff = (diff, unit) => {
  if (diff === null || Number.isNaN(diff)) return null;
  const abs = formatNumberVi(Math.abs(diff), 1);
  if (Math.abs(diff) < 0.05) return `No change`;
  return diff < 0 ? `Down ${abs}${unit}` : `Up ${abs}${unit}`;
};

export const ProgressTrackingPage = () => {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const { user } = useAuth();
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [newDate, setNewDate] = useState(todayISO());
  const [newWeight, setNewWeight] = useState('');
  const [newBodyFat, setNewBodyFat] = useState('');
  const [newMuscle, setNewMuscle] = useState('');
  const [newHeight, setNewHeight] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    progressService
      .getRecords()
      .then((list) => active && setRecords(list))
      .catch((e) => active && showToast(getApiErrorMessage(e, 'Couldn’t load your measurement history.'), 'error'))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [user?.id, showToast]);

  const first = records[0] || null;
  const last = records[records.length - 1] || null;
  const lastHeight = last?.heightCm || (user?.heightCm ? Number(user.heightCm) : 170);

  const firstWith = (key) => records.find((r) => r[key] !== null && r[key] !== undefined);
  const lastWith = (key) => [...records].reverse().find((r) => r[key] !== null && r[key] !== undefined);

  const stats = useMemo(() => {
    const fFat = firstWith('bodyFat');
    const lFat = lastWith('bodyFat');
    const fMus = firstWith('muscleMass');
    const lMus = lastWith('muscleMass');
    return {
      weightDiff: first && last ? last.weight - first.weight : null,
      bmiDiff: first?.bmi && last?.bmi ? last.bmi - first.bmi : null,
      fatNow: lFat?.bodyFat ?? null,
      fatStart: fFat?.bodyFat ?? null,
      fatDiff: fFat && lFat ? lFat.bodyFat - fFat.bodyFat : null,
      muscleNow: lMus?.muscleMass ?? null,
      muscleDiff: fMus && lMus ? lMus.muscleMass - fMus.muscleMass : null,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [records]);

  const openModal = () => {
    setNewDate(todayISO());
    setNewWeight('');
    setNewBodyFat('');
    setNewMuscle('');
    setNewHeight(String(lastHeight));
    setModalOpen(true);
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    const w = Number(newWeight);
    const h = Number(newHeight);
    if (!(w > 20 && w < 400)) {
      showToast('Invalid weight (20–400 kg).', 'error');
      return;
    }
    if (newHeight && !(h > 80 && h < 260)) {
      showToast('Invalid height (80–260 cm).', 'error');
      return;
    }
    setSaving(true);
    try {
      const updated = await progressService.addRecord({
        date: newDate || todayISO(),
        weight: w,
        bodyFat: newBodyFat,
        muscleMass: newMuscle,
        heightCm: h || lastHeight,
      });
      setRecords(updated);
      setModalOpen(false);
      showToast('New measurement saved.', 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t save the measurement.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (rec) => {
    if (!await confirm(`Delete measurement from ${formatDate(rec.date)}?`)) return;
    try {
      const updated = await progressService.deleteRecord(rec.id);
      setRecords(updated);
      showToast('Measurement deleted.', 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t delete the measurement.'), 'error');
    }
  };

  const previewBmi = calcBmi(newWeight, newHeight || lastHeight);

  if (loading) return <Spinner size="lg" className="my-12" />;

  const weightDiffText = fmtDiff(stats.weightDiff, ' kg');
  const currentBmiCat = bmiCategory(last?.bmi);

  return (
    <div className="max-w-5xl mx-auto space-y-8">

      {/* Hero Banner Block: Theme Xanh Ngọc/Teal & Thể Hình */}
      <div className="mb-1">

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-3.5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-50 border border-brand-200 text-brand-700 text-xs font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-brand-700" />
              <span>Body changes &amp; InBody 770</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight leading-tight text-zinc-900">
              Track your <span className="text-brand-700">fat loss &amp; muscle gain</span>
            </h2>
            <p className="text-zinc-600 text-xs sm:text-sm max-w-xl leading-relaxed">
              Record how your body changes week by week to see how well your training and personalized nutrition work.
            </p>

            {last && (
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <div className="bg-white px-4 py-2 rounded-2xl border border-zinc-200 text-xs shadow-md">
                  <span className="text-zinc-600">Current weight: </span>
                  <span className="font-semibold text-zinc-900 text-sm ml-1">{formatNumberVi(last.weight)} kg</span>
                </div>
                {weightDiffText && records.length > 1 && (
                  <div className="bg-brand-50 px-4 py-2 rounded-2xl border border-brand-200 text-xs shadow-md">
                    <span className="text-brand-700">Change: </span>
                    <span className="font-semibold text-brand-700 text-sm ml-1">{weightDiffText}</span>
                  </div>
                )}
                <div className="bg-brand-50 px-4 py-2 rounded-2xl border border-brand-200 text-xs shadow-md">
                  <span className="text-brand-700">BMI: </span>
                  <span className="font-semibold text-brand-700 text-sm ml-1">{last.bmi !== null ? formatNumberVi(last.bmi) : '—'}</span>
                </div>
              </div>
            )}
          </div>

          <div className="shrink-0">
            <button
              type="button"
              onClick={openModal}
              className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-2xl bg-brand-500 text-zinc-950 font-semibold text-sm shadow-[0_0_25px_rgba(20,184,166,0.45)] border border-green-200 transition-all hover:scale-105 active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Add new measurement</span>
            </button>
          </div>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5 border-zinc-200/80">
          <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider block">Current weight</span>
          <div className="text-3xl font-extrabold text-zinc-900 mt-1">
            {last ? formatNumberVi(last.weight) : '—'} <span className="text-xs font-normal text-zinc-500">kg</span>
          </div>
          <span className="text-xs font-semibold text-brand-700 mt-1 block">
            {records.length > 1 && weightDiffText ? `${weightDiffText} vs first measurement` : 'Not enough data to compare'}
          </span>
        </Card>

        <Card className="p-5 border-zinc-200/80 bg-green-50/40">
          <span className="text-xs font-bold text-brand-700 uppercase tracking-wider block">BMI</span>
          <div className="text-3xl font-extrabold text-zinc-900 mt-1 flex items-center gap-2">
            {last?.bmi !== null && last?.bmi !== undefined ? formatNumberVi(last.bmi) : '—'}
            <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${currentBmiCat.cls}`}>{currentBmiCat.label}</span>
          </div>
          <span className="text-xs font-semibold text-brand-700 mt-1 block">
            Height {formatNumberVi(lastHeight, 0)} cm{stats.bmiDiff !== null && records.length > 1 ? ` • ${fmtDiff(stats.bmiDiff, '')}` : ''}
          </span>
        </Card>

        <Card className="p-5 border-zinc-200/80 bg-green-50/40">
          <span className="text-xs font-bold text-brand-700 uppercase tracking-wider block">Body fat</span>
          <div className="text-3xl font-extrabold text-zinc-900 mt-1">{stats.fatNow !== null ? `${formatNumberVi(stats.fatNow)}%` : '—'}</div>
          <span className="text-xs font-semibold text-brand-700 mt-1 block">
            {stats.fatDiff !== null && stats.fatStart !== null ? `${fmtDiff(stats.fatDiff, ' % points')} (from ${formatNumberVi(stats.fatStart)}%)` : 'No data yet'}
          </span>
        </Card>

        <Card className="p-5 border-zinc-200/80 bg-blue-50/40">
          <span className="text-xs font-bold text-blue-700 uppercase tracking-wider block">Muscle mass</span>
          <div className="text-3xl font-extrabold text-blue-800 mt-1">
            {stats.muscleNow !== null ? formatNumberVi(stats.muscleNow) : '—'} <span className="text-xs font-normal text-blue-600">kg</span>
          </div>
          <span className="text-xs font-semibold text-blue-700 mt-1 block">
            {stats.muscleDiff !== null ? `${fmtDiff(stats.muscleDiff, ' kg')} muscle vs first measurement` : 'No data yet'}
          </span>
        </Card>
      </div>

      {/* Chart: Weight & BMI */}
      <Card className="p-6 border-zinc-200/80 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-brand-600" /> Weight (kg) &amp; BMI over time
          </h3>
          <span className="text-xs text-zinc-500">{records.length} measurements • Hover or tap a point for details</span>
        </div>
        <LineChart
          data={records}
          xKey="date"
          height={280}
          xFormat={(v) => shortDate(v)}
          tooltipLabel={(item) => `Date ${formatDate(item.date)}`}
          leftFormat={(v) => formatNumberVi(v, 1)}
          rightFormat={(v) => formatNumberVi(v, 1)}
          emptyText="No measurements yet. Click “Add new measurement” to start tracking."
          series={[
            { key: 'weight', label: 'Weight', color: '#F97316', unit: 'kg', area: true, axis: 'left' },
            { key: 'bmi', label: 'BMI', color: '#111418', axis: 'right', dashed: true },
          ]}
        />
      </Card>

      {/* Chart: Body fat & Muscle */}
      <Card className="p-6 border-zinc-200/80 space-y-4">
        <h3 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
          <Activity className="w-4 h-4 text-amber-600" /> Body fat (%) &amp; muscle mass (kg)
        </h3>
        <LineChart
          data={records}
          xKey="date"
          height={240}
          xFormat={(v) => shortDate(v)}
          tooltipLabel={(item) => `Date ${formatDate(item.date)}`}
          emptyText="No body fat / muscle mass data yet."
          series={[
            { key: 'bodyFat', label: 'Body fat', color: '#f59e0b', format: (v) => `${formatNumberVi(v, 1)}%`, axis: 'left' },
            { key: 'muscleMass', label: 'Muscle mass', color: '#3b82f6', unit: 'kg', axis: 'right' },
          ]}
        />
      </Card>

      {/* History Measurements Table */}
      <Card className="p-6 border-zinc-200/80">
        <h3 className="text-sm font-bold text-zinc-900 mb-4 flex items-center gap-2">
          <Scale className="w-4 h-4 text-zinc-500" /> InBody measurement history
        </h3>
        {records.length === 0 ? (
          <p className="text-sm text-zinc-500 text-center py-6">No measurements yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-100 text-zinc-500 uppercase font-semibold">
                  <th className="pb-3">Date</th>
                  <th className="pb-3">Weight (kg)</th>
                  <th className="pb-3">BMI</th>
                  <th className="pb-3">Body fat (%)</th>
                  <th className="pb-3">Muscle mass (kg)</th>
                  <th className="pb-3">Vs previous</th>
                  <th className="pb-3 text-right"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 text-zinc-700 font-medium">
                {records
                  .map((rec, idx) => ({ rec, prev: idx > 0 ? records[idx - 1] : null }))
                  .reverse()
                  .map(({ rec, prev }) => {
                    const cat = bmiCategory(rec.bmi);
                    const diff = prev ? rec.weight - prev.weight : null;
                    return (
                      <tr key={rec.id} className="hover:bg-zinc-50/60">
                        <td className="py-3 font-bold text-zinc-900 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-zinc-400" /> {formatDate(rec.date)}
                          </span>
                        </td>
                        <td className="py-3 font-extrabold text-zinc-800">{formatNumberVi(rec.weight)} kg</td>
                        <td className="py-3">
                          <span className="font-bold text-zinc-800 mr-1.5">{rec.bmi !== null ? formatNumberVi(rec.bmi) : '—'}</span>
                          <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${cat.cls}`}>{cat.label}</span>
                        </td>
                        <td className="py-3 text-amber-700 font-bold">{rec.bodyFat !== null ? `${formatNumberVi(rec.bodyFat)}%` : '—'}</td>
                        <td className="py-3 text-brand-700 font-bold">{rec.muscleMass !== null ? `${formatNumberVi(rec.muscleMass)} kg` : '—'}</td>
                        <td className="py-3">
                          {diff === null ? (
                            <span className="px-2.5 py-0.5 rounded-full bg-zinc-100 text-zinc-600 text-xs font-bold">First measurement</span>
                          ) : (
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                diff < -0.05 ? 'bg-green-50 text-green-700' : diff > 0.05 ? 'bg-amber-50 text-amber-700' : 'bg-zinc-100 text-zinc-600'
                              }`}
                            >
                              {fmtDiff(diff, ' kg')}
                            </span>
                          )}
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleDelete(rec)}
                            className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Delete measurement"
                            aria-label={`Delete measurement from ${formatDate(rec.date)}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Modal Add Measurement */}
      {modalOpen && (
        <Modal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          title="New InBody measurement"
          maxWidth="max-w-md"
        >
          <form onSubmit={handleAdd} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Date *"
                type="date"
                value={newDate}
                max={todayISO()}
                onChange={(e) => setNewDate(e.target.value)}
                required
              />
              <Input
                label="Height (cm)"
                type="number"
                step="0.1"
                placeholder="e.g. 170"
                value={newHeight}
                onChange={(e) => setNewHeight(e.target.value)}
              />
            </div>
            <Input
              label="Weight (kg) *"
              type="number"
              step="0.1"
              placeholder="e.g. 65.5"
              value={newWeight}
              onChange={(e) => setNewWeight(e.target.value)}
              helperText={previewBmi ? `Estimated BMI: ${formatNumberVi(previewBmi)} (${bmiCategory(previewBmi).label})` : undefined}
              required
            />
            <Input
              label="Body fat (%)"
              type="number"
              step="0.1"
              placeholder="e.g. 16.5"
              value={newBodyFat}
              onChange={(e) => setNewBodyFat(e.target.value)}
            />
            <Input
              label="Muscle mass (kg)"
              type="number"
              step="0.1"
              placeholder="e.g. 35.0"
              value={newMuscle}
              onChange={(e) => setNewMuscle(e.target.value)}
            />

            <Button type="submit" variant="primary" className="w-full" disabled={saving}>
              {saving ? 'Saving...' : 'Save measurement'}
            </Button>
          </form>
        </Modal>
      )}

    </div>
  );
};

export default ProgressTrackingPage;
