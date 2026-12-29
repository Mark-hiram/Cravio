import { useEffect, useRef, useState } from 'react';
import { Check, Copy, LocateFixed, Minus, Plus, Tag, Trash2, X, ShoppingBag } from 'lucide-react';
import type { User } from 'firebase/auth';
import { formatGpsAddress, getCurrentGpsPosition } from '../lib/gps';
import {
  DELIVERY_FEE_CENTS,
  formatMoney,
  FREE_DELIVERY_THRESHOLD_CENTS,
  isValidKenyanPhone,
  LIMITS,
  normalizeKenyanPhone,
  type FulfillmentType,
  type PaymentMethod,
  truncate,
  VAT_RATE,
} from '../lib/validation';
import type { Hotel } from '../data/hotels';
import type { CartItem, PromotionRecord, SavedAddress } from '../types';
import { EmailVerificationNotice } from './AuthModal';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  hasAlcoholItems?: boolean;
  activeHotel?: Hotel;
  fulfillment: FulfillmentType;
  onFulfillmentChange: (next: FulfillmentType) => void;
  onUpdateQty: (cartKey: string, delta: number) => void;
  onRemoveItem: (cartKey: string) => void;
  onClearCart: () => void;
  user: User | null;
  emailVerified: boolean;
  onSignIn: () => void;
  onResendVerification: () => Promise<void>;
  onRefreshVerification: () => Promise<boolean>;
  savedAddresses: SavedAddress[];
  defaultPhone?: string;
  promotions?: PromotionRecord[];
  onPlaceOrder: (payload: {
    customerName: string;
    customerPhone: string;
    fulfillment: FulfillmentType;
    deliveryAddress: string;
    deliveryNotes: string;
    paymentMethod: PaymentMethod;
    tipCents: number;
    promoCode?: string;
    discountCents?: number;
  }) => Promise<void>;
}

const TIP_OPTIONS = [
  { label: 'No tip', cents: 0 },
  { label: 'KSh 50', cents: 5000 },
  { label: 'KSh 100', cents: 10000 },
  { label: 'KSh 150', cents: 15000 },
  { label: 'KSh 200', cents: 20000 },
  { label: 'KSh 300', cents: 30000 },
];
const MAX_CUSTOM_TIP_KES = 50000;

