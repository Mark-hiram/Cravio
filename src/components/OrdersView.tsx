import { useState } from 'react';
import type { User } from 'firebase/auth';
import { Check, Clock, Copy, MessageCircle, RotateCcw, Star } from 'lucide-react';
import type { Hotel } from '../data/hotels';
import { formatMoney, type OrderStatus } from '../lib/validation';
import type { OrderRecord, OrderReviewRecord } from '../types';
import { OrderChatDrawer } from './OrderChatDrawer';
import { StarRatingDisplay, StarRatingInput } from './StarRating';

interface OrdersViewProps {
  user: User | null;
  hotels: Hotel[];
  orders: OrderRecord[];
  reviewsByOrderId: Record<string, OrderReviewRecord>;
  loading: boolean;
  onSignIn: () => void;
  onCancelOrder: (orderId: string) => Promise<void>;
  onSubmitReview: (
    order: OrderRecord,
    payload: { foodRating: number; serviceRating: number; comment: string },
    existingReview?: OrderReviewRecord,
  ) => Promise<void>;
  onReorder: (order: OrderRecord) => void;
  onGoToMenu: () => void;
}

const DELIVERY_STEPS: { key: OrderStatus; label: string }[] = [
  { key: 'received', label: 'Received' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'ready', label: 'Ready' },
  { key: 'out_for_delivery', label: 'On the way' },
  { key: 'completed', label: 'Delivered' },
];

const PICKUP_STEPS: { key: OrderStatus; label: string }[] = [
  { key: 'received', label: 'Received' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'ready', label: 'Ready for pickup' },
  { key: 'completed', label: 'Picked up' },
];

function formatStatusLabel(status: OrderStatus, fulfillment: 'delivery' | 'pickup'): string {
  switch (status) {
    case 'received':
      return 'Order received';
    case 'preparing':
      return 'Kitchen is preparing';
    case 'ready':
      return fulfillment === 'pickup' ? 'Ready at counter' : 'Packed and awaiting courier';
    case 'out_for_delivery':
      return 'Out for delivery';
    case 'completed':
      return fulfillment === 'pickup' ? 'Picked up' : 'Delivered';
    case 'cancelled':
      return 'Cancelled';
  }
}

function formatOrderTime(order: OrderRecord): string {
  if (!order.createdAt) return 'Just now';
  try {
    return order.createdAt.toDate().toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return 'Recently';
  }
}

