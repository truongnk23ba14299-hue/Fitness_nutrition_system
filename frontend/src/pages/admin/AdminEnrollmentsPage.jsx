import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Sparkles, Printer, Layers } from 'lucide-react';
import { packageService } from '../../services/packageService';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';
import PrintableInvoiceModal, { formatPaymentMethodLabel } from '../../components/common/PrintableInvoiceModal';
import { formatDate } from '../../utils/dateUtils';

export const AdminEnrollmentsPage = () => {
  const { showToast } = useToast();
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [contractDoc, setContractDoc] = useState(null);

  const loadReport = useCallback(
    async (kw = keyword) => {
      setLoading(true);
      try {
        const data = await packageService.getAdminEnrollments(kw);
        setReport(data);
      } catch (err) {
        showToast(getApiErrorMessage(err, 'Couldn’t load memberships.'), 'error');
      } finally {
        setLoading(false);
      }
    },
    [keyword, showToast]
  );

  useEffect(() => {
    loadReport('');
  }, []);

  const handleUpdateStatus = async (id, newStatus) => {
    try {
      await packageService.updateEnrollmentStatus(id, newStatus);
      showToast(`Updated membership #${id} to ${newStatus}!`, 'success');
      loadReport(keyword);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Status update failed.'), 'error');
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadReport(keyword);
  };

  const allEnrollments = report?.enrollments || [];
  const pendingPaymentCount = useMemo(
    () => allEnrollments.filter((e) => e.status === 'PENDING_PAYMENT').length,
    [allEnrollments]
  );

  const filteredEnrollments = useMemo(() => {
    if (statusFilter === 'ALL') return allEnrollments;
    return allEnrollments.filter((e) => e.status === statusFilter);
  }, [allEnrollments, statusFilter]);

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
          : enr.status === 'PENDING_PAYMENT'
          ? 'AWAITING PAYMENT'
          : enr.status,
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

        <div className="relative z-10 space-y-3.5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-50 border border-brand-200 text-brand-700 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-brand-700" />
            <span>Membership & payment management</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight leading-tight text-zinc-900">
            Manage <span className="text-brand-700">Memberships & package revenue</span>
          </h2>
          <p className="text-zinc-600 text-xs sm:text-sm max-w-xl leading-relaxed">
            Track PENDING_PAYMENT / ACTIVE / EXPIRED / CANCELLED memberships. Revenue only counts paid memberships (ACTIVE & EXPIRED).
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5 border-zinc-200/80 bg-green-50/40">
          <span className="text-xs font-bold text-brand-700 uppercase tracking-wider block">Collected package revenue</span>
          <div className="text-2xl font-extrabold text-zinc-900 mt-1">{formatPrice(report?.totalRevenue)}</div>
        </Card>

        <Card className="p-5 border-zinc-200/80">
          <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider block">Total memberships</span>
          <div className="text-2xl font-extrabold text-zinc-900 mt-1">{report?.totalEnrollments || 0}</div>
        </Card>

        <Card className="p-5 border-zinc-200/80 bg-blue-50/40">
          <span className="text-xs font-bold text-blue-700 uppercase tracking-wider block">Active (ACTIVE)</span>
          <div className="text-2xl font-extrabold text-blue-800 mt-1">{report?.activeCount || 0}</div>
        </Card>

        <Card className="p-5 border-zinc-200/80 bg-amber-50/40">
          <span className="text-xs font-bold text-amber-700 uppercase tracking-wider block">Awaiting payment / expired</span>
          <div className="text-2xl font-extrabold text-amber-800 mt-1">
            {pendingPaymentCount} pending · {(report?.expiredCount || 0) + (report?.cancelledCount || 0)} expired/cancelled
          </div>
        </Card>
      </div>

      {/* Search + Status Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <Card className="p-3 border-zinc-200/80 w-full md:max-w-md">
          <form onSubmit={handleSearchSubmit} className="flex gap-2">
            <input
              type="text"
              placeholder="Search by member name, email or package..."
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              className="w-full bg-zinc-50 text-xs pl-3 pr-3 py-2 rounded-xl border border-zinc-200 outline-none focus:border-brand-500"
            />
            <Button type="submit" variant="primary" size="sm">
              Search
            </Button>
          </form>
        </Card>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {[
            { id: 'ALL', label: 'All' },
            { id: 'PENDING_PAYMENT', label: `Awaiting payment (${pendingPaymentCount})` },
            { id: 'ACTIVE', label: 'Active' },
            { id: 'EXPIRED', label: 'Expired' },
            { id: 'CANCELLED', label: 'Cancelled' },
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
            description="Try a different search term or status filter."
          />
        </Card>
      ) : (
        <>
          {/* Mobile Card List (< md) */}
          <div className="grid grid-cols-1 gap-3.5 md:hidden">
            {filteredEnrollments.map((enr) => (
              <Card key={enr.enrollmentId} className="p-4 space-y-3 border-zinc-200/90">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-zinc-500">
                      #{enr.enrollmentId} · {enr.payment?.paymentCode || enr.paymentMethod || 'VIETQR'}
                    </span>
                    <h4 className="font-bold text-zinc-900 text-sm truncate">{enr.userFullName}</h4>
                    <p className="text-xs font-semibold text-brand-700 line-clamp-1">{enr.packageTitle}</p>
                  </div>
                  <Badge size="sm" status={enr.status}>{enr.status}</Badge>
                </div>

                <div className="p-2.5 rounded-xl bg-zinc-50 text-xs space-y-1 text-zinc-600">
                  <div className="flex justify-between">
                    <span>Fee:</span>
                    <span className="font-extrabold text-zinc-900">{formatPrice(enr.totalPrice)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Payment:</span>
                    <span className="font-semibold text-zinc-800">{formatPaymentMethodLabel(enr.paymentMethod)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Term:</span>
                    <span className="font-semibold text-zinc-800">
                      {formatDate(enr.startDate)} – {formatDate(enr.endDate)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <Button
                    variant="secondary"
                    size="sm"
                    className="flex-1 py-2"
                    onClick={() => setContractDoc(buildContractDoc(enr))}
                  >
                    <Printer className="w-3.5 h-3.5" /> Print
                  </Button>
                  {enr.status !== 'ACTIVE' && enr.status !== 'CANCELLED' && (
                    <Button
                      variant="emerald"
                      size="sm"
                      className="flex-1 py-2"
                      onClick={() => handleUpdateStatus(enr.enrollmentId, 'ACTIVE')}
                    >
                      {enr.status === 'PENDING_PAYMENT' ? 'Collect & activate' : 'Activate'}
                    </Button>
                  )}
                  {enr.status !== 'CANCELLED' && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="py-2 text-rose-700 bg-rose-50/50 hover:bg-rose-100"
                      onClick={() => handleUpdateStatus(enr.enrollmentId, 'CANCELLED')}
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              </Card>
            ))}
          </div>

          {/* Desktop Table (>= md) */}
          <Card className="hidden md:block p-6 border-zinc-200/80">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-100 text-zinc-500 uppercase font-semibold">
                    <th className="pb-3 whitespace-nowrap">Membership</th>
                    <th className="pb-3 whitespace-nowrap">Clients</th>
                    <th className="pb-3 whitespace-nowrap">Packages</th>
                    <th className="pb-3 whitespace-nowrap">Amount & payment</th>
                    <th className="pb-3 whitespace-nowrap">Term</th>
                    <th className="pb-3 whitespace-nowrap">Status</th>
                    <th className="pb-3 whitespace-nowrap text-right">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-zinc-700 font-medium">
                  {filteredEnrollments.map((enr) => (
                    <tr key={enr.enrollmentId} className="hover:bg-zinc-50/50">
                      <td className="py-3.5 whitespace-nowrap">
                        <span className="font-bold text-zinc-900 block">#{enr.enrollmentId}</span>
                        {enr.payment?.paymentCode && (
                          <span className="text-xs font-semibold text-zinc-500">{enr.payment.paymentCode}</span>
                        )}
                      </td>
                      <td className="py-3.5 whitespace-nowrap">
                        <span className="font-bold text-zinc-900 block whitespace-nowrap">{enr.userFullName}</span>
                        <span className="text-xs text-zinc-500 whitespace-nowrap">{enr.userEmail}</span>
                      </td>
                      <td className="py-3.5 font-semibold text-zinc-800 max-w-[200px] truncate whitespace-nowrap">
                        {enr.packageTitle}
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
                        <Badge size="sm" status={enr.status}>{enr.status}</Badge>
                      </td>
                      <td className="py-3.5 text-right space-x-2 whitespace-nowrap">
                        <Button variant="secondary" size="sm" onClick={() => setContractDoc(buildContractDoc(enr))}>
                          <Printer className="w-3.5 h-3.5" /> Print
                        </Button>
                        {enr.status !== 'ACTIVE' && enr.status !== 'CANCELLED' && (
                          <Button
                            variant={enr.status === 'PENDING_PAYMENT' ? 'emerald' : 'secondary'}
                            size="sm"
                            onClick={() => handleUpdateStatus(enr.enrollmentId, 'ACTIVE')}
                          >
                            {enr.status === 'PENDING_PAYMENT' ? 'Collect & activate' : 'Activate'}
                          </Button>
                        )}
                        {enr.status === 'ACTIVE' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-amber-700 hover:bg-amber-50"
                            onClick={() => handleUpdateStatus(enr.enrollmentId, 'EXPIRED')}
                          >
                            Expired
                          </Button>
                        )}
                        {enr.status !== 'CANCELLED' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-rose-700 hover:bg-rose-50"
                            onClick={() => handleUpdateStatus(enr.enrollmentId, 'CANCELLED')}
                          >
                            Cancel
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      <PrintableInvoiceModal
        isOpen={!!contractDoc}
        onClose={() => setContractDoc(null)}
        doc={contractDoc}
      />
    </div>
  );
};

export default AdminEnrollmentsPage;
