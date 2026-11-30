import React, { useState, useEffect } from 'react';
import { Ticket, CheckCircle2, X, Sparkles } from 'lucide-react';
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

  return (
    <div className="p-4 rounded-2xl bg-zinc-50/90 border border-zinc-200/90 space-y-3">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-zinc-800 uppercase tracking-wider">
          <Ticket className="w-4 h-4 text-brand-600" /> Discount code / voucher
        </span>
        {available.length > 0 && (
          <span className="text-xs font-semibold text-brand-700">
            {available.length} codes available
          </span>
        )}
      </div>

      {appliedResult?.valid ? (
        <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-green-50 border border-green-200">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-brand-500 text-ink flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-extrabold text-zinc-900">{appliedResult.voucher.code}</span>
                <span className="px-2 py-0.5 rounded-full bg-white text-zinc-900 border border-green-200 text-xs font-extrabold">
                  -{formatPrice(appliedResult.discountAmount)}
                </span>
              </div>
              <p className="text-xs text-brand-700 truncate">{appliedResult.voucher.title}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setCode('');
              onClear?.();
            }}
            className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-600 hover:bg-white transition-colors cursor-pointer shrink-0"
            title="Remove discount code"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <>
          <div className="flex gap-2">
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="Enter a discount code (optional)"
              className="flex-1 bg-white text-zinc-900 placeholder-zinc-400 text-xs font-semibold uppercase px-3.5 py-2.5 rounded-xl border border-zinc-200 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30"
            />
            <button
              type="button"
              disabled={checking}
              onClick={() => handleApplyCode(code)}
              className="px-4 py-2.5 rounded-xl bg-brand-500 text-ink text-xs font-bold shadow-2xs cursor-pointer shrink-0 disabled:opacity-50"
            >
              {checking ? 'Checking...' : 'Apply'}
            </button>
          </div>

          {available.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="text-xs text-zinc-500 flex items-center gap-1 mr-0.5">
                <Sparkles className="w-3 h-3 text-amber-500" /> Quick pick:
              </span>
              {available.slice(0, 6).map((v) => {
                const eligible = subtotal >= (Number(v.minOrderValue) || 0);
                const leftCount =
                  v.quantity != null ? Math.max(0, Number(v.quantity) - Number(v.usedCount ?? 0)) : null;
                return (
                  <button
                    key={v.code}
                    type="button"
                    onClick={() => handleApplyCode(v.code)}
                    title={`${v.title} (Min. order ${formatPrice(v.minOrderValue)}${
                      leftCount !== null ? ` ·  ${leftCount} uses left` : ''
                    })`}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                      eligible
                        ? 'bg-white text-green-700 border-green-300 hover:bg-green-50'
                        : 'bg-zinc-100 text-zinc-600 border-zinc-200'
                    }`}
                  >
                    {v.code}
                    {v.discountType === 'PERCENT'
                      ? ` (-${v.discountValue}%)`
                      : ` (-${Math.round(v.discountValue / 1000)}K)`}
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default VoucherInput;
