export type MpesaType = 'paybill' | 'till' | '';

export interface Hotel {
  id: string;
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
  active?: boolean;
  sortOrder?: number;
  mpesaType?: MpesaType;
  mpesaNumber?: string;
  mpesaAccount?: string;
  mpesaName?: string;
}

export const HOTEL_COVER_PRESETS: Array<{ label: string; url: string }> = [
  { label: 'Nyama Choma', url: '/src/assets/images/kenya_nyama_choma_1797617649722.jpg' },
  { label: 'Biryani', url: '/src/assets/images/kenya_mombasa_biryani_1797617652696.jpg' },
  { label: 'Chai & Mahamri', url: '/src/assets/images/kenya_mahamri_chai_1797617651473.jpg' },
  { label: 'Wood-Fired Pizza', url: '/src/assets/images/dish_chili_pepperoni_1797617556681.jpg' },
  { label: 'Swahili Pilau', url: '/src/assets/images/kenya_swahili_pilau_1797617650614.jpg' },
  { label: 'Red Wine Lounge', url: '/src/assets/images/red_wine_pour_1797619076567.jpg' },
];

export const NYERI_HOTELS: Hotel[] = [
  {
    id: 'tava-choma-lounge',
    name: 'Tamu Choma Lounge',
    area: 'Nyeri Town',
    address: 'Kimathi Way, Nyeri Town',
    cuisine: 'Nyama Choma & Grill',
    description: 'Slow charcoal-roasted mbuzi, highland beef burgers, ugali & sukuma, and fresh kachumbari.',
    deliveryMinutes: '25–35 min',
    pickupMinutes: 20,
    deliveryFeeCents: 15000,
    freeDeliveryThresholdCents: 200000,
    hours: '10:00 AM – 10:00 PM',
    coverImage: '/src/assets/images/kenya_nyama_choma_1797617649722.jpg',
    lat: -0.4201,
    lng: 36.9476,
  },
  {
    id: 'pwani-swahili-kitchen',
    name: 'Pwani Swahili Kitchen',
    area: "Ruring'u",
    address: "Ruring'u Centre, Nyeri",
    cuisine: 'Swahili Pilau & Biryani',
    description: 'Coastal spiced beef pilau, Mombasa chicken biryani, layered chapatis, and creamy coconut ndengu.',
    deliveryMinutes: '20–30 min',
    pickupMinutes: 15,
    deliveryFeeCents: 12000,
    freeDeliveryThresholdCents: 180000,
    hours: '10:30 AM – 9:30 PM',
    coverImage: '/src/assets/images/kenya_mombasa_biryani_1797617652696.jpg',
    lat: -0.4310,
    lng: 36.9600,
  },
  {
    id: 'kimathi-coffee-bistro',
    name: 'Kimathi Coffee & Bistro',
    area: 'Gakere Road',
    address: 'Gakere Road, Nyeri Town',
    cuisine: 'Chai, Bakery & Bowls',
    description: 'Warm cardamom mahamri, masala chai, Nyeri AA espresso tiramisu, glazed salmon bowls, and coolers.',
    deliveryMinutes: '15–25 min',
    pickupMinutes: 12,
    deliveryFeeCents: 10000,
    freeDeliveryThresholdCents: 150000,
    hours: '7:30 AM – 8:30 PM',
    coverImage: '/src/assets/images/kenya_mahamri_chai_1797617651473.jpg',
    lat: -0.4215,
    lng: 36.9502,
  },
  {
    id: 'mount-kenya-hearth',
    name: 'Mount Kenya Hearth',
    area: 'Kamakwa',
    address: 'Kamakwa Road, Nyeri',
    cuisine: 'Wood-Fired Pizza & Salads',
    description: '48-hour sourdough pizzas, roasted wild mushroom pies, heirloom burrata salads, and rosemary chips.',
    deliveryMinutes: '25–40 min',
    pickupMinutes: 18,
    deliveryFeeCents: 18000,
    freeDeliveryThresholdCents: 220000,
    hours: '11:00 AM – 10:00 PM',
    coverImage: '/src/assets/images/dish_chili_pepperoni_1797617556681.jpg',
    lat: -0.4150,
    lng: 36.9355,
  },
];

export function getHotelById(id?: string): Hotel | undefined {
  if (!id) return undefined;
  return NYERI_HOTELS.find((h) => h.id === id);
}
