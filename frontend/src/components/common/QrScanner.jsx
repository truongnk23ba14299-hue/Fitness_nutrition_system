import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, Loader2, ScanLine, ShieldAlert, VideoOff, Lock } from 'lucide-react';

let cachedJsQR = null;

/**
 * QrScanner – camera QR reader for the front desk.
 * Uses navigator.mediaDevices.getUserMedia (prefers the rear camera) and decodes
 * frames with jsQR on an offscreen canvas. Stops the stream after a successful read
 * and on unmount.
 *
 * Props:
 *  - onScan(text: string): called once per successful read
 *  - autoStart?: boolean (default false)
 *  - className?: string
 */

const ERROR_MESSAGES = {
  insecure: {
    icon: Lock,
    title: 'Your browser blocks the camera on insecure connections',
    detail: 'The camera only works over HTTPS or on localhost. Open the page via https:// or http://localhost, or use the code field / USB scanner below.',
  },
  unsupported: {
    icon: VideoOff,
    title: 'Your browser doesn’t support camera access',
    detail: 'Use a recent Chrome, Edge, Safari or Firefox, or enter the code manually.',
  },
  denied: {
    icon: ShieldAlert,
    title: 'Camera access was denied',
    detail: 'Click the lock / camera icon in the address bar, allow camera access, then click "Turn on camera" again.',
  },
  notfound: {
    icon: CameraOff,
    title: 'No camera found',
    detail: 'This device has no camera or it isn’t connected. Use a USB scanner or enter the code manually.',
  },
  busy: {
    icon: CameraOff,
    title: 'The camera is being used by another app',
    detail: 'Close other apps or tabs using the camera (Zoom, Meet...) and try again.',
  },
  unknown: {
    icon: CameraOff,
    title: 'Couldn’t start the camera',
    detail: 'Something went wrong opening the camera. Try again or enter the code manually.',
  },
};

const mapError = (err) => {
  const name = err?.name || '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') return 'denied';
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') return 'notfound';
  if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') return 'busy';
  return 'unknown';
};

const SCAN_INTERVAL_MS = 120; // ~8 decodes / second is plenty and keeps CPU low
const MAX_DECODE_WIDTH = 640;

