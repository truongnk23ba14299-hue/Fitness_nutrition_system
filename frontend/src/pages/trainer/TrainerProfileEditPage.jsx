import React, { useState, useEffect } from 'react';
import { Save, Sparkles, Award, Star, Info } from 'lucide-react';
import { trainerService } from '../../services/trainerService';
import { getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Card from '../../components/common/Card';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
import Avatar from '../../components/common/Avatar';
import Spinner from '../../components/common/Spinner';

export const TrainerProfileEditPage = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState(null);
  const [experienceYears, setExperienceYears] = useState('');
  const [bio, setBio] = useState('');

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const t = await trainerService.getMyTrainerProfile();
        if (cancelled) return;
        setProfile(t);
        setExperienceYears(t?.experienceYears !== undefined && t?.experienceYears !== null ? String(t.experienceYears) : '');
        setBio(t?.bio || '');
      } catch (err) {
        if (!cancelled) {
          showToast(getApiErrorMessage(err, 'Couldn’t load the trainer profile from the server.'), 'error');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [showToast]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await trainerService.updateMyTrainerProfile({
        bio,
        experienceYears,
      });
      setProfile(updated);
      setBio(updated?.bio || bio);
      setExperienceYears(
        updated?.experienceYears !== undefined && updated?.experienceYears !== null
          ? String(updated.experienceYears)
          : experienceYears
      );
      showToast('Trainer bio & experience updated.', 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Profile update failed.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Spinner size="lg" className="my-12" />;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Hero Banner Block: Theme Purple & Violet Bio Chuyên Môn */}
      <div className="mb-1">

        <div className="relative z-10 space-y-3.5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-zinc-50 border border-zinc-200 text-zinc-600 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-zinc-600" />
            <span>Trainer profile &amp; bio</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight leading-tight text-zinc-900">
            Trainer profile &amp;{' '}
            <span className="text-brand-700">
              professional bio
            </span>
          </h2>
          <p className="text-zinc-600 text-xs sm:text-sm max-w-xl leading-relaxed">
            Update the bio and years of experience shown publicly on the FitLife trainer page.
          </p>
        </div>
      </div>

      <Card className="p-6 sm:p-8 space-y-6 border-zinc-200/80">
        {/* Read-only summary from server */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-zinc-100">
          <div className="flex items-center gap-4">
            <Avatar
              name={profile?.fullName || user?.fullName}
              src={profile?.avatarUrl || user?.avatarUrl}
              role="ROLE_TRAINER"
              size="xl"
            />
            <div className="space-y-1">
              <h3 className="text-lg font-extrabold text-zinc-900">{profile?.fullName || user?.fullName}</h3>
              <p className="text-xs text-zinc-500">{profile?.email || user?.email}</p>
              <div className="flex flex-wrap items-center gap-3 text-xs pt-0.5">
                <span className="inline-flex items-center gap-1 font-semibold text-zinc-700 bg-zinc-50 px-2.5 py-0.5 rounded-full border border-zinc-100">
                  <Award className="w-3.5 h-3.5" /> {profile?.specialty || 'No specialty set'}
                </span>
                <span className="inline-flex items-center gap-1 font-bold text-amber-700">
                  <Star className="w-3.5 h-3.5 fill-current" /> {Number(profile?.rating || 0).toFixed(1)}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/80 text-xs text-zinc-600 flex items-start gap-2.5">
          <Info className="w-4 h-4 text-zinc-500 shrink-0 mt-0.5" />
          <span>
            Name, photo and specialty are synced from your system account / administrator. You can update directly <strong>Years of experience</strong> and <strong>Bio</strong> below.
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Years of experience *"
            type="number"
            min="0"
            max="50"
            value={experienceYears}
            onChange={(e) => setExperienceYears(e.target.value)}
            required
          />

          <div>
            <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5">
              Bio &amp; introduction *
            </label>
            <textarea
              rows={5}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Describe your certifications, achievements and coaching style..."
              required
              className="w-full bg-white text-zinc-800 text-sm rounded-xl border border-zinc-200 p-3.5 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30"
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            isLoading={saving}
            className="w-full shadow-lg"
          >
            <Save className="w-4 h-4" /> Save bio &amp; experience
          </Button>
        </form>
      </Card>
    </div>
  );
};

export default TrainerProfileEditPage;
