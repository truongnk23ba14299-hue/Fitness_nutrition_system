import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Search,
  ShieldCheck,
  Clock,
  AlertCircle,
  AlertTriangle,
  QrCode,
  ScanLine,
  Keyboard,
  Loader2,
  XCircle,
  UserX,
  RotateCcw,
} from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/common/PageHeader';
import Button from '../../components/common/Button';
import Avatar from '../../components/common/Avatar';
import QrScanner from '../../components/common/QrScanner';
import { formatDate, formatDateTime } from '../../utils/dateUtils';
import { getApiErrorMessage } from '../../services/api';
import PhoneVerificationPanel from '../../components/staff/PhoneVerificationPanel';
import {
  checkinService,
  resolveMember,
  formatMemberCode,
  isSignedQr,
  CHECKIN_UPDATED_EVENT,
} from '../../services/checkinService';

const STATUS_META = {
  VALID: { label: 'Valid', cls: 'bg-green-50 text-green-800 border-green-200' },
  EXPIRED: { label: 'Expired', cls: 'bg-red-50 text-red-700 border-red-200' },
  NO_PACKAGE: { label: 'No package', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  LOCKED: { label: 'Locked', cls: 'bg-zinc-100 text-zinc-700 border-zinc-300' },
  NOT_FOUND: { label: 'Not found', cls: 'bg-zinc-100 text-zinc-700 border-zinc-300' },
};

const METHOD_LABEL = { QR: 'Camera QR', SCANNER: 'Scanner', MANUAL: 'Manual' };

const formatTime = (iso) => {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? '' : d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
};

/** Short beep feedback (no assets needed) */
const playBeep = (ok = true) => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = ok ? 1046 : 220;
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + (ok ? 0.18 : 0.4));
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (ok ? 0.2 : 0.42));
    osc.onended = () => ctx.close?.();
  } catch (e) {}
};

/** Only signed dynamic QR codes are auto-checked-in; typed lookups and old static codes need confirmation */
const isMachineCode = (code) => isSignedQr(code);

