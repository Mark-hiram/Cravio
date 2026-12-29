import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Download,
  ImagePlus,
  Loader2,
  MapPin,
  MessageCircle,
  Minus,
  Pencil,
  Phone,
  Plus,
  Receipt,
  Search,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import { DISH_PHOTO_PRESETS, type Dish } from '../data/defaultMenu';
import type { Hotel, MpesaType } from '../data/hotels';
import type { HotelMpesaPayload } from '../hooks/useHotels';
import { uploadDishImage } from '../lib/imageUpload';
import {
  downloadCsv,
  formatMoney,
  LIMITS,
  MENU_CATEGORIES,
  type MenuCategory,
  type OrderStatus,
  toJsDate,
  truncate,
} from '../lib/validation';
import type { OrderRecord, OrderReviewRecord } from '../types';
import { OrderChatDrawer } from './OrderChatDrawer';
import { OrderReceiptModal } from './OrderReceiptModal';
import { StarRatingDisplay } from './StarRating';

interface HotelPortalViewProps {
  hotel: Hotel;
  hotelsSynced: boolean;
  isSystemAdmin: boolean;
  currentUserId: string;
  currentUserName: string;
  allHotels: Hotel[];
  onSwitchHotel?: (hotelId: string) => void;
  orders: OrderRecord[];
  reviews: OrderReviewRecord[];
  menu: Dish[];
  onAdvanceOrder: (orderId: string, nextStatus: OrderStatus) => Promise<void>;
  onUpdateOrderEta: (orderId: string, estimatedMinutes: number) => Promise<void>;
  onTogglePaymentStatus: (order: OrderRecord) => Promise<void>;
  onToggleAvailability: (dish: Dish) => Promise<void>;
  onUpdateHotelMpesa: (hotel: Hotel, payload: HotelMpesaPayload) => Promise<void>;
  onUpdateHotelDetails: (
    hotel: Hotel,
    payload: {
      description: string;
      hours: string;
      deliveryMinutes: string;
      pickupMinutes: number;
    },
  ) => Promise<void>;
  onAddDish: (payload: {
    hotelId: string;
    hotelName: string;
    name: string;
    category: MenuCategory;
    description: string;
    priceCents: number;
    prepMinutes: number;
    dietary: string;
    imageUrl: string;
  }) => Promise<void>;
  onUpdateDish: (
    dish: Dish,
    updates: {
      name: string;
      category: MenuCategory;
      description: string;
      priceCents: number;
      prepMinutes: number;
      dietary: string;
      imageUrl: string;
    },
  ) => Promise<void>;
  onDeleteDish: (dish: Dish) => Promise<void>;
}

type OrderFilter = 'active' | OrderStatus | 'all';
type StockFilter = 'all' | 'in_stock' | 'out_of_stock';

const NEXT_STATUS_MAP: Record<OrderStatus, { next: OrderStatus; label: string } | null> = {
  received: { next: 'preparing', label: 'Start preparing' },
  preparing: { next: 'ready', label: 'Mark ready' },
  ready: { next: 'out_for_delivery', label: 'Dispatch rider' },
  out_for_delivery: { next: 'completed', label: 'Mark delivered' },
  completed: null,
  cancelled: null,
};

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
  { key: 'ready', label: 'Ready' },
  { key: 'completed', label: 'Picked up' },
];

