import { useEffect, useState } from 'react';
import { Check, Copy, Printer, X } from 'lucide-react';
import type { Hotel } from '../data/hotels';
import { formatMoney, toJsDate } from '../lib/validation';
import type { OrderRecord } from '../types';
import { BrandLogo } from './BrandLogo';

interface OrderReceiptModalProps {
  order: OrderRecord | null;
  hotel?: Hotel;
  onClose: () => void;
}

function formatReceiptDate(order: OrderRecord): string {
  const dt = toJsDate(order.createdAt);
  if (!dt) return new Date().toLocaleString('en-KE');
  return dt.toLocaleString('en-KE', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatPaymentMethod(method: OrderRecord['paymentMethod']): string {
  switch (method) {
    case 'mpesa_on_delivery':
      return 'M-Pesa (Paybill / Till)';
    case 'card_on_pickup':
      return 'Card / Cash at counter';
    case 'cash_on_delivery':
      return 'Cash on delivery';
  }
}

export function OrderReceiptModal({ order, hotel, onClose }: OrderReceiptModalProps) {
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    if (!order) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [order, onClose]);

  if (!order) return null;

  const discountCents = order.discountCents ?? 0;
  const isPaid = order.paymentStatus === 'paid';

  const handleCopyCode = () => {
    void navigator.clipboard?.writeText(order.orderCode).then(() => {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4 animate-fade-in overflow-y-auto print:static print:bg-white print:p-0 print:block"
      role="dialog"
      aria-modal="true"
      aria-label={`Receipt for order ${order.orderCode}`}
      onClick={onClose}
    >
      <div
        className="receipt-print-area w-full max-w-md bg-white rounded-2xl shadow-2xl border border-[#E5E1D8] overflow-hidden my-auto print:shadow-none print:border-0 print:max-w-none print:rounded-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-[#E5E1D8] bg-[#FAF9F7] flex items-center justify-between gap-2 print:hidden">
          <span className="text-xs font-semibold text-[#5C5852]">Order receipt</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg bg-[#2D4F3C] text-white text-xs font-medium hover:bg-[#233E2F] transition-colors"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt"
              className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#5C5852] hover:bg-[#F2EFEA] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5 text-[#171614]">
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-dashed border-[#D6D0C4]">
            <div>
              <BrandLogo size="sm" />
              <p className="mt-2 text-sm font-semibold text-[#171614]">
                {order.hotelName || hotel?.name || 'Cravio Partner Hotel'}
              </p>
              <p className="text-xs text-[#5C5852]">
                {hotel?.address || 'Nyeri Town, Nyeri County'}
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-[11px] uppercase tracking-wider text-[#807A71]">Receipt</p>
              <div className="mt-0.5 flex items-center justify-end gap-1.5">
                <span className="font-mono text-sm font-semibold tabular-nums">
                  {order.orderCode}
                </span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  aria-label="Copy order code"
                  className="p-1 rounded text-[#5C5852] hover:text-[#2D4F3C] hover:bg-[#F2EFEA] print:hidden"
                >
                  {copiedCode ? (
                    <Check className="w-3.5 h-3.5 text-[#2D4F3C]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
              <p className="mt-0.5 text-[11px] text-[#807A71] tabular-nums">
                {formatReceiptDate(order)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <p className="text-[#807A71]">Customer</p>
              <p className="mt-0.5 font-medium text-[#171614]">{order.customerName}</p>
              <p className="text-[#5C5852] tabular-nums">{order.customerPhone}</p>
            </div>
            <div className="text-right">
              <p className="text-[#807A71]">Fulfillment</p>
              <p className="mt-0.5 font-medium text-[#171614]">
                {order.fulfillment === 'delivery' ? 'Delivery' : 'Pickup'}
              </p>
              <p className="text-[#5C5852] capitalize">{order.status.replace(/_/g, ' ')}</p>
            </div>
          </div>

          {order.fulfillment === 'delivery' && order.deliveryAddress && (
            <div className="text-xs bg-[#FAF9F7] rounded-lg px-3 py-2 border border-[#E5E1D8]">
              <p className="text-[#807A71]">Delivery address</p>
              <p className="mt-0.5 text-[#171614]">{order.deliveryAddress}</p>
              {order.deliveryNotes ? (
                <p className="mt-0.5 text-[#5C5852] italic">Note: {order.deliveryNotes}</p>
              ) : null}
            </div>
          )}

          <div className="pt-3 border-t border-dashed border-[#D6D0C4]">
            <ul className="space-y-2 text-sm">
              {order.items.map((item, idx) => (
                <li
                  key={`${item.dishId}-${idx}`}
                  className="flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <span className="font-medium tabular-nums">{item.qty}×</span>{' '}
                    <span>{item.name}</span>
                    {item.modifiersLabel ? (
                      <p className="text-xs text-[#5C5852]">{item.modifiersLabel}</p>
                    ) : null}
                    {item.note ? (
                      <p className="text-xs text-[#807A71] italic">Note: {item.note}</p>
                    ) : null}
                  </div>
                  <span className="text-xs font-medium text-[#171614] tabular-nums shrink-0 pt-0.5">
                    {formatMoney(item.unitPriceCents * item.qty)}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-3 border-t border-dashed border-[#D6D0C4] space-y-1.5 text-xs text-[#5C5852]">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatMoney(order.subtotalCents)}</span>
            </div>
            {discountCents > 0 && (
              <div className="flex justify-between text-[#2D4F3C] font-medium">
                <span>Promo{order.promoCode ? ` (${order.promoCode})` : ''}</span>
                <span className="tabular-nums">−{formatMoney(discountCents)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>{order.fulfillment === 'delivery' ? 'Delivery fee' : 'Pickup'}</span>
              <span className="tabular-nums">
                {order.deliveryFeeCents === 0 ? 'Free' : formatMoney(order.deliveryFeeCents)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>VAT (16%)</span>
              <span className="tabular-nums">{formatMoney(order.taxCents)}</span>
            </div>
            <div className="flex justify-between">
              <span>Rider tip</span>
              <span className="tabular-nums">{formatMoney(order.tipCents)}</span>
            </div>
            <div className="flex justify-between pt-2.5 mt-1 border-t border-[#E5E1D8] text-base font-semibold text-[#171614]">
              <span>Total</span>
              <span className="tabular-nums">{formatMoney(order.totalCents)}</span>
            </div>
          </div>

          <div className="pt-3 border-t border-dashed border-[#D6D0C4] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div>
              <p className="text-[#807A71]">Payment</p>
              <p className="font-medium text-[#171614]">
                {formatPaymentMethod(order.paymentMethod)}
              </p>
              {order.paymentRef ? (
                <p className="mt-0.5 font-mono text-[11px] text-[#5C5852]">
                  Ref: {order.paymentRef}
                </p>
              ) : null}
            </div>
            <span
              className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold ${
                order.status === 'cancelled'
                  ? 'bg-[#FDF2F2] text-[#9E2A2B] border-[#9E2A2B]/20'
                  : isPaid
                    ? 'bg-[#EAF0EC] text-[#2D4F3C] border-[#2D4F3C]/25'
                    : 'bg-[#FAF3E0] text-[#8B6215] border-[#8B6215]/20'
              }`}
            >
              {order.status === 'cancelled'
                ? 'Cancelled'
                : isPaid
                  ? 'Paid · Verified'
                  : 'Payment pending'}
            </span>
          </div>

          <p className="pt-2 text-center text-[11px] text-[#807A71]">
            Thank you for ordering around Nyeri Town with Cravio.
          </p>
        </div>
      </div>
    </div>
  );
}
