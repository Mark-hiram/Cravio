import { useState } from 'react';
import { Pencil, Plus, Trash2, UserPlus } from 'lucide-react';
import type { Dish } from '../data/defaultMenu';
import { HOTEL_COVER_PRESETS, type Hotel, type MpesaType } from '../data/hotels';
import type { HotelSavePayload } from '../hooks/useHotels';
import { formatMoney, type OrderStatus } from '../lib/validation';
import type { HotelStaffRecord, OrderRecord, OrderReviewRecord } from '../types';
import { StarRatingDisplay } from './StarRating';

interface AdminDashboardViewProps {
  hotels: Hotel[];
  orders: OrderRecord[];
  reviews: OrderReviewRecord[];
  menu: Dish[];
  hotelStaff: HotelStaffRecord[];
  menuSynced: boolean;
  hotelsSynced: boolean;
  onSeedHotels: () => Promise<void>;
  onSaveHotel: (payload: HotelSavePayload, existingHotel?: Hotel) => Promise<void>;
  onToggleHotelActive: (hotel: Hotel) => Promise<void>;
  onAdvanceOrder: (orderId: string, nextStatus: OrderStatus) => Promise<void>;
  onToggleAvailability: (dish: Dish) => Promise<void>;
  onSeedMenu: () => Promise<void>;
  onAssignHotelStaff: (payload: {
    email: string;
    displayName: string;
    hotelId: string;
    hotelName: string;
  }) => Promise<void>;
  onToggleStaffActive: (staff: HotelStaffRecord) => Promise<void>;
  onRemoveHotelStaff: (email: string) => Promise<void>;
}

const NEXT_STATUS_MAP: Record<OrderStatus, { next: OrderStatus; label: string } | null> = {
  received: { next: 'preparing', label: 'Start preparing' },
  preparing: { next: 'ready', label: 'Mark ready' },
  ready: { next: 'out_for_delivery', label: 'Dispatch rider' },
  out_for_delivery: { next: 'completed', label: 'Mark delivered' },
  completed: null,
  cancelled: null,
};

