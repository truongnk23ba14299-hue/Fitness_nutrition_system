import React, { useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Printer, X, CheckCircle2, Dumbbell, Clock } from 'lucide-react';
import { formatDate, formatDateTime } from '../../utils/dateUtils';

export const formatPaymentMethodLabel = (method) => {
  const m = String(method || '').toUpperCase();
  if (m === 'VIETQR' || m === 'TRANSFER') return 'VietQR bank transfer 24/7';
  if (m === 'CASH') return 'Cash at the front desk';
  if (m === 'COD') return 'Cash on delivery (COD)';
  if (m === 'CARD') return 'Card at the front desk';
  return method || 'VietQR bank transfer 24/7';
};

export const PrintableInvoiceModal = ({ isOpen, onClose, doc }) => {
  const printAreaRef = useRef(null);

  if (!isOpen || !doc) return null;

  const formatPrice = (val) =>
    new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'VND' }).format(val || 0);

  const docTitle =
    doc.type === 'CONTRACT'
      ? 'MEMBERSHIP AGREEMENT'
      : doc.type === 'ORDER'
      ? 'SALES INVOICE & DELIVERY NOTE'
      : 'ELECTRONIC RECEIPT';

  const items = Array.isArray(doc.items) && doc.items.length > 0
    ? doc.items
    : [
        {
          name: doc.description || 'FitLife Fitness & Nutrition services',
          quantity: 1,
          unitPrice: doc.totalAmount || 0,
          total: doc.totalAmount || 0,
        },
      ];

  const subtotal =
    doc.subtotal !== undefined && doc.subtotal !== null
      ? Number(doc.subtotal)
      : items.reduce((s, i) => s + Number(i.total ?? i.unitPrice * (i.quantity || 1)), 0);
  const discount = Number(doc.discountAmount) || 0;

  const rawPayStatus = String(doc.paymentStatus || doc.statusLabel || '').toUpperCase();
  const isPaid =
    doc.isPaid !== undefined
      ? Boolean(doc.isPaid)
      : ['PAID', 'ĐÃ THANH TOÁN', 'ACTIVE', 'COMPLETED'].includes(rawPayStatus);

  const badgeTone = isPaid
    ? 'bg-green-50 border-green-200 text-green-700'
    : 'bg-amber-50 border-amber-200 text-amber-700';

  const handlePrint = () => {
    if (!printAreaRef.current) return;
    const printContents = printAreaRef.current.innerHTML;
    const win = window.open('', '_blank', 'width=860,height=920');
    if (!win) {
      window.print();
      return;
    }
    win.document.write(`
      <!doctype html>
      <html lang="vi">
        <head>
          <meta charset="utf-8" />
          <title>${docTitle} - ${doc.code}</title>
          <link rel="preconnect" href="https://fonts.googleapis.com" />
          <link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
          <script src="https://cdn.tailwindcss.com"></script>
          <style>
            body { font-family: 'Be Vietnam Pro', system-ui, sans-serif; background: #fff; padding: 24px; color: #0f172a; }
            @media print {
              body { padding: 0; }
              @page { size: A4; margin: 14mm; }
            }
          </style>
        </head>
        <body>
          ${printContents}
          <script>
            window.onload = function() {
              setTimeout(function() { window.print(); }, 350);
            };
          </script>
        </body>
      </html>
    `);
    win.document.close();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/65 overflow-y-auto">
      <div className="bg-white rounded-3xl border border-zinc-200 shadow-elevated max-w-3xl w-full my-6 overflow-hidden">
        {/* Top Action Bar */}
        <div className="bg-zinc-900 px-6 py-3.5 text-white flex items-center justify-between gap-4">
          <span className="text-xs sm:text-sm font-bold text-white">
            Document preview · {doc.code}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-500 hover:bg-brand-600 text-ink text-xs font-extrabold transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Document Body */}
        <div className="p-6 sm:p-8 max-h-[80vh] overflow-y-auto bg-zinc-50/60">
          <div
            ref={printAreaRef}
            className="bg-white rounded-2xl border border-zinc-200 p-6 sm:p-8 space-y-6 text-zinc-900 shadow-2xs"
          >
            {/* Brand Header */}
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b-2 border-zinc-900">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-brand-500 text-ink flex items-center justify-center font-extrabold">
                    <Dumbbell className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-base font-extrabold tracking-tight text-zinc-900">
                      FITLIFE FITNESS & NUTRITION CLUB
                    </div>
                    <div className="text-xs font-semibold text-brand-700">
                      Fitness & nutrition club
                    </div>
                  </div>
                </div>
                <p className="text-xs text-zinc-500 pt-1">
                  Address: 188 Nguyen Hue, Ben Nghe Ward, District 1, Ho Chi Minh City
                </p>
                <p className="text-xs text-zinc-500">
                  Hotline: 1900 8899 / 0988 111 222 · Email: support@fitlifegym.vn
                </p>
              </div>

              <div className="flex items-center gap-3 sm:text-right">
                <div>
                  <span className={`inline-block px-2.5 py-1 rounded-md border text-xs font-extrabold uppercase ${badgeTone}`}>
                    {doc.statusLabel || (isPaid ? 'PAID' : 'AWAITING CONFIRMATION')}
                  </span>
                  <div className="text-xs font-extrabold text-zinc-900 mt-1">No.: {doc.code}</div>
                  {doc.paymentCode && (
                    <div className="text-xs font-semibold text-zinc-600">Transaction: {doc.paymentCode}</div>
                  )}
                  <div className="text-xs text-zinc-500">
                    Issued: {formatDate(doc.date || new Date())}
                  </div>
                </div>
                <div className="p-1.5 border border-zinc-200 rounded-lg bg-white shrink-0">
                  <QRCodeSVG value={`FITLIFE-DOC:${doc.paymentCode || doc.code}|${doc.totalAmount}`} size={58} />
                </div>
              </div>
            </div>

            {/* Document Title */}
            <div className="text-center space-y-1">
              <h2 className="text-xl font-extrabold text-zinc-900 tracking-tight">{docTitle}</h2>
              <p className="text-xs text-zinc-500">
                Official confirmation of service entitlement and payment at FitLife
              </p>
            </div>

            {/* Customer / Member Info Box */}
            <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div>
                <span className="text-zinc-500">Customer / member: </span>
                <strong className="text-zinc-900">{doc.customerName || 'FitLife member'}</strong>
              </div>
              {doc.customerPhone && (
                <div>
                  <span className="text-zinc-500">Phone: </span>
                  <strong className="text-zinc-900">{doc.customerPhone}</strong>
                </div>
              )}
              {doc.customerEmail && (
                <div>
                  <span className="text-zinc-500">Email: </span>
                  <strong className="text-zinc-900">{doc.customerEmail}</strong>
                </div>
              )}
              <div>
                <span className="text-zinc-500">Payment method: </span>
                <strong className="text-zinc-900">{formatPaymentMethodLabel(doc.paymentMethod)}</strong>
              </div>
              {doc.paidAt && (
                <div>
                  <span className="text-zinc-500">Paid at: </span>
                  <strong className="text-brand-700">{formatDateTime(doc.paidAt)}</strong>
                </div>
              )}
              {doc.period && (
                <div className="sm:col-span-2">
                  <span className="text-zinc-500">Membership valid: </span>
                  <strong className="text-brand-700">{doc.period}</strong>
                </div>
              )}
              {doc.customerAddress && (
                <div className="sm:col-span-2">
                  <span className="text-zinc-500">Delivery address: </span>
                  <strong className="text-zinc-900">{doc.customerAddress}</strong>
                </div>
              )}
              {doc.note && (
                <div className="sm:col-span-2">
                  <span className="text-zinc-500">Note: </span>
                  <strong className="text-zinc-800">{doc.note}</strong>
                </div>
              )}
            </div>

            {doc.accountCredentials && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs space-y-1.5">
                <div className="font-extrabold text-amber-900 uppercase tracking-wider">
                  New Member Portal Account (One-Time Credentials)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-zinc-800">
                  <div>
                    <span className="text-zinc-500">Card ID: </span>
                    <strong className="font-mono">{doc.accountCredentials.memberCode}</strong>
                  </div>
                  <div>
                    <span className="text-zinc-500">Sign-in ID: </span>
                    <strong className="font-mono">{doc.accountCredentials.loginIdentifier}</strong>
                  </div>
                  <div>
                    <span className="text-zinc-500">Temp password: </span>
                    <strong className="font-mono text-rose-700">{doc.accountCredentials.temporaryPassword}</strong>
                  </div>
                </div>
                <p className="text-amber-800">
                  Please change this temporary password immediately after your first sign-in.
                </p>
              </div>
            )}

            {/* Items Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border border-zinc-200 rounded-xl overflow-hidden">
                <thead className="bg-zinc-100 text-zinc-700 uppercase text-xs font-bold">
                  <tr>
                    <th className="py-2.5 px-3 border-b border-zinc-200">STT</th>
                    <th className="py-2.5 px-3 border-b border-zinc-200">Service / product</th>
                    <th className="py-2.5 px-3 border-b border-zinc-200 text-center">SL</th>
                    <th className="py-2.5 px-3 border-b border-zinc-200 text-right">Unit price</th>
                    <th className="py-2.5 px-3 border-b border-zinc-200 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  {items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="py-2.5 px-3 font-semibold text-zinc-500">{idx + 1}</td>
                      <td className="py-2.5 px-3 font-bold text-zinc-900">{it.name}</td>
                      <td className="py-2.5 px-3 text-center font-semibold">{it.quantity || 1}</td>
                      <td className="py-2.5 px-3 text-right">{formatPrice(it.unitPrice)}</td>
                      <td className="py-2.5 px-3 text-right font-bold text-zinc-900">
                        {formatPrice(it.total ?? it.unitPrice * (it.quantity || 1))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals & Official Stamp */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 pt-2">
              {isPaid ? (
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border-2 border-brand-500 text-green-700 bg-green-50/60 self-start">
                  <CheckCircle2 className="w-5 h-5" />
                  <div>
                    <div className="text-xs font-extrabold uppercase tracking-wider">
                      PAID IN FULL
                    </div>
                    <div className="text-xs font-semibold">FitLife Electronic Verification</div>
                  </div>
                </div>
              ) : (
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border-2 border-amber-500 text-amber-800 bg-amber-50/70 self-start">
                  <Clock className="w-5 h-5" />
                  <div>
                    <div className="text-xs font-extrabold uppercase tracking-wider">
                      {doc.statusLabel || 'PAYMENT NOT COMPLETED'}
                    </div>
                    <div className="text-xs font-semibold">Provisional document before reconciliation</div>
                  </div>
                </div>
              )}

              <div className="sm:w-72 space-y-1.5 text-xs">
                <div className="flex justify-between text-zinc-600">
                  <span>Subtotal:</span>
                  <span className="font-bold text-zinc-900">{formatPrice(subtotal)}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-brand-700">
                    <span>Discount {doc.voucherCode ? `(${doc.voucherCode})` : ''}:</span>
                    <span className="font-bold">-{formatPrice(discount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-extrabold text-zinc-900 pt-2 border-t border-zinc-200">
                  <span>Total:</span>
                  <span className="text-brand-700 text-base">{formatPrice(doc.totalAmount)}</span>
                </div>
              </div>
            </div>

            {doc.type === 'CONTRACT' && (
              <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-600 space-y-1 leading-relaxed">
                <strong className="text-zinc-800 block">Membership terms:</strong>
                <p>1. Members may use all training areas, smart lockers and the sauna during the hours included in their package.</p>
                <p>2. Free membership freeze of 30–90 days for packages of 6 months or more, for business travel or health reasons.</p>
              </div>
            )}

            {/* Signatures */}
            <div className="grid grid-cols-2 gap-6 pt-4 pb-2 text-center text-xs">
              <div>
                <div className="font-bold text-zinc-800">Customer / member</div>
                <div className="text-xs text-zinc-500 italic">(Signature and full name)</div>
                <div className="h-14 flex items-end justify-center font-semibold text-zinc-700">
                  {doc.customerName}
                </div>
              </div>
              <div>
                <div className="font-bold text-zinc-800">On behalf of FitLife</div>
                <div className="text-xs text-zinc-500 italic">(Electronic signature)</div>
                <div className="h-14 flex items-end justify-center font-extrabold text-zinc-900">
                  FitLife Member Services
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PrintableInvoiceModal;