export function CartDrawer({
  open,
  onClose,
  items,
  hasAlcoholItems = false,
  activeHotel,
  fulfillment,
  onFulfillmentChange,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  user,
  emailVerified,
  onSignIn,
  onResendVerification,
  onRefreshVerification,
  savedAddresses,
  defaultPhone = '',
  promotions = [],
  onPlaceOrder,
}: CartDrawerProps) {
  const [step, setStep] = useState<'bag' | 'checkout'>('bag');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [paymentChoice, setPaymentChoice] = useState<'mpesa' | 'cash'>('mpesa');
  const [tipCents, setTipCents] = useState(5000);
  const [customTip, setCustomTip] = useState('');
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromoCode, setAppliedPromoCode] = useState('');
  const [promoError, setPromoError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState('');
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [formError, setFormError] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [copiedMpesa, setCopiedMpesa] = useState(false);
  const phoneInputRef = useRef<HTMLInputElement | null>(null);

  const handleCopyMpesa = (num: string) => {
    void navigator.clipboard?.writeText(num).then(() => {
      setCopiedMpesa(true);
      setTimeout(() => setCopiedMpesa(false), 1800);
    });
  };

  const handleUseGps = async () => {
    setGpsError('');
    setLocating(true);
    try {
      const coords = await getCurrentGpsPosition();
      setDeliveryAddress(formatGpsAddress(coords));
    } catch (err) {
      setGpsError(err instanceof Error ? err.message : 'Could not get GPS location.');
    } finally {
      setLocating(false);
    }
  };

  const prefilledForOpenRef = useRef(false);

  useEffect(() => {
    if (open) {
      if (!prefilledForOpenRef.current) {
        prefilledForOpenRef.current = true;
        setFormError('');
        setPhoneError('');
        if (user?.displayName && !customerName) {
          setCustomerName(user.displayName);
        }
        if (defaultPhone && !customerPhone) {
          setCustomerPhone(defaultPhone);
        }
        if (savedAddresses.length > 0 && !deliveryAddress) {
          const first = savedAddresses[0];
          setDeliveryAddress(
            `${first.street}${first.unit ? `, ${first.unit}` : ''}, ${first.city} ${first.postalCode}`,
          );
        }
      }
    } else {
      prefilledForOpenRef.current = false;
      setStep('bag');
    }
  }, [open, user, defaultPhone, savedAddresses, customerName, customerPhone, deliveryAddress]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const hotelDeliveryFee = activeHotel?.deliveryFeeCents ?? DELIVERY_FEE_CENTS;
  const hotelFreeThreshold = activeHotel?.freeDeliveryThresholdCents ?? FREE_DELIVERY_THRESHOLD_CENTS;

  const subtotalCents = items.reduce((sum, item) => sum + item.unitPriceCents * item.qty, 0);
  const itemCount = items.reduce((sum, item) => sum + item.qty, 0);
  const currentHotelId = activeHotel?.id ?? items[0]?.hotelId ?? '';

  const eligiblePromotions = promotions.filter(
    (p) => p.active && (!p.hotelId || p.hotelId === currentHotelId),
  );

  const matchedAppliedPromo = appliedPromoCode
    ? promotions.find((p) => p.code.toUpperCase() === appliedPromoCode.toUpperCase())
    : undefined;

  const appliedPromoValid = Boolean(
    matchedAppliedPromo &&
      matchedAppliedPromo.active &&
      (!matchedAppliedPromo.hotelId || matchedAppliedPromo.hotelId === currentHotelId) &&
      subtotalCents >= matchedAppliedPromo.minOrderCents,
  );

  const discountCents =
    appliedPromoValid && matchedAppliedPromo
      ? matchedAppliedPromo.discountType === 'percent'
        ? Math.min(subtotalCents, Math.round((subtotalCents * matchedAppliedPromo.discountValue) / 100))
        : Math.min(subtotalCents, Math.round(matchedAppliedPromo.discountValue))
      : 0;

  const deliveryFeeCents =
    fulfillment === 'delivery' && subtotalCents > 0
      ? subtotalCents >= hotelFreeThreshold
        ? 0
        : hotelDeliveryFee
      : 0;
  const taxCents = Math.round(subtotalCents * VAT_RATE);
  const totalCents = Math.max(0, subtotalCents - discountCents + deliveryFeeCents + taxCents + tipCents);

  const freeDeliveryRemaining = Math.max(0, hotelFreeThreshold - subtotalCents);

  const applyPromoCode = (rawCode: string) => {
    setPromoError('');
    const normalized = rawCode.trim().toUpperCase();
    if (!normalized) {
      setPromoError('Enter a promo code to apply.');
      return;
    }
    const found = promotions.find((p) => p.code.toUpperCase() === normalized);
    if (!found) {
      setPromoError(`Promo code "${normalized}" was not found.`);
      return;
    }
    if (!found.active) {
      setPromoError(`Promo code "${found.code}" is currently paused.`);
      return;
    }
    if (found.hotelId && found.hotelId !== currentHotelId) {
      setPromoError(`"${found.code}" is only valid at its assigned restaurant.`);
      return;
    }
    if (subtotalCents < found.minOrderCents) {
      setPromoError(
        `Add ${formatMoney(found.minOrderCents - subtotalCents)} more to use "${found.code}".`,
      );
      return;
    }
    setAppliedPromoCode(found.code.toUpperCase());
    setPromoInput(found.code.toUpperCase());
    setPromoError('');
  };

  const handleProceed = () => {
    setFormError('');
    setStep('checkout');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError('');
    if (!navigator.onLine) {
      setFormError('You appear to be offline. Reconnect to place your order.');
      return;
    }
    if (!user) {
      onSignIn();
      return;
    }
    if (!emailVerified) {
      setFormError('Please verify your email address before placing an order.');
      return;
    }

    const name = truncate(customerName, LIMITS.customerNameMax);
    const normalizedPhone = normalizeKenyanPhone(customerPhone);
    const phone = truncate(normalizedPhone, LIMITS.phoneMax);
    const addr = fulfillment === 'delivery' ? truncate(deliveryAddress, LIMITS.addressMax) : '';
    const notes = truncate(deliveryNotes, LIMITS.notesMax);

    if (name.length < LIMITS.customerNameMin) {
      setFormError('Please enter your name (at least 2 characters).');
      return;
    }
    if (!phone) {
      const msg = 'Please add your phone number so the restaurant can contact you.';
      setPhoneError(msg);
      setFormError(msg);
      phoneInputRef.current?.focus();
      return;
    }
    if (!isValidKenyanPhone(phone)) {
      const msg = 'Please enter a valid Kenyan phone number (e.g. 0712 345 678 or +254 712 345 678).';
      setPhoneError(msg);
      setFormError(msg);
      phoneInputRef.current?.focus();
      return;
    }
    setPhoneError('');
    if (fulfillment === 'delivery' && addr.length < 5) {
      setFormError('Please enter your estate, road, or building in Nyeri.');
      return;
    }
    if (hasAlcoholItems && !ageConfirmed) {
      setFormError('Please confirm you are 18 years or older to order Wines & Spirits.');
      return;
    }

    const paymentMethod: PaymentMethod =
      fulfillment === 'pickup'
        ? paymentChoice === 'mpesa'
          ? 'mpesa_on_delivery'
          : 'card_on_pickup'
        : paymentChoice === 'mpesa'
          ? 'mpesa_on_delivery'
          : 'cash_on_delivery';

    setSubmitting(true);
    try {
      await onPlaceOrder({
        customerName: name,
        customerPhone: phone,
        fulfillment,
        deliveryAddress: addr,
        deliveryNotes: notes,
        paymentMethod,
        tipCents,
        promoCode: appliedPromoValid && matchedAppliedPromo ? matchedAppliedPromo.code.toUpperCase() : undefined,
        discountCents: discountCents > 0 ? discountCents : undefined,
      });
      setStep('bag');
      setDeliveryNotes('');
      setAppliedPromoCode('');
      setPromoInput('');
      setPromoError('');
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to place order. Please try again.';
      setFormError(
        msg.includes('permission')
          ? 'Please sign in with a verified email to place your order.'
          : msg,
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Your order bag"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md h-full bg-white shadow-2xl flex flex-col animate-drawer-left"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#E5E1D8] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            {step === 'checkout' && (
              <button
                type="button"
                onClick={() => setStep('bag')}
                className="text-xs font-medium text-[#2D4F3C] hover:underline mr-1 min-h-[36px] px-1"
              >
                Back
              </button>
            )}
            <h2 className="font-display text-xl font-semibold text-[#171614]">
              {step === 'bag' ? `Your Bag (${itemCount})` : 'Checkout'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] -mr-2 flex items-center justify-center rounded-lg text-[#5C5852] hover:bg-[#F2EFEA] transition-colors"
            aria-label="Close bag"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <ShoppingBag className="w-9 h-9 text-[#807A71]" strokeWidth={1.4} aria-hidden="true" />
            <h3 className="mt-4 font-display text-lg font-semibold text-[#171614]">
              Your bag is empty
            </h3>
            <p className="mt-1.5 text-sm text-[#5C5852] max-w-xs">
              Explore nyama choma, Swahili pilau, Mombasa biryani, chapati bowls, and masala chai.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-6 min-h-[44px] px-6 rounded-lg bg-[#2D4F3C] text-white text-sm font-medium hover:bg-[#233E2F] transition-colors"
            >
              Browse menu
            </button>
          </div>
        ) : step === 'bag' ? (
          <>
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              {activeHotel && (
                <div className="pb-3 border-b border-[#E5E1D8]">
                  <p className="text-xs text-[#807A71]">Ordering from</p>
                  <p className="text-sm font-semibold text-[#171614]">{activeHotel.name}</p>
                  <p className="text-xs text-[#5C5852]">
                    {activeHotel.address} · {activeHotel.deliveryMinutes}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#F2EFEA]">
                <button
                  type="button"
                  onClick={() => onFulfillmentChange('delivery')}
                  className={`min-h-[40px] rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    fulfillment === 'delivery'
                      ? 'bg-white text-[#171614] shadow-xs'
                      : 'text-[#5C5852] hover:text-[#171614]'
                  }`}
                >
                  Delivery · {activeHotel?.deliveryMinutes ?? '25–35 min'}
                </button>
                <button
                  type="button"
                  onClick={() => onFulfillmentChange('pickup')}
                  className={`min-h-[40px] rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    fulfillment === 'pickup'
                      ? 'bg-white text-[#171614] shadow-xs'
                      : 'text-[#5C5852] hover:text-[#171614]'
                  }`}
                >
                  Pickup · {activeHotel?.pickupMinutes ?? 20} min
                </button>
              </div>

              {fulfillment === 'delivery' && freeDeliveryRemaining > 0 && (
                <p className="text-xs text-[#5C5852] tabular-nums">
                  Add <strong className="text-[#171614]">{formatMoney(freeDeliveryRemaining)}</strong> more for free delivery from {activeHotel?.name ?? 'this hotel'}.
                </p>
              )}

              <ul className="divide-y divide-[#E5E1D8]">
                {items.map((item) => (
                  <li key={item.cartKey} className="py-4 first:pt-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-[#171614]">{item.name}</h3>
                        {item.modifiersLabel && (
                          <p className="mt-0.5 text-xs text-[#5C5852]">{item.modifiersLabel}</p>
                        )}
                        {item.note && (
                          <p className="mt-0.5 text-xs text-[#807A71] italic">Note: {item.note}</p>
                        )}
                      </div>
                      <span className="text-sm font-medium text-[#171614] tabular-nums shrink-0">
                        {formatMoney(item.unitPriceCents * item.qty)}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center border border-[#E5E1D8] rounded-lg bg-[#FAF9F7]">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.cartKey, -1)}
                          className="min-h-[38px] min-w-[38px] flex items-center justify-center text-[#171614] hover:bg-[#F2EFEA] rounded-l-lg transition-colors"
                          aria-label={`Decrease quantity of ${item.name}`}
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-7 text-center text-xs font-semibold tabular-nums">
                          {item.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.cartKey, 1)}
                          className="min-h-[38px] min-w-[38px] flex items-center justify-center text-[#171614] hover:bg-[#F2EFEA] rounded-r-lg transition-colors"
                          aria-label={`Increase quantity of ${item.name}`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.cartKey)}
                        className="min-h-[38px] px-2 inline-flex items-center gap-1 text-xs text-[#807A71] hover:text-[#171614] transition-colors"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onClearCart}
                  className="text-xs text-[#807A71] hover:text-[#171614] underline underline-offset-2"
                >
                  Clear bag
                </button>
              </div>
            </div>

            <div className="p-5 border-t border-[#E5E1D8] bg-[#FAF9F7] pb-safe space-y-3 shrink-0">
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between text-[#5C5852]">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{formatMoney(subtotalCents)}</span>
                </div>
                <div className="flex justify-between text-[#5C5852]">
                  <span>{fulfillment === 'delivery' ? 'Delivery' : 'Pickup'}</span>
                  <span className="tabular-nums">
                    {deliveryFeeCents === 0 ? 'Free' : formatMoney(deliveryFeeCents)}
                  </span>
                </div>
                <div className="flex justify-between text-[#5C5852]">
                  <span>VAT (16%)</span>
                  <span className="tabular-nums">{formatMoney(taxCents)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleProceed}
                className="w-full min-h-[48px] px-5 rounded-lg bg-[#2D4F3C] text-white text-sm font-medium hover:bg-[#233E2F] transition-colors flex items-center justify-between"
              >
                <span>Continue to checkout</span>
                <span className="tabular-nums font-semibold">
                  {formatMoney(subtotalCents + deliveryFeeCents + taxCents)}
                </span>
              </button>
            </div>
          </>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="flex-1 flex flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              {!user && (
                <div className="p-4 rounded-xl bg-[#EAF0EC] border border-[#2D4F3C]/15">
                  <p className="text-sm font-medium text-[#171614]">Sign in to place your order</p>
                  <p className="mt-1 text-xs text-[#5C5852] leading-relaxed">
                    Sign in with Google or email to save your receipt, Nyeri delivery address, and follow live kitchen updates.
                  </p>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="mt-3 min-h-[40px] px-4 rounded-lg bg-[#2D4F3C] text-white text-xs font-medium hover:bg-[#233E2F] transition-colors"
                  >
                    Sign in / Create account
                  </button>
                </div>
              )}

              {user && !emailVerified && user.email && (
                <EmailVerificationNotice
                  email={user.email}
                  onResend={onResendVerification}
                  onRefresh={onRefreshVerification}
                  compact
                />
              )}

              <div>
                <h3 className="text-sm font-semibold text-[#171614] mb-3">Contact details</h3>
                <div className="space-y-3">
                  <div>
                    <label htmlFor="checkout-name" className="block text-xs font-medium text-[#5C5852] mb-1">
                      Full name
                    </label>
                    <input
                      id="checkout-name"
                      type="text"
                      required
                      maxLength={LIMITS.customerNameMax}
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Amina Otieno"
                      className="w-full min-h-[44px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3.5 text-sm text-[#171614] focus:outline-none focus:ring-2 focus:ring-[#2D4F3C]/30 focus:border-[#2D4F3C]"
                    />
                  </div>
                  <div>
                    <div className="flex items-baseline justify-between mb-1">
                      <label htmlFor="checkout-phone" className="block text-xs font-medium text-[#5C5852]">
                        M-Pesa / Phone number <span className="text-[#9E2A2B]" aria-hidden="true">*</span>
                      </label>
                      <span className="text-[11px] font-medium text-[#9E2A2B]">Required</span>
                    </div>
                    <input
                      ref={phoneInputRef}
                      id="checkout-phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      required
                      aria-required="true"
                      aria-invalid={phoneError ? 'true' : 'false'}
                      aria-describedby={phoneError ? 'checkout-phone-error' : 'checkout-phone-hint'}
                      maxLength={LIMITS.phoneMax}
                      value={customerPhone}
                      onChange={(e) => {
                        setCustomerPhone(e.target.value);
                        if (phoneError) setPhoneError('');
                        if (formError) setFormError('');
                      }}
                      onBlur={() => {
                        const trimmed = customerPhone.trim();
                        if (!trimmed) {
                          setPhoneError('Phone number is required to place an order.');
                        } else if (!isValidKenyanPhone(trimmed)) {
                          setPhoneError('Enter a valid Kenyan number (e.g. 0712 345 678 or +254 712 345 678).');
                        } else {
                          setPhoneError('');
                        }
                      }}
                      placeholder="+254 712 345 678"
                      className={`w-full min-h-[44px] rounded-lg border bg-[#FAF9F7] px-3.5 text-sm text-[#171614] focus:outline-none focus:ring-2 ${
                        phoneError
                          ? 'border-[#9E2A2B] focus:ring-[#9E2A2B]/25 focus:border-[#9E2A2B]'
                          : 'border-[#E5E1D8] focus:ring-[#2D4F3C]/30 focus:border-[#2D4F3C]'
                      }`}
                    />
                    {phoneError ? (
                      <p id="checkout-phone-error" className="mt-1 text-xs text-[#9E2A2B] font-medium" role="alert">
                        {phoneError}
                      </p>
                    ) : (
                      <p id="checkout-phone-hint" className="mt-1 text-[11px] text-[#807A71]">
                        Required so the restaurant or rider can reach you about your order.
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {fulfillment === 'delivery' ? (
                <div className="pt-4 border-t border-[#E5E1D8]">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h3 className="text-sm font-semibold text-[#171614]">Delivery address</h3>
                    <button
                      type="button"
                      disabled={locating}
                      onClick={handleUseGps}
                      className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg border border-[#E5E1D8] bg-white text-xs font-medium text-[#2D4F3C] hover:bg-[#EAF0EC] disabled:opacity-60 transition-colors whitespace-nowrap"
                    >
                      <LocateFixed className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{locating ? 'Locating...' : 'Use GPS location'}</span>
                    </button>
                  </div>
                  {savedAddresses.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-3">
                      {savedAddresses.map((addr) => {
                        const formatted = `${addr.street}${addr.unit ? `, ${addr.unit}` : ''}, ${addr.city} ${addr.postalCode}`;
                        const active = deliveryAddress === formatted;
                        return (
                          <button
                            key={addr.id}
                            type="button"
                            onClick={() => {
                              setDeliveryAddress(formatted);
                              setGpsError('');
                              if (addr.instructions) setDeliveryNotes(addr.instructions);
                            }}
                            className={`min-h-[36px] px-3 rounded-lg border text-xs font-medium transition-colors ${
                              active
                                ? 'border-[#2D4F3C] bg-[#EAF0EC] text-[#171614]'
                                : 'border-[#E5E1D8] bg-white text-[#5C5852] hover:text-[#171614]'
                            }`}
                          >
                            {addr.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <textarea
                    id="checkout-address"
                    rows={2}
                    required
                    maxLength={LIMITS.addressMax}
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="Kimathi Way, Ruring'u Estate, House 12, Nyeri 10100"
                    className="w-full rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3.5 py-2.5 text-sm text-[#171614] focus:outline-none focus:ring-2 focus:ring-[#2D4F3C]/30 focus:border-[#2D4F3C] resize-none"
                  />
                  {gpsError && <p className="mt-1.5 text-xs text-[#9E2A2B]">{gpsError}</p>}
                </div>
              ) : (
                <div className="pt-4 border-t border-[#E5E1D8]">
                  <h3 className="text-sm font-semibold text-[#171614]">Pickup location</h3>
                  <p className="mt-1 text-sm text-[#5C5852]">
                    {activeHotel ? `${activeHotel.name} · ${activeHotel.address}` : 'Cravio Kitchen · Kimathi Way, Nyeri Town'}
                  </p>
                  <p className="mt-0.5 text-xs text-[#807A71]">
                    Ready in about {activeHotel?.pickupMinutes ?? 20} minutes at the pickup counter.
                  </p>
                </div>
              )}

              <div className="pt-4 border-t border-[#E5E1D8]">
                <label htmlFor="checkout-notes" className="block text-sm font-semibold text-[#171614] mb-2">
                  {fulfillment === 'delivery' ? 'Drop-off instructions' : 'Pickup note'}
                </label>
                <input
                  id="checkout-notes"
                  type="text"
                  maxLength={LIMITS.notesMax}
                  value={deliveryNotes}
                  onChange={(e) => setDeliveryNotes(e.target.value)}
                  placeholder={
                    fulfillment === 'delivery'
                      ? 'Call on arrival, leave at gate or with security'
                      : 'Extra serviettes or pili pili on the side'
                  }
                  className="w-full min-h-[44px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3.5 text-sm text-[#171614] focus:outline-none focus:ring-2 focus:ring-[#2D4F3C]/30 focus:border-[#2D4F3C]"
                />
              </div>

              <div className="pt-4 border-t border-[#E5E1D8] space-y-2.5">
                <div className="flex items-baseline justify-between">
                  <h3 className="text-sm font-semibold text-[#171614] inline-flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-[#2D4F3C]" aria-hidden="true" />
                    <span>Promo code</span>
                  </h3>
                  {appliedPromoValid && matchedAppliedPromo && (
                    <span className="text-xs font-medium text-[#2D4F3C] tabular-nums">
                      −{formatMoney(discountCents)}
                    </span>
                  )}
                </div>

                {appliedPromoValid && matchedAppliedPromo ? (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-[#2D4F3C]/30 bg-[#EAF0EC] px-3 py-2 text-xs">
                    <div className="min-w-0">
                      <span className="font-mono font-semibold text-[#171614]">
                        {matchedAppliedPromo.code}
                      </span>
                      <span className="text-[#5C5852]"> · {matchedAppliedPromo.title}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedPromoCode('');
                        setPromoInput('');
                        setPromoError('');
                      }}
                      className="text-xs font-medium text-[#9E2A2B] hover:underline shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={24}
                      value={promoInput}
                      onChange={(e) => {
                        setPromoInput(e.target.value.toUpperCase());
                        if (promoError) setPromoError('');
                      }}
                      placeholder="Enter promo code"
                      aria-label="Promo code"
                      className="flex-1 min-h-[40px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 text-xs font-mono uppercase text-[#171614] focus:outline-none focus:ring-2 focus:ring-[#2D4F3C]/30 focus:border-[#2D4F3C]"
                    />
                    <button
                      type="button"
                      onClick={() => applyPromoCode(promoInput)}
                      className="min-h-[40px] px-4 rounded-lg border border-[#2D4F3C]/30 bg-white text-xs font-medium text-[#2D4F3C] hover:bg-[#EAF0EC] transition-colors whitespace-nowrap"
                    >
                      Apply
                    </button>
                  </div>
                )}

                {promoError && (
                  <p className="text-xs text-[#9E2A2B]" role="alert">
                    {promoError}
                  </p>
                )}

                {!appliedPromoValid && appliedPromoCode && matchedAppliedPromo && (
                  <p className="text-xs text-[#8B6215]">
                    {matchedAppliedPromo.code} requires at least {formatMoney(matchedAppliedPromo.minOrderCents)} subtotal.
                  </p>
                )}

                {!appliedPromoValid && eligiblePromotions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {eligiblePromotions.slice(0, 4).map((promo) => (
                      <button
                        key={promo.id}
                        type="button"
                        onClick={() => applyPromoCode(promo.code)}
                        className="inline-flex items-center gap-1 min-h-[28px] px-2.5 rounded-md border border-[#E5E1D8] bg-[#FAF9F7] hover:border-[#2D4F3C]/40 hover:bg-[#EAF0EC]/60 text-[11px] text-[#5C5852] transition-colors"
                      >
                        <span className="font-mono font-semibold text-[#171614]">{promo.code}</span>
                        <span>
                          ·{' '}
                          {promo.discountType === 'percent'
                            ? `${promo.discountValue}% off`
                            : `${formatMoney(promo.discountValue)} off`}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-[#E5E1D8] space-y-2">
                <div className="flex items-baseline justify-between">
                  <h3 className="text-sm font-semibold text-[#171614]">Rider tip</h3>
                  <span className="text-xs font-medium text-[#5C5852] tabular-nums">{formatMoney(tipCents)}</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Quick rider tip presets">
                  {TIP_OPTIONS.map((opt) => {
                    const isSelected = customTip === '' && tipCents === opt.cents;
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => {
                          setCustomTip('');
                          setTipCents(opt.cents);
                        }}
                        className={`min-h-[40px] rounded-lg border text-xs font-medium transition-colors whitespace-nowrap tabular-nums ${
                          isSelected
                            ? 'border-[#2D4F3C] bg-[#EAF0EC] text-[#171614]'
                            : 'border-[#E5E1D8] bg-white text-[#5C5852] hover:text-[#171614] hover:border-[#2D4F3C]/40'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-2 pt-0.5">
                  <label htmlFor="checkout-custom-tip" className="text-xs text-[#5C5852] whitespace-nowrap">
                    Custom (KSh)
                  </label>
                  <input
                    id="checkout-custom-tip"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={MAX_CUSTOM_TIP_KES}
                    step={10}
                    value={customTip}
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (raw === '') {
                        setCustomTip('');
                        setTipCents(0);
                        return;
                      }
                      const parsed = Number(raw);
                      if (!Number.isFinite(parsed) || parsed < 0) return;
                      const clamped = Math.min(MAX_CUSTOM_TIP_KES, Math.round(parsed));
                      setCustomTip(String(clamped));
                      setTipCents(clamped * 100);
                    }}
                    placeholder="Other amount"
                    className={`flex-1 min-h-[38px] rounded-lg border bg-[#FAF9F7] px-3 text-xs text-[#171614] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#2D4F3C]/30 focus:border-[#2D4F3C] ${
                      customTip !== '' ? 'border-[#2D4F3C] bg-[#EAF0EC]/40' : 'border-[#E5E1D8]'
                    }`}
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-[#E5E1D8] space-y-2.5">
                <h3 className="text-sm font-semibold text-[#171614]">Payment method</h3>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentChoice('mpesa')}
                    className={`min-h-[44px] px-3 rounded-lg border text-xs font-medium transition-colors ${
                      paymentChoice === 'mpesa'
                        ? 'border-[#2D4F3C] bg-[#EAF0EC] text-[#171614]'
                        : 'border-[#E5E1D8] bg-white text-[#5C5852]'
                    }`}
                  >
                    M-Pesa on arrival
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentChoice('cash')}
                    className={`min-h-[44px] px-3 rounded-lg border text-xs font-medium transition-colors ${
                      paymentChoice === 'cash'
                        ? 'border-[#2D4F3C] bg-[#EAF0EC] text-[#171614]'
                        : 'border-[#E5E1D8] bg-white text-[#5C5852]'
                    }`}
                  >
                    {fulfillment === 'pickup' ? 'Card / Cash at counter' : 'Cash on delivery'}
                  </button>
                </div>
                {paymentChoice === 'mpesa' && activeHotel?.mpesaType && activeHotel?.mpesaNumber ? (
                  <div className="rounded-xl border border-[#2D4F3C]/25 bg-[#F4F7F5] p-3.5 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-medium text-[#5C5852]">
                          {activeHotel.mpesaType === 'paybill'
                            ? `${activeHotel.name} · M-Pesa Paybill`
                            : `${activeHotel.name} · M-Pesa Buy Goods Till`}
                        </p>
                        <p className="font-mono text-lg font-semibold text-[#171614] tracking-wide tabular-nums">
                          {activeHotel.mpesaNumber}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyMpesa(activeHotel.mpesaNumber!)}
                        className="inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-lg border border-[#2D4F3C]/25 bg-white text-xs font-medium text-[#2D4F3C] hover:bg-[#EAF0EC] transition-colors shrink-0"
                      >
                        {copiedMpesa ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                    {activeHotel.mpesaType === 'paybill' && (
                      <p className="text-xs text-[#5C5852]">
                        Account No:{' '}
                        <span className="font-mono font-semibold text-[#171614]">
                          {activeHotel.mpesaAccount?.trim() || 'Your order code (shown after ordering)'}
                        </span>
                      </p>
                    )}
                    {activeHotel.mpesaName?.trim() && (
                      <p className="text-xs text-[#5C5852]">
                        Name:{' '}
                        <span className="font-semibold text-[#171614]">
                          {activeHotel.mpesaName.trim()}
                        </span>
                      </p>
                    )}
                    <p className="text-[11px] text-[#807A71] pt-1 border-t border-[#2D4F3C]/10">
                      Orders are confirmed on payment verification by the restaurant.
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-[#807A71]">
                    {paymentChoice === 'mpesa'
                      ? 'Pay cleanly via M-Pesa Till or Send Money when your order arrives.'
                      : 'No upfront online charge — pay directly on delivery or pickup.'}
                  </p>
                )}
              </div>

              {hasAlcoholItems && (
                <div className="pt-4 border-t border-[#E5E1D8]">
                  <label className="flex items-start gap-2.5 p-3 rounded-lg bg-[#EFE7E8]/60 border border-[#6B2F37]/20 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ageConfirmed}
                      onChange={(e) => setAgeConfirmed(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-[#2D4F3C] rounded"
                    />
                    <span className="text-xs text-[#171614] leading-relaxed">
                      I confirm I am <strong>18 years or older</strong>. I understand valid ID may be verified upon delivery or pickup of Wines &amp; Spirits.
                    </span>
                  </label>
                </div>
              )}

              {formError && (
                <p className="text-xs text-[#9E2A2B] font-medium" role="alert">
                  {formError}
                </p>
              )}
            </div>

            <div className="p-5 border-t border-[#E5E1D8] bg-[#FAF9F7] pb-safe space-y-3 shrink-0">
              <div className="space-y-1 text-xs text-[#5C5852]">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{formatMoney(subtotalCents)}</span>
                </div>
                {discountCents > 0 && (
                  <div className="flex justify-between text-[#2D4F3C] font-medium">
                    <span>Promo ({matchedAppliedPromo?.code})</span>
                    <span className="tabular-nums">−{formatMoney(discountCents)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>{fulfillment === 'delivery' ? 'Delivery fee' : 'Pickup'}</span>
                  <span className="tabular-nums">
                    {deliveryFeeCents === 0 ? 'Free' : formatMoney(deliveryFeeCents)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>VAT (16%)</span>
                  <span className="tabular-nums">{formatMoney(taxCents)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Tip</span>
                  <span className="tabular-nums">{formatMoney(tipCents)}</span>
                </div>
                <div className="flex justify-between text-sm font-semibold text-[#171614] pt-2 border-t border-[#E5E1D8]">
                  <span>Total</span>
                  <span className="tabular-nums">{formatMoney(totalCents)}</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[48px] px-5 rounded-lg bg-[#2D4F3C] text-white text-sm font-medium hover:bg-[#233E2F] disabled:opacity-60 transition-colors"
              >
                {submitting
                  ? 'Sending order to kitchen...'
                  : user
                    ? `Place order · ${formatMoney(totalCents)}`
                    : 'Sign in with Google to order'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
