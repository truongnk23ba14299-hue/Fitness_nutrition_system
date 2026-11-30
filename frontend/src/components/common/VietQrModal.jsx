import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Copy,
  Check,
  Clock,
  ShieldCheck,
  CheckCircle2,
  X,
  Building2,
  Sparkles,
  RefreshCw,
  AlertTriangle,
  Ban,
  WifiOff,
} from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';
import { paymentService } from '../../services/paymentService';
import { getApiErrorMessage, isNetworkError } from '../../services/api';
import { formatDateTime } from '../../utils/dateUtils';

const parseDateTimeMs = (val) => {
  if (!val) return null;
  if (Array.isArray(val)) {
    const [y, m = 1, d = 1, hh = 0, mm = 0, ss = 0] = val;
    return new Date(y, m - 1, d, hh, mm, ss).getTime();
  }
  const parsed = new Date(val).getTime();
  return Number.isNaN(parsed) ? null : parsed;
};

const computeRemainingSeconds = (expiresAt) => {
  const expMs = parseDateTimeMs(expiresAt);
  if (!expMs) return 600;
  return Math.max(0, Math.floor((expMs - Date.now()) / 1000));
};

export const VietQrModal = ({
  isOpen,
  onClose,
  payment = null,
  title = 'VietQR bank transfer',
  subtitle = 'Scan the QR code with any banking or e-wallet app (Napas 247)',
  onPaid,
  onCancelled,
  onExpired,
  isAdmin = false,
}) => {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [livePayment, setLivePayment] = useState(payment);
  const [secondsLeft, setSecondsLeft] = useState(() => computeRemainingSeconds(payment?.expiresAt));
  const [copiedField, setCopiedField] = useState('');
  const [checking, setChecking] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(false);
  const terminalNotifiedRef = useRef('');
  // Trạng thái kết nối tới server: 'ok' | 'lost' (chỉ tính lỗi mạng/timeout, không tính lỗi 4xx/5xx)
  const [connection, setConnection] = useState('ok');
  const [serverError, setServerError] = useState('');
  const failCountRef = useRef(0);
  const inFlightRef = useRef(false);

  useEffect(() => {
    setLivePayment(payment);
    setSecondsLeft(computeRemainingSeconds(payment?.expiresAt));
    setImgLoaded(false);
    setImgError(false);
    terminalNotifiedRef.current = '';
    failCountRef.current = 0;
    setConnection('ok');
    setServerError('');
  }, [payment, isOpen]);

  const currentStatus = String(livePayment?.status || 'PENDING').toUpperCase();
  const paymentCode = livePayment?.paymentCode || '';
  const transferContent = (() => {
    try {
      if (livePayment?.qrUrl) {
        const des = new URL(livePayment.qrUrl).searchParams.get('des');
        if (des) return des;
      }
    } catch (_) {
      // Fallback về paymentCode nếu qrUrl không hợp lệ
    }
    return paymentCode;
  })();

  const applyServerStatus = useCallback(
    (latest) => {
      if (!latest) return;
      setLivePayment(latest);
      if (latest.expiresAt) {
        setSecondsLeft(computeRemainingSeconds(latest.expiresAt));
      }
      const nextStatus = String(latest.status || '').toUpperCase();
      if (terminalNotifiedRef.current === nextStatus) return;

      if (nextStatus === 'PAID') {
        terminalNotifiedRef.current = 'PAID';
        showToast('VietQR payment confirmed.', 'success');
        onPaid?.(latest);
      } else if (nextStatus === 'EXPIRED') {
        terminalNotifiedRef.current = 'EXPIRED';
        showToast('This QR code has expired.', 'warning');
        onExpired?.(latest);
      } else if (nextStatus === 'CANCELLED') {
        terminalNotifiedRef.current = 'CANCELLED';
        onCancelled?.(latest);
      }
    },
    [onPaid, onExpired, onCancelled, showToast]
  );

  // Đồng hồ đếm ngược theo expiresAt từ Server
  useEffect(() => {
    if (!isOpen || currentStatus !== 'PENDING') return undefined;
    const timer = setInterval(() => {
      setSecondsLeft(computeRemainingSeconds(livePayment?.expiresAt));
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen, currentStatus, livePayment?.expiresAt]);

  /**
   * Hỏi trạng thái thanh toán từ server.
   * - Thành công: reset bộ đếm lỗi, nếu trước đó mất kết nối thì báo đã kết nối lại.
   * - Lỗi mạng / timeout (không có response): tăng bộ đếm; từ 2 lần liên tiếp -> coi là mất kết nối.
   * - Lỗi 4xx/5xx: chỉ hiện thông báo lỗi, KHÔNG coi là mất mạng.
   * Trả về payment mới nhất hoặc null.
   */
  const checkStatus = useCallback(
    async ({ manual = false } = {}) => {
      if (!paymentCode || inFlightRef.current) return null;
      inFlightRef.current = true;
      try {
        const latest = await paymentService.getPaymentStatus(paymentCode);
        failCountRef.current = 0;
        setServerError('');
        setConnection((prev) => {
          if (prev === 'lost') showToast('Reconnected to the server; payment status updated.', 'success');
          return 'ok';
        });
        if (latest) applyServerStatus(latest);
        return latest;
      } catch (err) {
        if (isNetworkError(err)) {
          failCountRef.current += 1;
          if (failCountRef.current >= 2 || manual) setConnection('lost');
        } else {
          setServerError(getApiErrorMessage(err, 'The server hit an error while checking the payment.'));
        }
        if (manual) throw err;
        return null;
      } finally {
        inFlightRef.current = false;
      }
    },
    [paymentCode, applyServerStatus, showToast]
  );

  // Tự động polling trạng thái từ SePay Backend mỗi 3 giây (vẫn tiếp tục khi mất mạng để tự phục hồi)
  useEffect(() => {
    if (!isOpen || !paymentCode || currentStatus !== 'PENDING') return undefined;
    const poll = setInterval(() => {
      checkStatus();
    }, 3000);
    return () => clearInterval(poll);
  }, [isOpen, paymentCode, currentStatus, checkStatus]);

  // Sự kiện online/offline của trình duyệt chỉ dùng để kiểm tra lại NGAY (không dùng làm tín hiệu chính)
  useEffect(() => {
    if (!isOpen || currentStatus !== 'PENDING') return undefined;
    const recheck = () => checkStatus();
    window.addEventListener('online', recheck);
    window.addEventListener('offline', recheck);
    return () => {
      window.removeEventListener('online', recheck);
      window.removeEventListener('offline', recheck);
    };
  }, [isOpen, currentStatus, checkStatus]);

  // Hết giờ đếm ngược -> hỏi server ngay (server mới là nơi quyết định hết hạn, không tự kết luận ở client)
  const countdownEnded = currentStatus === 'PENDING' && secondsLeft <= 0;
  useEffect(() => {
    if (isOpen && countdownEnded) checkStatus();
  }, [isOpen, countdownEnded, checkStatus]);

  if (!isOpen || !livePayment) return null;

  const formatPrice = (val) =>
    new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'VND' }).format(val || 0);

  const formatTimer = (sec) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const handleCopy = (label, text) => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(String(text));
    }
    setCopiedField(label);
    showToast(`Copied ${label}!`, 'success');
    setTimeout(() => setCopiedField(''), 1800);
  };

  const handleManualCheck = async () => {
    if (!paymentCode) return;
    setChecking(true);
    try {
      const latest = await checkStatus({ manual: true });
      if (String(latest?.status || '').toUpperCase() === 'PENDING') {
        showToast('No incoming transfer yet. Wait a few seconds after you transfer.', 'info');
      }
    } catch (err) {
      if (isNetworkError(err)) {
        showToast('Still can’t reach the server. If you already transferred, don’t transfer again.', 'warning');
      } else {
        showToast(getApiErrorMessage(err, 'Couldn’t check the payment status.'), 'error');
      }
    } finally {
      setChecking(false);
    }
  };

  const handleCancelPayment = async () => {
    if (!paymentCode) return;
    if (!await confirm('Cancel this pending bank transfer?')) return;
    setCancelling(true);
    try {
      const cancelled = await paymentService.cancelPayment(paymentCode);
      showToast('Payment cancelled.', 'info');
      setLivePayment(cancelled);
      terminalNotifiedRef.current = 'CANCELLED';
      onCancelled?.(cancelled);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t cancel the transaction.'), 'error');
    } finally {
      setCancelling(false);
    }
  };

  const handleSimulatePaid = async () => {
    if (!paymentCode) return;
    setSimulating(true);
    try {
      const paid = await paymentService.simulatePaidForDev(paymentCode);
      applyServerStatus(paid);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t simulate the payment (Admin/DEV only).'), 'error');
    } finally {
      setSimulating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-zinc-950/65 p-3 sm:p-4 flex items-start sm:items-center justify-center">
      <div className="bg-white rounded-3xl border border-zinc-200 shadow-elevated max-w-2xl w-full my-3 sm:my-0 overflow-hidden">
        {/* Top Header */}
        <div className="bg-ink px-4 sm:px-6 py-4 text-white flex items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <div className="inline-flex items-center gap-1.5 text-xs sm:text-xs font-bold text-amber-200 uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 shrink-0" /> SePay automatic reconciliation · Napas 247
            </div>
            <h3 className="text-base sm:text-lg font-extrabold text-white truncate">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-5 sm:gap-6 items-center">
          {/* Left: Real SePay QR Image */}
          <div className="md:col-span-5 flex flex-col items-center text-center">
            <div className="p-4 rounded-2xl bg-zinc-50 border-2 border-green-300 shadow-card space-y-3 w-full max-w-[240px]">
              <div className="flex items-center justify-between text-xs font-extrabold text-zinc-700 px-1">
                <span className="text-brand-700">VIETQR</span>
                <span className="text-blue-700">SEPAY · NAPAS 247</span>
              </div>

              <div className="bg-white p-2 rounded-xl border border-zinc-200 flex items-center justify-center min-h-[184px]">
                {currentStatus === 'PAID' ? (
                  <div className="py-6 px-3 text-center space-y-2">
                    <CheckCircle2 className="w-14 h-14 text-brand-600 mx-auto" />
                    <div className="text-xs font-extrabold text-zinc-900 uppercase">Paid</div>
                    {livePayment.paidAt && (
                      <div className="text-xs text-zinc-500">{formatDateTime(livePayment.paidAt)}</div>
                    )}
                  </div>
                ) : currentStatus === 'EXPIRED' || currentStatus === 'CANCELLED' ? (
                  <div className="py-6 px-3 text-center space-y-2">
                    <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto" />
                    <div className="text-xs font-extrabold text-zinc-700 uppercase">
                      {currentStatus === 'EXPIRED' ? 'QR code expired' : 'Transaction cancelled'}
                    </div>
                  </div>
                ) : connection === 'lost' ? (
                  // Mất kết nối: che mã QR để khách không quét & chuyển thêm lần nữa
                  <div className="relative w-full flex items-center justify-center">
                    {livePayment.qrUrl && !imgError && (
                      <img
                        src={livePayment.qrUrl}
                        alt=""
                        aria-hidden="true"
                        className="w-[180px] h-auto rounded-lg object-contain blur-md opacity-30 select-none pointer-events-none"
                      />
                    )}
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2 gap-1.5">
                      <WifiOff className="w-9 h-9 text-rose-600" />
                      <div className="text-xs font-extrabold text-rose-700 uppercase leading-tight">
                        QR code paused
                        <br />
                        connection lost
                      </div>
                    </div>
                  </div>
                ) : countdownEnded ? (
                  // Hết giờ ở client nhưng server chưa xác nhận: KHÔNG gợi ý tạo mã mới
                  <div className="py-6 px-3 text-center space-y-2">
                    <RefreshCw className="w-10 h-10 text-zinc-400 mx-auto animate-spin" />
                    <div className="text-xs font-extrabold text-zinc-700">Waiting for server confirmation...</div>
                  </div>
                ) : livePayment.qrUrl && !imgError ? (
                  <div className="relative w-full flex items-center justify-center">
                    {!imgLoaded && (
                      <div className="w-[172px] h-[172px] flex items-center justify-center text-xs text-zinc-500">
                        Loading QR code...
                      </div>
                    )}
                    <img
                      src={livePayment.qrUrl}
                      alt={`VietQR ${paymentCode}`}
                      onLoad={() => setImgLoaded(true)}
                      onError={() => setImgError(true)}
                      className={`w-[180px] h-auto rounded-lg object-contain ${imgLoaded ? 'block' : 'hidden'}`}
                    />
                  </div>
                ) : (
                  <div className="py-6 px-3 text-center text-xs text-zinc-500">
                    Couldn’t load the QR image. Transfer manually using the details on the right.
                  </div>
                )}
              </div>

              {currentStatus === 'PENDING' && connection === 'ok' && !countdownEnded && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-xs font-bold text-amber-800">
                  <Clock className="w-3.5 h-3.5 text-amber-600" />
                  <span>Code valid for: {formatTimer(secondsLeft)}</span>
                </div>
              )}
            </div>
            <p className="text-xs text-zinc-500 mt-2.5 leading-relaxed">{subtitle}</p>
          </div>

          {/* Right: Transfer Details from Server */}
          <div className="md:col-span-7 space-y-3">
            {currentStatus === 'PENDING' && connection === 'lost' && (
              <div role="alert" className="p-3 rounded-2xl bg-rose-50 border-2 border-rose-300 text-rose-900 text-xs leading-relaxed flex items-start gap-2.5">
                <WifiOff className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-extrabold text-rose-800">Lost connection to the server</p>
                  <p>
                    If you just transferred and the money left your account, <strong>DO NOT transfer again</strong>. The system will still
                    record it via the bank; check your network and click <strong>"Check now"</strong>.
                  </p>
                </div>
              </div>
            )}
            {serverError && connection === 'ok' && currentStatus === 'PENDING' && (
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                {serverError}
              </div>
            )}
            <div className="p-3.5 rounded-2xl bg-zinc-50 border border-zinc-200/90 space-y-2.5 text-xs">
              <div className="flex items-center gap-2 pb-2 border-b border-zinc-200/70">
                <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                  <Building2 className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-zinc-500 uppercase">Receiving bank</div>
                  <div className="text-xs font-extrabold text-zinc-900 truncate">
                    {livePayment.bankName || livePayment.bankCode || 'SePay reconciliation bank'}
                  </div>
                </div>
              </div>

              {/* Account Holder */}
              {livePayment.accountName && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-zinc-500">Account holder:</span>
                  <span className="font-extrabold text-zinc-900 text-right">{livePayment.accountName}</span>
                </div>
              )}

              {/* Account Number */}
              {livePayment.accountNumber && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-zinc-500">Account number:</span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-extrabold text-zinc-900 text-sm tracking-wide">
                      {livePayment.accountNumber}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy('account number', livePayment.accountNumber)}
                      className="p-1 rounded-md bg-white border border-zinc-200 hover:border-brand-500 text-zinc-600 cursor-pointer"
                    >
                      {copiedField === 'account number' ? (
                        <Check className="w-3.5 h-3.5 text-brand-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              {/* Exact Amount */}
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-zinc-200/70">
                <span className="text-zinc-500 font-semibold">Amount:</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold text-zinc-900 text-base">{formatPrice(livePayment.amount)}</span>
                  <button
                    type="button"
                    onClick={() => handleCopy('amount', Math.round(livePayment.amount || 0))}
                    className="p-1 rounded-md bg-white border border-zinc-200 hover:border-brand-500 text-zinc-600 cursor-pointer"
                  >
                    {copiedField === 'amount' ? (
                      <Check className="w-3.5 h-3.5 text-brand-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              {/* Transfer Memo */}
              <div className="p-2.5 rounded-xl bg-amber-50/90 border border-amber-200 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="block text-xs font-bold text-amber-800 uppercase">
                    Transfer note (must match exactly)
                  </span>
                  <span className="text-sm font-extrabold text-amber-950 tracking-wide">{transferContent}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('transfer note', transferContent)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-900 text-xs font-bold hover:bg-amber-100 cursor-pointer shrink-0"
                >
                  {copiedField === 'transfer note' ? (
                    <Check className="w-3.5 h-3.5 text-brand-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>Copy</span>
                </button>
              </div>
            </div>

            {currentStatus === 'PENDING' ? (
              connection === 'ok' && (
                <div className="flex items-start gap-2 text-xs text-zinc-600 bg-green-50/70 border border-green-200 rounded-xl px-3 py-2">
                  <ShieldCheck className="w-4 h-4 text-brand-600 shrink-0 animate-pulse" />
                  <span>
                    No need to confirm — the system detects the payment automatically (checks every 3 seconds).{' '}
                    <strong className="text-zinc-800">Each QR code is for one transfer only.</strong>
                  </span>
                </div>
              )
            ) : currentStatus === 'PAID' ? (
              <div className="flex items-center gap-2 text-xs font-bold text-green-800 bg-green-50 border border-green-200 rounded-xl px-3 py-2.5">
                <CheckCircle2 className="w-4 h-4 text-brand-600 shrink-0" />
                <span>Transaction {livePayment.invoiceNo} paid successfully.</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  {currentStatus === 'EXPIRED'
                    ? 'This transaction has expired.'
                    : 'This transaction was cancelled.'}{' '}
                  If you <strong>already transferred</strong> for this code, don’t transfer again — the payment is still recorded
                  and FitLife staff will contact you to sort it out.
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {currentStatus === 'PENDING' && (
                <>
                  <button
                    type="button"
                    disabled={cancelling || connection === 'lost'}
                    onClick={handleCancelPayment}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>{cancelling ? 'Cancelling...' : 'Cancel transaction'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={checking}
                    onClick={handleManualCheck}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand-500 text-ink text-xs font-extrabold shadow-xs disabled:opacity-60 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
                    <span>{checking ? 'Checking...' : 'Check now'}</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-bold transition-colors cursor-pointer"
              >
                {currentStatus === 'PENDING' ? 'Later' : 'Close'}
              </button>
            </div>

            {isAdmin && import.meta.env.DEV && currentStatus === 'PENDING' && (
              <button
                type="button"
                disabled={simulating}
                onClick={handleSimulatePaid}
                className="w-full py-2 rounded-xl border border-dashed border-amber-400 bg-amber-50/70 hover:bg-amber-100 text-amber-900 text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
              >
                {simulating ? 'Simulating...' : '[DEV ADMIN] Simulate SePay payment received'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default VietQrModal;
