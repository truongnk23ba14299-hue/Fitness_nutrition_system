import React, { useState, useEffect, useCallback } from 'react';
import { Eye, Package, Sparkles, Printer } from 'lucide-react';
import { orderService } from '../../services/orderService';
import { productService } from '../../services/productService';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';
import Modal from '../../components/common/Modal';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';
import PrintableInvoiceModal, { formatPaymentMethodLabel } from '../../components/common/PrintableInvoiceModal';
import { formatDateTime } from '../../utils/dateUtils';

export const AdminOrdersPage = () => {
  const { showToast } = useToast();
  const [orders, setOrders] = useState([]);
  const [productImages, setProductImages] = useState({});
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [printDoc, setPrintDoc] = useState(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const [data, prods] = await Promise.all([
        orderService.getAdminOrders(statusFilter),
        productService.getAdminProducts().catch(() => []),
      ]);
      setOrders(Array.isArray(data) ? data : []);
      const imgMap = {};
      (Array.isArray(prods) ? prods : []).forEach((p) => {
        if (p.id && p.imageUrl) imgMap[String(p.id)] = p.imageUrl;
      });
      setProductImages(imgMap);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t load orders.'), 'error');
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, showToast]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleUpdateStatus = async (orderId, newStatus) => {
    try {
      const updated = await orderService.updateOrderStatus(orderId, newStatus);
      setOrders((prev) =>
        prev.map((o) => (o.orderId === orderId ? updated || { ...o, status: newStatus } : o))
      );
      if (selectedOrder && selectedOrder.orderId === orderId) {
        setSelectedOrder(updated || { ...selectedOrder, status: newStatus });
      }
      showToast(`Moved order #${orderId} sang ${newStatus}!`, 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Status update failed.'), 'error');
    }
  };

  const buildOrderDoc = (o) => {
    const payStatus = String(o.paymentStatus || 'UNPAID').toUpperCase();
    return {
      type: 'ORDER',
      code: `INV-ORD-${o.orderId}`,
      date: o.createdAt,
      customerName: o.receiverName,
      customerEmail: o.customerEmail,
      customerPhone: o.phone,
      customerAddress: o.shippingAddress,
      paymentMethod: o.paymentMethod,
      paymentStatus: payStatus,
      isPaid: payStatus === 'PAID',
      statusLabel: payStatus === 'PAID' ? 'PAID' : o.status,
      note: o.note,
      items: (o.items || []).map((it) => ({
        name: it.productName,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        total: it.subTotal || it.unitPrice * it.quantity,
      })),
      subtotal: Number(o.subtotal ?? o.totalAmount) || 0,
      discountAmount: Number(o.discountAmount) || 0,
      voucherCode: o.voucherCode,
      totalAmount: Number(o.totalAmount) || 0,
    };
  };

  const formatPrice = (val) =>
    new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'VND' }).format(val || 0);

  if (loading) return <Spinner size="lg" className="my-12" />;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Hero Banner */}
      <div className="mb-1">

        <div className="relative z-10 space-y-3.5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-amber-700" />
            <span>Order review & nationwide delivery</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight leading-tight text-zinc-900">
            Manage <span className="text-brand-700">& nutrition order fulfillment</span>
          </h2>
          <p className="text-zinc-600 text-xs sm:text-sm max-w-xl leading-relaxed">
            Workflow: PENDING → CONFIRMED → SHIPPING → COMPLETED (payment and SePay reconciliation recorded automatically).
          </p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {[
          { id: '', label: 'All orders' },
          { id: 'PENDING', label: 'Pending review' },
          { id: 'CONFIRMED', label: 'Confirmed' },
          { id: 'SHIPPING', label: 'Shipping' },
          { id: 'COMPLETED', label: 'Done' },
          { id: 'CANCELLED', label: 'Cancelled' },
        ].map((st) => (
          <button
            key={st.id}
            onClick={() => setStatusFilter(st.id)}
            className={`px-4 py-2 text-xs font-semibold rounded-xl transition-all whitespace-nowrap cursor-pointer ${
              statusFilter === st.id
                ? 'bg-zinc-900 text-white'
                : 'bg-white text-zinc-600 border border-zinc-200 hover:bg-zinc-50'
            }`}
          >
            {st.label}
          </button>
        ))}
      </div>

      {orders.length === 0 ? (
        <Card className="p-8 border-zinc-200/80">
          <EmptyState
            icon={Package}
            title="No orders"
            description="No orders match the current filter."
          />
        </Card>
      ) : (
        <>
          {/* Mobile Card List (< md) */}
          <div className="grid grid-cols-1 gap-3.5 md:hidden">
            {orders.map((o) => {
              const payStatus = String(o.paymentStatus || 'UNPAID').toUpperCase();
              return (
                <Card key={o.orderId} className="p-4 space-y-3 border-zinc-200/90">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold text-zinc-500">Order #{o.orderId}</span>
                      <h4 className="font-bold text-zinc-900 text-sm">{o.receiverName}</h4>
                      <span className="text-xs text-zinc-500">{o.phone}</span>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <Badge size="sm" status={o.status}>{o.status}</Badge>
                      <Badge size="sm" status={payStatus}>{payStatus}</Badge>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-zinc-50 text-xs space-y-1 text-zinc-600">
                    <div className="flex justify-between">
                      <span>Time:</span>
                      <span className="font-semibold text-zinc-800">{formatDateTime(o.createdAt)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Payment:</span>
                      <span className="font-semibold text-zinc-800">{formatPaymentMethodLabel(o.paymentMethod)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Total:</span>
                      <span className="font-extrabold text-zinc-900">{formatPrice(o.totalAmount)}</span>
                    </div>
                    <p className="line-clamp-1 pt-0.5 text-xs text-zinc-500">{o.shippingAddress}</p>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button variant="secondary" size="sm" className="flex-1 py-2" onClick={() => setSelectedOrder(o)}>
                      <Eye className="w-3.5 h-3.5" /> Details & print
                    </Button>
                    {o.status === 'PENDING' && (
                      <Button variant="emerald" size="sm" className="flex-1 py-2" onClick={() => handleUpdateStatus(o.orderId, 'CONFIRMED')}>
                        Approve order
                      </Button>
                    )}
                    {o.status === 'CONFIRMED' && (
                      <Button variant="emerald" size="sm" className="flex-1 py-2" onClick={() => handleUpdateStatus(o.orderId, 'SHIPPING')}>
                        Ship
                      </Button>
                    )}
                    {o.status === 'SHIPPING' && (
                      <Button variant="emerald" size="sm" className="flex-1 py-2" onClick={() => handleUpdateStatus(o.orderId, 'COMPLETED')}>
                        Done
                      </Button>
                    )}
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
                    <th className="pb-3 whitespace-nowrap">Order ID</th>
                    <th className="pb-3 whitespace-nowrap">Customer</th>
                    <th className="pb-3 whitespace-nowrap">Ordered at</th>
                    <th className="pb-3 whitespace-nowrap">Amount</th>
                    <th className="pb-3 whitespace-nowrap">Payment</th>
                    <th className="pb-3 whitespace-nowrap">Order status</th>
                    <th className="pb-3 whitespace-nowrap text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-zinc-700 font-medium">
                  {orders.map((o) => {
                    const payStatus = String(o.paymentStatus || 'UNPAID').toUpperCase();
                    return (
                      <tr key={o.orderId} className="hover:bg-zinc-50/50">
                        <td className="py-3.5 font-bold text-zinc-900 whitespace-nowrap">#{o.orderId}</td>
                        <td className="py-3.5 whitespace-nowrap">
                          <span className="font-bold text-zinc-900 block">{o.receiverName}</span>
                          <span className="text-xs text-zinc-500">{o.phone}</span>
                        </td>
                        <td className="py-3.5 whitespace-nowrap text-zinc-600 font-medium">{formatDateTime(o.createdAt)}</td>
                        <td className="py-3.5 font-extrabold text-zinc-900 whitespace-nowrap">{formatPrice(o.totalAmount)}</td>
                        <td className="py-3.5 whitespace-nowrap">
                          <div className="space-y-1">
                            <span className="text-xs font-semibold text-zinc-700 block">
                              {o.paymentMethod || 'COD'}
                            </span>
                            <Badge size="sm" status={payStatus}>{payStatus}</Badge>
                          </div>
                        </td>
                        <td className="py-3.5 whitespace-nowrap">
                          <Badge size="sm" status={o.status}>{o.status}</Badge>
                        </td>
                        <td className="py-3.5 text-right space-x-2 whitespace-nowrap">
                          <Button variant="secondary" size="sm" onClick={() => setSelectedOrder(o)}>
                            <Eye className="w-3.5 h-3.5" /> Details
                          </Button>
                          {o.status === 'PENDING' && (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => handleUpdateStatus(o.orderId, 'CONFIRMED')}
                            >
                              Approve
                            </Button>
                          )}
                          {o.status === 'CONFIRMED' && (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => handleUpdateStatus(o.orderId, 'SHIPPING')}
                            >
                              Ship
                            </Button>
                          )}
                          {o.status === 'SHIPPING' && (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => handleUpdateStatus(o.orderId, 'COMPLETED')}
                            >
                              Done
                            </Button>
                          )}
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

      {/* Detail Order Modal */}
      {selectedOrder && (
        <Modal
          isOpen={!!selectedOrder}
          onClose={() => setSelectedOrder(null)}
          title={`Order details #${selectedOrder.orderId}`}
          maxWidth="max-w-lg"
          footer={
            <div className="flex items-center gap-2">
              <Button
                variant="emerald"
                size="sm"
                onClick={() => {
                  const o = selectedOrder;
                  setSelectedOrder(null);
                  setPrintDoc(buildOrderDoc(o));
                }}
              >
                <Printer className="w-3.5 h-3.5" /> Print delivery note
              </Button>
              <Button variant="secondary" onClick={() => setSelectedOrder(null)}>
                Close
              </Button>
              {selectedOrder.status !== 'CANCELLED' && selectedOrder.status !== 'COMPLETED' && (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => handleUpdateStatus(selectedOrder.orderId, 'CANCELLED')}
                >
                  Cancel this order
                </Button>
              )}
            </div>
          }
        >
          <div className="space-y-4 text-xs">
            <div className="p-3.5 bg-zinc-50 rounded-xl border border-zinc-100 space-y-1.5">
              <div className="flex justify-between"><span>Recipient:</span><strong>{selectedOrder.receiverName}</strong></div>
              <div className="flex justify-between"><span>Phone:</span><span>{selectedOrder.phone}</span></div>
              <div className="flex justify-between"><span>Address:</span><span>{selectedOrder.shippingAddress}</span></div>
              <div className="flex justify-between">
                <span>Payment method:</span>
                <strong>{formatPaymentMethodLabel(selectedOrder.paymentMethod)}</strong>
              </div>
              <div className="flex justify-between items-center">
                <span>Payment status:</span>
                <Badge size="sm" status={selectedOrder.paymentStatus || 'UNPAID'}>
                  {selectedOrder.paymentStatus || 'UNPAID'}
                </Badge>
              </div>
              {selectedOrder.note && <div className="flex justify-between"><span>Note:</span><span>{selectedOrder.note}</span></div>}
            </div>

            <div>
              <h4 className="font-bold text-zinc-800 uppercase tracking-wider mb-2">Items in this order:</h4>
              <div className="divide-y divide-zinc-100">
                {selectedOrder.items?.map((item, idx) => {
                  const thumbUrl = item.productId ? productImages[String(item.productId)] : null;
                  return (
                    <div key={idx} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-lg bg-zinc-50 border border-zinc-100 p-1 flex items-center justify-center shrink-0 overflow-hidden">
                          {thumbUrl ? (
                            <img src={thumbUrl} alt={item.productName} className="max-h-full object-contain" />
                          ) : (
                            <Package className="w-4 h-4 text-zinc-400" />
                          )}
                        </div>
                        <div>
                          <span className="font-bold text-zinc-800 mr-1">{item.quantity}x</span>
                          <span className="text-zinc-800 font-semibold">{item.productName}</span>
                        </div>
                      </div>
                      <strong className="text-zinc-900 whitespace-nowrap">
                        {formatPrice(item.subTotal || item.unitPrice * item.quantity)}
                      </strong>
                    </div>
                  );
                })}
              </div>
            </div>

            {Number(selectedOrder.discountAmount) > 0 && (
              <div className="p-3 bg-zinc-50 rounded-xl border border-zinc-100 space-y-1">
                <div className="flex justify-between text-zinc-600">
                  <span>Subtotal:</span>
                  <span>{formatPrice(selectedOrder.subtotal)}</span>
                </div>
                <div className="flex justify-between text-brand-700 font-semibold">
                  <span>Discount ({selectedOrder.voucherCode}):</span>
                  <span>-{formatPrice(selectedOrder.discountAmount)}</span>
                </div>
              </div>
            )}

            <div className="p-3.5 bg-green-50 rounded-xl border border-green-100 flex justify-between items-baseline font-bold text-sm">
              <span className="text-brand-700">Total:</span>
              <span className="text-zinc-900 text-lg font-extrabold">{formatPrice(selectedOrder.totalAmount)}</span>
            </div>
          </div>
        </Modal>
      )}

      <PrintableInvoiceModal
        isOpen={!!printDoc}
        onClose={() => setPrintDoc(null)}
        doc={printDoc}
      />
    </div>
  );
};

export default AdminOrdersPage;
