import React, { useState, useEffect } from 'react';
import { useParams, useLocation, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Sparkles,
  Film,
  Dumbbell,
  ShieldCheck,
  Youtube,
  ExternalLink,
} from 'lucide-react';
import { equipmentService } from '../../services/equipmentService';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Spinner from '../../components/common/Spinner';
import ExerciseVideo from '../../components/common/ExerciseVideo';
import { parseWorkoutSteps, getExerciseVideoInfo } from '../../utils/workoutHelper';
import { parseVideoUrl, buildYouTubeSearchUrl } from '../../utils/videoUtils';

export const EquipmentDetailPage = () => {
  const { id } = useParams();
  const location = useLocation();

  const [item, setItem] = useState(() => location.state?.equipment || null);
  const [loading, setLoading] = useState(() => !location.state?.equipment);

  useEffect(() => {
    let active = true;
    if (!item || String(item.id) !== String(id)) {
      setLoading(true);
    }

    equipmentService
      .getEquipmentById(id)
      .then((detail) => {
        if (!active || !detail) return;
        setItem((prev) => ({ ...(prev && String(prev.id) === String(id) ? prev : {}), ...detail }));
      })
      .catch((err) => {
        console.error('Error fetching equipment detail:', err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  if (loading && !item) {
    return (
      <div className="py-24 flex justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!item) {
    return (
      <div className="max-w-3xl mx-auto py-20 px-4 text-center space-y-4">
        <p className="text-zinc-500">Equipment not found.</p>
        <Link to="/equipments">
          <Button variant="secondary">Back to equipment library</Button>
        </Link>
      </div>
    );
  }

  const steps = parseWorkoutSteps(item.workoutGuide);
  const videoInfo = getExerciseVideoInfo(item);
  const video = parseVideoUrl(item.videoUrl);
  const hasVideo = !!video;

  return (
    <div className="bg-zinc-50/90 py-8 md:py-12 min-h-screen border-b border-zinc-200/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <Link
          to="/equipments"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-zinc-200/90 shadow-2xs text-xs font-semibold text-zinc-700 hover:text-brand-700 hover:border-green-300 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to equipment library
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Photo + Video + Breathing & Safety */}
          <div className="lg:col-span-5 space-y-6">
            <div className="relative rounded-3xl overflow-hidden bg-zinc-900 border-2 border-zinc-200/90 ring-4 ring-white shadow-elevated group">
              {item.imageUrl ? (
                <img
                  src={item.imageUrl}
                  alt={item.name}
                  decoding="async"
                  className="w-full h-64 sm:h-72 object-cover transition-transform duration-500 group-hover:scale-105"
                />
              ) : (
                <div className="w-full h-64 sm:h-72 flex items-center justify-center text-zinc-400">
                  <Dumbbell className="w-12 h-12" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex items-end p-5">
                <div className="text-white space-y-1">
                  <span className="text-xs font-semibold text-brand-400 uppercase tracking-wider block">
                    {item.brand || 'FitLife'} • Proper-form training equipment
                  </span>
                  <h1 className="text-xl sm:text-2xl font-extrabold leading-tight text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.4)]">
                    {item.name}
                  </h1>
                </div>
              </div>
            </div>

            {/* Tutorial Video */}
            <div className="bg-white rounded-3xl border border-zinc-200/95 shadow-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-zinc-900 flex items-center gap-2">
                  <Film className="w-4 h-4 text-brand-600" />
                  <span>Tutorial video</span>
                </h2>
                {hasVideo && (
                  <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                    {video.type === 'youtube' ? 'YouTube' : video.type === 'vimeo' ? 'Vimeo' : 'Video file'}
                  </span>
                )}
              </div>

              <ExerciseVideo url={item.videoUrl} name={item.name} />

              {hasVideo && (
                <div className="flex justify-end">
                  <a
                    href={buildYouTubeSearchUrl(item.name)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-brand-700 transition-colors"
                  >
                    <Youtube className="w-3.5 h-3.5" />
                    <span>Find more reference videos on YouTube</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}
            </div>

            {/* Breathing & Injury Prevention */}
            <div className="grid grid-cols-1 gap-3.5">
              <div className="p-4 rounded-2xl bg-green-50/70 border border-green-200/80 space-y-1.5">
                <div className="flex items-center gap-2 text-brand-700 font-bold text-xs">
                  <Sparkles className="w-4 h-4 text-brand-600 shrink-0" />
                  <span>Breathing technique</span>
                </div>
                <p className="text-xs text-brand-700 leading-relaxed">{videoInfo.breathing}</p>
              </div>

              <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/80 space-y-1.5">
                <div className="flex items-center gap-2 text-amber-900 font-bold text-xs">
                  <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Injury prevention tips</span>
                </div>
                <ul className="text-xs text-amber-950/80 space-y-1 leading-relaxed list-disc list-inside">
                  {videoInfo.keyTips.slice(0, 3).map((tip, idx) => (
                    <li key={idx}>{tip}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Right Column: Meta + Step-by-step technique */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white rounded-3xl border border-zinc-200/95 shadow-elevated overflow-hidden">
              <div className="h-1.5 w-full bg-brand-500" />
              <div className="p-6 sm:p-8 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2.5 pb-4 border-b border-zinc-100">
                  <div className="flex flex-wrap items-center gap-2">
                    {item.brand && <Badge size="md">{item.brand}</Badge>}
                    <Badge size="md" status="ACTIVE">
                      {item.targetMuscle || 'Full body'}
                    </Badge>
                  </div>
                  <span className="text-xs text-zinc-500 font-medium">
                    Commercial-grade equipment
                  </span>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-extrabold text-zinc-900 flex items-center gap-2">
                      <Dumbbell className="w-4 h-4 text-brand-600" />
                      <span>Step-by-step technique:</span>
                    </h2>
                    <span className="text-xs font-semibold text-zinc-500">
                      {loading ? 'Loading...' : `${steps.length} steps`}
                    </span>
                  </div>

                  <div className="space-y-3">
                    {steps.map((step) => (
                      <div
                        key={step.stepNumber}
                        className="p-4 rounded-2xl bg-zinc-50 hover:bg-green-50/30 border border-zinc-200/80 hover:border-green-300 transition-all flex items-start gap-3.5"
                      >
                        <div className="w-8 h-8 rounded-xl bg-brand-500 text-ink font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs mt-0.5">
                          {step.stepNumber}
                        </div>
                        <div className="space-y-1 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm font-bold text-zinc-900">{step.title}</h3>
                            <span className="text-xs font-semibold text-brand-700 uppercase shrink-0">
                              Step {step.stepNumber}
                            </span>
                          </div>
                          <p className="text-xs sm:text-sm text-zinc-700 leading-relaxed">
                            {step.content}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EquipmentDetailPage;