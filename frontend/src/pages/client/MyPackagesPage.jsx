import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Package,
  Calendar,
  Clock,
  Sparkles,
  ChevronRight,
  Printer,
  QrCode,
  Building2,
} from 'lucide-react';
import { packageService } from '../../services/packageService';
import { getApiErrorMessage } from '../../services/api';
import { getRemainingDays } from '../../services/checkinService';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';
import MemberQrCard from '../../components/common/MemberQrCard';
import VietQrModal from '../../components/common/VietQrModal';
import PrintableInvoiceModal, { formatPaymentMethodLabel } from '../../components/common/PrintableInvoiceModal';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../utils/dateUtils';

const computeValidity = (enr) => {
  const status = String(enr.status || '').toUpperCase();
  if (status === 'PENDING_PAYMENT') {
    return {
      label: enr.paymentMethod === 'CASH' ? 'Awaiting cash payment at the desk' : 'Awaiting VietQR payment',
      tone: 'text-amber-700',
      barCls: 'bg-amber-400',
      pct: 15,
    };
  }
  if (status === 'CANCELLED') {
    return { label: 'Membership cancelled', tone: 'text-zinc-500', barCls: 'bg-zinc-300', pct: 0 };
  }
  const daysLeft = getRemainingDays(enr.endDate);
  const startMs = enr.startDate ? new Date(enr.startDate).getTime() : null;
  const endMs = enr.endDate ? new Date(enr.endDate).getTime() : null;
  const totalDays =
    startMs && endMs && endMs > startMs ? Math.max(1, Math.round((endMs - startMs) / 86400000)) : null;

  if (status === 'EXPIRED' || (daysLeft !== null && daysLeft < 0)) {
    return { label: 'Expired', tone: 'text-rose-700', barCls: 'bg-zinc-300', pct: 100 };
  }
  if (daysLeft === 0) {
    return { label: 'Expires today', tone: 'text-rose-700', barCls: 'bg-amber-500', pct: 98 };
  }
  const remainingPct =
    totalDays && daysLeft !== null ? Math.min(100, Math.max(8, Math.round((daysLeft / totalDays) * 100))) : 100;
  return {
    label: daysLeft !== null ? `${daysLeft} days left` : 'Active',
    tone: 'text-brand-700',
    barCls: 'bg-brand-500 ',
    pct: remainingPct,
  };
};

