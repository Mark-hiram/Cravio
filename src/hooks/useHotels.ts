import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { NYERI_HOTELS, type Hotel } from '../data/hotels';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { sanitizeId, truncate } from '../lib/validation';

export interface HotelSavePayload {
  id?: string;
  name: string;
  area: string;
  address: string;
  cuisine: string;
  description: string;
  deliveryMinutes: string;
  pickupMinutes: number;
  deliveryFeeCents: number;
  freeDeliveryThresholdCents: number;
  hours: string;
  coverImage: string;
  lat: number;
  lng: number;
  active: boolean;
  sortOrder?: number;
}

const DEFAULT_SEEDED_HOTELS: Hotel[] = NYERI_HOTELS.map((h, idx) => ({
  ...h,
  active: h.active ?? true,
  sortOrder: h.sortOrder ?? idx + 1,
}));

function buildHotelDocFields(payload: HotelSavePayload, id: string, sortOrder: number) {
  const cleanCover = truncate(payload.coverImage, 300);
  return {
    id,
    name: truncate(payload.name, 80),
    area: truncate(payload.area, 60),
    address: truncate(payload.address, 140),
    cuisine: truncate(payload.cuisine, 80),
    description: truncate(payload.description, 280),
    deliveryMinutes: truncate(payload.deliveryMinutes, 32),
    pickupMinutes: Math.max(1, Math.min(180, Math.round(payload.pickupMinutes))),
    deliveryFeeCents: Math.max(0, Math.min(500000, Math.round(payload.deliveryFeeCents))),
    freeDeliveryThresholdCents: Math.max(
      0,
      Math.min(5000000, Math.round(payload.freeDeliveryThresholdCents)),
    ),
    hours: truncate(payload.hours, 60),
    coverImage:
      cleanCover && (cleanCover.startsWith('/') || cleanCover.startsWith('https://'))
        ? cleanCover
        : '',
    lat: Math.max(-90, Math.min(90, Number(payload.lat) || -0.4201)),
    lng: Math.max(-180, Math.min(180, Number(payload.lng) || 36.9476)),
    active: Boolean(payload.active),
    sortOrder: Math.max(0, Math.min(1000, Math.round(sortOrder))),
  };
}

