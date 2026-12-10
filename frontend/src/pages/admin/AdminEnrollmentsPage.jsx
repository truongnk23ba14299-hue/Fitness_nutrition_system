import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Sparkles,
  Printer,
  Layers,
  Search,
  Eye,
  Lock,
  Unlock,
  Package,
  CreditCard,
  Calendar,
} from 'lucide-react';
import { packageService } from '../../services/packageService';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/common/Modal';
import PrintableInvoiceModal, { formatPaymentMethodLabel } from '../../components/common/PrintableInvoiceModal';
import { formatDate, formatDateTime } from '../../utils/dateUtils';

const formatShortPackage = (title = '', durationMonths) => {
  const raw = String(title || '').trim();
  if (!raw) return '—';

  const cleaned = raw
    .replace(/^gói\s+/i, '')
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const shortText = cleaned.length > 18 ? `${cleaned.slice(0, 18).trim()}…` : cleaned;
  const term =
    Number(durationMonths) > 0
      ? `${durationMonths}m`
      : /ngày|daily/i.test(raw)
      ? '1d'
      : '';

  return term ? `${shortText} (${term})` : shortText;
};

// Nút chỉ hiển thị icon, rê chuột vào sẽ hiện tooltip chữ
const IconActionButton = ({
  icon: Icon,
  label,
  variant = 'neutral',
  disabled = false,
  tooltipBottom = false,
  onClick,
}) => {
  const styles = {
    neutral: 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900',
    primary: 'border-brand-300 bg-brand-50 text-brand-700 hover:bg-brand-100',
    danger: 'border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 hover:text-rose-700',
  };

  return (
    <div className="relative inline-flex group">
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={label}
        title={label}
        className={`w-8 h-8 rounded-lg border inline-flex items-center justify-center transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500/40 ${
          disabled ? 'opacity-50 cursor-not-allowed ' : 'cursor-pointer '
        }${styles[variant] || styles.neutral}`}
      >
        <Icon className="w-4 h-4" />
      </button>
      <span
        role="tooltip"
        className={`pointer-events-none absolute right-0 z-30 whitespace-nowrap rounded-md bg-zinc-900 px-2 py-1 text-[11px] font-semibold text-white shadow-md opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100 ${
          tooltipBottom ? 'top-full mt-1.5' : 'bottom-full mb-1.5'
        }`}
      >
        {label}
      </span>
    </div>
  );
};

