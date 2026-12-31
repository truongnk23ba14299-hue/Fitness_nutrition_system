import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { packageService } from '../../services/packageService';
import { getApiErrorMessage } from '../../services/api';
import { getRemainingDays, pickCurrentEnrollment, isEnrollmentValid } from '../../services/checkinService';
import Button from '../../components/common/Button';
import Spinner from '../../components/common/Spinner';
import MemberQrCard from '../../components/common/MemberQrCard';
import VietQrModal from '../../components/common/VietQrModal';
import PrintableInvoiceModal from '../../components/common/PrintableInvoiceModal';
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

  const openContract = (enr) => {
    const isPaid = enr.status === 'ACTIVE' || enr.status === 'EXPIRED';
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
  };

  if (loading) return <Spinner size="lg" className="my-12" />;

  // Gói đang dùng nằm trên thẻ hội viên; bên dưới chỉ còn khoản chờ xử lý và lịch sử
  const picked = pickCurrentEnrollment(enrollments);
  const featured = isEnrollmentValid(picked) ? picked : null;
  const isCurrent = (enr) => ['ACTIVE', 'PENDING_PAYMENT'].includes(String(enr.status || '').toUpperCase());
  const others = enrollments.filter((enr) => isCurrent(enr) && enr.enrollmentId !== featured?.enrollmentId);
  const history = enrollments.filter((enr) => !isCurrent(enr));

  const receiptButton = (enr, tone = 'text-zinc-500 hover:text-zinc-900') => (
    <button type="button" onClick={() => openContract(enr)} className={`text-sm font-medium cursor-pointer ${tone}`}>
      Receipt
    </button>
  );

  const row = (enr, extra) => (
    <li key={enr.enrollmentId} className="flex flex-wrap items-center gap-x-5 gap-y-2 py-4">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-zinc-900">{enr.packageTitle}</p>
        <p className="text-xs text-zinc-500">
          {formatDate(enr.startDate)} – {formatDate(enr.endDate)} · {formatPrice(enr.totalPrice)}
        </p>
      </div>
      {extra}
      {receiptButton(enr)}
    </li>
  );

  return (
    <div className="space-y-8">
      {user && (
        <MemberQrCard
          user={user}
          enrollments={enrollments}
          actions={
            featured ? (
              <>
                {receiptButton(featured, 'text-zinc-400 hover:text-white')}
                <Link to="/client/book-pt" className="text-sm font-semibold text-brand-500 hover:text-brand-300">
                  Book a PT →
                </Link>
              </>
            ) : null
          }
        />
      )}

      {others.length > 0 && (
        <ul className="divide-y divide-zinc-200 border-y border-zinc-200">
          {others.map((enr) => {
            const canPayQr =
              enr.status === 'PENDING_PAYMENT' &&
              enr.payment &&
              String(enr.payment.status).toUpperCase() === 'PENDING';
            const validity = computeValidity(enr);
            return row(
              enr,
              <>
                <span className={`text-sm font-medium ${validity.tone}`}>{validity.label}</span>
                {canPayQr && (
                  <Button variant="primary" size="sm" onClick={() => setQrPayment(enr.payment)}>
                    Pay by QR
                  </Button>
                )}
              </>
            );
          })}
        </ul>
      )}

      <div className="flex flex-wrap items-start justify-between gap-4">
        {history.length > 0 ? (
          <details className="flex-1 min-w-0">
            <summary className="cursor-pointer text-sm font-medium text-zinc-600">History ({history.length})</summary>
            <ul className="mt-2 divide-y divide-zinc-200">
              {history.map((enr) =>
                row(enr, <span className="text-xs text-zinc-500 capitalize">{String(enr.status).toLowerCase()}</span>)
              )}
            </ul>
          </details>
        ) : (
          <span />
        )}
        <Link to="/packages" className="text-sm font-semibold text-brand-700 hover:underline">
          Buy a package →
        </Link>
      </div>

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
