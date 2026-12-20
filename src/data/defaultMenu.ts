import type { MenuCategory } from '../lib/validation';

export interface DishOption {
  id: string;
  name: string;
  priceCents: number;
}

export interface DishOptionGroup {
  id: string;
  label: string;
  required: boolean;
  multi: boolean;
  options: DishOption[];
}

export interface Dish {
  id: string;
  hotelId: string;
  hotelName: string;
  name: string;
  category: MenuCategory;
  description: string;
  priceCents: number;
  prepMinutes: number;
  calories?: number;
  dietary?: string;
  imageUrl?: string;
  available: boolean;
  featured: boolean;
  sortOrder: number;
  optionGroups?: DishOptionGroup[];
}

export const HERO_IMAGE = '/src/assets/images/kenya_nyama_choma_1797617649722.jpg';

export const DISH_PHOTO_PRESETS: Array<{ label: string; url: string }> = [
  { label: 'Nyama Choma', url: '/src/assets/images/kenya_nyama_choma_1797617649722.jpg' },
  { label: 'Beef Pilau', url: '/src/assets/images/kenya_swahili_pilau_1797617650614.jpg' },
  { label: 'Ugali & Stew', url: '/src/assets/images/kenya_ugali_stew_1797617650608.jpg' },
  { label: 'Chapati & Ndengu', url: '/src/assets/images/kenya_chapati_ndengu_1797617650997.jpg' },
  { label: 'Mombasa Biryani', url: '/src/assets/images/kenya_mombasa_biryani_1797617652696.jpg' },
  { label: 'Mahamri & Chai', url: '/src/assets/images/kenya_mahamri_chai_1797617651473.jpg' },
  { label: 'Smash Burger', url: '/src/assets/images/dish_smash_burger_1797617285511.jpg' },
  { label: 'Wood-Fired Pizza', url: '/src/assets/images/dish_sourdough_pizza_1797617285931.jpg' },
  { label: 'Salad Bowl', url: '/src/assets/images/dish_burrata_salad_1797617286672.jpg' },
  { label: 'Chips & Fries', url: '/src/assets/images/dish_rosemary_fries_1797617558033.jpg' },
  { label: 'Tiramisu Dessert', url: '/src/assets/images/dish_espresso_tiramisu_1797617287549.jpg' },
  { label: 'Citrus Cooler', url: '/src/assets/images/dish_blood_orange_soda_1797617558472.jpg' },
  { label: 'Red Wine', url: '/src/assets/images/red_wine_pour_1797619076567.jpg' },
  { label: 'White Wine', url: '/src/assets/images/white_wine_chilled_1797619076911.jpg' },
  { label: 'Whisky', url: '/src/assets/images/craft_whisky_glass_1797619077287.jpg' },
  { label: 'Gin & Tonic', url: '/src/assets/images/botanical_gin_tonic_1797619078742.jpg' },
  { label: 'Cold Lager', url: '/src/assets/images/chilled_lager_beer_1797619093889.jpg' },
];

