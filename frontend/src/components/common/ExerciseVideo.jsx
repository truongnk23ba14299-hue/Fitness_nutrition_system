import React, { useState, useEffect } from 'react';
import { PlayCircle, Youtube, VideoOff, ExternalLink } from 'lucide-react';
import { parseVideoUrl, buildYouTubeSearchUrl } from '../../utils/videoUtils';

/**
 * Responsive 16:9 exercise tutorial video player.
 * - YouTube / Vimeo → iframe embed
 * - .mp4 / .webm / .ogg → native <video controls>
 * - Missing / invalid URL → placeholder + YouTube search button
 */
export const ExerciseVideo = ({ url, name = '', title, className = '', showSearchLink = true }) => {
  const [fileError, setFileError] = useState(false);
  const video = parseVideoUrl(url);

  // Reset error state whenever a different video is provided
  useEffect(() => {
    setFileError(false);
  }, [url]);
  const searchUrl = buildYouTubeSearchUrl(name);
  const frameTitle = title || (name ? `Tutorial video ${name}` : 'Exercise tutorial video');

  if (!video || (video.type === 'file' && fileError)) {
    const brokenFile = video && fileError;
    return (
      <div className={`relative w-full aspect-video rounded-2xl border border-dashed border-zinc-300 bg-zinc-50 flex flex-col items-center justify-center gap-3 p-6 text-center ${className}`}>
        <div className="w-12 h-12 rounded-2xl bg-white border border-zinc-200 shadow-2xs flex items-center justify-center">
          <VideoOff className="w-5 h-5 text-zinc-400" />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-semibold text-zinc-800">
            {brokenFile ? 'This video can’t be played' : 'This exercise has no tutorial video yet'}
          </p>
          <p className="text-xs text-zinc-500 max-w-sm">
            {brokenFile
              ? 'The video file is missing or your browser doesn’t support this format.'
              : 'You can look up technique videos on YouTube.'}
          </p>
        </div>
        {showSearchLink && (
          <a
            href={searchUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-2xs transition-colors"
          >
            <Youtube className="w-4 h-4" />
            <span>Search on YouTube</span>
            <ExternalLink className="w-3.5 h-3.5 opacity-80" />
          </a>
        )}
      </div>
    );
  }

  return (
    <div className={`relative w-full aspect-video rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-200 shadow-2xs ${className}`}>
      {video.type === 'file' ? (
        <video
          key={video.embedUrl}
          src={video.embedUrl}
          controls
          playsInline
          preload="metadata"
          onError={() => setFileError(true)}
          className="absolute inset-0 w-full h-full object-contain bg-black"
        >
          Your browser doesn’t support video playback.
        </video>
      ) : (
        <iframe
          key={video.embedUrl}
          src={video.embedUrl}
          title={frameTitle}
          loading="lazy"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
          className="absolute inset-0 w-full h-full border-0"
        />
      )}
    </div>
  );
};

/** Small "Has video" badge, rendered only when the URL is playable */
export const VideoBadge = ({ url, className = '' }) => {
  if (!parseVideoUrl(url)) return null;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-brand-500 text-ink text-xs font-bold shadow-xs ${className}`}>
      <PlayCircle className="w-3 h-3" />
      Has video
    </span>
  );
};

export default ExerciseVideo;
