import React, { useRef } from 'react';
import {
  Play,
  Sparkles,
  Film,
  Dumbbell,
  ShieldCheck,
  Youtube,
  ExternalLink,
} from 'lucide-react';
import Modal from './Modal';
import Badge from './Badge';
import Button from './Button';
import ExerciseVideo from './ExerciseVideo';
import { parseWorkoutSteps, getExerciseVideoInfo } from '../../utils/workoutHelper';
import { parseVideoUrl, buildYouTubeSearchUrl } from '../../utils/videoUtils';

export const ExerciseDetailModal = ({
  isOpen,
  onClose,
  item,
  loading = false,
}) => {
  const videoSectionRef = useRef(null);

  if (!item) return null;

  const steps = parseWorkoutSteps(item.workoutGuide);
  const videoInfo = getExerciseVideoInfo(item);
  const video = parseVideoUrl(item.videoUrl);
  const hasVideo = !!video;

  const scrollToVideo = () => {
    videoSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={item.name}
      maxWidth="max-w-3xl"
    >
      <div className="space-y-6">

        {/* Top Badges & Meta */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2 border-b border-zinc-100">
          <div className="flex flex-wrap items-center gap-2">
            {item.brand && <Badge size="md">{item.brand}</Badge>}
            <Badge size="md" status="ACTIVE">
              {item.targetMuscle || 'Full body'}
            </Badge>
            <span className="text-xs text-zinc-500 font-medium">
              Commercial-grade equipment
            </span>
          </div>

          <button
            type="button"
            onClick={scrollToVideo}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
              hasVideo
                ? 'bg-brand-500 text-ink hover:bg-brand-600 shadow-2xs'
                : 'bg-zinc-100 text-zinc-600 hover:text-zinc-900'
            }`}
          >
            <Film className="w-3.5 h-3.5" />
            <span>{hasVideo ? 'Watch tutorial' : 'Tutorial video'}</span>
          </button>
        </div>

        {/* 1. PHOTO HERO */}
        <div className="relative rounded-2xl overflow-hidden bg-zinc-100 max-h-56 sm:max-h-72 border border-zinc-200/80 shadow-2xs group">
          <img
            src={item.imageUrl}
            alt={item.name}
            className="w-full h-52 sm:h-72 object-cover transition-transform duration-500 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex items-end p-4 sm:p-5">
            <div className="text-white space-y-1">
              <span className="text-xs sm:text-xs font-semibold text-green-700 uppercase tracking-wider block">
                {item.brand} • Proper-form training equipment
              </span>
              <h3 className="text-base sm:text-xl font-bold leading-tight text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.4)]">
                {item.name}
              </h3>
            </div>
          </div>

          {hasVideo && (
            <button
              type="button"
              onClick={scrollToVideo}
              className="absolute top-4 right-4 bg-zinc-950/80 hover:bg-brand-600 text-white text-xs font-semibold px-3 py-1.5 rounded-full backdrop-blur-md border border-white/20 shadow-md flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Watch tutorial</span>
            </button>
          )}
        </div>

        {/* 2. STRUCTURED STEPS */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
              <Dumbbell className="w-4 h-4 text-brand-600" />
              <span>Step-by-step technique:</span>
            </h4>
            <span className="text-xs text-zinc-500">
              {loading ? 'Loading...' : `${steps.length} steps`}
            </span>
          </div>

          <div className="space-y-2.5">
            {steps.map((step) => (
              <div
                key={step.stepNumber}
                className="p-3.5 rounded-xl bg-zinc-50 hover:bg-green-50/30 border border-zinc-200/80 hover:border-green-300 transition-all flex items-start gap-3.5"
              >
                <div className="w-7 h-7 rounded-lg bg-brand-500 text-ink font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs mt-0.5">
                  {step.stepNumber}
                </div>
                <div className="space-y-0.5 flex-1">
                  <div className="flex items-center justify-between">
                    <h5 className="text-xs font-bold text-zinc-900">
                      {step.title}
                    </h5>
                    <span className="text-xs font-semibold text-brand-700 uppercase">
                      Step {step.stepNumber}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-700 leading-relaxed">
                    {step.content}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 3. VIDEO HƯỚNG DẪN */}
        <div ref={videoSectionRef} className="space-y-3 scroll-mt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
              <Film className="w-4 h-4 text-brand-600" />
              <span>Tutorial video</span>
            </h4>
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

        {/* 4. BREATHING & SAFETY CHECKLIST CARDS */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
          {/* Nhịp thở */}
          <div className="p-3.5 rounded-xl bg-green-50/60 border border-green-200/80 space-y-1.5">
            <div className="flex items-center gap-2 text-brand-700 font-bold text-xs">
              <Sparkles className="w-4 h-4 text-brand-600 shrink-0" />
              <span>Breathing technique</span>
            </div>
            <p className="text-xs text-brand-700 leading-relaxed">
              {videoInfo.breathing}
            </p>
          </div>

          {/* Lưu ý an toàn */}
          <div className="p-3.5 rounded-xl bg-amber-50/60 border border-amber-200/80 space-y-1.5">
            <div className="flex items-center gap-2 text-amber-900 font-bold text-xs">
              <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Injury prevention tips</span>
            </div>
            <ul className="text-xs text-amber-950/80 space-y-1 leading-relaxed list-disc list-inside">
              {videoInfo.keyTips.slice(0, 2).map((tip, idx) => (
                <li key={idx} className="line-clamp-2">{tip}</li>
              ))}
            </ul>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="pt-3 border-t border-zinc-100 flex items-center justify-end gap-3">
          <Button variant="primary" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>

      </div>
    </Modal>
  );
};

export default ExerciseDetailModal;
