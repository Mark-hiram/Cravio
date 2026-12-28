import { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ChevronDown,
  Clock,
  HelpCircle,
  LifeBuoy,
  MapPin,
  MessageCircle,
  Search,
  Send,
  UtensilsCrossed,
} from 'lucide-react';
import { toJsDate, truncate } from '../lib/validation';
import type {
  AppView,
  OrderRecord,
  SupportTicketCategory,
  SupportTicketRecord,
  SupportTicketStatus,
} from '../types';

interface HelpCenterViewProps {
  user: User | null;
  emailVerified: boolean;
  orders: OrderRecord[];
  tickets: SupportTicketRecord[];
  loadingTickets: boolean;
  onSignIn: () => void;
  onNavigate: (view: AppView) => void;
  onSubmitTicket: (payload: {
    category: SupportTicketCategory;
    subject: string;
    message: string;
    orderCode?: string;
    hotelName?: string;
  }) => Promise<void>;
}

interface FaqItem {
  id: string;
  topic: 'ordering' | 'payments' | 'delivery' | 'account';
  question: string;
  answer: string;
}

const FAQ_TOPICS: { key: 'all' | FaqItem['topic']; label: string }[] = [
  { key: 'all', label: 'All topics' },
  { key: 'ordering', label: 'Ordering & Chat' },
  { key: 'payments', label: 'M-Pesa & Payments' },
  { key: 'delivery', label: 'Delivery & Pickup' },
  { key: 'account', label: 'Account & Safety' },
];

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'faq-how-to-order',
    topic: 'ordering',
    question: 'How do I place an order on Cravio?',
    answer:
      'Choose a restaurant in Nyeri, tap any dish to customize options or add kitchen instructions, and add it to your bag. Open your bag, select Delivery or Pickup, enter your Kenyan phone number (required so the hotel or rider can reach you), pick a payment option, and confirm your order.',
  },
  {
    id: 'faq-chat-hotel',
    topic: 'ordering',
    question: 'Can I chat with the hotel after placing an order?',
    answer:
      'Yes. Open Your Orders and tap "Chat with [hotel]" on any order card to message the kitchen directly in real time about preparation time, M-Pesa confirmation, extra condiments, or gate directions.',
  },
  {
    id: 'faq-cancel-order',
    topic: 'ordering',
    question: 'How can I cancel my order?',
    answer:
      'You can cancel directly from Your Orders while the order status is still "Received". Once the kitchen begins preparing your food, tap "Chat with [hotel]" right away to check if changes are still possible.',
  },
  {
    id: 'faq-phone-required',
    topic: 'ordering',
    question: 'Why is a phone number required when ordering?',
    answer:
      'Every order requires a valid Kenyan mobile number (such as 0712 345 678 or +254 712 345 678) so the restaurant or delivery rider can contact you quickly about arrival, directions, or any stock update.',
  },
  {
    id: 'faq-mpesa',
    topic: 'payments',
    question: 'How do M-Pesa Paybill and Buy Goods Till payments work?',
    answer:
      'When a hotel has configured its M-Pesa Paybill or Buy Goods Till number, Cravio displays it with a one-tap Copy button during checkout and on your active order card. For Paybill numbers, use the account shown (or your TV order code) and confirm with the hotel.',
  },
  {
    id: 'faq-cash-card',
    topic: 'payments',
    question: 'Can I pay cash on delivery or at pickup?',
    answer:
      'Yes. You can choose "Cash on delivery" for delivery orders or "Card / Cash at counter" for pickup orders if you prefer paying when you receive your food.',
  },
  {
    id: 'faq-vat-fees',
    topic: 'payments',
    question: 'How are delivery fees and VAT calculated?',
    answer:
      'Each restaurant sets its own Nyeri delivery fee and free-delivery threshold, shown clearly in your bag before checkout. Pickup orders have zero delivery fee, and Kenya VAT (16%) is displayed as a separate line item.',
  },
  {
    id: 'faq-delivery-areas',
    topic: 'delivery',
    question: 'Which areas around Nyeri do Cravio hotels serve?',
    answer:
      'Partner hotels deliver across Nyeri Town, Ruring\'u, Kamakwa, Gakere Road, and nearby estates. Delivery estimates and fees are shown on each restaurant card and inside your bag.',
  },
  {
    id: 'faq-saved-addresses',
    topic: 'delivery',
    question: 'How do saved addresses and quick drop-off notes work?',
    answer:
      'Go to Accounts → Saved Addresses to save frequent locations (or fill automatically with GPS) and tap quick presets like "Call upon arrival", "Leave at front desk", or "Leave with security". Selecting a saved address at checkout fills your notes automatically.',
  },
  {
    id: 'faq-pickup',
    topic: 'delivery',
    question: 'How does pickup work?',
    answer:
      'Switch your bag to Pickup to skip the delivery fee. Your order card shows the hotel address, pickup counter estimate, and live status update when your meal is ready.',
  },
  {
    id: 'faq-verification',
    topic: 'account',
    question: 'Why do I need to verify my email address?',
    answer:
      'Email verification protects your account, saved addresses, order history, reviews, and support requests from unauthorized access. Google sign-in accounts are verified automatically.',
  },
  {
    id: 'faq-reviews-privacy',
    topic: 'account',
    question: 'Who can see my reviews, orders, and chat messages?',
    answer:
      'Your orders, phone number, delivery address, and chat messages are private and visible only to you, the specific hotel fulfilling your order, and the Cravio System Admin. Published dining reviews appear publicly for customers, while hotels can only view reviews for their own restaurant.',
  },
  {
    id: 'faq-alcohol',
    topic: 'account',
    question: 'What are the rules for ordering Wines & Spirits?',
    answer:
      'You must confirm you are 18 years or older during checkout when ordering Wines & Spirits. A valid national ID may be requested upon delivery or pickup.',
  },
];