export const QrScanner = ({ onScan, autoStart = false, className = '' }) => {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const lastScanRef = useRef(0);
  const mountedRef = useRef(true);
  const onScanRef = useRef(onScan);

  const [state, setState] = useState('idle'); // idle | starting | scanning | error
  const [errorKey, setErrorKey] = useState(null);
  const [lastResult, setLastResult] = useState('');

  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  const stopStream = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.pause?.();
      videoRef.current.srcObject = null;
    }
  }, []);

  const stop = useCallback(() => {
    stopStream();
    if (mountedRef.current) setState('idle');
  }, [stopStream]);

  const tick = useCallback(
    (timestamp) => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || !streamRef.current) return;

      if (timestamp - lastScanRef.current >= SCAN_INTERVAL_MS && video.readyState >= video.HAVE_ENOUGH_DATA) {
        lastScanRef.current = timestamp;
        const vw = video.videoWidth;
        const vh = video.videoHeight;
        if (vw && vh) {
          const scale = Math.min(1, MAX_DECODE_WIDTH / vw);
          const w = Math.round(vw * scale);
          const h = Math.round(vh * scale);
          if (canvas.width !== w) canvas.width = w;
          if (canvas.height !== h) canvas.height = h;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          ctx.drawImage(video, 0, 0, w, h);
          const imageData = ctx.getImageData(0, 0, w, h);
          const code = cachedJsQR
            ? cachedJsQR(imageData.data, w, h, { inversionAttempts: 'attemptBoth' })
            : null;
          if (code && code.data && code.data.trim()) {
            const text = code.data.trim();
            stopStream();
            if (mountedRef.current) {
              setLastResult(text);
              setState('idle');
            }
            try {
              navigator.vibrate?.(80);
            } catch (e) {}
            onScanRef.current?.(text);
            return;
          }
        }
      }
      rafRef.current = requestAnimationFrame(tick);
    },
    [stopStream]
  );

  const start = useCallback(async () => {
    setErrorKey(null);
    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      setErrorKey('insecure');
      setState('error');
      return;
    }
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      setErrorKey(window.isSecureContext === false ? 'insecure' : 'unsupported');
      setState('error');
      return;
    }

    stopStream();
    setState('starting');
    try {
      if (!cachedJsQR) {
        const mod = await import('jsqr');
        cachedJsQR = mod.default || mod;
      }
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
      } catch (err) {
        // Some laptops reject the constraints → retry with any camera
        if (err?.name === 'OverconstrainedError' || err?.name === 'NotFoundError') {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        } else {
          throw err;
        }
      }

      if (!mountedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = stream;
      const video = videoRef.current;
      video.srcObject = stream;
      video.setAttribute('playsinline', 'true');
      video.muted = true;
      await video.play();
      if (!mountedRef.current) return;
      setState('scanning');
      lastScanRef.current = 0;
      rafRef.current = requestAnimationFrame(tick);
    } catch (err) {
      console.warn('QrScanner camera error:', err);
      stopStream();
      if (mountedRef.current) {
        setErrorKey(mapError(err));
        setState('error');
      }
    }
  }, [stopStream, tick]);

  useEffect(() => {
    mountedRef.current = true;
    if (autoStart) start();
    return () => {
      mountedRef.current = false;
      stopStream();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Stop camera when the tab is hidden (saves battery, releases the device)
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && streamRef.current) stop();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [stop]);

  const isActive = state === 'scanning' || state === 'starting';
  const err = errorKey ? ERROR_MESSAGES[errorKey] : null;
  const ErrIcon = err?.icon || CameraOff;

  return (
    <div className={`space-y-3 ${className}`}>
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-zinc-950 border border-zinc-800 shadow-inner">
        <video
          ref={videoRef}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity ${state === 'scanning' ? 'opacity-100' : 'opacity-0'}`}
          muted
          playsInline
        />
        <canvas ref={canvasRef} className="hidden" />

        {/* Scan frame overlay */}
        {state === 'scanning' && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="relative w-3/5 aspect-square max-w-[260px]">
              <span className="absolute -top-0.5 -left-0.5 w-8 h-8 border-t-4 border-l-4 border-brand-500 rounded-tl-xl" />
              <span className="absolute -top-0.5 -right-0.5 w-8 h-8 border-t-4 border-r-4 border-brand-500 rounded-tr-xl" />
              <span className="absolute -bottom-0.5 -left-0.5 w-8 h-8 border-b-4 border-l-4 border-brand-500 rounded-bl-xl" />
              <span className="absolute -bottom-0.5 -right-0.5 w-8 h-8 border-b-4 border-r-4 border-brand-500 rounded-br-xl" />
              <span className="absolute left-2 right-2 top-1/2 h-0.5 bg-brand-500/15 shadow-[0_0_12px_rgba(52,211,153,0.9)] animate-pulse" />
            </div>
            <span className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-black/60 text-white text-xs font-semibold backdrop-blur-sm whitespace-nowrap">
              Hold the member’s QR code inside the frame
            </span>
          </div>
        )}

        {/* Idle / starting / error placeholder */}
        {state !== 'scanning' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-5 gap-2.5">
            {state === 'starting' ? (
              <>
                <Loader2 className="w-9 h-9 text-brand-600 animate-spin" />
                <p className="text-sm font-semibold text-white">Opening camera...</p>
                <p className="text-xs text-zinc-500">Allow camera access if your browser asks.</p>
              </>
            ) : state === 'error' && err ? (
              <>
                <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-400/30 flex items-center justify-center">
                  <ErrIcon className="w-6 h-6 text-rose-300" />
                </div>
                <p className="text-sm font-bold text-white max-w-xs">{err.title}</p>
                <p className="text-xs text-zinc-500 max-w-sm leading-relaxed">{err.detail}</p>
              </>
            ) : (
              <>
                <div className="w-12 h-12 rounded-2xl bg-brand-500/15 border border-brand-500 flex items-center justify-center">
                  <ScanLine className="w-6 h-6 text-brand-300" />
                </div>
                <p className="text-sm font-bold text-white">Camera is off</p>
                <p className="text-xs text-zinc-400 max-w-xs">
                  {lastResult ? (
                    <>
                      Read: <span className="font-mono text-brand-300">{lastResult}</span>. Click "Scan next" to scan another member.
                    </>
                  ) : (
                    'Click "Turn on camera" to scan the QR code on the member’s phone.'
                  )}
                </p>
              </>
            )}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={isActive ? stop : start}
        disabled={state === 'starting'}
        className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all active:scale-[0.98] disabled:opacity-60 disabled:cursor-wait cursor-pointer select-none ${
          isActive
            ? 'bg-zinc-900 hover:bg-zinc-800 text-ink'
            : 'bg-brand-500 hover:bg-brand-600 text-ink shadow-md'
        }`}
      >
        {isActive ? <CameraOff className="w-4 h-4" /> : <Camera className="w-4 h-4" />}
        {isActive ? 'Turn off camera' : state === 'error' ? 'Try again' : lastResult ? 'Scan next' : 'Turn on camera'}
      </button>
    </div>
  );
};

export default QrScanner;
