import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Sparkles,
  Eye,
  Trash2,
  X,
  CheckCircle2,
  Receipt,
  Calendar,
  Phone,
  Mail,
  MapPin,
  KeyRound,
  Copy,
} from 'lucide-react';
import { checkinService, formatMemberCode } from '../../services/checkinService';
import PhoneVerificationPanel from '../../components/staff/PhoneVerificationPanel';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
import Avatar from '../../components/common/Avatar';
import Spinner from '../../components/common/Spinner';
import { formatDate, formatDateTime } from '../../utils/dateUtils';

export const StaffMemberLookupPage = () => {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [resettingPassword, setResettingPassword] = useState(false);
  const [resetResult, setResetResult] = useState(null);

  const fetchMembers = useCallback(
    async (kw = '') => {
      setLoading(true);
      try {
        const list = await checkinService.searchMembers(kw);
        setMembers(list);
      } catch (err) {
        showToast(getApiErrorMessage(err, 'Couldn’t load members.'), 'error');
      } finally {
        setLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchMembers(keyword);
    }, 250);
    return () => clearTimeout(timer);
  }, [keyword, fetchMembers]);

  const normalizeStatus = (status) =>
    String(status || '').toUpperCase() === 'ACTIVE' ? 'ACTIVE' : 'INACTIVE';

  const filteredMembers = useMemo(() => {
    if (statusFilter === 'ALL') return members;
    return members.filter((m) => normalizeStatus(m.status) === statusFilter);
  }, [members, statusFilter]);

  const handleStatusChange = (memberId, nextStatus) => {
    setMembers((prev) =>
      prev.map((m) => (m.id === memberId ? { ...m, status: nextStatus } : m))
    );
    setSelectedDetail((prev) =>
      prev && prev.id === memberId ? { ...prev, status: nextStatus } : prev
    );
    showToast(
      `Card status updated to ${nextStatus === 'ACTIVE' ? 'Active' : 'Inactive'}.`,
      'success'
    );
  };

  const handleRemoveMember = async (member) => {
    const code = member.memberCode || formatMemberCode(member.id);
    const ok = await confirm(
      `Remove member ${member.fullName} (${code}) from this list?`
    );
    if (!ok) return;

    setMembers((prev) => prev.filter((m) => m.id !== member.id));
    if (selectedDetail?.id === member.id) {
      setSelectedDetail(null);
    }
    showToast(`Removed ${member.fullName} (${code}).`, 'success');
  };

  // Sau khi xác thực / gắn SĐT: cập nhật thẻ đang mở và dòng trong bảng (số có thể bị gỡ khỏi tài khoản khác -> tải lại)
  const handlePhoneUpdated = (updated) => {
    setSelectedDetail((prev) => (prev ? { ...prev, ...updated } : updated));
    fetchMembers(keyword);
  };

  const handleOpenDetail = async (memberId) => {
    setDetailLoading(true);
    setResetResult(null);
    try {
      const detail = await checkinService.getMemberMembership(memberId);
      setSelectedDetail(detail);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t load the membership details.'), 'error');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!selectedDetail) return;
    const ok = await confirm(
      `Issue a new temporary password for ${selectedDetail.fullName} (${selectedDetail.memberCode || formatMemberCode(selectedDetail.id)})? They will be required to change it on their next sign-in.`
    );
    if (!ok) return;

    setResettingPassword(true);
    try {
      const res = await checkinService.resetMemberPassword(selectedDetail.id);
      setResetResult(res);
      showToast('Temporary password generated at the desk.', 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t reset the member password.'), 'error');
    } finally {
      setResettingPassword(false);
    }
  };

  const filterTabs = [
    { key: 'ALL', label: 'All' },
    { key: 'ACTIVE', label: 'Active' },
    { key: 'INACTIVE', label: 'Inactive' },
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      {/* Hero Banner Block: Theme Indigo & Blue Lễ Tân */}
      <div className="mb-1">
        <div className="relative z-10 space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-blue-700" />
            <span>Front-desk member support</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight leading-tight text-zinc-900">
            Look up <span className="text-brand-700">membership details</span>
          </h2>
          <p className="text-zinc-600 text-xs sm:text-sm max-w-xl leading-relaxed">
            Search members by card ID (FL-00007), name, phone number or email.
          </p>
        </div>
      </div>

      {/* Search & Status Filter Bar */}
      <Card className="p-4 border-zinc-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="w-full sm:max-w-md">
          <Input
            placeholder="Enter FL-00007, a name, phone number or email..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            icon={Search}
          />
        </div>

        <div className="inline-flex items-center gap-1.5 self-start sm:self-auto">
          {filterTabs.map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-zinc-900 text-white shadow-xs'
                    : 'bg-zinc-100/80 text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </Card>

      {/* Data Table Card */}
      <Card className="p-6 border-zinc-200/80">
        {loading ? (
          <Spinner size="md" className="my-8" />
        ) : filteredMembers.length === 0 ? (
          <div className="py-10 text-center text-xs text-zinc-500">
            No members match your search.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-100 text-zinc-500 uppercase font-semibold">
                  <th className="pb-3 whitespace-nowrap">Card ID</th>
                  <th className="pb-3 whitespace-nowrap">Full name</th>
                  <th className="pb-3 whitespace-nowrap">Contact</th>
                  <th className="pb-3 whitespace-nowrap">Packages</th>
                  <th className="pb-3 whitespace-nowrap">Valid until</th>
                  <th className="pb-3 whitespace-nowrap">Card status</th>
                  <th className="pb-3 whitespace-nowrap text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 text-zinc-700 font-medium">
                {filteredMembers.map((m) => {
                  const currentStatus = normalizeStatus(m.status);
                  const isActive = currentStatus === 'ACTIVE';

                  return (
                    <tr key={m.id} className="hover:bg-zinc-50/60 transition-colors">
                      <td className="py-3.5 font-mono font-bold text-zinc-900 whitespace-nowrap">
                        {m.memberCode || formatMemberCode(m.id)}
                      </td>
                      <td className="py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={m.fullName} src={m.avatarUrl} size="xs" />
                          <span className="font-bold text-zinc-900">{m.fullName}</span>
                        </div>
                      </td>
                      <td className="py-3.5 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          {m.phone || '—'}
                          {m.phone &&
                            (m.phoneVerified ? (
                              <span
                                title="Phone verified at the desk"
                                className="text-xs font-bold text-green-700 bg-green-50 border border-green-200 px-1.5 rounded-full"
                              >
                                Verify
                              </span>
                            ) : (
                              <span
                                title="Phone not verified"
                                className="text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 px-1.5 rounded-full"
                              >
                                Not verified
                              </span>
                            ))}
                        </span>
                        <span className="block text-xs text-zinc-500">{m.email || ''}</span>
                      </td>
                      <td className="py-3.5 font-semibold text-brand-700 whitespace-nowrap">
                        {m.packageTitle || 'No package'}
                      </td>
                      <td className="py-3.5 font-medium text-zinc-800 whitespace-nowrap">
                        {m.endDate ? (
                          <div>
                            <span>{formatDate(m.endDate)}</span>
                            {m.remainingDays !== null && m.remainingDays !== undefined && (
                              <span className="block text-xs text-zinc-500">
                                {m.remainingDays >= 0
                                  ? `${m.remainingDays} days left`
                                  : `Overdue ${Math.abs(m.remainingDays)} days`}
                              </span>
                            )}
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-3.5 whitespace-nowrap">
                        <select
                          aria-label="Card status"
                          value={currentStatus}
                          onChange={(e) => handleStatusChange(m.id, e.target.value)}
                          className={`rounded-full px-3 py-1 text-xs font-semibold border outline-none cursor-pointer transition-colors ${
                            isActive
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100/70'
                              : 'bg-zinc-100 text-zinc-600 border-zinc-200 hover:bg-zinc-200/70'
                          }`}
                        >
                          <option value="ACTIVE" className="bg-white text-emerald-700 font-semibold">
                            Active
                          </option>
                          <option value="INACTIVE" className="bg-white text-zinc-700 font-semibold">
                            Inactive
                          </option>
                        </select>
                      </td>
                      <td className="py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            title="View card"
                            aria-label="View card"
                            onClick={() => handleOpenDetail(m.id)}
                            className="group relative inline-flex items-center justify-center p-2 rounded-lg border border-zinc-200/80 bg-white text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50 transition-colors cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                            <span className="pointer-events-none absolute -top-8 right-0 z-10 whitespace-nowrap rounded-md bg-zinc-900 px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-sm transition-opacity duration-150 group-hover:opacity-100">
                              View card
                            </span>
                          </button>

                          <button
                            type="button"
                            title="Remove"
                            aria-label="Remove"
                            onClick={() => handleRemoveMember(m)}
                            className="group relative inline-flex items-center justify-center p-2 rounded-lg border border-rose-200 bg-rose-50/70 text-rose-600 hover:bg-rose-100 hover:text-rose-700 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                            <span className="pointer-events-none absolute -top-8 right-0 z-10 whitespace-nowrap rounded-md bg-zinc-900 px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-sm transition-opacity duration-150 group-hover:opacity-100">
                              Remove
                            </span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Member Detail Modal */}
      {(selectedDetail || detailLoading) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/55 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-3xl p-6 shadow-2xl border border-zinc-200 space-y-5">
            {detailLoading ? (
              <Spinner size="md" className="my-8" />
            ) : (
              selectedDetail && (
                <>
                  <div className="flex items-start justify-between border-b border-zinc-100 pb-4">
                    <div className="flex items-center gap-3.5">
                      <Avatar name={selectedDetail.fullName} src={selectedDetail.avatarUrl} size="lg" />
                      <div>
                        <span className="text-xs font-mono font-bold text-zinc-500">
                          {selectedDetail.memberCode || formatMemberCode(selectedDetail.id)}
                        </span>
                        <h3 className="text-lg font-extrabold text-zinc-900">{selectedDetail.fullName}</h3>
                        <div className="mt-1">
                          <Badge size="sm" status={selectedDetail.status}>
                            {selectedDetail.status}
                          </Badge>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedDetail(null)}
                      className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="flex items-center gap-2 text-zinc-600">
                      <Phone className="w-3.5 h-3.5 text-zinc-400" />
                      <span>{selectedDetail.phone || 'No phone number'}</span>
                    </div>
                    <div className="flex items-center gap-2 text-zinc-600">
                      <Mail className="w-3.5 h-3.5 text-zinc-400" />
                      <span className="truncate">{selectedDetail.email || 'No email'}</span>
                    </div>
                    <div className="flex items-center gap-2 text-zinc-600 sm:col-span-2">
                      <MapPin className="w-3.5 h-3.5 text-zinc-400" />
                      <span>{selectedDetail.address || 'No address'}</span>
                    </div>
                  </div>

                  {/* Xác thực SĐT tại quầy / gắn - thu hồi số */}
                  <PhoneVerificationPanel member={selectedDetail} onUpdated={handlePhoneUpdated} compact />

                  {resetResult && (
                    <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-amber-900">
                          One-time temporary password
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(resetResult.temporaryPassword);
                            showToast('Temporary password copied.', 'info');
                          }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-amber-200 text-amber-900 font-bold cursor-pointer hover:bg-amber-100"
                        >
                          <Copy className="w-3 h-3" /> Copy
                        </button>
                      </div>
                      <p className="text-zinc-700">
                        Sign-in ID: <strong className="font-mono">{resetResult.loginIdentifier}</strong> ·
                        Password: <strong className="font-mono text-rose-700">{resetResult.temporaryPassword}</strong>
                      </p>
                    </div>
                  )}

                  <div className="p-4 rounded-2xl bg-zinc-50 border border-zinc-100 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-zinc-500">Current package:</span>
                      <span className="font-bold text-zinc-900">
                        {selectedDetail.packageTitle || 'No package'}
                      </span>
                    </div>
                    {selectedDetail.trainerName && (
                      <div className="flex justify-between">
                        <span className="text-zinc-500">Trainer:</span>
                        <span className="font-semibold text-brand-700">{selectedDetail.trainerName}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-zinc-500">Valid:</span>
                      <span className="font-semibold text-zinc-800">
                        {selectedDetail.startDate && selectedDetail.endDate
                          ? `${formatDate(selectedDetail.startDate)} → ${formatDate(selectedDetail.endDate)}`
                          : '—'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-500">Last check-in:</span>
                      <span className="font-medium text-zinc-700 flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-zinc-400" />
                        {selectedDetail.lastCheckInAt ? formatDateTime(selectedDetail.lastCheckInAt) : 'Never checked in'}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap justify-end gap-2 pt-1">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      isLoading={resettingPassword}
                      onClick={handleResetPassword}
                    >
                      <KeyRound className="w-3.5 h-3.5" /> Reset password
                    </Button>
                    <Link to="/staff/check-in" className="inline-flex">
                      <Button type="button" variant="primary" size="sm">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Open check-in
                      </Button>
                    </Link>
                    <Link to="/staff/pos" className="inline-flex">
                      <Button type="button" variant="emerald" size="sm">
                        <Receipt className="w-3.5 h-3.5" /> Sell / renew at POS
                      </Button>
                    </Link>
                  </div>
                </>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default StaffMemberLookupPage;