const CATEGORY_OPTIONS: { value: SupportTicketCategory; label: string }[] = [
  { value: 'order_issue', label: 'Order issue' },
  { value: 'payment', label: 'M-Pesa / Payment' },
  { value: 'delivery', label: 'Delivery / Pickup' },
  { value: 'account', label: 'Account & privacy' },
  { value: 'feedback', label: 'Feedback & suggestions' },
];

const CATEGORY_LABELS: Record<SupportTicketCategory, string> = {
  order_issue: 'Order issue',
  payment: 'M-Pesa / Payment',
  delivery: 'Delivery / Pickup',
  account: 'Account & privacy',
  feedback: 'Feedback',
};

const STATUS_STYLES: Record<SupportTicketStatus, { label: string; className: string }> = {
  open: {
    label: 'Open',
    className: 'bg-[#FAF3E0] text-[#8B6215] border-[#8B6215]/20',
  },
  in_progress: {
    label: 'In progress',
    className: 'bg-[#EAF0EC] text-[#2D4F3C] border-[#2D4F3C]/20',
  },
  resolved: {
    label: 'Resolved',
    className: 'bg-[#F2EFEA] text-[#5C5852] border-[#E5E1D8]',
  },
};

function formatTicketTime(ticket: SupportTicketRecord): string {
  const dt = toJsDate(ticket.createdAt);
  if (!dt) return 'Just now';
  return dt.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function HelpCenterView({
  user,
  emailVerified,
  orders,
  tickets,
  loadingTickets,
  onSignIn,
  onNavigate,
  onSubmitTicket,
}: HelpCenterViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTopic, setActiveTopic] = useState<'all' | FaqItem['topic']>('all');
  const [openFaqId, setOpenFaqId] = useState<string | null>(FAQ_ITEMS[0].id);

  const [category, setCategory] = useState<SupportTicketCategory>('order_issue');
  const [selectedOrderCode, setSelectedOrderCode] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [submittedNotice, setSubmittedNotice] = useState('');

  const filteredFaqs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return FAQ_ITEMS.filter((item) => {
      if (activeTopic !== 'all' && item.topic !== activeTopic) return false;
      if (!q) return true;
      return (
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q)
      );
    });
  }, [activeTopic, searchQuery]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSubmittedNotice('');

    if (!user) {
      onSignIn();
      return;
    }
    if (!emailVerified) {
      setFormError('Please verify your email address in Accounts before sending a support request.');
      return;
    }
    if (!navigator.onLine) {
      setFormError('You appear to be offline. Reconnect to send your request.');
      return;
    }

    const cleanSubject = truncate(subject, 100);
    const cleanMessage = truncate(message, 1000);
    if (cleanSubject.length < 3) {
      setFormError('Please enter a short subject (at least 3 characters).');
      return;
    }
    if (cleanMessage.length < 10) {
      setFormError('Please describe your issue in at least 10 characters.');
      return;
    }

    const matchedOrder = orders.find((o) => o.orderCode === selectedOrderCode);
    setSubmitting(true);
    try {
      await onSubmitTicket({
        category,
        subject: cleanSubject,
        message: cleanMessage,
        orderCode: matchedOrder?.orderCode,
        hotelName: matchedOrder?.hotelName,
      });
      setSubject('');
      setMessage('');
      setSelectedOrderCode('');
      setSubmittedNotice('Your support request has been sent to the Cravio Admin team. Updates will appear below.');
    } catch {
      setFormError('Could not send your request right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      {/* Header & Search */}
      <div className="bg-white border border-[#E5E1D8] rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2D4F3C]">
              <LifeBuoy className="w-4 h-4" aria-hidden="true" />
              <span>Cravio Help Center · Nyeri County</span>
            </div>
            <h1 className="mt-2 font-display text-3xl sm:text-4xl font-semibold text-[#171614]">
              How can we help you today?
            </h1>
            <p className="mt-2 text-sm text-[#5C5852] leading-relaxed">
              Find quick answers on ordering, M-Pesa Paybill &amp; Till payments, Nyeri deliveries, or send a direct support request to Cravio.
            </p>
          </div>
        </div>

        <div className="relative max-w-xl">
          <Search
            className="w-4 h-4 text-[#807A71] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search help articles (e.g. M-Pesa, cancel, chat, pickup)..."
            aria-label="Search help center"
            className="w-full min-h-[46px] pl-10 pr-4 rounded-xl border border-[#E5E1D8] bg-[#FAF9F7] text-sm text-[#171614] placeholder:text-[#807A71] focus:outline-none focus:ring-2 focus:ring-[#2D4F3C]/25 focus:border-[#2D4F3C]"
          />
        </div>
      </div>

      {/* Quick Action Shortcuts */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => onNavigate('orders')}
          className="text-left p-4 rounded-2xl border border-[#E5E1D8] bg-white hover:border-[#2D4F3C]/40 hover:bg-[#F4F7F5]/60 transition-colors flex items-start gap-3"
        >
          <Clock className="w-5 h-5 text-[#2D4F3C] mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold text-[#171614]">Track &amp; chat on orders</p>
            <p className="mt-0.5 text-xs text-[#5C5852]">
              Check live kitchen updates or message your hotel directly.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('account')}
          className="text-left p-4 rounded-2xl border border-[#E5E1D8] bg-white hover:border-[#2D4F3C]/40 hover:bg-[#F4F7F5]/60 transition-colors flex items-start gap-3"
        >
          <MapPin className="w-5 h-5 text-[#2D4F3C] mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold text-[#171614]">Addresses &amp; phone</p>
            <p className="mt-0.5 text-xs text-[#5C5852]">
              Save Nyeri estates, GPS pins, and quick drop-off notes.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('menu')}
          className="text-left p-4 rounded-2xl border border-[#E5E1D8] bg-white hover:border-[#2D4F3C]/40 hover:bg-[#F4F7F5]/60 transition-colors flex items-start gap-3"
        >
          <UtensilsCrossed className="w-5 h-5 text-[#2D4F3C] mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold text-[#171614]">Browse hotels</p>
            <p className="mt-0.5 text-xs text-[#5C5852]">
              Explore menus, delivery fees, and open hours across Nyeri.
            </p>
          </div>
        </button>
      </div>

      {/* Frequently Asked Questions */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-[#2D4F3C]" aria-hidden="true" />
            <h2 className="font-display text-2xl font-semibold text-[#171614]">
              Frequently asked questions
            </h2>
          </div>

          <div className="inline-flex flex-wrap gap-1 p-1 rounded-lg bg-[#F2EFEA]">
            {FAQ_TOPICS.map((topic) => (
              <button
                key={topic.key}
                type="button"
                onClick={() => setActiveTopic(topic.key)}
                className={`min-h-[34px] px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  activeTopic === topic.key
                    ? 'bg-white text-[#171614] shadow-xs'
                    : 'text-[#5C5852] hover:text-[#171614]'
                }`}
              >
                {topic.label}
              </button>
            ))}
          </div>
        </div>

        {filteredFaqs.length === 0 ? (
          <div className="bg-white border border-[#E5E1D8] rounded-2xl p-8 text-center">
            <p className="text-sm font-medium text-[#171614]">No matching answers found</p>
            <p className="mt-1 text-xs text-[#5C5852]">
              Try a different keyword or send a support request below and we&apos;ll help directly.
            </p>
          </div>
        ) : (
          <div className="bg-white border border-[#E5E1D8] rounded-2xl divide-y divide-[#E5E1D8] overflow-hidden">
            {filteredFaqs.map((item) => {
              const isOpen = openFaqId === item.id;
              return (
                <div key={item.id}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-[#FAF9F7]/70 transition-colors"
                  >
                    <span className="text-sm font-semibold text-[#171614]">
                      {item.question}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#5C5852] shrink-0 transition-transform ${
                        isOpen ? 'rotate-180 text-[#2D4F3C]' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm text-[#5C5852] leading-relaxed">
                      {item.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Contact Support & Ticket Tracker */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
        <div className="lg:col-span-6 bg-white border border-[#E5E1D8] rounded-2xl p-5 sm:p-6 space-y-4 self-start">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#171614]">
              Contact Cravio Support
            </h2>
            <p className="mt-1 text-xs text-[#5C5852] leading-relaxed">
              For urgent order questions, message the restaurant directly using{' '}
              <button
                type="button"
                onClick={() => onNavigate('orders')}
                className="font-medium text-[#2D4F3C] hover:underline"
              >
                Order Chat
              </button>
              . For account, payment, or unresolved issues, send a request here.
            </p>
          </div>

          {!user ? (
            <div className="p-4 rounded-xl bg-[#EAF0EC] border border-[#2D4F3C]/15 space-y-3">
              <p className="text-sm font-medium text-[#171614]">
                Sign in to submit or track a support request
              </p>
              <p className="text-xs text-[#5C5852]">
                Your requests and replies stay private to your account.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="min-h-[42px] px-5 rounded-lg bg-[#2D4F3C] text-white text-xs font-medium hover:bg-[#233E2F] transition-colors"
              >
                Sign in / Create account
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="help-category"
                    className="block text-xs font-medium text-[#5C5852] mb-1"
                  >
                    Topic
                  </label>
                  <select
                    id="help-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as SupportTicketCategory)}
                    className="w-full min-h-[42px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 text-sm text-[#171614]"
                  >
                    {CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="help-order"
                    className="block text-xs font-medium text-[#5C5852] mb-1"
                  >
                    Related order (optional)
                  </label>
                  <select
                    id="help-order"
                    value={selectedOrderCode}
                    onChange={(e) => setSelectedOrderCode(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 text-sm text-[#171614]"
                  >
                    <option value="">No specific order</option>
                    {orders.slice(0, 20).map((order) => (
                      <option key={order.id} value={order.orderCode}>
                        {order.orderCode} · {order.hotelName || 'Restaurant'}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="help-subject"
                  className="block text-xs font-medium text-[#5C5852] mb-1"
                >
                  Subject
                </label>
                <input
                  id="help-subject"
                  type="text"
                  required
                  maxLength={100}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Short summary of how we can help"
                  className="w-full min-h-[42px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3.5 text-sm text-[#171614] focus:outline-none focus:ring-2 focus:ring-[#2D4F3C]/25 focus:border-[#2D4F3C]"
                />
              </div>

              <div>
                <div className="flex items-baseline justify-between mb-1">
                  <label
                    htmlFor="help-message"
                    className="block text-xs font-medium text-[#5C5852]"
                  >
                    Message
                  </label>
                  {message.length > 800 && (
                    <span className="text-[11px] text-[#807A71] tabular-nums">
                      {message.length}/1000
                    </span>
                  )}
                </div>
                <textarea
                  id="help-message"
                  rows={4}
                  required
                  maxLength={1000}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share any helpful details (items, payment reference, or what happened)..."
                  className="w-full rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3.5 py-2.5 text-sm text-[#171614] focus:outline-none focus:ring-2 focus:ring-[#2D4F3C]/25 focus:border-[#2D4F3C] resize-none"
                />
              </div>

              {formError && (
                <p className="text-xs text-[#9E2A2B] font-medium" role="alert">
                  {formError}
                </p>
              )}
              {submittedNotice && (
                <p className="text-xs text-[#2D4F3C] bg-[#EAF0EC] border border-[#2D4F3C]/20 rounded-lg px-3 py-2">
                  {submittedNotice}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-lg bg-[#2D4F3C] text-white text-sm font-medium hover:bg-[#233E2F] disabled:opacity-60 transition-colors"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>{submitting ? 'Sending request...' : 'Send support request'}</span>
              </button>
            </form>
          )}
        </div>

        <div className="lg:col-span-6 bg-white border border-[#E5E1D8] rounded-2xl p-5 sm:p-6 space-y-4 self-start">
          <div className="flex items-center gap-2">
            <MessageCircle className="w-5 h-5 text-[#2D4F3C]" aria-hidden="true" />
            <h2 className="font-display text-2xl font-semibold text-[#171614]">
              My support requests
            </h2>
          </div>

          {!user ? (
            <p className="text-sm text-[#5C5852]">
              Sign in to view past requests and official replies from Cravio Support.
            </p>
          ) : loadingTickets ? (
            <p className="text-sm text-[#5C5852]">Loading your requests...</p>
          ) : tickets.length === 0 ? (
            <div className="py-8 text-center rounded-xl border border-dashed border-[#E5E1D8] bg-[#FAF9F7]">
              <p className="text-sm font-medium text-[#171614]">No support requests yet</p>
              <p className="mt-1 text-xs text-[#5C5852]">
                Requests you send on the left will appear here with live status updates.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {tickets.map((ticket) => {
                const badge = STATUS_STYLES[ticket.status];
                return (
                  <li
                    key={ticket.id}
                    className="rounded-xl border border-[#E5E1D8] bg-[#FAF9F7] p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#171614]">
                          {ticket.subject}
                        </p>
                        <p className="text-[11px] text-[#807A71]">
                          {CATEGORY_LABELS[ticket.category]}
                          {ticket.orderCode ? ` · Order ${ticket.orderCode}` : ''}
                          {' · '}
                          {formatTicketTime(ticket)}
                        </p>
                      </div>
                      <span
                        className={`text-[11px] font-medium px-2.5 py-0.5 rounded-md border shrink-0 ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    </div>

                    <p className="text-xs text-[#5C5852] leading-relaxed whitespace-pre-wrap">
                      {ticket.message}
                    </p>

                    {ticket.adminReply && (
                      <div className="mt-2 pt-2.5 border-t border-[#E5E1D8] bg-white rounded-lg p-3 space-y-1">
                        <p className="text-[11px] font-semibold text-[#2D4F3C]">
                          Cravio Support reply
                        </p>
                        <p className="text-xs text-[#171614] leading-relaxed whitespace-pre-wrap">
                          {ticket.adminReply}
                        </p>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