export const DEFAULT_OPTION_GROUPS: Record<string, DishOptionGroup[]> = {
  'nyama-choma-mbuzi': [
    {
      id: 'portion',
      label: 'Portion Weight',
      required: true,
      multi: false,
      options: [
        { id: 'quarter', name: '¼ kg (Solo)', priceCents: 0 },
        { id: 'half', name: '½ kg (Sharing)', priceCents: 65000 },
        { id: 'one-kg', name: '1 kg (Platter)', priceCents: 185000 },
      ],
    },
    {
      id: 'accompaniment',
      label: 'Add Side',
      required: false,
      multi: true,
      options: [
        { id: 'ugali', name: 'Warm Ugali', priceCents: 15000 },
        { id: 'kachumbari-extra', name: 'Extra Kachumbari', priceCents: 10000 },
        { id: 'pili-pili', name: 'House Pili Pili Sauce', priceCents: 8000 },
      ],
    },
  ],
  'swahili-beef-pilau': [
    {
      id: 'spice',
      label: 'Spice Level',
      required: true,
      multi: false,
      options: [
        { id: 'mild', name: 'Classic Mild', priceCents: 0 },
        { id: 'medium', name: 'Coastal Spiced', priceCents: 0 },
        { id: 'hot', name: 'Extra Pili Pili', priceCents: 0 },
      ],
    },
    {
      id: 'extras',
      label: 'Extras',
      required: false,
      multi: true,
      options: [
        { id: 'avocado', name: 'Sliced Avocado', priceCents: 12000 },
        { id: 'extra-kachumbari', name: 'Extra Kachumbari', priceCents: 10000 },
        { id: 'chapati', name: 'Warm Chapati (1 pc)', priceCents: 10000 },
      ],
    },
  ],
  'ugali-beef-sukuma': [
    {
      id: 'ugali-type',
      label: 'Ugali Choice',
      required: true,
      multi: false,
      options: [
        { id: 'white-maize', name: 'White Maize Ugali', priceCents: 0 },
        { id: 'brown-wimbi', name: 'Wimbi & Millet Brown Ugali', priceCents: 8000 },
      ],
    },
    {
      id: 'extras',
      label: 'Add-Ons',
      required: false,
      multi: true,
      options: [
        { id: 'avocado', name: 'Fresh Avocado Slices', priceCents: 12000 },
        { id: 'extra-greens', name: 'Extra Sukuma Wiki', priceCents: 12000 },
      ],
    },
  ],
  'chapati-coconut-ndengu': [
    {
      id: 'chapatis',
      label: 'Chapati Count',
      required: true,
      multi: false,
      options: [
        { id: 'two', name: '2 Layered Chapatis', priceCents: 0 },
        { id: 'three', name: '3 Layered Chapatis', priceCents: 10000 },
        { id: 'four', name: '4 Layered Chapatis', priceCents: 18000 },
      ],
    },
  ],
  'mombasa-chicken-biryani': [
    {
      id: 'extras',
      label: 'Pair With',
      required: false,
      multi: true,
      options: [
        { id: 'extra-raita', name: 'Extra Cucumber Raita', priceCents: 10000 },
        { id: 'kachumbari', name: 'Fresh Kachumbari', priceCents: 10000 },
        { id: 'roasted-potato', name: 'Extra Spiced Potato', priceCents: 10000 },
      ],
    },
  ],
  'double-tava-burger': [
    {
      id: 'side',
      label: 'Side Choice',
      required: true,
      multi: false,
      options: [
        { id: 'rosemary-chips', name: 'Rosemary Sea-Salt Chips', priceCents: 0 },
        { id: 'burger-only', name: 'Burger Only', priceCents: -20000 },
      ],
    },
  ],
  'margherita-sourdough': [
    {
      id: 'crust',
      label: 'Dough & Crust',
      required: true,
      multi: false,
      options: [
        { id: 'classic', name: '48-Hour Sourdough', priceCents: 0 },
        { id: 'garlic-herb', name: 'Garlic Herb Brush', priceCents: 10000 },
      ],
    },
    {
      id: 'extras',
      label: 'Add-Ons',
      required: false,
      multi: true,
      options: [
        { id: 'chili-honey', name: 'Chili Honey Drizzle', priceCents: 12000 },
        { id: 'extra-cheese', name: 'Extra Mozzarella', priceCents: 20000 },
      ],
    },
  ],
  'tusker-chilled-lager': [
    {
      id: 'pack',
      label: 'Bottle Pack',
      required: true,
      multi: false,
      options: [
        { id: 'single', name: 'Single 500 ml Bottle', priceCents: 0 },
        { id: 'pair', name: '2-Bottle Chilled Pair', priceCents: 30000 },
        { id: 'six-pack', name: '6-Pack Chilled Crate', priceCents: 155000 },
      ],
    },
  ],
  'highland-blended-whisky': [
    {
      id: 'bottle-size',
      label: 'Bottle Size',
      required: true,
      multi: false,
      options: [
        { id: '350ml', name: '350 ml Half Bottle', priceCents: 0 },
        { id: '750ml', name: '750 ml Full Bottle', priceCents: 240000 },
      ],
    },
    {
      id: 'mixer',
      label: 'Add Mixer',
      required: false,
      multi: true,
      options: [
        { id: 'soda', name: 'Chilled Club Soda (500 ml)', priceCents: 15000 },
        { id: 'ginger-ale', name: 'Ginger Ale (500 ml)', priceCents: 15000 },
        { id: 'ice-bag', name: 'Sealed Clear Ice Cup', priceCents: 8000 },
      ],
    },
  ],
  'botanical-gin-tonic': [
    {
      id: 'serve',
      label: 'Serving Size',
      required: true,
      multi: false,
      options: [
        { id: 'single', name: 'Single Pour + Tonic', priceCents: 0 },
        { id: 'double', name: 'Double Pour + Tonic', priceCents: 30000 },
        { id: 'bottle-bundle', name: '750 ml Bottle + 4 Tonics', priceCents: 285000 },
      ],
    },
  ],
  'sauvignon-blanc-white': [
    {
      id: 'serve',
      label: 'Serving Size',
      required: true,
      multi: false,
      options: [
        { id: 'glass', name: 'Chilled Glass (175 ml)', priceCents: 0 },
        { id: 'bottle', name: 'Full Bottle (750 ml)', priceCents: 195000 },
      ],
    },
  ],
  'house-gin-rosemary': [
    {
      id: 'serve',
      label: 'Serving Size',
      required: true,
      multi: false,
      options: [
        { id: 'single', name: 'Single Highball', priceCents: 0 },
        { id: 'carafe', name: 'Carafe for Two', priceCents: 50000 },
      ],
    },
  ],
  'cabernet-shiraz-red': [
    {
      id: 'serve',
      label: 'Serving Size',
      required: true,
      multi: false,
      options: [
        { id: 'glass', name: 'Cellar Glass (175 ml)', priceCents: 0 },
        { id: 'bottle', name: 'Full Bottle (750 ml)', priceCents: 215000 },
      ],
    },
  ],
  'aged-whisky-rocks': [
    {
      id: 'bundle',
      label: 'Serving Bundle',
      required: true,
      multi: false,
      options: [
        { id: 'bottle-only', name: '750 ml Bottle + Ice', priceCents: 0 },
        { id: 'bottle-mixers', name: '750 ml Bottle + 4 Mixers', priceCents: 40000 },
      ],
    },
  ],
  'hearth-amber-lager': [
    {
      id: 'pack',
      label: 'Bottle Pack',
      required: true,
      multi: false,
      options: [
        { id: 'two', name: '2 × 500 ml Chilled', priceCents: 0 },
        { id: 'six', name: '6 × 500 ml Chilled', priceCents: 125000 },
      ],
    },
  ],
};

