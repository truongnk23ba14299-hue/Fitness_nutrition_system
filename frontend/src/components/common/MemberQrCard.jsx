import React, { useMemo } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { QrCode, ShieldCheck, Clock, AlertTriangle, Info, RefreshCw } from 'lucide-react';
import { formatDate } from '../../utils/dateUtils';
import {
  formatMemberCode,
  pickCurrentEnrollment,
  isEnrollmentValid,
  getRemainingDays,
} from '../../services/checkinService';
import { useCheckinQrToken } from './useCheckinQrToken';

/**
 * MemberQrCard – digital membership card with a check-in QR code.
 * Props:
 *  - user: { id, fullName, email }
 *  - enrollments?: array of package enrollments (filtered by user email when possible)
 *  - className?: string
 */
export const MemberQrCard = ({ user, enrollments = [], className = '' }) => {
  const userId = user?.id;
  const hasUser = userId !== undefined && userId !== null;
  // Mã QR động do backend ký, tự làm mới; ảnh chụp màn hình sẽ hết hạn sau ~60s
  const { token, error, secondsLeft, refresh } = useCheckinQrToken(hasUser);

  const enrollment = useMemo(() => {
    const email = String(user?.email || '').toLowerCase();
    const list = Array.isArray(enrollments) ? enrollments : [];
    const mine = email ? list.filter((e) => !e.userEmail || String(e.userEmail).toLowerCase() === email) : list;
    return pickCurrentEnrollment(mine);
  }, [enrollments, user?.email]);

  const valid = isEnrollmentValid(enrollment);
  const remaining = enrollment ? getRemainingDays(enrollment.endDate) : null;

  if (!hasUser) return null;

  return (
    <div
      className={`relative overflow-hidden rounded-3xl bg-ink border border-brand-500 shadow-2xl text-white ${className}`}
    >

      <div className="relative z-10 p-6 sm:p-7 flex flex-col md:flex-row items-center gap-6 md:gap-8">
        {/* QR */}
        <div className="shrink-0 flex flex-col items-center gap-2">
          <div className="p-3.5 bg-white rounded-2xl shadow-[0_0_30px_rgba(16,185,129,0.35)] ring-4 ring-brand-500/30">
            {token ? (
              <QRCodeSVG value={token} size={176} level="M" marginSize={1} title={`Check-in QR code ${formatMemberCode(userId)}`} />
            ) : (
              <div className="w-[176px] h-[176px] flex items-center justify-center text-xs text-zinc-500">
                {error ? 'Couldn’t load your code' : 'Loading code…'}
              </div>
            )}
          </div>
          <span className="font-mono text-xs text-brand-300 tracking-wider">{formatMemberCode(userId)}</span>
          {error ? (
            <button
              type="button"
              onClick={refresh}
              className="inline-flex items-center gap-1 text-xs text-rose-300 hover:text-rose-200 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" aria-hidden="true" /> Retry
            </button>
          ) : (
            secondsLeft !== null && <span className="text-xs text-zinc-400">New code in {secondsLeft}s</span>
          )}
        </div>

        {/* Info */}
        <div className="flex-1 w-full space-y-4 text-center md:text-left">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-500/15 border border-brand-500 text-brand-300 text-xs font-bold uppercase tracking-wider">
              <QrCode className="w-3.5 h-3.5" />
              Digital check-in card
            </div>
            <h3 className="text-xl sm:text-2xl font-extrabold text-white leading-tight">{user?.fullName || 'FitLife member'}</h3>
            <p className="text-xs text-zinc-400">
              Member ID: <span className="font-mono font-bold text-brand-300">{formatMemberCode(userId)}</span>
              {user?.email ? <span className="text-zinc-400"> • {user.email}</span> : null}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="p-3 rounded-2xl bg-white/5 border border-white/10 text-left">
              <span className="block text-xs text-zinc-400 font-semibold mb-0.5">Current package</span>
              <span className="font-extrabold text-white leading-snug">
                {enrollment ? enrollment.packageTitle : 'No package yet'}
              </span>
            </div>
            <div className="p-3 rounded-2xl bg-white/5 border border-white/10 text-left">
              <span className="block text-xs text-zinc-400 font-semibold mb-0.5">Status</span>
              {enrollment ? (
                valid ? (
                  <span className="font-extrabold text-brand-300 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5" /> Valid
                    <span className="font-semibold text-zinc-400">
                      • HSD {formatDate(enrollment.endDate)}
                      {remaining !== null ? ` ( ${remaining} days left)` : ''}
                    </span>
                  </span>
                ) : (
                  <span className="font-extrabold text-rose-300 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" /> Expired
                    <span className="font-semibold text-zinc-400">• {formatDate(enrollment.endDate)}</span>
                  </span>
                )
              ) : (
                <span className="font-extrabold text-amber-300 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" /> No package
                </span>
              )}
            </div>
          </div>

          <p className="text-xs text-zinc-400 flex items-start gap-1.5 text-left">
            <Info className="w-3.5 h-3.5 mt-0.5 shrink-0 text-brand-300" />
            <span>
              Show this code at the front desk when you arrive. It refreshes automatically, so screenshots won’t work.
              {!valid && enrollment ? ' Your package has expired — renew it to check in.' : ''}
            </span>
          </p>
        </div>
      </div>
    </div>
  );
};

export default MemberQrCard;
