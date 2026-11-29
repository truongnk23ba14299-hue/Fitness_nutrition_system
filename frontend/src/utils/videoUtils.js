/**
 * Video URL helpers for exercise tutorial videos.
 * Supports YouTube (watch, youtu.be, shorts, embed, live, m.youtube.com, nocookie),
 * Vimeo and direct video files (.mp4 / .webm / .ogg).
 */

const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const VIDEO_FILE_RE = /\.(mp4|webm|ogg|ogv)$/i;

const toUrl = (raw) => {
  if (!raw || typeof raw !== 'string') return null;
  let value = raw.trim();
  if (!value) return null;
  // Allow users to paste links without protocol, e.g. "youtu.be/xxxx"
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) {
    if (value.startsWith('//')) value = `https:${value}`;
    else if (/^(www\.|m\.|youtu|vimeo|player\.vimeo)/i.test(value)) value = `https://${value}`;
  }
  try {
    const url = new URL(value);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url;
  } catch {
    return null;
  }
};

/** Parse "1m30s", "90s", "90" → seconds */
const parseStartTime = (t) => {
  if (!t) return 0;
  if (/^\d+$/.test(t)) return Number(t);
  const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(t);
  if (!m) return 0;
  return (Number(m[1] || 0) * 3600) + (Number(m[2] || 0) * 60) + Number(m[3] || 0);
};

/** Extract the 11-character YouTube video id, or null */
export const getYouTubeId = (raw) => {
  const url = toUrl(raw);
  if (!url) return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  const parts = url.pathname.split('/').filter(Boolean);
  let id = null;

  if (host === 'youtu.be') {
    id = parts[0];
  } else if (
    host === 'youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'music.youtube.com' ||
    host === 'youtube-nocookie.com'
  ) {
    if (parts[0] === 'watch') {
      id = url.searchParams.get('v');
    } else if (['shorts', 'embed', 'live', 'v', 'e'].includes(parts[0])) {
      id = parts[1];
    } else if (url.searchParams.get('v')) {
      id = url.searchParams.get('v');
    }
  }

  return id && YOUTUBE_ID_RE.test(id) ? id : null;
};

/**
 * Parse a video URL.
 * @param {string} raw
 * @returns {{ type: 'youtube'|'vimeo'|'file', embedUrl: string } | null}
 */
export const parseVideoUrl = (raw) => {
  const url = toUrl(raw);
  if (!url) return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, '');

  // YouTube
  const ytId = getYouTubeId(url.href);
  if (ytId) {
    const start = parseStartTime(url.searchParams.get('t') || url.searchParams.get('start'));
    const params = new URLSearchParams({ rel: '0', modestbranding: '1' });
    if (start > 0) params.set('start', String(start));
    return {
      type: 'youtube',
      embedUrl: `https://www.youtube-nocookie.com/embed/${ytId}?${params.toString()}`,
    };
  }

  // Vimeo: vimeo.com/123456, vimeo.com/channels/x/123456, player.vimeo.com/video/123456
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const parts = url.pathname.split('/').filter(Boolean);
    const idIndex = parts.findIndex((p) => /^\d+$/.test(p));
    if (idIndex !== -1) {
      const id = parts[idIndex];
      // Unlisted videos carry a privacy hash: vimeo.com/123456/abcdef or ?h=abcdef
      const hash = url.searchParams.get('h') || (parts[idIndex + 1] && /^[a-f0-9]+$/i.test(parts[idIndex + 1]) ? parts[idIndex + 1] : null);
      return {
        type: 'vimeo',
        embedUrl: `https://player.vimeo.com/video/${id}${hash ? `?h=${hash}` : ''}`,
      };
    }
    return null;
  }

  // Direct video file
  if (VIDEO_FILE_RE.test(url.pathname)) {
    return { type: 'file', embedUrl: url.href };
  }

  return null;
};

/** True when the URL can be played by ExerciseVideo */
export const isValidVideoUrl = (raw) => parseVideoUrl(raw) !== null;

/** YouTube search link for an exercise name */
export const buildYouTubeSearchUrl = (name = '') =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(`${name} proper technique guide`.trim())}`;
