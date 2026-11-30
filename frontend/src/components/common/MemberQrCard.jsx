import React, { useMemo, useRef } from 'react';
import { QRCodeSVG, QRCodeCanvas } from 'qrcode.react';
import { Download, QrCode, ShieldCheck, Clock, AlertTriangle, Info } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../utils/dateUtils';
import {
  encodeMemberQr,
  formatMemberCode,
  pickCurrentEnrollment,
  isEnrollmentValid,
  getRemainingDays,
} from '../../services/checkinService';

/**
 * MemberQrCard – digital membership card with a check-in QR code.
 * Props:
 *  - user: { id, fullName, email }
 *  - enrollments?: array of package enrollments (filtered by user email when possible)
 *  - className?: string
 */
export const MemberQrCard = ({ user, enrollments = [], className = '' }) => {
  const { showToast } = useToast();
  const canvasRef = useRef(null);

  const userId = user?.id;
  const payload = userId !== undefined && userId !== null ? encodeMemberQr(userId) : '';

  const enrollment = useMemo(() => {
    const email = String(user?.email || '').toLowerCase();
    const list = Array.isArray(enrollments) ? enrollments : [];
    const mine = email ? list.filter((e) => !e.userEmail || String(e.userEmail).toLowerCase() === email) : list;
    return pickCurrentEnrollment(mine);
  }, [enrollments, user?.email]);

  const valid = isEnrollmentValid(enrollment);
  const remaining = enrollment ? getRemainingDays(enrollment.endDate) : null;

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas || !payload) return;
    try {
      // Compose a printable card: QR + name + member code
      const pad = 48;
      const qrSize = canvas.width;
      const out = document.createElement('canvas');
      out.width = qrSize + pad * 2;
      out.height = qrSize + pad * 2 + 150;
      const ctx = out.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, out.width, out.height);
      ctx.drawImage(canvas, pad, pad);
      ctx.fillStyle = '#18181b';
      ctx.textAlign = 'center';
      ctx.font = 'bold 44px system-ui, -apple-system, Segoe UI, sans-serif';
      ctx.fillText(user?.fullName || 'FitLife member', out.width / 2, qrSize + pad + 70);
      ctx.fillStyle = '#047857';
      ctx.font = '600 34px system-ui, -apple-system, Segoe UI, sans-serif';
      ctx.fillText(`Member ID: ${formatMemberCode(userId)} • FitLife Gym`, out.width / 2, qrSize + pad + 125);

      const link = document.createElement('a');
      link.href = out.toDataURL('image/png');
      link.download = `fitlife-qr-${formatMemberCode(userId)}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      showToast('Check-in QR code downloaded.', 'success');
    } catch (e) {
      console.error(e);
      showToast('Couldn’t download the QR code. Try again.', 'error');
    }
  };

  if (!payload) return null;

  return (
    <div
      className={`relative overflow-hidden rounded-3xl bg-ink border border-brand-500 shadow-2xl text-white ${className}`}
    >

      <div className="relative z-10 p-6 sm:p-7 flex flex-col md:flex-row items-center gap-6 md:gap-8">
        {/* QR */}
        <div className="shrink-0 flex flex-col items-center gap-2">
          <div className="p-3.5 bg-white rounded-2xl shadow-[0_0_30px_rgba(16,185,129,0.35)] ring-4 ring-brand-500/30">
            <QRCodeSVG value={payload} size={176} level="M" marginSize={1} title={`Check-in QR code ${formatMemberCode(userId)}`} />
          </div>
          <span className="font-mono text-xs text-brand-300 tracking-wider">{payload}</span>
          {/* Hidden high-res canvas used for the PNG download */}
          <div className="hidden" aria-hidden="true">
            <QRCodeCanvas ref={canvasRef} value={payload} size={720} level="M" marginSize={2} />
          </div>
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

          <div className="flex flex-col sm:flex-row items-center gap-3">
            <p className="flex-1 text-xs sm:text-xs text-zinc-400 flex items-start gap-1.5 text-left">
              <Info className="w-3.5 h-3.5 mt-0.5 shrink-0 text-brand-300" />
              <span>
                Show this code at the front desk when you arrive.
                {!valid && enrollment ? ' Your package has expired — renew it to check in.' : ''}
              </span>
            </p>
            <button
              type="button"
              onClick={handleDownload}
              className="shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-zinc-900 hover:bg-green-50 font-bold text-xs shadow-md transition-all active:scale-95 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Download QR code
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MemberQrCard;
