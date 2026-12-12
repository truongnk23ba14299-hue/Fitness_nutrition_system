import React from 'react';

const STATUS_LABELS = {
  PENDING_PAYMENT: 'Awaiting payment',
  AWAITING_PAYMENT: 'Awaiting payment',
  PAID: 'Paid',
  UNPAID: 'Unpaid',
  REFUNDED: 'Refunded',
  NO_PACKAGE: 'No package',
  ACTIVE: 'Active',
  CONFIRMED: 'Confirmed',
  PENDING: 'Pending',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  EXPIRED: 'Expired',
  BOOKED: 'Booked',
  PARTIAL: 'Partial',
  FULL: 'Full',
  PAST: 'Passed',
  NO_SHOW: 'No-show',
  REJECTED: 'Rejected',
  SHIPPING: 'Shipping',
  DELIVERED: 'Delivered',
  FAILED: 'Failed',
  ROLE_ADMIN: 'Admin',
  ROLE_STAFF: 'Staff',
  ROLE_TRAINER: 'Trainer',
  ROLE_CLIENT: 'Client',
};

// Bảng trạng thái → tông màu. Thêm trạng thái mới ở đây thay vì viết thêm if/else.
const STATUS_TONE = {
  ACTIVE: 'success', COMPLETED: 'success', CONFIRMED: 'success', PAID: 'success',
  AVAILABLE: 'success', VALID: 'success', 'HOẠT ĐỘNG': 'success',
  PENDING: 'warning', PENDING_PAYMENT: 'warning', AWAITING_PAYMENT: 'warning',
  UNPAID: 'warning', 'CHỜ DUYỆT': 'warning', PARTIAL: 'warning',
  BOOKED: 'info', SHIPPING: 'info', DELIVERED: 'info', ROLE_STAFF: 'info',
  FAILED: 'danger', REJECTED: 'danger', LOCKED: 'danger', NO_SHOW: 'danger', BLOCKED: 'danger', FULL: 'danger',
  CANCELLED: 'neutral', EXPIRED: 'neutral', REFUNDED: 'neutral', NO_PACKAGE: 'neutral', PAST: 'neutral',
  'HẾT HẠN': 'neutral', 'ĐÃ HỦY': 'neutral', ROLE_CLIENT: 'neutral',
  ROLE_ADMIN: 'dark', 'QUẢN TRỊ': 'dark',
  ROLE_TRAINER: 'brand', PT: 'brand', VIP: 'brand', HOT: 'brand', BEST_SELLER: 'brand', POPULAR: 'brand',
};

const TONES = {
  success: { pill: 'bg-green-50 text-green-800 border-green-200', dot: 'bg-green-600' },
  warning: { pill: 'bg-amber-50 text-amber-800 border-amber-200', dot: 'bg-amber-500' },
  danger: { pill: 'bg-red-50 text-red-700 border-red-200', dot: 'bg-red-600' },
  info: { pill: 'bg-sky-50 text-sky-800 border-sky-200', dot: 'bg-sky-600' },
  brand: { pill: 'bg-brand-50 text-brand-800 border-brand-200', dot: 'bg-brand-500' },
  dark: { pill: 'bg-ink text-white border-ink', dot: 'bg-brand-500' },
  neutral: { pill: 'bg-zinc-100 text-zinc-700 border-zinc-200', dot: 'bg-zinc-400' },
};

const DOT_BY_DEFAULT = new Set(['ACTIVE', 'CONFIRMED', 'PAID', 'PENDING_PAYMENT']);

export const Badge = ({ status, tone, children, size = 'sm', dot = false, className = '' }) => {
  const upper = String(status || '').toUpperCase();
  // Trang cũ hay truyền chính mã trạng thái làm children; khi đó hiển thị nhãn tiếng Việt
  const text = children === undefined || children === null || children === status ? STATUS_LABELS[upper] || status : children;
  const t = TONES[tone || STATUS_TONE[upper] || 'neutral'] || TONES.neutral;
  const sizeStyles = size === 'sm' ? 'px-2 py-0.5 text-xs font-medium' : 'px-2.5 py-1 text-xs font-semibold';

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border whitespace-nowrap ${sizeStyles} ${t.pill} ${className}`}>
      {(dot || DOT_BY_DEFAULT.has(upper)) && <span className={`w-1.5 h-1.5 rounded-full ${t.dot}`} aria-hidden="true" />}
      {text}
    </span>
  );
};

export default Badge;