export function AdminDashboardView({
  hotels,
  orders,
  reviews,
  menu,
  hotelStaff,
  menuSynced,
  hotelsSynced,
  onSeedHotels,
  onSaveHotel,
  onToggleHotelActive,
  onAdvanceOrder,
  onToggleAvailability,
  onSeedMenu,
  onAssignHotelStaff,
  onToggleStaffActive,
  onRemoveHotelStaff,
}: AdminDashboardViewProps) {
  const [tab, setTab] = useState<'restaurants' | 'staff' | 'orders' | 'menus' | 'reviews'>(
    'restaurants',
  );
  const [filterHotelId, setFilterHotelId] = useState<string>('all');
  const [reviewRatingFilter, setReviewRatingFilter] = useState<'all' | '5' | '4plus' | '3down'>('all');
  const [seeding, setSeeding] = useState(false);
  const [seedingHotels, setSeedingHotels] = useState(false);

  const [showHotelForm, setShowHotelForm] = useState(false);
  const [editingHotel, setEditingHotel] = useState<Hotel | null>(null);
  const [hotelName, setHotelName] = useState('');
  const [hotelArea, setHotelArea] = useState('Nyeri Town');
  const [hotelAddress, setHotelAddress] = useState('');
  const [hotelCuisine, setHotelCuisine] = useState('');
  const [hotelDesc, setHotelDesc] = useState('');
  const [hotelHours, setHotelHours] = useState('10:00 AM – 10:00 PM');
  const [hotelDeliveryMins, setHotelDeliveryMins] = useState('25–35 min');
  const [hotelPickupMins, setHotelPickupMins] = useState('20');
  const [hotelFeeShillings, setHotelFeeShillings] = useState('150');
  const [hotelThresholdShillings, setHotelThresholdShillings] = useState('2000');
  const [hotelLat, setHotelLat] = useState('-0.4201');
  const [hotelLng, setHotelLng] = useState('36.9476');
  const [hotelCover, setHotelCover] = useState(HOTEL_COVER_PRESETS[0].url);
  const [hotelMpesaType, setHotelMpesaType] = useState<MpesaType>('');
  const [hotelMpesaNumber, setHotelMpesaNumber] = useState('');
  const [hotelMpesaAccount, setHotelMpesaAccount] = useState('');
  const [hotelMpesaName, setHotelMpesaName] = useState('');
  const [savingHotel, setSavingHotel] = useState(false);
  const [hotelError, setHotelError] = useState('');

  const [staffEmail, setStaffEmail] = useState('');
  const [staffName, setStaffName] = useState('');
  const [staffHotelId, setStaffHotelId] = useState(hotels[0]?.id ?? '');
  const [assigning, setAssigning] = useState(false);
  const [staffError, setStaffError] = useState('');

  const activeOrders = orders.filter((o) => o.status !== 'completed' && o.status !== 'cancelled');
  const totalRevenueCents = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.totalCents, 0);

  const visibleOrders =
    filterHotelId === 'all' ? orders : orders.filter((o) => o.hotelId === filterHotelId);
  const visibleMenu =
    filterHotelId === 'all' ? menu : menu.filter((d) => d.hotelId === filterHotelId);
  const visibleReviews =
    filterHotelId === 'all' ? reviews : reviews.filter((r) => r.hotelId === filterHotelId);
  const filteredVisibleReviews = visibleReviews.filter((r) => {
    const avg = (r.foodRating + r.serviceRating) / 2;
    if (reviewRatingFilter === '5') return avg >= 4.75;
    if (reviewRatingFilter === '4plus') return avg >= 4;
    if (reviewRatingFilter === '3down') return avg <= 3.5;
    return true;
  });
  const avgReviewFood =
    visibleReviews.length > 0
      ? visibleReviews.reduce((s, r) => s + r.foodRating, 0) / visibleReviews.length
      : null;
  const avgReviewService =
    visibleReviews.length > 0
      ? visibleReviews.reduce((s, r) => s + r.serviceRating, 0) / visibleReviews.length
      : null;

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await onSeedMenu();
    } finally {
      setSeeding(false);
    }
  };

  const handleSeedRestaurants = async () => {
    setSeedingHotels(true);
    try {
      await onSeedHotels();
    } finally {
      setSeedingHotels(false);
    }
  };

  const resetHotelForm = () => {
    setEditingHotel(null);
    setHotelName('');
    setHotelArea('Nyeri Town');
    setHotelAddress('');
    setHotelCuisine('');
    setHotelDesc('');
    setHotelHours('10:00 AM – 10:00 PM');
    setHotelDeliveryMins('25–35 min');
    setHotelPickupMins('20');
    setHotelFeeShillings('150');
    setHotelThresholdShillings('2000');
    setHotelLat('-0.4201');
    setHotelLng('36.9476');
    setHotelCover(HOTEL_COVER_PRESETS[0].url);
    setHotelMpesaType('');
    setHotelMpesaNumber('');
    setHotelMpesaAccount('');
    setHotelMpesaName('');
    setHotelError('');
  };

  const openEditHotel = (hotel: Hotel) => {
    setEditingHotel(hotel);
    setHotelName(hotel.name);
    setHotelArea(hotel.area);
    setHotelAddress(hotel.address);
    setHotelCuisine(hotel.cuisine);
    setHotelDesc(hotel.description);
    setHotelHours(hotel.hours);
    setHotelDeliveryMins(hotel.deliveryMinutes);
    setHotelPickupMins(String(hotel.pickupMinutes));
    setHotelFeeShillings(String(Math.round(hotel.deliveryFeeCents / 100)));
    setHotelThresholdShillings(String(Math.round(hotel.freeDeliveryThresholdCents / 100)));
    setHotelLat(String(hotel.lat));
    setHotelLng(String(hotel.lng));
    setHotelCover(hotel.coverImage || HOTEL_COVER_PRESETS[0].url);
    setHotelMpesaType(hotel.mpesaType ?? '');
    setHotelMpesaNumber(hotel.mpesaNumber ?? '');
    setHotelMpesaAccount(hotel.mpesaAccount ?? '');
    setHotelMpesaName(hotel.mpesaName ?? '');
    setHotelError('');
    setShowHotelForm(true);
  };

  const handleSaveRestaurant = async (e: React.FormEvent) => {
    e.preventDefault();
    setHotelError('');
    if (hotelName.trim().length < 2 || hotelAddress.trim().length < 3 || hotelDesc.trim().length < 4) {
      setHotelError('Please fill in the restaurant name, address, and short description.');
      return;
    }
    const cleanCover = hotelCover.trim();
    if (cleanCover && !cleanCover.startsWith('/') && !cleanCover.startsWith('https://')) {
      setHotelError('Cover image URL must start with / or https://.');
      return;
    }
    const fee = Number(hotelFeeShillings);
    const threshold = Number(hotelThresholdShillings);
    const pickup = Number(hotelPickupMins);
    const lat = Number(hotelLat);
    const lng = Number(hotelLng);
    if (!Number.isFinite(fee) || fee < 0 || !Number.isFinite(threshold) || threshold < 0) {
      setHotelError('Delivery fee and threshold must be valid KSh amounts.');
      return;
    }
    if (!Number.isFinite(pickup) || pickup < 1 || pickup > 180) {
      setHotelError('Pickup minutes must be between 1 and 180.');
      return;
    }
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      setHotelError('Latitude / longitude must be valid coordinates.');
      return;
    }

    const cleanMpesaDigits = hotelMpesaNumber.replace(/\D/g, '');
    if (hotelMpesaType !== '' && !/^[0-9]{5,12}$/.test(cleanMpesaDigits)) {
      setHotelError('M-Pesa Paybill or Till number must be 5 to 12 digits.');
      return;
    }

    setSavingHotel(true);
    try {
      await onSaveHotel(
        {
          name: hotelName.trim(),
          area: hotelArea.trim(),
          address: hotelAddress.trim(),
          cuisine: hotelCuisine.trim() || 'Kenyan Kitchen',
          description: hotelDesc.trim(),
          hours: hotelHours.trim() || '10:00 AM – 10:00 PM',
          deliveryMinutes: hotelDeliveryMins.trim() || '25–35 min',
          pickupMinutes: Math.round(pickup),
          deliveryFeeCents: Math.round(fee * 100),
          freeDeliveryThresholdCents: Math.round(threshold * 100),
          coverImage: cleanCover,
          lat,
          lng,
          active: editingHotel ? editingHotel.active !== false : true,
          mpesaType: hotelMpesaType,
          mpesaNumber: hotelMpesaType === '' ? '' : cleanMpesaDigits,
          mpesaAccount: hotelMpesaType === 'paybill' ? hotelMpesaAccount.trim().slice(0, 40) : '',
          mpesaName: hotelMpesaType === '' ? '' : hotelMpesaName.trim().slice(0, 80),
        },
        editingHotel ?? undefined,
      );
      resetHotelForm();
      setShowHotelForm(false);
    } catch {
      setHotelError('Could not save restaurant right now. Please try again.');
    } finally {
      setSavingHotel(false);
    }
  };

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    setStaffError('');
    const normalizedEmail = staffEmail.trim().toLowerCase();
    const displayName = staffName.trim();
    const hotel = hotels.find((h) => h.id === staffHotelId);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setStaffError('Please enter a valid Google email address.');
      return;
    }
    if (displayName.length < 1) {
      setStaffError('Please enter the hotel manager name.');
      return;
    }
    if (!hotel) return;

    setAssigning(true);
    try {
      await onAssignHotelStaff({
        email: normalizedEmail,
        displayName,
        hotelId: hotel.id,
        hotelName: hotel.name,
      });
      setStaffEmail('');
      setStaffName('');
    } catch {
      setStaffError('Could not save hotel account. Please try again.');
    } finally {
      setAssigning(false);
    }
  };

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#E5E1D8]">
        <div>
          <p className="text-xs text-[#807A71]">System Admin · Nyeri County Platform</p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-[#171614]">
            Admin Console
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!hotelsSynced && (
            <button
              type="button"
              disabled={seedingHotels}
              onClick={handleSeedRestaurants}
              className="min-h-[40px] px-4 rounded-lg border border-[#2D4F3C] text-[#2D4F3C] bg-white text-xs font-medium hover:bg-[#EAF0EC] disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {seedingHotels ? 'Seeding...' : 'Seed restaurants'}
            </button>
          )}
          {!menuSynced && (
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeed}
              className="min-h-[40px] px-4 rounded-lg border border-[#2D4F3C] text-[#2D4F3C] bg-white text-xs font-medium hover:bg-[#EAF0EC] disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {seeding ? 'Publishing...' : 'Publish all hotel menus'}
            </button>
          )}

          <div className="inline-flex flex-wrap p-1 rounded-lg bg-[#F2EFEA]">
            <button
              type="button"
              onClick={() => setTab('restaurants')}
              className={`min-h-[36px] px-3.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'restaurants' ? 'bg-white text-[#171614] shadow-xs' : 'text-[#5C5852]'
              }`}
            >
              Restaurants ({hotels.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('staff')}
              className={`min-h-[36px] px-3.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'staff' ? 'bg-white text-[#171614] shadow-xs' : 'text-[#5C5852]'
              }`}
            >
              Staff
            </button>
            <button
              type="button"
              onClick={() => setTab('orders')}
              className={`min-h-[36px] px-3.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'orders' ? 'bg-white text-[#171614] shadow-xs' : 'text-[#5C5852]'
              }`}
            >
              Orders ({activeOrders.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('menus')}
              className={`min-h-[36px] px-3.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'menus' ? 'bg-white text-[#171614] shadow-xs' : 'text-[#5C5852]'
              }`}
            >
              Menus
            </button>
            <button
              type="button"
              onClick={() => setTab('reviews')}
              className={`min-h-[36px] px-3.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'reviews' ? 'bg-white text-[#171614] shadow-xs' : 'text-[#5C5852]'
              }`}
            >
              Reviews ({reviews.length})
            </button>
          </div>
        </div>
      </div>

      {/* Platform KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5E1D8] rounded-xl p-4">
          <p className="text-xs text-[#807A71]">Restaurants live</p>
          <p className="mt-1 text-2xl font-semibold text-[#171614] tabular-nums">
            {hotels.filter((h) => h.active !== false).length} / {hotels.length}
          </p>
        </div>
        <div className="bg-white border border-[#E5E1D8] rounded-xl p-4">
          <p className="text-xs text-[#807A71]">Hotel staff accounts</p>
          <p className="mt-1 text-2xl font-semibold text-[#171614] tabular-nums">
            {hotelStaff.filter((s) => s.active).length}
          </p>
        </div>
        <div className="bg-white border border-[#E5E1D8] rounded-xl p-4">
          <p className="text-xs text-[#807A71]">Active orders</p>
          <p className="mt-1 text-2xl font-semibold text-[#171614] tabular-nums">
            {activeOrders.length}
          </p>
        </div>
        <div className="bg-white border border-[#E5E1D8] rounded-xl p-4">
          <p className="text-xs text-[#807A71]">Platform sales</p>
          <p className="mt-1 text-2xl font-semibold text-[#171614] tabular-nums">
            {formatMoney(totalRevenueCents)}
          </p>
        </div>
      </div>

      {tab === 'restaurants' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#5C5852]">
              Manage Nyeri County restaurants stored in Firestore. Deactivated restaurants are hidden from diners without deleting historical orders.
            </p>
            <button
              type="button"
              onClick={() => {
                if (showHotelForm && !editingHotel) {
                  setShowHotelForm(false);
                } else {
                  resetHotelForm();
                  setShowHotelForm(true);
                }
              }}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-lg bg-[#2D4F3C] text-white text-xs font-medium hover:bg-[#233E2F] transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{showHotelForm && !editingHotel ? 'Close form' : 'Add restaurant'}</span>
            </button>
          </div>

          {showHotelForm && (
            <form
              onSubmit={handleSaveRestaurant}
              className="bg-white border border-[#E5E1D8] rounded-2xl p-5 space-y-4"
            >
              <h2 className="font-display text-lg font-semibold text-[#171614]">
                {editingHotel ? `Edit ${editingHotel.name}` : 'Add new Nyeri restaurant'}
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#5C5852] mb-1">Name</label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={hotelName}
                    onChange={(e) => setHotelName(e.target.value)}
                    placeholder="Aberdare Grill House"
                    className="w-full min-h-[42px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C5852] mb-1">Area</label>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={hotelArea}
                    onChange={(e) => setHotelArea(e.target.value)}
                    placeholder="Nyeri Town"
                    className="w-full min-h-[42px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C5852] mb-1">Cuisine</label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={hotelCuisine}
                    onChange={(e) => setHotelCuisine(e.target.value)}
                    placeholder="Nyama Choma & Cellar"
                    className="w-full min-h-[42px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#5C5852] mb-1">Address</label>
                  <input
                    type="text"
                    required
                    maxLength={140}
                    value={hotelAddress}
                    onChange={(e) => setHotelAddress(e.target.value)}
                    placeholder="Kimathi Way, Nyeri"
                    className="w-full min-h-[42px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C5852] mb-1">Opening hours</label>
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
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5C5852] mb-1">Description</label>
                <textarea
                  rows={2}
                  required
                  maxLength={280}
                  value={hotelDesc}
                  onChange={(e) => setHotelDesc(e.target.value)}
                  placeholder="Charcoal grill, Swahili favorites, and chilled wines in central Nyeri."
                  className="w-full rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 py-2 text-sm resize-none"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#5C5852] mb-1">Delivery time</label>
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
                  <label className="block text-xs font-medium text-[#5C5852] mb-1">Pickup (min)</label>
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
                <div>
                  <label className="block text-xs font-medium text-[#5C5852] mb-1">Delivery fee (KSh)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={hotelFeeShillings}
                    onChange={(e) => setHotelFeeShillings(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C5852] mb-1">Free over (KSh)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={hotelThresholdShillings}
                    onChange={(e) => setHotelThresholdShillings(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#5C5852] mb-1">Latitude</label>
                  <input
                    type="number"
                    step="0.0001"
                    required
                    value={hotelLat}
                    onChange={(e) => setHotelLat(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C5852] mb-1">Longitude</label>
                  <input
                    type="number"
                    step="0.0001"
                    required
                    value={hotelLng}
                    onChange={(e) => setHotelLng(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-[#5C5852]">
                  Cover image (pick a preset or enter an https:// URL)
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {HOTEL_COVER_PRESETS.map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => setHotelCover(preset.url)}
                      className={`overflow-hidden rounded-lg border text-left transition-colors ${
                        hotelCover === preset.url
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
                  ))}
                </div>
                <input
                  type="text"
                  maxLength={300}
                  value={hotelCover}
                  onChange={(e) => setHotelCover(e.target.value)}
                  placeholder="https://... or choose a preset above"
                  className="w-full min-h-[40px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 text-xs text-[#5C5852]"
                />
              </div>

              <div className="pt-3 border-t border-[#E5E1D8] space-y-3">
                <p className="text-xs font-semibold text-[#171614]">
                  M-Pesa Paybill / Till (optional)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#5C5852] mb-1">Channel</label>
                    <select
                      value={hotelMpesaType}
                      onChange={(e) => setHotelMpesaType(e.target.value as MpesaType)}
                      className="w-full min-h-[42px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 text-sm"
                    >
                      <option value="">Not set</option>
                      <option value="paybill">Paybill</option>
                      <option value="till">Till (Buy Goods)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5C5852] mb-1">
                      {hotelMpesaType === 'paybill' ? 'Paybill number' : 'Till / Business number'}
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      disabled={hotelMpesaType === ''}
                      maxLength={12}
                      value={hotelMpesaNumber}
                      onChange={(e) =>
                        setHotelMpesaNumber(e.target.value.replace(/\D/g, '').slice(0, 12))
                      }
                      placeholder={hotelMpesaType === 'paybill' ? '522522' : '8459210'}
                      className="w-full min-h-[42px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 text-sm font-mono tabular-nums disabled:opacity-50"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5C5852] mb-1">
                      Account No. (Paybill)
                    </label>
                    <input
                      type="text"
                      disabled={hotelMpesaType !== 'paybill'}
                      maxLength={40}
                      value={hotelMpesaAccount}
                      onChange={(e) => setHotelMpesaAccount(e.target.value)}
                      placeholder="Order code if blank"
                      className="w-full min-h-[42px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 text-sm disabled:opacity-50"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5C5852] mb-1">
                      Business name
                    </label>
                    <input
                      type="text"
                      disabled={hotelMpesaType === ''}
                      maxLength={80}
                      value={hotelMpesaName}
                      onChange={(e) => setHotelMpesaName(e.target.value)}
                      placeholder="Optional"
                      className="w-full min-h-[42px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 text-sm disabled:opacity-50"
                    />
                  </div>
                </div>
              </div>

              {hotelError && <p className="text-xs text-[#9E2A2B]">{hotelError}</p>}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={savingHotel}
                  className="min-h-[42px] px-5 rounded-lg bg-[#2D4F3C] text-white text-xs font-medium hover:bg-[#233E2F] disabled:opacity-60"
                >
                  {savingHotel
                    ? 'Saving...'
                    : editingHotel
                      ? 'Save changes'
                      : 'Add restaurant'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowHotelForm(false);
                    resetHotelForm();
                  }}
                  className="min-h-[42px] px-4 text-xs text-[#5C5852] hover:bg-[#F2EFEA] rounded-lg"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="bg-white border border-[#E5E1D8] rounded-2xl overflow-hidden divide-y divide-[#E5E1D8]">
            {hotels.map((hotel) => {
              const isActive = hotel.active !== false;
              return (
                <div
                  key={hotel.id}
                  className="p-4 sm:px-6 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {hotel.coverImage ? (
                      <img
                        src={hotel.coverImage}
                        alt={hotel.name}
                        className="w-16 h-12 rounded-lg object-cover bg-[#EAE5DC] shrink-0"
                      />
                    ) : null}
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-[#171614] truncate">
                        {hotel.name}{' '}
                        {!isActive && (
                          <span className="text-xs font-normal text-[#9E2A2B]">· Inactive</span>
                        )}
                      </h3>
                      <p className="text-xs text-[#5C5852] tabular-nums truncate">
                        {hotel.area} · {hotel.cuisine} · {formatMoney(hotel.deliveryFeeCents)} fee
                        {hotel.mpesaType && hotel.mpesaNumber ? (
                          <span className="font-medium text-[#2D4F3C]">
                            {' '}
                            · {hotel.mpesaType === 'paybill' ? 'Paybill' : 'Till'} {hotel.mpesaNumber}
                          </span>
                        ) : null}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditHotel(hotel)}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-[#E5E1D8] text-[#5C5852] hover:text-[#171614] hover:bg-[#F2EFEA]"
                      aria-label={`Edit ${hotel.name}`}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleHotelActive(hotel)}
                      className={`min-h-[40px] px-3.5 rounded-lg border text-xs font-medium whitespace-nowrap transition-colors ${
                        isActive
                          ? 'border-[#2D4F3C] bg-[#EAF0EC] text-[#2D4F3C] hover:bg-[#dce6df]'
                          : 'border-[#E5E1D8] bg-[#FAF9F7] text-[#5C5852] hover:bg-[#F2EFEA]'
                      }`}
                    >
                      {isActive ? 'Active' : 'Reactivate'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'staff' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleAssign}
            className="lg:col-span-5 bg-white border border-[#E5E1D8] rounded-2xl p-5 space-y-4 self-start"
          >
            <div>
              <h2 className="font-display text-xl font-semibold text-[#171614]">
                Create restaurant account
              </h2>
              <p className="mt-1 text-xs text-[#5C5852] leading-relaxed">
                Only a System Admin can create restaurant accounts. Enter a manager&apos;s Google email to unlock the Hotel Portal for their hotel only, where they can add and manage their own foods.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5C5852] mb-1">
                Manager Google email
              </label>
              <input
                type="email"
                required
                value={staffEmail}
                onChange={(e) => setStaffEmail(e.target.value)}
                placeholder="manager@example.com"
                className="w-full min-h-[42px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5C5852] mb-1">
                Manager name
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                placeholder="Peter Mwangi"
                className="w-full min-h-[42px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5C5852] mb-1">
                Assigned hotel
              </label>
              <select
                value={staffHotelId}
                onChange={(e) => setStaffHotelId(e.target.value)}
                className="w-full min-h-[42px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 text-sm"
              >
                {hotels.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} — {h.area}
                  </option>
                ))}
              </select>
            </div>

            {staffError && <p className="text-xs text-[#9E2A2B]">{staffError}</p>}

            <button
              type="submit"
              disabled={assigning}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] rounded-lg bg-[#2D4F3C] text-white text-sm font-medium hover:bg-[#233E2F] disabled:opacity-60 transition-colors"
            >
              <UserPlus className="w-4 h-4" aria-hidden="true" />
              <span>{assigning ? 'Creating account...' : 'Create restaurant account'}</span>
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-[#E5E1D8] rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E5E1D8]">
              <h2 className="font-display text-xl font-semibold text-[#171614]">
                Assigned hotel accounts
              </h2>
            </div>

            {hotelStaff.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#5C5852]">
                No hotel manager emails assigned yet. Add one on the left to enable a separate hotel login.
              </div>
            ) : (
              <ul className="divide-y divide-[#E5E1D8]">
                {hotelStaff.map((staff) => (
                  <li
                    key={staff.email}
                    className="p-4 sm:px-5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#171614]">
                        {staff.displayName}{' '}
                        <span className="font-normal text-[#5C5852]">· {staff.hotelName}</span>
                      </p>
                      <p className="text-xs text-[#807A71] truncate">{staff.email}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleStaffActive(staff)}
                        className={`min-h-[36px] px-3 rounded-lg border text-xs font-medium whitespace-nowrap ${
                          staff.active
                            ? 'border-[#2D4F3C] bg-[#EAF0EC] text-[#2D4F3C]'
                            : 'border-[#E5E1D8] bg-[#FAF9F7] text-[#5C5852]'
                        }`}
                      >
                        {staff.active ? 'Active' : 'Paused'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveHotelStaff(staff.email)}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#807A71] hover:text-[#9E2A2B] hover:bg-[#FAF9F7]"
                        aria-label={`Remove ${staff.email}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <select
              aria-label="Filter orders by hotel"
              value={filterHotelId}
              onChange={(e) => setFilterHotelId(e.target.value)}
              className="min-h-[40px] px-3 rounded-lg border border-[#E5E1D8] bg-white text-xs font-medium text-[#171614]"
            >
              <option value="all">All Nyeri hotels</option>
              {hotels.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
          </div>

          {visibleOrders.length === 0 ? (
            <div className="bg-white border border-[#E5E1D8] rounded-2xl p-10 text-center text-sm text-[#5C5852]">
              No orders found for this selection.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {visibleOrders.map((order) => {
                const transition =
                  order.status !== 'completed' && order.status !== 'cancelled'
                    ? order.fulfillment === 'pickup' && order.status === 'ready'
                      ? { next: 'completed' as OrderStatus, label: 'Mark picked up' }
                      : NEXT_STATUS_MAP[order.status]
                    : null;

                return (
                  <article
                    key={order.id}
                    className="bg-white border border-[#E5E1D8] rounded-2xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-mono text-sm font-medium text-[#171614]">
                          {order.orderCode}
                        </span>
                        <span className="text-xs font-medium text-[#2D4F3C] capitalize">
                          {order.status.replaceAll('_', ' ')}
                        </span>
                      </div>
                      {order.hotelName && (
                        <p className="mt-1 text-xs font-semibold text-[#171614]">
                          {order.hotelName}
                        </p>
                      )}
                      <p className="mt-0.5 text-xs text-[#5C5852]">
                        {order.customerName} · {order.customerPhone}
                      </p>
                      <ul className="mt-3 pt-3 border-t border-[#E5E1D8] space-y-1 text-xs text-[#5C5852]">
                        {order.items.map((item, idx) => (
                          <li key={`${item.dishId}-${idx}`}>
                            <span className="font-semibold text-[#171614] tabular-nums">
                              {item.qty}×
                            </span>{' '}
                            {item.name}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="pt-3 border-t border-[#E5E1D8] space-y-2">
                      <div className="flex justify-between text-xs">
                        <span className="text-[#5C5852]">Total</span>
                        <span className="font-semibold text-[#171614] tabular-nums">
                          {formatMoney(order.totalCents)}
                        </span>
                      </div>
                      {transition && (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => onAdvanceOrder(order.id, transition.next)}
                            className="flex-1 min-h-[38px] px-3 rounded-lg bg-[#2D4F3C] text-white text-xs font-medium hover:bg-[#233E2F]"
                          >
                            {transition.label}
                          </button>
                          <button
                            type="button"
                            onClick={() => onAdvanceOrder(order.id, 'cancelled')}
                            className="min-h-[38px] px-3 rounded-lg border border-[#E5E1D8] text-xs font-medium text-[#9E2A2B]"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'menus' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <select
              aria-label="Filter menu by hotel"
              value={filterHotelId}
              onChange={(e) => setFilterHotelId(e.target.value)}
              className="min-h-[40px] px-3 rounded-lg border border-[#E5E1D8] bg-white text-xs font-medium text-[#171614]"
            >
              <option value="all">All Nyeri hotels</option>
              {hotels.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
          </div>

          <div className="bg-white border border-[#E5E1D8] rounded-2xl overflow-hidden divide-y divide-[#E5E1D8]">
            {visibleMenu.map((dish) => (
              <div key={dish.id} className="p-4 sm:px-6 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-[#171614] truncate">{dish.name}</h3>
                  <p className="text-xs text-[#5C5852] tabular-nums">
                    {dish.hotelName} · {dish.category} · {formatMoney(dish.priceCents)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleAvailability(dish)}
                  className={`min-h-[40px] px-4 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    dish.available
                      ? 'border-[#2D4F3C] bg-[#EAF0EC] text-[#2D4F3C]'
                      : 'border-[#E5E1D8] bg-[#FAF9F7] text-[#5C5852]'
                  }`}
                >
                  {dish.available ? 'In stock' : 'Sold out'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'reviews' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <select
              aria-label="Filter reviews by hotel"
              value={filterHotelId}
              onChange={(e) => setFilterHotelId(e.target.value)}
              className="min-h-[40px] px-3 rounded-lg border border-[#E5E1D8] bg-white text-xs font-medium text-[#171614]"
            >
              <option value="all">All Nyeri hotels</option>
              {hotels.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>

            <div className="inline-flex p-1 rounded-lg bg-[#F2EFEA] overflow-x-auto no-scrollbar">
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
          </div>

          {visibleReviews.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-white border border-[#E5E1D8] rounded-xl p-4">
                <p className="text-xs text-[#807A71]">Average dish rating</p>
                <div className="mt-1 flex items-center gap-2">
                  <span className="text-2xl font-semibold text-[#171614] tabular-nums">
                    {avgReviewFood?.toFixed(1)}
                  </span>
                  <StarRatingDisplay value={avgReviewFood ?? 0} />
                  <span className="text-xs text-[#807A71] tabular-nums">({visibleReviews.length})</span>
                </div>
              </div>
              <div className="bg-white border border-[#E5E1D8] rounded-xl p-4">
                <p className="text-xs text-[#807A71]">Average service rating</p>
                <div className="mt-1 flex items-center gap-2">
                  <span className="text-2xl font-semibold text-[#171614] tabular-nums">
                    {avgReviewService?.toFixed(1)}
                  </span>
                  <StarRatingDisplay value={avgReviewService ?? 0} />
                  <span className="text-xs text-[#807A71] tabular-nums">({visibleReviews.length})</span>
                </div>
              </div>
            </div>
          )}

          {filteredVisibleReviews.length === 0 ? (
            <div className="bg-white border border-[#E5E1D8] rounded-2xl p-10 text-center text-sm text-[#5C5852]">
              No diner reviews found for this selection yet.
            </div>
          ) : (
            <div className="bg-white border border-[#E5E1D8] rounded-2xl divide-y divide-[#E5E1D8]">
              {filteredVisibleReviews.map((review) => (
                <article key={review.orderId} className="p-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[#171614]">
                      {review.hotelName}{' '}
                      <span className="font-normal text-[#5C5852]">· {review.reviewerName}</span>{' '}
                      <span className="font-mono text-xs font-normal text-[#807A71]">
                        · {review.orderCode}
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
        </div>
      )}
    </section>
  );
}