export function useHotels(options?: {
  authReady?: boolean;
  isSystemAdmin?: boolean;
  onToast?: (message: string) => void;
}) {
  const authReady = options?.authReady ?? false;
  const isSystemAdmin = options?.isSystemAdmin ?? false;
  const onToast = options?.onToast;

  const [hotels, setHotels] = useState<Hotel[]>(DEFAULT_SEEDED_HOTELS);
  const [hotelsLoaded, setHotelsLoaded] = useState(false);
  const [hotelsSynced, setHotelsSynced] = useState(false);
  const [loading, setLoading] = useState(true);
  const autoSeedAttemptedRef = useRef(false);

  const loadHotels = useCallback(async () => {
    setLoading(true);
    try {
      const q = query(collection(db, 'hotels'), orderBy('sortOrder', 'asc'), limit(50));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const loaded: Hotel[] = snap.docs.map((d, idx) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name ?? ''),
            area: String(data.area ?? 'Nyeri'),
            address: String(data.address ?? ''),
            cuisine: String(data.cuisine ?? ''),
            description: String(data.description ?? ''),
            deliveryMinutes: String(data.deliveryMinutes ?? '25–35 min'),
            pickupMinutes: Number(data.pickupMinutes ?? 20),
            deliveryFeeCents: Number(data.deliveryFeeCents ?? 15000),
            freeDeliveryThresholdCents: Number(data.freeDeliveryThresholdCents ?? 200000),
            hours: String(data.hours ?? '10:00 AM – 10:00 PM'),
            coverImage: String(data.coverImage ?? ''),
            lat: Number(data.lat ?? -0.4201),
            lng: Number(data.lng ?? 36.9476),
            active: data.active !== false,
            sortOrder: Number(data.sortOrder ?? idx + 1),
          };
        });
        setHotels(loaded);
        setHotelsSynced(true);
      } else {
        setHotels(DEFAULT_SEEDED_HOTELS);
        setHotelsSynced(false);
      }
    } catch (error) {
      console.warn('Could not load hotels from Firestore, using bundled fallback:', error);
      setHotels(DEFAULT_SEEDED_HOTELS);
      setHotelsSynced(false);
    } finally {
      setHotelsLoaded(true);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHotels();
  }, [loadHotels]);

  const seedHotels = useCallback(async () => {
    try {
      const batch = writeBatch(db);
      DEFAULT_SEEDED_HOTELS.forEach((hotel, idx) => {
        const id = sanitizeId(hotel.id);
        const fields = buildHotelDocFields(
          {
            id,
            name: hotel.name,
            area: hotel.area,
            address: hotel.address,
            cuisine: hotel.cuisine,
            description: hotel.description,
            deliveryMinutes: hotel.deliveryMinutes,
            pickupMinutes: hotel.pickupMinutes,
            deliveryFeeCents: hotel.deliveryFeeCents,
            freeDeliveryThresholdCents: hotel.freeDeliveryThresholdCents,
            hours: hotel.hours,
            coverImage: hotel.coverImage,
            lat: hotel.lat,
            lng: hotel.lng,
            active: true,
            sortOrder: idx + 1,
          },
          id,
          idx + 1,
        );
        batch.set(doc(db, 'hotels', id), {
          ...fields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
      setHotels(DEFAULT_SEEDED_HOTELS);
      setHotelsSynced(true);
      onToast?.('Restaurants seeded to Firestore');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'hotels');
    }
  }, [onToast]);

  // One-time safe auto-seed when a verified System Admin loads an empty hotels collection
  useEffect(() => {
    if (!authReady || !isSystemAdmin || !hotelsLoaded || hotelsSynced) return;
    if (autoSeedAttemptedRef.current) return;
    autoSeedAttemptedRef.current = true;
    void seedHotels();
  }, [authReady, isSystemAdmin, hotelsLoaded, hotelsSynced, seedHotels]);

  const saveHotel = useCallback(
    async (payload: HotelSavePayload, existingHotel?: Hotel) => {
      const rawId =
        existingHotel?.id ??
        payload.id ??
        payload.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '');
      const id = sanitizeId(rawId || `hotel-${Date.now()}`);
      const path = `hotels/${id}`;
      const sortOrder =
        payload.sortOrder ?? existingHotel?.sortOrder ?? Math.min(1000, hotels.length + 1);
      const fields = buildHotelDocFields(payload, id, sortOrder);

      try {
        if (existingHotel) {
          await updateDoc(doc(db, 'hotels', id), {
            name: fields.name,
            area: fields.area,
            address: fields.address,
            cuisine: fields.cuisine,
            description: fields.description,
            deliveryMinutes: fields.deliveryMinutes,
            pickupMinutes: fields.pickupMinutes,
            deliveryFeeCents: fields.deliveryFeeCents,
            freeDeliveryThresholdCents: fields.freeDeliveryThresholdCents,
            hours: fields.hours,
            coverImage: fields.coverImage,
            lat: fields.lat,
            lng: fields.lng,
            active: fields.active,
            sortOrder: fields.sortOrder,
            updatedAt: serverTimestamp(),
          });
          setHotels((prev) => prev.map((h) => (h.id === id ? { ...h, ...fields } : h)));
          onToast?.(`${fields.name} updated`);
        } else {
          await setDoc(doc(db, 'hotels', id), {
            ...fields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setHotels((prev) => [...prev.filter((h) => h.id !== id), fields]);
          setHotelsSynced(true);
          onToast?.(`${fields.name} added`);
        }
      } catch (error) {
        handleFirestoreError(
          error,
          existingHotel ? OperationType.UPDATE : OperationType.CREATE,
          path,
        );
      }
    },
    [hotels.length, onToast],
  );

  const toggleHotelActive = useCallback(
    async (hotel: Hotel) => {
      const nextActive = hotel.active === false;
      const path = `hotels/${hotel.id}`;
      try {
        // Ensure doc exists if admin toggles a fallback hotel before seeding
        if (!hotelsSynced) {
          await seedHotels();
        }
        await updateDoc(doc(db, 'hotels', hotel.id), {
          active: nextActive,
          updatedAt: serverTimestamp(),
        });
        setHotels((prev) =>
          prev.map((h) => (h.id === hotel.id ? { ...h, active: nextActive } : h)),
        );
        onToast?.(`${hotel.name} ${nextActive ? 'activated' : 'deactivated'}`);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [hotelsSynced, seedHotels, onToast],
  );

  const activeHotels = useMemo(() => hotels.filter((h) => h.active !== false), [hotels]);

  const getHotelById = useCallback(
    (id?: string): Hotel | undefined => {
      if (!id) return undefined;
      return hotels.find((h) => h.id === id);
    },
    [hotels],
  );

  return {
    hotels,
    activeHotels,
    hotelsLoaded,
    hotelsSynced,
    loading,
    getHotelById,
    refreshHotels: loadHotels,
    seedHotels,
    saveHotel,
    toggleHotelActive,
  };
}
