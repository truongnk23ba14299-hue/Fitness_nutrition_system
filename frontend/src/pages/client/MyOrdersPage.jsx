import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  Package,
  Truck,
  CheckCircle2,
  Clock,
  MapPin,
  Phone,
  Sparkles,
  ArrowRight,
  Printer,
  QrCode,
} from 'lucide-react';
import { orderService } from '../../services/orderService';
import { productService } from '../../services/productService';
import { getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';
import VietQrModal from '../../components/common/VietQrModal';
import PrintableInvoiceModal, { formatPaymentMethodLabel } from '../../components/common/PrintableInvoiceModal';
import { formatDateTime } from '../../utils/dateUtils';

export const MyOrdersPage = () => {
  const navigate = useNavigate();
  const { hasRole } = useAuth();
  const { showToast } = useToast();
  const [orders, setOrders] = useState([]);
  const [productImages, setProductImages] = useState({});
  const [loading, setLoading] = useState(true);
  const [invoiceDoc, setInvoiceDoc] = useState(null);
  const [qrPayment, setQrPayment] = useState(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const [orderData, products] = await Promise.all([
        orderService.getMyOrders(),
        productService.getAllProducts().catch(() => []),
      ]);
      setOrders(Array.isArray(orderData) ? orderData : []);
      const imgMap = {};
      (Array.isArray(products) ? products : []).forEach((p) => {
        if (p.id && p.imageUrl) imgMap[String(p.id)] = p.imageUrl;
      });
      setProductImages(imgMap);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t load orders.'), 'error');
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const formatPrice = (val) =>
    new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'VND' }).format(val || 0);

  const getStepIndex = (status) => {
    switch (status) {
      case 'PENDING': return 0;
      case 'CONFIRMED': return 1;
      case 'SHIPPING': return 2;
      case 'COMPLETED': return 3;
      default: return 0;
    }
  };

  const steps = [
    { label: 'Pending review', icon: Clock },
    { label: 'Confirmed', icon: CheckCircle2 },
    { label: 'Shipping', icon: Truck },
    { label: 'Done', icon: Package },
  ];

  if (loading) return <Spinner size="lg" className="my-12" />;

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      {/* Hero Banner */}
      <div className="mb-1">

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-3.5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-zinc-50 border border-zinc-200 text-zinc-600 text-xs font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-zinc-600" />
              <span>FitLife Nutrition & Supplement Store</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight leading-tight text-zinc-900">
              My <span className="text-brand-700">supplement orders</span>
            </h2>
            <p className="text-zinc-600 text-xs sm:text-sm max-w-xl leading-relaxed">
              Track delivery, VietQR/COD payment status and print e-invoices.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <div className="bg-white px-4 py-2 rounded-2xl border border-zinc-200 text-xs shadow-md">
                <span className="text-zinc-600">Total orders: </span>
                <span className="font-semibold text-zinc-900 text-sm ml-1">{orders.length}</span>
              </div>
              <div className="bg-amber-50 px-4 py-2 rounded-2xl border border-amber-200 text-xs shadow-md">
                <span className="text-amber-700">Shipping: </span>
                <span className="font-semibold text-amber-700 text-sm ml-1">
                  {orders.filter((o) => o.status === 'SHIPPING').length}
                </span>
              </div>
              <div className="bg-brand-50 px-4 py-2 rounded-2xl border border-brand-200 text-xs shadow-md">
                <span className="text-brand-700">Completed: </span>
                <span className="font-semibold text-brand-700 text-sm ml-1">
                  {orders.filter((o) => o.status === 'COMPLETED').length}
                </span>
              </div>
            </div>
          </div>

          <div className="shrink-0">
            <Link to="/products">
              <button
                type="button"
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-2xl bg-ink text-white font-semibold text-sm shadow-[0_0_25px_rgba(217,70,239,0.4)] border border-zinc-200 transition-all hover:scale-105 active:scale-95 cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4 stroke-[2.5]" />
                <span>Browse the shop</span>
                <ArrowRight className="w-4 h-4 stroke-[2.5]" />
              </button>
            </Link>
          </div>
        </div>
      </div>

      {orders.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title="You have no orders yet"
          description="Order whey protein, BCAA or accessories to fuel your training."
          actionLabel="Shop products"
          onAction={() => navigate('/products')}
        />
      ) : (
        <div className="space-y-6">
          {orders.map((order) => {
            const currentStep = getStepIndex(order.status);
            const isCancelled = order.status === 'CANCELLED';
            const payStatus = String(order.paymentStatus || 'UNPAID').toUpperCase();
            const canPayQr =
              order.payment &&
              String(order.payment.status).toUpperCase() === 'PENDING' &&
              order.status === 'PENDING';

            return (
              <Card key={order.orderId} className="p-6 border-zinc-200/80 space-y-6">
                {/* Order Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-100">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider">
                        Order #{order.orderId}
                      </span>
                      <span className="text-xs font-semibold text-zinc-500">
                        · {formatPaymentMethodLabel(order.paymentMethod)}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      Ordered: <span className="font-semibold text-zinc-700">{formatDateTime(order.createdAt)}</span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-extrabold text-zinc-900">
                      {formatPrice(order.totalAmount)}
                    </span>
                    <Badge status={order.status}>{order.status}</Badge>
                    <Badge status={payStatus}>{payStatus}</Badge>

                    {canPayQr && (
                      <button
                        type="button"
                        onClick={() => setQrPayment(order.payment)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-brand-500 hover:bg-brand-600 text-ink text-xs font-bold transition-colors cursor-pointer"
                      >
                        <QrCode className="w-3.5 h-3.5" /> Pay by QR
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        setInvoiceDoc({
                          type: 'ORDER',
                          code: order.payment?.invoiceNo || `INV-ORD-${order.orderId}`,
                          paymentCode: order.payment?.paymentCode,
                          paidAt: order.payment?.paidAt,
                          date: order.createdAt,
                          customerName: order.receiverName,
                          customerPhone: order.phone,
                          customerAddress: order.shippingAddress,
                          paymentMethod: order.paymentMethod,
                          paymentStatus: payStatus,
                          isPaid: payStatus === 'PAID',
                          statusLabel: payStatus === 'PAID' ? 'ĐÃ THANH TOÁN' : order.status,
                          note: order.note,
                          items: (order.items || []).map((it) => ({
                            name: it.productName,
                            quantity: it.quantity,
                            unitPrice: it.unitPrice,
                            total: it.subTotal || it.unitPrice * it.quantity,
                          })),
                          subtotal: Number(order.subtotal ?? order.totalAmount) || 0,
                          discountAmount: Number(order.discountAmount) || 0,
                          voucherCode: order.voucherCode,
                          totalAmount: Number(order.totalAmount) || 0,
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-green-50 hover:bg-green-100 text-green-700 border border-green-200 text-xs font-bold transition-colors cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" /> Print invoice
                    </button>
                  </div>
                </div>

                {/* Progress Stepper */}
                {!isCancelled && (
                  <div className="py-2">
                    <div className="grid grid-cols-4 gap-2">
                      {steps.map((st, sIdx) => {
                        const Icon = st.icon;
                        const isDone = sIdx <= currentStep;
                        return (
                          <div key={sIdx} className="text-center relative">
                            <div
                              className={`w-9 h-9 mx-auto rounded-xl flex items-center justify-center transition-colors mb-2 ${
                                isDone
                                  ? 'bg-brand-500 text-ink shadow-sm'
                                  : 'bg-zinc-100 text-zinc-600'
                              }`}
                            >
                              <Icon className="w-4 h-4" />
                            </div>
                            <span className={`text-xs font-bold block ${isDone ? 'text-zinc-800' : 'text-zinc-500'}`}>
                              {st.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Items in order */}
                <div className="space-y-2 pt-2 border-t border-zinc-100">
                  <h4 className="text-xs font-bold text-zinc-700 uppercase tracking-wider mb-2">
                    Items in this order:
                  </h4>
                  <div className="divide-y divide-zinc-100">
                    {order.items?.map((item, idx) => {
                      const thumbUrl = item.productId ? productImages[String(item.productId)] : null;
                      return (
                        <div key={idx} className="py-2.5 flex items-center justify-between text-xs gap-3">
                          <div className="flex items-center gap-3">
                            <div className="w-11 h-11 rounded-lg bg-zinc-100 border border-zinc-200 overflow-hidden shrink-0 flex items-center justify-center">
                              {thumbUrl ? (
                                <img src={thumbUrl} alt={item.productName} className="w-full h-full object-cover" />
                              ) : (
                                <Package className="w-5 h-5 text-zinc-400" />
                              )}
                            </div>
                            <div>
                              <span className="font-bold text-zinc-800 mr-1.5">{item.quantity}x</span>
                              <span className="text-zinc-800 font-semibold">{item.productName}</span>
                              <p className="text-xs text-zinc-500">Unit price: {formatPrice(item.unitPrice)}</p>
                            </div>
                          </div>
                          <span className="font-bold text-brand-700 whitespace-nowrap">
                            {formatPrice(item.subTotal || item.unitPrice * item.quantity)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Price Breakdown if Voucher used */}
                {Number(order.discountAmount) > 0 && (
                  <div className="p-3 bg-green-50/60 rounded-xl border border-green-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-brand-700 font-semibold">
                      Subtotal: {formatPrice(order.subtotal)} · Discount ({order.voucherCode}): -{formatPrice(order.discountAmount)}
                    </span>
                    <span className="font-extrabold text-zinc-900">Paid: {formatPrice(order.totalAmount)}</span>
                  </div>
                )}

                {/* Shipping info */}
                <div className="p-3.5 bg-zinc-50 rounded-xl border border-zinc-100 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-zinc-600">
                  <div className="flex items-center gap-2">
                    <Phone className="w-4 h-4 text-brand-600 shrink-0" />
                    <span>Recipient: <strong>{order.receiverName}</strong> ({order.phone})</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-brand-600 shrink-0" />
                    <span className="truncate">Address: {order.shippingAddress}</span>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <PrintableInvoiceModal
        isOpen={!!invoiceDoc}
        onClose={() => setInvoiceDoc(null)}
        doc={invoiceDoc}
      />

      <VietQrModal
        isOpen={!!qrPayment}
        onClose={() => setQrPayment(null)}
        payment={qrPayment}
        isAdmin={hasRole('ROLE_ADMIN')}
        title="Pay pending order"
        onPaid={() => {
          setQrPayment(null);
          loadOrders();
        }}
        onCancelled={() => {
          setQrPayment(null);
          loadOrders();
        }}
        onExpired={() => {
          setQrPayment(null);
          loadOrders();
        }}
      />
    </div>
  );
};

export default MyOrdersPage;
