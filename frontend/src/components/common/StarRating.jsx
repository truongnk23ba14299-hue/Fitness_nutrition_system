import React, { useRef, useState } from 'react';
import { Star } from 'lucide-react';

const SIZE_CLASSES = {
  xs: 'w-3 h-3',
  sm: 'w-3.5 h-3.5',
  md: 'w-5 h-5',
  lg: 'w-7 h-7',
  xl: 'w-9 h-9',
};

export const RATING_LABELS = {
  1: 'Very poor',
  2: 'Poor',
  3: 'Okay',
  4: 'Good',
  5: 'Excellent',
};

/**
 * StarRating
 * - Chế độ hiển thị (mặc định): hỗ trợ số thập phân, ví dụ 4.6 sao.
 * - Chế độ nhập: truyền `onChange` (hoặc `interactive`) để chọn 1–5 sao bằng chuột hoặc phím mũi tên.
 */
export const StarRating = ({
  value = 0,
  onChange,
  interactive = !!onChange,
  max = 5,
  size = 'sm',
  showValue = false,
  className = '',
  label,
  disabled = false,
}) => {
  const [hoverValue, setHoverValue] = useState(0);
  const buttonsRef = useRef([]);
  const iconSize = SIZE_CLASSES[size] || SIZE_CLASSES.sm;
  const numericValue = Math.max(0, Math.min(max, Number(value) || 0));

  /* ------------------------------ Display mode ------------------------------ */
  if (!interactive) {
    const display = Math.round(numericValue * 10) / 10;
    return (
      <span
        className={`inline-flex items-center gap-1 ${className}`}
        role="img"
        aria-label={label || `Rating ${display.toLocaleString('en-GB')} out of ${max} sao`}
      >
        <span className="inline-flex items-center gap-0.5" aria-hidden="true">
          {Array.from({ length: max }, (_, i) => {
            const fill = Math.max(0, Math.min(1, numericValue - i));
            return (
              <span key={i} className={`relative inline-block ${iconSize}`}>
                <Star className={`absolute inset-0 ${iconSize} text-zinc-500`} />
                {fill > 0 && (
                  <span
                    className="absolute inset-0 overflow-hidden"
                    style={{ width: `${fill * 100}%` }}
                  >
                    <Star className={`${iconSize} fill-amber-400 text-amber-700 max-w-none`} />
                  </span>
                )}
              </span>
            );
          })}
        </span>
        {showValue && (
          <span className="text-xs font-bold text-zinc-800 tabular-nums">{display.toFixed(1)}</span>
        )}
      </span>
    );
  }

  /* ------------------------------ Input mode ------------------------------ */
  const current = Math.round(numericValue);
  const active = hoverValue || current;

  const select = (v) => {
    if (disabled || !onChange) return;
    onChange(v);
  };

  const handleKeyDown = (e, starValue) => {
    let next = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next = Math.min(max, (current || 0) + 1);
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next = Math.max(1, (current || starValue) - 1);
    if (e.key === 'Home') next = 1;
    if (e.key === 'End') next = max;
    if (next !== null) {
      e.preventDefault();
      select(next);
      buttonsRef.current[next - 1]?.focus();
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label={label || 'Choose a star rating'}
      className={`inline-flex items-center gap-1 ${className}`}
      onMouseLeave={() => setHoverValue(0)}
    >
      {Array.from({ length: max }, (_, i) => {
        const starValue = i + 1;
        const filled = starValue <= active;
        const isChecked = starValue === current;
        // Roving tabindex: chỉ sao đang chọn (hoặc sao đầu tiên khi chưa chọn) nhận Tab
        const tabIndex = isChecked || (!current && starValue === 1) ? 0 : -1;
        return (
          <button
            key={starValue}
            ref={(el) => (buttonsRef.current[i] = el)}
            type="button"
            role="radio"
            aria-checked={isChecked}
            aria-label={`${starValue} sao – ${RATING_LABELS[starValue] || ''}`.trim()}
            title={`${starValue} sao – ${RATING_LABELS[starValue] || ''}`}
            tabIndex={tabIndex}
            disabled={disabled}
            onClick={() => select(starValue)}
            onMouseEnter={() => !disabled && setHoverValue(starValue)}
            onFocus={() => setHoverValue(0)}
            onKeyDown={(e) => handleKeyDown(e, starValue)}
            className="p-0.5 rounded-lg transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
          >
            <Star
              className={`${iconSize} transition-colors ${
                filled ? 'fill-amber-400 text-amber-700' : 'text-zinc-500'
              }`}
              aria-hidden="true"
            />
          </button>
        );
      })}
    </div>
  );
};

export default StarRating;
