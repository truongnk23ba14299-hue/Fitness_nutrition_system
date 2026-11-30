import React, { useId } from 'react';

export const Input = ({
  label,
  labelRight,
  error,
  helperText,
  icon: Icon,
  rightElement,
  id,
  className = '',
  containerClassName = '',
  ...props
}) => {
  const generatedId = useId();
  const inputId = id || generatedId;
  const errorId = `${inputId}-error`;

  return (
    <div className={`w-full ${containerClassName}`}>
      {(label || labelRight) && (
        <div className="flex items-center justify-between gap-2 mb-1.5">
          {label ? (
            <label
              htmlFor={inputId}
              className="block text-[13px] font-medium text-zinc-800"
            >
              {label}
            </label>
          ) : (
            <span />
          )}
          {labelRight && <div className="shrink-0">{labelRight}</div>}
        </div>
      )}
      <div className="relative rounded-[10px] group">
        {Icon && (
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-zinc-500 group-focus-within:text-brand-700 transition-colors">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </div>
        )}
        <input
          id={inputId}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? errorId : undefined}
          className={`w-full bg-white text-zinc-900 placeholder-zinc-400 text-sm rounded-[10px] border transition-all duration-150 outline-none
            ${Icon ? 'pl-10' : 'pl-3.5'} ${rightElement ? 'pr-10' : 'pr-3.5'} h-11
            ${
              error
                ? 'border-red-500 focus:border-red-500 focus:ring-[3px] focus:ring-red-500/15'
                : 'border-zinc-300 hover:border-zinc-400 focus:border-brand-500 focus:ring-[3px] focus:ring-brand-500/20'
            }
            disabled:bg-zinc-50 disabled:text-zinc-400 disabled:cursor-not-allowed
            ${className}
          `}
          {...props}
        />
        {rightElement && (
          <div className="absolute inset-y-0 right-0 pr-2 flex items-center">
            {rightElement}
          </div>
        )}
      </div>
      {error && (
        <p id={errorId} role="alert" className="mt-1.5 text-xs text-red-700 font-medium">
          {error}
        </p>
      )}
      {helperText && !error && (
        <p className="mt-1.5 text-xs text-zinc-500">{helperText}</p>
      )}
    </div>
  );
};

export default Input;