const STATUS_LABELS: Record<OrderStatus, string> = {
  received: 'Received',
  preparing: 'Preparing',
  ready: 'Ready',
  out_for_delivery: 'Out for delivery',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

function formatOrderTime(value: unknown): string {
  if (!value) return 'Just now';
  try {
    const asObj = value as { toDate?: () => Date; seconds?: number };
    const date =
      typeof asObj.toDate === 'function'
        ? asObj.toDate()
        : typeof asObj.seconds === 'number'
          ? new Date(asObj.seconds * 1000)
          : value instanceof Date
            ? value
            : null;
    if (!date || Number.isNaN(date.getTime())) return 'Just now';
    return date.toLocaleString('en-KE', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return 'Just now';
  }
}

export function HotelPortalView({
  hotel,
  hotelsSynced,
  isSystemAdmin,
  currentUserId,
  currentUserName,
  allHotels,
  onSwitchHotel,
  orders,
  reviews,
  menu,
  onAdvanceOrder,
  onUpdateOrderEta,
  onTogglePaymentStatus,
  onToggleAvailability,
  onUpdateHotelMpesa,
  onUpdateHotelDetails,
  onAddDish,
  onUpdateDish,
  onDeleteDish,
}: HotelPortalViewProps) {
  const [tab, setTab] = useState<'tickets' | 'menu' | 'reviews' | 'reports' | 'payment'>('tickets');
  const [reportRange, setReportRange] = useState<'all' | 'today' | '7d' | '30d'>('30d');
  const [orderFilter, setOrderFilter] = useState<OrderFilter>('active');
  const [orderSearch, setOrderSearch] = useState('');
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [updatingPaymentId, setUpdatingPaymentId] = useState<string | null>(null);
  const [copiedRefOrderId, setCopiedRefOrderId] = useState<string | null>(null);
  const [chatOrder, setChatOrder] = useState<OrderRecord | null>(null);
  const [receiptOrder, setReceiptOrder] = useState<OrderRecord | null>(null);

  const [stockFilter, setStockFilter] = useState<StockFilter>('all');
  const [menuSearch, setMenuSearch] = useState('');
  const [togglingDishId, setTogglingDishId] = useState<string | null>(null);

  const [reviewRatingFilter, setReviewRatingFilter] = useState<'all' | '5' | '4plus' | '3down'>('all');
  const [reviewSearch, setReviewSearch] = useState('');

  const [mpesaType, setMpesaType] = useState<MpesaType>(hotel.mpesaType ?? '');
  const [mpesaNumber, setMpesaNumber] = useState(hotel.mpesaNumber ?? '');
  const [mpesaAccount, setMpesaAccount] = useState(hotel.mpesaAccount ?? '');
  const [mpesaName, setMpesaName] = useState(hotel.mpesaName ?? '');
  const [savingMpesa, setSavingMpesa] = useState(false);
  const [mpesaError, setMpesaError] = useState('');
  const [mpesaSavedNote, setMpesaSavedNote] = useState('');
  const [copiedPreview, setCopiedPreview] = useState(false);

  const [hotelHours, setHotelHours] = useState(hotel.hours);
  const [hotelDeliveryMins, setHotelDeliveryMins] = useState(hotel.deliveryMinutes);
  const [hotelPickupMins, setHotelPickupMins] = useState(String(hotel.pickupMinutes));
  const [hotelDesc, setHotelDesc] = useState(hotel.description);
  const [savingDetails, setSavingDetails] = useState(false);
  const [detailsNote, setDetailsNote] = useState('');
  const [detailsError, setDetailsError] = useState('');

  useEffect(() => {
    setMpesaType(hotel.mpesaType ?? '');
    setMpesaNumber(hotel.mpesaNumber ?? '');
    setMpesaAccount(hotel.mpesaAccount ?? '');
    setMpesaName(hotel.mpesaName ?? '');
    setMpesaError('');
    setMpesaSavedNote('');
    setHotelHours(hotel.hours);
    setHotelDeliveryMins(hotel.deliveryMinutes);
    setHotelPickupMins(String(hotel.pickupMinutes));
    setHotelDesc(hotel.description);
    setDetailsNote('');
    setDetailsError('');
  }, [
    hotel.id,
    hotel.mpesaType,
    hotel.mpesaNumber,
    hotel.mpesaAccount,
    hotel.mpesaName,
    hotel.hours,
    hotel.deliveryMinutes,
    hotel.pickupMinutes,
    hotel.description,
  ]);

  const [showDishForm, setShowDishForm] = useState(false);
  const [editingDish, setEditingDish] = useState<Dish | null>(null);
  const [dishName, setDishName] = useState('');
  const [dishCategory, setDishCategory] = useState<MenuCategory>('Grill & Choma');
  const [dishPriceShillings, setDishPriceShillings] = useState('650');
  const [dishPrep, setDishPrep] = useState('15');
  const [dishDietary, setDishDietary] = useState('Halal');
  const [dishDesc, setDishDesc] = useState('');
  const [dishImageUrl, setDishImageUrl] = useState(DISH_PHOTO_PRESETS[0].url);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [imageUploadError, setImageUploadError] = useState('');
  const [dragActiveImage, setDragActiveImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [savingDish, setSavingDish] = useState(false);
  const [dishError, setDishError] = useState('');

  const hotelOrders = useMemo(
    () => orders.filter((o) => o.hotelId === hotel.id),
    [orders, hotel.id],
  );
  const activeOrders = useMemo(
    () => hotelOrders.filter((o) => o.status !== 'completed' && o.status !== 'cancelled'),
    [hotelOrders],
  );
  const completedOrders = useMemo(
    () => hotelOrders.filter((o) => o.status === 'completed'),
    [hotelOrders],
  );
  const totalSalesCents = useMemo(
    () =>
      hotelOrders
        .filter((o) => o.status !== 'cancelled')
        .reduce((sum, o) => sum + o.totalCents, 0),
    [hotelOrders],
  );

  const statusCounts = useMemo(() => {
    const counts: Record<OrderFilter, number> = {
      active: 0,
      all: hotelOrders.length,
      received: 0,
      preparing: 0,
      ready: 0,
      out_for_delivery: 0,
      completed: 0,
      cancelled: 0,
    };
    for (const o of hotelOrders) {
      counts[o.status] += 1;
      if (o.status !== 'completed' && o.status !== 'cancelled') {
        counts.active += 1;
      }
    }
    return counts;
  }, [hotelOrders]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return hotelOrders.filter((o) => {
      if (orderFilter === 'active') {
        if (o.status === 'completed' || o.status === 'cancelled') return false;
      } else if (orderFilter !== 'all' && o.status !== orderFilter) {
        return false;
      }
      if (!q) return true;
      return (
        o.orderCode.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        o.deliveryAddress.toLowerCase().includes(q) ||
        o.items.some((item) => item.name.toLowerCase().includes(q))
      );
    });
  }, [hotelOrders, orderFilter, orderSearch]);

  const hotelMenu = useMemo(
    () => menu.filter((d) => d.hotelId === hotel.id),
    [menu, hotel.id],
  );
  const inStockCount = hotelMenu.filter((d) => d.available).length;
  const outOfStockCount = hotelMenu.length - inStockCount;

  const filteredMenu = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    return hotelMenu.filter((d) => {
      if (stockFilter === 'in_stock' && !d.available) return false;
      if (stockFilter === 'out_of_stock' && d.available) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q)
      );
    });
  }, [hotelMenu, stockFilter, menuSearch]);

  const hotelReviews = useMemo(
    () => reviews.filter((r) => r.hotelId === hotel.id),
    [reviews, hotel.id],
  );
  const filteredHotelReviews = useMemo(() => {
    const q = reviewSearch.trim().toLowerCase();
    return hotelReviews.filter((r) => {
      const avg = (r.foodRating + r.serviceRating) / 2;
      if (reviewRatingFilter === '5' && avg < 4.75) return false;
      if (reviewRatingFilter === '4plus' && avg < 4) return false;
      if (reviewRatingFilter === '3down' && avg > 3.5) return false;
      if (!q) return true;
      return (
        r.reviewerName.toLowerCase().includes(q) ||
        r.orderCode.toLowerCase().includes(q) ||
        r.comment.toLowerCase().includes(q) ||
        r.dishNames.some((d) => d.toLowerCase().includes(q))
      );
    });
  }, [hotelReviews, reviewRatingFilter, reviewSearch]);
  const avgFoodRating =
    hotelReviews.length > 0
      ? hotelReviews.reduce((sum, r) => sum + r.foodRating, 0) / hotelReviews.length
      : null;
  const avgServiceRating =
    hotelReviews.length > 0
      ? hotelReviews.reduce((sum, r) => sum + r.serviceRating, 0) / hotelReviews.length
      : null;

  const resetForm = () => {
    setEditingDish(null);
    setDishName('');
    setDishCategory('Grill & Choma');
    setDishPriceShillings('650');
    setDishPrep('15');
    setDishDietary('Halal');
    setDishDesc('');
    setDishImageUrl(DISH_PHOTO_PRESETS[0].url);
    setUploadingImage(false);
    setUploadProgress(0);
    setImageUploadError('');
    setDragActiveImage(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setDishError('');
  };

  const openAddForm = () => {
    resetForm();
    setShowDishForm(true);
  };

  const openEditForm = (dish: Dish) => {
    setEditingDish(dish);
    setDishName(dish.name);
    setDishCategory(dish.category);
    setDishPriceShillings(String(Math.round(dish.priceCents / 100)));
    setDishPrep(String(dish.prepMinutes));
    setDishDietary(dish.dietary || '');
    setDishDesc(dish.description);
    setDishImageUrl(dish.imageUrl || DISH_PHOTO_PRESETS[0].url);
    setUploadingImage(false);
    setUploadProgress(0);
    setImageUploadError('');
    setDragActiveImage(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setDishError('');
    setShowDishForm(true);
  };

  const handleImportDishImage = async (file: File | null | undefined) => {
    if (!file || uploadingImage) return;
    setImageUploadError('');
    setDishError('');
    setUploadingImage(true);
    setUploadProgress(0);
    try {
      const downloadUrl = await uploadDishImage(file, hotel.id, (pct) => {
        setUploadProgress(pct);
      });
      setDishImageUrl(downloadUrl);
    } catch (error) {
      setImageUploadError(
        error instanceof Error
          ? error.message
          : 'Could not import image. Please try again.',
      );
    } finally {
      setUploadingImage(false);
      setUploadProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSaveDish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (uploadingImage) {
      setDishError('Please wait for the photo upload to finish.');
      return;
    }
    setDishError('');
    const name = truncate(dishName, LIMITS.dishNameMax);
    const description = truncate(dishDesc, LIMITS.dishDescMax);
    const priceNum = Number(dishPriceShillings);
    const prepNum = Number(dishPrep);

    if (name.length < 2 || description.length < 4) {
      setDishError('Please enter a food name and short description.');
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum < 10) {
      setDishError('Please enter a valid price in KSh.');
      return;
    }
    if (!Number.isFinite(prepNum) || prepNum < 1 || prepNum > 180) {
      setDishError('Prep time must be between 1 and 180 minutes.');
      return;
    }

    const cleanImage = truncate(dishImageUrl, LIMITS.imageUrlMax);
    if (
      cleanImage &&
      !cleanImage.startsWith('/') &&
      !cleanImage.startsWith('https://')
    ) {
      setDishError('Image URL must start with / or https://.');
      return;
    }

    setSavingDish(true);
    try {
      const payload = {
        name,
        category: dishCategory,
        description,
        priceCents: Math.round(priceNum * 100),
        prepMinutes: Math.round(prepNum),
        dietary: truncate(dishDietary, LIMITS.dietaryMax),
        imageUrl: cleanImage,
      };
      if (editingDish) {
        await onUpdateDish(editingDish, payload);
      } else {
        await onAddDish({
          hotelId: hotel.id,
          hotelName: hotel.name,
          ...payload,
        });
      }
      resetForm();
      setShowDishForm(false);
    } catch {
      setDishError('Could not save dish right now. Please try again.');
    } finally {
      setSavingDish(false);
    }
  };

  const handleAdvanceClick = async (orderId: string, nextStatus: OrderStatus) => {
    setUpdatingOrderId(orderId);
    try {
      await onAdvanceOrder(orderId, nextStatus);
      if (nextStatus === 'cancelled') setConfirmCancelId(null);
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleAdjustEta = async (order: OrderRecord, delta: number) => {
    const nextEta = Math.max(5, Math.min(240, order.estimatedMinutes + delta));
    if (nextEta === order.estimatedMinutes) return;
    setUpdatingOrderId(order.id);
    try {
      await onUpdateOrderEta(order.id, nextEta);
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleTogglePayment = async (order: OrderRecord) => {
    setUpdatingPaymentId(order.id);
    try {
      await onTogglePaymentStatus(order);
    } finally {
      setUpdatingPaymentId(null);
    }
  };

  const handleCopyPaymentRef = (orderId: string, ref: string) => {
    void navigator.clipboard?.writeText(ref).then(() => {
      setCopiedRefOrderId(orderId);
      setTimeout(() => setCopiedRefOrderId((prev) => (prev === orderId ? null : prev)), 1800);
    });
  };

  const handleToggleStock = async (dish: Dish) => {
    setTogglingDishId(dish.id);
    try {
      await onToggleAvailability(dish);
    } finally {
      setTogglingDishId(null);
    }
  };

  const handleSaveMpesa = async (e: React.FormEvent) => {
    e.preventDefault();
    setMpesaError('');
    setMpesaSavedNote('');
    const digits = mpesaNumber.replace(/\D/g, '');
    if (mpesaType !== '' && !/^[0-9]{5,12}$/.test(digits)) {
      setMpesaError('Enter a valid 5 to 12 digit Paybill or Till number.');
      return;
    }
    setSavingMpesa(true);
    try {
      await onUpdateHotelMpesa(hotel, {
        mpesaType,
        mpesaNumber: mpesaType === '' ? '' : digits,
        mpesaAccount: mpesaType === 'paybill' ? mpesaAccount.trim().slice(0, 40) : '',
        mpesaName: mpesaType === '' ? '' : mpesaName.trim().slice(0, 80),
      });
      setMpesaSavedNote(
        mpesaType === ''
          ? 'M-Pesa number cleared. Customers will pay directly on arrival.'
          : 'Saved. Customers now see these details live at checkout.',
      );
    } catch {
      setMpesaError('Could not save payment details right now. Please try again.');
    } finally {
      setSavingMpesa(false);
    }
  };

  const handleClearMpesa = async () => {
    setMpesaError('');
    setMpesaSavedNote('');
    setSavingMpesa(true);
    try {
      await onUpdateHotelMpesa(hotel, {
        mpesaType: '',
        mpesaNumber: '',
        mpesaAccount: '',
        mpesaName: '',
      });
      setMpesaType('');
      setMpesaNumber('');
      setMpesaAccount('');
      setMpesaName('');
      setMpesaSavedNote('M-Pesa number cleared.');
    } catch {
      setMpesaError('Could not clear payment details right now.');
    } finally {
      setSavingMpesa(false);
    }
  };

  const handleCopyPreview = () => {
    const cleanNum = mpesaNumber.replace(/\D/g, '');
    if (!cleanNum) return;
    void navigator.clipboard?.writeText(cleanNum).then(() => {
      setCopiedPreview(true);
      setTimeout(() => setCopiedPreview(false), 1800);
    });
  };

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    setDetailsError('');
    setDetailsNote('');
    const pickup = Number(hotelPickupMins);
    if (hotelDesc.trim().length < 4 || hotelHours.trim().length < 2) {
      setDetailsError('Please enter a short description and operating hours.');
      return;
    }
    if (!Number.isFinite(pickup) || pickup < 1 || pickup > 180) {
      setDetailsError('Pickup time must be between 1 and 180 minutes.');
      return;
    }
    setSavingDetails(true);
    try {
      await onUpdateHotelDetails(hotel, {
        description: hotelDesc.trim(),
        hours: hotelHours.trim(),
        deliveryMinutes: hotelDeliveryMins.trim() || '25–35 min',
        pickupMinutes: Math.round(pickup),
      });
      setDetailsNote('Operating hours and restaurant details updated live.');
    } catch {
      setDetailsError('Could not update restaurant details right now.');
    } finally {
      setSavingDetails(false);
    }
  };

  const reportOrders = useMemo(() => {
    if (reportRange === 'all') return hotelOrders;
    const now = Date.now();
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const cutoff =
      reportRange === 'today'
        ? startOfToday.getTime()
        : reportRange === '7d'
          ? now - 7 * 24 * 60 * 60 * 1000
          : now - 30 * 24 * 60 * 60 * 1000;
    return hotelOrders.filter((o) => {
      const d = toJsDate(o.createdAt);
      return d ? d.getTime() >= cutoff : true;
    });
  }, [hotelOrders, reportRange]);

  const reportSummary = useMemo(() => {
    const valid = reportOrders.filter((o) => o.status !== 'cancelled');
    const revenueCents = valid.reduce((s, o) => s + o.totalCents, 0);
    const completed = reportOrders.filter((o) => o.status === 'completed').length;
    const cancelled = reportOrders.filter((o) => o.status === 'cancelled').length;
    const deliveryCount = valid.filter((o) => o.fulfillment === 'delivery').length;
    const pickupCount = valid.filter((o) => o.fulfillment === 'pickup').length;
    const avgOrderCents = valid.length > 0 ? Math.round(revenueCents / valid.length) : 0;

    const dishMap = new Map<string, { name: string; qty: number; revenueCents: number }>();
    for (const order of valid) {
      for (const item of order.items) {
        const cur = dishMap.get(item.name) ?? { name: item.name, qty: 0, revenueCents: 0 };
        cur.qty += item.qty;
        cur.revenueCents += item.unitPriceCents * item.qty;
        dishMap.set(item.name, cur);
      }
    }
    const topDishes = Array.from(dishMap.values())
      .sort((a, b) => b.revenueCents - a.revenueCents)
      .slice(0, 8);

    return {
      totalOrders: reportOrders.length,
      completed,
      cancelled,
      revenueCents,
      avgOrderCents,
      deliveryCount,
      pickupCount,
      topDishes,
    };
  }, [reportOrders]);

  const handleExportHotelCsv = () => {
    downloadCsv(
      `cravio-${hotel.id}-orders-${reportRange}.csv`,
      ['Order Code', 'Date', 'Status', 'Fulfillment', 'Payment', 'Items', 'Total (KSh)'],
      reportOrders.map((o) => [
        o.orderCode,
        toJsDate(o.createdAt)?.toISOString() ?? '',
        o.status,
        o.fulfillment,
        o.paymentMethod,
        o.itemCount,
        Math.round(o.totalCents / 100),
      ]),
    );
  };

  const ORDER_FILTER_OPTIONS: { key: OrderFilter; label: string }[] = [
    { key: 'active', label: 'Active' },
    { key: 'received', label: 'Received' },
    { key: 'preparing', label: 'Preparing' },
    { key: 'ready', label: 'Ready' },
    { key: 'out_for_delivery', label: 'On the way' },
    { key: 'completed', label: 'Completed' },
    { key: 'cancelled', label: 'Cancelled' },
    { key: 'all', label: 'All' },
  ];

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#E5E1D8]">
        <div>
          <p className="text-xs text-[#807A71]">
            Hotel Dashboard · {hotel.area} · {hotel.address}
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-[#171614]">
            {hotel.name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isSystemAdmin && onSwitchHotel && (
            <select
              aria-label="Switch hotel portal"
              value={hotel.id}
              onChange={(e) => {
                onSwitchHotel(e.target.value);
                setShowDishForm(false);
                setConfirmCancelId(null);
                resetForm();
              }}
              className="min-h-[40px] px-3 rounded-lg border border-[#E5E1D8] bg-white text-xs font-medium text-[#171614]"
            >
              {allHotels.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
          )}

          <div className="inline-flex p-1 rounded-lg bg-[#F2EFEA]">
            <button
              type="button"
              onClick={() => setTab('tickets')}
              className={`min-h-[36px] px-3.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'tickets' ? 'bg-white text-[#171614] shadow-xs' : 'text-[#5C5852]'
              }`}
            >
              Orders ({hotelOrders.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('menu')}
              className={`min-h-[36px] px-3.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'menu' ? 'bg-white text-[#171614] shadow-xs' : 'text-[#5C5852]'
              }`}
            >
              Menu &amp; Stock ({hotelMenu.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('reviews')}
              className={`min-h-[36px] px-3.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'reviews' ? 'bg-white text-[#171614] shadow-xs' : 'text-[#5C5852]'
              }`}
            >
              Reviews ({hotelReviews.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('reports')}
              className={`min-h-[36px] px-3.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'reports' ? 'bg-white text-[#171614] shadow-xs' : 'text-[#5C5852]'
              }`}
            >
              Reports
            </button>
            <button
              type="button"
              onClick={() => setTab('payment')}
              className={`min-h-[36px] px-3.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'payment' ? 'bg-white text-[#171614] shadow-xs' : 'text-[#5C5852]'
              }`}
            >
              Settings &amp; Pay
            </button>
          </div>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5E1D8] rounded-xl p-4">
          <p className="text-xs text-[#807A71]">Active orders</p>
          <p className="mt-1 text-2xl font-semibold text-[#171614] tabular-nums">
            {activeOrders.length}
          </p>
        </div>
        <div className="bg-white border border-[#E5E1D8] rounded-xl p-4">
          <p className="text-xs text-[#807A71]">Completed</p>
          <p className="mt-1 text-2xl font-semibold text-[#171614] tabular-nums">
            {completedOrders.length}
          </p>
        </div>
        <div className="bg-white border border-[#E5E1D8] rounded-xl p-4">
          <p className="text-xs text-[#807A71]">Total sales</p>
          <p className="mt-1 text-2xl font-semibold text-[#171614] tabular-nums">
            {formatMoney(totalSalesCents)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setTab('menu');
            setStockFilter(outOfStockCount > 0 ? 'out_of_stock' : 'all');
          }}
          className="bg-white border border-[#E5E1D8] hover:border-[#2D4F3C]/40 rounded-xl p-4 text-left transition-colors"
        >
          <p className="text-xs text-[#807A71]">Items in stock</p>
          <p className="mt-1 text-2xl font-semibold text-[#171614] tabular-nums">
            {inStockCount} / {hotelMenu.length}
          </p>
          {outOfStockCount > 0 && (
            <p className="mt-0.5 text-xs font-medium text-[#9E2A2B] tabular-nums">
              {outOfStockCount} out of stock
            </p>
          )}
        </button>
      </div>

      {/* Orders & Customer Tracking Tab */}
      {tab === 'tickets' && (
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {ORDER_FILTER_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setOrderFilter(opt.key)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                    orderFilter === opt.key
                      ? 'bg-[#171614] text-white'
                      : 'bg-white border border-[#E5E1D8] text-[#5C5852] hover:text-[#171614]'
                  }`}
                >
                  {opt.label} ({statusCounts[opt.key]})
                </button>
              ))}
            </div>

            <div className="relative md:w-64 shrink-0">
              <Search
                className="w-4 h-4 text-[#807A71] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="Search code, customer, phone..."
                className="w-full min-h-[40px] rounded-lg border border-[#E5E1D8] bg-white pl-9 pr-3 text-xs text-[#171614] focus:outline-none focus:ring-2 focus:ring-[#2D4F3C]/30 focus:border-[#2D4F3C]"
              />
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="bg-white border border-[#E5E1D8] rounded-2xl p-10 text-center">
              <h2 className="font-display text-xl font-semibold text-[#171614]">
                No matching orders for {hotel.name}
              </h2>
              <p className="mt-1.5 text-sm text-[#5C5852]">
                {orderFilter === 'active'
                  ? 'New customer orders placed with this hotel will appear here live.'
                  : 'Try switching the status filter or clearing your search.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {filteredOrders.map((order) => {
                const isActive =
                  order.status !== 'completed' && order.status !== 'cancelled';
                const transition =
                  order.fulfillment === 'pickup' && order.status === 'ready'
                    ? { next: 'completed' as OrderStatus, label: 'Mark picked up' }
                    : NEXT_STATUS_MAP[order.status];
                const steps =
                  order.fulfillment === 'pickup' ? PICKUP_STEPS : DELIVERY_STEPS;
                const currentStepIndex = steps.findIndex((s) => s.key === order.status);
                const busy = updatingOrderId === order.id;

                return (
                  <article
                    key={order.id}
                    className="bg-white border border-[#E5E1D8] rounded-2xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-4">
                      {/* Header: Order code, time, status */}
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sm font-semibold text-[#171614]">
                              {order.orderCode}
                            </span>
                            <span className="text-xs text-[#807A71]">
                              · {formatOrderTime(order.createdAt)}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[#5C5852]">
                            {order.fulfillment === 'delivery' ? 'Delivery' : 'Pickup'} ·{' '}
                            {order.paymentMethod === 'mpesa_on_delivery'
                              ? 'M-Pesa on arrival'
                              : 'Cash / Card'}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <span
                            className={`text-xs font-semibold ${
                              order.status === 'cancelled'
                                ? 'text-[#9E2A2B]'
                                : order.status === 'completed'
                                  ? 'text-[#5C5852]'
                                  : 'text-[#2D4F3C]'
                            }`}
                          >
                            {STATUS_LABELS[order.status]}
                          </span>
                          {order.status !== 'cancelled' && (
                            <span
                              className={`px-2 py-0.5 rounded-md border text-[10px] font-medium ${
                                order.paymentStatus === 'paid'
                                  ? 'bg-[#EAF0EC] text-[#2D4F3C] border-[#2D4F3C]/20'
                                  : 'bg-[#FAF3E0] text-[#8B6215] border-[#8B6215]/20'
                              }`}
                            >
                              {order.paymentStatus === 'paid' ? 'Paid' : 'Pending'}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Customer-facing live tracking stepper */}
                      {order.status !== 'cancelled' ? (
                        <div
                          className="rounded-xl bg-[#FAF9F7] border border-[#E5E1D8]/80 px-3.5 py-3"
                          aria-label="Customer order tracking progress"
                        >
                          <div className="flex items-center justify-between gap-1">
                            {steps.map((step, idx) => {
                              const done = idx < currentStepIndex || order.status === 'completed';
                              const active = idx === currentStepIndex && order.status !== 'completed';
                              return (
                                <div key={step.key} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                                  <div className="w-full flex items-center">
                                    <div
                                      className={`flex-1 h-0.5 ${
                                        idx === 0
                                          ? 'bg-transparent'
                                          : done || active
                                            ? 'bg-[#2D4F3C]'
                                            : 'bg-[#E5E1D8]'
                                      }`}
                                    />
                                    <span
                                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-[10px] font-semibold ${
                                        done
                                          ? 'bg-[#2D4F3C] text-white'
                                          : active
                                            ? 'border-2 border-[#2D4F3C] bg-white text-[#2D4F3C]'
                                            : 'bg-[#E5E1D8] text-[#807A71]'
                                      }`}
                                    >
                                      {done ? <Check className="w-3 h-3" strokeWidth={2.5} /> : idx + 1}
                                    </span>
                                    <div
                                      className={`flex-1 h-0.5 ${
                                        idx === steps.length - 1
                                          ? 'bg-transparent'
                                          : done
                                            ? 'bg-[#2D4F3C]'
                                            : 'bg-[#E5E1D8]'
                                      }`}
                                    />
                                  </div>
                                  <span
                                    className={`text-[10px] truncate max-w-full ${
                                      active || done ? 'font-semibold text-[#171614]' : 'text-[#807A71]'
                                    }`}
                                  >
                                    {step.label}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-[#9E2A2B] bg-[#FDF2F2] border border-[#9E2A2B]/15 rounded-lg px-3 py-2">
                          This order was cancelled.
                        </p>
                      )}

                      {/* Customer details & drop-off */}
                      <div className="space-y-1.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-[#171614] text-sm">
                            {order.customerName}
                          </span>
                          <a
                            href={`tel:${order.customerPhone}`}
                            className="inline-flex items-center gap-1.5 text-[#2D4F3C] font-medium hover:underline tabular-nums"
                          >
                            <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{order.customerPhone}</span>
                          </a>
                        </div>
                        {order.fulfillment === 'delivery' && order.deliveryAddress && (
                          <p className="flex items-start gap-1.5 text-[#5C5852]">
                            <MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#807A71]" aria-hidden="true" />
                            <span>{order.deliveryAddress}</span>
                          </p>
                        )}
                        {order.deliveryNotes && (
                          <p className="text-[#5C5852] bg-[#FAF9F7] rounded-lg px-3 py-2">
                            {order.deliveryNotes}
                          </p>
                        )}
                      </div>

                      {/* Ordered items */}
                      <ul className="pt-3 border-t border-[#E5E1D8] space-y-1.5 text-sm">
                        {order.items.map((item, idx) => (
                          <li key={`${item.dishId}-${idx}`} className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <span className="font-semibold tabular-nums">{item.qty}×</span>{' '}
                              <span className="text-[#171614]">{item.name}</span>
                              {item.modifiersLabel && (
                                <p className="text-xs text-[#5C5852]">{item.modifiersLabel}</p>
                              )}
                              {item.note && (
                                <p className="text-xs text-[#9E2A2B]">Note: {item.note}</p>
                              )}
                            </div>
                            <span className="text-xs text-[#5C5852] tabular-nums shrink-0 pt-0.5">
                              {formatMoney(item.unitPriceCents * item.qty)}
                            </span>
                          </li>
                        ))}
                      </ul>
                      {(order.discountCents ?? 0) > 0 && (
                        <p className="text-xs font-medium text-[#2D4F3C] tabular-nums">
                          Promo discount{order.promoCode ? ` (${order.promoCode})` : ''}: −{formatMoney(order.discountCents ?? 0)}
                        </p>
                      )}
                      {order.paymentRef && (
                        <div className="flex items-center justify-between gap-2 rounded-lg border border-[#2D4F3C]/20 bg-[#F4F7F5] px-3 py-2 text-xs">
                          <span className="text-[#5C5852]">
                            M-Pesa Ref:{' '}
                            <span className="font-mono font-semibold text-[#171614]">
                              {order.paymentRef}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyPaymentRef(order.id, order.paymentRef!)}
                            className="inline-flex items-center gap-1 text-[#2D4F3C] font-medium hover:underline"
                          >
                            {copiedRefOrderId === order.id ? (
                              <>
                                <Check className="w-3 h-3" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Footer: Total, live ETA adjustment, status transition */}
                    <div className="pt-3 border-t border-[#E5E1D8] space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        {isActive ? (
                          <div className="inline-flex items-center gap-2 text-[#5C5852]">
                            <Clock className="w-3.5 h-3.5 text-[#807A71]" aria-hidden="true" />
                            <span>ETA</span>
                            <div className="inline-flex items-center border border-[#E5E1D8] rounded-md bg-[#FAF9F7]">
                              <button
                                type="button"
                                disabled={busy || order.estimatedMinutes <= 5}
                                onClick={() => handleAdjustEta(order, -5)}
                                aria-label={`Decrease ETA for ${order.orderCode}`}
                                className="min-h-[30px] min-w-[30px] flex items-center justify-center text-[#5C5852] hover:text-[#171614] disabled:opacity-40"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="px-2 font-semibold text-[#171614] tabular-nums">
                                {order.estimatedMinutes} min
                              </span>
                              <button
                                type="button"
                                disabled={busy || order.estimatedMinutes >= 240}
                                onClick={() => handleAdjustEta(order, 5)}
                                aria-label={`Increase ETA for ${order.orderCode}`}
                                className="min-h-[30px] min-w-[30px] flex items-center justify-center text-[#5C5852] hover:text-[#171614] disabled:opacity-40"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        ) : (
                          <span className="text-[#807A71] tabular-nums">
                            {order.itemCount} item{order.itemCount === 1 ? '' : 's'}
                          </span>
                        )}
                        <span className="text-sm font-semibold text-[#171614] tabular-nums">
                          {formatMoney(order.totalCents)}
                        </span>
                      </div>

                      {isActive && (
                        <div className="flex items-center gap-2">
                          {transition && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleAdvanceClick(order.id, transition.next)}
                              className="flex-1 min-h-[40px] px-3 rounded-lg bg-[#2D4F3C] text-white text-xs font-medium hover:bg-[#233E2F] disabled:opacity-60 transition-colors whitespace-nowrap"
                            >
                              {busy ? 'Updating...' : transition.label}
                            </button>
                          )}
                          {confirmCancelId === order.id ? (
                            <>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleAdvanceClick(order.id, 'cancelled')}
                                className="min-h-[40px] px-3 rounded-lg bg-[#9E2A2B] text-white text-xs font-medium hover:bg-[#822122] disabled:opacity-60 transition-colors whitespace-nowrap"
                              >
                                Confirm cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmCancelId(null)}
                                className="min-h-[40px] px-3 rounded-lg border border-[#E5E1D8] text-xs text-[#5C5852] hover:bg-[#F2EFEA] transition-colors"
                              >
                                Keep
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setConfirmCancelId(order.id)}
                              className="min-h-[40px] px-3 rounded-lg border border-[#E5E1D8] text-xs font-medium text-[#9E2A2B] hover:bg-[#FAF9F7] disabled:opacity-60 transition-colors"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setChatOrder(order)}
                          className="min-h-[38px] px-3 rounded-lg border border-[#2D4F3C]/30 bg-[#F4F7F5] text-xs font-medium text-[#2D4F3C] hover:bg-[#EAF0EC] transition-colors inline-flex items-center justify-center gap-1.5"
                        >
                          <MessageCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">Chat</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setReceiptOrder(order)}
                          className="min-h-[38px] px-3 rounded-lg border border-[#E5E1D8] bg-white text-xs font-medium text-[#171614] hover:bg-[#F2EFEA] transition-colors inline-flex items-center justify-center gap-1.5"
                        >
                          <Receipt className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Receipt</span>
                        </button>
                      </div>

                      {order.status !== 'cancelled' && (
                        <button
                          type="button"
                          disabled={updatingPaymentId === order.id}
                          onClick={() => handleTogglePayment(order)}
                          className={`w-full min-h-[36px] px-3 rounded-lg border text-xs font-medium transition-colors disabled:opacity-60 ${
                            order.paymentStatus === 'paid'
                              ? 'border-[#E5E1D8] bg-[#FAF9F7] text-[#5C5852] hover:bg-[#F2EFEA]'
                              : 'border-[#2D4F3C]/30 bg-white text-[#2D4F3C] hover:bg-[#EAF0EC]'
                          }`}
                        >
                          {updatingPaymentId === order.id
                            ? 'Updating payment...'
                            : order.paymentStatus === 'paid'
                              ? 'Mark payment pending'
                              : 'Mark payment paid'}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Menu & Stock Control Tab */}
      {tab === 'menu' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#5C5852]">
              Mark items <strong className="text-[#171614]">out of stock</strong> or back <strong className="text-[#171614]">in stock</strong> for <strong className="text-[#171614]">{hotel.name}</strong>. Updates sync live to customers.
            </p>
            <button
              type="button"
              onClick={() => (showDishForm && !editingDish ? setShowDishForm(false) : openAddForm())}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-lg bg-[#2D4F3C] text-white text-xs font-medium hover:bg-[#233E2F] transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{showDishForm && !editingDish ? 'Close form' : 'Add item'}</span>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="inline-flex p-1 rounded-lg bg-[#F2EFEA] self-start">
              <button
                type="button"
                onClick={() => setStockFilter('all')}
                className={`min-h-[34px] px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap tabular-nums ${
                  stockFilter === 'all' ? 'bg-white text-[#171614] shadow-xs' : 'text-[#5C5852]'
                }`}
              >
                All ({hotelMenu.length})
              </button>
              <button
                type="button"
                onClick={() => setStockFilter('in_stock')}
                className={`min-h-[34px] px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap tabular-nums ${
                  stockFilter === 'in_stock' ? 'bg-white text-[#171614] shadow-xs' : 'text-[#5C5852]'
                }`}
              >
                In stock ({inStockCount})
              </button>
              <button
                type="button"
                onClick={() => setStockFilter('out_of_stock')}
                className={`min-h-[34px] px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap tabular-nums ${
                  stockFilter === 'out_of_stock' ? 'bg-white text-[#9E2A2B] shadow-xs' : 'text-[#5C5852]'
                }`}
              >
                Out of stock ({outOfStockCount})
              </button>
            </div>

            <div className="relative sm:w-64">
              <Search
                className="w-4 h-4 text-[#807A71] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={menuSearch}
                onChange={(e) => setMenuSearch(e.target.value)}
                placeholder="Search dishes or drinks..."
                className="w-full min-h-[38px] rounded-lg border border-[#E5E1D8] bg-white pl-9 pr-3 text-xs text-[#171614] focus:outline-none focus:ring-2 focus:ring-[#2D4F3C]/30 focus:border-[#2D4F3C]"
              />
            </div>
          </div>

          {showDishForm && (
            <form
              onSubmit={handleSaveDish}
              className="bg-white border border-[#E5E1D8] rounded-2xl p-5 space-y-4"
            >
              <h2 className="font-display text-lg font-semibold text-[#171614]">
                {editingDish ? `Edit ${editingDish.name}` : `Add new food to ${hotel.name}`}
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#5C5852] mb-1">Food name</label>
                  <input
                    type="text"
                    required
                    maxLength={LIMITS.dishNameMax}
                    value={dishName}
                    onChange={(e) => setDishName(e.target.value)}
                    placeholder="Kuku Choma Quarter"
                    className="w-full min-h-[42px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C5852] mb-1">Category</label>
                  <select
                    value={dishCategory}
                    onChange={(e) => setDishCategory(e.target.value as MenuCategory)}
                    className="w-full min-h-[42px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 text-sm"
                  >
                    {MENU_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#5C5852] mb-1">Price (KSh)</label>
                  <input
                    type="number"
                    min={10}
                    required
                    value={dishPriceShillings}
                    onChange={(e) => setDishPriceShillings(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C5852] mb-1">Prep (min)</label>
                  <input
                    type="number"
                    min={1}
                    max={180}
                    required
                    value={dishPrep}
                    onChange={(e) => setDishPrep(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C5852] mb-1">Dietary note</label>
                  <input
                    type="text"
                    maxLength={LIMITS.dietaryMax}
                    value={dishDietary}
                    onChange={(e) => setDishDietary(e.target.value)}
                    placeholder="Halal · GF"
                    className="w-full min-h-[42px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5C5852] mb-1">Description</label>
                <textarea
                  rows={2}
                  required
                  maxLength={LIMITS.dishDescMax}
                  value={dishDesc}
                  onChange={(e) => setDishDesc(e.target.value)}
                  placeholder="Served hot with fresh kachumbari and lime."
                  className="w-full rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 py-2 text-sm resize-none"
                />
              </div>

              <div className="space-y-3">
                <label className="block text-xs font-medium text-[#5C5852]">
                  Food photo (import from device, pick a preset, or paste an https:// URL)
                </label>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="sr-only"
                  aria-label="Import food photo from device"
                  onChange={(e) => {
                    void handleImportDishImage(e.target.files?.[0]);
                  }}
                />

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragActiveImage(true);
                  }}
                  onDragLeave={() => setDragActiveImage(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragActiveImage(false);
                    void handleImportDishImage(e.dataTransfer.files?.[0]);
                  }}
                  className={`flex flex-col sm:flex-row sm:items-center gap-3 rounded-xl border border-dashed p-3 transition-colors ${
                    dragActiveImage
                      ? 'border-[#2D4F3C] bg-[#EAF0EC]'
                      : 'border-[#D8D3C8] bg-[#FAF9F7]'
                  }`}
                >
                  <div className="relative w-full sm:w-28 h-24 sm:h-20 rounded-lg overflow-hidden bg-[#EAE5DC] shrink-0">
                    {dishImageUrl ? (
                      <img
                        src={dishImageUrl}
                        alt="Food preview"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#807A71]">
                        <ImagePlus className="w-5 h-5" aria-hidden="true" />
                      </div>
                    )}
                    {dishImageUrl && !uploadingImage && (
                      <button
                        type="button"
                        onClick={() => {
                          setDishImageUrl('');
                          setImageUploadError('');
                        }}
                        aria-label="Remove selected food photo"
                        className="absolute top-1 right-1 w-6 h-6 rounded-full bg-[#171614]/75 text-white flex items-center justify-center hover:bg-[#171614]"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={uploadingImage}
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-lg border border-[#2D4F3C]/30 bg-white text-xs font-medium text-[#2D4F3C] hover:bg-[#EAF0EC] disabled:opacity-60 transition-colors"
                      >
                        {uploadingImage ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>
                          {uploadingImage
                            ? `Uploading${uploadProgress > 0 ? ` ${uploadProgress}%` : '...'}`
                            : 'Import photo from device'}
                        </span>
                      </button>
                      <span className="text-[11px] text-[#807A71]">
                        JPG, PNG, WebP or GIF · auto-resized
                      </span>
                    </div>

                    {uploadingImage && (
                      <div className="h-1.5 w-full rounded-full bg-[#E5E1D8] overflow-hidden">
                        <div
                          className="h-full bg-[#2D4F3C] transition-all duration-150"
                          style={{ width: `${Math.max(8, uploadProgress)}%` }}
                        />
                      </div>
                    )}

                    {imageUploadError && (
                      <p className="text-[11px] font-medium text-[#9E2A2B] leading-snug" role="alert">
                        {imageUploadError}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 max-h-60 overflow-y-auto pr-1">
                  {DISH_PHOTO_PRESETS.map((preset) => {
                    const selected = dishImageUrl === preset.url;
                    return (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => {
                          setDishImageUrl(preset.url);
                          setImageUploadError('');
                        }}
                        className={`overflow-hidden rounded-lg border text-left transition-colors ${
                          selected
                            ? 'border-[#2D4F3C] ring-2 ring-[#2D4F3C]/30'
                            : 'border-[#E5E1D8] hover:border-[#807A71]'
                        }`}
                      >
                        <img
                          src={preset.url}
                          alt={preset.label}
                          className="aspect-[4/3] w-full object-cover"
                        />
                        <span className="block px-1.5 py-1 text-[10px] font-medium text-[#5C5852] truncate">
                          {preset.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  maxLength={LIMITS.imageUrlMax}
                  value={dishImageUrl}
                  onChange={(e) => {
                    setDishImageUrl(e.target.value);
                    setImageUploadError('');
                  }}
                  placeholder="https://... or import / choose a photo above"
                  className="w-full min-h-[40px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 text-xs text-[#5C5852]"
                />
              </div>

              {dishError && <p className="text-xs text-[#9E2A2B]">{dishError}</p>}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={savingDish || uploadingImage}
                  className="min-h-[42px] px-5 rounded-lg bg-[#2D4F3C] text-white text-xs font-medium hover:bg-[#233E2F] disabled:opacity-60"
                >
                  {savingDish
                    ? 'Saving...'
                    : uploadingImage
                      ? 'Uploading photo...'
                      : editingDish
                        ? 'Save changes'
                        : 'Add food to menu'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowDishForm(false);
                    resetForm();
                  }}
                  className="min-h-[42px] px-4 text-xs text-[#5C5852] hover:bg-[#F2EFEA] rounded-lg"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {filteredMenu.length === 0 ? (
            <div className="bg-white border border-[#E5E1D8] rounded-2xl p-10 text-center">
              <p className="text-sm font-medium text-[#171614]">No menu items match this filter.</p>
              <p className="mt-1 text-xs text-[#5C5852]">
                {stockFilter === 'out_of_stock'
                  ? 'Every dish and drink for this hotel is currently in stock.'
                  : 'Try clearing your search or switching stock status.'}
              </p>
            </div>
          ) : (
            <div className="bg-white border border-[#E5E1D8] rounded-2xl overflow-hidden divide-y divide-[#E5E1D8]">
              {filteredMenu.map((dish) => {
                const isToggling = togglingDishId === dish.id;
                return (
                  <div
                    key={dish.id}
                    className={`p-4 sm:px-6 flex flex-wrap items-center justify-between gap-3 transition-colors ${
                      dish.available ? '' : 'bg-[#FAF9F7]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {dish.imageUrl ? (
                        <img
                          src={dish.imageUrl}
                          alt={dish.name}
                          className={`w-14 h-11 rounded-lg object-cover bg-[#EAE5DC] shrink-0 ${
                            dish.available ? '' : 'opacity-50 grayscale'
                          }`}
                        />
                      ) : null}
                      <div className="min-w-0">
                        <h3
                          className={`text-sm font-semibold truncate ${
                            dish.available ? 'text-[#171614]' : 'text-[#5C5852]'
                          }`}
                        >
                          {dish.name}
                        </h3>
                        <p className="text-xs text-[#5C5852] tabular-nums">
                          {dish.category} · {dish.prepMinutes} min · {formatMoney(dish.priceCents)}
                          {!dish.available && (
                            <span className="font-semibold text-[#9E2A2B]"> · Out of stock</span>
                          )}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditForm(dish)}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-[#E5E1D8] bg-white text-[#5C5852] hover:text-[#171614] hover:bg-[#F2EFEA] transition-colors"
                        aria-label={`Edit ${dish.name}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteDish(dish)}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-[#E5E1D8] bg-white text-[#807A71] hover:text-[#9E2A2B] hover:bg-[#FAF9F7] transition-colors"
                        aria-label={`Delete ${dish.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={isToggling}
                        onClick={() => handleToggleStock(dish)}
                        className={`min-h-[40px] px-3.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-60 ${
                          dish.available
                            ? 'border-[#E5E1D8] bg-white text-[#9E2A2B] hover:bg-[#FDF2F2]'
                            : 'border-[#2D4F3C] bg-[#EAF0EC] text-[#2D4F3C] hover:bg-[#dce6df]'
                        }`}
                      >
                        {isToggling
                          ? 'Saving...'
                          : dish.available
                            ? 'Mark out of stock'
                            : 'Mark in stock'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Reviews Tab */}
      {tab === 'reviews' && (
        <div className="space-y-4">
          {hotelReviews.length === 0 ? (
            <div className="bg-white border border-[#E5E1D8] rounded-2xl p-10 text-center">
              <h2 className="font-display text-xl font-semibold text-[#171614]">
                No diner reviews yet
              </h2>
              <p className="mt-1.5 text-sm text-[#5C5852]">
                Once customers complete orders from {hotel.name}, their ratings for dishes and service will appear here.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-white border border-[#E5E1D8] rounded-xl p-4">
                  <p className="text-xs text-[#807A71]">Average dish rating</p>
                  <div className="mt-1.5 flex items-center gap-2">
                    <span className="text-2xl font-semibold text-[#171614] tabular-nums">
                      {avgFoodRating?.toFixed(1)}
                    </span>
                    <StarRatingDisplay value={avgFoodRating ?? 0} />
                    <span className="text-xs text-[#807A71] tabular-nums">
                      ({hotelReviews.length})
                    </span>
                  </div>
                </div>
                <div className="bg-white border border-[#E5E1D8] rounded-xl p-4">
                  <p className="text-xs text-[#807A71]">Average service rating</p>
                  <div className="mt-1.5 flex items-center gap-2">
                    <span className="text-2xl font-semibold text-[#171614] tabular-nums">
                      {avgServiceRating?.toFixed(1)}
                    </span>
                    <StarRatingDisplay value={avgServiceRating ?? 0} />
                    <span className="text-xs text-[#807A71] tabular-nums">
                      ({hotelReviews.length})
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="inline-flex p-1 rounded-lg bg-[#F2EFEA] self-start overflow-x-auto no-scrollbar">
                  {(
                    [
                      { key: 'all', label: 'All ratings' },
                      { key: '5', label: '5 stars' },
                      { key: '4plus', label: '4+ stars' },
                      { key: '3down', label: '3 & below' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setReviewRatingFilter(opt.key)}
                      className={`min-h-[34px] px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                        reviewRatingFilter === opt.key
                          ? 'bg-white text-[#171614] shadow-xs'
                          : 'text-[#5C5852]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <div className="relative sm:w-64">
                  <Search
                    className="w-4 h-4 text-[#807A71] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={reviewSearch}
                    onChange={(e) => setReviewSearch(e.target.value)}
                    placeholder="Search feedback or dish..."
                    className="w-full min-h-[38px] rounded-lg border border-[#E5E1D8] bg-white pl-9 pr-3 text-xs text-[#171614] focus:outline-none focus:ring-2 focus:ring-[#2D4F3C]/30 focus:border-[#2D4F3C]"
                  />
                </div>
              </div>

              {filteredHotelReviews.length === 0 ? (
                <div className="bg-white border border-[#E5E1D8] rounded-2xl p-8 text-center text-sm text-[#5C5852]">
                  No reviews match this filter.
                </div>
              ) : (
                <div className="bg-white border border-[#E5E1D8] rounded-2xl divide-y divide-[#E5E1D8]">
                  {filteredHotelReviews.map((review) => (
                    <article key={review.orderId} className="p-5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-[#171614]">
                          {review.reviewerName}{' '}
                          <span className="font-mono text-xs font-normal text-[#807A71]">
                            · {review.orderCode}
                          </span>
                          <span className="text-xs font-normal text-[#807A71]">
                            {' '}· {formatOrderTime(review.createdAt)}
                          </span>
                        </p>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5C5852] tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            Dishes <StarRatingDisplay value={review.foodRating} size="xs" />
                          </span>
                          <span className="inline-flex items-center gap-1">
                            Service <StarRatingDisplay value={review.serviceRating} size="xs" />
                          </span>
                        </div>
                      </div>
                      <p className="text-xs text-[#807A71]">{review.dishNames.join(', ')}</p>
                      {review.comment ? (
                        <p className="text-sm text-[#171614] leading-relaxed">
                          &ldquo;{review.comment}&rdquo;
                        </p>
                      ) : (
                        <p className="text-xs text-[#807A71]">Rated without a written comment.</p>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}
      {/* Sales Reports Tab */}
      {tab === 'reports' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex p-1 rounded-lg bg-[#F2EFEA]">
              {(
                [
                  { key: 'today', label: 'Today' },
                  { key: '7d', label: '7 days' },
                  { key: '30d', label: '30 days' },
                  { key: 'all', label: 'All time' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setReportRange(opt.key)}
                  className={`min-h-[34px] px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    reportRange === opt.key
                      ? 'bg-white text-[#171614] shadow-xs'
                      : 'text-[#5C5852]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleExportHotelCsv}
              disabled={reportOrders.length === 0}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-lg border border-[#E5E1D8] bg-white text-xs font-medium text-[#171614] hover:bg-[#F2EFEA] disabled:opacity-50 transition-colors"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E5E1D8] rounded-xl p-4">
              <p className="text-xs text-[#807A71]">Sales revenue</p>
              <p className="mt-1 text-2xl font-semibold text-[#171614] tabular-nums">
                {formatMoney(reportSummary.revenueCents)}
              </p>
            </div>
            <div className="bg-white border border-[#E5E1D8] rounded-xl p-4">
              <p className="text-xs text-[#807A71]">Orders</p>
              <p className="mt-1 text-2xl font-semibold text-[#171614] tabular-nums">
                {reportSummary.totalOrders}
              </p>
              <p className="text-[11px] text-[#5C5852] tabular-nums">
                {reportSummary.completed} completed · {reportSummary.cancelled} cancelled
              </p>
            </div>
            <div className="bg-white border border-[#E5E1D8] rounded-xl p-4">
              <p className="text-xs text-[#807A71]">Avg. order value</p>
              <p className="mt-1 text-2xl font-semibold text-[#171614] tabular-nums">
                {formatMoney(reportSummary.avgOrderCents)}
              </p>
            </div>
            <div className="bg-white border border-[#E5E1D8] rounded-xl p-4">
              <p className="text-xs text-[#807A71]">Fulfillment split</p>
              <p className="mt-1 text-sm font-semibold text-[#171614] tabular-nums">
                {reportSummary.deliveryCount} delivery · {reportSummary.pickupCount} pickup
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#E5E1D8] rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E5E1D8]">
              <h2 className="font-display text-lg font-semibold text-[#171614]">
                Best-selling items
              </h2>
            </div>
            {reportSummary.topDishes.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#5C5852]">
                No completed or active sales recorded in this date range yet.
              </div>
            ) : (
              <ul className="divide-y divide-[#E5E1D8]">
                {reportSummary.topDishes.map((dish, idx) => (
                  <li
                    key={dish.name}
                    className="px-5 py-3.5 flex items-center justify-between gap-4 text-sm"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="text-xs font-mono text-[#807A71] tabular-nums w-5">
                        {idx + 1}.
                      </span>
                      <span className="font-medium text-[#171614] truncate">{dish.name}</span>
                    </div>
                    <div className="flex items-center gap-4 text-xs shrink-0 tabular-nums">
                      <span className="text-[#5C5852]">{dish.qty} sold</span>
                      <span className="font-semibold text-[#171614]">
                        {formatMoney(dish.revenueCents)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Payment (M-Pesa Paybill / Till) & Operating Details Tab */}
      {tab === 'payment' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSaveDetails}
            className="bg-white border border-[#E5E1D8] rounded-2xl p-5 sm:p-6 space-y-4"
          >
            <div>
              <h2 className="font-display text-xl font-semibold text-[#171614]">
                Operating hours &amp; details
              </h2>
              <p className="mt-1 text-xs text-[#5C5852]">
                Keep your opening hours, estimated prep times, and short description accurate for Nyeri diners.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#5C5852] mb-1">
                  Operating hours
                </label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={hotelHours}
                  onChange={(e) => setHotelHours(e.target.value)}
                  placeholder="10:00 AM – 10:00 PM"
                  className="w-full min-h-[42px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5C5852] mb-1">
                  Delivery estimate
                </label>
                <input
                  type="text"
                  required
                  maxLength={32}
                  value={hotelDeliveryMins}
                  onChange={(e) => setHotelDeliveryMins(e.target.value)}
                  placeholder="25–35 min"
                  className="w-full min-h-[42px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5C5852] mb-1">
                  Pickup ready (min)
                </label>
                <input
                  type="number"
                  min={1}
                  max={180}
                  required
                  value={hotelPickupMins}
                  onChange={(e) => setHotelPickupMins(e.target.value)}
                  className="w-full min-h-[42px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 text-sm tabular-nums"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5C5852] mb-1">
                Short description
              </label>
              <textarea
                rows={2}
                required
                maxLength={280}
                value={hotelDesc}
                onChange={(e) => setHotelDesc(e.target.value)}
                className="w-full rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 py-2 text-sm resize-none"
              />
            </div>
            {detailsError && <p className="text-xs text-[#9E2A2B]">{detailsError}</p>}
            {detailsNote && <p className="text-xs font-medium text-[#2D4F3C]">{detailsNote}</p>}
            <button
              type="submit"
              disabled={savingDetails || !hotelsSynced}
              className="min-h-[40px] px-5 rounded-lg bg-[#2D4F3C] text-white text-xs font-medium hover:bg-[#233E2F] disabled:opacity-60 transition-colors"
            >
              {savingDetails ? 'Saving...' : 'Save operating details'}
            </button>
          </form>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveMpesa}
            className="lg:col-span-7 bg-white border border-[#E5E1D8] rounded-2xl p-5 sm:p-6 space-y-5"
          >
            <div>
              <h2 className="font-display text-xl font-semibold text-[#171614]">
                M-Pesa Paybill &amp; Till
              </h2>
              <p className="mt-1 text-xs text-[#5C5852] leading-relaxed">
                Add your restaurant&apos;s Safaricom M-Pesa Paybill or Buy Goods Till number so customers can pay {hotel.name} directly at checkout and on active orders.
              </p>
            </div>

            {!hotelsSynced && (
              <div className="rounded-xl border border-[#C27803]/25 bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E] leading-relaxed">
                This restaurant directory has not been synced to Firestore yet. Ask the System Admin to seed restaurants before saving Paybill or Till details.
              </div>
            )}

            <div className="space-y-2">
              <label className="block text-xs font-medium text-[#5C5852]">
                Payment channel
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { key: 'paybill', label: 'Paybill' },
                    { key: 'till', label: 'Till (Buy Goods)' },
                    { key: '', label: 'Not set' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => {
                      setMpesaType(opt.key);
                      setMpesaError('');
                      setMpesaSavedNote('');
                    }}
                    className={`min-h-[42px] px-3 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                      mpesaType === opt.key
                        ? 'border-[#2D4F3C] bg-[#EAF0EC] text-[#171614]'
                        : 'border-[#E5E1D8] bg-[#FAF9F7] text-[#5C5852] hover:text-[#171614]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {mpesaType !== '' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="hotel-mpesa-number"
                      className="block text-xs font-medium text-[#5C5852] mb-1"
                    >
                      {mpesaType === 'paybill' ? 'Paybill business number' : 'Till number (Buy Goods)'}
                    </label>
                    <input
                      id="hotel-mpesa-number"
                      type="text"
                      inputMode="numeric"
                      required
                      maxLength={12}
                      value={mpesaNumber}
                      onChange={(e) => {
                        setMpesaNumber(e.target.value.replace(/\D/g, '').slice(0, 12));
                        setMpesaError('');
                        setMpesaSavedNote('');
                      }}
                      placeholder={mpesaType === 'paybill' ? 'e.g. 522522' : 'e.g. 8459210'}
                      className="w-full min-h-[44px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3.5 text-sm font-mono text-[#171614] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#2D4F3C]/30 focus:border-[#2D4F3C]"
                    />
                    <p className="mt-1 text-[11px] text-[#807A71]">Digits only (5–12 numbers).</p>
                  </div>

                  {mpesaType === 'paybill' ? (
                    <div>
                      <label
                        htmlFor="hotel-mpesa-account"
                        className="block text-xs font-medium text-[#5C5852] mb-1"
                      >
                        Account number / reference (optional)
                      </label>
                      <input
                        id="hotel-mpesa-account"
                        type="text"
                        maxLength={40}
                        value={mpesaAccount}
                        onChange={(e) => {
                          setMpesaAccount(e.target.value);
                          setMpesaSavedNote('');
                        }}
                        placeholder="Leave blank to use order code"
                        className="w-full min-h-[44px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3.5 text-sm text-[#171614] focus:outline-none focus:ring-2 focus:ring-[#2D4F3C]/30 focus:border-[#2D4F3C]"
                      />
                    </div>
                  ) : (
                    <div>
                      <label
                        htmlFor="hotel-mpesa-name-inline"
                        className="block text-xs font-medium text-[#5C5852] mb-1"
                      >
                        Registered business name (optional)
                      </label>
                      <input
                        id="hotel-mpesa-name-inline"
                        type="text"
                        maxLength={80}
                        value={mpesaName}
                        onChange={(e) => {
                          setMpesaName(e.target.value);
                          setMpesaSavedNote('');
                        }}
                        placeholder={`e.g. ${hotel.name.toUpperCase()}`}
                        className="w-full min-h-[44px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3.5 text-sm text-[#171614] focus:outline-none focus:ring-2 focus:ring-[#2D4F3C]/30 focus:border-[#2D4F3C]"
                      />
                    </div>
                  )}
                </div>

                {mpesaType === 'paybill' && (
                  <div>
                    <label
                      htmlFor="hotel-mpesa-name"
                      className="block text-xs font-medium text-[#5C5852] mb-1"
                    >
                      Registered business name (optional)
                    </label>
                    <input
                      id="hotel-mpesa-name"
                      type="text"
                      maxLength={80}
                      value={mpesaName}
                      onChange={(e) => {
                        setMpesaName(e.target.value);
                        setMpesaSavedNote('');
                      }}
                      placeholder={`e.g. ${hotel.name.toUpperCase()} LTD`}
                      className="w-full min-h-[44px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3.5 text-sm text-[#171614] focus:outline-none focus:ring-2 focus:ring-[#2D4F3C]/30 focus:border-[#2D4F3C]"
                    />
                    <p className="mt-1 text-[11px] text-[#807A71]">
                      Helps customers confirm the M-Pesa confirmation prompt matches your hotel.
                    </p>
                  </div>
                )}
              </>
            )}

            {mpesaError && (
              <p className="text-xs font-medium text-[#9E2A2B]" role="alert">
                {mpesaError}
              </p>
            )}
            {mpesaSavedNote && (
              <p className="text-xs font-medium text-[#2D4F3C]">{mpesaSavedNote}</p>
            )}

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="submit"
                disabled={savingMpesa || !hotelsSynced}
                className="min-h-[42px] px-5 rounded-lg bg-[#2D4F3C] text-white text-xs font-medium hover:bg-[#233E2F] disabled:opacity-60 transition-colors"
              >
                {savingMpesa ? 'Saving...' : 'Save payment details'}
              </button>
              {(hotel.mpesaNumber || mpesaNumber) && (
                <button
                  type="button"
                  disabled={savingMpesa || !hotelsSynced}
                  onClick={handleClearMpesa}
                  className="min-h-[42px] px-4 rounded-lg border border-[#E5E1D8] text-xs font-medium text-[#9E2A2B] hover:bg-[#FDF2F2] disabled:opacity-60 transition-colors"
                >
                  Clear
                </button>
              )}
            </div>
          </form>

          {/* Live Customer Preview */}
          <div className="lg:col-span-5 bg-white border border-[#E5E1D8] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#5C5852]">
              <Smartphone className="w-4 h-4 text-[#2D4F3C]" aria-hidden="true" />
              <span>Customer checkout preview</span>
            </div>

            {mpesaType !== '' && mpesaNumber.length >= 5 ? (
              <div className="rounded-xl border border-[#2D4F3C]/25 bg-[#F4F7F5] p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#5C5852]">
                      {mpesaType === 'paybill' ? 'M-Pesa Paybill' : 'M-Pesa Buy Goods Till'}
                    </p>
                    <p className="mt-0.5 font-mono text-xl font-semibold text-[#171614] tracking-wide tabular-nums">
                      {mpesaNumber}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyPreview}
                    className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg border border-[#2D4F3C]/25 bg-white text-xs font-medium text-[#2D4F3C] hover:bg-[#EAF0EC] transition-colors shrink-0"
                  >
                    {copiedPreview ? (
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

                {mpesaType === 'paybill' && (
                  <p className="text-xs text-[#5C5852]">
                    Account No:{' '}
                    <span className="font-mono font-semibold text-[#171614]">
                      {mpesaAccount.trim() || 'Your order code (e.g. TV-1042)'}
                    </span>
                  </p>
                )}

                {mpesaName.trim() && (
                  <p className="text-xs text-[#5C5852]">
                    Name: <span className="font-semibold text-[#171614]">{mpesaName.trim()}</span>
                  </p>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-[#E5E1D8] bg-[#FAF9F7] p-5 text-xs text-[#807A71] leading-relaxed">
                No Paybill or Till number configured yet. Customers choosing M-Pesa will see a prompt to pay on delivery or pickup.
              </div>
            )}

            <p className="text-[11px] text-[#807A71] leading-relaxed">
              Only your restaurant&apos;s own manager account and System Admin can change these payment numbers. Updates sync immediately to checkout and active M-Pesa orders.
            </p>
          </div>
          </div>
        </div>
      )}
      <OrderChatDrawer
        order={chatOrder}
        onClose={() => setChatOrder(null)}
        currentUserId={currentUserId}
        senderRole={isSystemAdmin ? 'admin' : 'hotel'}
        senderName={isSystemAdmin ? currentUserName || 'Cravio Support' : hotel.name}
      />
      <OrderReceiptModal
        order={receiptOrder}
        hotel={hotel}
        onClose={() => setReceiptOrder(null)}
      />
    </section>
  );
}
