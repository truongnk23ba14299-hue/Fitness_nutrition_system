import React from 'react';
import { Link } from 'react-router-dom';

// Thẻ KPI: nhãn nhỏ, số lớn kiểu Barlow Condensed, dòng phụ tùy chọn.
export const StatCard = ({ label, value, unit, hint, hintTone = 'muted', icon: Icon, to, className = '' }) => {
  const hintClass = {
    muted: 'text-zinc-500',
    up: 'text-green-700',
    down: 'text-red-700',
    brand: 'text-brand-700',
  }[hintTone] || 'text-zinc-500';

  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-zinc-600">{label}</p>
        {Icon && <Icon className="w-4 h-4 text-zinc-400 shrink-0" aria-hidden="true" />}
      </div>
      <p className="mt-2 font-display font-bold text-3xl leading-none text-zinc-900 tabular-nums">
        {value}
        {unit && <span className="ml-1 text-base font-semibold text-zinc-500">{unit}</span>}
      </p>
      {hint && <p className={`mt-1.5 text-xs ${hintClass}`}>{hint}</p>}
    </>
  );

  const base = `block bg-white rounded-xl border border-zinc-200 p-4 ${className}`;
  if (to) {
    return (
      <Link to={to} className={`${base} transition-[transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-zinc-300`}>
        {body}
      </Link>
    );
  }
  return <div className={base}>{body}</div>;
};

export default StatCard;
