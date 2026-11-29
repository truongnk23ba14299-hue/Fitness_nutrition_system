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
  const [calcExtras, setCalcExtras] = useState(null); // bmr, tdee, nước & chỉ số đầu vào từ máy tính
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
  }, [showToast]);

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
    const picked = clients.find((c) => String(c.userId) === String(selectedClient));
    const lines = [
      `NUTRITION PLAN - ${picked?.fullName || 'Clients'}`,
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
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Hero Banner Block: Theme Xanh Lá / Lime & Emerald */}
      <div className="mb-1">

        <div className="relative z-10 space-y-3.5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-lime-50 border border-lime-200 text-lime-700 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-lime-700" />
            <span>Clinically sound nutrition &amp; macro plans</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight leading-tight text-zinc-900">
            Plan{' '}
            <span className="text-brand-700">
              client meals &amp; nutrition
            </span>
          </h2>
          <p className="text-zinc-600 text-xs sm:text-sm max-w-xl leading-relaxed">
            See nutrition targets from the system and use the BMR / TDEE calculator with each client’s real body stats.
          </p>
        </div>
      </div>

      {!NUTRITION_SAVE_SUPPORTED && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-bold">Draft view &amp; calculation (no server API to save targets yet)</p>
            <p className="text-amber-800 leading-relaxed">
              The backend currently provides <code className="font-mono">GET /api/users/{'{id}'}/nutrition-target</code> and has no endpoint <code className="font-mono">PUT /api/users/{'{id}'}/nutrition-target</code>yet. You can still load client stats, calculate BMR/TDEE and copy the result to send to your client.
            </p>
          </div>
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
        <Card className="p-6 sm:p-8 space-y-6 border-zinc-200/80">
          <div className="space-y-5">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5">
                Choose a client from your private list *
              </label>
              <select
                value={selectedClient}
                onChange={(e) => setSelectedClient(e.target.value)}
                className="w-full bg-white text-zinc-800 text-sm rounded-xl border border-zinc-200 px-3.5 py-2.5 outline-none focus:border-brand-500"
              >
                {clients.map((c) => (
                  <option key={c.userId} value={c.userId}>
                    {c.fullName} — {c.packageName || 'PT package'}
                  </option>
                ))}
              </select>
              {clientData && (
                <p className="mt-1.5 text-xs text-zinc-500 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-zinc-400" />
                  Profile: {clientData.heightCm ? `${clientData.heightCm} cm` : 'no height'} •{' '}
                  {clientData.weightKg ? `${clientData.weightKg} kg` : 'no weight'}
                  {clientTarget?.targetCalories
                    ? ` • Target on server: ${clientTarget.targetCalories} kcal`
                    : ' • No target saved on the server'}
                </p>
              )}
            </div>

            <NutritionCalculator
              initialValues={calculatorPrefill}
              onApply={handleApplyCalculation}
              applyLabel="Apply to the table"
              title="BMR / TDEE calculator for clients"
              subtitle="Height and weight are prefilled from the client’s profile (if available)."
              className="shadow-none"
            />

            <div className="p-4 rounded-2xl bg-zinc-50 border border-zinc-100 space-y-3">
              <h4 className="text-xs font-bold text-zinc-800 uppercase tracking-wider">
                Macro breakdown
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Input
                  label="Calories (kcal/day)"
                  type="number"
                  value={targetCalories}
                  onChange={(e) => setTargetCalories(e.target.value)}
                />
                <Input
                  label="Protein (g)"
                  type="number"
                  value={protein}
                  onChange={(e) => setProtein(e.target.value)}
                />
                <Input
                  label="Carbs (g)"
                  type="number"
                  value={carbs}
                  onChange={(e) => setCarbs(e.target.value)}
                />
                <Input
                  label="Fat (g)"
                  type="number"
                  value={fat}
                  onChange={(e) => setFat(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5">
                Trainer’s notes &amp; suggested meals
              </label>
              <textarea
                rows={4}
                value={recommendation}
                onChange={(e) => setRecommendation(e.target.value)}
                placeholder="Add meal notes, water intake or extra tips..."
                className="w-full bg-white text-zinc-800 text-sm rounded-xl border border-zinc-200 p-3.5 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {NUTRITION_SAVE_SUPPORTED && (
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  className="w-full"
                  onClick={handleSaveTarget}
                  disabled={saving}
                >
                  <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save target for client'}
                </Button>
              )}
              <Button
                type="button"
                variant={NUTRITION_SAVE_SUPPORTED ? 'secondary' : 'primary'}
                size="lg"
                className={NUTRITION_SAVE_SUPPORTED ? 'w-full' : 'w-full sm:col-span-2'}
                onClick={handleCopySummary}
              >
                <Copy className="w-4 h-4" /> Copy nutrition plan
              </Button>
            </div>

            <NutritionPlanBuilder
              key={selectedClient}
              clientId={selectedClient}
              clientName={clients.find((c) => String(c.userId) === String(selectedClient))?.fullName}
              targetCalories={targetCalories}
              defaultGoal={clientTarget?.goal}
            />

            <Link
              to={`/trainer/consultations?client=${selectedClient}`}
              className="flex items-center justify-center gap-2 text-sm font-bold px-4 py-3 rounded-2xl bg-green-50 text-green-800 border border-green-200 hover:bg-green-100"
            >
              <MessagesSquare className="w-4 h-4" /> Message this client
            </Link>
          </div>
        </Card>
      )}
    </div>
  );
};

export default TrainerNutritionPlanPage;
