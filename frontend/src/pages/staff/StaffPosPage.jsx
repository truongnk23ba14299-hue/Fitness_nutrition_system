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
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Hero Banner Block: Theme Emerald & Teal POS */}
      <div className="mb-1">

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-3.5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-50 border border-brand-200 text-brand-700 text-xs font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-brand-700" />
              <span>Till &amp; on-the-spot invoicing</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight leading-tight text-zinc-900">
              Sell tickets &amp;{' '}
              <span className="text-brand-700">
                packages at the desk (POS)
              </span>
            </h2>
            <p className="text-zinc-600 text-xs sm:text-sm max-w-xl leading-relaxed">
              Pick a real package from the system, apply a promo code, take cash or create a SePay VietQR code, and activate the member automatically.
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={resetForm}
            className="bg-white text-zinc-900 border-zinc-200 hover:bg-zinc-50 shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset form
          </Button>
        </div>
      </div>

      {loadingPackages ? (
        <Spinner size="lg" className="my-12" />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          {/* Left: POS Form */}
          <div className="md:col-span-7">
            <Card className="p-6 sm:p-8 space-y-5 border-zinc-200/90">
              <form onSubmit={handleCheckout} className="space-y-4">
                {/* Package Selector */}
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-2">
                    Choose a ticket / package *
                  </label>
                  {packages.length === 0 ? (
                    <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                      No packages are on sale right now.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                      {packages.map((p) => (
                        <div
                          key={p.id}
                          onClick={() => {
                            setSelectedPkgId(p.id);
                            setVoucherResult(null);
                          }}
                          className={`p-3.5 rounded-xl border cursor-pointer transition-colors flex items-center justify-between gap-3 ${
                            String(selectedPkgId) === String(p.id)
                              ? 'bg-green-50 border-brand-500 ring-2 ring-brand-500/30 text-green-950'
                              : 'bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-50'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="font-bold text-xs block truncate">{p.title}</span>
                            <span className="text-xs text-zinc-500">{formatDurationLabel(p)}</span>
                          </div>
                          <span className="text-sm font-extrabold text-zinc-900 shrink-0">
                            {formatPrice(p.price)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Customer Info */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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

                {/* Voucher Input */}
                {selectedPkg && (
                  <VoucherInput
                    subtotal={basePrice}
                    scope="PACKAGE"
                    appliedResult={voucherResult}
                    onApply={(res) => setVoucherResult(res)}
                    onClear={() => setVoucherResult(null)}
                  />
                )}

                {/* Payment Method */}
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5">
                    Payment method
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('CASH')}
                      className={`py-2.5 px-3 text-xs font-bold rounded-xl border flex items-center justify-center gap-1.5 cursor-pointer ${
                        paymentMethod === 'CASH'
                          ? 'bg-green-50 text-green-900 border-brand-500 ring-2 ring-brand-500/30'
                          : 'bg-white text-zinc-600 border-zinc-200'
                      }`}
                    >
                      <Banknote className="w-4 h-4 text-brand-600" /> Cash at the front desk
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('VIETQR')}
                      className={`py-2.5 px-3 text-xs font-bold rounded-xl border flex items-center justify-center gap-1.5 cursor-pointer ${
                        paymentMethod === 'VIETQR'
                          ? 'bg-green-50 text-green-900 border-brand-500 ring-2 ring-brand-500/30'
                          : 'bg-white text-zinc-600 border-zinc-200'
                      }`}
                    >
                      <QrCode className="w-4 h-4 text-blue-600" /> VietQR transfer
                    </button>
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-zinc-600 cursor-pointer select-none pt-1">
                  <input
                    type="checkbox"
                    checked={autoCheckIn}
                    onChange={(e) => setAutoCheckIn(e.target.checked)}
                    className="w-4 h-4 rounded accent-brand-500"
                  />
                  Check the customer in automatically once the invoice is activated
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
              </form>
            </Card>
          </div>

          {/* Right: Quick POS Summary */}
          <div className="md:col-span-5 space-y-4">
            <Card className="p-6 border-zinc-200/90 space-y-4">
              <h3 className="text-xs font-extrabold text-zinc-800 uppercase tracking-wider border-b border-zinc-100 pb-2">
                Desk invoice summary
              </h3>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between text-zinc-500">
                  <span>Service:</span>
                  <span className="font-bold text-zinc-800 text-right max-w-[200px]">
                    {selectedPkg?.title || 'Not selected'}
                  </span>
                </div>
                <div className="flex justify-between text-zinc-500">
                  <span>Term:</span>
                  <span className="font-bold text-zinc-800">{formatDurationLabel(selectedPkg)}</span>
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
                <div className="flex justify-between text-zinc-500">
                  <span>VAT:</span>
                  <span className="font-bold text-zinc-800">Included</span>
                </div>
              </div>

              <div className="p-4 bg-green-50 rounded-2xl border border-green-200 flex items-baseline justify-between">
                <span className="text-xs font-extrabold text-zinc-900">Total to collect:</span>
                <span className="text-2xl font-extrabold text-zinc-900">{formatPrice(finalPrice)}</span>
              </div>

              {pendingSale?.status === 'PENDING_PAYMENT' && pendingSale?.payment && (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-2 text-xs">
                  <p className="font-bold text-amber-900">
                    Transaction {pendingSale.invoiceCode} awaiting transfer
                  </p>
                  {pendingSale.accountCreated && pendingSale.temporaryPassword && (
                    <div className="p-2.5 rounded-xl bg-white border border-amber-200 space-y-1 text-zinc-800">
                      <p className="font-bold text-amber-900">New member account created:</p>
                      <p>Login ID: <strong className="font-mono">{pendingSale.loginIdentifier}</strong></p>
                      <p>Temp password: <strong className="font-mono text-rose-700">{pendingSale.temporaryPassword}</strong></p>
                    </div>
                  )}
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    className="w-full"
                    onClick={() => setQrModalOpen(true)}
                  >
                    <QrCode className="w-3.5 h-3.5" /> Reopen VietQR code
                  </Button>
                </div>
              )}
            </Card>
          </div>
        </div>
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
