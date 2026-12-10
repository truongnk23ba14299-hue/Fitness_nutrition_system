import React, { useState, useEffect } from 'react';
import { Receipt, Sparkles, QrCode, Banknote, RotateCcw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { packageService } from '../../services/packageService';
import { posService } from '../../services/posService';
import { getApiErrorMessage } from '../../services/api';
import { formatDate } from '../../utils/dateUtils';
import Card from '../../components/common/Card';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
import Spinner from '../../components/common/Spinner';
import VoucherInput from '../../components/common/VoucherInput';
import VietQrModal from '../../components/common/VietQrModal';
import PrintableInvoiceModal from '../../components/common/PrintableInvoiceModal';

const formatDurationLabel = (pkg) => {
  if (!pkg) return '—';
  const months = Number(pkg.durationMonths);
  if (!months || months <= 0) return 'Day pass';
  return `${months} months`;
};

const buildPosReceiptDoc = (sale, paymentOverride = null) => {
  const effectivePayment = paymentOverride || sale.payment || null;
  const isPaid =
    sale.status === 'ACTIVE' || String(effectivePayment?.status || '').toUpperCase() === 'PAID';
  const price = Number(sale.subtotal ?? sale.totalAmount ?? 0);

  return {
    type: 'INVOICE',
    code: sale.invoiceCode,
    date: sale.createdAt || new Date().toISOString(),
    customerName: sale.customerName,
    customerPhone: sale.customerPhone,
    customerEmail: sale.customerEmail,
    paymentMethod: sale.paymentMethod,
    paymentStatus: isPaid ? 'PAID' : effectivePayment?.status || 'PENDING',
    isPaid,
    statusLabel: isPaid
      ? sale.isCheckedIn
        ? 'PAID & CHECKED IN'
        : 'PAID AT THE DESK'
      : 'AWAITING VIETQR TRANSFER',
    paymentCode: effectivePayment?.paymentCode || null,
    paidAt: effectivePayment?.paidAt || null,
    period:
      sale.startDate && sale.endDate
        ? `Valid: ${formatDate(sale.startDate)} - ${formatDate(sale.endDate)}`
        : undefined,
    items: [
      {
        name: sale.packageTitle,
        quantity: 1,
        unitPrice: price,
        total: price,
      },
    ],
    subtotal: price,
    discountAmount: Number(sale.discountAmount || 0),
    voucherCode: sale.voucherCode || null,
    totalAmount: Number(sale.totalAmount ?? price),
    note: [
      sale.memberCode ? `Member card ID: ${sale.memberCode}` : '',
      sale.notes || '',
    ]
      .filter(Boolean)
      .join(' | '),
    accountCredentials:
      sale.accountCreated && sale.temporaryPassword
        ? {
            memberCode: sale.memberCode,
            loginIdentifier: sale.loginIdentifier || sale.customerPhone,
            temporaryPassword: sale.temporaryPassword,
          }
        : null,
  };
};

export const StaffPosPage = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isAdmin = user?.role === 'ROLE_ADMIN';

  const [packages, setPackages] = useState([]);
  const [loadingPackages, setLoadingPackages] = useState(true);
  const [selectedPkgId, setSelectedPkgId] = useState(null);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [memberCode, setMemberCode] = useState('');
  const [notes, setNotes] = useState('');
  const [autoCheckIn, setAutoCheckIn] = useState(true);

  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [voucherResult, setVoucherResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [pendingSale, setPendingSale] = useState(null);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [receiptDoc, setReceiptDoc] = useState(null);

  useEffect(() => {
    const loadPackages = async () => {
      setLoadingPackages(true);
      try {
        const list = await packageService.getAllPackages();
        const active = list.filter((p) => p.isActive !== false);
        setPackages(active);
        if (active.length > 0) {
          setSelectedPkgId(active[0].id);
        }
      } catch (err) {
        showToast(getApiErrorMessage(err, 'Couldn’t load packages & day passes.'), 'error');
      } finally {
        setLoadingPackages(false);
      }
    };
    loadPackages();
  }, [showToast]);

  const selectedPkg = packages.find((p) => String(p.id) === String(selectedPkgId)) || null;
  const basePrice = Number(selectedPkg?.price || 0);
  const discountAmount = voucherResult?.valid ? Number(voucherResult.discountAmount || 0) : 0;
  const finalPrice = Math.max(0, basePrice - discountAmount);

  const formatPrice = (val) =>
    new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'VND' }).format(val || 0);

  const resetForm = () => {
    setCustomerName('');
    setCustomerPhone('');
    setCustomerEmail('');
    setMemberCode('');
    setNotes('');
    setVoucherResult(null);
    setPendingSale(null);
  };

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (!selectedPkg) {
      showToast('Choose a package or a day pass.', 'warning');
      return;
    }
    if (!customerName.trim() || !customerPhone.trim()) {
      showToast('Enter the customer’s name and phone number.', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        packageId: selectedPkg.id,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerEmail: customerEmail.trim() || null,
        memberCode: memberCode.trim() || null,
        paymentMethod,
        voucherCode: voucherResult?.valid ? voucherResult.voucher?.code : null,
        discountAmount,
        totalPrice: finalPrice,
        notes: notes.trim() || null,
        autoCheckIn,
      };

      const res = await posService.createSale(payload);

      if (res.status === 'PENDING_PAYMENT' && res.payment) {
        setPendingSale(res);
        setQrModalOpen(true);
        showToast(`Created transaction ${res.invoiceCode}. Ask the customer to scan the VietQR code to finish.`, 'info');
      } else {
        setReceiptDoc(buildPosReceiptDoc(res));
        if (res.isCheckedIn) {
          window.dispatchEvent(new CustomEvent('fitlife:checkins-updated'));
        }
        showToast(
          `Issued invoice ${res.invoiceCode} and collected ${formatPrice(res.totalAmount)}!`,
          'success'
        );
      }
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t issue the POS ticket/invoice. Check the details.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQrPaid = (latestPayment) => {
    setQrModalOpen(false);
    if (pendingSale) {
      const updatedSale = {
        ...pendingSale,
        status: 'ACTIVE',
        payment: latestPayment || pendingSale.payment,
      };
      setReceiptDoc(buildPosReceiptDoc(updatedSale, latestPayment));
      if (updatedSale.isCheckedIn) {
        window.dispatchEvent(new CustomEvent('fitlife:checkins-updated'));
      }
      showToast(`Confirmed VietQR payment for invoice ${updatedSale.invoiceCode}!`, 'success');
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      {/* Compact Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-50 border border-brand-200 text-brand-700 text-[11px] font-bold uppercase tracking-wider">
            <Sparkles className="w-3 h-3 text-brand-700" />
            <span>Till &amp; on-the-spot invoicing</span>
          </div>
          <h2 className="text-lg sm:text-xl font-semibold tracking-tight text-zinc-900">
            Sell tickets &amp;{' '}
            <span className="text-brand-700">packages at the desk (POS)</span>
          </h2>
        </div>

        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={resetForm}
          className="bg-white text-zinc-900 border-zinc-200 hover:bg-zinc-50 shrink-0 self-start sm:self-auto"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset form
        </Button>
      </div>

      {loadingPackages ? (
        <Spinner size="lg" className="my-12" />
      ) : (
        <form onSubmit={handleCheckout} className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left Column (7/12): Package Grid + Customer Info */}
          <div className="lg:col-span-7 flex flex-col">
            <Card className="p-5 space-y-4 border-zinc-200/90 flex-1 flex flex-col justify-between">
              {/* Package Selector (2-column grid) */}
              <div>
                <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-2">
                  Choose a ticket / package *
                </label>
                {packages.length === 0 ? (
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                    No packages are on sale right now.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-48 overflow-y-auto pr-1">
                    {packages.map((p) => (
                      <div
                        key={p.id}
                        onClick={() => {
                          setSelectedPkgId(p.id);
                          setVoucherResult(null);
                        }}
                        className={`p-3 rounded-xl border cursor-pointer transition-colors flex items-center justify-between gap-2 ${
                          String(selectedPkgId) === String(p.id)
                            ? 'bg-green-50 border-brand-500 ring-2 ring-brand-500/30 text-green-950'
                            : 'bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-50'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-xs block truncate">{p.title}</span>
                          <span className="text-[11px] text-zinc-500">{formatDurationLabel(p)}</span>
                        </div>
                        <span className="text-xs sm:text-sm font-extrabold text-zinc-900 shrink-0">
                          {formatPrice(p.price)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Customer Details */}
              <div className="space-y-3 pt-2 border-t border-zinc-100">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    label="Customer name *"
                    placeholder="Jane Nguyen"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    required
                  />
                  <Input
                    label="Phone number *"
                    placeholder="0912345678"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    label="Customer email (optional)"
                    type="email"
                    placeholder="khach@fitlife.vn"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                  />
                  <Input
                    label="Member card ID (if any)"
                    placeholder="e.g. FL-00007 or 7"
                    value={memberCode}
                    onChange={(e) => setMemberCode(e.target.value)}
                  />
                </div>

                <Input
                  label="Desk note (optional)"
                  placeholder="e.g. Walk-in trying the gym..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </Card>
          </div>

          {/* Right Column (5/12): Invoice Summary + Voucher + Payment + Action */}
          <div className="lg:col-span-5 flex flex-col">
            <Card className="p-5 border-zinc-200/90 space-y-4 flex-1 flex flex-col justify-between">
              <div className="space-y-3">
                <h3 className="text-xs font-extrabold text-zinc-800 uppercase tracking-wider border-b border-zinc-100 pb-2">
                  Desk invoice summary
                </h3>

                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between text-zinc-500 gap-2">
                    <span>Service:</span>
                    <span className="font-bold text-zinc-800 text-right truncate max-w-[230px]">
                      {selectedPkg?.title || 'Not selected'}
                    </span>
                  </div>
                  <div className="flex justify-between text-zinc-500">
                    <span>Term / VAT:</span>
                    <span className="font-bold text-zinc-800">
                      {formatDurationLabel(selectedPkg)} • VAT Included
                    </span>
                  </div>
                  <div className="flex justify-between text-zinc-500">
                    <span>List price:</span>
                    <span className="font-bold text-zinc-800">{formatPrice(basePrice)}</span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="flex justify-between text-brand-700 font-semibold">
                      <span>Voucher ({voucherResult?.voucher?.code}):</span>
                      <span className="font-extrabold">-{formatPrice(discountAmount)}</span>
                    </div>
                  )}
                </div>

                {/* Voucher Input moved here to balance columns */}
                {selectedPkg && (
                  <div className="pt-1">
                    <VoucherInput
                      subtotal={basePrice}
                      scope="PACKAGE"
                      appliedResult={voucherResult}
                      onApply={(res) => setVoucherResult(res)}
                      onClear={() => setVoucherResult(null)}
                    />
                  </div>
                )}
              </div>

              <div className="space-y-3 pt-2 border-t border-zinc-100">
                {/* Payment Method */}
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5">
                    Payment method
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('CASH')}
                      className={`py-2 px-2.5 text-xs font-bold rounded-xl border flex items-center justify-center gap-1.5 cursor-pointer ${
                        paymentMethod === 'CASH'
                          ? 'bg-green-50 text-green-900 border-brand-500 ring-2 ring-brand-500/30'
                          : 'bg-white text-zinc-600 border-zinc-200'
                      }`}
                    >
                      <Banknote className="w-4 h-4 text-brand-600 shrink-0" />
                      <span className="truncate">Cash at desk</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('VIETQR')}
                      className={`py-2 px-2.5 text-xs font-bold rounded-xl border flex items-center justify-center gap-1.5 cursor-pointer ${
                        paymentMethod === 'VIETQR'
                          ? 'bg-green-50 text-green-900 border-brand-500 ring-2 ring-brand-500/30'
                          : 'bg-white text-zinc-600 border-zinc-200'
                      }`}
                    >
                      <QrCode className="w-4 h-4 text-blue-600 shrink-0" />
                      <span className="truncate">VietQR transfer</span>
                    </button>
                  </div>
                </div>

                {/* Total Box */}
                <div className="px-4 py-3 bg-green-50 rounded-xl border border-green-200 flex items-center justify-between">
                  <span className="text-xs font-extrabold text-zinc-900">Total to collect:</span>
                  <span className="text-xl sm:text-2xl font-extrabold text-zinc-900">
                    {formatPrice(finalPrice)}
                  </span>
                </div>

                <label className="flex items-center gap-2 text-xs text-zinc-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={autoCheckIn}
                    onChange={(e) => setAutoCheckIn(e.target.checked)}
                    className="w-4 h-4 rounded accent-brand-500"
                  />
                  Check the customer in automatically once activated
                </label>

                <Button
                  type="submit"
                  variant="emerald"
                  size="lg"
                  disabled={submitting || !selectedPkg}
                  className="w-full bg-brand-500 font-extrabold shadow-md"
                >
                  <Receipt className="w-4 h-4" />
                  <span>
                    {submitting
                      ? 'Processing transaction...'
                      : paymentMethod === 'VIETQR' && finalPrice > 0
                      ? 'Create SePay QR & collect'
                      : 'Take cash & issue invoice'}
                  </span>
                </Button>

                {pendingSale?.status === 'PENDING_PAYMENT' && pendingSale?.payment && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold text-amber-900">
                        {pendingSale.invoiceCode} awaiting transfer
                      </p>
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={() => setQrModalOpen(true)}
                      >
                        <QrCode className="w-3.5 h-3.5" /> Reopen QR
                      </Button>
                    </div>
                    {pendingSale.accountCreated && pendingSale.temporaryPassword && (
                      <p className="text-[11px] text-zinc-800 bg-white px-2.5 py-1.5 rounded-lg border border-amber-200">
                        ID: <strong className="font-mono">{pendingSale.loginIdentifier}</strong> • Pass:{' '}
                        <strong className="font-mono text-rose-700">{pendingSale.temporaryPassword}</strong>
                      </p>
                    )}
                  </div>
                )}
              </div>
            </Card>
          </div>
        </form>
      )}

      <VietQrModal
        isOpen={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        payment={pendingSale?.payment}
        title="Scan to pay at the POS"
        subtitle={`Invoice ${pendingSale?.invoiceCode || ''} • ${pendingSale?.packageTitle || ''}`}
        onPaid={handleQrPaid}
        onCancelled={() => {
          setQrModalOpen(false);
          setPendingSale(null);
          showToast('VietQR transaction at the desk cancelled.', 'warning');
        }}
        onExpired={() => {
          showToast('This QR code has expired. Create a new transaction.', 'warning');
        }}
        isAdmin={isAdmin}
      />

      <PrintableInvoiceModal
        isOpen={!!receiptDoc}
        onClose={() => setReceiptDoc(null)}
        doc={receiptDoc}
      />
    </div>
  );
};

export default StaffPosPage;