export const AdminEnrollmentsPage = () => {
  const { showToast } = useToast();
  const confirm = useConfirm();

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [contractDoc, setContractDoc] = useState(null);
  const [selectedEnrollment, setSelectedEnrollment] = useState(null);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const data = await packageService.getAdminEnrollments('');
      setReport(data);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t load memberships.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleUpdateStatus = async (id, backendStatus, labelText) => {
    setBusyId(id);
    try {
      const updated = await packageService.updateEnrollmentStatus(id, backendStatus);
      setSelectedEnrollment((prev) =>
        prev && prev.enrollmentId === id ? { ...prev, ...(updated || {}), status: backendStatus } : prev
      );
      showToast(`Updated membership #${id} to ${labelText}.`, 'success');
      await loadReport();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Status update failed.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  // Bấm ổ khóa: CANCELLED (Locked) <-> ACTIVE (Active)
  const handleToggleLock = async (enr) => {
    const isLocked = enr.status === 'CANCELLED';
    const nextLocked = !isLocked;
    const actionText = nextLocked ? 'Lock' : 'Unlock';

    const ok = await confirm({
      title: `${actionText} membership`,
      message: `Are you sure you want to ${actionText.toLowerCase()} membership #${enr.enrollmentId} (${enr.userFullName})?`,
      confirmLabel: actionText,
      danger: nextLocked,
    });
    if (!ok) return;

    await handleUpdateStatus(
      enr.enrollmentId,
      nextLocked ? 'CANCELLED' : 'ACTIVE',
      nextLocked ? 'Locked' : 'Active'
    );
  };

  const allEnrollments = report?.enrollments || [];
  const activeCount = useMemo(
    () => allEnrollments.filter((e) => e.status === 'ACTIVE').length,
    [allEnrollments]
  );
  const inactiveCount = useMemo(
    () => allEnrollments.filter((e) => e.status !== 'ACTIVE' && e.status !== 'CANCELLED').length,
    [allEnrollments]
  );
  const lockedCount = useMemo(
    () => allEnrollments.filter((e) => e.status === 'CANCELLED').length,
    [allEnrollments]
  );

  // Tự động đối chiếu khi gõ keyword + lọc Active / Inactive
  const filteredEnrollments = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return allEnrollments.filter((enr) => {
      if (statusFilter === 'ACTIVE' && enr.status !== 'ACTIVE') return false;
      if (statusFilter === 'INACTIVE' && (enr.status === 'ACTIVE' || enr.status === 'CANCELLED')) {
        return false;
      }

      if (!kw) return true;
      const haystacks = [
        `#${enr.enrollmentId}`,
        String(enr.enrollmentId),
        enr.userFullName,
        enr.userEmail,
        enr.packageTitle,
        formatShortPackage(enr.packageTitle, enr.durationMonths),
        enr.payment?.paymentCode,
      ];
      return haystacks.some((val) => val && String(val).toLowerCase().includes(kw));
    });
  }, [allEnrollments, keyword, statusFilter]);

  const buildContractDoc = (enr) => {
    const isPaid = enr.status === 'ACTIVE' || enr.status === 'EXPIRED';
    return {
      type: 'CONTRACT',
      code: enr.payment?.invoiceNo || `INV-PKG-${enr.enrollmentId}`,
      paymentCode: enr.payment?.paymentCode,
      paidAt: enr.payment?.paidAt,
      date: enr.startDate || enr.createdAt,
      customerName: enr.userFullName,
      customerEmail: enr.userEmail,
      paymentMethod: enr.paymentMethod,
      paymentStatus: isPaid ? 'PAID' : enr.status,
      isPaid,
      statusLabel:
        enr.status === 'ACTIVE'
          ? 'ACTIVE MEMBERSHIP'
          : enr.status === 'CANCELLED'
          ? 'LOCKED MEMBERSHIP'
          : 'INACTIVE MEMBERSHIP',
      period: `${formatDate(enr.startDate)} – ${formatDate(enr.endDate)}`,
      note: enr.notes,
      items: [
        {
          name: enr.packageTitle,
          quantity: 1,
          unitPrice: Number(enr.subtotal ?? enr.totalPrice) || 0,
          total: Number(enr.subtotal ?? enr.totalPrice) || 0,
        },
      ],
      subtotal: Number(enr.subtotal ?? enr.totalPrice) || 0,
      discountAmount: Number(enr.discountAmount) || 0,
      voucherCode: enr.voucherCode,
      totalAmount: Number(enr.totalPrice) || 0,
    };
  };

  const formatPrice = (val) =>
    new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'VND' }).format(val || 0);

  if (loading && !report) return <Spinner size="lg" className="my-12" />;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Hero Banner */}
      <div className="mb-1">
        <div className="relative z-10 space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-50 border border-brand-200 text-brand-700 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-brand-700" />
            <span>Membership &amp; payment management</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight leading-tight text-zinc-900">
            Manage <span className="text-brand-700">Memberships &amp; package revenue</span>
          </h2>
          <p className="text-zinc-600 text-xs sm:text-sm max-w-xl leading-relaxed">
            Manage member packages, toggle Active / Inactive status, print invoices and lock contracts.
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5 border-zinc-200/80 bg-green-50/40">
          <span className="text-xs font-bold text-brand-700 uppercase tracking-wider block">
            Collected package revenue
          </span>
          <div className="text-2xl font-extrabold text-zinc-900 mt-1">{formatPrice(report?.totalRevenue)}</div>
        </Card>

        <Card className="p-5 border-zinc-200/80">
          <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider block">
            Total memberships
          </span>
          <div className="text-2xl font-extrabold text-zinc-900 mt-1">{report?.totalEnrollments || 0}</div>
        </Card>

        <Card className="p-5 border-zinc-200/80 bg-blue-50/40">
          <span className="text-xs font-bold text-blue-700 uppercase tracking-wider block">Active</span>
          <div className="text-2xl font-extrabold text-blue-800 mt-1">{activeCount}</div>
        </Card>

        <Card className="p-5 border-zinc-200/80 bg-amber-50/40">
          <span className="text-xs font-bold text-amber-700 uppercase tracking-wider block">
            Inactive / Locked
          </span>
          <div className="text-2xl font-extrabold text-amber-800 mt-1">
            {inactiveCount} inactive · {lockedCount} locked
          </div>
        </Card>
      </div>

      {/* Auto Search + Active/Inactive Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-zinc-200/80">
        <div className="relative w-full md:max-w-md">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder="Search by member name, email, code or package..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            className="w-full bg-zinc-50 text-xs pl-10 pr-4 py-2.5 rounded-xl border border-zinc-200 outline-none focus:border-brand-500"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
          {[
            { id: 'ALL', label: `All (${allEnrollments.length})` },
            { id: 'ACTIVE', label: `Active (${activeCount})` },
            { id: 'INACTIVE', label: `Inactive (${inactiveCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-xl whitespace-nowrap transition-colors cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-zinc-900 text-white'
                  : 'bg-white text-zinc-600 border border-zinc-200 hover:bg-zinc-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filteredEnrollments.length === 0 ? (
        <Card className="p-8 border-zinc-200/80">
          <EmptyState
            icon={Layers}
            title="No matching memberships"
            description="Try a different search keyword or status filter."
          />
        </Card>
      ) : (
        <>
          {/* Mobile Card List (< md) */}
          <div className="grid grid-cols-1 gap-3.5 md:hidden">
            {filteredEnrollments.map((enr) => {
              const isLocked = enr.status === 'CANCELLED';
              const isActive = enr.status === 'ACTIVE';
              return (
                <Card key={enr.enrollmentId} className="p-4 space-y-3 border-zinc-200/90">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-zinc-500">
                        #{enr.enrollmentId} · {enr.payment?.paymentCode || enr.paymentMethod || 'VIETQR'}
                      </span>
                      <h4 className="font-bold text-zinc-900 text-sm truncate">{enr.userFullName}</h4>
                      <p className="text-xs font-semibold text-brand-700 truncate" title={enr.packageTitle}>
                        {formatShortPackage(enr.packageTitle, enr.durationMonths)}
                      </p>
                    </div>
                    {isLocked ? (
                      <Badge size="sm" status="LOCKED">Locked</Badge>
                    ) : (
                      <select
                        aria-label={`Status of membership #${enr.enrollmentId}`}
                        value={isActive ? 'ACTIVE' : 'INACTIVE'}
                        disabled={busyId === enr.enrollmentId}
                        onChange={(e) => {
                          const next = e.target.value === 'ACTIVE' ? 'ACTIVE' : 'EXPIRED';
                          handleUpdateStatus(
                            enr.enrollmentId,
                            next,
                            e.target.value === 'ACTIVE' ? 'Active' : 'Inactive'
                          );
                        }}
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold outline-none cursor-pointer transition-colors ${
                          isActive
                            ? 'bg-green-50 text-green-800 border-green-200'
                            : 'bg-zinc-100 text-zinc-700 border-zinc-200'
                        } ${busyId === enr.enrollmentId ? 'opacity-60 cursor-not-allowed' : ''}`}
                      >
                        <option value="ACTIVE">Active</option>
                        <option value="INACTIVE">Inactive</option>
                      </select>
                    )}
                  </div>

                  <div className="p-2.5 rounded-xl bg-zinc-50 text-xs space-y-1 text-zinc-600">
                    <div className="flex justify-between">
                      <span>Fee:</span>
                      <span className="font-extrabold text-zinc-900">{formatPrice(enr.totalPrice)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Payment:</span>
                      <span className="font-semibold text-zinc-800">
                        {formatPaymentMethodLabel(enr.paymentMethod)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Term:</span>
                      <span className="font-semibold text-zinc-800">
                        {formatDate(enr.startDate)} – {formatDate(enr.endDate)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-1.5 pt-1">
                    <IconActionButton
                      icon={Printer}
                      label="Print invoice"
                      onClick={() => setContractDoc(buildContractDoc(enr))}
                    />
                    <IconActionButton
                      icon={Eye}
                      label="View details"
                      onClick={() => setSelectedEnrollment(enr)}
                    />
                    <IconActionButton
                      icon={isLocked ? Unlock : Lock}
                      label={isLocked ? 'Unlock' : 'Lock'}
                      variant={isLocked ? 'primary' : 'danger'}
                      disabled={busyId === enr.enrollmentId}
                      onClick={() => handleToggleLock(enr)}
                    />
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Desktop Table (>= md) */}
          <Card className="hidden md:block p-6 border-zinc-200/80">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-100 text-zinc-500 uppercase font-semibold">
                    <th className="pb-3 whitespace-nowrap">Membership</th>
                    <th className="pb-3 whitespace-nowrap">Clients</th>
                    <th className="pb-3 whitespace-nowrap">Package</th>
                    <th className="pb-3 whitespace-nowrap">Amount &amp; payment</th>
                    <th className="pb-3 whitespace-nowrap">Term</th>
                    <th className="pb-3 whitespace-nowrap">Status</th>
                    <th className="pb-3 whitespace-nowrap text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-zinc-700 font-medium">
                  {filteredEnrollments.map((enr, idx) => {
                    const isLocked = enr.status === 'CANCELLED';
                    const isActive = enr.status === 'ACTIVE';
                    return (
                      <tr key={enr.enrollmentId} className="hover:bg-zinc-50/50">
                        <td className="py-3.5 whitespace-nowrap">
                          <span className="font-bold text-zinc-900 block">#{enr.enrollmentId}</span>
                          {enr.payment?.paymentCode && (
                            <span className="text-xs font-semibold text-zinc-500">{enr.payment.paymentCode}</span>
                          )}
                        </td>
                        <td className="py-3.5 whitespace-nowrap">
                          <span className="font-bold text-zinc-900 block whitespace-nowrap">{enr.userFullName}</span>
                          <span className="text-xs text-zinc-500 whitespace-nowrap">{enr.userEmail || '—'}</span>
                        </td>
                        <td
                          className="py-3.5 font-semibold text-zinc-800 whitespace-nowrap"
                          title={enr.packageTitle}
                        >
                          {formatShortPackage(enr.packageTitle, enr.durationMonths)}
                        </td>
                        <td className="py-3.5 whitespace-nowrap">
                          <span className="font-extrabold text-zinc-900 block">{formatPrice(enr.totalPrice)}</span>
                          <span className="text-xs text-zinc-500">{formatPaymentMethodLabel(enr.paymentMethod)}</span>
                        </td>
                        <td className="py-3.5 whitespace-nowrap">
                          <span className="font-semibold text-zinc-700">
                            {formatDate(enr.startDate)} – {formatDate(enr.endDate)}
                          </span>
                        </td>
                        <td className="py-3.5 whitespace-nowrap">
                          {isLocked ? (
                            <Badge size="sm" status="LOCKED">Locked</Badge>
                          ) : (
                            <select
                              aria-label={`Status of membership #${enr.enrollmentId}`}
                              value={isActive ? 'ACTIVE' : 'INACTIVE'}
                              disabled={busyId === enr.enrollmentId}
                              onChange={(e) => {
                                const next = e.target.value === 'ACTIVE' ? 'ACTIVE' : 'EXPIRED';
                                handleUpdateStatus(
                                  enr.enrollmentId,
                                  next,
                                  e.target.value === 'ACTIVE' ? 'Active' : 'Inactive'
                                );
                              }}
                              className={`rounded-full border px-2.5 py-1 text-xs font-semibold outline-none cursor-pointer transition-colors ${
                                isActive
                                  ? 'bg-green-50 text-green-800 border-green-200 hover:bg-green-100/70'
                                  : 'bg-zinc-100 text-zinc-700 border-zinc-200 hover:bg-zinc-200/70'
                              } ${busyId === enr.enrollmentId ? 'opacity-60 cursor-not-allowed' : ''}`}
                            >
                              <option value="ACTIVE">Active</option>
                              <option value="INACTIVE">Inactive</option>
                            </select>
                          )}
                        </td>
                        <td className="py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <IconActionButton
                              icon={Printer}
                              label="Print invoice"
                              tooltipBottom={idx === 0}
                              onClick={() => setContractDoc(buildContractDoc(enr))}
                            />
                            <IconActionButton
                              icon={Eye}
                              label="View details"
                              tooltipBottom={idx === 0}
                              onClick={() => setSelectedEnrollment(enr)}
                            />
                            <IconActionButton
                              icon={isLocked ? Unlock : Lock}
                              label={isLocked ? 'Unlock' : 'Lock'}
                              variant={isLocked ? 'primary' : 'danger'}
                              disabled={busyId === enr.enrollmentId}
                              tooltipBottom={idx === 0}
                              onClick={() => handleToggleLock(enr)}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      {/* View Details Modal */}
      <Modal
        isOpen={Boolean(selectedEnrollment)}
        onClose={() => setSelectedEnrollment(null)}
        title={selectedEnrollment ? `Membership details · #${selectedEnrollment.enrollmentId}` : 'Membership details'}
        maxWidth="max-w-lg"
        footer={
          selectedEnrollment && (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setContractDoc(buildContractDoc(selectedEnrollment))}
              >
                <Printer className="w-3.5 h-3.5" /> Print invoice
              </Button>
              <Button
                variant={selectedEnrollment.status === 'CANCELLED' ? 'primary' : 'danger'}
                size="sm"
                disabled={busyId === selectedEnrollment.enrollmentId}
                onClick={() => handleToggleLock(selectedEnrollment)}
              >
                {selectedEnrollment.status === 'CANCELLED' ? (
                  <>
                    <Unlock className="w-3.5 h-3.5" /> Unlock
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5" /> Lock
                  </>
                )}
              </Button>
              <Button variant="secondary" size="sm" onClick={() => setSelectedEnrollment(null)}>
                Close
              </Button>
            </>
          )
        }
      >
        {selectedEnrollment && (
          <div className="space-y-4 text-xs">
            <div className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/80">
              <div className="min-w-0">
                <p className="text-sm font-bold text-zinc-900 truncate">{selectedEnrollment.userFullName}</p>
                <p className="text-xs text-zinc-500 truncate">{selectedEnrollment.userEmail || 'No email'}</p>
                <p className="text-xs text-zinc-500 mt-1">
                  Created: {selectedEnrollment.createdAt ? formatDateTime(selectedEnrollment.createdAt) : '—'}
                </p>
              </div>
              {selectedEnrollment.status === 'CANCELLED' ? (
                <Badge size="sm" status="LOCKED">Locked</Badge>
              ) : (
                <Badge size="sm" tone={selectedEnrollment.status === 'ACTIVE' ? 'success' : 'neutral'}>
                  {selectedEnrollment.status === 'ACTIVE' ? 'Active' : 'Inactive'}
                </Badge>
              )}
            </div>

            <div className="p-3.5 rounded-xl bg-white border border-zinc-200 space-y-2">
              <h4 className="font-bold text-zinc-800 uppercase tracking-wider flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5 text-brand-600" /> Package information
              </h4>
              <p className="text-sm font-bold text-zinc-900">{selectedEnrollment.packageTitle}</p>
              {selectedEnrollment.durationMonths ? (
                <p className="text-zinc-600">
                  Duration: <strong>{selectedEnrollment.durationMonths} month(s)</strong>
                </p>
              ) : null}
              {selectedEnrollment.scheduleDetails && (
                <p className="text-zinc-600">
                  Schedule: <strong>{selectedEnrollment.scheduleDetails}</strong>
                </p>
              )}
              {selectedEnrollment.benefits && (
                <p className="text-zinc-600">
                  Benefits: <span>{selectedEnrollment.benefits}</span>
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-white border border-zinc-200 space-y-1">
                <span className="text-[11px] font-semibold text-zinc-500 uppercase flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" /> Term
                </span>
                <p className="font-bold text-zinc-900">
                  {formatDate(selectedEnrollment.startDate)} – {formatDate(selectedEnrollment.endDate)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-white border border-zinc-200 space-y-1">
                <span className="text-[11px] font-semibold text-zinc-500 uppercase flex items-center gap-1">
                  <CreditCard className="w-3.5 h-3.5" /> Payment
                </span>
                <p className="font-bold text-zinc-900">
                  {formatPaymentMethodLabel(selectedEnrollment.paymentMethod)}
                </p>
                {selectedEnrollment.payment?.paymentCode && (
                  <p className="text-[11px] text-zinc-500">Code: {selectedEnrollment.payment.paymentCode}</p>
                )}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/80 space-y-1.5">
              <div className="flex justify-between text-zinc-600">
                <span>Subtotal</span>
                <span>{formatPrice(selectedEnrollment.subtotal ?? selectedEnrollment.totalPrice)}</span>
              </div>
              {Number(selectedEnrollment.discountAmount) > 0 && (
                <div className="flex justify-between text-green-700">
                  <span>
                    Discount {selectedEnrollment.voucherCode ? `(${selectedEnrollment.voucherCode})` : ''}
                  </span>
                  <span>-{formatPrice(selectedEnrollment.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-extrabold text-zinc-900 pt-1.5 border-t border-zinc-200">
                <span>Total paid</span>
                <span className="text-brand-700">{formatPrice(selectedEnrollment.totalPrice)}</span>
              </div>
              {selectedEnrollment.notes && (
                <p className="text-zinc-600 pt-1.5 border-t border-zinc-200">
                  <strong>Notes:</strong> {selectedEnrollment.notes}
                </p>
              )}
            </div>
          </div>
        )}
      </Modal>

      <PrintableInvoiceModal
        isOpen={!!contractDoc}
        onClose={() => setContractDoc(null)}
        doc={contractDoc}
      />
    </div>
  );
};

export default AdminEnrollmentsPage;