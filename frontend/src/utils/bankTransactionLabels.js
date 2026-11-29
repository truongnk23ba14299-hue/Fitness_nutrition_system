// Nhãn & màu cho trạng thái giao dịch ngân hàng (bank_transactions)
export const BANK_TX_STATUS = {
  MATCHED: { label: 'Matched', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  OVERPAID: { label: 'Overpaid', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  DUPLICATE: { label: 'Duplicate transfer', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  LATE: { label: 'Late / after cancellation', cls: 'bg-orange-50 text-orange-800 border-orange-200' },
  UNDERPAID: { label: 'Underpaid', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  UNMATCHED: { label: 'Wrong reference', cls: 'bg-zinc-100 text-zinc-700 border-zinc-300' },
  REFUNDED: { label: 'Refunded', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  REACTIVATED: { label: 'Reactivated', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
};

export const bankTxStatus = (status) =>
  BANK_TX_STATUS[status] || { label: status, cls: 'bg-zinc-100 text-zinc-700 border-zinc-200' };

export const formatVnd = (val) =>
  new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'VND' }).format(Number(val) || 0);
