import React, { useState, useEffect, useCallback } from 'react';
import {
  Printer,
  Calendar,
  Sparkles,
  Receipt,
  QrCode,
} from 'lucide-react';
import { paymentService } from '../../services/paymentService';
import { getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';
import VietQrModal from '../../components/common/VietQrModal';
import PrintableInvoiceModal, { formatPaymentMethodLabel } from '../../components/common/PrintableInvoiceModal';
import { formatDate } from '../../utils/dateUtils';

export const PaymentHistoryPage = () => {
  const { user, hasRole } = useAuth();
  const { showToast } = useToast();
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeDoc, setActiveDoc] = useState(null);
  const [qrPayment, setQrPayment] = useState(null);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    try {
      const data = await paymentService.getMyPayments();
      setPayments(Array.isArray(data) ? data : []);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t load payment history.'), 'error');
      setPayments([]);
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  const formatPrice = (val) =>
    new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'VND' }).format(val || 0);

  const buildDoc = (p) => {
    const payStatus = String(p.paymentStatus || p.status || '').toUpperCase();
    const isPaid = payStatus === 'PAID';
    return {
      type: p.refType === 'ORDER' ? 'ORDER' : 'CONTRACT',
      code: p.invoiceNo || p.id,
      paymentCode: p.paymentCode,
      date: p.paidAt || p.date,
      paidAt: p.paidAt,
      customerName: user?.fullName || 'FitLife member',
      customerEmail: user?.email,
      paymentMethod: p.paymentMethod,
      paymentStatus: payStatus,
      isPaid,
      statusLabel: isPaid ? 'ĐÃ THANH TOÁN' : payStatus,
      period: p.refType === 'ENROLLMENT' || p.refType === 'POS' ? formatDate(p.date) : null,
      items: (p.items || []).map((it) => ({
        name: it.name,
        quantity: it.quantity,
        unitPrice: Number(it.unitPrice) || 0,
        total: Number(it.total) || 0,
      })),
      description: p.description,
      subtotal: Number(p.subtotal ?? p.amount) || 0,
      discountAmount: Number(p.discountAmount) || 0,
      voucherCode: p.voucherCode,
      totalAmount: Number(p.amount) || 0,
    };
  };

  const openQrForRow = (p) => {
    setQrPayment({
      id: p.paymentId,
      invoiceNo: p.invoiceNo || p.id,
      paymentCode: p.paymentCode,
      refType: p.refType,
      amount: p.amount,
      method: p.paymentMethod,
      status: p.paymentStatus || p.status,
      qrUrl: p.qrUrl,
      bankCode: p.bankCode,
      bankName: p.bankName,
      accountNumber: p.accountNumber,
      accountName: p.accountName,
      expiresAt: p.expiresAt,
      paidAt: p.paidAt,
    });
  };

  if (loading) return <Spinner size="lg" className="my-12" />;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Top Header Banner */}
      <div className="mb-1">

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-brand-50 text-brand-700 border border-brand-200 text-xs font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-brand-700" />
              <span>Transaction history & e-statements</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-semibold text-zinc-900 tracking-tight leading-tight">
              Invoices &{' '}
              <span className="text-brand-700">
                receipts
              </span>
            </h2>
            <p className="text-xs sm:text-sm text-zinc-600 max-w-xl leading-relaxed">
              Look up statements, pay pending VietQR transactions and print official PDF receipts.
            </p>
          </div>
        </div>
      </div>

      {/* Transactions Card */}
      <div className="bg-white rounded-3xl p-6 border border-zinc-200/90 shadow-card">
        <div className="flex items-center justify-between pb-4 border-b border-zinc-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-green-50 text-green-600 flex items-center justify-center font-bold">
              <Receipt className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-zinc-900">E-receipts</h3>
          </div>
          <span className="text-xs text-zinc-500 font-semibold">{payments.length} documents</span>
        </div>

        {payments.length === 0 ? (
          <div className="py-6">
            <EmptyState
              icon={Receipt}
              title="No payments yet"
              description="Invoices will appear here when you buy a package or order supplements."
            />
          </div>
        ) : (
          <>
            {/* Mobile Receipt Cards (< md) */}
            <div className="space-y-3 mt-4 md:hidden">
              {payments.map((p) => {
                const statusBadge = p.paymentStatus || p.status;
                const canPayQr =
                  String(statusBadge).toUpperCase() === 'PENDING' && p.paymentCode && p.qrUrl;
                return (
                  <div
                    key={p.paymentId || p.invoiceNo || p.id}
                    className="p-4 rounded-2xl bg-zinc-50/80 border border-zinc-200/90 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-zinc-900">
                        {p.invoiceNo || p.id}
                      </span>
                      <Badge size="sm" status={statusBadge}>{statusBadge}</Badge>
                    </div>
                    <p className="text-xs font-bold text-zinc-800 leading-snug">{p.description}</p>
                    <div className="flex items-center justify-between text-xs text-zinc-500">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-zinc-400" /> {formatDate(p.date)}
                      </span>
                      <span className="font-extrabold text-zinc-900 text-sm">
                        {formatPrice(p.amount)}
                      </span>
                    </div>
                    <div className="flex gap-2">
                      {canPayQr && (
                        <Button
                          variant="emerald"
                          size="sm"
                          onClick={() => openQrForRow(p)}
                          className="flex-1 py-2 font-bold"
                        >
                          <QrCode className="w-3.5 h-3.5" /> Pay by QR
                        </Button>
                      )}
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setActiveDoc(buildDoc(p))}
                        className="flex-1 py-2 text-green-700 border-green-200 bg-white hover:bg-green-50 font-bold"
                      >
                        <Printer className="w-3.5 h-3.5" /> View & save PDF
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table (>= md) */}
            <div className="hidden md:block overflow-x-auto mt-2">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-100 text-zinc-500 uppercase font-semibold">
                    <th className="pb-3.5 pt-2 whitespace-nowrap">Invoice ID</th>
                    <th className="pb-3.5 pt-2 whitespace-nowrap">Issued</th>
                    <th className="pb-3.5 pt-2">Description</th>
                    <th className="pb-3.5 pt-2 whitespace-nowrap">Amount</th>
                    <th className="pb-3.5 pt-2 whitespace-nowrap">Method</th>
                    <th className="pb-3.5 pt-2 whitespace-nowrap">Status</th>
                    <th className="pb-3.5 pt-2 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-zinc-700 font-medium">
                  {payments.map((p) => {
                    const statusBadge = p.paymentStatus || p.status;
                    const canPayQr =
                      String(statusBadge).toUpperCase() === 'PENDING' && p.paymentCode && p.qrUrl;
                    return (
                      <tr key={p.paymentId || p.invoiceNo || p.id} className="hover:bg-zinc-50/70 transition-colors">
                        <td className="py-4 whitespace-nowrap">
                          <span className="font-extrabold text-zinc-900 block">{p.invoiceNo || p.id}</span>
                          {p.paymentCode && (
                            <span className="text-xs font-semibold text-zinc-500">{p.paymentCode}</span>
                          )}
                        </td>
                        <td className="py-4 whitespace-nowrap">
                          <span className="font-bold text-zinc-800 flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-zinc-400" /> {formatDate(p.date)}
                          </span>
                        </td>
                        <td className="py-4 font-semibold text-zinc-800 max-w-xs">{p.description}</td>
                        <td className="py-4 font-extrabold text-zinc-900 text-sm whitespace-nowrap">
                          {formatPrice(p.amount)}
                        </td>
                        <td className="py-4 text-zinc-600 whitespace-nowrap">
                          {formatPaymentMethodLabel(p.paymentMethod)}
                        </td>
                        <td className="py-4 whitespace-nowrap">
                          <Badge size="sm" status={statusBadge}>{statusBadge}</Badge>
                        </td>
                        <td className="py-4 text-right whitespace-nowrap space-x-2">
                          {canPayQr && (
                            <Button
                              variant="emerald"
                              size="sm"
                              onClick={() => openQrForRow(p)}
                              className="font-bold"
                            >
                              <QrCode className="w-3.5 h-3.5" /> Scan QR
                            </Button>
                          )}
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setActiveDoc(buildDoc(p))}
                            className="text-green-700 border-green-200 bg-green-50/50 hover:bg-green-100 font-bold"
                          >
                            <Printer className="w-3.5 h-3.5" /> In PDF
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <PrintableInvoiceModal
        isOpen={!!activeDoc}
        onClose={() => setActiveDoc(null)}
        doc={activeDoc}
      />

      <VietQrModal
        isOpen={!!qrPayment}
        onClose={() => setQrPayment(null)}
        payment={qrPayment}
        isAdmin={hasRole('ROLE_ADMIN')}
        title="Pay pending invoice"
        onPaid={() => {
          setQrPayment(null);
          loadPayments();
        }}
        onCancelled={() => {
          setQrPayment(null);
          loadPayments();
        }}
        onExpired={() => {
          setQrPayment(null);
          loadPayments();
        }}
      />
    </div>
  );
};

export default PaymentHistoryPage;
