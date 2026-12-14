import React, { useState, useEffect } from 'react';
import {
  User,
  Phone,
  MapPin,
  Activity,
  Save,
  ShieldAlert,
  Sparkles,
  Scale,
  Ruler,
  HeartPulse,
  BadgeCheck,
} from 'lucide-react';
import { isValidVnMobile, normalizePhone, formatPhone } from '../../utils/phone';
import { userService } from '../../services/userService';
import { getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
import Spinner from '../../components/common/Spinner';
import Avatar from '../../components/common/Avatar';
import ImageUpload from '../../components/common/ImageUpload';

export const ClientProfilePage = () => {
  const { user, updateUserProfile } = useAuth();
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    fullName: '',
    phone: '',
    address: '',
    heightCm: '',
    weightKg: '',
    avatarUrl: '',
  });

  useEffect(() => {
    userService
      .getMyProfile()
      .then((data) => {
        setProfile(data);
        setFormData({
          fullName: data.fullName || '',
          phone: data.phone || '',
          address: data.address || '',
          heightCm: data.heightCm ?? '',
          weightKg: data.weightKg ?? '',
          avatarUrl: data.avatarUrl || '',
        });
      })
      .catch((err) => showToast(getApiErrorMessage(err, 'Couldn’t load your profile.'), 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  const heightNum = Number(formData.heightCm) || 0;
  const weightNum = Number(formData.weightKg) || 0;
  const heightM = heightNum > 0 ? heightNum / 100 : 0;
  const bmi = heightM > 0 && weightNum > 0 ? (weightNum / (heightM * heightM)).toFixed(1) : '—';

  const minIdealWeight = heightM > 0 ? (18.5 * heightM * heightM).toFixed(1) : '—';
  const maxIdealWeight = heightM > 0 ? (24.9 * heightM * heightM).toFixed(1) : '—';

  let bmiCategory = 'No measurements yet';
  let bmiColor = 'text-zinc-700 bg-zinc-50 border-zinc-200';
  let advice = 'Enter your real height and weight to calculate your body mass index (BMI) and get training tips.';

  if (bmi !== '—') {
    const bmiVal = Number(bmi);
    if (bmiVal < 18.5) {
      bmiCategory = 'Underweight';
      bmiColor = 'text-amber-700 bg-amber-50 border-amber-200';
      advice = 'You’re below a healthy weight. Add more protein and good carbs, and do resistance (hypertrophy) training to build muscle.';
    } else if (bmiVal < 25) {
      bmiCategory = 'Okay';
      bmiColor = 'text-green-700 bg-green-50 border-green-200';
      advice = 'Your body stats look ideal. Keep up your current training and balanced diet.';
    } else if (bmiVal < 30) {
      bmiCategory = 'Overweight';
      bmiColor = 'text-amber-700 bg-amber-50 border-amber-200';
      advice = 'Your BMI shows you’re slightly overweight. Combine weights with 20–30 minutes of moderate cardio and keep a calorie deficit of 300–500 kcal/day.';
    } else {
      bmiCategory = 'Obese';
      bmiColor = 'text-rose-700 bg-rose-50 border-rose-200';
      advice = 'Work with a trainer on a dedicated fat-loss plan to protect your knees and heart.';
    }
  }

  const phoneChanged = normalizePhone(formData.phone) !== normalizePhone(profile?.phone || '');
  const loginByPhone = !profile?.email;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (formData.phone.trim() && !isValidVnMobile(formData.phone)) {
      showToast('Invalid phone number (10-digit Vietnamese mobile, e.g. 0912345678).', 'warning');
      return;
    }
    if (
      phoneChanged &&
      profile?.phoneVerified &&
      !loginByPhone &&
      !(await confirm('Changing your phone number removes its "Verified" status. You’ll need to verify it again at the front desk. Continue?'))
    ) {
      return;
    }
    setSaving(true);
    try {
      const updated = await userService.updateMyProfile({
        fullName: formData.fullName,
        phone: formData.phone.trim() ? normalizePhone(formData.phone) : null,
        address: formData.address,
        heightCm: formData.heightCm !== '' ? Number(formData.heightCm) : null,
        weightKg: formData.weightKg !== '' ? Number(formData.weightKg) : null,
        avatarUrl: formData.avatarUrl,
      });
      updateUserProfile({
        fullName: updated?.fullName || formData.fullName,
        avatarUrl: updated?.avatarUrl || null,
        phone: updated?.phone || null,
        phoneVerified: Boolean(updated?.phoneVerified),
        emailVerified: Boolean(updated?.emailVerified),
      });
      setProfile(updated);
      setFormData((f) => ({
        ...f,
        phone: updated?.phone || '',
        avatarUrl: updated?.avatarUrl || '',
      }));
      showToast('Body profile updated.', 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Update failed.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Spinner size="lg" className="my-12" />;

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      {/* Compact Header Strip */}
      <div className="bg-white rounded-2xl border border-zinc-200/80 px-5 py-3.5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <h2 className="text-lg sm:text-xl font-bold text-zinc-900 tracking-tight">
              Profile &amp; body <span className="text-brand-700">BMI</span>
            </h2>
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-zinc-100 text-zinc-600 text-[11px] font-bold uppercase tracking-wider">
              <Sparkles className="w-3 h-3 text-brand-600" />
              Health metrics
            </span>
          </div>
          <p className="text-xs text-zinc-500">
            Enter your exact height and weight so your trainer can plan your calories and exercises accurately.
          </p>
        </div>

        <div className="flex items-center gap-3 bg-zinc-50 px-3.5 py-2 rounded-xl border border-zinc-200/80 shrink-0">
          <Avatar name={formData.fullName || user?.fullName} role={user?.role} size="md" src={formData.avatarUrl} />
          <div className="min-w-0">
            <p className="text-sm font-bold text-zinc-900 truncate">{formData.fullName || 'FitLife member'}</p>
            <div className="flex items-center gap-1.5">
              <p className="text-[11px] text-zinc-500 truncate">
                {profile?.email || user?.email || formatPhone(profile?.phone)}
              </p>
              {(profile?.email || user?.email) && Boolean(profile?.emailVerified ?? user?.emailVerified) && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-green-700 bg-green-50 border border-green-200 px-1.5 py-0.5 rounded-full shrink-0">
                  <BadgeCheck className="w-3 h-3" /> Verified
                </span>
              )}
            </div>
          </div>
          <span className="text-[11px] font-bold text-brand-700 bg-green-50 border border-green-200 px-2 py-0.5 rounded-full">
            Member
          </span>
        </div>
      </div>

      {/* Balanced 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left Column: Form */}
        <div className="lg:col-span-7 flex">
          <form
            onSubmit={handleSubmit}
            className="w-full bg-white rounded-2xl p-4 sm:p-5 border border-zinc-200/80 shadow-2xs flex flex-col justify-between gap-4"
          >
            <div className="space-y-3.5">
              <div className="flex items-center justify-between border-b border-zinc-100 pb-2.5">
                <h3 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
                  <User className="w-4 h-4 text-brand-600" /> Personal details &amp; body stats
                </h3>
                <span className="text-[11px] font-medium text-zinc-400">Synced with your coach</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Full name *"
                  placeholder="Jane Nguyen"
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  required
                />

                <Input
                  label="Phone number"
                  labelRight={
                    profile?.phone && !phoneChanged ? (
                      profile?.phoneVerified ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-green-700 bg-green-50 border border-green-200 px-2 py-0.5 rounded-full">
                          <BadgeCheck className="w-3 h-3" /> Verified
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                          <ShieldAlert className="w-3 h-3" /> Not verified
                        </span>
                      )
                    ) : null
                  }
                  placeholder="0912345678"
                  icon={Phone}
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  disabled={loginByPhone}
                  helperText={
                    loginByPhone
                      ? 'Your phone number is your username. Contact the front desk to change.'
                      : phoneChanged && profile?.phone
                      ? 'Changing it requires re-verification at the desk.'
                      : profile?.phone && !profile?.phoneVerified
                      ? 'Bring ID to the desk on your first visit to unlock COD & check-in.'
                      : undefined
                  }
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-6">
                  <Input
                    label="Home address"
                    placeholder="Hanoi / HCMC"
                    icon={MapPin}
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  />
                </div>
                <div className="sm:col-span-3">
                  <Input
                    label="Height (cm) *"
                    type="number"
                    step="0.1"
                    value={formData.heightCm}
                    onChange={(e) => setFormData({ ...formData, heightCm: e.target.value })}
                    required
                  />
                </div>
                <div className="sm:col-span-3">
                  <Input
                    label="Weight (kg) *"
                    type="number"
                    step="0.1"
                    value={formData.weightKg}
                    onChange={(e) => setFormData({ ...formData, weightKg: e.target.value })}
                    required
                  />
                </div>
              </div>

              <ImageUpload
                label="Profile photo"
                value={formData.avatarUrl}
                onChange={(newUrl) => setFormData({ ...formData, avatarUrl: newUrl })}
                helperText=""
                shape="circle"
              />
            </div>

            <div className="pt-2 flex justify-end border-t border-zinc-100">
              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={saving}
                className="w-full sm:w-auto px-6 font-bold"
              >
                <Save className="w-4 h-4" /> Save body profile
              </Button>
            </div>
          </form>
        </div>

        {/* Right Column: Live Quick Stats + BMI Analysis */}
        <div className="lg:col-span-5 flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="px-3.5 py-2.5 rounded-2xl bg-green-50/70 border border-green-200/80">
              <div className="flex items-center justify-between text-brand-700 mb-0.5">
                <span className="text-[11px] font-bold uppercase tracking-wider">Height</span>
                <Ruler className="w-3.5 h-3.5 text-brand-600" />
              </div>
              <div className="text-xl font-extrabold text-zinc-900">
                {formData.heightCm || '—'} <span className="text-xs font-normal text-zinc-500">cm</span>
              </div>
            </div>

            <div className="px-3.5 py-2.5 rounded-2xl bg-zinc-50 border border-zinc-200/80">
              <div className="flex items-center justify-between text-zinc-700 mb-0.5">
                <span className="text-[11px] font-bold uppercase tracking-wider">Weight</span>
                <Scale className="w-3.5 h-3.5 text-zinc-600" />
              </div>
              <div className="text-xl font-extrabold text-zinc-900">
                {formData.weightKg || '—'} <span className="text-xs font-normal text-zinc-500">kg</span>
              </div>
            </div>

            <div className="px-3.5 py-2.5 rounded-2xl bg-sky-50/70 border border-sky-200/80">
              <div className="flex items-center justify-between text-sky-800 mb-0.5">
                <span className="text-[11px] font-bold uppercase tracking-wider">BMI</span>
                <HeartPulse className="w-3.5 h-3.5 text-sky-600" />
              </div>
              <div className="text-xl font-extrabold text-zinc-900">
                {bmi} <span className="text-xs font-bold text-sky-700">points</span>
              </div>
            </div>

            <div className="px-3.5 py-2.5 rounded-2xl bg-amber-50/70 border border-amber-200/80">
              <div className="flex items-center justify-between text-amber-800 mb-0.5">
                <span className="text-[11px] font-bold uppercase tracking-wider">Category</span>
                <Activity className="w-3.5 h-3.5 text-amber-600" />
              </div>
              <div className="text-sm font-extrabold text-zinc-900 mt-1 truncate">{bmiCategory}</div>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-zinc-200/80 shadow-2xs flex-1 flex flex-col justify-between gap-3.5">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-2.5">
              <span className="text-xs font-bold text-zinc-800 uppercase tracking-wider flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-brand-600" /> BMI analysis
              </span>
              <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${bmiColor}`}>
                {bmiCategory}
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-3">
              <div>
                <div className="text-4xl font-extrabold text-zinc-900 tracking-tight leading-none">{bmi}</div>
                <span className="text-[11px] text-zinc-500 mt-1 block">Body Mass Index</span>
              </div>
              <div className="text-right px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200/70 text-xs">
                <span className="text-zinc-500 block text-[11px]">Healthy weight range</span>
                <span className="font-bold text-zinc-900">
                  {minIdealWeight} – {maxIdealWeight} kg
                </span>
              </div>
            </div>

            <div className="space-y-1">
              <div className="h-2.5 w-full rounded-full bg-zinc-100 overflow-hidden flex">
                <div className="h-full bg-amber-400 w-[25%]" title="Underweight (< 18.5)" />
                <div className="h-full bg-brand-500 w-[35%]" title="Normal (18.5 - 24.9)" />
                <div className="h-full bg-amber-500 w-[20%]" title="Overweight (25 - 29.9)" />
                <div className="h-full bg-rose-500 w-[20%]" title="Obese (>= 30)" />
              </div>
              <div className="flex justify-between text-[11px] text-zinc-500 font-semibold">
                <span>18.5 Under</span>
                <span>24.9 Normal</span>
                <span>29.9 Over</span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-green-50/70 border border-green-200/80 text-xs leading-relaxed space-y-1">
              <p className="font-bold text-brand-700 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-brand-600" /> Trainer’s advice:
              </p>
              <p className="text-green-950 font-medium">{advice}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ClientProfilePage;