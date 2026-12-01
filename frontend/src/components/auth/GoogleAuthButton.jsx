import React, { useEffect, useRef, useState } from 'react';
import { GoogleLogin } from '@react-oauth/google';
import { useToast } from '../../context/ToastContext';

export const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();
export const isGoogleOAuthConfigured =
  Boolean(GOOGLE_CLIENT_ID) && !GOOGLE_CLIENT_ID.includes('YOUR_GOOGLE_CLIENT_ID');

const GoogleLogoSvg = () => (
  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
    />
  </svg>
);

/**
 * Renders Google Identity Sign-In / Sign-Up button matching GoogleLoginRequest(idToken)
 * on the backend. Falls back gracefully with a styled button + guidance when
 * VITE_GOOGLE_CLIENT_ID is not yet provided.
 */
export const GoogleAuthButton = ({
  mode = 'login',
  onCredential,
  disabled = false,
}) => {
  const { showToast } = useToast();
  const containerRef = useRef(null);
  const [buttonWidth, setButtonWidth] = useState(360);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const measured = Math.floor(el.getBoundingClientRect().width);
      if (measured > 0) {
        // Google GSI supports button widths up to 400px cleanly
        setButtonWidth(Math.min(Math.max(measured, 240), 400));
      }
    };

    updateWidth();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const label = mode === 'register' ? 'Sign up with Google' : 'Continue with Google';

  if (!isGoogleOAuthConfigured) {
    return (
      <div className="space-y-1.5">
        <button
          type="button"
          disabled={disabled}
          onClick={() =>
            showToast(
              'VITE_GOOGLE_CLIENT_ID is not set in frontend/.env, so the Google popup is disabled.',
              'warning'
            )
          }
          className="w-full h-11 px-4 rounded-xl bg-white hover:bg-zinc-50 text-zinc-800 border border-zinc-200 hover:border-zinc-300 shadow-2xs text-sm font-semibold flex items-center justify-center gap-2.5 transition-all active:scale-[0.99] disabled:opacity-50 cursor-pointer"
        >
          <GoogleLogoSvg />
          <span>{label}</span>
        </button>
        <p className="text-xs text-center text-zinc-500">
          Add <code className="font-mono text-zinc-500">VITE_GOOGLE_CLIENT_ID</code> to{' '}
          <code className="font-mono text-zinc-500">frontend/.env</code> to enable the real Google popup.
        </p>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="w-full flex flex-col items-center">
      <div
        className={`w-full flex justify-center transition-opacity ${
          disabled ? 'opacity-60 pointer-events-none' : ''
        }`}
      >
        <GoogleLogin
          onSuccess={(credentialResponse) => {
            if (!credentialResponse?.credential) {
              showToast('No ID token was received from Google.', 'error');
              return;
            }
            onCredential(credentialResponse.credential);
          }}
          onError={() => {
            showToast('Google sign-in was cancelled or failed.', 'error');
          }}
          theme="outline"
          size="large"
          shape="rectangular"
          text={mode === 'register' ? 'signup_with' : 'continue_with'}
          logo_alignment="center"
          width={String(buttonWidth)}
          locale="vi"
        />
      </div>
    </div>
  );
};

export default GoogleAuthButton;
