import React, { useEffect, useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { X, ShieldCheck, ShieldAlert, BadgeCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { packageService } from '../../services/packageService';
import { formatDate } from '../../utils/dateUtils';
import {
  formatMemberCode,
  pickCurrentEnrollment,
  isEnrollmentValid,
  getRemainingDays,
} from '../../services/checkinService';
import { useCheckinQrToken } from './useCheckinQrToken';

// Thẻ check-in toàn màn hình nền tối, mở từ nút QR ở thanh tab di động.
// Chỉ tải gói tập khi mở lần đầu.
export const MemberQrSheet = ({ isOpen, onClose }) => {
  const { user } = useAuth();
  const [enrollments, setEnrollments] = useState(null);
  // Chỉ lấy mã QR động khi sheet đang mở
  const { token, error, secondsLeft, refresh } = useCheckinQrToken(
    isOpen && user?.id !== undefined && user?.id !== null
  );

  useEffect(() => {
    if (!isOpen || enrollments !== null) return;
    packageService
      .getMyEnrollments()
      .then((data) => setEnrollments(Array.isArray(data) ? data : []))
      .catch(() => setEnrollments([]));
  }, [isOpen, enrollments]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.documentElement.style.overflow = prev;
    };
  }, [isOpen, onClose]);

  const enrollment = useMemo(() => pickCurrentEnrollment(enrollments || []), [enrollments]);

  if (!isOpen || user?.id === undefined || user?.id === null) return null;

  const valid = isEnrollmentValid(enrollment);
  const remaining = enrollment ? getRemainingDays(enrollment.endDate) : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Your check-in code"
      className="fixed inset-0 z-[60] bg-ink text-white flex flex-col pt-[env(safe-area-inset-top)] pb-[max(1.25rem,env(safe-area-inset-bottom))]"
    >
      <div className="flex items-center justify-between px-4 h-14">
        <button
          type="button"
          onClick={onClose}
          autoFocus
          aria-label="Close"
          className="w-11 h-11 -ml-2 rounded-[10px] flex items-center justify-center hover:bg-ink-700 cursor-pointer"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
        <span className="text-sm font-semibold">Check-in code</span>
        <span className="w-11" />
      </div>

      <div className="flex-1 flex flex-col items-center px-6 pt-6 text-center">
        <p className="heading-display text-4xl">{(user.fullName || 'FitLife member').replace(/\(.*?\)/g, '').trim()}</p>
        <p className="mt-2 text-sm text-zinc-400">
          {enrollments === null
            ? 'Loading your package…'
            : enrollment
            ? `${enrollment.packageTitle} · expires ${formatDate(enrollment.endDate)}`
            : 'No package yet'}
        </p>

        <div className="mt-6 bg-white rounded-2xl p-4">
          {token ? (
            <QRCodeSVG value={token} size={220} level="M" marginSize={1} title={`Check-in QR code ${formatMemberCode(user.id)}`} />
          ) : (
            <div className="w-[220px] h-[220px] flex items-center justify-center text-sm text-zinc-500">
              {error ? 'Couldn’t load your code' : 'Loading code…'}
            </div>
          )}
        </div>
        <p className="mt-3 font-mono text-sm text-zinc-400 tracking-wider">{formatMemberCode(user.id)}</p>
        {error ? (
          <button type="button" onClick={refresh} className="mt-1 text-sm text-rose-300 underline cursor-pointer">
            Retry
          </button>
        ) : (
          secondsLeft !== null && <p className="mt-1 text-xs text-zinc-500">New code in {secondsLeft}s</p>
        )}

        {enrollments !== null && (
          <p
            className={`mt-5 inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-sm ${
              valid ? 'bg-green-500/15 text-green-300' : 'bg-red-500/15 text-red-300'
            }`}
          >
            {valid ? <ShieldCheck className="w-4 h-4" aria-hidden="true" /> : <ShieldAlert className="w-4 h-4" aria-hidden="true" />}
            {valid
              ? `Valid${remaining !== null ? ` · ${remaining} days` : ''}`
              : enrollment
              ? 'Package expired – renew to check in'
              : 'You need an active package to check in'}
          </p>
        )}

        <p className="mt-auto pt-6 text-sm text-zinc-400 flex items-center gap-2">
          {user.phoneVerified ? (
            <>
              <BadgeCheck className="w-4 h-4 text-green-400" aria-hidden="true" /> Phone number verified
            </>
          ) : (
            'Show this code at the front desk when you arrive'
          )}
        </p>
      </div>
    </div>
  );
};

export default MemberQrSheet;
