import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

// Đếm số hộp thoại đang mở để chỉ mở khóa cuộn trang khi hộp cuối cùng đóng
let openModalCount = 0;

const FOCUSABLE = 'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export const Modal = ({
  isOpen,
  onClose,
  title,
  children,
  maxWidth = 'max-w-lg',
  footer,
}) => {
  const titleId = useId();
  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return undefined;
    const previouslyFocused = document.activeElement;
    openModalCount += 1;
    document.documentElement.style.overflow = 'hidden';

    // Đưa focus vào ô đầu tiên trong nội dung; không có thì focus cả hộp thoại
    // (không tự focus nút xác nhận để tránh lỡ tay bấm Enter)
    const panel = panelRef.current;
    const firstField = panel?.querySelector(`[data-modal-body] :is(${FOCUSABLE})`);
    (firstField || panel)?.focus();

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onCloseRef.current?.();
        return;
      }
      // Giữ focus bên trong hộp thoại khi nhấn Tab
      if (e.key === 'Tab' && panel) {
        const list = Array.from(panel.querySelectorAll(FOCUSABLE));
        if (list.length === 0) return;
        const firstEl = list[0];
        const lastEl = list[list.length - 1];
        if (e.shiftKey && document.activeElement === firstEl) {
          e.preventDefault();
          lastEl.focus();
        } else if (!e.shiftKey && document.activeElement === lastEl) {
          e.preventDefault();
          firstEl.focus();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      openModalCount = Math.max(0, openModalCount - 1);
      if (openModalCount === 0) document.documentElement.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
      if (previouslyFocused && typeof previouslyFocused.focus === 'function') previouslyFocused.focus();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="fixed inset-0 bg-ink/60 transition-opacity" onClick={onClose} aria-hidden="true" />

      {/* Bottom-sheet trên điện thoại, hộp thoại giữa màn hình từ sm trở lên */}
      <div className="flex min-h-full items-end sm:items-center justify-center p-0 sm:p-4 text-center">
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={title ? titleId : undefined}
          tabIndex={-1}
          className={`relative w-full ${maxWidth} rounded-t-2xl sm:rounded-xl bg-white text-left shadow-elevated border border-zinc-200 overflow-hidden sm:my-8 outline-none`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 sm:py-4 border-b border-zinc-100">
            <h2 id={titleId} className="text-base font-semibold text-zinc-900 line-clamp-1">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="w-10 h-10 rounded-[10px] flex items-center justify-center text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 transition-colors shrink-0 cursor-pointer"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div data-modal-body className="px-4 sm:px-6 py-4 sm:py-5 max-h-[78dvh] sm:max-h-[75vh] overflow-y-auto">
            {children}
          </div>

          {footer && (
            <div className="flex flex-wrap items-center justify-end gap-2.5 px-4 sm:px-6 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] bg-zinc-50 border-t border-zinc-100">
              {footer}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Modal;