export const DEFAULT_MENU: Dish[] = [
  // ---- Tamu Choma Lounge (Nyeri Town) ----
  {
    id: 'nyama-choma-mbuzi',
    hotelId: 'tava-choma-lounge',
    hotelName: 'Tamu Choma Lounge',
    name: 'Mbuzi Nyama Choma',
    category: 'Grill & Choma',
    description:
      'Slow charcoal-roasted Kenyan goat finished with flaky sea salt and fresh lime, served alongside crisp tomato-onion kachumbari and house pili pili.',
    priceCents: 75000,
    prepMinutes: 25,
    calories: 690,
    dietary: 'Halal · GF',
    imageUrl: '/src/assets/images/kenya_nyama_choma_1797617649722.jpg',
    available: true,
    featured: true,
    sortOrder: 1,
    optionGroups: DEFAULT_OPTION_GROUPS['nyama-choma-mbuzi'],
  },
  {
    id: 'ugali-beef-sukuma',
    hotelId: 'tava-choma-lounge',
    hotelName: 'Tamu Choma Lounge',
    name: 'Ugali, Beef Stew & Sukuma',
    category: 'Chapati & Bowls',
    description:
      'Comforting Nyeri favorite: warm maize ugali paired with slow-simmered tomato beef stew and lightly sauteed sukuma wiki greens.',
    priceCents: 55000,
    prepMinutes: 16,
    calories: 660,
    dietary: 'Halal · GF',
    imageUrl: '/src/assets/images/kenya_ugali_stew_1797617650608.jpg',
    available: true,
    featured: true,
    sortOrder: 2,
    optionGroups: DEFAULT_OPTION_GROUPS['ugali-beef-sukuma'],
  },
  {
    id: 'double-tava-burger',
    hotelId: 'tava-choma-lounge',
    hotelName: 'Tamu Choma Lounge',
    name: 'Double Tamu Smash Burger',
    category: 'Grill & Choma',
    description:
      'Two seared highland beef patties with melted aged cheddar, caramelized onions, house pickles, and herb sauce on toasted brioche.',
    priceCents: 115000,
    prepMinutes: 15,
    calories: 920,
    dietary: 'Halal',
    imageUrl: '/src/assets/images/dish_smash_burger_1797617285511.jpg',
    available: true,
    featured: false,
    sortOrder: 3,
    optionGroups: DEFAULT_OPTION_GROUPS['double-tava-burger'],
  },
  {
    id: 'rosemary-fries',
    hotelId: 'tava-choma-lounge',
    hotelName: 'Tamu Choma Lounge',
    name: 'Rosemary Sea-Salt Chips',
    category: 'Sides & Salads',
    description:
      'Crisp double-cooked Nyeri highland potato chips tossed with fried rosemary needles, flaky sea salt, and roasted garlic aioli.',
    priceCents: 40000,
    prepMinutes: 10,
    calories: 440,
    dietary: 'Vegetarian',
    imageUrl: '/src/assets/images/dish_rosemary_fries_1797617558033.jpg',
    available: true,
    featured: false,
    sortOrder: 4,
  },

  // ---- Pwani Swahili Kitchen (Ruring'u) ----
  {
    id: 'swahili-beef-pilau',
    hotelId: 'pwani-swahili-kitchen',
    hotelName: 'Pwani Swahili Kitchen',
    name: 'Swahili Beef Pilau',
    category: 'Swahili Plates',
    description:
      'Aromatic long-grain rice simmered with cardamom, cinnamon, cloves, tender braised beef, and caramelized onions. Served with fresh kachumbari.',
    priceCents: 65000,
    prepMinutes: 18,
    calories: 720,
    dietary: 'Halal · GF',
    imageUrl: '/src/assets/images/kenya_swahili_pilau_1797617650614.jpg',
    available: true,
    featured: true,
    sortOrder: 5,
    optionGroups: DEFAULT_OPTION_GROUPS['swahili-beef-pilau'],
  },
  {
    id: 'mombasa-chicken-biryani',
    hotelId: 'pwani-swahili-kitchen',
    hotelName: 'Pwani Swahili Kitchen',
    name: 'Mombasa Chicken Biryani',
    category: 'Swahili Plates',
    description:
      'Saffron-streaked basmati rice layered with coastal spiced roasted chicken, golden potato, crispy onions, and cool cucumber yogurt raita.',
    priceCents: 85000,
    prepMinutes: 20,
    calories: 780,
    dietary: 'Halal',
    imageUrl: '/src/assets/images/kenya_mombasa_biryani_1797617652696.jpg',
    available: true,
    featured: true,
    sortOrder: 6,
    optionGroups: DEFAULT_OPTION_GROUPS['mombasa-chicken-biryani'],
  },
  {
    id: 'chapati-coconut-ndengu',
    hotelId: 'pwani-swahili-kitchen',
    hotelName: 'Pwani Swahili Kitchen',
    name: 'Chapati & Coconut Ndengu',
    category: 'Chapati & Bowls',
    description:
      'Flaky pan-browned layered chapatis served with creamy coastal coconut mung bean stew, ripe Kenyan avocado, and fresh dhania.',
    priceCents: 50000,
    prepMinutes: 14,
    calories: 590,
    dietary: 'Vegan',
    imageUrl: '/src/assets/images/kenya_chapati_ndengu_1797617650997.jpg',
    available: true,
    featured: true,
    sortOrder: 7,
    optionGroups: DEFAULT_OPTION_GROUPS['chapati-coconut-ndengu'],
  },
  {
    id: 'pwani-mahamri-chai',
    hotelId: 'pwani-swahili-kitchen',
    hotelName: 'Pwani Swahili Kitchen',
    name: 'Coastal Mahamri Set',
    category: 'Desserts & Chai',
    description:
      'Three puffed golden cardamom mahamri fried fresh to order, paired with warm spiced Swahili chai.',
    priceCents: 35000,
    prepMinutes: 8,
    calories: 390,
    dietary: 'Vegetarian',
    imageUrl: '/src/assets/images/kenya_mahamri_chai_1797617651473.jpg',
    available: true,
    featured: false,
    sortOrder: 8,
  },

  // ---- Kimathi Coffee & Bistro (Gakere Road) ----
  {
    id: 'mahamri-masala-chai',
    hotelId: 'kimathi-coffee-bistro',
    hotelName: 'Kimathi Coffee & Bistro',
    name: 'Mahamri & Nyeri Masala Chai',
    category: 'Desserts & Chai',
    description:
      'Three golden puffed coastal cardamom mahamri served warm beside a rich ceramic cup of spiced Nyeri masala chai.',
    priceCents: 38000,
    prepMinutes: 7,
    calories: 410,
    dietary: 'Vegetarian',
    imageUrl: '/src/assets/images/kenya_mahamri_chai_1797617651473.jpg',
    available: true,
    featured: true,
    sortOrder: 9,
  },
  {
    id: 'miso-salmon-bowl',
    hotelId: 'kimathi-coffee-bistro',
    hotelName: 'Kimathi Coffee & Bistro',
    name: 'Glazed Salmon Rice Bowl',
    category: 'Chapati & Bowls',
    description:
      'Caramelized miso-glazed salmon fillet over steamed jasmine rice, charred broccolini, shaved cucumber, sesame, and fresh lime.',
    priceCents: 135000,
    prepMinutes: 16,
    calories: 640,
    dietary: 'Gluten-Free',
    imageUrl: '/src/assets/images/dish_miso_salmon_1797617286350.jpg',
    available: true,
    featured: true,
    sortOrder: 10,
  },
  {
    id: 'espresso-tiramisu',
    hotelId: 'kimathi-coffee-bistro',
    hotelName: 'Kimathi Coffee & Bistro',
    name: 'Nyeri AA Coffee Tiramisu',
    category: 'Desserts & Chai',
    description:
      'Layered savoiardi soaked in bold Nyeri AA highland espresso, silky mascarpone cream, and a generous dusting of dark cocoa.',
    priceCents: 65000,
    prepMinutes: 4,
    calories: 420,
    dietary: 'House-Made',
    imageUrl: '/src/assets/images/dish_espresso_tiramisu_1797617287549.jpg',
    available: true,
    featured: false,
    sortOrder: 11,
  },
  {
    id: 'blood-orange-spritz',
    hotelId: 'kimathi-coffee-bistro',
    hotelName: 'Kimathi Coffee & Bistro',
    name: 'Blood Orange & Rosemary Cooler',
    category: 'Drinks',
    description:
      'Chilled citrus soda pressed with blood orange, lightly charred rosemary syrup, and sparkling water over pebble ice.',
    priceCents: 35000,
    prepMinutes: 3,
    calories: 110,
    dietary: 'Non-Alcoholic',
    imageUrl: '/src/assets/images/dish_blood_orange_soda_1797617558472.jpg',
    available: true,
    featured: false,
    sortOrder: 12,
  },

  // ---- Mount Kenya Hearth (Kamakwa) ----
  {
    id: 'hot-honey-pepperoni',
    hotelId: 'mount-kenya-hearth',
    hotelName: 'Mount Kenya Hearth',
    name: 'Soppressata & Chili Honey Pie',
    category: 'Grill & Choma',
    description:
      'Wood-fired blistered sourdough pizza topped with crisp pepperoni cups, tomato sauce, melted provolone, and warm chili honey.',
    priceCents: 125000,
    prepMinutes: 16,
    calories: 890,
    dietary: 'Spicy',
    imageUrl: '/src/assets/images/dish_chili_pepperoni_1797617556681.jpg',
    available: true,
    featured: true,
    sortOrder: 13,
  },
  {
    id: 'margherita-sourdough',
    hotelId: 'mount-kenya-hearth',
    hotelName: 'Mount Kenya Hearth',
    name: 'Wood-Fired Margherita',
    category: 'Grill & Choma',
    description:
      '48-hour sourdough crust, crushed tomatoes, fresh fior di latte mozzarella, torn basil, and cold-pressed olive oil.',
    priceCents: 105000,
    prepMinutes: 14,
    calories: 780,
    dietary: 'Vegetarian',
    imageUrl: '/src/assets/images/dish_sourdough_pizza_1797617285931.jpg',
    available: true,
    featured: true,
    sortOrder: 14,
    optionGroups: DEFAULT_OPTION_GROUPS['margherita-sourdough'],
  },
  {
    id: 'wild-mushroom-pie',
    hotelId: 'mount-kenya-hearth',
    hotelName: 'Mount Kenya Hearth',
    name: 'Roasted Maitake & Thyme Pie',
    category: 'Grill & Choma',
    description:
      'Charred wild mushrooms, taleggio, caramelized leeks, lemon zest, and fresh thyme over blistered sourdough.',
    priceCents: 118000,
    prepMinutes: 16,
    calories: 810,
    dietary: 'Vegetarian',
    imageUrl: '/src/assets/images/dish_mushroom_pie_1797617559382.jpg',
    available: true,
    featured: false,
    sortOrder: 15,
  },
  {
    id: 'burrata-heirloom-salad',
    hotelId: 'mount-kenya-hearth',
    hotelName: 'Mount Kenya Hearth',
    name: 'Heirloom Tomato & Burrata',
    category: 'Sides & Salads',
    description:
      'Creamy burrata over ripe heirloom tomatoes, charred peaches, toasted pine nuts, cracked black pepper, and fresh basil oil.',
    priceCents: 98000,
    prepMinutes: 8,
    calories: 460,
    dietary: 'Vegetarian · GF',
    imageUrl: '/src/assets/images/dish_burrata_salad_1797617286672.jpg',
    available: true,
    featured: false,
    sortOrder: 16,
  },
  {
    id: 'charred-caesar',
    hotelId: 'mount-kenya-hearth',
    hotelName: 'Mount Kenya Hearth',
    name: 'Charred Little Gem Caesar',
    category: 'Sides & Salads',
    description:
      'Blistered little gem hearts, sourdough garlic crumbs, aged Parmigiano, and cracked black pepper dressing.',
    priceCents: 75000,
    prepMinutes: 8,
    calories: 380,
    dietary: 'Contains Fish',
    imageUrl: '/src/assets/images/dish_charred_caesar_1797617557692.jpg',
    available: true,
    featured: false,
    sortOrder: 17,
  },
  {
    id: 'country-sourdough-loaf',
    hotelId: 'mount-kenya-hearth',
    hotelName: 'Mount Kenya Hearth',
    name: 'Warm Country Sourdough',
    category: 'Sides & Salads',
    description:
      'Half loaf baked in our stone deck oven, served with whipped cultured butter and aged balsamic olive oil.',
    priceCents: 45000,
    prepMinutes: 5,
    calories: 320,
    dietary: 'Vegetarian',
    imageUrl: '/src/assets/images/dish_sourdough_loaf_1797617558791.jpg',
    available: true,
    featured: false,
    sortOrder: 18,
  },

  // ---- Wines & Spirits (18+ Licensed Service across Nyeri Hotels) ----
  {
    id: 'tusker-chilled-lager',
    hotelId: 'tava-choma-lounge',
    hotelName: 'Tamu Choma Lounge',
    name: 'Kenyan Cold Lager (500 ml)',
    category: 'Wines & Spirits',
    description:
      'Crisp, malt-forward Kenyan lager delivered ice cold straight from the lounge chiller — the classic match for charcoal mbuzi nyama choma.',
    priceCents: 35000,
    prepMinutes: 3,
    dietary: '18+ · 4.2% ABV',
    imageUrl: '/src/assets/images/chilled_lager_beer_1797619093889.jpg',
    available: true,
    featured: true,
    sortOrder: 19,
    optionGroups: DEFAULT_OPTION_GROUPS['tusker-chilled-lager'],
  },
  {
    id: 'highland-blended-whisky',
    hotelId: 'tava-choma-lounge',
    hotelName: 'Tamu Choma Lounge',
    name: 'Single Malt Highland Whisky',
    category: 'Wines & Spirits',
    description:
      'Smooth oak-aged whisky with warm vanilla, toasted honey, and gentle spice notes. Sealed bottle delivered with optional mixers and clear ice.',
    priceCents: 280000,
    prepMinutes: 4,
    dietary: '18+ · 40% ABV',
    imageUrl: '/src/assets/images/craft_whisky_glass_1797619077287.jpg',
    available: true,
    featured: false,
    sortOrder: 20,
    optionGroups: DEFAULT_OPTION_GROUPS['highland-blended-whisky'],
  },
  {
    id: 'botanical-gin-tonic',
    hotelId: 'pwani-swahili-kitchen',
    hotelName: 'Pwani Swahili Kitchen',
    name: 'Dry Botanical Gin & Tonic',
    category: 'Wines & Spirits',
    description:
      'Juniper-led London dry gin paired with crisp tonic water, fresh lime wheel, and crushed ice — bright alongside spiced pilau and biryani.',
    priceCents: 55000,
    prepMinutes: 4,
    dietary: '18+ · Spirit',
    imageUrl: '/src/assets/images/botanical_gin_tonic_1797619078742.jpg',
    available: true,
    featured: false,
    sortOrder: 21,
    optionGroups: DEFAULT_OPTION_GROUPS['botanical-gin-tonic'],
  },
  {
    id: 'sauvignon-blanc-white',
    hotelId: 'kimathi-coffee-bistro',
    hotelName: 'Kimathi Coffee & Bistro',
    name: 'Chilled Sauvignon Blanc',
    category: 'Wines & Spirits',
    description:
      'Zesty, dry white wine with passionfruit, green apple, and clean mineral finish. Chilled to cellar temperature for glazed salmon and salads.',
    priceCents: 65000,
    prepMinutes: 3,
    dietary: '18+ · Dry White',
    imageUrl: '/src/assets/images/white_wine_chilled_1797619076911.jpg',
    available: true,
    featured: true,
    sortOrder: 22,
    optionGroups: DEFAULT_OPTION_GROUPS['sauvignon-blanc-white'],
  },
  {
    id: 'house-gin-rosemary',
    hotelId: 'kimathi-coffee-bistro',
    hotelName: 'Kimathi Coffee & Bistro',
    name: 'Rosemary & Lime Gin Spritz',
    category: 'Wines & Spirits',
    description:
      'House botanical gin lifted with sparkling tonic, charred highland rosemary, and hand-pressed lime over crystal ice.',
    priceCents: 60000,
    prepMinutes: 4,
    dietary: '18+ · Cocktail',
    imageUrl: '/src/assets/images/botanical_gin_tonic_1797619078742.jpg',
    available: true,
    featured: false,
    sortOrder: 23,
    optionGroups: DEFAULT_OPTION_GROUPS['house-gin-rosemary'],
  },
  {
    id: 'cabernet-shiraz-red',
    hotelId: 'mount-kenya-hearth',
    hotelName: 'Mount Kenya Hearth',
    name: 'Cape Cabernet Shiraz Reserve',
    category: 'Wines & Spirits',
    description:
      'Medium-full ruby red with dark blackberry, cracked pepper, and soft toasted oak. Poured cleanly to complement wood-fired sourdough pizzas.',
    priceCents: 75000,
    prepMinutes: 3,
    dietary: '18+ · Dry Red',
    imageUrl: '/src/assets/images/red_wine_pour_1797619076567.jpg',
    available: true,
    featured: true,
    sortOrder: 24,
    optionGroups: DEFAULT_OPTION_GROUPS['cabernet-shiraz-red'],
  },
  {
    id: 'aged-whisky-rocks',
    hotelId: 'mount-kenya-hearth',
    hotelName: 'Mount Kenya Hearth',
    name: 'Aged Oak Whisky (750 ml)',
    category: 'Wines & Spirits',
    description:
      'Full 750 ml sealed bottle of rich blended reserve whisky, delivered with optional mixers for evenings around the hearth.',
    priceCents: 380000,
    prepMinutes: 4,
    dietary: '18+ · 40% ABV',
    imageUrl: '/src/assets/images/craft_whisky_glass_1797619077287.jpg',
    available: true,
    featured: false,
    sortOrder: 25,
    optionGroups: DEFAULT_OPTION_GROUPS['aged-whisky-rocks'],
  },
  {
    id: 'hearth-amber-lager',
    hotelId: 'mount-kenya-hearth',
    hotelName: 'Mount Kenya Hearth',
    name: 'Cold Amber Lager (2-Pack)',
    category: 'Wines & Spirits',
    description:
      'Two chilled 500 ml amber lager bottles with balanced caramel malt and crisp hop finish, ready for pizza night.',
    priceCents: 65000,
    prepMinutes: 3,
    dietary: '18+ · Beer',
    imageUrl: '/src/assets/images/chilled_lager_beer_1797619093889.jpg',
    available: true,
    featured: false,
    sortOrder: 26,
    optionGroups: DEFAULT_OPTION_GROUPS['hearth-amber-lager'],
  },
];
