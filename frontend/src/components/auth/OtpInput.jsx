import React, { useEffect, useRef } from 'react';

/**
 * 6-box numeric OTP input supporting auto-advance, Backspace navigation,
 * arrow keys, and pasting a 6-digit code directly from email.
 */
export const OtpInput = ({
  value = '',
  onChange,
  disabled = false,
  error = '',
  autoFocus = true,
}) => {
  const inputRefs = useRef([]);
  const digits = Array.from({ length: 6 }, (_, idx) => value[idx] || '');

  useEffect(() => {
    if (autoFocus && !disabled) {
      inputRefs.current[0]?.focus();
    }
  }, [autoFocus, disabled]);

  const focusBox = (index) => {
    if (index >= 0 && index < 6) {
      inputRefs.current[index]?.focus();
      inputRefs.current[index]?.select?.();
    }
  };

  const commitDigits = (nextDigits) => {
    onChange?.(nextDigits.join('').slice(0, 6));
  };

  const handleChange = (index, raw) => {
    const cleaned = raw.replace(/\D/g, '');
    if (!cleaned) {
      const next = [...digits];
      next[index] = '';
      commitDigits(next);
      return;
    }

    if (cleaned.length > 1) {
      const next = [...digits];
      for (let i = 0; i < cleaned.length && index + i < 6; i++) {
        next[index + i] = cleaned[i];
      }
      commitDigits(next);
      focusBox(Math.min(index + cleaned.length, 5));
      return;
    }

    const next = [...digits];
    next[index] = cleaned;
    commitDigits(next);
    if (index < 5) {
      focusBox(index + 1);
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace') {
      if (digits[index]) {
        const next = [...digits];
        next[index] = '';
        commitDigits(next);
      } else if (index > 0) {
        const next = [...digits];
        next[index - 1] = '';
        commitDigits(next);
        focusBox(index - 1);
      }
      e.preventDefault();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      focusBox(index - 1);
      e.preventDefault();
    } else if (e.key === 'ArrowRight' && index < 5) {
      focusBox(index + 1);
      e.preventDefault();
    }
  };

  const handlePaste = (index, e) => {
    const pasted = (e.clipboardData?.getData('text') || '').replace(/\D/g, '');
    if (!pasted) return;
    e.preventDefault();

    const next = [...digits];
    const startIndex = pasted.length >= 6 ? 0 : index;
    for (let i = 0; i < pasted.length && startIndex + i < 6; i++) {
      next[startIndex + i] = pasted[i];
    }
    commitDigits(next);
    focusBox(Math.min(startIndex + pasted.length, 5));
  };

  return (
    <div>
      <div className="grid grid-cols-6 gap-2 sm:gap-2.5" role="group" aria-label="6-digit verification code">
        {digits.map((digit, idx) => (
          <input
            key={idx}
            ref={(el) => {
              inputRefs.current[idx] = el;
            }}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={6}
            autoComplete={idx === 0 ? 'one-time-code' : 'off'}
            aria-label={`Digit ${idx + 1}`}
            value={digit}
            disabled={disabled}
            onChange={(e) => handleChange(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            onPaste={(e) => handlePaste(idx, e)}
            onFocus={(e) => e.target.select()}
            className={`h-12 w-full rounded-xl border bg-white text-center text-lg font-bold tracking-wider text-zinc-900 outline-none transition-all disabled:bg-zinc-100 disabled:text-zinc-400 ${
              error
                ? 'border-rose-400 focus:border-rose-500 focus:ring-[3px] focus:ring-rose-500/20'
                : 'border-zinc-300 focus:border-brand-500 focus:ring-[3px] focus:ring-brand-500/20'
            }`}
          />
        ))}
      </div>
      {error && (
        <p className="mt-1.5 text-xs font-medium text-rose-600">{error}</p>
      )}
    </div>
  );
};

export default OtpInput;
