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

export const ADMIN_EMAIL = 'hirammarkkaranja@gmail.com';
