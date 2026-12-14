import React, { useRef } from 'react';

// Thanh tab gạch chân dùng chung cho các trang hub của client (Training, Nutrition, Account).
// Tab đang chọn: chữ đậm + gạch cam 2px; trên mobile thiếu chỗ thì vuốt ngang.
export const HubTabs = ({ tabs, value, onChange, label }) => {
  const listRef = useRef(null);

  // Mũi tên trái/phải chuyển tab theo chuẩn ARIA tablist
  const handleKeyDown = (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const idx = tabs.findIndex((t) => t.id === value);
    const step = e.key === 'ArrowRight' ? 1 : -1;
    const next = tabs[(idx + step + tabs.length) % tabs.length];
    onChange(next.id);
    listRef.current?.querySelector(`[data-tab-id="${next.id}"]`)?.focus();
  };

  return (
    <div className="overflow-x-auto">
      <div
        ref={listRef}
        role="tablist"
        aria-label={label}
        className="flex gap-6 sm:gap-8 w-max min-w-full border-b border-zinc-200"
        onKeyDown={handleKeyDown}
      >
        {tabs.map(({ id, label: tabLabel, icon: Icon }) => {
          const active = value === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              data-tab-id={id}
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              onClick={() => onChange(id)}
              className={`relative inline-flex items-center gap-2 py-3 text-sm whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 rounded-sm ${
                active ? 'font-semibold text-zinc-900' : 'font-medium text-zinc-500 hover:text-zinc-900'
              }`}
            >
              {Icon && <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-brand-600' : ''}`} aria-hidden="true" />}
              {tabLabel}
              <span
                className={`absolute inset-x-0 -bottom-px h-0.5 rounded-full transition-colors ${
                  active ? 'bg-brand-500' : 'bg-transparent'
                }`}
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default HubTabs;
