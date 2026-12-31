import React, { useState, useEffect } from 'react';
import { Ticket, CheckCircle2, ChevronDown } from 'lucide-react';
import { voucherService } from '../../services/voucherService';
import { useToast } from '../../context/ToastContext';

export const VoucherInput = ({
  subtotal = 0,
  scope = 'ALL',
  appliedResult = null,
  onApply,
  onClear,
}) => {
  const { showToast } = useToast();
  const [code, setCode] = useState('');
  const [available, setAvailable] = useState([]);
  const [checking, setChecking] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let active = true;
    voucherService
      .getAvailableVouchers(scope)
      .then((list) => {
        if (!active) return;
        const usable = (Array.isArray(list) ? list : []).filter(
          (v) =>
            (v.active ?? v.isActive) &&
            (v.quantity == null || Number(v.usedCount ?? 0) < Number(v.quantity))
        );
        setAvailable(usable);
      })
      .catch(() => {
        if (active) setAvailable([]);
      });
    return () => {
      active = false;
    };
  }, [scope]);

  // Tự kiểm tra lại mức giảm với Backend khi giỏ hàng / gói tập thay đổi giá trị hoặc scope
  useEffect(() => {
    if (!appliedResult?.voucher?.code) return;
    voucherService.validateVoucher(appliedResult.voucher.code, subtotal, scope).then((res) => {
      if (res.valid) {
        if (Number(res.discountAmount) !== Number(appliedResult.discountAmount)) {
          onApply?.(res);
        }
      } else {
        onClear?.();
        showToast(res.message, 'warning');
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtotal, scope]);

  const handleApplyCode = async (targetCode) => {
    const inputCode = String(targetCode ?? code).trim().toUpperCase();
    if (!inputCode) {
      showToast('Enter or choose a discount code.', 'warning');
      return;
    }
    setChecking(true);
    try {
      const result = await voucherService.validateVoucher(inputCode, subtotal, scope);
      if (result.valid) {
        setCode(inputCode);
        setOpen(false);
        onApply?.(result);
        showToast(result.message, 'success');
      } else {
        showToast(result.message, 'warning');
      }
    } finally {
      setChecking(false);
    }
  };

  const formatPrice = (val) =>
    new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'VND' }).format(val || 0);

  if (appliedResult?.valid) {
    return (
      <div className="flex items-center gap-3 px-4 py-3 rounded-xl border border-green-200 bg-green-50">
        <CheckCircle2 className="w-5 h-5 text-green-700 shrink-0" aria-hidden="true" />
        <p className="min-w-0 flex-1 text-sm text-zinc-900">
          <span className="font-bold">{appliedResult.voucher.code}</span>
          <span className="text-green-800"> · You save {formatPrice(appliedResult.discountAmount)}</span>
        </p>
        <button
          type="button"
          onClick={() => {
            setCode('');
            onClear?.();
          }}
          className="shrink-0 text-xs font-semibold text-zinc-600 hover:text-rose-600 cursor-pointer"
        >
          Remove
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-zinc-200 bg-white">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left cursor-pointer hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        <Ticket className="w-5 h-5 text-brand-600 shrink-0" aria-hidden="true" />
        <span className="flex-1 text-sm font-semibold text-zinc-900">Add voucher</span>
        {available.length > 0 && <span className="text-xs text-zinc-500">{available.length} available</span>}
        <ChevronDown
          className={`w-4 h-4 text-zinc-400 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="px-4 pb-3 pt-1 space-y-2">
          <div className="flex gap-2">
            <input
              type="text"
              aria-label="Voucher code"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              onKeyDown={(e) => {
                // Enter áp mã, không để form thanh toán bên ngoài bị submit
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleApplyCode(code);
                }
              }}
              placeholder="Enter code"
              className="flex-1 min-w-0 bg-white text-zinc-900 placeholder-zinc-400 text-sm font-semibold uppercase placeholder:normal-case placeholder:font-normal px-3.5 py-2 rounded-lg border border-zinc-200 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30"
            />
            <button
              type="button"
              disabled={checking}
              onClick={() => handleApplyCode(code)}
              className="shrink-0 px-4 py-2 rounded-lg border border-zinc-300 text-sm font-semibold text-zinc-800 hover:border-brand-500 hover:text-brand-700 cursor-pointer disabled:opacity-50"
            >
              {checking ? 'Checking...' : 'Apply'}
            </button>
          </div>

          {available.length > 0 && (
            <ul className="divide-y divide-zinc-100 max-h-64 overflow-y-auto">
              {available.map((v) => {
                const shortfall = (Number(v.minOrderValue) || 0) - subtotal;
                const eligible = shortfall <= 0;
                return (
                  <li key={v.code} className="flex items-center gap-3 py-2.5">
                    <span
                      className={`w-16 shrink-0 text-center rounded-md py-1 text-xs font-bold ${
                        eligible ? 'bg-brand-50 text-brand-700' : 'bg-zinc-100 text-zinc-500'
                      }`}
                    >
                      {v.discountType === 'PERCENT'
                        ? `-${v.discountValue}%`
                        : `-${Math.round(v.discountValue / 1000)}K`}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className={`text-sm font-semibold ${eligible ? 'text-zinc-900' : 'text-zinc-500'}`}>
                        {v.code}
                      </p>
                      <p className="text-xs text-zinc-500 truncate">
                        {eligible ? v.title : `Add ${formatPrice(shortfall)} more to use`}
                      </p>
                    </div>
                    {eligible && (
                      <button
                        type="button"
                        disabled={checking}
                        onClick={() => handleApplyCode(v.code)}
                        className="shrink-0 text-sm font-semibold text-brand-700 hover:underline cursor-pointer disabled:opacity-50"
                      >
                        Use
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};

export default VoucherInput;
