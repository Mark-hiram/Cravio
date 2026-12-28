import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Building2,
  Heart,
  LifeBuoy,
  LocateFixed,
  LogOut,
  MapPin,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { formatGpsAddress, getCurrentGpsPosition } from '../lib/gps';
import {
  formatMoney,
  type FulfillmentType,
  isValidKenyanPhone,
  LIMITS,
  normalizeKenyanPhone,
  truncate,
} from '../lib/validation';
import type {
  AccountRole,
  AppView,
  FavoriteDishRecord,
  HotelStaffRecord,
  SavedAddress,
} from '../types';
import { PWAInstallButton } from './PWAInstallButton';
import { AuthPanel, EmailVerificationNotice } from './AuthModal';

interface AccountViewProps {
  user: User | null;
  emailVerified: boolean;
  role: AccountRole;
  staffAssignment: HotelStaffRecord | null;
  profilePhone?: string;
  defaultFulfillment?: FulfillmentType;
  addresses: SavedAddress[];
  favoriteDishes: FavoriteDishRecord[];
  onSignIn: () => void;
  onGoogleSignIn: () => Promise<void>;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onEmailSignUp: (name: string, email: string, password: string) => Promise<void>;
  onResetPassword: (email: string) => Promise<void>;
  onResendVerification: () => Promise<void>;
  onRefreshVerification: () => Promise<boolean>;
  onSignOut: () => Promise<void>;
  onUpdateProfile: (payload: {
    displayName: string;
    phone: string;
    defaultFulfillment: FulfillmentType;
  }) => Promise<void>;
  onNavigate: (view: AppView) => void;
  onAddFavoriteToBag: (fav: FavoriteDishRecord) => void;
  onRemoveFavorite: (dishId: string) => void;
  onAddAddress: (payload: {
    label: string;
    street: string;
    unit: string;
    city: string;
    postalCode: string;
    instructions: string;
  }) => Promise<void>;
  onDeleteAddress: (addressId: string) => Promise<void>;
}

const ROLE_LABELS: Record<AccountRole, string> = {
  customer: 'Customer Account',
  hotel: 'Hotel Manager Account',
  admin: 'System Admin Account',
};

const DELIVERY_INSTRUCTION_PRESETS = [
  'Call upon arrival',
  'Leave at front desk',
  'Leave with security',
  'Leave at the gate',
  'Hand directly to me',
  'Knock lightly',
] as const;

