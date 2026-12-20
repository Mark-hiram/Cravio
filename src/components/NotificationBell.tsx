import { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { formatMoney, toJsDate } from '../lib/validation';
import type { AccountRole, AppView, OrderRecord } from '../types';

interface NotificationBellProps {
  userId?: string | null;
  role: AccountRole;
  customerOrders: OrderRecord[];
  portalOrders: OrderRecord[];
  adminOrders: OrderRecord[];
  onNavigate: (view: AppView) => void;
}

interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  timeMs: number;
  targetView: AppView;
}

const SEEN_STORAGE_PREFIX = 'cravio_notif_seen_v1_';

function formatRelativeTime(ms: number): string {
  if (!ms) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

function customerStatusMessage(order: OrderRecord): { title: string; detail: string } {
  const hotel = order.hotelName || 'The kitchen';
  switch (order.status) {
    case 'received':
      return {
        title: `Order ${order.orderCode} received`,
        detail: `${hotel} has your ticket (${formatMoney(order.totalCents)}).`,
      };
    case 'preparing':
      return {
        title: `Preparing ${order.orderCode}`,
        detail: `${hotel} is cooking your order (~${order.estimatedMinutes} min).`,
      };
    case 'ready':
      return {
        title: `${order.orderCode} is ready`,
        detail:
          order.fulfillment === 'pickup'
            ? `Ready for pickup at ${hotel}.`
            : `Packed at ${hotel} and awaiting rider dispatch.`,
      };
    case 'out_for_delivery':
      return {
        title: `${order.orderCode} is on the way`,
        detail: `Rider dispatched from ${hotel} (~${order.estimatedMinutes} min).`,
      };
    case 'completed':
      return {
        title: `${order.orderCode} delivered`,
        detail: `Enjoy your meal! Leave a review for ${hotel}.`,
      };
    case 'cancelled':
      return {
        title: `${order.orderCode} cancelled`,
        detail: `This order from ${hotel} was cancelled.`,
      };
  }
}

export function NotificationBell({
  userId,
  role,
  customerOrders,
  portalOrders,
  adminOrders,
  onNavigate,
}: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const [seenAtMs, setSeenAtMs] = useState<number>(0);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!userId) {
      setSeenAtMs(0);
      return;
    }
    try {
      const saved = Number(localStorage.getItem(`${SEEN_STORAGE_PREFIX}${userId}`) || '0');
      setSeenAtMs(Number.isFinite(saved) ? saved : 0);
    } catch {
      setSeenAtMs(0);
    }
  }, [userId]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const items = useMemo<NotificationItem[]>(() => {
    if (!userId) return [];
    const list: NotificationItem[] = [];

    for (const order of customerOrders.slice(0, 12)) {
      const msg = customerStatusMessage(order);
      const dt = toJsDate(order.updatedAt) ?? toJsDate(order.createdAt);
      list.push({
        id: `cust-${order.id}-${order.status}`,
        title: msg.title,
        detail: msg.detail,
        timeMs: dt ? dt.getTime() : 0,
        targetView: 'orders',
      });
    }

    if (role === 'hotel') {
      for (const order of portalOrders.filter((o) => o.status === 'received').slice(0, 10)) {
        const dt = toJsDate(order.createdAt);
        list.push({
          id: `hotel-${order.id}-${order.status}`,
          title: `New ticket ${order.orderCode}`,
          detail: `${order.customerName} · ${order.itemCount} item${order.itemCount === 1 ? '' : 's'} · ${formatMoney(order.totalCents)}`,
          timeMs: dt ? dt.getTime() : 0,
          targetView: 'hotel',
        });
      }
    }

    if (role === 'admin') {
      for (const order of adminOrders.filter((o) => o.status === 'received').slice(0, 10)) {
        const dt = toJsDate(order.createdAt);
        list.push({
          id: `admin-${order.id}-${order.status}`,
          title: `Incoming ${order.orderCode} (${order.hotelName || 'Hotel'})`,
          detail: `${order.customerName} · ${formatMoney(order.totalCents)}`,
          timeMs: dt ? dt.getTime() : 0,
          targetView: 'admin',
        });
      }
    }

    return list.sort((a, b) => b.timeMs - a.timeMs).slice(0, 15);
  }, [userId, role, customerOrders, portalOrders, adminOrders]);

  const unreadCount = useMemo(
    () => items.filter((item) => item.timeMs > seenAtMs).length,
    [items, seenAtMs],
  );

  const markAllRead = () => {
    if (!userId) return;
    const now = Date.now();
    setSeenAtMs(now);
    try {
      localStorage.setItem(`${SEEN_STORAGE_PREFIX}${userId}`, String(now));
    } catch {
      // ignore storage errors
    }
  };

  if (!userId) return null;

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next && unreadCount > 0) {
            markAllRead();
          }
        }}
        aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
        className="relative min-h-[38px] min-w-[38px] md:min-h-[40px] md:min-w-[40px] flex items-center justify-center rounded-lg border border-[#E5E1D8] bg-white/90 text-[#171614] hover:bg-[#F2EFEA] transition-colors"
      >
        <Bell className="w-4 h-4" strokeWidth={1.85} aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#9E2A2B] text-white text-[10px] font-bold flex items-center justify-center leading-none tabular-nums">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="region"
          aria-label="Notifications"
          className="fixed sm:absolute left-4 right-4 sm:left-auto sm:right-0 top-[68px] sm:top-[calc(100%+8px)] sm:w-80 bg-white border border-[#E5E1D8] rounded-2xl shadow-xl z-50 overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-[#E5E1D8] flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold text-[#171614]">Notifications</h2>
            {items.length > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2D4F3C] hover:underline"
              >
                <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Mark read</span>
              </button>
            )}
          </div>

          {items.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#807A71]">
              Order status updates and new tickets will appear here live.
            </div>
          ) : (
            <ul className="max-h-80 overflow-y-auto divide-y divide-[#E5E1D8]">
              {items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate(item.targetView);
                      setOpen(false);
                    }}
                    className="w-full px-4 py-3 text-left hover:bg-[#FAF9F7] transition-colors space-y-0.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-[#171614] leading-snug">
                        {item.title}
                      </p>
                      <span className="text-[10px] text-[#807A71] whitespace-nowrap shrink-0 tabular-nums">
                        {formatRelativeTime(item.timeMs)}
                      </span>
                    </div>
                    <p className="text-xs text-[#5C5852] leading-snug">{item.detail}</p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
