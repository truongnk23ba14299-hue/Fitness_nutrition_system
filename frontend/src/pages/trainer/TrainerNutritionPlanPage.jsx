import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Apple, User, Sparkles, Copy, AlertCircle, Save, MessagesSquare } from 'lucide-react';
import NutritionPlanBuilder from '../../components/nutrition/NutritionPlanBuilder';
import { useToast } from '../../context/ToastContext';
import Card from '../../components/common/Card';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
import Spinner from '../../components/common/Spinner';
import NutritionCalculator from '../../components/common/NutritionCalculator';
import { trainerService } from '../../services/trainerService';
import { nutritionService, NUTRITION_SAVE_SUPPORTED } from '../../services/nutritionService';
import { getApiErrorMessage } from '../../services/api';
import { buildCalculatorPrefill } from '../../utils/nutritionCalc';

export const TrainerNutritionPlanPage = () => {
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();
  const requestedClientId = searchParams.get('client');
  const [clients, setClients] = useState([]);
  const [loadingClients, setLoadingClients] = useState(true);
  const [selectedClient, setSelectedClient] = useState('');

  const [clientData, setClientData] = useState(null);
  const [clientTarget, setClientTarget] = useState(null);

  const [targetCalories, setTargetCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [recommendation, setRecommendation] = useState('');
  const [calcExtras, setCalcExtras] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    setLoadingClients(true);
    trainerService
      .getMyClients()
      .then((list) => {
        if (!active) return;
        setClients(list);
        if (list.length > 0) {
          const matched = requestedClientId
            ? list.find((c) => String(c.userId) === String(requestedClientId))
            : null;
          setSelectedClient(String((matched || list[0]).userId));
        }
      })
      .catch((err) => {
        if (active) {
          showToast(getApiErrorMessage(err, 'Couldn’t load PT clients.'), 'error');
        }
      })
      .finally(() => {
        if (active) setLoadingClients(false);
      });
    return () => {
      active = false;
    };
  }, [showToast, requestedClientId]);

  useEffect(() => {
    if (!selectedClient) return;
    let active = true;
    setClientData(null);
    setClientTarget(null);
    setCalcExtras(null);

    Promise.allSettled([
      trainerService.getClientDetail(selectedClient),
      nutritionService.getTarget(selectedClient),
    ]).then(([detailRes, targetRes]) => {
      if (!active) return;
      if (detailRes.status === 'fulfilled') {
        const d = detailRes.value;
        setClientData({
          ...d,
          weightKg: d?.latestBodyRecord?.weightKg ?? d?.weightKg,
        });
      }
      if (targetRes.status === 'fulfilled' && targetRes.value) {
        const t = targetRes.value;
        setClientTarget(t);
        setTargetCalories(t.targetCalories ? String(t.targetCalories) : '');
        setProtein(t.protein !== undefined && t.protein !== null ? String(t.protein) : '');
        setCarbs(t.carbs !== undefined && t.carbs !== null ? String(t.carbs) : '');
        setFat(t.fat !== undefined && t.fat !== null ? String(t.fat) : '');
        setRecommendation(t.recommendation || '');
      } else {
        setTargetCalories('');
        setProtein('');
        setCarbs('');
        setFat('');
        setRecommendation('');
      }
    });

    return () => {
      active = false;
    };
  }, [selectedClient]);

  const calculatorPrefill = useMemo(
    () => buildCalculatorPrefill(clientData, clientTarget),
    [clientData, clientTarget]
  );

  const selectedClientObj = useMemo(
    () => clients.find((c) => String(c.userId) === String(selectedClient)),
    [clients, selectedClient]
  );

  const handleApplyCalculation = (result) => {
    setTargetCalories(String(result.targetCalories));
    setProtein(String(result.macros.protein.grams));
    setCarbs(String(result.macros.carbs.grams));
    setFat(String(result.macros.fat.grams));
    setCalcExtras({ ...result.input, bmr: result.bmr, tdee: result.tdee, waterMl: result.water?.ml });
    showToast(
      `Calculated & filled in ${result.targetCalories} kcal • P${result.macros.protein.grams}g / C${result.macros.carbs.grams}g / F${result.macros.fat.grams}g.`,
      'success'
    );
  };

  const handleSaveTarget = async () => {
    if (!selectedClient) return;
    if (!Number(targetCalories) || protein === '' || carbs === '' || fat === '') {
      showToast('Enter calories, protein, carbs and fat before saving.', 'warning');
      return;
    }
    setSaving(true);
    try {
      const saved = await nutritionService.saveTarget(selectedClient, {
        ...(clientTarget || {}),
        ...(calcExtras || {}),
        targetCalories,
        proteinG: protein,
        carbsG: carbs,
        fatG: fat,
        recommendation: recommendation.trim() || null,
      });
      setClientTarget(saved);
      showToast('Saved the client’s nutrition target.', 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t save the nutrition target.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCopySummary = async () => {
    const lines = [
      `NUTRITION PLAN - ${selectedClientObj?.fullName || 'Client'}`,
      `Target calories: ${targetCalories || '—'} kcal/day`,
      `Macros: Protein ${protein || '—'}g | Carbs ${carbs || '—'}g | Fat ${fat || '—'}g`,
      recommendation ? `Trainer’s advice: ${recommendation}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    try {
      await navigator.clipboard.writeText(lines);
      showToast('Nutrition breakdown copied to the clipboard.', 'success');
    } catch {
      showToast('Can’t access the browser clipboard.', 'warning');
    }
  };

  return (
    <div className="w-full space-y-3.5">
      {!NUTRITION_SAVE_SUPPORTED && (
        <div className="px-4 py-2.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            Draft view &amp; calculation only (no <code className="font-mono">PUT /api/users/{'{id}'}/nutrition-target</code> API yet).
          </span>
        </div>
      )}

      {loadingClients ? (
        <Spinner size="lg" className="my-12" />
      ) : clients.length === 0 ? (
        <Card className="p-10 text-center text-xs text-zinc-500 border-zinc-200/80">
          <Apple className="w-8 h-8 mx-auto mb-2 text-zinc-300" />
          You don’t have any private clients to set nutrition for.
        </Card>
      ) : (
        <>
          {/* Compact Top Bar: Title + Client Picker + Stats + Quick Actions */}
          <Card className="px-4 py-3 border-zinc-200/80">
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-lime-50 border border-lime-200 text-lime-700 text-[11px] font-bold uppercase tracking-wider shrink-0">
                  <Sparkles className="w-3 h-3" />
                  <span>Nutrition Cockpit</span>
                </div>
                <h2 className="text-base sm:text-lg font-bold tracking-tight text-zinc-900 truncate">
                  Plan <span className="text-brand-700">client meals &amp; macros</span>
                </h2>
                {clientData && (
                  <span className="inline-flex items-center gap-1.5 text-xs text-zinc-600 bg-zinc-100/80 border border-zinc-200/80 px-2.5 py-1 rounded-full">
                    <User className="w-3.5 h-3.5 text-zinc-500" />
                    {clientData.heightCm ? `${clientData.heightCm} cm` : '— cm'} •{' '}
                    {clientData.weightKg ? `${clientData.weightKg} kg` : '— kg'} •{' '}
                    <strong className="text-zinc-900">
                      {clientTarget?.targetCalories ? `${clientTarget.targetCalories} kcal saved` : 'No target saved'}
                    </strong>
                  </span>
                )}
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                <select
                  value={selectedClient}
                  onChange={(e) => setSelectedClient(e.target.value)}
                  aria-label="Choose client"
                  className="w-full sm:w-72 bg-white text-zinc-800 text-sm font-medium rounded-xl border border-zinc-200 px-3 py-2 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                >
                  {clients.map((c) => (
                    <option key={c.userId} value={c.userId}>
                      {c.fullName} — {c.packageName || 'PT package'}
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-2">
                  <Button type="button" variant="secondary" size="sm" onClick={handleCopySummary} className="whitespace-nowrap">
                    <Copy className="w-3.5 h-3.5" /> Copy
                  </Button>
                  <Link
                    to={`/trainer/consultations?client=${selectedClient}`}
                    className="inline-flex items-center justify-center gap-1.5 text-xs font-bold px-3 py-2 rounded-xl bg-green-50 text-green-800 border border-green-200 hover:bg-green-100 whitespace-nowrap"
                  >
                    <MessagesSquare className="w-3.5 h-3.5" /> Message
                  </Link>
                </div>
              </div>
            </div>
          </Card>

          {/* Main 2-Column Workspace: Full-Width, Minimal Scroll */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* Left Column (5/12): Macro Breakdown + Notes + Compact BMR/TDEE Calculator */}
            <div className="lg:col-span-5 flex flex-col gap-3.5">
              <Card className="p-4 border-zinc-200/80 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-zinc-900">Daily macro target &amp; notes</h3>
                    <p className="text-[11px] text-zinc-500">Edit manually or auto-fill from the calculator below.</p>
                  </div>
                  {NUTRITION_SAVE_SUPPORTED && (
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={handleSaveTarget}
                      disabled={saving}
                      className="shrink-0 whitespace-nowrap"
                    >
                      <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save target'}
                    </Button>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <Input
                    label="Calories"
                    type="number"
                    placeholder="kcal"
                    className="!h-9 text-xs px-2.5"
                    value={targetCalories}
                    onChange={(e) => setTargetCalories(e.target.value)}
                  />
                  <Input
                    label="Protein (g)"
                    type="number"
                    placeholder="g"
                    className="!h-9 text-xs px-2.5"
                    value={protein}
                    onChange={(e) => setProtein(e.target.value)}
                  />
                  <Input
                    label="Carbs (g)"
                    type="number"
                    placeholder="g"
                    className="!h-9 text-xs px-2.5"
                    value={carbs}
                    onChange={(e) => setCarbs(e.target.value)}
                  />
                  <Input
                    label="Fat (g)"
                    type="number"
                    placeholder="g"
                    className="!h-9 text-xs px-2.5"
                    value={fat}
                    onChange={(e) => setFat(e.target.value)}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-zinc-600 uppercase tracking-wider mb-1">
                    Trainer’s notes &amp; tips
                  </label>
                  <textarea
                    rows={2}
                    value={recommendation}
                    onChange={(e) => setRecommendation(e.target.value)}
                    placeholder="Meal timing, hydration, supplements or extra notes..."
                    className="w-full bg-white text-zinc-800 text-xs rounded-xl border border-zinc-200 px-3 py-2 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 resize-none"
                  />
                </div>
              </Card>

              <NutritionCalculator
                compact
                initialValues={calculatorPrefill}
                onApply={handleApplyCalculation}
                applyLabel="Apply to macro target"
                title="BMR / TDEE calculator"
                subtitle="Prefilled from client profile."
                className="shadow-none"
              />
            </div>

            {/* Right Column (7/12): Meal Plan Builder */}
            <div className="lg:col-span-7 flex flex-col">
              <NutritionPlanBuilder
                key={selectedClient}
                clientId={selectedClient}
                clientName={selectedClientObj?.fullName}
                targetCalories={targetCalories}
                defaultGoal={clientTarget?.goal}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default TrainerNutritionPlanPage;