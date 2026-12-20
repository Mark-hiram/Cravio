import { useEffect, useRef, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { MessageCircle, Phone, Send, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { sanitizeId, truncate } from '../lib/validation';
import type { AccountRole, OrderMessage, OrderRecord } from '../types';

interface OrderChatDrawerProps {
  order: OrderRecord | null;
  onClose: () => void;
  currentUserId: string;
  senderRole: AccountRole;
  senderName: string;
}

const CUSTOMER_QUICK_REPLIES = [
  'How long until my order is ready?',
  "I've sent the M-Pesa payment.",
  "I'm at the gate / reception.",
  'Please include extra pili pili.',
];

const HOTEL_QUICK_REPLIES = [
  'Your order is on the grill now!',
  'Packing your order for pickup/delivery.',
  'Rider is on the way to you.',
  'Payment received, thank you!',
];

const STATUS_DISPLAY: Record<OrderRecord['status'], string> = {
  received: 'Order received',
  preparing: 'Preparing',
  ready: 'Ready',
  out_for_delivery: 'On the way',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

function formatMessageTime(msg: OrderMessage): string {
  if (!msg.createdAt) return 'Sending...';
  try {
    return msg.createdAt.toDate().toLocaleTimeString(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return 'Just now';
  }
}

export function OrderChatDrawer({
  order,
  onClose,
  currentUserId,
  senderRole,
  senderName,
}: OrderChatDrawerProps) {
  const [messages, setMessages] = useState<OrderMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const inFlightRef = useRef(false);

  const orderId = order?.id ?? '';

  useEffect(() => {
    if (!orderId) return;
    setLoading(true);
    setError('');
    setDraft('');

    const messagesPath = `orders/${orderId}/messages`;
    const q = query(
      collection(db, 'orders', orderId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(100),
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: OrderMessage[] = snapshot.docs.map((snap) => {
          const data = snap.data();
          return {
            id: snap.id,
            orderId: String(data.orderId ?? orderId),
            senderId: String(data.senderId ?? ''),
            senderRole: (data.senderRole as AccountRole) ?? 'customer',
            senderName: String(data.senderName ?? ''),
            text: String(data.text ?? ''),
            createdAt: data.createdAt ?? null,
          };
        });
        setMessages(list);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        setError('Could not load chat messages right now.');
        try {
          handleFirestoreError(err, OperationType.LIST, messagesPath);
        } catch {
          // Keep drawer responsive and show inline error above
        }
      },
    );

    return () => unsubscribe();
  }, [orderId]);

  useEffect(() => {
    if (!order) return;
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, order]);

  useEffect(() => {
    if (!order) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [order, onClose]);

  if (!order) return null;

  const isHotelSide = senderRole === 'hotel' || senderRole === 'admin';
  const counterpartyName = isHotelSide
    ? order.customerName || 'Customer'
    : order.hotelName || 'Restaurant';
  const quickReplies = isHotelSide ? HOTEL_QUICK_REPLIES : CUSTOMER_QUICK_REPLIES;

  const sendMessage = async (rawText: string) => {
    const cleanText = truncate(rawText, 500);
    if (!cleanText || inFlightRef.current) return;
    if (!navigator.onLine) {
      setError('You appear to be offline. Reconnect to send your message.');
      return;
    }

    inFlightRef.current = true;
    setSending(true);
    setError('');

    const messageId = sanitizeId(
      `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    );
    const messagePath = `orders/${order.id}/messages/${messageId}`;
    const safeSenderName = truncate(
      senderName || (isHotelSide ? order.hotelName || 'Restaurant' : order.customerName || 'Customer'),
      80,
    );

    try {
      await setDoc(doc(db, 'orders', order.id, 'messages', messageId), {
        orderId: order.id,
        senderId: currentUserId,
        senderRole,
        senderName: safeSenderName,
        text: cleanText,
        createdAt: serverTimestamp(),
      });
      setDraft('');
      inputRef.current?.focus();
    } catch (err) {
      setError('Message could not be sent. Make sure you are signed in with a verified email and try again.');
      try {
        handleFirestoreError(err, OperationType.CREATE, messagePath);
      } catch {
        // Error surfaced inline inside drawer
      }
    } finally {
      inFlightRef.current = false;
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(draft);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label={`Order chat for ${order.orderCode}`}
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md h-full bg-white shadow-2xl flex flex-col animate-drawer-left"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E5E1D8] flex items-start justify-between gap-3 shrink-0 bg-white">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-[#5C5852]">
              <MessageCircle className="w-3.5 h-3.5 text-[#2D4F3C] shrink-0" aria-hidden="true" />
              <span className="font-mono font-semibold text-[#171614]">{order.orderCode}</span>
              <span aria-hidden="true">·</span>
              <span>{STATUS_DISPLAY[order.status]}</span>
            </div>
            <h2 className="mt-1 font-display text-xl font-semibold text-[#171614] truncate">
              {counterpartyName}
            </h2>
            {isHotelSide && order.customerPhone && (
              <a
                href={`tel:${order.customerPhone}`}
                className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-[#2D4F3C] hover:underline tabular-nums"
              >
                <Phone className="w-3 h-3" aria-hidden="true" />
                <span>{order.customerPhone}</span>
              </a>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] -mr-2 -mt-1 flex items-center justify-center rounded-lg text-[#5C5852] hover:bg-[#F2EFEA] transition-colors shrink-0"
            aria-label="Close chat"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Message thread */}
        <div className="flex-1 overflow-y-auto px-5 py-4 bg-[#FAF9F7] space-y-3">
          {loading ? (
            <div className="py-12 text-center text-xs text-[#5C5852]">
              Loading messages...
            </div>
          ) : messages.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <MessageCircle
                className="w-8 h-8 mx-auto text-[#807A71]"
                strokeWidth={1.4}
                aria-hidden="true"
              />
              <p className="text-sm font-medium text-[#171614]">
                No messages yet
              </p>
              <p className="text-xs text-[#5C5852] max-w-xs mx-auto leading-relaxed">
                {isHotelSide
                  ? `Send a quick update to ${order.customerName} about prep time, packaging, or delivery.`
                  : `Message ${order.hotelName || 'the restaurant'} directly about your order, payment confirmation, or drop-off details.`}
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isOwn = msg.senderId === currentUserId;
              const roleLabel =
                msg.senderRole === 'hotel'
                  ? order.hotelName || 'Hotel'
                  : msg.senderRole === 'admin'
                    ? 'Cravio Support'
                    : msg.senderName || 'Customer';

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}
                >
                  {!isOwn && (
                    <span className="text-[11px] font-medium text-[#5C5852] mb-1 px-1">
                      {roleLabel}
                    </span>
                  )}
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words ${
                      isOwn
                        ? 'bg-[#2D4F3C] text-white rounded-br-sm'
                        : 'bg-white text-[#171614] border border-[#E5E1D8] rounded-bl-sm'
                    }`}
                  >
                    {msg.text}
                  </div>
                  <span className="mt-1 px-1 text-[10px] text-[#807A71] tabular-nums">
                    {formatMessageTime(msg)}
                  </span>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {/* Quick replies */}
        <div className="px-4 pt-3 pb-2 border-t border-[#E5E1D8] bg-white shrink-0">
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {quickReplies.map((reply) => (
              <button
                key={reply}
                type="button"
                disabled={sending}
                onClick={() => void sendMessage(reply)}
                className="shrink-0 min-h-[32px] px-3 rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] text-[11px] font-medium text-[#5C5852] hover:text-[#171614] hover:border-[#2D4F3C]/40 hover:bg-[#EAF0EC]/60 disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                {reply}
              </button>
            ))}
          </div>
        </div>

        {/* Composer */}
        <form
          onSubmit={handleSubmit}
          className="px-4 pt-1 pb-4 pb-safe bg-white shrink-0 space-y-2"
        >
          {error && (
            <p className="text-xs text-[#9E2A2B] font-medium" role="alert">
              {error}
            </p>
          )}
          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              value={draft}
              maxLength={500}
              onChange={(e) => {
                setDraft(e.target.value);
                if (error) setError('');
              }}
              placeholder={
                isHotelSide
                  ? `Message ${order.customerName}...`
                  : `Message ${order.hotelName || 'the restaurant'}...`
              }
              aria-label="Chat message"
              className="flex-1 min-h-[44px] rounded-xl border border-[#E5E1D8] bg-[#FAF9F7] px-3.5 text-sm text-[#171614] placeholder:text-[#807A71] focus:outline-none focus:ring-2 focus:ring-[#2D4F3C]/25 focus:border-[#2D4F3C]"
            />
            <button
              type="submit"
              disabled={sending || !draft.trim()}
              aria-label="Send message"
              className="min-h-[44px] min-w-[44px] px-3 rounded-xl bg-[#2D4F3C] text-white hover:bg-[#233E2F] disabled:opacity-45 transition-colors flex items-center justify-center shrink-0"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
          {draft.length > 420 && (
            <p className="text-right text-[11px] text-[#807A71] tabular-nums">
              {draft.length}/500
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
