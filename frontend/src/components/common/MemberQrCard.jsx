import React, { useMemo } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { RefreshCw } from 'lucide-react';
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
 *  - actions?: nút thao tác cho gói đang dùng
 *  - className?: string
 */
export const MemberQrCard = ({ user, enrollments = [], actions = null, className = '' }) => {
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
    <div className={`flex flex-col sm:flex-row rounded-2xl overflow-hidden bg-ink text-white ${className}`}>
      {/* Thân thẻ: gói đang dùng và số ngày còn lại */}
      <div className="flex-1 min-w-0 p-6 sm:p-8 flex flex-col gap-8">
        <div className="flex items-center justify-between gap-3">
          <span className="heading-display text-lg tracking-wider">
            Fit<span className="text-brand-500">Life</span>
          </span>
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400">
            {valid ? 'Active member' : 'Inactive'}
          </span>
        </div>

        <div>
          <h3 className="heading-display text-3xl sm:text-4xl">
            {valid ? enrollment.packageTitle : 'No active package'}
          </h3>
          {valid && remaining !== null && (
            <p className="mt-4 flex items-baseline gap-3">
              <span className="heading-display text-7xl sm:text-8xl text-brand-500 tabular-nums">{remaining}</span>
              <span className="text-sm text-zinc-400">days left</span>
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-base font-semibold">{user?.fullName || 'FitLife member'}</p>
            {valid && <p className="text-xs text-zinc-400">Valid until {formatDate(enrollment.endDate)}</p>}
          </div>
          {actions && <div className="flex items-center gap-5">{actions}</div>}
        </div>
      </div>

      {/* Cuống vé: mã QR, ngăn bằng đường đứt và hai khuyết tròn */}
      <div className="relative shrink-0 flex flex-col items-center justify-center gap-3 p-6 sm:px-8 border-t sm:border-t-0 sm:border-l border-dashed border-white/25">
        <span aria-hidden="true" className="absolute -top-3 -left-3 w-6 h-6 rounded-full bg-zinc-50" />
        <span
          aria-hidden="true"
          className="absolute -top-3 -right-3 sm:top-auto sm:right-auto sm:-bottom-3 sm:-left-3 w-6 h-6 rounded-full bg-zinc-50"
        />

        <div className="p-2.5 rounded-lg bg-white">
          {token ? (
            <QRCodeSVG value={token} size={168} level="M" marginSize={1} title={`Check-in QR code ${formatMemberCode(userId)}`} />
          ) : (
            <div className="w-[168px] h-[168px] flex items-center justify-center text-xs text-zinc-500">
              {error ? 'Couldn’t load your code' : 'Loading code…'}
            </div>
          )}
        </div>
        <span className="font-mono text-sm tracking-[0.2em]">{formatMemberCode(userId)}</span>
        {error ? (
          <button
            type="button"
            onClick={refresh}
            className="inline-flex items-center gap-1 text-xs text-rose-300 cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" aria-hidden="true" /> Retry
          </button>
        ) : (
          secondsLeft !== null && <span className="text-xs text-zinc-500">New code in {secondsLeft}s</span>
        )}
      </div>
    </div>
  );
};

export default MemberQrCard;
