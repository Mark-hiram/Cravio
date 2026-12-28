import type { Timestamp } from 'firebase/firestore';
import type { FulfillmentType, OrderStatus, PaymentMethod } from './lib/validation';

export type AccountRole = 'customer' | 'hotel' | 'admin';

export interface HotelStaffRecord {
  email: string;
  displayName: string;
  hotelId: string;
  hotelName: string;
  active: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface CartItem {
  cartKey: string;
  dishId: string;
  hotelId: string;
  hotelName: string;
  name: string;
  imageUrl?: string;
  basePriceCents: number;
  unitPriceCents: number;
  qty: number;
  modifiersLabel: string;
  note: string;
}

export interface OrderLineItem {
  dishId: string;
  name: string;
  qty: number;
  unitPriceCents: number;
  modifiersLabel: string;
  note: string;
}

export interface OrderRecord {
  id: string;
  orderCode: string;
  userId: string;
  hotelId?: string;
  hotelName?: string;
  customerName: string;
  customerPhone: string;
  fulfillment: FulfillmentType;
  deliveryAddress: string;
  deliveryNotes: string;
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  items: OrderLineItem[];
  itemCount: number;
  subtotalCents: number;
  deliveryFeeCents: number;
  taxCents: number;
  tipCents: number;
  totalCents: number;
  estimatedMinutes: number;
  promoCode?: string;
  discountCents?: number;
  paymentStatus?: 'pending' | 'paid';
  paymentRef?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface OrderMessage {
  id: string;
  orderId: string;
  senderId: string;
  senderRole: AccountRole;
  senderName: string;
  text: string;
  createdAt?: Timestamp | null;
}

export interface SavedAddress {
  id: string;
  userId: string;
  label: string;
  street: string;
  unit?: string;
  city: string;
  postalCode: string;
  instructions?: string;
  createdAt?: Timestamp | null;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  defaultFulfillment: FulfillmentType;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface OrderReviewRecord {
  orderId: string;
  orderCode: string;
  userId: string;
  reviewerName: string;
  hotelId: string;
  hotelName: string;
  foodRating: number;
  serviceRating: number;
  comment: string;
  dishNames: string[];
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface FavoriteDishRecord {
  dishId: string;
  userId?: string;
  hotelId: string;
  hotelName: string;
  name: string;
  priceCents: number;
  imageUrl?: string;
  createdAt?: Timestamp | null;
}

export interface PromotionRecord {
  id: string;
  code: string;
  title: string;
  description?: string;
  discountType: 'percent' | 'fixed_cents';
  discountValue: number;
  minOrderCents: number;
  hotelId?: string;
  active: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type SupportTicketCategory = 'order_issue' | 'payment' | 'delivery' | 'account' | 'feedback';
export type SupportTicketStatus = 'open' | 'in_progress' | 'resolved';

export interface SupportTicketRecord {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  category: SupportTicketCategory;
  subject: string;
  message: string;
  orderCode?: string;
  hotelName?: string;
  status: SupportTicketStatus;
  adminReply?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type AppView = 'menu' | 'orders' | 'reviews' | 'help' | 'legal' | 'hotel' | 'admin' | 'account';
