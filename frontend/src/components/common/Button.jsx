import React from 'react';
import { Loader2 } from 'lucide-react';

// 5 kiểu nút chính. Các tên cũ được giữ làm bí danh để trang cũ không vỡ.
const VARIANTS = {
  primary: 'bg-brand-500 hover:bg-brand-600 text-ink font-semibold shadow-2xs',
  dark: 'bg-ink hover:bg-ink-700 text-white font-semibold shadow-2xs',
  secondary: 'bg-white hover:bg-zinc-50 text-zinc-900 border border-zinc-300 hover:border-zinc-400',
  ghost: 'bg-transparent hover:bg-zinc-100 text-zinc-700 hover:text-zinc-900',
  danger: 'bg-red-600 hover:bg-red-700 text-white font-semibold shadow-2xs',
  // Nút sáng đặt trên nền tối
  light: 'bg-white hover:bg-zinc-100 text-ink font-semibold',
};

const ALIASES = {
  emerald: 'primary',
  outline: 'secondary',
  white: 'light',
  secondaryDark: 'dark',
  outlineLight: 'dark',
};

const SIZES = {
  sm: 'h-9 px-3 text-xs gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
  lg: 'h-11 px-5 text-sm gap-2',
};

export const Button = ({
  children,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  disabled = false,
  className = '',
  icon: Icon,
  type = 'button',
  onClick,
  ...props
}) => {
  const key = ALIASES[variant] || variant;
  const variantClass = VARIANTS[key] || VARIANTS.primary;
  const iconClass = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';

  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      onClick={onClick}
      className={`inline-flex items-center justify-center rounded-[10px] font-medium whitespace-nowrap transition-colors duration-150 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed select-none cursor-pointer ${SIZES[size] || SIZES.md} ${variantClass} ${className}`}
      {...props}
    >
      {isLoading ? (
        <Loader2 className={`${iconClass} animate-spin`} aria-hidden="true" />
      ) : Icon ? (
        <Icon className={iconClass} aria-hidden="true" />
      ) : null}
      {children}
    </button>
  );
};

export default Button;