export function AccountView({
  user,
  emailVerified,
  role,
  staffAssignment,
  profilePhone = '',
  defaultFulfillment = 'delivery',
  addresses,
  favoriteDishes,
  onSignIn,
  onGoogleSignIn,
  onEmailSignIn,
  onEmailSignUp,
  onResetPassword,
  onResendVerification,
  onRefreshVerification,
  onSignOut,
  onUpdateProfile,
  onNavigate,
  onAddFavoriteToBag,
  onRemoveFavorite,
  onAddAddress,
  onDeleteAddress,
}: AccountViewProps) {
  const [editingProfile, setEditingProfile] = useState(false);
  const [profName, setProfName] = useState(user?.displayName || '');
  const [profPhone, setProfPhone] = useState(profilePhone);
  const [profFulfillment, setProfFulfillment] = useState<FulfillmentType>(defaultFulfillment);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState('');

  useEffect(() => {
    setProfName(user?.displayName || '');
    setProfPhone(profilePhone);
    setProfFulfillment(defaultFulfillment);
  }, [user?.displayName, profilePhone, defaultFulfillment]);

  const [showForm, setShowForm] = useState(false);
  const [label, setLabel] = useState('Home');
  const [street, setStreet] = useState('');
  const [unit, setUnit] = useState('');
  const [city, setCity] = useState('Nyeri');
  const [postalCode, setPostalCode] = useState('10100');
  const [instructions, setInstructions] = useState('');
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError('');
    const cleanName = truncate(profName, LIMITS.customerNameMax);
    if (cleanName.length < 1) {
      setProfileError('Please enter your display name.');
      return;
    }
    const cleanPhone = profPhone.trim() ? normalizeKenyanPhone(profPhone) : '';
    if (cleanPhone && !isValidKenyanPhone(cleanPhone)) {
      setProfileError('Enter a valid Kenyan phone number (e.g. +254 712 345 678 or 0712 345 678).');
      return;
    }
    setSavingProfile(true);
    try {
      await onUpdateProfile({
        displayName: cleanName,
        phone: cleanPhone,
        defaultFulfillment: profFulfillment,
      });
      setEditingProfile(false);
    } catch {
      setProfileError('Could not update profile right now. Please try again.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleFillGps = async () => {
    setError('');
    setLocating(true);
    try {
      const coords = await getCurrentGpsPosition();
      setStreet(truncate(formatGpsAddress(coords), LIMITS.streetMax));
      setCity('Nyeri');
      setPostalCode('10100');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not get GPS location.');
    } finally {
      setLocating(false);
    }
  };

  const toggleInstructionPreset = (preset: string) => {
    setInstructions((prev) => {
      const parts = prev
        .split(' · ')
        .map((p) => p.trim())
        .filter(Boolean);
      const existingIdx = parts.findIndex((p) => p.toLowerCase() === preset.toLowerCase());
      if (existingIdx >= 0) {
        parts.splice(existingIdx, 1);
        return parts.join(' · ');
      }
      const next = [...parts, preset].join(' · ');
      return next.length <= LIMITS.instructionsMax ? next : prev;
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const s = truncate(street, LIMITS.streetMax);
    const c = truncate(city, LIMITS.cityMax);
    const p = truncate(postalCode, LIMITS.postalMax);
    if (s.length < 3 || c.length < 2 || p.length < 2) {
      setError('Please fill in street, city, and postal code.');
      return;
    }
    setSaving(true);
    try {
      await onAddAddress({
        label: truncate(label || 'Home', LIMITS.labelMax),
        street: s,
        unit: truncate(unit, LIMITS.unitMax),
        city: c,
        postalCode: p,
        instructions: truncate(instructions, LIMITS.instructionsMax),
      });
      setStreet('');
      setUnit('');
      setInstructions('');
      setShowForm(false);
    } catch {
      setError('Could not save address right now. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      <div className="pb-6 border-b border-[#E5E1D8] flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#171614]">Accounts</h1>
          <p className="mt-1 text-sm text-[#5C5852]">
            Separate verified access for customers, Nyeri hotels, and system admin.
          </p>
        </div>
        <PWAInstallButton />
      </div>

      {/* Customer & Hotel Manager Account Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div
          className={`bg-white rounded-2xl p-5 border ${
            user && role === 'customer' ? 'border-[#2D4F3C]' : 'border-[#E5E1D8]'
          }`}
        >
          <UserIcon className="w-5 h-5 text-[#2D4F3C]" strokeWidth={1.75} aria-hidden="true" />
          <h2 className="mt-3 font-display text-lg font-semibold text-[#171614]">Customer</h2>
          <p className="mt-1 text-xs text-[#5C5852] leading-relaxed">
            Order from any Nyeri hotel, pay with M-Pesa on arrival, save addresses, and track deliveries.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('menu')}
            className="mt-4 min-h-[38px] text-xs font-medium text-[#2D4F3C] hover:underline"
          >
            Open customer menu
          </button>
        </div>

        <div
          className={`bg-white rounded-2xl p-5 border ${
            user && role === 'hotel' ? 'border-[#2D4F3C]' : 'border-[#E5E1D8]'
          }`}
        >
          <Building2 className="w-5 h-5 text-[#2D4F3C]" strokeWidth={1.75} aria-hidden="true" />
          <h2 className="mt-3 font-display text-lg font-semibold text-[#171614]">Hotel Manager</h2>
          <p className="mt-1 text-xs text-[#5C5852] leading-relaxed">
            Receive live order tickets for your assigned hotel, update dish stock, and add new menu items.
          </p>
          {role === 'hotel' || role === 'admin' ? (
            <button
              type="button"
              onClick={() => onNavigate('hotel')}
              className="mt-4 min-h-[38px] text-xs font-medium text-[#2D4F3C] hover:underline"
            >
              Open Hotel Portal
            </button>
          ) : (
            <p className="mt-4 text-xs text-[#807A71]">Created by System Admin only</p>
          )}
        </div>
      </div>

      {/* Help Center shortcut & discreet System Admin entry */}
      <div className="flex items-center justify-between -mt-4">
        <button
          type="button"
          onClick={() => onNavigate('help')}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2D4F3C] hover:underline"
        >
          <LifeBuoy className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>Need help? Open Help Center</span>
        </button>
        <button
          type="button"
          onClick={() => (role === 'admin' ? onNavigate('admin') : onSignIn())}
          title={role === 'admin' ? 'Open Admin Console' : 'Admin sign in'}
          aria-label={role === 'admin' ? 'Open Admin Console' : 'Admin sign in'}
          className="inline-flex items-center gap-1 p-1.5 rounded text-[10px] text-[#9C968D] hover:text-[#2D4F3C] transition-colors"
        >
          <ShieldCheck className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
          <span>{role === 'admin' ? 'Admin' : ''}</span>
        </button>
      </div>

      {!user ? (
        <div className="bg-white border border-[#E5E1D8] rounded-2xl p-6 sm:p-8 max-w-md mx-auto">
          <AuthPanel
            onGoogleSignIn={onGoogleSignIn}
            onEmailSignIn={onEmailSignIn}
            onEmailSignUp={onEmailSignUp}
            onResetPassword={onResetPassword}
          />
        </div>
      ) : (
        <>
          <div className="bg-white border border-[#E5E1D8] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs text-[#2D4F3C] font-medium">
                  {ROLE_LABELS[role]}
                  {staffAssignment ? ` · ${staffAssignment.hotelName}` : ''}
                </p>
                <p className="mt-0.5 text-base font-semibold text-[#171614]">
                  {user.displayName || 'Cravio Guest'}
                </p>
                <p className="text-sm text-[#5C5852]">
                  {user.email}
                  {profilePhone ? <span className="tabular-nums"> · {profilePhone}</span> : null}
                </p>
                <p className="mt-0.5 text-xs text-[#807A71]">
                  Default order mode: {defaultFulfillment === 'pickup' ? 'Pickup' : 'Delivery'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {emailVerified && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingProfile((prev) => !prev);
                      setProfileError('');
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-lg border border-[#E5E1D8] bg-white text-xs font-medium text-[#171614] hover:bg-[#F2EFEA] transition-colors"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{editingProfile ? 'Close' : 'Edit profile'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-lg border border-[#E5E1D8] bg-white text-sm font-medium text-[#171614] hover:bg-[#F2EFEA] transition-colors"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  <span>Sign out</span>
                </button>
              </div>
            </div>

            {editingProfile && (
              <form
                onSubmit={handleSaveProfile}
                className="pt-4 border-t border-[#E5E1D8] space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#5C5852] mb-1">
                      Display name
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={profName}
                      onChange={(e) => setProfName(e.target.value)}
                      className="w-full min-h-[42px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5C5852] mb-1">
                      M-Pesa / Phone (+254)
                    </label>
                    <input
                      type="tel"
                      maxLength={32}
                      value={profPhone}
                      onChange={(e) => setProfPhone(e.target.value)}
                      placeholder="+254 712 345 678"
                      className="w-full min-h-[42px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5C5852] mb-1">
                      Preferred fulfillment
                    </label>
                    <select
                      value={profFulfillment}
                      onChange={(e) => setProfFulfillment(e.target.value as FulfillmentType)}
                      className="w-full min-h-[42px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 text-sm"
                    >
                      <option value="delivery">Delivery</option>
                      <option value="pickup">Pickup</option>
                    </select>
                  </div>
                </div>
                {profileError && <p className="text-xs text-[#9E2A2B]">{profileError}</p>}
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="min-h-[40px] px-4 rounded-lg bg-[#2D4F3C] text-white text-xs font-medium hover:bg-[#233E2F] disabled:opacity-60"
                  >
                    {savingProfile ? 'Saving...' : 'Save profile'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingProfile(false)}
                    className="min-h-[40px] px-3 text-xs text-[#5C5852] hover:bg-[#F2EFEA] rounded-lg"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>

          {!emailVerified && user.email && (
            <EmailVerificationNotice
              email={user.email}
              onResend={onResendVerification}
              onRefresh={onRefreshVerification}
            />
          )}

          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-xl font-semibold text-[#171614]">Saved Addresses</h2>
              {!showForm && (
                <button
                  type="button"
                  onClick={() => setShowForm(true)}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-lg border border-[#E5E1D8] bg-white text-xs font-medium text-[#171614] hover:bg-[#F2EFEA] transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add address</span>
                </button>
              )}
            </div>

            {showForm && (
              <form
                onSubmit={handleSave}
                className="bg-white border border-[#E5E1D8] rounded-2xl p-5 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#5C5852] mb-1">Label</label>
                    <input
                      type="text"
                      required
                      maxLength={LIMITS.labelMax}
                      value={label}
                      onChange={(e) => setLabel(e.target.value)}
                      placeholder="Home, Office..."
                      className="w-full min-h-[44px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5C5852] mb-1">House / Floor</label>
                    <input
                      type="text"
                      maxLength={LIMITS.unitMax}
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                      placeholder="Optional"
                      className="w-full min-h-[44px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block text-xs font-medium text-[#5C5852]">Road / Estate</label>
                    <button
                      type="button"
                      disabled={locating}
                      onClick={handleFillGps}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#2D4F3C] hover:underline disabled:opacity-60"
                    >
                      <LocateFixed className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{locating ? 'Locating...' : 'Fill with GPS'}</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    maxLength={LIMITS.streetMax}
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    placeholder="Kimathi Way, Ruring'u Estate"
                    className="w-full min-h-[44px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 text-sm"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#5C5852] mb-1">Town</label>
                    <input
                      type="text"
                      required
                      maxLength={LIMITS.cityMax}
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Nyeri"
                      className="w-full min-h-[44px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5C5852] mb-1">Postal code</label>
                    <input
                      type="text"
                      required
                      maxLength={LIMITS.postalMax}
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      placeholder="10100"
                      className="w-full min-h-[44px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <div className="flex items-baseline justify-between gap-2 mb-1">
                    <label
                      htmlFor="saved-address-instructions"
                      className="block text-xs font-medium text-[#5C5852]"
                    >
                      Drop-off notes
                    </label>
                    {instructions.length > 160 && (
                      <span className="text-[11px] text-[#807A71] tabular-nums">
                        {instructions.length}/{LIMITS.instructionsMax}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5 mb-2" role="group" aria-label="Quick delivery instructions">
                    {DELIVERY_INSTRUCTION_PRESETS.map((preset) => {
                      const active = instructions
                        .toLowerCase()
                        .split(' · ')
                        .map((p) => p.trim())
                        .includes(preset.toLowerCase());
                      return (
                        <button
                          key={preset}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggleInstructionPreset(preset)}
                          className={`min-h-[32px] px-2.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                            active
                              ? 'border-[#2D4F3C] bg-[#EAF0EC] text-[#2D4F3C]'
                              : 'border-[#E5E1D8] bg-[#FAF9F7] text-[#5C5852] hover:text-[#171614] hover:border-[#2D4F3C]/40'
                          }`}
                        >
                          {preset}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    id="saved-address-instructions"
                    type="text"
                    maxLength={LIMITS.instructionsMax}
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    placeholder="Estate name, gate code, or leave with security..."
                    className="w-full min-h-[44px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3 text-sm"
                  />
                </div>
                {error && <p className="text-xs text-[#9E2A2B]">{error}</p>}
                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="min-h-[44px] px-5 rounded-lg bg-[#2D4F3C] text-white text-sm font-medium hover:bg-[#233E2F] disabled:opacity-60"
                  >
                    {saving ? 'Saving...' : 'Save address'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    className="min-h-[44px] px-4 rounded-lg text-sm text-[#5C5852] hover:bg-[#F2EFEA]"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {addresses.length === 0 ? (
              <p className="text-sm text-[#5C5852] py-4">
                No saved addresses yet. Add one for quicker Nyeri delivery checkout.
              </p>
            ) : (
              <ul className="divide-y divide-[#E5E1D8] bg-white border border-[#E5E1D8] rounded-2xl overflow-hidden">
                {addresses.map((addr) => (
                  <li key={addr.id} className="p-4 sm:p-5 flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <MapPin className="w-4 h-4 mt-1 text-[#2D4F3C] shrink-0" aria-hidden="true" />
                      <div>
                        <p className="text-sm font-semibold text-[#171614]">{addr.label}</p>
                        <p className="text-sm text-[#5C5852]">
                          {addr.street}
                          {addr.unit ? `, ${addr.unit}` : ''}, {addr.city} {addr.postalCode}
                        </p>
                        {addr.instructions && (
                          <p className="mt-0.5 text-xs text-[#807A71]">{addr.instructions}</p>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteAddress(addr.id)}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#807A71] hover:text-[#9E2A2B] hover:bg-[#F2EFEA] transition-colors"
                      aria-label={`Delete ${addr.label} address`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-xl font-semibold text-[#171614]">
                Favorite Dishes{favoriteDishes.length > 0 ? ` (${favoriteDishes.length})` : ''}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('menu')}
                className="text-xs font-medium text-[#2D4F3C] hover:underline whitespace-nowrap"
              >
                Browse menu
              </button>
            </div>

            {favoriteDishes.length === 0 ? (
              <p className="text-sm text-[#5C5852] py-2">
                No favorite dishes saved yet. Tap the heart icon on any dish to bookmark it for quick reordering.
              </p>
            ) : (
              <ul className="divide-y divide-[#E5E1D8] bg-white border border-[#E5E1D8] rounded-2xl overflow-hidden">
                {favoriteDishes.map((fav) => (
                  <li
                    key={fav.dishId}
                    className="p-4 sm:px-5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {fav.imageUrl ? (
                        <img
                          src={fav.imageUrl}
                          alt={fav.name}
                          className="w-14 h-11 rounded-lg object-cover bg-[#EAE5DC] shrink-0"
                        />
                      ) : null}
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#171614] truncate">{fav.name}</p>
                        <p className="text-xs text-[#5C5852] tabular-nums">
                          {fav.hotelName} · {formatMoney(fav.priceCents)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onAddFavoriteToBag(fav)}
                        className="inline-flex items-center gap-1 min-h-[38px] px-3.5 rounded-lg bg-[#2D4F3C] text-white text-xs font-medium hover:bg-[#233E2F] transition-colors whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Add</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveFavorite(fav.dishId)}
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-[#E5E1D8] text-[#9E2A2B] hover:bg-[#FAF9F7] transition-colors"
                        aria-label={`Remove ${fav.name} from favorites`}
                      >
                        <Heart className="w-4 h-4 fill-[#9E2A2B] text-[#9E2A2B]" strokeWidth={1.75} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </section>
  );
}
