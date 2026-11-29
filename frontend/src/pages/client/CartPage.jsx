import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  Trash2,
  Plus,
  Minus,
  ArrowLeft,
  Truck,
  Sparkles,
  QrCode,
  Banknote,
  Lock,
} from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { orderService } from '../../services/orderService';
import { userService } from '../../services/userService';
import { getApiErrorMessage, isNetworkError } from '../../services/api';
import { useIdempotencyKey } from '../../utils/idempotency';
import Card from '../../components/common/Card';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
import EmptyState from '../../components/common/EmptyState';
import VoucherInput from '../../components/common/VoucherInput';
import VietQrModal from '../../components/common/VietQrModal';

export const CartPage = () => {
  const navigate = useNavigate();
  const { items, updateQuantity, removeItem, clearCart, totalAmount, totalItems } = useCart();
  const { user, isAuthenticated, hasRole, loading: authLoading, refreshUser } = useAuth();
  const { showToast } = useToast();

  // Chờ AuthContext khôi phục phiên từ sessionStorage xong (tránh bị đẩy về /login khi tải lại trang)
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      showToast('Sign in to view your cart.', 'warning');
      navigate('/login?redirect=%2Fcart');
    }
  }, [authLoading, isAuthenticated, navigate, showToast]);

  const [receiverName, setReceiverName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [shippingAddress, setShippingAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('VIETQR');
  // COD chỉ cho tài khoản đã được lễ tân xác thực SĐT (lấy trạng thái mới nhất từ server khi vào trang)
  const codAllowed = Boolean(user?.phoneVerified);
  useEffect(() => {
    if (isAuthenticated) refreshUser();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);
  useEffect(() => {
    if (!codAllowed && paymentMethod === 'COD') setPaymentMethod('VIETQR');
  }, [codAllowed, paymentMethod]);
  const [note, setNote] = useState('');
  const [voucherResult, setVoucherResult] = useState(null);
  const [activePayment, setActivePayment] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const idempotency = useIdempotencyKey();

  // Tự động điền thông tin nhận hàng từ hồ sơ thật trong PostgreSQL
  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    userService
      .getMyProfile()
      .then((profile) => {
        if (!active || !profile) return;
        setReceiverName((prev) => prev || profile.fullName || '');
        setPhone((prev) => prev || profile.phone || '');
        setShippingAddress((prev) => prev || profile.address || '');
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const discountAmount = voucherResult?.valid ? Number(voucherResult.discountAmount) || 0 : 0;
  const finalTotal = Math.max(0, totalAmount - discountAmount);

  const formatPrice = (val) =>
    new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'VND' }).format(val || 0);

  const handleCheckoutSubmit = async (e) => {
    e.preventDefault();
    if (isAuthenticated && !hasRole(['ROLE_CLIENT', 'ROLE_ADMIN'])) {
      showToast('Front desk/trainer accounts can’t place online orders.', 'warning');
      return;
    }
    if (items.length === 0) {
      showToast('Your cart is empty.', 'warning');
      return;
    }
    if (!receiverName.trim() || !phone.trim() || !shippingAddress.trim()) {
      showToast('Fill in the recipient name, phone number and delivery address.', 'warning');
      return;
    }
    if (!/^(0|\+84)\d{9}$/.test(phone.trim())) {
      showToast('Invalid phone number (e.g. 0977889900 or +84977889900).', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      const orderPayload = {
        items: items.map((i) => ({
          productId: i.id,
          quantity: i.quantity,
        })),
        receiverName: receiverName.trim(),
        phone: phone.trim(),
        shippingAddress: shippingAddress.trim(),
        note: note.trim() || null,
        paymentMethod,
        voucherCode: voucherResult?.valid ? voucherResult.voucher.code : null,
      };

      const created = await orderService.createOrder(orderPayload, idempotency.keyFor(orderPayload));
      idempotency.reset();
      clearCart();

      if (created?.payment && String(created.payment.status).toUpperCase() === 'PENDING') {
        setActivePayment(created.payment);
        showToast(
          `Order #${created.orderId}created. Scan the VietQR code to complete payment.`,
          'info'
        );
      } else {
        showToast('Order placed. We’ve received your order.', 'success');
        navigate('/client/my-orders');
      }
    } catch (err) {
      if (isNetworkError(err)) {
        showToast(
          'Connection lost while placing the order. Check your network and try again — no duplicate order will be created.',
          'warning'
        );
      } else {
        showToast(getApiErrorMessage(err, 'Order failed.'), 'error');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseQrModal = () => {
    const wasPending = String(activePayment?.status || '').toUpperCase() === 'PENDING';
    setActivePayment(null);
    if (wasPending) {
      showToast('Your order was saved as awaiting payment. You can pay again from My orders.', 'info');
    }
    navigate('/client/my-orders');
  };

  return (
    <div className="bg-zinc-50/90 py-8 md:py-12 min-h-screen border-b border-zinc-200/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <Link
          to="/products"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-zinc-200/90 shadow-2xs text-xs font-semibold text-zinc-700 hover:text-brand-700 hover:border-green-300 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Continue shopping
        </Link>

        {/* Hero Banner */}
        <div className="mb-1">
          <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.07)_1px,transparent_1px)] [background-size:20px_20px] pointer-events-none" />
          <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-zinc-200 text-xs font-semibold text-zinc-900">
                <Sparkles className="w-3.5 h-3.5 text-amber-700" />
                <span>CART & SEPAY VIETQR CHECKOUT</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-semibold text-zinc-900 tracking-tight">
                Your cart ({totalItems} items)
              </h2>
              <p className="text-xs sm:text-sm text-zinc-600">
                Review quantities, apply a voucher, and pay by automatic VietQR or cash on delivery.
              </p>
            </div>
          </div>
        </div>

        {items.length === 0 && !activePayment ? (
          <div className="bg-white rounded-3xl border border-zinc-200/95 shadow-card p-6">
            <EmptyState
              icon={ShoppingBag}
              title="Your cart is empty"
              description="Explore genuine whey, BCAA and gym accessories to fuel your training."
              actionLabel="Go to the shop"
              onAction={() => navigate('/products')}
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: Cart Items List */}
            <div className="lg:col-span-7 space-y-4">
              <Card className="p-6 border-zinc-200/95 divide-y divide-zinc-100">
                <div className="flex items-center justify-between pb-3">
                  <span className="text-xs font-extrabold text-zinc-800 uppercase tracking-wider">
                    Items ({totalItems})
                  </span>
                  <button
                    type="button"
                    onClick={clearCart}
                    className="text-xs font-bold text-rose-700 hover:text-rose-700 transition-colors cursor-pointer"
                  >
                    Clear cart
                  </button>
                </div>

                {items.map((item) => (
                  <div key={item.id} className="py-4 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-16 h-16 rounded-xl bg-zinc-100 border border-zinc-200 overflow-hidden shrink-0 flex items-center justify-center">
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <ShoppingBag className="w-6 h-6 text-zinc-400" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <span className="text-xs font-extrabold text-zinc-500 uppercase tracking-wider">
                          {item.brand}
                        </span>
                        <h4 className="text-xs sm:text-sm font-bold text-zinc-900 line-clamp-1">
                          {item.name}
                        </h4>
                        <div className="text-xs font-extrabold text-zinc-900 mt-0.5">
                          {formatPrice(item.price)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="flex items-center border border-zinc-200 rounded-xl bg-zinc-50 overflow-hidden">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.quantity - 1)}
                          className="p-2 text-zinc-500 hover:bg-white transition-colors cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-8 text-center text-xs font-extrabold text-zinc-900 bg-white py-1.5 border-x border-zinc-200">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.quantity + 1)}
                          className="p-2 text-zinc-500 hover:bg-white transition-colors cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        className="p-2 rounded-lg text-zinc-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        title="Remove item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </Card>

              <div className="flex items-center justify-between p-4 rounded-2xl bg-green-50/80 border border-green-200 text-xs text-green-800 font-semibold">
                <span className="flex items-center gap-2">
                  <Truck className="w-4 h-4 text-brand-600 shrink-0" />
                  <span>Free nationwide shipping on all supplement orders</span>
                </span>
                <span className="font-extrabold uppercase shrink-0 ml-2">Free</span>
              </div>
            </div>

            {/* Right: Checkout Shipping + Voucher + Payment Method */}
            <div className="lg:col-span-5 space-y-6">
              <div className="bg-white rounded-3xl border border-zinc-200/95 shadow-elevated overflow-hidden">
                <div className="h-1.5 w-full bg-brand-500 " />
                <div className="p-6 sm:p-7 space-y-5">
                  <h3 className="text-base font-extrabold text-zinc-900 border-b border-zinc-100 pb-3">
                    Delivery & payment
                  </h3>

                  <form onSubmit={handleCheckoutSubmit} className="space-y-4">
                    <Input
                      label="Recipient name *"
                      placeholder="Recipient’s full name"
                      value={receiverName}
                      onChange={(e) => setReceiverName(e.target.value)}
                      className="bg-zinc-50/80 focus:bg-white"
                      required
                    />

                    <Input
                      label="Delivery phone *"
                      placeholder="0912345678"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="bg-zinc-50/80 focus:bg-white"
                      required
                    />

                    <Input
                      label="Full delivery address *"
                      placeholder="House number, street, ward, district, city"
                      value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      className="bg-zinc-50/80 focus:bg-white"
                      required
                    />

                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-2">
                        Payment method
                      </label>
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => setPaymentMethod('VIETQR')}
                          className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                            paymentMethod === 'VIETQR'
                              ? 'bg-green-50 border-brand-500 ring-2 ring-brand-500/30 text-green-900'
                              : 'bg-zinc-50/80 border-zinc-200 text-zinc-600 hover:bg-white'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 text-xs font-extrabold">
                            <QrCode className="w-4 h-4 text-brand-600 shrink-0" />
                            <span>VietQR 24/7</span>
                          </div>
                          <span className="block text-xs text-zinc-500 mt-0.5">
                            Automatic SePay QR reconciliation
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => codAllowed && setPaymentMethod('COD')}
                          disabled={!codAllowed}
                          className={`p-3 rounded-xl border text-left transition-colors ${
                            !codAllowed
                              ? 'bg-zinc-50 border-zinc-200 text-zinc-500 cursor-not-allowed opacity-70'
                              : paymentMethod === 'COD'
                              ? 'bg-green-50 border-brand-500 ring-2 ring-brand-500/30 text-green-900 cursor-pointer'
                              : 'bg-zinc-50/80 border-zinc-200 text-zinc-600 hover:bg-white cursor-pointer'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 text-xs font-extrabold">
                            {codAllowed ? (
                              <Banknote className="w-4 h-4 text-amber-600 shrink-0" />
                            ) : (
                              <Lock className="w-4 h-4 text-zinc-400 shrink-0" />
                            )}
                            <span>Cash (COD)</span>
                          </div>
                          <span className="block text-xs text-zinc-500 mt-0.5">
                            {codAllowed ? 'Pay on delivery' : 'Phone verification at the desk required'}
                          </span>
                        </button>
                      </div>
                      {!codAllowed && (
                        <p className="mt-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 leading-relaxed">
                          Cash on delivery (COD) is only for accounts whose phone number the front desk has verified at
                          the desk. You can still order now with a VietQR transfer.
                        </p>
                      )}
                    </div>

                    <VoucherInput
                      subtotal={totalAmount}
                      scope="PRODUCT"
                      appliedResult={voucherResult}
                      onApply={(res) => setVoucherResult(res)}
                      onClear={() => setVoucherResult(null)}
                    />

                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5">
                        Order note
                      </label>
                      <textarea
                        rows={2}
                        placeholder="Deliver during office hours, call before arriving..."
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        className="w-full bg-zinc-50/80 focus:bg-white text-zinc-800 text-sm rounded-xl border border-zinc-200 p-3 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30"
                      />
                    </div>

                    <div className="border-t border-zinc-100 pt-4 space-y-2 text-xs">
                      <div className="flex justify-between text-zinc-500">
                        <span>Subtotal ({totalItems} items):</span>
                        <span className="font-bold text-zinc-800">{formatPrice(totalAmount)}</span>
                      </div>
                      {discountAmount > 0 && (
                        <div className="flex justify-between text-brand-700 font-semibold">
                          <span>Discount code ({voucherResult?.voucher?.code}):</span>
                          <span className="font-extrabold">-{formatPrice(discountAmount)}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-zinc-500">
                        <span>Shipping:</span>
                        <span className="font-bold text-brand-700">Free</span>
                      </div>
                      <div className="flex justify-between items-baseline text-sm font-extrabold text-zinc-900 pt-2.5 border-t border-zinc-200">
                        <span>Estimated total:</span>
                        <span className="text-zinc-900 text-xl font-extrabold">
                          {formatPrice(finalTotal)}
                        </span>
                      </div>
                    </div>

                    <Button
                      type="submit"
                      variant="emerald"
                      size="lg"
                      isLoading={submitting}
                      className="w-full bg-brand-500 font-extrabold shadow-md"
                    >
                      {paymentMethod === 'VIETQR' && finalTotal > 0
                        ? 'Create order & get VietQR'
                        : 'Place order'}
                    </Button>
                  </form>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <VietQrModal
        isOpen={!!activePayment}
        onClose={handleCloseQrModal}
        payment={activePayment}
        isAdmin={hasRole('ROLE_ADMIN')}
        title="Supplement order payment"
        onPaid={() => {
          setActivePayment(null);
          navigate('/client/my-orders');
        }}
        onCancelled={() => {
          setActivePayment(null);
          navigate('/client/my-orders');
        }}
        onExpired={() => {
          setActivePayment(null);
          navigate('/client/my-orders');
        }}
      />
    </div>
  );
};

export default CartPage;
