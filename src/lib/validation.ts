export type MenuCategory =
  | 'Grill & Choma'
  | 'Swahili Plates'
  | 'Chapati & Bowls'
  | 'Sides & Salads'
  | 'Desserts & Chai'
  | 'Drinks'
  | 'Wines & Spirits';

export const MENU_CATEGORIES: MenuCategory[] = [
  'Grill & Choma',
  'Swahili Plates',
  'Chapati & Bowls',
  'Sides & Salads',
  'Desserts & Chai',
  'Drinks',
  'Wines & Spirits',
];

export type FulfillmentType = 'delivery' | 'pickup';
export type PaymentMethod = 'mpesa_on_delivery' | 'cash_on_delivery' | 'card_on_pickup';
export type OrderStatus =
  | 'received'
  | 'preparing'
  | 'ready'
  | 'out_for_delivery'
  | 'completed'
  | 'cancelled';

export const DELIVERY_FEE_CENTS = 15000; // KSh 150
export const FREE_DELIVERY_THRESHOLD_CENTS = 200000; // KSh 2,000
export const VAT_RATE = 0.16; // Kenya 16% VAT

export const LIMITS = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  orderCodePattern: /^(TV|HG)-[0-9]{4,8}$/,
  dishNameMax: 80,
  dishDescMax: 280,
  dietaryMax: 40,
  imageUrlMax: 300,
  customerNameMin: 2,
  customerNameMax: 80,
  phoneMin: 5,
  phoneMax: 32,
  addressMax: 220,
  notesMax: 240,
  labelMax: 40,
  streetMax: 140,
  unitMax: 40,
  cityMax: 60,
  postalMax: 20,
  instructionsMax: 200,
  modifiersLabelMax: 180,
  itemNoteMax: 160,
  maxOrderItems: 20,
  maxQtyPerItem: 20,
} as const;

export function truncate(str: string, max: number): string {
  return str.trim().slice(0, max);
}

export function formatMoney(cents: number): string {
  const shillings = Math.round(cents / 100);
  return `KSh ${shillings.toLocaleString('en-KE')}`;
}

export function generateOrderCode(): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return `TV-${num}`;
}

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return cleaned || `id-${Date.now()}`;
}

export function normalizeKenyanPhone(raw: string): string {
  const cleaned = raw.trim().replace(/[\s\-()]/g, '');
  if (!cleaned) return '';
  if (/^\+254[17]\d{8}$/.test(cleaned)) return cleaned;
  if (/^254[17]\d{8}$/.test(cleaned)) return `+${cleaned}`;
  if (/^0[17]\d{8}$/.test(cleaned)) return `+254${cleaned.slice(1)}`;
  if (/^[17]\d{8}$/.test(cleaned)) return `+254${cleaned}`;
  return cleaned;
}

export function isValidKenyanPhone(raw: string): boolean {
  const normalized = normalizeKenyanPhone(raw);
  return /^\+254[17]\d{8}$/.test(normalized);
}

export function isSafeUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function escapeCsvCell(value: unknown): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function downloadCsv(filename: string, headers: string[], rows: Array<Array<unknown>>): void {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function toJsDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const asObj = value as { toDate?: () => Date; seconds?: number };
  if (typeof asObj.toDate === 'function') {
    try {
      const d = asObj.toDate();
      return Number.isNaN(d.getTime()) ? null : d;
    } catch {
      return null;
    }
  }
  if (typeof asObj.seconds === 'number') {
    const d = new Date(asObj.seconds * 1000);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

export const ADMIN_EMAIL = 'hirammarkkaranja@gmail.com';