export const StaffCheckInPage = () => {
  const { showToast } = useToast();
  const { user } = useAuth();
  const inputRef = useRef(null);
  const busyRef = useRef(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [autoCheckIn, setAutoCheckIn] = useState(true);
  const [history, setHistory] = useState([]);

  const loadHistory = useCallback(async () => {
    try {
      const list = await checkinService.getTodayCheckIns();
      setHistory(list);
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => {
    loadHistory();
    const onUpdate = () => loadHistory();
    window.addEventListener(CHECKIN_UPDATED_EVENT, onUpdate);
    return () => {
      window.removeEventListener(CHECKIN_UPDATED_EVENT, onUpdate);
    };
  }, [loadHistory]);

  const doRecord = useCallback(
    async (resolved, method) => {
      const res = await checkinService.recordCheckIn(resolved, { method, staffName: user?.fullName || '' });
      if (res.phoneNotVerified) {
        playBeep(false);
        showToast(res.message, 'warning');
        return { type: 'PHONE_NOT_VERIFIED', message: res.message };
      }
      if (res.duplicate) {
        playBeep(false);
        const dupMsg =
          res.message ||
          `${resolved.member.fullName}${res.record?.checkedInAt ? ` already checked in at ${formatTime(res.record.checkedInAt)}` : ''} (within the last 2 hours) — not recorded twice.`;
        showToast(dupMsg, 'warning');
        return { type: 'DUPLICATE', message: dupMsg, record: res.record };
      }
      playBeep(true);
      showToast(`Checked in: ${resolved.member.fullName}. Let the member in.`, 'success');
      loadHistory();
      return { type: 'RECORDED', record: res.record };
    },
    [loadHistory, showToast, user?.fullName]
  );

  const handleCode = useCallback(
    async (rawCode, source = 'MANUAL') => {
      const code = String(rawCode || '').trim();
      if (!code || busyRef.current) return;
      busyRef.current = true;
      setLoading(true);
      setHasSearched(true);
      try {
        const method = source === 'QR' ? 'QR' : isMachineCode(code) ? 'SCANNER' : 'MANUAL';
        const resolved = await resolveMember(code);
        let checkin = null;

        if (resolved.status === 'VALID') {
          if (autoCheckIn && method !== 'MANUAL') {
            checkin = await doRecord(resolved, method);
          }
        } else if (resolved.status === 'NOT_FOUND' || resolved.status === 'INVALID') {
          playBeep(false);
          if (method !== 'MANUAL') showToast('Invalid QR code or the member doesn’t exist.', 'error');
        } else {
          playBeep(false);
          if (method !== 'MANUAL') {
            showToast(
              resolved.status === 'LOCKED'
                ? 'This member account is locked. Can’t check in.'
                : 'The package has expired or there’s no package. Can’t check in.',
              'error'
            );
          }
        }

        setResult({ ...resolved, code, method, checkin });
      } catch (e) {
        console.error(e);
        showToast(getApiErrorMessage(e, 'Something went wrong looking up the member. Try again.'), 'error');
      } finally {
        busyRef.current = false;
        setLoading(false);
        setSearchTerm('');
        setTimeout(() => inputRef.current?.focus(), 0);
      }
    },
    [autoCheckIn, doRecord, showToast]
  );

  const handleSearch = (e) => {
    e.preventDefault();
    handleCode(searchTerm, 'MANUAL');
  };

  // Lễ tân vừa xác thực / gắn SĐT: cập nhật thẻ; nếu lần check-in trước bị chặn vì chưa xác thực thì check-in lại
  const handlePhoneVerified = async (updated) => {
    const nextMember = { ...result.member, phone: updated?.phone, phoneVerified: Boolean(updated?.phoneVerified) };
    const nextResult = { ...result, member: nextMember };
    if (result.checkin?.type === 'PHONE_NOT_VERIFIED' && nextMember.phoneVerified && result.status === 'VALID') {
      setLoading(true);
      try {
        // Lễ tân vừa đối chiếu CCCD trực tiếp -> ghi MANUAL (token QR lúc quét có thể đã hết hạn)
        const checkin = await doRecord(nextResult, 'MANUAL');
        setResult({ ...nextResult, checkin });
      } catch (e) {
        setResult({ ...nextResult, checkin: null });
        showToast(getApiErrorMessage(e, 'Couldn’t record the check-in. Try again.'), 'error');
      } finally {
        setLoading(false);
      }
    } else {
      setResult(nextResult);
    }
  };

  const handleCheckInNow = async () => {
    if (!result?.member) return;
    if (result.status !== 'VALID') {
      showToast('The membership has expired or is locked. Can’t check in.', 'error');
      return;
    }
    setLoading(true);
    try {
      const checkin = await doRecord(result, result.method || 'MANUAL');
      setResult((prev) => ({ ...prev, checkin }));
    } catch (e) {
      showToast(getApiErrorMessage(e, 'Couldn’t record the check-in. Try again.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  const member = result?.member;
  const enrollment = result?.enrollment;
  const status = result?.status;
  const meta = STATUS_META[status] || STATUS_META.NOT_FOUND;
  const isValid = status === 'VALID';
  const remaining = result?.remainingDays;

  const resetForNext = () => {
    setResult(null);
    setHasSearched(false);
    inputRef.current?.focus();
  };

  const cardBorder = !member
    ? ''
    : result.checkin?.type === 'PHONE_NOT_VERIFIED' || result.checkin?.type === 'DUPLICATE' || status === 'NO_PACKAGE'
    ? 'border-amber-400'
    : isValid
    ? 'border-green-500'
    : 'border-red-400';

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={`Front desk · ${formatDate(new Date())}`}
        title="Member check-in"
        description="Scan the QR code on the member’s phone, use a USB scanner, or search by phone, member ID or email."
        actions={
          <div className="flex items-baseline gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-2">
            <span className="font-display font-bold text-3xl leading-none tabular-nums">{history.length}</span>
            <span className="text-xs text-zinc-500">check-ins today</span>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 items-start">
        {/* Quét bằng camera */}
        <section className="lg:col-span-2 bg-white rounded-xl border border-zinc-200 p-4 space-y-3" aria-labelledby="scan-title">
          <h3 id="scan-title" className="text-base font-semibold flex items-center gap-2">
            <QrCode className="w-5 h-5 text-brand-600" aria-hidden="true" /> Scan with camera
          </h3>
          <QrScanner onScan={(text) => handleCode(text, 'QR')} />
          <label className="flex items-center gap-2.5 min-h-[44px] text-sm text-zinc-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoCheckIn}
              onChange={(e) => setAutoCheckIn(e.target.checked)}
              className="w-5 h-5 rounded accent-brand-500"
            />
            Check in automatically when a valid code is scanned
          </label>
        </section>

        <div className="lg:col-span-3 space-y-4">
          {/* Nhập mã / máy quét USB */}
          <section className="bg-white rounded-xl border border-zinc-200 p-4" aria-labelledby="manual-title">
            <div className="flex items-center justify-between gap-3 mb-3">
              <h3 id="manual-title" className="text-base font-semibold flex items-center gap-2">
                <Keyboard className="w-5 h-5 text-brand-600" aria-hidden="true" /> Enter code or use scanner
              </h3>
              <span className="inline-flex items-center gap-1.5 text-xs text-green-700">
                <ScanLine className="w-4 h-4" aria-hidden="true" /> Ready
              </span>
            </div>
            <form onSubmit={handleSearch} className="flex gap-2">
              <label htmlFor="checkin-code" className="sr-only">Member ID, phone or email</label>
              <div className="flex-1 relative">
                <Search className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" aria-hidden="true" />
                <input
                  id="checkin-code"
                  ref={inputRef}
                  placeholder="0912 345 678 or FL-00007"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  autoFocus
                  autoComplete="off"
                  spellCheck={false}
                  required
                  className="w-full h-11 bg-white text-zinc-900 placeholder-zinc-400 text-sm rounded-[10px] border border-zinc-300 hover:border-zinc-400 focus:border-brand-500 focus:ring-[3px] focus:ring-brand-500/20 outline-none pl-10 pr-3"
                />
              </div>
              <Button type="submit" variant="dark" size="lg" isLoading={loading} icon={Search}>
                Search
              </Button>
            </form>
          </section>

          {loading && !result && (
            <div className="bg-white rounded-xl border border-zinc-200 p-6 flex items-center justify-center gap-2 text-sm text-zinc-600" role="status">
              <Loader2 className="w-5 h-5 animate-spin text-brand-600" aria-hidden="true" /> Looking up member…
            </div>
          )}

          {!hasSearched && !loading && (
            <div className="rounded-xl border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500">
              Lookup results will appear here.
            </div>
          )}

          {hasSearched && result && (
            <div aria-live="polite">
              {member ? (
                <section className={`bg-white rounded-xl border-2 ${cardBorder} p-5 space-y-4`}>
                  <div className="flex items-start gap-4">
                    <Avatar name={member.fullName} src={member.avatarUrl} role="ROLE_CLIENT" size="lg" />
                    <div className="min-w-0 flex-1">
                      <h3 className="text-lg font-semibold text-zinc-900 truncate">{member.fullName}</h3>
                      <p className="text-sm text-zinc-600 truncate">{[member.phone, member.email].filter(Boolean).join(' · ')}</p>
                      <p className="text-xs text-zinc-500 mt-0.5">
                        <span className="font-mono">{member.memberCode || formatMemberCode(member.id)}</span>
                        {result.method ? ` · ${METHOD_LABEL[result.method] || result.method}` : ''}
                      </p>
                    </div>
                    <span className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-semibold border ${meta.cls}`}>{meta.label}</span>
                  </div>

                  <dl className="grid grid-cols-3 gap-3 rounded-[10px] bg-zinc-50 p-3 text-sm">
                    <div className="min-w-0">
                      <dt className="text-xs text-zinc-500">Packages</dt>
                      <dd className="font-semibold text-zinc-900 truncate">{enrollment?.packageTitle || 'No package'}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-zinc-500">Valid until</dt>
                      <dd className="font-semibold text-zinc-900">{enrollment?.endDate ? formatDate(enrollment.endDate) : '—'}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-zinc-500">Remaining</dt>
                      <dd className={`font-semibold ${isValid ? 'text-zinc-900' : 'text-red-700'}`}>
                        {!enrollment ? '—' : isValid ? (remaining === 0 ? 'Ends today' : `${remaining} days`) : 'Expired'}
                      </dd>
                    </div>
                  </dl>

                  {result.checkin?.type === 'RECORDED' && (
                    <div className="flex items-center gap-3 p-3 rounded-[10px] bg-green-50 border border-green-200">
                      <CheckCircle2 className="w-6 h-6 text-green-600 shrink-0" aria-hidden="true" />
                      <div className="text-sm text-green-900">
                        <p className="font-semibold">Checked in. Let the member in.</p>
                        <p className="text-xs">Recorded at {formatDateTime(result.checkin.record?.checkedInAt)}</p>
                      </div>
                    </div>
                  )}
                  {(result.checkin?.type === 'PHONE_NOT_VERIFIED' || result.checkin?.type === 'DUPLICATE') && (
                    <div className="flex items-start gap-3 p-3 rounded-[10px] bg-amber-50 border border-amber-200">
                      <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0" aria-hidden="true" />
                      <div className="text-sm text-amber-900">
                        <p className="font-semibold">
                          {result.checkin.type === 'PHONE_NOT_VERIFIED' ? 'Phone number not verified' : 'Member checked in recently'}
                        </p>
                        <p className="text-xs mt-0.5">
                          {result.checkin.message ||
                            `Checked in${result.checkin.record?.checkedInAt ? ` at ${formatTime(result.checkin.record.checkedInAt)}` : ''} within the last 2 hours, not recorded twice.`}
                        </p>
                      </div>
                    </div>
                  )}
                  {!isValid && (
                    <div className="flex items-start gap-3 p-3 rounded-[10px] bg-red-50 border border-red-200">
                      <XCircle className="w-6 h-6 text-red-600 shrink-0" aria-hidden="true" />
                      <p className="text-sm text-red-900">
                        {status === 'LOCKED'
                          ? 'Account is locked. Contact a manager.'
                          : status === 'NO_PACKAGE'
                          ? 'This member has no package. Offer a package or day pass at the desk.'
                          : 'The package has expired. Offer a renewal or a day pass at the desk.'}
                      </p>
                    </div>
                  )}

                  <PhoneVerificationPanel
                    member={member}
                    verifyLabel={result.checkin?.type === 'PHONE_NOT_VERIFIED' ? 'ID checked — verify and check in' : 'ID checked — verify phone'}
                    onUpdated={handlePhoneVerified}
                  />

                  {!result.checkin && isValid && (
                    <Button variant="primary" size="lg" isLoading={loading} icon={CheckCircle2} onClick={handleCheckInNow} className="w-full h-12">
                      Let in
                    </Button>
                  )}
                  {(result.checkin || !isValid) && (
                    <Button variant="secondary" size="lg" icon={RotateCcw} onClick={resetForNext} className="w-full">
                      Next member
                    </Button>
                  )}
                </section>
              ) : (
                <section className="bg-white rounded-xl border-2 border-dashed border-red-200 p-6 text-center">
                  {result.status === 'INVALID' ? (
                    <AlertCircle className="w-10 h-10 text-amber-500 mx-auto mb-2" aria-hidden="true" />
                  ) : (
                    <UserX className="w-10 h-10 text-red-500 mx-auto mb-2" aria-hidden="true" />
                  )}
                  <h3 className="text-base font-semibold text-zinc-900">Member not found</h3>
                  <p className="text-sm text-zinc-600 mt-1 max-w-sm mx-auto">
                    <span className="font-mono">{result.code}</span> doesn’t match any member. Check the QR code, phone number or email.
                  </p>
                </section>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Lượt check-in hôm nay */}
      <section className="bg-white rounded-xl border border-zinc-200 p-5" aria-labelledby="history-title">
        <div className="flex items-center justify-between mb-2">
          <h3 id="history-title" className="text-base font-semibold">Recent check-ins</h3>
          <span className="text-xs text-zinc-500 flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" aria-hidden="true" /> Today
          </span>
        </div>
        {history.length === 0 ? (
          <div className="py-8 text-center text-sm text-zinc-500">
            <ShieldCheck className="w-8 h-8 mx-auto mb-2 text-zinc-300" aria-hidden="true" />
            No check-ins yet today. Scan a member’s QR code to start.
          </div>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {history.map((h) => (
              <li key={h.id} className="py-2.5 grid grid-cols-[3.5rem_1fr_auto] sm:grid-cols-[3.5rem_1fr_10rem_auto] items-center gap-3 text-sm">
                <span className="text-zinc-500 tabular-nums">{formatTime(h.checkedInAt)}</span>
                <span className="font-medium text-zinc-900 truncate">{h.fullName}</span>
                <span className="hidden sm:block text-zinc-500 truncate">{h.packageTitle || '—'}</span>
                <span className="px-2 py-0.5 rounded-full text-xs bg-zinc-100 text-zinc-700 justify-self-end">
                  {METHOD_LABEL[h.method] || h.method}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};

export default StaffCheckInPage;