export const MyPackagesPage = () => {
  const navigate = useNavigate();
  const { user, hasRole } = useAuth();
  const { showToast } = useToast();
  const [enrollments, setEnrollments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [contractDoc, setContractDoc] = useState(null);
  const [qrPayment, setQrPayment] = useState(null);

  const loadEnrollments = useCallback(async () => {
    setLoading(true);
    try {
      const data = await packageService.getMyEnrollments();
      setEnrollments(Array.isArray(data) ? data : []);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t load packages.'), 'error');
      setEnrollments([]);
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadEnrollments();
  }, [loadEnrollments]);

  const formatPrice = (val) =>
    new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'VND' }).format(val || 0);

  if (loading) return <Spinner size="lg" className="my-12" />;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="mb-1">

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-brand-50 text-brand-700 border border-brand-200 text-xs font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-brand-700" />
              <span>FitLife VIP membership card</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-semibold text-zinc-900 tracking-tight leading-tight">
              My <span className="text-brand-700">packages & memberships</span>
            </h2>
            <p className="text-xs sm:text-sm text-zinc-600 max-w-xl leading-relaxed">
              Manage your memberships, pending VietQR payments, validity dates and QR check-in card.
            </p>
          </div>
          <Link to="/packages" className="shrink-0">
            <button
              type="button"
              className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-2xl bg-brand-500 text-zinc-950 font-semibold text-sm shadow-[0_0_25px_rgba(16,185,129,0.45)] border border-green-200 transition-all hover:scale-105 active:scale-95 cursor-pointer"
            >
              <Package className="w-4 h-4 stroke-[2.5]" />
              <span>Buy another package</span>
            </button>
          </Link>
        </div>
      </div>

      {/* QR check-in card */}
      {user && <MemberQrCard user={user} enrollments={enrollments} />}

      {enrollments.length === 0 ? (
        <EmptyState
          icon={Package}
          title="You don’t have a package yet"
          description="Sign up for a package today to get gym access and personal training."
          actionLabel="See packages"
          onAction={() => navigate('/packages')}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {enrollments.map((enr, idx) => {
            const gradients = [
              'from-brand-600 via-brand-600 to-cyan-600',
              'from-zinc-600 via-zinc-600 to-pink-600',
              'from-amber-600 via-orange-600 to-rose-600',
            ];
            const currentGradient = gradients[idx % gradients.length];
            const validity = computeValidity(enr);
            const isPaid = enr.status === 'ACTIVE' || enr.status === 'EXPIRED';
            const canPayQr =
              enr.status === 'PENDING_PAYMENT' &&
              enr.payment &&
              String(enr.payment.status).toUpperCase() === 'PENDING';

            return (
              <div
                key={enr.enrollmentId}
                className="bg-white rounded-3xl border border-zinc-200/80 shadow-2xs hover:shadow-card transition-all overflow-hidden flex flex-col justify-between"
              >
                {/* Header */}
                <div className={`bg-gradient-to-r ${currentGradient} p-5 text-white relative`}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-xs font-extrabold uppercase tracking-wider text-white/80 block">
                        MEMBERSHIP #{enr.enrollmentId} · {formatPaymentMethodLabel(enr.paymentMethod)}
                      </span>
                      <h3 className="text-lg font-extrabold text-white mt-0.5 leading-snug">
                        {enr.packageTitle}
                      </h3>
                    </div>
                    <Badge status={enr.status} className="shrink-0" />
                  </div>
                </div>

                {/* Body */}
                <div className="p-5 sm:p-6 space-y-4 flex-1">
                  <div className="p-3.5 rounded-2xl bg-zinc-50 border border-zinc-200/70 flex items-center justify-between">
                    <div>
                      <span className="text-xs font-semibold text-zinc-500 block">Membership fee:</span>
                      {Number(enr.discountAmount) > 0 && (
                        <span className="text-xs text-brand-700 font-semibold">
                          Discount {formatPrice(enr.discountAmount)} ({enr.voucherCode})
                        </span>
                      )}
                    </div>
                    <span className="text-lg font-extrabold text-zinc-900">
                      {formatPrice(enr.totalPrice)}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-2xl bg-green-50/40 border border-green-100/80">
                      <span className="text-zinc-500 block mb-1 font-semibold text-xs">Start date</span>
                      <span className="font-extrabold text-zinc-900 flex items-center gap-1.5 text-xs">
                        <Calendar className="w-3.5 h-3.5 text-brand-600" /> {formatDate(enr.startDate)}
                      </span>
                    </div>
                    <div className="p-3 rounded-2xl bg-amber-50/40 border border-amber-100/80">
                      <span className="text-zinc-500 block mb-1 font-semibold text-xs">End date</span>
                      <span className="font-extrabold text-zinc-900 flex items-center gap-1.5 text-xs">
                        <Clock className="w-3.5 h-3.5 text-amber-600" /> {formatDate(enr.endDate)}
                      </span>
                    </div>
                  </div>

                  {enr.notes && (
                    <div className="text-xs text-zinc-600 bg-zinc-50 p-3 rounded-2xl border border-zinc-200/60">
                      <strong className="text-zinc-900">Note:</strong> {enr.notes}
                    </div>
                  )}

                  {enr.status === 'PENDING_PAYMENT' && enr.paymentMethod === 'CASH' && (
                    <div className="flex items-center gap-2 text-xs text-amber-800 bg-amber-50 p-3 rounded-2xl border border-amber-200 font-semibold">
                      <Building2 className="w-4 h-4 shrink-0" />
                      <span>Pay in cash at the front desk to activate your membership.</span>
                    </div>
                  )}

                  {/* Real Membership validity indicator */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-xs font-medium">
                      <span className="text-zinc-500">Validity</span>
                      <span className={`font-bold ${validity.tone}`}>{validity.label}</span>
                    </div>
                    <div className="w-full bg-zinc-100 rounded-full h-2 overflow-hidden">
                      <div
                        className={`${validity.barCls} h-2 rounded-full transition-all`}
                        style={{ width: `${validity.pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Footer */}
                <div className="p-4 sm:px-6 bg-zinc-50/70 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setContractDoc({
                        type: 'CONTRACT',
                        code: enr.payment?.invoiceNo || `INV-PKG-${enr.enrollmentId}`,
                        paymentCode: enr.payment?.paymentCode,
                        paidAt: enr.payment?.paidAt,
                        date: enr.startDate || enr.createdAt,
                        customerName: enr.userFullName || user?.fullName,
                        customerEmail: enr.userEmail || user?.email,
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
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-green-50 text-green-700 border border-green-200 text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" /> View & print membership
                  </button>

                  {canPayQr ? (
                    <Button
                      variant="emerald"
                      size="sm"
                      onClick={() => setQrPayment(enr.payment)}
                      className="font-bold"
                    >
                      <QrCode className="w-3.5 h-3.5" /> Pay by QR now
                    </Button>
                  ) : (
                    enr.status === 'ACTIVE' && (
                      <Link to="/client/book-pt">
                        <Button variant="secondary" size="sm" className="font-bold hover:border-zinc-400">
                          Book a PT with this package <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
                        </Button>
                      </Link>
                    )
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <PrintableInvoiceModal
        isOpen={!!contractDoc}
        onClose={() => setContractDoc(null)}
        doc={contractDoc}
      />

      <VietQrModal
        isOpen={!!qrPayment}
        onClose={() => setQrPayment(null)}
        payment={qrPayment}
        isAdmin={hasRole('ROLE_ADMIN')}
        title="Pay pending membership"
        onPaid={() => {
          setQrPayment(null);
          loadEnrollments();
        }}
        onCancelled={() => {
          setQrPayment(null);
          loadEnrollments();
        }}
        onExpired={() => {
          setQrPayment(null);
          loadEnrollments();
        }}
      />
    </div>
  );
};

export default MyPackagesPage;