export function OrdersView({
  user,
  hotels,
  orders,
  reviewsByOrderId,
  loading,
  onSignIn,
  onCancelOrder,
  onSubmitReview,
  onReorder,
  onGoToMenu,
}: OrdersViewProps) {
  const [openReviewOrderId, setOpenReviewOrderId] = useState<string | null>(null);
  const [foodRating, setFoodRating] = useState(5);
  const [serviceRating, setServiceRating] = useState(5);
  const [comment, setComment] = useState('');
  const [savingReview, setSavingReview] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [copiedOrderId, setCopiedOrderId] = useState<string | null>(null);
  const [chatOrder, setChatOrder] = useState<OrderRecord | null>(null);

  const handleCopyNumber = (orderId: string, num: string) => {
    void navigator.clipboard?.writeText(num).then(() => {
      setCopiedOrderId(orderId);
      setTimeout(() => setCopiedOrderId((prev) => (prev === orderId ? null : prev)), 1800);
    });
  };

  const startReview = (orderId: string, existing?: OrderReviewRecord) => {
    setReviewError('');
    setFoodRating(existing?.foodRating ?? 5);
    setServiceRating(existing?.serviceRating ?? 5);
    setComment(existing?.comment ?? '');
    setOpenReviewOrderId(orderId);
  };

  const handleSaveReview = async (
    e: React.FormEvent,
    order: OrderRecord,
    existing?: OrderReviewRecord,
  ) => {
    e.preventDefault();
    setReviewError('');
    if (foodRating < 1 || foodRating > 5 || serviceRating < 1 || serviceRating > 5) {
      setReviewError('Please choose 1 to 5 stars for both dishes and service.');
      return;
    }
    setSavingReview(true);
    try {
      await onSubmitReview(
        order,
        {
          foodRating,
          serviceRating,
          comment: comment.trim().slice(0, 400),
        },
        existing,
      );
      setOpenReviewOrderId(null);
    } catch {
      setReviewError('Could not save your review right now. Please try again.');
    } finally {
      setSavingReview(false);
    }
  };

  if (!user) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center">
        <Clock className="w-8 h-8 mx-auto text-[#807A71]" strokeWidth={1.5} aria-hidden="true" />
        <h1 className="mt-4 font-display text-3xl font-semibold text-[#171614]">
          Track your orders
        </h1>
        <p className="mt-2 text-sm text-[#5C5852] max-w-md mx-auto leading-relaxed">
          Sign in with Google or email to view past receipts, follow live kitchen status updates, rate completed meals, and reorder favorites in one tap.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="mt-6 min-h-[44px] px-6 rounded-lg bg-[#2D4F3C] text-white text-sm font-medium hover:bg-[#233E2F] transition-colors"
        >
          Sign in / Create account
        </button>
      </section>
    );
  }

  return (
    <section className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className="flex flex-wrap items-baseline justify-between gap-4 pb-6 border-b border-[#E5E1D8]">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#171614]">Your Orders</h1>
          <p className="mt-1 text-sm text-[#5C5852]">
            Live kitchen progress, past receipts, and dining reviews for your account.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToMenu}
          className="min-h-[40px] px-4 rounded-lg border border-[#E5E1D8] bg-white text-sm font-medium text-[#171614] hover:bg-[#F2EFEA] transition-colors whitespace-nowrap"
        >
          New order
        </button>
      </div>

      {loading ? (
        <div className="py-16 text-center text-sm text-[#5C5852]">Loading your orders...</div>
      ) : orders.length === 0 ? (
        <div className="py-16 text-center">
          <h2 className="font-display text-xl font-semibold text-[#171614]">No orders yet</h2>
          <p className="mt-2 text-sm text-[#5C5852]">
            Once you place an order, you can watch it move from the hearth to your door right here.
          </p>
          <button
            type="button"
            onClick={onGoToMenu}
            className="mt-6 min-h-[44px] px-6 rounded-lg bg-[#2D4F3C] text-white text-sm font-medium hover:bg-[#233E2F] transition-colors"
          >
            Explore the menu
          </button>
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {orders.map((order) => {
            const steps = order.fulfillment === 'pickup' ? PICKUP_STEPS : DELIVERY_STEPS;
            const currentIdx = steps.findIndex((s) => s.key === order.status);
            const isCancelled = order.status === 'cancelled';
            const isCompleted = order.status === 'completed';
            const existingReview = reviewsByOrderId[order.id];
            const reviewFormOpen = openReviewOrderId === order.id;

            return (
              <article
                key={order.id}
                className="bg-white border border-[#E5E1D8] rounded-2xl p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs text-[#5C5852] tabular-nums">
                      <span className="font-mono text-[#171614] font-medium">{order.orderCode}</span>
                      {order.hotelName ? (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="text-[#171614] font-medium">{order.hotelName}</span>
                        </>
                      ) : null}
                      <span aria-hidden="true"> · </span>
                      <span>{order.fulfillment === 'delivery' ? 'Delivery' : 'Pickup'}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{formatOrderTime(order)}</span>
                    </p>
                    <h2 className="mt-1.5 font-display text-xl font-semibold text-[#171614]">
                      {formatStatusLabel(order.status, order.fulfillment)}
                    </h2>
                    {!isCancelled && !isCompleted && (
                      <p className="mt-1 text-xs text-[#5C5852] tabular-nums">
                        Estimated total wait: ~{order.estimatedMinutes} min
                      </p>
                    )}
                  </div>
                  <span className="text-base font-semibold text-[#171614] tabular-nums">
                    {formatMoney(order.totalCents)}
                  </span>
                </div>

                {!isCancelled && (
                  <div className="mt-5">
                    <div
                      className="grid gap-2"
                      style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}
                    >
                      {steps.map((s, idx) => {
                        const done = currentIdx >= idx;
                        return (
                          <div key={s.key}>
                            <div
                              className={`h-1.5 rounded-full transition-colors ${
                                done ? 'bg-[#2D4F3C]' : 'bg-[#E5E1D8]'
                              }`}
                            />
                            <p
                              className={`mt-2 text-[11px] sm:text-xs flex items-center gap-1 ${
                                done ? 'text-[#171614] font-medium' : 'text-[#807A71]'
                              }`}
                            >
                              {done && idx < currentIdx && (
                                <Check
                                  className="w-3 h-3 text-[#2D4F3C] shrink-0 hidden sm:inline"
                                  aria-hidden="true"
                                />
                              )}
                              <span className="truncate">{s.label}</span>
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="mt-5 pt-4 border-t border-[#E5E1D8]">
                  <ul className="space-y-1.5 text-sm">
                    {order.items.map((item, idx) => (
                      <li
                        key={`${item.dishId}-${idx}`}
                        className="flex items-start justify-between gap-4"
                      >
                        <span className="text-[#171614]">
                          <span className="font-medium tabular-nums">{item.qty}×</span> {item.name}
                          {item.modifiersLabel ? (
                            <span className="text-xs text-[#5C5852]"> — {item.modifiersLabel}</span>
                          ) : null}
                        </span>
                        <span className="text-xs text-[#5C5852] tabular-nums shrink-0">
                          {formatMoney(item.unitPriceCents * item.qty)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {order.fulfillment === 'delivery' && order.deliveryAddress && (
                    <p className="mt-3 text-xs text-[#5C5852]">
                      Delivering to: {order.deliveryAddress}
                    </p>
                  )}

                  {!isCancelled &&
                    !isCompleted &&
                    order.paymentMethod === 'mpesa_on_delivery' &&
                    (() => {
                      const hotel = hotels.find((h) => h.id === order.hotelId);
                      if (!hotel?.mpesaType || !hotel?.mpesaNumber) return null;
                      const accountValue = hotel.mpesaAccount?.trim() || order.orderCode;
                      return (
                        <div className="mt-4 rounded-xl border border-[#2D4F3C]/25 bg-[#F4F7F5] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                          <div className="space-y-0.5 text-xs">
                            <p className="font-medium text-[#5C5852]">
                              {hotel.mpesaType === 'paybill'
                                ? 'Pay via M-Pesa Paybill'
                                : 'Pay via M-Pesa Buy Goods Till'}
                            </p>
                            <p className="text-sm font-mono font-semibold text-[#171614] tracking-wide tabular-nums">
                              {hotel.mpesaNumber}
                              {hotel.mpesaType === 'paybill' ? (
                                <span className="font-sans text-xs font-normal text-[#5C5852]">
                                  {' '}
                                  · Acc:{' '}
                                  <span className="font-mono font-semibold text-[#171614]">
                                    {accountValue}
                                  </span>
                                </span>
                              ) : null}
                            </p>
                            {hotel.mpesaName?.trim() ? (
                              <p className="text-[11px] text-[#5C5852]">{hotel.mpesaName.trim()}</p>
                            ) : null}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopyNumber(order.id, hotel.mpesaNumber!)}
                            className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg border border-[#2D4F3C]/25 bg-white text-xs font-medium text-[#2D4F3C] hover:bg-[#EAF0EC] transition-colors shrink-0"
                          >
                            {copiedOrderId === order.id ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>Copy number</span>
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })()}
                </div>

                {/* Verified review display / inline rating form for completed orders */}
                {isCompleted && existingReview && !reviewFormOpen && (
                  <div className="mt-5 pt-4 border-t border-[#E5E1D8] flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5C5852] tabular-nums">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="font-medium text-[#171614]">Dishes</span>
                          <StarRatingDisplay value={existingReview.foodRating} size="xs" />
                          <span>{existingReview.foodRating}/5</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="font-medium text-[#171614]">Service</span>
                          <StarRatingDisplay value={existingReview.serviceRating} size="xs" />
                          <span>{existingReview.serviceRating}/5</span>
                        </span>
                      </div>
                      {existingReview.comment ? (
                        <p className="text-sm text-[#171614] leading-relaxed">
                          &ldquo;{existingReview.comment}&rdquo;
                        </p>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() => startReview(order.id, existingReview)}
                      className="text-xs font-medium text-[#2D4F3C] hover:underline whitespace-nowrap"
                    >
                      Edit review
                    </button>
                  </div>
                )}

                {isCompleted && reviewFormOpen && (
                  <form
                    onSubmit={(e) => handleSaveReview(e, order, existingReview)}
                    className="mt-5 pt-4 border-t border-[#E5E1D8] space-y-4"
                  >
                    <div>
                      <h3 className="font-display text-lg font-semibold text-[#171614]">
                        {existingReview ? 'Update your review' : 'Rate your meal & hotel service'}
                      </h3>
                      <p className="text-xs text-[#5C5852]">
                        Share feedback on your wood-fired dishes, packaging, and delivery from{' '}
                        {order.hotelName || 'the hotel'}.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <StarRatingInput
                        label="Wood-fired dishes & flavor"
                        value={foodRating}
                        onChange={setFoodRating}
                      />
                      <StarRatingInput
                        label="Hotel service & delivery"
                        value={serviceRating}
                        onChange={setServiceRating}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`review-comment-${order.id}`}
                        className="block text-xs font-medium text-[#5C5852] mb-1.5"
                      >
                        Comment (optional)
                      </label>
                      <textarea
                        id={`review-comment-${order.id}`}
                        rows={2}
                        maxLength={400}
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        placeholder="How smoky and tender were the dishes? Was delivery on time?"
                        className="w-full rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3.5 py-2.5 text-sm text-[#171614] placeholder:text-[#807A71] focus:outline-none focus:ring-2 focus:ring-[#2D4F3C]/25 focus:border-[#2D4F3C] resize-none"
                      />
                    </div>

                    {reviewError && <p className="text-xs text-[#9E2A2B]">{reviewError}</p>}

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="submit"
                        disabled={savingReview}
                        className="min-h-[42px] px-5 rounded-lg bg-[#2D4F3C] text-white text-xs font-medium hover:bg-[#233E2F] disabled:opacity-60 transition-colors"
                      >
                        {savingReview
                          ? 'Saving...'
                          : existingReview
                            ? 'Save changes'
                            : 'Submit review'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setOpenReviewOrderId(null)}
                        className="min-h-[42px] px-4 rounded-lg text-xs text-[#5C5852] hover:bg-[#F2EFEA] transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setChatOrder(order)}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-lg border border-[#2D4F3C]/30 bg-[#F4F7F5] text-xs font-medium text-[#2D4F3C] hover:bg-[#EAF0EC] transition-colors whitespace-nowrap"
                  >
                    <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Chat with {order.hotelName || 'hotel'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onReorder(order)}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-lg border border-[#E5E1D8] bg-white text-xs font-medium text-[#171614] hover:bg-[#F2EFEA] transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reorder items</span>
                  </button>

                  {isCompleted && !existingReview && !reviewFormOpen && (
                    <button
                      type="button"
                      onClick={() => startReview(order.id)}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-lg bg-[#2D4F3C] text-white text-xs font-medium hover:bg-[#233E2F] transition-colors whitespace-nowrap"
                    >
                      <Star className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Rate dishes &amp; service</span>
                    </button>
                  )}

                  {order.status === 'received' && (
                    <button
                      type="button"
                      onClick={() => onCancelOrder(order.id)}
                      className="min-h-[40px] px-3 text-xs font-medium text-[#9E2A2B] hover:underline whitespace-nowrap"
                    >
                      Cancel order
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
      <OrderChatDrawer
        order={chatOrder}
        onClose={() => setChatOrder(null)}
        currentUserId={user.uid}
        senderRole="customer"
        senderName={user.displayName || chatOrder?.customerName || 'Customer'}
      />
    </section>
  );
}
