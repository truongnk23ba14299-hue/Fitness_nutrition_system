import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import Modal from '../components/common/Modal';
import Button from '../components/common/Button';

// Hộp xác nhận thay cho window.confirm.
// Dùng: const confirm = useConfirm(); if (!(await confirm({ title, message, confirmLabel, danger: true }))) return;
const ConfirmContext = createContext(null);

export const ConfirmProvider = ({ children }) => {
  const [state, setState] = useState(null);
  const resolverRef = useRef(null);

  const confirm = useCallback((options) => {
    const opts = typeof options === 'string' ? { message: options } : options || {};
    return new Promise((resolve) => {
      resolverRef.current = resolve;
      setState({
        title: opts.title || 'Confirm action',
        message: opts.message || '',
        confirmLabel: opts.confirmLabel || 'Confirm',
        cancelLabel: opts.cancelLabel || 'Cancel',
        danger: opts.danger ?? /delete|remove|cancel|hide|xóa|hủy|ẩn|gỡ/i.test(opts.message || ''),
      });
    });
  }, []);

  const close = (result) => {
    resolverRef.current?.(result);
    resolverRef.current = null;
    setState(null);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal
        isOpen={Boolean(state)}
        onClose={() => close(false)}
        title={state?.title}
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="secondary" onClick={() => close(false)}>{state?.cancelLabel}</Button>
            <Button variant={state?.danger ? 'danger' : 'primary'} onClick={() => close(true)}>
              {state?.confirmLabel}
            </Button>
          </>
        }
      >
        <div className="flex gap-3">
          {state?.danger && (
            <div className="w-10 h-10 rounded-full bg-red-50 text-red-600 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            </div>
          )}
          <p className="text-sm text-zinc-700 leading-relaxed">{state?.message}</p>
        </div>
      </Modal>
    </ConfirmContext.Provider>
  );
};

export const useConfirm = () => {
  const ctx = useContext(ConfirmContext);
  if (!ctx) {
    // Ngoài provider: rơi về hộp thoại của trình duyệt để không làm hỏng luồng
    return async (opts) => window.confirm(typeof opts === 'string' ? opts : opts?.message || '');
  }
  return ctx;
};

export default ConfirmContext;
