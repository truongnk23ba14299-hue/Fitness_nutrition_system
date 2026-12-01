import React, { useState } from 'react';
import { BadgeCheck, ShieldAlert, Phone, Loader2, ArrowRightLeft } from 'lucide-react';
import { checkinService } from '../../services/checkinService';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';
import { formatPhone, isValidVnMobile, normalizePhone } from '../../utils/phone';

/**
 * Khối xác thực SĐT tại quầy cho lễ tân.
 * - Chưa xác thực: nút "Đã đối chiếu CCCD — Xác thực SĐT"
 * - Gắn / thu hồi SĐT: chủ thật đến quầy, số đang bị tài khoản khác (chưa xác thực) chiếm
 * props:
 *   member: { id, fullName, phone, phoneVerified }
 *   onUpdated(memberLookup): gọi sau khi xác thực / gắn số thành công (dữ liệu MemberLookupResponse)
 *   verifyLabel: nhãn nút xác thực (VD: "Xác thực & check-in")
 */
export const PhoneVerificationPanel = ({ member, onUpdated, verifyLabel = 'ID checked — verify phone', compact = false }) => {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);
  const [reclaimOpen, setReclaimOpen] = useState(false);
  const [reclaimPhone, setReclaimPhone] = useState('');

  if (!member?.id) return null;
  const verified = Boolean(member.phoneVerified);
  const hasPhone = Boolean(member.phone);

  const handleVerify = async () => {
    if (!await confirm(`Confirm you’ve matched phone ${formatPhone(member.phone)} with the ID card of ${member.fullName}?`)) return;
    setBusy(true);
    try {
      const updated = await checkinService.verifyPhone(member.id);
      showToast(`Phone verified for ${member.fullName}.`, 'success');
      onUpdated?.(updated);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t verify the phone number.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleReclaim = async (e) => {
    e.preventDefault();
    if (!isValidVnMobile(reclaimPhone)) {
      showToast('Not a valid 10-digit Vietnamese mobile number.', 'warning');
      return;
    }
    const phone = normalizePhone(reclaimPhone);
    if (
      !await confirm(
        `Assign phone ${formatPhone(phone)} cho ${member.fullName} and mark it verified?\n` +
          'If the number belongs to another unverified account, it will be removed from that account.'
      )
    )
      return;
    setBusy(true);
    try {
      const updated = await checkinService.reclaimPhone(member.id, phone);
      showToast(`Assigned phone ${formatPhone(phone)} cho ${member.fullName} (verified).`, 'success');
      setReclaimOpen(false);
      setReclaimPhone('');
      onUpdated?.(updated);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t assign / reclaim the phone number.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={`rounded-[10px] border ${compact ? 'p-3' : 'p-4'} space-y-3 ${
        verified ? 'bg-white border-zinc-200' : 'bg-amber-50 border-amber-200'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <Phone className="w-4 h-4 text-zinc-500" />
          <span className="font-bold text-zinc-800">{hasPhone ? formatPhone(member.phone) : 'No phone number'}</span>
          {verified ? (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-green-800 bg-green-50 border border-green-200 px-2 py-0.5 rounded-full">
              <BadgeCheck className="w-3 h-3" /> Verified
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-800 bg-white border border-amber-300 px-2 py-0.5 rounded-full">
              <ShieldAlert className="w-3 h-3" /> Not verified
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => setReclaimOpen((v) => !v)}
          className="inline-flex items-center gap-1 min-h-[36px] px-1 text-xs font-semibold text-zinc-600 hover:text-zinc-900 cursor-pointer"
        >
          <ArrowRightLeft className="w-3.5 h-3.5" /> Assign / reclaim phone
        </button>
      </div>

      {!verified && (
        <>
          <p className="text-xs text-amber-900 leading-relaxed">
            This member’s phone isn’t verified, so they can’t check in or use COD yet. Match the phone number with the customer’s ID card
            before verifying.
          </p>
          {hasPhone && (
            <button
              type="button"
              onClick={handleVerify}
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 px-4 h-11 rounded-[10px] bg-brand-500 hover:bg-brand-600 text-ink text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <BadgeCheck className="w-4 h-4" />}
              {verifyLabel}
            </button>
          )}
        </>
      )}

      {reclaimOpen && (
        <form onSubmit={handleReclaim} className="space-y-2 pt-1 border-t border-black/5">
          <p className="text-xs text-zinc-600 leading-relaxed pt-2">
            Use this when the real owner of the number is at the desk (ID checked): the number is moved to this account and marked
            verified. A number already verified on another account can’t be reclaimed.
          </p>
          <div className="flex gap-2">
            <input
              type="tel"
              inputMode="tel"
              value={reclaimPhone}
              onChange={(e) => setReclaimPhone(e.target.value)}
              placeholder="0912 345 678"
              aria-label="Phone number to assign"
              className="flex-1 h-10 bg-white text-sm rounded-[10px] border border-zinc-300 px-3 outline-none focus:border-brand-500 focus:ring-[3px] focus:ring-brand-500/20"
            />
            <button
              type="submit"
              disabled={busy}
              className="px-4 h-10 rounded-[10px] bg-ink hover:bg-ink-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              Assign number
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default PhoneVerificationPanel;
