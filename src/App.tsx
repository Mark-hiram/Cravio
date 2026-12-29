import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ArrowLeft,
  Building2,
  Clock,
  Heart,
  LocateFixed,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  User as UserIcon,
  UtensilsCrossed,
} from 'lucide-react';
import { AccountView } from './components/AccountView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { BrandLogo } from './components/BrandLogo';
import { CartDrawer } from './components/CartDrawer';
import { DishImage } from './components/DishImage';
import { DishModal } from './components/DishModal';
import { HotelPortalView } from './components/HotelPortalView';
import { NotificationBell } from './components/NotificationBell';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OrdersView } from './components/OrdersView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { StarRatingDisplay } from './components/StarRating';
import { DEFAULT_MENU, HERO_IMAGE, type Dish } from './data/defaultMenu';
import type { Hotel } from './data/hotels';
import { useHotels } from './hooks/useHotels';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './lib/firebase';
import { distanceKm, getCurrentGpsPosition, type GpsCoords } from './lib/gps';
import {
  ADMIN_EMAIL,
  DELIVERY_FEE_CENTS,
  formatMoney,
  FREE_DELIVERY_THRESHOLD_CENTS,
  generateOrderCode,
  isValidKenyanPhone,
  LIMITS,
  MENU_CATEGORIES,
  normalizeKenyanPhone,
  sanitizeId,
  truncate,
  type FulfillmentType,
  type MenuCategory,
  type OrderStatus,
  type PaymentMethod,
  VAT_RATE,
} from './lib/validation';
import type {
  AccountRole,
  AppView,
  CartItem,
  FavoriteDishRecord,
  HotelStaffRecord,
  OrderRecord,
  OrderReviewRecord,
  PromotionRecord,
  SavedAddress,
  SupportTicketCategory,
  SupportTicketRecord,
  SupportTicketStatus,
  UserProfile,
} from './types';

import { AuthModal } from './components/AuthModal';
import { HelpCenterView } from './components/HelpCenterView';
import { LegalView } from './components/LegalView';
import { ReviewsView } from './components/ReviewsView';
const CART_STORAGE_KEY = 'tava_nyeri_cart_v2';
const FAVORITES_STORAGE_KEY = 'tamubite_favorites_v1';
const APP_BACKDROP_IMAGE = '/src/assets/images/cravio_highland_backdrop_1797760976739.jpg';

type PendingAdd = {
  dish: Dish;
  qty: number;
  unitPriceCents: number;
  modifiersLabel: string;
  note: string;
  cartKey: string;
};

function loadSavedCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed
          .filter((item) => item && typeof item.hotelId === 'string' && typeof item.dishId === 'string')
          .slice(0, LIMITS.maxOrderItems)
      : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [view, setView] = useState<AppView>('menu');
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [menu, setMenu] = useState<Dish[]>(DEFAULT_MENU);
  const [menuSynced, setMenuSynced] = useState(false);

  const [selectedHotelId, setSelectedHotelId] = useState<string>('all');
  const [category, setCategory] = useState<'All' | 'Favorites' | MenuCategory>('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [fulfillment, setFulfillment] = useState<FulfillmentType>('delivery');

  const [cart, setCart] = useState<CartItem[]>(loadSavedCart);
  const [cartOpen, setCartOpen] = useState(false);
  const [bagBounceKey, setBagBounceKey] = useState(0);
  const [selectedDish, setSelectedDish] = useState<Dish | null>(null);
  const [pendingSwitchAdd, setPendingSwitchAdd] = useState<PendingAdd | null>(null);

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [portalOrders, setPortalOrders] = useState<OrderRecord[]>([]);
  const [adminOrders, setAdminOrders] = useState<OrderRecord[]>([]);
  const [staffAssignment, setStaffAssignment] = useState<HotelStaffRecord | null>(null);
  const [staffResolved, setStaffResolved] = useState(false);
  const [hotelStaff, setHotelStaff] = useState<HotelStaffRecord[]>([]);
  const [customers, setCustomers] = useState<UserProfile[]>([]);
  const [promotions, setPromotions] = useState<PromotionRecord[]>([]);
  const [mySupportTickets, setMySupportTickets] = useState<SupportTicketRecord[]>([]);
  const [mySupportTicketsLoading, setMySupportTicketsLoading] = useState(false);
  const [adminSupportTickets, setAdminSupportTickets] = useState<SupportTicketRecord[]>([]);
  const [adminPreviewHotelId, setAdminPreviewHotelId] = useState<string>('');
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [favorites, setFavorites] = useState<FavoriteDishRecord[]>(() => {
    try {
      const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((f) => f && typeof f.dishId === 'string' && typeof f.name === 'string')
        : [];
    } catch {
      return [];
    }
  });
  const [reviews, setReviews] = useState<OrderReviewRecord[]>([]);
  const [userPhone, setUserPhone] = useState('');
  const [userDefaultFulfillment, setUserDefaultFulfillment] = useState<FulfillmentType>('delivery');
  const inFlightOrderRef = useRef(false);

  const [userLocation, setUserLocation] = useState<GpsCoords | null>(null);
  const [locatingGps, setLocatingGps] = useState(false);

  const [toast, setToast] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [backdropImgFailed, setBackdropImgFailed] = useState(false);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2600);
  }, []);

  const isSystemAdmin =
    emailVerified && user?.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();

  const {
    hotels,
    activeHotels,
    hotelsSynced,
    getHotelById,
    seedHotels,
    saveHotel,
    deleteHotel,
    updateHotelMpesa,
    updateHotelDetails,
    toggleHotelActive,
  } = useHotels({
    authReady,
    isSystemAdmin,
    onToast: showToast,
  });

  const activeHotelIds = useMemo(
    () => new Set(activeHotels.map((h) => h.id)),
    [activeHotels],
  );

  const handleRequestGps = useCallback(async () => {
    setLocatingGps(true);
    try {
      const coords = await getCurrentGpsPosition();
      setUserLocation(coords);
      showToast('GPS enabled — showing nearest hotels first');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not enable GPS');
    } finally {
      setLocatingGps(false);
    }
  }, [showToast]);

  const sortedHotels = useMemo(() => {
    if (!userLocation) {
      return activeHotels.map((hotel) => ({ hotel, km: null as number | null }));
    }
    return activeHotels.map((hotel) => ({
      hotel,
      km: distanceKm(userLocation.lat, userLocation.lng, hotel.lat, hotel.lng),
    })).sort((a, b) => (a.km ?? 0) - (b.km ?? 0));
  }, [activeHotels, userLocation]);

  const reviewsByOrderId = useMemo(() => {
    const map: Record<string, OrderReviewRecord> = {};
    for (const review of reviews) {
      map[review.orderId] = review;
    }
    return map;
  }, [reviews]);

  const hotelRatingsMap = useMemo(() => {
    const map: Record<string, { count: number; foodAvg: number; serviceAvg: number; overallAvg: number }> = {};
    const grouped: Record<string, OrderReviewRecord[]> = {};
    for (const review of reviews) {
      if (!grouped[review.hotelId]) grouped[review.hotelId] = [];
      grouped[review.hotelId].push(review);
    }
    for (const [hid, list] of Object.entries(grouped)) {
      const foodAvg = list.reduce((s, r) => s + r.foodRating, 0) / list.length;
      const serviceAvg = list.reduce((s, r) => s + r.serviceRating, 0) / list.length;
      map[hid] = {
        count: list.length,
        foodAvg,
        serviceAvg,
        overallAvg: (foodAvg + serviceAvg) / 2,
      };
    }
    return map;
  }, [reviews]);

  const role: AccountRole = isSystemAdmin
    ? 'admin'
    : staffAssignment?.active
      ? 'hotel'
      : 'customer';

  const activePortalHotel: Hotel = useMemo(() => {
    if (isSystemAdmin) {
      return getHotelById(adminPreviewHotelId) ?? hotels[0];
    }
    return getHotelById(staffAssignment?.hotelId) ?? hotels[0];
  }, [isSystemAdmin, adminPreviewHotelId, staffAssignment, getHotelById, hotels]);

  const selectedHotel: Hotel | undefined = useMemo(
    () => (selectedHotelId === 'all' ? undefined : getHotelById(selectedHotelId)),
    [selectedHotelId, getHotelById],
  );

  const cartHotel: Hotel | undefined = useMemo(() => {
    const hid = cart[0]?.hotelId;
    return getHotelById(hid);
  }, [cart, getHotelById]);

  // Persist shopping bag locally for seamless reload & offline access
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);

  const syncVerifiedUserProfile = useCallback(async (nextUser: User) => {
    const userRef = doc(db, 'users', nextUser.uid);
    try {
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        await setDoc(userRef, {
          uid: nextUser.uid,
          displayName: truncate(nextUser.displayName || 'Guest Diner', 80),
          email: truncate(nextUser.email || '', 120),
          phone: '',
          defaultFulfillment: 'delivery',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        const data = snap.data();
        if (typeof data.phone === 'string') setUserPhone(data.phone);
        if (data.defaultFulfillment === 'pickup' || data.defaultFulfillment === 'delivery') {
          setUserDefaultFulfillment(data.defaultFulfillment);
        }
      }
    } catch (error) {
      console.warn('Could not sync user profile:', error);
    }

    const emailLower = (nextUser.email || '').trim().toLowerCase();
    if (emailLower) {
      try {
        const staffSnap = await getDoc(doc(db, 'hotelStaff', emailLower));
        if (staffSnap.exists()) {
          const s = staffSnap.data();
          setStaffAssignment({
            email: String(s.email ?? emailLower),
            displayName: String(s.displayName ?? nextUser.displayName ?? 'Hotel Manager'),
            hotelId: String(s.hotelId ?? ''),
            hotelName: String(s.hotelName ?? ''),
            active: Boolean(s.active),
            createdAt: s.createdAt ?? null,
            updatedAt: s.updatedAt ?? null,
          });
        } else {
          setStaffAssignment(null);
        }
      } catch {
        setStaffAssignment(null);
      }
    } else {
      setStaffAssignment(null);
    }
  }, []);

  // Listen to Firebase Auth state & resolve verified role (Customer, Hotel Manager, System Admin)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setEmailVerified(Boolean(nextUser?.emailVerified));

      if (nextUser && nextUser.emailVerified) {
        setStaffResolved(false);
        setAuthReady(true);
        await syncVerifiedUserProfile(nextUser);
        setStaffResolved(true);
      } else {
        setOrders([]);
        setPortalOrders([]);
        setAdminOrders([]);
        setStaffAssignment(null);
        setHotelStaff([]);
        setCustomers([]);
        setMySupportTickets([]);
        setAdminSupportTickets([]);
        setUserPhone('');
        setUserDefaultFulfillment('delivery');
        setAddresses([]);
        setAuthReady(true);
        setStaffResolved(true);
      }
    });
    return unsub;
  }, [syncVerifiedUserProfile]);

  // Live subscription to menu catalog so out-of-stock updates sync immediately to customers
  useEffect(() => {
    const q = query(collection(db, 'menuItems'), orderBy('sortOrder', 'asc'), limit(50));
    const unsub = onSnapshot(
      q,
      (snap) => {
        if (snap.empty) return;
        const hasHotels = snap.docs.some((d) => Boolean(d.data().hotelId));
        if (!hasHotels) return;
        const loaded: Dish[] = snap.docs.map((d) => {
          const data = d.data();
          const hid = typeof data.hotelId === 'string' ? data.hotelId : 'tava-choma-lounge';
          const hname = typeof data.hotelName === 'string' ? data.hotelName : '';
          return {
            id: d.id,
            hotelId: hid,
            hotelName: hname,
            name: String(data.name ?? ''),
            category: (data.category as MenuCategory) ?? 'Grill & Choma',
            description: String(data.description ?? ''),
            priceCents: Number(data.priceCents ?? 0),
            prepMinutes: Number(data.prepMinutes ?? 12),
            calories: typeof data.calories === 'number' ? data.calories : undefined,
            dietary: typeof data.dietary === 'string' ? data.dietary : undefined,
            imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : undefined,
            available: Boolean(data.available ?? true),
            featured: Boolean(data.featured ?? false),
            sortOrder: Number(data.sortOrder ?? 0),
          };
        });
        if (loaded.length >= DEFAULT_MENU.length) {
          // Full catalog published — keep Firestore as source of truth so deletions persist
          const optionLookup = new Map(DEFAULT_MENU.map((item) => [item.id, item.optionGroups]));
          setMenu(
            loaded.map((item) => ({
              ...item,
              optionGroups: optionLookup.get(item.id),
            })),
          );
          setMenuSynced(true);
        } else {
          // Partial catalog (e.g. hotel added dishes before full publish) — merge over defaults
          const merged = new Map<string, Dish>();
          for (const base of DEFAULT_MENU) merged.set(base.id, base);
          for (const item of loaded) {
            const base = merged.get(item.id);
            merged.set(item.id, base ? { ...base, ...item, optionGroups: base.optionGroups } : item);
          }
          setMenu(Array.from(merged.values()).sort((a, b) => a.sortOrder - b.sortOrder));
        }
      },
      (error) => {
        console.warn('Using bundled multi-hotel menu catalog:', error);
      },
    );
    return unsub;
  }, []);

  // Live subscription to verified diner reviews:
  // - Guests, customers, and system admins can view reviews across all hotels.
  // - Active hotel managers can ONLY query their own hotel's reviews (enforced by Firestore rules).
  useEffect(() => {
    if (!authReady || !staffResolved) return;
    const path = 'reviews';
    const isScopedHotelManager = role === 'hotel' && Boolean(staffAssignment?.hotelId);
    const q = isScopedHotelManager
      ? query(
          collection(db, path),
          where('hotelId', '==', staffAssignment!.hotelId),
          limit(100),
        )
      : query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));

    if (isScopedHotelManager) {
      setReviews((prev) => prev.filter((r) => r.hotelId === staffAssignment!.hotelId));
    }

    const unsub = onSnapshot(
      q,
      (snap) => {
        const loaded: OrderReviewRecord[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            orderId: d.id,
            orderCode: String(data.orderCode ?? ''),
            userId: String(data.userId ?? ''),
            reviewerName: String(data.reviewerName ?? 'Verified Diner'),
            hotelId: String(data.hotelId ?? ''),
            hotelName: String(data.hotelName ?? ''),
            foodRating: Number(data.foodRating ?? 5),
            serviceRating: Number(data.serviceRating ?? 5),
            comment: String(data.comment ?? ''),
            dishNames: Array.isArray(data.dishNames) ? data.dishNames.map(String) : [],
            createdAt: data.createdAt ?? null,
            updatedAt: data.updatedAt ?? null,
          };
        });
        if (isScopedHotelManager) {
          loaded.sort((a, b) => {
            const aSec = (a.createdAt as { seconds?: number } | null)?.seconds ?? 0;
            const bSec = (b.createdAt as { seconds?: number } | null)?.seconds ?? 0;
            return bSec - aSec;
          });
        }
        setReviews(loaded);
      },
      (error) => {
        setReviews([]);
        console.warn('Could not load diner reviews:', error);
      },
    );
    return unsub;
  }, [authReady, staffResolved, role, staffAssignment]);

  // Load customer saved addresses
  const fetchAddresses = useCallback(async (uid: string) => {
    const path = `users/${uid}/addresses`;
    try {
      const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(20));
      const snap = await getDocs(q);
      setAddresses(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            userId: String(data.userId ?? uid),
            label: String(data.label ?? 'Home'),
            street: String(data.street ?? ''),
            unit: typeof data.unit === 'string' ? data.unit : undefined,
            city: String(data.city ?? ''),
            postalCode: String(data.postalCode ?? ''),
            instructions: typeof data.instructions === 'string' ? data.instructions : undefined,
            createdAt: data.createdAt ?? null,
          };
        }),
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }, []);

  const uid = user?.uid ?? null;

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
    } catch {
      // ignore storage quota errors
    }
  }, [favorites]);

  const favoriteIds = useMemo(() => new Set(favorites.map((f) => f.dishId)), [favorites]);

  const fetchFavorites = useCallback(async (uid: string) => {
    const path = `users/${uid}/favorites`;
    try {
      const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(50));
      const snap = await getDocs(q);
      setFavorites(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            dishId: d.id,
            userId: String(data.userId ?? uid),
            hotelId: String(data.hotelId ?? ''),
            hotelName: String(data.hotelName ?? ''),
            name: String(data.name ?? ''),
            priceCents: Number(data.priceCents ?? 0),
            imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : undefined,
            createdAt: data.createdAt ?? null,
          };
        }),
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }, []);

  useEffect(() => {
    if (!authReady || !uid) return;
    void fetchAddresses(uid);
    void fetchFavorites(uid);
  }, [authReady, uid, fetchAddresses, fetchFavorites]);

  // Live subscription to customer's own orders
  useEffect(() => {
    if (!authReady || !uid) {
      setOrders([]);
      setOrdersLoading(false);
      return;
    }
    setOrdersLoading(true);
    const path = 'orders';
    const q = query(
      collection(db, path),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(25),
    );
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        setOrders(
          snapshot.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              orderCode: String(data.orderCode ?? ''),
              userId: String(data.userId ?? ''),
              hotelId: typeof data.hotelId === 'string' ? data.hotelId : undefined,
              hotelName: typeof data.hotelName === 'string' ? data.hotelName : undefined,
              customerName: String(data.customerName ?? ''),
              customerPhone: String(data.customerPhone ?? ''),
              fulfillment: (data.fulfillment as FulfillmentType) ?? 'delivery',
              deliveryAddress: String(data.deliveryAddress ?? ''),
              deliveryNotes: String(data.deliveryNotes ?? ''),
              paymentMethod: (data.paymentMethod as PaymentMethod) ?? 'mpesa_on_delivery',
              status: (data.status as OrderStatus) ?? 'received',
              items: Array.isArray(data.items) ? data.items : [],
              itemCount: Number(data.itemCount ?? 0),
              subtotalCents: Number(data.subtotalCents ?? 0),
              deliveryFeeCents: Number(data.deliveryFeeCents ?? 0),
              taxCents: Number(data.taxCents ?? 0),
              tipCents: Number(data.tipCents ?? 0),
              totalCents: Number(data.totalCents ?? 0),
              estimatedMinutes: Number(data.estimatedMinutes ?? 30),
              promoCode: typeof data.promoCode === 'string' && data.promoCode ? data.promoCode : undefined,
              discountCents: typeof data.discountCents === 'number' ? data.discountCents : undefined,
              paymentStatus: data.paymentStatus === 'paid' ? 'paid' : 'pending',
              paymentRef: typeof data.paymentRef === 'string' && data.paymentRef ? data.paymentRef : undefined,
              createdAt: data.createdAt ?? null,
              updatedAt: data.updatedAt ?? null,
            };
          }),
        );
        setOrdersLoading(false);
      },
      (error) => {
        setOrdersLoading(false);
        handleFirestoreError(error, OperationType.LIST, path);
      },
    );
    return unsub;
  }, [authReady, uid]);

  // Load assigned hotel manager accounts for System Admin Console
  const fetchHotelStaff = useCallback(async () => {
    const path = 'hotelStaff';
    try {
      const q = query(collection(db, path), limit(50));
      const snap = await getDocs(q);
      setHotelStaff(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            email: d.id,
            displayName: String(data.displayName ?? ''),
            hotelId: String(data.hotelId ?? ''),
            hotelName: String(data.hotelName ?? ''),
            active: Boolean(data.active),
            createdAt: data.createdAt ?? null,
            updatedAt: data.updatedAt ?? null,
          };
        }),
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }, []);

  const fetchCustomers = useCallback(async () => {
    const path = 'users';
    try {
      const q = query(collection(db, path), limit(100));
      const snap = await getDocs(q);
      setCustomers(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            uid: String(data.uid ?? d.id),
            displayName: String(data.displayName ?? 'Customer'),
            email: String(data.email ?? ''),
            phone: String(data.phone ?? ''),
            defaultFulfillment: data.defaultFulfillment === 'pickup' ? 'pickup' : 'delivery',
            createdAt: data.createdAt ?? null,
            updatedAt: data.updatedAt ?? null,
          };
        }),
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }, []);

  const fetchPromotions = useCallback(async () => {
    const path = 'promotions';
    try {
      const q = query(collection(db, path), limit(50));
      const snap = await getDocs(q);
      setPromotions(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            code: String(data.code ?? ''),
            title: String(data.title ?? ''),
            description: String(data.description ?? ''),
            discountType: data.discountType === 'fixed_cents' ? 'fixed_cents' : 'percent',
            discountValue: Number(data.discountValue ?? 0),
            minOrderCents: Number(data.minOrderCents ?? 0),
            hotelId: String(data.hotelId ?? ''),
            active: Boolean(data.active),
            createdAt: data.createdAt ?? null,
            updatedAt: data.updatedAt ?? null,
          };
        }),
      );
    } catch (error) {
      console.warn('Could not load promotions:', error);
    }
  }, []);

  useEffect(() => {
    void fetchPromotions();
  }, [fetchPromotions]);

  useEffect(() => {
    if (!authReady || !uid || !isSystemAdmin || view !== 'admin') return;
    void fetchHotelStaff();
    void fetchCustomers();
    void fetchPromotions();
  }, [authReady, uid, isSystemAdmin, view, fetchHotelStaff, fetchCustomers, fetchPromotions]);

  // Live subscription to the signed-in customer's own support tickets when viewing Help Center
  useEffect(() => {
    if (!authReady || !uid || view !== 'help') return;
    setMySupportTicketsLoading(true);
    const path = 'supportTickets';
    const q = query(
      collection(db, path),
      where('userId', '==', uid),
      limit(30),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: SupportTicketRecord[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              userId: String(data.userId ?? ''),
              userName: String(data.userName ?? ''),
              userEmail: String(data.userEmail ?? ''),
              category: (data.category as SupportTicketCategory) ?? 'order_issue',
              subject: String(data.subject ?? ''),
              message: String(data.message ?? ''),
              orderCode: data.orderCode ? String(data.orderCode) : undefined,
              hotelName: data.hotelName ? String(data.hotelName) : undefined,
              status: (data.status as SupportTicketStatus) ?? 'open',
              adminReply: data.adminReply ? String(data.adminReply) : undefined,
              createdAt: data.createdAt ?? null,
              updatedAt: data.updatedAt ?? null,
            };
          })
          .sort((a, b) => {
            const ta = a.createdAt?.toMillis?.() ?? 0;
            const tb = b.createdAt?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setMySupportTickets(list);
        setMySupportTicketsLoading(false);
      },
      (error) => {
        setMySupportTicketsLoading(false);
        console.warn('Could not load support tickets:', error);
      },
    );
    return unsub;
  }, [authReady, uid, view]);

  // Live subscription to all customer support tickets for the single System Admin Console
  useEffect(() => {
    if (!authReady || !uid || !isSystemAdmin || view !== 'admin') return;
    const path = 'supportTickets';
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(50));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setAdminSupportTickets(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              userId: String(data.userId ?? ''),
              userName: String(data.userName ?? ''),
              userEmail: String(data.userEmail ?? ''),
              category: (data.category as SupportTicketCategory) ?? 'order_issue',
              subject: String(data.subject ?? ''),
              message: String(data.message ?? ''),
              orderCode: data.orderCode ? String(data.orderCode) : undefined,
              hotelName: data.hotelName ? String(data.hotelName) : undefined,
              status: (data.status as SupportTicketStatus) ?? 'open',
              adminReply: data.adminReply ? String(data.adminReply) : undefined,
              createdAt: data.createdAt ?? null,
              updatedAt: data.updatedAt ?? null,
            };
          }),
        );
      },
      (error) => {
        console.warn('Could not load admin support tickets:', error);
      },
    );
    return unsub;
  }, [authReady, uid, isSystemAdmin, view]);

  // Live subscription to orders for the active Hotel Portal (scoped by hotelId to satisfy rules)
  useEffect(() => {
    const canAccessPortal = isSystemAdmin || Boolean(staffAssignment?.active);
    if (!authReady || !uid || !canAccessPortal || view !== 'hotel') return;
    const path = 'orders';
    const q = query(
      collection(db, path),
      where('hotelId', '==', activePortalHotel.id),
      orderBy('createdAt', 'desc'),
      limit(50),
    );
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        setPortalOrders(
          snapshot.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              orderCode: String(data.orderCode ?? ''),
              userId: String(data.userId ?? ''),
              hotelId: typeof data.hotelId === 'string' ? data.hotelId : undefined,
              hotelName: typeof data.hotelName === 'string' ? data.hotelName : undefined,
              customerName: String(data.customerName ?? ''),
              customerPhone: String(data.customerPhone ?? ''),
              fulfillment: (data.fulfillment as FulfillmentType) ?? 'delivery',
              deliveryAddress: String(data.deliveryAddress ?? ''),
              deliveryNotes: String(data.deliveryNotes ?? ''),
              paymentMethod: (data.paymentMethod as PaymentMethod) ?? 'mpesa_on_delivery',
              status: (data.status as OrderStatus) ?? 'received',
              items: Array.isArray(data.items) ? data.items : [],
              itemCount: Number(data.itemCount ?? 0),
              subtotalCents: Number(data.subtotalCents ?? 0),
              deliveryFeeCents: Number(data.deliveryFeeCents ?? 0),
              taxCents: Number(data.taxCents ?? 0),
              tipCents: Number(data.tipCents ?? 0),
              totalCents: Number(data.totalCents ?? 0),
              estimatedMinutes: Number(data.estimatedMinutes ?? 30),
              promoCode: typeof data.promoCode === 'string' && data.promoCode ? data.promoCode : undefined,
              discountCents: typeof data.discountCents === 'number' ? data.discountCents : undefined,
              paymentStatus: data.paymentStatus === 'paid' ? 'paid' : 'pending',
              paymentRef: typeof data.paymentRef === 'string' && data.paymentRef ? data.paymentRef : undefined,
              createdAt: data.createdAt ?? null,
              updatedAt: data.updatedAt ?? null,
            };
          }),
        );
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      },
    );
    return unsub;
  }, [authReady, uid, isSystemAdmin, staffAssignment, activePortalHotel.id, view]);

  // Live subscription to all county-wide tickets for System Admin Console only
  useEffect(() => {
    if (!authReady || !uid || !isSystemAdmin || view !== 'admin') return;
    const path = 'orders';
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(50));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        setAdminOrders(
          snapshot.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              orderCode: String(data.orderCode ?? ''),
              userId: String(data.userId ?? ''),
              hotelId: typeof data.hotelId === 'string' ? data.hotelId : undefined,
              hotelName: typeof data.hotelName === 'string' ? data.hotelName : undefined,
              customerName: String(data.customerName ?? ''),
              customerPhone: String(data.customerPhone ?? ''),
              fulfillment: (data.fulfillment as FulfillmentType) ?? 'delivery',
              deliveryAddress: String(data.deliveryAddress ?? ''),
              deliveryNotes: String(data.deliveryNotes ?? ''),
              paymentMethod: (data.paymentMethod as PaymentMethod) ?? 'mpesa_on_delivery',
              status: (data.status as OrderStatus) ?? 'received',
              items: Array.isArray(data.items) ? data.items : [],
              itemCount: Number(data.itemCount ?? 0),
              subtotalCents: Number(data.subtotalCents ?? 0),
              deliveryFeeCents: Number(data.deliveryFeeCents ?? 0),
              taxCents: Number(data.taxCents ?? 0),
              tipCents: Number(data.tipCents ?? 0),
              totalCents: Number(data.totalCents ?? 0),
              estimatedMinutes: Number(data.estimatedMinutes ?? 30),
              promoCode: typeof data.promoCode === 'string' && data.promoCode ? data.promoCode : undefined,
              discountCents: typeof data.discountCents === 'number' ? data.discountCents : undefined,
              paymentStatus: data.paymentStatus === 'paid' ? 'paid' : 'pending',
              paymentRef: typeof data.paymentRef === 'string' && data.paymentRef ? data.paymentRef : undefined,
              createdAt: data.createdAt ?? null,
              updatedAt: data.updatedAt ?? null,
            };
          }),
        );
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      },
    );
    return unsub;
  }, [authReady, uid, isSystemAdmin, view]);

  const openAuthModal = () => setAuthModalOpen(true);

  const handleGoogleSignIn = async () => {
    await signInWithPopup(auth, googleProvider);
    showToast('Signed in with Google');
  };

  const handleEmailSignIn = async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    setEmailVerified(Boolean(cred.user.emailVerified));
    showToast(
      cred.user.emailVerified
        ? 'Signed in successfully'
        : 'Signed in — verify your email to place orders',
    );
  };

  const handleEmailSignUp = async (name: string, email: string, password: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    if (name) {
      await updateProfile(cred.user, { displayName: truncate(name, 80) });
    }
    await sendEmailVerification(cred.user);
    setUser(auth.currentUser);
    setEmailVerified(Boolean(cred.user.emailVerified));
    showToast('Account created — check your inbox to verify');
  };

  const handleResetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email);
    showToast('Password reset email sent');
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
    showToast('Verification email sent');
  };

  const handleRefreshVerification = async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    const verified = Boolean(auth.currentUser.emailVerified);
    setUser(auth.currentUser);
    setEmailVerified(verified);
    if (verified) {
      await syncVerifiedUserProfile(auth.currentUser);
      showToast('Email verified — you are ready to order!');
    }
    return verified;
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setEmailVerified(false);
    setView('menu');
    showToast('Signed out');
  };

  const commitAddToCart = (payload: PendingAdd, replaceExisting: boolean) => {
    const base = replaceExisting ? [] : cart;
    const existingIdx = base.findIndex((item) => item.cartKey === payload.cartKey);

    if (existingIdx < 0 && base.length >= LIMITS.maxOrderItems) {
      showToast('Maximum 20 unique dishes per order');
      return;
    }

    if (existingIdx >= 0 && base[existingIdx].qty >= LIMITS.maxQtyPerItem) {
      showToast(`Maximum ${LIMITS.maxQtyPerItem} of this item per order`);
      return;
    }

    setCart((prev) => {
      const currentBase = replaceExisting ? [] : prev;
      const idx = currentBase.findIndex((item) => item.cartKey === payload.cartKey);
      if (idx >= 0) {
        const updated = [...currentBase];
        updated[idx] = {
          ...updated[idx],
          qty: Math.min(LIMITS.maxQtyPerItem, updated[idx].qty + payload.qty),
        };
        return updated;
      }
      if (currentBase.length >= LIMITS.maxOrderItems) {
        return currentBase;
      }
      return [
        ...currentBase,
        {
          cartKey: payload.cartKey,
          dishId: payload.dish.id,
          hotelId: payload.dish.hotelId,
          hotelName: payload.dish.hotelName,
          name: payload.dish.name,
          imageUrl: payload.dish.imageUrl,
          basePriceCents: payload.dish.priceCents,
          unitPriceCents: payload.unitPriceCents,
          qty: payload.qty,
          modifiersLabel: payload.modifiersLabel,
          note: payload.note,
        },
      ];
    });
    setBagBounceKey((k) => k + 1);
    showToast(`Added ${payload.dish.name} to bag`);
  };

  const handleAddToCart = (payload: PendingAdd) => {
    if (cart.length > 0 && cart[0].hotelId !== payload.dish.hotelId) {
      setPendingSwitchAdd(payload);
      return;
    }
    commitAddToCart(payload, false);
  };

  const handleUpdateQty = (cartKey: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.cartKey === cartKey ? { ...item, qty: item.qty + delta } : item,
        )
        .filter((item) => item.qty > 0),
    );
  };

  const handleRemoveItem = (cartKey: string) => {
    setCart((prev) => prev.filter((item) => item.cartKey !== cartKey));
  };

  const handleClearCart = () => setCart([]);

  const handlePlaceOrder = async (payload: {
    customerName: string;
    customerPhone: string;
    fulfillment: FulfillmentType;
    deliveryAddress: string;
    deliveryNotes: string;
    paymentMethod: PaymentMethod;
    tipCents: number;
    promoCode?: string;
    discountCents?: number;
  }) => {
    if (!user || cart.length === 0) return;
    const normalizedPhone = truncate(normalizeKenyanPhone(payload.customerPhone), LIMITS.phoneMax);
    if (!isValidKenyanPhone(normalizedPhone)) {
      throw new Error('Please add a valid Kenyan phone number (e.g. 0712 345 678 or +254 712 345 678) before ordering.');
    }
    if (inFlightOrderRef.current) {
      throw new Error('Your order is already being sent — please wait a moment.');
    }
    inFlightOrderRef.current = true;

    const orderHotelId = cart[0].hotelId;
    const orderHotelName = cart[0].hotelName;
    const activeHotel = getHotelById(orderHotelId);
    const fee = activeHotel?.deliveryFeeCents ?? DELIVERY_FEE_CENTS;
    const freeThreshold = activeHotel?.freeDeliveryThresholdCents ?? FREE_DELIVERY_THRESHOLD_CENTS;

    const orderId = sanitizeId(`ord-${Date.now()}-${Math.floor(Math.random() * 10000)}`);
    const subtotalCents = cart.reduce((sum, item) => sum + item.unitPriceCents * item.qty, 0);
    const itemCount = cart.reduce((sum, item) => sum + item.qty, 0);

    let appliedPromoCode = '';
    let appliedDiscountCents = 0;
    if (payload.promoCode) {
      const normalizedCode = payload.promoCode.trim().toUpperCase();
      const promo = promotions.find(
        (p) =>
          p.active &&
          p.code.toUpperCase() === normalizedCode &&
          (!p.hotelId || p.hotelId === orderHotelId) &&
          subtotalCents >= p.minOrderCents,
      );
      if (promo) {
        appliedPromoCode = promo.code.toUpperCase();
        appliedDiscountCents =
          promo.discountType === 'percent'
            ? Math.min(subtotalCents, Math.round((subtotalCents * promo.discountValue) / 100))
            : Math.min(subtotalCents, Math.round(promo.discountValue));
      }
    }

    const deliveryFeeCents =
      payload.fulfillment === 'delivery' && subtotalCents > 0
        ? subtotalCents >= freeThreshold
          ? 0
          : fee
        : 0;
    const taxCents = Math.round(subtotalCents * VAT_RATE);
    const totalCents = Math.max(
      0,
      subtotalCents - appliedDiscountCents + deliveryFeeCents + taxCents + payload.tipCents,
    );
    const estimatedMinutes =
      payload.fulfillment === 'pickup' ? (activeHotel?.pickupMinutes ?? 20) : 30;

    const items = cart.slice(0, LIMITS.maxOrderItems).map((item) => ({
      dishId: sanitizeId(item.dishId),
      name: truncate(item.name, LIMITS.dishNameMax),
      qty: Math.max(1, Math.min(LIMITS.maxQtyPerItem, Math.round(item.qty))),
      unitPriceCents: Math.max(0, Math.round(item.unitPriceCents)),
      modifiersLabel: truncate(item.modifiersLabel || '', LIMITS.modifiersLabelMax),
      note: truncate(item.note || '', LIMITS.itemNoteMax),
    }));

    const orderCode = generateOrderCode();
    const orderDocPath = `orders/${orderId}`;
    try {
      const orderDoc: Record<string, unknown> = {
        orderCode,
        userId: user.uid,
        hotelId: sanitizeId(orderHotelId),
        hotelName: truncate(orderHotelName, LIMITS.dishNameMax),
        customerName: truncate(payload.customerName, LIMITS.customerNameMax),
        customerPhone: normalizedPhone,
        fulfillment: payload.fulfillment,
        deliveryAddress: truncate(payload.deliveryAddress, LIMITS.addressMax),
        deliveryNotes: truncate(payload.deliveryNotes, LIMITS.notesMax),
        paymentMethod: payload.paymentMethod,
        paymentStatus: 'pending',
        status: 'received',
        items,
        itemCount,
        subtotalCents,
        deliveryFeeCents,
        taxCents,
        tipCents: payload.tipCents,
        totalCents,
        estimatedMinutes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (appliedPromoCode && appliedDiscountCents > 0) {
        orderDoc.promoCode = appliedPromoCode;
        orderDoc.discountCents = appliedDiscountCents;
      }
      await setDoc(doc(db, 'orders', orderId), orderDoc);

      await updateDoc(doc(db, 'users', user.uid), {
        phone: normalizedPhone,
        defaultFulfillment: payload.fulfillment,
        updatedAt: serverTimestamp(),
      }).catch(() => {});

      setUserPhone(normalizedPhone);
      setUserDefaultFulfillment(payload.fulfillment);
      setCart([]);
      setView('orders');
      showToast(`Order ${orderCode} sent to ${orderHotelName}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, orderDocPath);
    } finally {
      inFlightOrderRef.current = false;
    }
  };

  const handleUpdateProfile = async (payload: {
    displayName: string;
    phone: string;
    defaultFulfillment: FulfillmentType;
  }) => {
    if (!user || !emailVerified) return;
    const cleanName = truncate(payload.displayName, LIMITS.customerNameMax);
    const cleanPhone = truncate(payload.phone, LIMITS.phoneMax);
    const path = `users/${user.uid}`;
    try {
      if (user.displayName !== cleanName) {
        await updateProfile(user, { displayName: cleanName });
      }
      await updateDoc(doc(db, 'users', user.uid), {
        displayName: cleanName,
        phone: cleanPhone,
        defaultFulfillment: payload.defaultFulfillment,
        updatedAt: serverTimestamp(),
      });
      setUserPhone(cleanPhone);
      setUserDefaultFulfillment(payload.defaultFulfillment);
      setFulfillment(payload.defaultFulfillment);
      showToast('Profile updated');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const handleCreatePromotion = async (payload: {
    code: string;
    title: string;
    description: string;
    discountType: 'percent' | 'fixed_cents';
    discountValue: number;
    minOrderCents: number;
    hotelId: string;
  }) => {
    const id = sanitizeId(payload.code.toLowerCase());
    const path = `promotions/${id}`;
    try {
      await setDoc(doc(db, 'promotions', id), {
        code: payload.code,
        title: truncate(payload.title, 80),
        description: truncate(payload.description, 200),
        discountType: payload.discountType,
        discountValue: Math.round(payload.discountValue),
        minOrderCents: Math.max(0, Math.round(payload.minOrderCents)),
        hotelId: payload.hotelId ? sanitizeId(payload.hotelId) : '',
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await fetchPromotions();
      showToast(`Promotion ${payload.code} published`);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  };

  const handleTogglePromotionActive = async (promo: PromotionRecord) => {
    const path = `promotions/${promo.id}`;
    try {
      await updateDoc(doc(db, 'promotions', promo.id), {
        active: !promo.active,
        updatedAt: serverTimestamp(),
      });
      setPromotions((prev) =>
        prev.map((p) => (p.id === promo.id ? { ...p, active: !p.active } : p)),
      );
      showToast(`${promo.code} ${!promo.active ? 'activated' : 'paused'}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const handleDeletePromotion = async (promoId: string) => {
    const path = `promotions/${promoId}`;
    try {
      await deleteDoc(doc(db, 'promotions', promoId));
      setPromotions((prev) => prev.filter((p) => p.id !== promoId));
      showToast('Promotion removed');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const handleSubmitSupportTicket = async (payload: {
    category: SupportTicketCategory;
    subject: string;
    message: string;
    orderCode?: string;
    hotelName?: string;
  }) => {
    if (!user || !emailVerified) return;
    const id = sanitizeId(`sup-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
    const path = `supportTickets/${id}`;
    const docData: Record<string, unknown> = {
      id,
      userId: user.uid,
      userName: truncate(user.displayName || user.email?.split('@')[0] || 'Customer', 80),
      userEmail: truncate(user.email || 'unknown@cravio.co.ke', 120),
      category: payload.category,
      subject: truncate(payload.subject, 100),
      message: truncate(payload.message, 1000),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (payload.orderCode?.trim()) {
      docData.orderCode = truncate(payload.orderCode, 16);
    }
    if (payload.hotelName?.trim()) {
      docData.hotelName = truncate(payload.hotelName, 80);
    }
    try {
      await setDoc(doc(db, 'supportTickets', id), docData);
      showToast('Support request sent to Cravio');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
      throw error;
    }
  };

  const handleUpdateSupportTicket = async (
    ticketId: string,
    payload: { status: SupportTicketStatus; adminReply: string },
  ) => {
    const path = `supportTickets/${ticketId}`;
    try {
      const updates: Record<string, unknown> = {
        status: payload.status,
        updatedAt: serverTimestamp(),
      };
      if (payload.adminReply.trim()) {
        updates.adminReply = truncate(payload.adminReply, 1000);
      }
      await updateDoc(doc(db, 'supportTickets', ticketId), updates);
      showToast('Support ticket updated');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
      throw error;
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    const path = `orders/${orderId}`;
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      showToast('Order cancelled');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const handleSavePaymentRef = async (orderId: string, rawRef: string) => {
    const cleanRef = rawRef.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 24);
    if (!cleanRef) return;
    const path = `orders/${orderId}`;
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        paymentRef: cleanRef,
        updatedAt: serverTimestamp(),
      });
      showToast(`M-Pesa code ${cleanRef} saved for verification`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
      throw error;
    }
  };

  const handleTogglePaymentStatus = async (order: OrderRecord) => {
    const nextStatus = order.paymentStatus === 'paid' ? 'pending' : 'paid';
    const path = `orders/${order.id}`;
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        paymentStatus: nextStatus,
        updatedAt: serverTimestamp(),
      });
      showToast(
        nextStatus === 'paid'
          ? `Payment verified for ${order.orderCode}`
          : `Payment reset to pending for ${order.orderCode}`,
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const handleSubmitReview = async (
    order: OrderRecord,
    payload: { foodRating: number; serviceRating: number; comment: string },
    existingReview?: OrderReviewRecord,
  ) => {
    if (!user) return;
    const path = `reviews/${order.id}`;
    const reviewRef = doc(db, 'reviews', order.id);
    const cleanComment = truncate(payload.comment, 400);
    const foodRating = Math.max(1, Math.min(5, Math.round(payload.foodRating)));
    const serviceRating = Math.max(1, Math.min(5, Math.round(payload.serviceRating)));

    try {
      if (existingReview) {
        await updateDoc(reviewRef, {
          foodRating,
          serviceRating,
          comment: cleanComment,
          updatedAt: serverTimestamp(),
        });
        showToast('Your review has been updated');
      } else {
        const hotelId = sanitizeId(order.hotelId ?? hotels[0]?.id ?? 'hotel');
        const hotelName = truncate(
          order.hotelName ?? getHotelById(hotelId)?.name ?? hotels[0]?.name ?? 'Restaurant',
          80,
        );
        const dishNames = order.items
          .map((item) => truncate(item.name, 80))
          .filter(Boolean)
          .slice(0, 10);
        const reviewerName = truncate(
          order.customerName || user.displayName || 'Verified Diner',
          80,
        );

        await setDoc(reviewRef, {
          orderId: order.id,
          orderCode: order.orderCode,
          userId: user.uid,
          reviewerName,
          hotelId,
          hotelName,
          foodRating,
          serviceRating,
          comment: cleanComment,
          dishNames: dishNames.length > 0 ? dishNames : ['Signature dish'],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast('Thank you for reviewing your meal!');
      }
    } catch (error) {
      handleFirestoreError(
        error,
        existingReview ? OperationType.UPDATE : OperationType.CREATE,
        path,
      );
    }
  };

  const handleAdvanceOrder = async (orderId: string, nextStatus: OrderStatus) => {
    const path = `orders/${orderId}`;
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      showToast(`Order moved to ${nextStatus.replaceAll('_', ' ')}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const handleUpdateOrderEta = async (orderId: string, estimatedMinutes: number) => {
    const path = `orders/${orderId}`;
    const safeEta = Math.max(5, Math.min(240, Math.round(estimatedMinutes)));
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        estimatedMinutes: safeEta,
        updatedAt: serverTimestamp(),
      });
      showToast(`ETA updated to ${safeEta} min`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const handleToggleAvailability = async (dish: Dish) => {
    const path = `menuItems/${dish.id}`;
    const dishRef = doc(db, 'menuItems', dish.id);
    const nextAvailable = !dish.available;
    try {
      const existing = await getDoc(dishRef);
      if (existing.exists()) {
        await updateDoc(dishRef, {
          available: nextAvailable,
          updatedAt: serverTimestamp(),
        });
      } else {
        const docPayload: Record<string, unknown> = {
          hotelId: sanitizeId(dish.hotelId),
          hotelName: truncate(dish.hotelName, LIMITS.dishNameMax),
          name: truncate(dish.name, LIMITS.dishNameMax),
          category: dish.category,
          description: truncate(dish.description, LIMITS.dishDescMax),
          priceCents: Math.max(0, Math.round(dish.priceCents)),
          prepMinutes: Math.max(1, Math.min(240, Math.round(dish.prepMinutes))),
          available: nextAvailable,
          featured: Boolean(dish.featured),
          sortOrder: Math.max(0, Math.min(1000, Math.round(dish.sortOrder))),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (typeof dish.calories === 'number') docPayload.calories = dish.calories;
        if (dish.dietary) docPayload.dietary = truncate(dish.dietary, LIMITS.dietaryMax);
        if (dish.imageUrl) docPayload.imageUrl = truncate(dish.imageUrl, LIMITS.imageUrlMax);
        await setDoc(dishRef, docPayload);
      }
      setMenu((prev) =>
        prev.map((d) => (d.id === dish.id ? { ...d, available: nextAvailable } : d)),
      );
      showToast(`${dish.name} marked ${nextAvailable ? 'in stock' : 'out of stock'}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const handleSeedMenu = async () => {
    if (!isSystemAdmin) {
      showToast('Only the verified System Admin can publish all hotel menus');
      return;
    }
    try {
      const existingSnap = await getDocs(query(collection(db, 'menuItems'), limit(100)));
      const existingIds = new Set(existingSnap.docs.map((d) => d.id));
      const batch = writeBatch(db);
      for (const dish of DEFAULT_MENU) {
        const docId = sanitizeId(dish.id);
        const ref = doc(db, 'menuItems', docId);
        const payload: Record<string, unknown> = {
          hotelId: sanitizeId(dish.hotelId),
          hotelName: truncate(dish.hotelName, LIMITS.dishNameMax),
          name: truncate(dish.name, LIMITS.dishNameMax),
          category: dish.category,
          description: truncate(dish.description, LIMITS.dishDescMax),
          priceCents: Math.max(0, Math.round(dish.priceCents)),
          prepMinutes: Math.max(1, Math.min(240, Math.round(dish.prepMinutes))),
          available: Boolean(dish.available),
          featured: Boolean(dish.featured),
          sortOrder: Math.max(0, Math.min(1000, Math.round(dish.sortOrder))),
          updatedAt: serverTimestamp(),
        };
        if (typeof dish.calories === 'number') {
          payload.calories = Math.max(0, Math.min(10000, Math.round(dish.calories)));
        }
        if (dish.dietary) payload.dietary = truncate(dish.dietary, LIMITS.dietaryMax);
        if (dish.imageUrl) payload.imageUrl = truncate(dish.imageUrl, LIMITS.imageUrlMax);

        if (existingIds.has(docId)) {
          batch.update(ref, payload);
        } else {
          batch.set(ref, {
            ...payload,
            createdAt: serverTimestamp(),
          });
        }
      }
      await batch.commit();
      setMenuSynced(true);
      showToast('All hotel menus published to Firestore');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'menuItems');
    }
  };

  const handleAddDish = async (payload: {
    hotelId: string;
    hotelName: string;
    name: string;
    category: MenuCategory;
    description: string;
    priceCents: number;
    prepMinutes: number;
    dietary: string;
    imageUrl: string;
  }) => {
    const dishId = sanitizeId(`dish-${payload.hotelId}-${Date.now()}`);
    const path = `menuItems/${dishId}`;
    const sortOrder = Math.min(1000, menu.length + 1);
    try {
      const docPayload: Record<string, unknown> = {
        hotelId: sanitizeId(payload.hotelId),
        hotelName: truncate(payload.hotelName, LIMITS.dishNameMax),
        name: truncate(payload.name, LIMITS.dishNameMax),
        category: payload.category,
        description: truncate(payload.description, LIMITS.dishDescMax),
        priceCents: Math.max(0, Math.round(payload.priceCents)),
        prepMinutes: Math.max(1, Math.min(240, Math.round(payload.prepMinutes))),
        available: true,
        featured: false,
        sortOrder,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (payload.dietary) {
        docPayload.dietary = truncate(payload.dietary, LIMITS.dietaryMax);
      }
      if (payload.imageUrl) {
        docPayload.imageUrl = truncate(payload.imageUrl, LIMITS.imageUrlMax);
      }
      await setDoc(doc(db, 'menuItems', dishId), docPayload);
      setMenu((prev) => [
        ...prev,
        {
          id: dishId,
          hotelId: payload.hotelId,
          hotelName: payload.hotelName,
          name: payload.name,
          category: payload.category,
          description: payload.description,
          priceCents: payload.priceCents,
          prepMinutes: payload.prepMinutes,
          dietary: payload.dietary || undefined,
          imageUrl: payload.imageUrl || undefined,
          available: true,
          featured: false,
          sortOrder,
        },
      ]);
      showToast(`${payload.name} added to ${payload.hotelName}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  };

  const handleUpdateDish = async (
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
  ) => {
    const path = `menuItems/${dish.id}`;
    const dishRef = doc(db, 'menuItems', dish.id);
    try {
      const existing = await getDoc(dishRef);
      const baseFields: Record<string, unknown> = {
        hotelId: sanitizeId(dish.hotelId),
        hotelName: truncate(dish.hotelName, LIMITS.dishNameMax),
        name: truncate(updates.name, LIMITS.dishNameMax),
        category: updates.category,
        description: truncate(updates.description, LIMITS.dishDescMax),
        priceCents: Math.max(0, Math.round(updates.priceCents)),
        prepMinutes: Math.max(1, Math.min(240, Math.round(updates.prepMinutes))),
        available: dish.available,
        featured: Boolean(dish.featured),
        sortOrder: Math.max(0, Math.min(1000, Math.round(dish.sortOrder))),
        updatedAt: serverTimestamp(),
      };
      if (updates.dietary) baseFields.dietary = truncate(updates.dietary, LIMITS.dietaryMax);
      if (updates.imageUrl) baseFields.imageUrl = truncate(updates.imageUrl, LIMITS.imageUrlMax);

      if (existing.exists()) {
        await updateDoc(dishRef, {
          name: baseFields.name,
          category: baseFields.category,
          description: baseFields.description,
          priceCents: baseFields.priceCents,
          prepMinutes: baseFields.prepMinutes,
          dietary: truncate(updates.dietary || '', LIMITS.dietaryMax),
          imageUrl: truncate(updates.imageUrl || '', LIMITS.imageUrlMax),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(dishRef, {
          ...baseFields,
          createdAt: serverTimestamp(),
        });
      }

      setMenu((prev) =>
        prev.map((d) =>
          d.id === dish.id
            ? {
                ...d,
                name: updates.name,
                category: updates.category,
                description: updates.description,
                priceCents: updates.priceCents,
                prepMinutes: updates.prepMinutes,
                dietary: updates.dietary || undefined,
                imageUrl: updates.imageUrl || undefined,
              }
            : d,
        ),
      );
      showToast(`${updates.name} updated`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const handleDeleteDish = async (dish: Dish) => {
    const path = `menuItems/${dish.id}`;
    const dishRef = doc(db, 'menuItems', dish.id);
    try {
      const existing = await getDoc(dishRef);
      if (existing.exists()) {
        await deleteDoc(dishRef);
      }
      setMenu((prev) => prev.filter((d) => d.id !== dish.id));
      showToast(`${dish.name} removed from ${dish.hotelName}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const handleAssignHotelStaff = async (payload: {
    email: string;
    displayName: string;
    hotelId: string;
    hotelName: string;
  }) => {
    const emailKey = payload.email.trim().toLowerCase();
    const path = `hotelStaff/${emailKey}`;
    try {
      await setDoc(doc(db, 'hotelStaff', emailKey), {
        email: emailKey,
        displayName: truncate(payload.displayName, 80),
        hotelId: sanitizeId(payload.hotelId),
        hotelName: truncate(payload.hotelName, 80),
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await fetchHotelStaff();
      showToast(`Granted ${payload.hotelName} access to ${emailKey}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  };

  const handleUpdateHotelStaff = async (
    staff: HotelStaffRecord,
    updates: { displayName: string; hotelId: string; hotelName: string },
  ) => {
    const path = `hotelStaff/${staff.email}`;
    const displayName = truncate(updates.displayName, 80);
    const hotelId = sanitizeId(updates.hotelId);
    const hotelName = truncate(updates.hotelName, 80);
    try {
      await updateDoc(doc(db, 'hotelStaff', staff.email), {
        displayName,
        hotelId,
        hotelName,
        updatedAt: serverTimestamp(),
      });
      setHotelStaff((prev) =>
        prev.map((s) =>
          s.email === staff.email ? { ...s, displayName, hotelId, hotelName } : s,
        ),
      );
      showToast(`Updated account for ${displayName}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const handleToggleStaffActive = async (staff: HotelStaffRecord) => {
    const path = `hotelStaff/${staff.email}`;
    try {
      await updateDoc(doc(db, 'hotelStaff', staff.email), {
        active: !staff.active,
        updatedAt: serverTimestamp(),
      });
      setHotelStaff((prev) =>
        prev.map((s) => (s.email === staff.email ? { ...s, active: !staff.active } : s)),
      );
      showToast(`${staff.displayName} ${!staff.active ? 'activated' : 'paused'}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const handleRemoveHotelStaff = async (email: string) => {
    const path = `hotelStaff/${email}`;
    try {
      await deleteDoc(doc(db, 'hotelStaff', email));
      setHotelStaff((prev) => prev.filter((s) => s.email !== email));
      showToast('Hotel account removed');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const handleDeleteHotel = async (hotel: Hotel) => {
    if (!isSystemAdmin) {
      throw new Error('Only the System Admin can delete a hotel.');
    }
    try {
      await deleteHotel(hotel);

      // Revoke and remove any manager logins assigned to this hotel
      const staffSnap = await getDocs(
        query(collection(db, 'hotelStaff'), where('hotelId', '==', hotel.id)),
      );
      if (!staffSnap.empty) {
        const staffBatch = writeBatch(db);
        staffSnap.docs.forEach((d) => staffBatch.delete(d.ref));
        await staffBatch.commit();
      }
      setHotelStaff((prev) => prev.filter((s) => s.hotelId !== hotel.id));

      // Remove menu items belonging to the deleted hotel
      const menuSnap = await getDocs(
        query(collection(db, 'menuItems'), where('hotelId', '==', hotel.id)),
      );
      if (!menuSnap.empty) {
        const menuBatch = writeBatch(db);
        menuSnap.docs.forEach((d) => menuBatch.delete(d.ref));
        await menuBatch.commit();
      }
      setMenu((prev) => prev.filter((d) => d.hotelId !== hotel.id));

      if (selectedHotelId === hotel.id) {
        setSelectedHotelId('all');
      }
      if (adminPreviewHotelId === hotel.id) {
        setAdminPreviewHotelId('');
      }
      showToast(`${hotel.name} deleted along with its logins and menu items`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `hotels/${hotel.id}`);
      throw error;
    }
  };

  const handleAddAddress = async (payload: {
    label: string;
    street: string;
    unit: string;
    city: string;
    postalCode: string;
    instructions: string;
  }) => {
    if (!user) return;
    const addrId = sanitizeId(`addr-${Date.now()}`);
    const path = `users/${user.uid}/addresses/${addrId}`;
    try {
      await setDoc(doc(db, 'users', user.uid, 'addresses', addrId), {
        userId: user.uid,
        label: payload.label,
        street: payload.street,
        unit: payload.unit,
        city: payload.city,
        postalCode: payload.postalCode,
        instructions: payload.instructions,
        createdAt: serverTimestamp(),
      });
      await fetchAddresses(user.uid);
      showToast('Address saved');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  };

  const handleDeleteAddress = async (addressId: string) => {
    if (!user) return;
    const path = `users/${user.uid}/addresses/${addressId}`;
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'addresses', addressId));
      setAddresses((prev) => prev.filter((a) => a.id !== addressId));
      showToast('Address removed');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const handleToggleFavorite = async (dish: Dish) => {
    const isSaved = favoriteIds.has(dish.id);
    if (isSaved) {
      setFavorites((prev) => prev.filter((f) => f.dishId !== dish.id));
      showToast(`Removed ${dish.name} from favorites`);
      if (user) {
        const path = `users/${user.uid}/favorites/${dish.id}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'favorites', dish.id));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, path);
        }
      }
      return;
    }

    const record: FavoriteDishRecord = {
      dishId: sanitizeId(dish.id),
      userId: user?.uid,
      hotelId: sanitizeId(dish.hotelId),
      hotelName: truncate(dish.hotelName, LIMITS.dishNameMax),
      name: truncate(dish.name, LIMITS.dishNameMax),
      priceCents: Math.max(0, Math.round(dish.priceCents)),
      imageUrl: dish.imageUrl ? truncate(dish.imageUrl, LIMITS.imageUrlMax) : undefined,
    };
    setFavorites((prev) => [record, ...prev.filter((f) => f.dishId !== record.dishId)]);
    showToast(`Saved ${dish.name} to favorites`);

    if (user) {
      const path = `users/${user.uid}/favorites/${record.dishId}`;
      try {
        const payload: Record<string, unknown> = {
          userId: user.uid,
          dishId: record.dishId,
          hotelId: record.hotelId,
          hotelName: record.hotelName,
          name: record.name,
          priceCents: record.priceCents,
          createdAt: serverTimestamp(),
        };
        if (record.imageUrl) payload.imageUrl = record.imageUrl;
        await setDoc(doc(db, 'users', user.uid, 'favorites', record.dishId), payload);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    }
  };

  const handleRemoveFavoriteById = async (dishId: string) => {
    setFavorites((prev) => prev.filter((f) => f.dishId !== dishId));
    showToast('Removed from favorites');
    if (user) {
      const path = `users/${user.uid}/favorites/${dishId}`;
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'favorites', dishId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    }
  };

  const handleAddFavoriteToBag = (fav: FavoriteDishRecord) => {
    const match = menu.find((d) => d.id === fav.dishId);
    if (match && !match.available) {
      showToast(`${match.name} is currently out of stock`);
      return;
    }
    const dish: Dish = match ?? {
      id: fav.dishId,
      hotelId: fav.hotelId,
      hotelName: fav.hotelName,
      name: fav.name,
      category: 'Grill & Choma',
      description: '',
      priceCents: fav.priceCents,
      prepMinutes: 20,
      imageUrl: fav.imageUrl,
      available: true,
      featured: false,
      sortOrder: 0,
    };
    handleAddToCart({
      dish,
      qty: 1,
      unitPriceCents: dish.priceCents,
      modifiersLabel: '',
      note: '',
      cartKey: `${dish.id}::::`,
    });
    setCartOpen(true);
  };

  const handleReorder = (order: OrderRecord) => {
    const hotelId = order.hotelId ?? hotels[0]?.id ?? '';
    const hotelName = order.hotelName ?? getHotelById(hotelId)?.name ?? hotels[0]?.name ?? '';
    const skipped: string[] = [];
    const itemsToAdd: CartItem[] = [];
    for (const item of order.items.slice(0, LIMITS.maxOrderItems)) {
      const match = menu.find((d) => d.id === item.dishId);
      if (match && !match.available) {
        skipped.push(item.name);
        continue;
      }
      itemsToAdd.push({
        cartKey: `${item.dishId}::${item.modifiersLabel}::${item.note}`,
        dishId: item.dishId,
        hotelId: match?.hotelId ?? hotelId,
        hotelName: match?.hotelName ?? hotelName,
        name: item.name,
        imageUrl: match?.imageUrl,
        basePriceCents: match?.priceCents ?? item.unitPriceCents,
        unitPriceCents: match?.priceCents ?? item.unitPriceCents,
        qty: item.qty,
        modifiersLabel: item.modifiersLabel,
        note: item.note,
      });
    }
    if (itemsToAdd.length === 0) {
      showToast('All items from this order are currently out of stock');
      return;
    }
    if (skipped.length > 0) {
      showToast(`Skipped out-of-stock: ${skipped.join(', ')}`);
    }
    setCart(itemsToAdd);
    setFulfillment(order.fulfillment);
    setCartOpen(true);
  };

  const availableCategories = useMemo(() => {
    if (selectedHotelId === 'all') return MENU_CATEGORIES;
    const present = new Set(
      menu.filter((d) => d.hotelId === selectedHotelId).map((d) => d.category),
    );
    return MENU_CATEGORIES.filter((c) => present.has(c));
  }, [menu, selectedHotelId]);

  const filteredMenu = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return menu.filter((dish) => {
      if (!activeHotelIds.has(dish.hotelId)) return false;
      if (selectedHotelId !== 'all' && dish.hotelId !== selectedHotelId) return false;
      if (category === 'Favorites') {
        if (!favoriteIds.has(dish.id)) return false;
      } else if (category !== 'All' && dish.category !== category) {
        return false;
      }
      if (!q) return true;
      return (
        dish.name.toLowerCase().includes(q) ||
        dish.description.toLowerCase().includes(q) ||
        dish.category.toLowerCase().includes(q) ||
        dish.hotelName.toLowerCase().includes(q) ||
        (dish.dietary?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [menu, activeHotelIds, selectedHotelId, category, searchTerm, favoriteIds]);

  const bagCount = cart.reduce((sum, item) => sum + item.qty, 0);
  const bagSubtotal = cart.reduce((sum, item) => sum + item.unitPriceCents * item.qty, 0);
  const hasAlcoholInCart = useMemo(
    () =>
      cart.some((item) => {
        const match = menu.find((d) => d.id === item.dishId);
        return match?.category === 'Wines & Spirits';
      }),
    [cart, menu],
  );
  const activeOrdersCount = orders.filter(
    (o) => o.status !== 'completed' && o.status !== 'cancelled',
  ).length;

  const openHotel = (hotelId: string) => {
    setSelectedHotelId(hotelId);
    setCategory('All');
    setView('menu');
    window.setTimeout(() => {
      document.getElementById('menu-section')?.scrollIntoView({ behavior: 'smooth' });
    }, 30);
  };

  const scrollToHotels = () => {
    setView('menu');
    window.setTimeout(() => {
      document.getElementById('hotels-section')?.scrollIntoView({ behavior: 'smooth' });
    }, 30);
  };

  return (
    <div className="relative min-h-screen flex flex-col bg-[#FAF9F7] text-[#171614] pb-20 md:pb-0">
      {/* Ambient Nyeri & Mount Kenya background layer */}
      {!backdropImgFailed && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden"
        >
          <img
            src={APP_BACKDROP_IMAGE}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setBackdropImgFailed(true)}
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#FAF9F7]/45 via-[#FAF9F7]/78 to-[#FAF9F7]/94" />
        </div>
      )}

      {/* Top Navigation Bar (Strict 3-zone contract on desktop, compact 52px on mobile) */}
      <header className="sticky top-0 z-30 h-[52px] md:h-16 bg-[#FAF9F7]/75 backdrop-blur-md border-b border-[#E5E1D8]/80">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => {
              setSelectedHotelId('all');
              setCategory('All');
              setView('menu');
            }}
            className="whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2D4F3C] rounded-lg"
            aria-label="Cravio home"
          >
            <BrandLogo size="sm" className="md:hidden" />
            <BrandLogo size="md" className="hidden md:inline-flex" />
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5C5852]" aria-label="Main navigation">
            <button
              type="button"
              onClick={() => setView('menu')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#171614] ${
                view === 'menu' ? 'text-[#171614] underline underline-offset-8 decoration-[#2D4F3C] decoration-2' : ''
              }`}
            >
              Hotels
            </button>
            <button
              type="button"
              onClick={() => setView('orders')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#171614] ${
                view === 'orders' ? 'text-[#171614] underline underline-offset-8 decoration-[#2D4F3C] decoration-2' : ''
              }`}
            >
              Orders{activeOrdersCount > 0 ? ` (${activeOrdersCount})` : ''}
            </button>
            <button
              type="button"
              onClick={() => setView('reviews')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#171614] ${
                view === 'reviews' ? 'text-[#171614] underline underline-offset-8 decoration-[#2D4F3C] decoration-2' : ''
              }`}
            >
              Reviews{reviews.length > 0 ? ` (${reviews.length})` : ''}
            </button>
            {(role === 'hotel' || role === 'admin') && (
              <button
                type="button"
                onClick={() => setView('hotel')}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#171614] ${
                  view === 'hotel' ? 'text-[#171614] underline underline-offset-8 decoration-[#2D4F3C] decoration-2' : ''
                }`}
              >
                Hotel Portal
              </button>
            )}
            {role === 'admin' && (
              <button
                type="button"
                onClick={() => setView('admin')}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#171614] ${
                  view === 'admin' ? 'text-[#171614] underline underline-offset-8 decoration-[#2D4F3C] decoration-2' : ''
                }`}
              >
                Admin
              </button>
            )}
            <button
              type="button"
              onClick={() => setView('account')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#171614] ${
                view === 'account' ? 'text-[#171614] underline underline-offset-8 decoration-[#2D4F3C] decoration-2' : ''
              }`}
            >
              Accounts
            </button>
            <button
              type="button"
              onClick={() => setView('help')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#171614] ${
                view === 'help' ? 'text-[#171614] underline underline-offset-8 decoration-[#2D4F3C] decoration-2' : ''
              }`}
            >
              Help
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <NotificationBell
              userId={user?.uid}
              role={role}
              customerOrders={orders}
              portalOrders={portalOrders}
              adminOrders={adminOrders}
              onNavigate={setView}
            />
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-2 min-h-[38px] md:min-h-[40px] px-3.5 md:px-4 rounded-lg bg-[#2D4F3C] text-white text-xs md:text-sm font-medium hover:bg-[#233E2F] transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Bag</span>
              {bagCount > 0 && (
                <>
                  <span
                    key={bagBounceKey}
                    className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-white text-[#233E2F] text-[11px] font-bold leading-none tabular-nums ${
                      bagBounceKey > 0 ? 'animate-bag-bounce' : ''
                    }`}
                  >
                    {bagCount}
                  </span>
                  <span className="hidden sm:inline tabular-nums opacity-90">
                    {formatMoney(bagSubtotal)}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1">
        {view === 'menu' && (
          <>
            {/* Editorial Split Hero (only on main All Hotels discovery view) */}
            {selectedHotelId === 'all' && (
              <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-8 md:pt-10 md:pb-10">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
                  <div className="lg:col-span-5 flex flex-col justify-center rounded-2xl bg-[#FAF9F7]/78 backdrop-blur-md border border-white/70 p-6 sm:p-8 shadow-xs">
                    <p className="text-xs font-medium text-[#2D4F3C]">
                      Nyeri Town · {activeHotels.length} local {activeHotels.length === 1 ? 'hotel' : 'hotels'} open today
                    </p>
                    <h1 className="mt-3 font-display text-[clamp(2.25rem,4vw,3.5rem)] leading-[1.08] font-semibold tracking-tight text-[#171614]">
                      Order from hotels around Nyeri Town.
                    </h1>
                    <p className="mt-4 text-[15px] md:text-base text-[#3F3C37] leading-relaxed max-w-md">
                      Browse nyama choma lounges, Swahili kitchens, coffee bistros, wood-fired hearths, and chilled wines &amp; spirits around Nyeri Town.
                    </p>

                    <div className="mt-6 inline-flex p-1 rounded-lg bg-[#F2EFEA] self-start">
                      <button
                        type="button"
                        onClick={() => setFulfillment('delivery')}
                        className={`min-h-[40px] px-4 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                          fulfillment === 'delivery'
                            ? 'bg-white text-[#171614] shadow-xs'
                            : 'text-[#5C5852] hover:text-[#171614]'
                        }`}
                      >
                        Delivery · 15–40 min
                      </button>
                      <button
                        type="button"
                        onClick={() => setFulfillment('pickup')}
                        className={`min-h-[40px] px-4 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                          fulfillment === 'pickup'
                            ? 'bg-white text-[#171614] shadow-xs'
                            : 'text-[#5C5852] hover:text-[#171614]'
                        }`}
                      >
                        Pickup · 12–20 min
                      </button>
                    </div>

                    <div className="mt-6 flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={scrollToHotels}
                        className="min-h-[44px] px-6 rounded-lg bg-[#171614] text-white text-sm font-medium hover:bg-[#2C2A26] transition-colors whitespace-nowrap"
                      >
                        Explore hotels
                      </button>
                      <PWAInstallButton />
                    </div>
                  </div>

                  <div className="lg:col-span-7">
                    <div className="group aspect-[16/10] lg:aspect-auto lg:h-full lg:min-h-[380px] w-full overflow-hidden rounded-2xl bg-[#EAE5DC] animate-hero-reveal">
                      {heroImgFailed ? (
                        <div className="w-full h-full flex items-center justify-center bg-[#EAE5DC] text-[#5C5852] p-8 text-center">
                          <span className="font-display text-2xl">Fresh from Nyeri kitchens daily.</span>
                        </div>
                      ) : (
                        <div className="w-full h-full animate-hero-zoom">
                          <img
                            src={HERO_IMAGE}
                            alt="Charcoal-grilled Kenyan nyama choma served with fresh kachumbari, lime wedges, and sea salt"
                            referrerPolicy="no-referrer"
                            onError={() => setHeroImgFailed(true)}
                            className="w-full h-full object-cover transition-transform duration-[1200ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.035]"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Hotels Directory Section */}
            <section
              id="hotels-section"
              className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-8 scroll-mt-20"
            >
              {selectedHotel ? (
                <div className="pb-6 border-b border-[#E5E1D8]">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedHotelId('all');
                      setCategory('All');
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[36px] text-sm font-medium text-[#2D4F3C] hover:underline mb-4"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>All Nyeri hotels</span>
                  </button>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                    <div className="md:col-span-5 lg:col-span-4 aspect-[16/10] rounded-2xl overflow-hidden bg-[#EAE5DC]">
                      <img
                        src={selectedHotel.coverImage}
                        alt={selectedHotel.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="md:col-span-7 lg:col-span-8">
                      <p className="text-xs text-[#807A71]">
                        {selectedHotel.area} · {selectedHotel.cuisine} · {selectedHotel.hours}
                      </p>
                      <h1 className="mt-1.5 font-display text-3xl sm:text-4xl font-semibold text-[#171614]">
                        {selectedHotel.name}
                      </h1>
                      <p className="mt-2 text-sm sm:text-base text-[#5C5852] max-w-2xl leading-relaxed">
                        {selectedHotel.description}
                      </p>
                      <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-xs text-[#5C5852] tabular-nums">
                        {hotelRatingsMap[selectedHotel.id] ? (
                          <span className="inline-flex items-center gap-1.5">
                            <StarRatingDisplay value={hotelRatingsMap[selectedHotel.id].overallAvg} size="xs" />
                            <strong className="text-[#171614]">
                              {hotelRatingsMap[selectedHotel.id].overallAvg.toFixed(1)}
                            </strong>
                            <span>
                              ({hotelRatingsMap[selectedHotel.id].count} review
                              {hotelRatingsMap[selectedHotel.id].count === 1 ? '' : 's'})
                            </span>
                          </span>
                        ) : null}
                        <span>
                          Delivery: <strong className="text-[#171614]">{selectedHotel.deliveryMinutes}</strong>
                        </span>
                        <span>
                          Fee: <strong className="text-[#171614]">{formatMoney(selectedHotel.deliveryFeeCents)}</strong> (free over {formatMoney(selectedHotel.freeDeliveryThresholdCents)})
                        </span>
                        <span>
                          Pickup: <strong className="text-[#171614]">{selectedHotel.pickupMinutes} min</strong> at {selectedHotel.address}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-end justify-between gap-3 pb-5">
                    <div>
                      <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#171614]">
                        Hotels in Nyeri County
                      </h2>
                      <p className="mt-1 text-sm text-[#5C5852]">
                        Pick a hotel to view its full menu, delivery fee, and wait time.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={locatingGps}
                      onClick={handleRequestGps}
                      className={`inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        userLocation
                          ? 'border-[#2D4F3C] bg-[#EAF0EC] text-[#2D4F3C]'
                          : 'border-[#E5E1D8] bg-white text-[#171614] hover:bg-[#F2EFEA]'
                      }`}
                    >
                      <LocateFixed className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {locatingGps
                          ? 'Locating...'
                          : userLocation
                            ? 'GPS active · Refresh'
                            : 'Use my GPS'}
                      </span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                    {sortedHotels.map(({ hotel, km }) => (
                      <button
                        key={hotel.id}
                        type="button"
                        onClick={() => openHotel(hotel.id)}
                        className="group text-left bg-white border border-[#E5E1D8] rounded-2xl overflow-hidden flex flex-col transition-shadow duration-200 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2D4F3C]"
                      >
                        <div className="aspect-[16/10] w-full overflow-hidden bg-[#EAE5DC]">
                          <img
                            src={hotel.coverImage}
                            alt={hotel.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                          />
                        </div>
                        <div className="p-4 flex-1 flex flex-col">
                          <p className="text-xs text-[#807A71] tabular-nums">
                            {hotel.area}
                            <span aria-hidden="true"> · </span>
                            {hotel.deliveryMinutes}
                            {km !== null ? (
                              <>
                                <span aria-hidden="true"> · </span>
                                {km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`}
                              </>
                            ) : null}
                          </p>
                          <h3 className="mt-1 font-display text-lg font-semibold text-[#171614] group-hover:text-[#2D4F3C] transition-colors">
                            {hotel.name}
                          </h3>
                          <p className="mt-1 text-xs text-[#5C5852] line-clamp-2 flex-1">
                            {hotel.cuisine}
                          </p>
                          <p className="mt-3 pt-2.5 border-t border-[#E5E1D8] text-xs text-[#5C5852] tabular-nums flex items-center justify-between gap-2">
                            <span>
                              {formatMoney(hotel.deliveryFeeCents)} delivery · Free over{' '}
                              {formatMoney(hotel.freeDeliveryThresholdCents)}
                            </span>
                            {hotelRatingsMap[hotel.id] ? (
                              <span className="inline-flex items-center gap-1 font-medium text-[#171614] shrink-0">
                                ★ {hotelRatingsMap[hotel.id].overallAvg.toFixed(1)} ({hotelRatingsMap[hotel.id].count})
                              </span>
                            ) : null}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </section>

            {/* Menu Grid Section */}
            <section id="menu-section" className="max-w-7xl mx-auto px-4 sm:px-6 pb-16 scroll-mt-20">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-2 pb-6">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 md:pb-0">
                  <button
                    type="button"
                    onClick={() => setCategory('All')}
                    className={`min-h-[40px] px-3.5 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                      category === 'All'
                        ? 'bg-[#2D4F3C] text-white'
                        : 'bg-transparent text-[#5C5852] hover:bg-[#F2EFEA] hover:text-[#171614]'
                    }`}
                  >
                    All
                  </button>
                  <button
                    type="button"
                    onClick={() => setCategory('Favorites')}
                    className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                      category === 'Favorites'
                        ? 'bg-[#2D4F3C] text-white'
                        : 'bg-transparent text-[#5C5852] hover:bg-[#F2EFEA] hover:text-[#171614]'
                    }`}
                  >
                    <Heart
                      className={`w-3.5 h-3.5 ${
                        category === 'Favorites' ? 'fill-white text-white' : 'text-[#9E2A2B]'
                      }`}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span>
                      Favorites{favorites.length > 0 ? ` (${favorites.length})` : ''}
                    </span>
                  </button>
                  {availableCategories.map((cat) => {
                    const active = category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        className={`min-h-[40px] px-3.5 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-[#2D4F3C] text-white'
                            : 'bg-transparent text-[#5C5852] hover:bg-[#F2EFEA] hover:text-[#171614]'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>

                <div className="relative w-full md:w-72 shrink-0">
                  <Search
                    className="w-4 h-4 text-[#807A71] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder={selectedHotel ? `Search ${selectedHotel.name}...` : 'Search dishes or hotels...'}
                    aria-label="Search menu"
                    className="w-full min-h-[44px] pl-10 pr-4 rounded-lg border border-[#E5E1D8] bg-white text-sm text-[#171614] placeholder:text-[#807A71] focus:outline-none focus:ring-2 focus:ring-[#2D4F3C]/25 focus:border-[#2D4F3C]"
                  />
                </div>
              </div>

              {category === 'Wines & Spirits' && (
                <div className="mb-6 px-4 py-3 rounded-xl bg-[#EFE7E8]/65 border border-[#6B2F37]/15 text-xs text-[#6B2F37]">
                  Wines &amp; Spirits are served strictly to adults aged 18+. Please keep a valid ID ready on delivery or pickup.
                </div>
              )}

              {filteredMenu.length === 0 ? (
                <div className="py-16 text-center bg-white border border-[#E5E1D8] rounded-2xl">
                  <h2 className="font-display text-xl font-semibold text-[#171614]">
                    No dishes match your filter
                  </h2>
                  <p className="mt-1.5 text-sm text-[#5C5852]">
                    Try another search term or view dishes from all Nyeri hotels.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedHotelId('all');
                      setCategory('All');
                      setSearchTerm('');
                    }}
                    className="mt-5 min-h-[44px] px-5 rounded-lg border border-[#E5E1D8] text-sm font-medium hover:bg-[#F2EFEA]"
                  >
                    Show all hotels
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-7">
                  {filteredMenu.map((dish) => (
                    <article
                      key={dish.id}
                      className="group bg-white border border-[#E5E1D8] rounded-2xl overflow-hidden flex flex-col transition-shadow duration-200 hover:shadow-md"
                    >
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setSelectedDish(dish)}
                          className={`w-full block text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2D4F3C] ${
                            dish.available ? '' : 'opacity-60 grayscale'
                          }`}
                        >
                          <DishImage
                            src={dish.imageUrl}
                            alt={dish.name}
                            category={dish.category}
                            aspectClass="aspect-[4/3]"
                          />
                        </button>
                        {!dish.available && (
                          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#171614]/80 to-transparent px-3.5 py-2">
                            <span className="text-xs font-semibold text-white">Out of stock</span>
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => handleToggleFavorite(dish)}
                          aria-label={
                            favoriteIds.has(dish.id)
                              ? `Remove ${dish.name} from favorites`
                              : `Save ${dish.name} to favorites`
                          }
                          className="absolute top-2.5 right-2.5 min-h-[36px] min-w-[36px] rounded-full bg-white/90 backdrop-blur-xs shadow-xs flex items-center justify-center hover:bg-white transition-colors"
                        >
                          <Heart
                            className={`w-4 h-4 ${
                              favoriteIds.has(dish.id)
                                ? 'fill-[#9E2A2B] text-[#9E2A2B]'
                                : 'text-[#5C5852]'
                            }`}
                            strokeWidth={1.85}
                          />
                        </button>
                      </div>

                      <div className="p-5 flex-1 flex flex-col">
                        <p className="text-xs text-[#807A71]">
                          {selectedHotelId === 'all' ? (
                            <>
                              <button
                                type="button"
                                onClick={() => openHotel(dish.hotelId)}
                                className="font-medium text-[#2D4F3C] hover:underline"
                              >
                                {dish.hotelName}
                              </button>
                              <span aria-hidden="true"> · </span>
                            </>
                          ) : null}
                          {dish.category}
                          <span aria-hidden="true"> · </span>
                          {dish.prepMinutes} min
                        </p>

                        <button
                          type="button"
                          onClick={() => setSelectedDish(dish)}
                          className="mt-1.5 text-left"
                        >
                          <h2 className="font-display text-lg font-semibold text-[#171614] group-hover:text-[#2D4F3C] transition-colors">
                            {dish.name}
                          </h2>
                        </button>

                        <p className="mt-2 text-sm text-[#5C5852] leading-relaxed line-clamp-2 flex-1">
                          {dish.description}
                        </p>

                        <div className="mt-5 pt-4 border-t border-[#E5E1D8] flex items-center justify-between gap-3">
                          <span className="text-base font-semibold text-[#171614] tabular-nums">
                            {formatMoney(dish.priceCents)}
                          </span>
                          <button
                            type="button"
                            disabled={!dish.available}
                            onClick={() => setSelectedDish(dish)}
                            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-lg bg-[#2D4F3C] text-white text-xs font-medium hover:bg-[#233E2F] disabled:bg-[#E5E1D8] disabled:text-[#5C5852] disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                          >
                            {dish.available ? (
                              <>
                                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Add</span>
                              </>
                            ) : (
                              <span>Out of stock</span>
                            )}
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

            {selectedHotel && reviews.some((r) => r.hotelId === selectedHotel.id) && (
              <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-16">
                <div className="pt-8 border-t border-[#E5E1D8] space-y-5">
                  <div>
                    <h2 className="font-display text-2xl font-semibold text-[#171614]">
                      Recent diner reviews
                    </h2>
                    <p className="mt-1 text-xs text-[#5C5852] tabular-nums">
                      Verified feedback from completed orders at {selectedHotel.name}
                      {hotelRatingsMap[selectedHotel.id]
                        ? ` · Dishes ${hotelRatingsMap[selectedHotel.id].foodAvg.toFixed(1)}/5 · Service ${hotelRatingsMap[selectedHotel.id].serviceAvg.toFixed(1)}/5`
                        : ''}
                    </p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {reviews
                      .filter((r) => r.hotelId === selectedHotel.id)
                      .slice(0, 6)
                      .map((review) => (
                        <article
                          key={review.orderId}
                          className="bg-white border border-[#E5E1D8] rounded-2xl p-5 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-semibold text-[#171614]">
                              {review.reviewerName}
                            </p>
                            <StarRatingDisplay
                              value={(review.foodRating + review.serviceRating) / 2}
                              size="xs"
                            />
                          </div>
                          <p className="text-[11px] text-[#807A71] tabular-nums">
                            Dishes {review.foodRating}/5 · Service {review.serviceRating}/5 ·{' '}
                            {review.dishNames.slice(0, 2).join(', ')}
                          </p>
                          {review.comment ? (
                            <p className="text-sm text-[#5C5852] leading-relaxed">
                              &ldquo;{review.comment}&rdquo;
                            </p>
                          ) : null}
                        </article>
                      ))}
                  </div>
                </div>
              </section>
            )}
          </>
        )}

        {view === 'orders' && (
          <OrdersView
            user={user}
            hotels={hotels}
            orders={orders}
            reviewsByOrderId={reviewsByOrderId}
            loading={ordersLoading}
            onSignIn={openAuthModal}
            onCancelOrder={handleCancelOrder}
            onSavePaymentRef={handleSavePaymentRef}
            onSubmitReview={handleSubmitReview}
            onReorder={handleReorder}
            onGoToMenu={() => setView('menu')}
          />
        )}

        {view === 'reviews' && (
          <ReviewsView
            reviews={reviews}
            hotels={activeHotels}
            restrictedHotel={
              role === 'hotel' && staffAssignment?.hotelId
                ? (getHotelById(staffAssignment.hotelId) ?? activePortalHotel)
                : undefined
            }
            onOpenHotel={(hid) => openHotel(hid)}
            onGoToOrders={() => setView('orders')}
            onGoToMenu={() => setView('menu')}
          />
        )}

        {view === 'help' && (
          <HelpCenterView
            user={user}
            emailVerified={emailVerified}
            orders={orders}
            tickets={mySupportTickets}
            loadingTickets={mySupportTicketsLoading}
            onSignIn={openAuthModal}
            onNavigate={setView}
            onSubmitTicket={handleSubmitSupportTicket}
          />
        )}

        {view === 'legal' && <LegalView onNavigate={setView} />}

        {view === 'account' && (
          <AccountView
            user={user}
            emailVerified={emailVerified}
            role={role}
            staffAssignment={staffAssignment}
            profilePhone={userPhone}
            defaultFulfillment={userDefaultFulfillment}
            addresses={addresses}
            favoriteDishes={favorites}
            onSignIn={openAuthModal}
            onGoogleSignIn={handleGoogleSignIn}
            onEmailSignIn={handleEmailSignIn}
            onEmailSignUp={handleEmailSignUp}
            onResetPassword={handleResetPassword}
            onResendVerification={handleResendVerification}
            onRefreshVerification={handleRefreshVerification}
            onSignOut={handleSignOut}
            onUpdateProfile={handleUpdateProfile}
            onNavigate={setView}
            onAddFavoriteToBag={handleAddFavoriteToBag}
            onRemoveFavorite={handleRemoveFavoriteById}
            onAddAddress={handleAddAddress}
            onDeleteAddress={handleDeleteAddress}
          />
        )}

        {view === 'hotel' && (role === 'hotel' || role === 'admin') && activePortalHotel && (
          <HotelPortalView
            hotel={activePortalHotel}
            hotelsSynced={hotelsSynced}
            isSystemAdmin={isSystemAdmin}
            currentUserId={user?.uid ?? ''}
            currentUserName={user?.displayName || staffAssignment?.displayName || ''}
            allHotels={hotels}
            onSwitchHotel={setAdminPreviewHotelId}
            orders={portalOrders}
            reviews={reviews}
            menu={menu}
            onAdvanceOrder={handleAdvanceOrder}
            onUpdateOrderEta={handleUpdateOrderEta}
            onTogglePaymentStatus={handleTogglePaymentStatus}
            onToggleAvailability={handleToggleAvailability}
            onUpdateHotelMpesa={updateHotelMpesa}
            onUpdateHotelDetails={updateHotelDetails}
            onAddDish={handleAddDish}
            onUpdateDish={handleUpdateDish}
            onDeleteDish={handleDeleteDish}
          />
        )}

        {view === 'admin' && role === 'admin' && (
          <AdminDashboardView
            hotels={hotels}
            orders={adminOrders}
            reviews={reviews}
            menu={menu}
            hotelStaff={hotelStaff}
            customers={customers}
            promotions={promotions}
            supportTickets={adminSupportTickets}
            menuSynced={menuSynced}
            hotelsSynced={hotelsSynced}
            onSeedHotels={seedHotels}
            onSaveHotel={saveHotel}
            onDeleteHotel={handleDeleteHotel}
            onToggleHotelActive={toggleHotelActive}
            onAdvanceOrder={handleAdvanceOrder}
            onToggleAvailability={handleToggleAvailability}
            onSeedMenu={handleSeedMenu}
            onAssignHotelStaff={handleAssignHotelStaff}
            onUpdateHotelStaff={handleUpdateHotelStaff}
            onToggleStaffActive={handleToggleStaffActive}
            onRemoveHotelStaff={handleRemoveHotelStaff}
            onResetStaffPassword={handleResetPassword}
            onCreatePromotion={handleCreatePromotion}
            onTogglePromotionActive={handleTogglePromotionActive}
            onDeletePromotion={handleDeletePromotion}
            onUpdateSupportTicket={handleUpdateSupportTicket}
          />
        )}
      </main>

      <footer className="relative z-10 border-t border-[#E5E1D8]/80 bg-[#FAF9F7]/80 backdrop-blur-md py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div>
            <BrandLogo size="md" showTagline />
            <p className="mt-2.5 text-xs text-[#5C5852]">
              Nyeri Town, Ruring&apos;u, Kamakwa &amp; Gakere Road · Foods, Wines &amp; Spirits · M-Pesa &amp; Cash
            </p>
          </div>
          <div className="flex items-center gap-4 flex-wrap">
            <button
              type="button"
              onClick={() => setView('orders')}
              className="text-xs font-medium text-[#5C5852] hover:text-[#171614]"
            >
              Order status
            </button>
            <button
              type="button"
              onClick={() => setView('reviews')}
              className="text-xs font-medium text-[#5C5852] hover:text-[#171614]"
            >
              Customer reviews
            </button>
            <button
              type="button"
              onClick={() => setView('account')}
              className="text-xs font-medium text-[#5C5852] hover:text-[#171614]"
            >
              Saved addresses
            </button>
            <button
              type="button"
              onClick={() => setView('help')}
              className="text-xs font-medium text-[#5C5852] hover:text-[#171614]"
            >
              Help Center
            </button>
            <button
              type="button"
              onClick={() => setView('legal')}
              className="text-xs font-medium text-[#5C5852] hover:text-[#171614]"
            >
              Terms &amp; Privacy
            </button>
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={() => (role === 'admin' ? setView('admin') : openAuthModal())}
              title={role === 'admin' ? 'Admin Console' : 'Admin sign in'}
              aria-label={role === 'admin' ? 'Admin Console' : 'Admin sign in'}
              className="p-1 text-[#B0AAA0] hover:text-[#2D4F3C] transition-colors"
            >
              <ShieldCheck className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E5E1D8] pb-safe"
      >
        <div className={`grid h-[60px] items-center ${role === 'customer' ? 'grid-cols-4' : 'grid-cols-5'}`}>
          <button
            type="button"
            onClick={() => setView('menu')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 ${
              view === 'menu' ? 'text-[#2D4F3C]' : 'text-[#807A71]'
            }`}
          >
            <UtensilsCrossed className="w-5 h-5" strokeWidth={view === 'menu' ? 2.2 : 1.75} />
            <span className="text-[10px] font-medium">Hotels</span>
          </button>

          <button
            type="button"
            onClick={() => setView('orders')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 ${
              view === 'orders' ? 'text-[#2D4F3C]' : 'text-[#807A71]'
            }`}
          >
            <Clock className="w-5 h-5" strokeWidth={view === 'orders' ? 2.2 : 1.75} />
            <span className="text-[10px] font-medium">
              Orders{activeOrdersCount > 0 ? ` (${activeOrdersCount})` : ''}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[#171614]"
          >
            <span className="relative inline-flex">
              <ShoppingBag className="w-5 h-5" strokeWidth={1.9} />
              {bagCount > 0 && (
                <span
                  key={bagBounceKey}
                  className={`absolute -top-1.5 -right-2.5 inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-[#2D4F3C] text-white text-[9px] font-bold leading-none tabular-nums ${
                    bagBounceKey > 0 ? 'animate-bag-bounce' : ''
                  }`}
                >
                  {bagCount}
                </span>
              )}
            </span>
            <span className="text-[10px] font-medium">Bag</span>
          </button>

          <button
            type="button"
            onClick={() => setView('account')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 ${
              view === 'account' ? 'text-[#2D4F3C]' : 'text-[#807A71]'
            }`}
          >
            <UserIcon className="w-5 h-5" strokeWidth={view === 'account' ? 2.2 : 1.75} />
            <span className="text-[10px] font-medium">Account</span>
          </button>

          {role === 'hotel' && (
            <button
              type="button"
              onClick={() => setView('hotel')}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 ${
                view === 'hotel' ? 'text-[#2D4F3C]' : 'text-[#807A71]'
              }`}
            >
              <Building2 className="w-5 h-5" strokeWidth={view === 'hotel' ? 2.2 : 1.75} />
              <span className="text-[10px] font-medium">Hotel</span>
            </button>
          )}

          {role === 'admin' && (
            <button
              type="button"
              onClick={() => setView('admin')}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 ${
                view === 'admin' ? 'text-[#2D4F3C]' : 'text-[#A39D93]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" strokeWidth={view === 'admin' ? 2 : 1.75} />
              <span className="text-[9px] font-medium">Admin</span>
            </button>
          )}
        </div>
      </nav>

      {/* Modals & Drawers */}
      <DishModal
        dish={selectedDish}
        isFavorite={selectedDish ? favoriteIds.has(selectedDish.id) : false}
        onToggleFavorite={handleToggleFavorite}
        onClose={() => setSelectedDish(null)}
        onAdd={handleAddToCart}
      />

      {pendingSwitchAdd && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="switch-hotel-title"
          onClick={() => setPendingSwitchAdd(null)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-2xl p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="switch-hotel-title" className="font-display text-xl font-semibold text-[#171614]">
              Start a new hotel order?
            </h2>
            <p className="mt-2 text-sm text-[#5C5852] leading-relaxed">
              Your bag currently has items from{' '}
              <strong className="text-[#171614]">{cart[0]?.hotelName}</strong>. Clear it to add{' '}
              <strong className="text-[#171614]">{pendingSwitchAdd.dish.name}</strong> from{' '}
              <strong className="text-[#171614]">{pendingSwitchAdd.dish.hotelName}</strong>?
            </p>
            <div className="mt-5 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setPendingSwitchAdd(null)}
                className="flex-1 min-h-[44px] rounded-lg border border-[#E5E1D8] text-sm font-medium text-[#171614] hover:bg-[#F2EFEA] transition-colors"
              >
                Keep bag
              </button>
              <button
                type="button"
                onClick={() => {
                  commitAddToCart(pendingSwitchAdd, true);
                  setPendingSwitchAdd(null);
                }}
                className="flex-1 min-h-[44px] rounded-lg bg-[#2D4F3C] text-white text-sm font-medium hover:bg-[#233E2F] transition-colors"
              >
                Replace bag
              </button>
            </div>
          </div>
        </div>
      )}

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        hasAlcoholItems={hasAlcoholInCart}
        activeHotel={cartHotel}
        fulfillment={fulfillment}
        onFulfillmentChange={setFulfillment}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onClearCart={handleClearCart}
        user={user}
        emailVerified={emailVerified}
        onSignIn={openAuthModal}
        onResendVerification={handleResendVerification}
        onRefreshVerification={handleRefreshVerification}
        savedAddresses={addresses}
        defaultPhone={userPhone}
        promotions={promotions}
        onPlaceOrder={handlePlaceOrder}
      />

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onGoogleSignIn={handleGoogleSignIn}
        onEmailSignIn={handleEmailSignIn}
        onEmailSignUp={handleEmailSignUp}
        onResetPassword={handleResetPassword}
      />

      <OfflineIndicator />

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-lg bg-[#171614] text-white text-xs font-medium shadow-lg whitespace-nowrap animate-fade-in"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
