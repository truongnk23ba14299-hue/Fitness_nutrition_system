import React from 'react';

// Đầu trang portal: dòng phụ + tiêu đề + nút hành động. Thay cho banner màu tối.
// Topbar đã có <h1>, nên tiêu đề ở đây là <h2>.
export const PageHeader = ({ eyebrow, title, description, actions, className = '' }) => (
  <div className={`flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between mb-5 ${className}`}>
    <div className="min-w-0">
      {eyebrow && <p className="text-xs font-medium text-zinc-500 mb-1">{eyebrow}</p>}
      <h2 className="text-xl sm:text-2xl font-semibold text-zinc-900 tracking-tight">{title}</h2>
      {description && <p className="text-sm text-zinc-600 mt-1 max-w-2xl">{description}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
  </div>
);

export default PageHeader;
