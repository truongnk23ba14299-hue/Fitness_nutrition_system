import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import {
  Calendar,
  ArrowLeft,
  Sparkles,
  QrCode,
  Building2,
  ShieldCheck,
} from 'lucide-react';
import { packageService } from '../../services/packageService';
import { trainerService } from '../../services/trainerService';
import { getApiErrorMessage, isNetworkError } from '../../services/api';
import { useIdempotencyKey } from '../../utils/idempotency';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Card from '../../components/common/Card';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
import Spinner from '../../components/common/Spinner';
import VoucherInput from '../../components/common/VoucherInput';
import VietQrModal from '../../components/common/VietQrModal';
import { formatDate } from '../../utils/dateUtils';

export const PackageCheckoutPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, hasRole } = useAuth();
  const { showToast } = useToast();

  const queryParams = new URLSearchParams(location.search);
  const initialPackageId = queryParams.get('packageId');

  const [packages, setPackages] = useState([]);
  const [trainers, setTrainers] = useState([]);
  const [selectedPkgId, setSelectedPkgId] = useState(initialPackageId || '');
  const [selectedTrainerId, setSelectedTrainerId] = useState('');
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [paymentMethod, setPaymentMethod] = useState('VIETQR');
  const [notes, setNotes] = useState('');
  const [voucherResult, setVoucherResult] = useState(null);
  const [activePayment, setActivePayment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const idempotency = useIdempotencyKey();

  useEffect(() => {
    let active = true;
    Promise.all([packageService.getAllPackages(), trainerService.getAllTrainers()])
      .then(([pkgs, trs]) => {
        if (!active) return;
        const pkgList = Array.isArray(pkgs) ? pkgs : [];
        const trList = Array.isArray(trs) ? trs : [];
        setPackages(pkgList);
        setTrainers(trList);
        if (!selectedPkgId && pkgList.length > 0) {
          setSelectedPkgId(String(pkgList[0].id));
        }
      })
      .catch((err) => {
        if (active) showToast(getApiErrorMessage(err, 'Couldn’t load packages.'), 'error');
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const selectedPackage =
    packages.find((p) => String(p.id) === String(selectedPkgId)) || packages[0];

  const basePrice = Number(selectedPackage?.price) || 0;
  const discountAmount = voucherResult?.valid ? Number(voucherResult.discountAmount) || 0 : 0;
  const finalPrice = Math.max(0, basePrice - discountAmount);

  const formatPrice = (val) =>
    new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'VND' }).format(val || 0);

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    if (!selectedPkgId) {
      showToast('Choose a package.', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        packageId: Number(selectedPkgId),
        startDate,
        trainerId: selectedTrainerId ? Number(selectedTrainerId) : null,
        notes: notes.trim() || null,
        paymentMethod,
        voucherCode: voucherResult?.valid ? voucherResult.voucher.code : null,
      };

      const enrollment = await packageService.enrollPackage(payload, idempotency.keyFor(payload));
      idempotency.reset();
      const status = String(enrollment?.status || '').toUpperCase();

      if (status === 'PENDING_PAYMENT' && enrollment?.payment) {
        setActivePayment(enrollment.payment);
        showToast(
          `Membership #${enrollment.enrollmentId}created. Scan the VietQR code to activate your package.`,
          'info'
        );
      } else if (status === 'PENDING_PAYMENT') {
        showToast(
          'Signed up. Pay in cash at the front desk to activate your package.',
          'success'
        );
        navigate('/client/my-packages');
      } else {
        showToast('Package purchased. Your membership is active.', 'success');
        navigate('/client/my-packages');
      }
    } catch (err) {
      if (isNetworkError(err)) {
        showToast(
          'Connection lost while signing up. Check your network and try again — no duplicate membership will be created.',
          'warning'
        );
      } else {
        showToast(getApiErrorMessage(err, 'Package sign-up failed.'), 'error');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseQrModal = () => {
    const wasPending = String(activePayment?.status || '').toUpperCase() === 'PENDING';
    setActivePayment(null);
    if (wasPending) {
      showToast('Your membership is awaiting payment. You can finish paying in My packages.', 'info');
    }
    navigate('/client/my-packages');
  };

  if (loading) return <Spinner size="lg" className="my-12" />;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <Link
        to="/packages"
        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-zinc-200/90 shadow-2xs text-xs font-semibold text-zinc-700 hover:text-brand-700 hover:border-green-300 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> Back to packages
      </Link>

      {/* Hero Banner */}
      <div className="mb-1">
        <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.07)_1px,transparent_1px)] [background-size:20px_20px] pointer-events-none" />
        <div className="relative space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-zinc-200 text-xs font-semibold text-zinc-900">
            <Sparkles className="w-3.5 h-3.5 text-amber-700" />
            <span>ACTIVATE YOUR DIGITAL MEMBERSHIP</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold text-zinc-900 tracking-tight">
            Confirm package & payment
          </h2>
          <p className="text-xs sm:text-sm text-zinc-600 max-w-2xl">
            Pick a start date (we extend automatically if you still have an active package), an optional trainer, apply a voucher and pay with SePay VietQR.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7">
          <Card className="p-6 sm:p-8 space-y-5 border-zinc-200/95">
            <form onSubmit={handleRegisterSubmit} className="space-y-5">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5">
                  Choose a package *
                </label>
                <select
                  value={selectedPkgId}
                  onChange={(e) => setSelectedPkgId(e.target.value)}
                  className="w-full bg-zinc-50/80 focus:bg-white text-zinc-900 font-semibold text-sm rounded-xl border border-zinc-200 px-3.5 py-2.5 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30"
                  required
                >
                  {packages.map((pkg) => (
                    <option key={pkg.id} value={pkg.id}>
                      {pkg.title} (
                      {pkg.durationMonths > 0
                        ? `${pkg.durationMonths} months`
                        : `${pkg.durationDays || 1} day${(pkg.durationDays || 1) > 1 ? 's' : ''}`}{' '}
                      - {formatPrice(pkg.price)})
                    </option>
                  ))}
                </select>
              </div>

              <Input
                label="Preferred start date *"
                type="date"
                icon={Calendar}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                helperText="If you have an active package, the new one starts automatically when the current one ends."
                className="bg-zinc-50/80 focus:bg-white"
                required
              />

              <div>
                <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5">
                  Personal trainer (optional)
                </label>
                <select
                  value={selectedTrainerId}
                  onChange={(e) => setSelectedTrainerId(e.target.value)}
                  className="w-full bg-zinc-50/80 focus:bg-white text-zinc-800 text-sm rounded-xl border border-zinc-200 px-3.5 py-2.5 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30"
                >
                  <option value="">-- No personal trainer (floor trainers available) --</option>
                  {trainers.map((tr) => (
                    <option key={tr.id} value={tr.id}>
                      {tr.fullName} - {tr.specialty} ({tr.rating} sao)
                    </option>
                  ))}
                </select>
              </div>

              <VoucherInput
                subtotal={basePrice}
                scope="PACKAGE"
                appliedResult={voucherResult}
                onApply={(res) => setVoucherResult(res)}
                onClear={() => setVoucherResult(null)}
              />

              <div>
                <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-2">
                  Payment method
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('VIETQR')}
                    className={`p-3.5 rounded-xl border text-xs font-semibold text-left transition-colors cursor-pointer ${
                      paymentMethod === 'VIETQR'
                        ? 'bg-green-50 text-green-900 border-brand-500 ring-2 ring-brand-500/30'
                        : 'bg-zinc-50/80 text-zinc-600 border-zinc-200 hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-extrabold">
                      <QrCode className="w-4 h-4 text-brand-600 shrink-0" />
                      <span>VietQR bank transfer 24/7</span>
                    </div>
                    <span className="text-xs text-zinc-500 mt-0.5 block">
                      QR code for the exact amount, activated automatically
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('CASH')}
                    className={`p-3.5 rounded-xl border text-xs font-semibold text-left transition-colors cursor-pointer ${
                      paymentMethod === 'CASH'
                        ? 'bg-green-50 text-green-900 border-brand-500 ring-2 ring-brand-500/30'
                        : 'bg-zinc-50/80 text-zinc-600 border-zinc-200 hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-extrabold">
                      <Building2 className="w-4 h-4 text-blue-600 shrink-0" />
                      <span>Pay at the front desk</span>
                    </div>
                    <span className="text-xs text-zinc-500 mt-0.5 block">
                      Pay cash at the club so the front desk can activate it
                    </span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5">
                  Membership note
                </label>
                <textarea
                  rows={2}
                  placeholder="Special requests about sessions or health conditions..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full bg-zinc-50/80 focus:bg-white text-zinc-800 text-sm rounded-xl border border-zinc-200 p-3.5 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30"
                />
              </div>

              <Button
                type="submit"
                variant="emerald"
                size="lg"
                isLoading={submitting}
                className="w-full bg-brand-500 font-extrabold shadow-md"
              >
                {paymentMethod === 'VIETQR' && finalPrice > 0
                  ? 'Create membership & get VietQR'
                  : 'Reserve & pay at the desk'}
              </Button>
            </form>
          </Card>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-3xl border border-zinc-200/95 shadow-elevated overflow-hidden">
            <div className="h-1.5 w-full bg-brand-500 " />
            <div className="p-6 space-y-4">
              <h3 className="text-sm font-extrabold text-zinc-900 border-b border-zinc-100 pb-3">
                Membership summary
              </h3>

              {selectedPackage && (
                <div className="space-y-4">
                  {selectedPackage.imageUrl && (
                    <div className="rounded-2xl overflow-hidden h-40 bg-zinc-900 border border-zinc-200">
                      <img
                        src={selectedPackage.imageUrl}
                        alt={selectedPackage.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  <div>
                    <h4 className="text-base font-extrabold text-zinc-900">
                      {selectedPackage.title}
                    </h4>
                    <p className="text-xs text-zinc-500 line-clamp-2 mt-1 leading-relaxed">
                      {selectedPackage.description}
                    </p>
                  </div>

                  <div className="border-t border-zinc-100 pt-3 space-y-2 text-xs">
                    <div className="flex justify-between text-zinc-600">
                      <span>Duration:</span>
                      <span className="font-bold text-zinc-900">
                        {selectedPackage.durationMonths > 0
                          ? `${selectedPackage.durationMonths} months`
                          : `${selectedPackage.durationDays || 1} day${(selectedPackage.durationDays || 1) > 1 ? 's' : ''}`}
                      </span>
                    </div>
                    <div className="flex justify-between text-zinc-600">
                      <span>Start date (expected):</span>
                      <span className="font-bold text-brand-700">{formatDate(startDate)}</span>
                    </div>
                    <div className="flex justify-between text-zinc-600">
                      <span>Card holder:</span>
                      <span className="font-bold text-zinc-900">{user?.fullName}</span>
                    </div>
                    <div className="flex justify-between text-zinc-600">
                      <span>List price:</span>
                      <span className="font-bold text-zinc-900">{formatPrice(basePrice)}</span>
                    </div>
                    {discountAmount > 0 && (
                      <div className="flex justify-between text-brand-700 font-semibold">
                        <span>Discount ({voucherResult?.voucher?.code}):</span>
                        <span className="font-extrabold">-{formatPrice(discountAmount)}</span>
                      </div>
                    )}
                  </div>

                  <div className="p-4 bg-green-50/80 rounded-2xl border border-green-200 flex items-baseline justify-between">
                    <span className="text-xs font-extrabold text-zinc-900">Total:</span>
                    <span className="text-xl font-extrabold text-zinc-900">
                      {formatPrice(finalPrice)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-zinc-500">
                    <ShieldCheck className="w-4 h-4 text-brand-600 shrink-0" />
                    <span>Your digital membership includes a check-in QR code as soon as payment is confirmed.</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <VietQrModal
        isOpen={!!activePayment}
        onClose={handleCloseQrModal}
        payment={activePayment}
        isAdmin={hasRole('ROLE_ADMIN')}
        title="FitLife membership payment"
        onPaid={() => {
          setActivePayment(null);
          navigate('/client/my-packages');
        }}
        onCancelled={() => {
          setActivePayment(null);
          navigate('/client/my-packages');
        }}
        onExpired={() => {
          setActivePayment(null);
          navigate('/client/my-packages');
        }}
      />
    </div>
  );
};

export default PackageCheckoutPage;
