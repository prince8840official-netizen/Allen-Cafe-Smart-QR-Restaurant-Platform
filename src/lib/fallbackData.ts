import { MenuCategory, MenuItem, PublicTableItem, CustomerReview, LeaderboardEntry } from '../types';

export const FALLBACK_CATEGORIES: MenuCategory[] = [
  { id: 'cat_starters', slug: 'starters', name: 'Starters', imageUrl: '/images/starter-fries.png', sortOrder: 1, isActive: true },
  { id: 'cat_pizza', slug: 'pizza', name: 'Pizza', imageUrl: '/images/pizza-margherita.png', sortOrder: 2, isActive: true },
  { id: 'cat_burgers', slug: 'burgers', name: 'Burgers', imageUrl: '/images/burger-truffle.png', sortOrder: 3, isActive: true },
  { id: 'cat_sandwiches', slug: 'sandwiches', name: 'Sandwiches', imageUrl: '/images/sandwich-club.png', sortOrder: 4, isActive: true },
  { id: 'cat_indian', slug: 'indian-food', name: 'Indian Food', imageUrl: '/images/indian-paneer.png', sortOrder: 5, isActive: true },
  { id: 'cat_chinese', slug: 'chinese-food', name: 'Chinese Food', imageUrl: '/images/chinese-noodles.png', sortOrder: 6, isActive: true },
  { id: 'cat_pasta', slug: 'pasta', name: 'Pasta', imageUrl: '/images/pasta-alfredo.png', sortOrder: 7, isActive: true },
  { id: 'cat_mains', slug: 'main-course', name: 'Main Course', imageUrl: '/images/indian-biryani.png', sortOrder: 8, isActive: true },
  { id: 'cat_desserts', slug: 'desserts', name: 'Desserts', imageUrl: '/images/dessert-brownie.png', sortOrder: 9, isActive: true },
  { id: 'cat_beverages', slug: 'beverages', name: 'Beverages', imageUrl: '/images/beverage-mojito.png', sortOrder: 10, isActive: true },
  { id: 'cat_coffee', slug: 'coffee-tea', name: 'Coffee & Tea', imageUrl: '/images/coffee-latte.png', sortOrder: 11, isActive: true },
  { id: 'cat_combos', slug: 'special-combos', name: 'Special Combos', imageUrl: '/images/combo-banner.png', sortOrder: 12, isActive: true },
];

const pizzaCustomizations = [
  { group: 'Size', options: [{ label: 'Regular (9")', priceDelta: 0 }, { label: 'Large (12")', priceDelta: 140 }] },
  { group: 'Crust', options: [{ label: 'Artisan Hand-Tossed', priceDelta: 0 }, { label: 'Cheese Burst', priceDelta: 80 }, { label: 'Thin Crispy', priceDelta: 20 }] },
  { group: 'Extra Toppings', options: [{ label: 'Extra Mozzarella', priceDelta: 55 }, { label: 'Jalapeños & Olives', priceDelta: 40 }] },
];

const burgerCustomizations = [
  { group: 'Make it a Meal', options: [{ label: 'Burger Only', priceDelta: 0 }, { label: 'With Fries & Mint Cooler', priceDelta: 120 }] },
  { group: 'Add-ons', options: [{ label: 'Double Cheese', priceDelta: 45 }, { label: 'Truffle Mayo Dip', priceDelta: 35 }] },
];

const coffeeCustomizations = [
  { group: 'Milk Choice', options: [{ label: 'Regular Whole Milk', priceDelta: 0 }, { label: 'Oat Milk', priceDelta: 45 }, { label: 'Almond Milk', priceDelta: 50 }] },
  { group: 'Shot', options: [{ label: 'Classic Single', priceDelta: 0 }, { label: 'Extra Espresso Shot', priceDelta: 40 }] },
];

const spiceCustomizations = [
  { group: 'Spice Level', options: [{ label: 'Mild', priceDelta: 0 }, { label: 'Medium Cafe Spice', priceDelta: 0 }, { label: 'Fiery Hot', priceDelta: 0 }] },
];

export const FALLBACK_MENU_ITEMS: MenuItem[] = [
  {
    id: 'item_fries_loaded', categoryId: 'cat_starters', categoryName: 'Starters', categorySlug: 'starters', name: 'Peri-Peri Loaded Fries',
    description: 'Crispy skin-on fries drizzled with aged cheddar sauce, jalapeños, and house peri-peri dust.',
    priceInr: 229, imageUrl: '/images/starter-fries.png', isVeg: true, isAvailable: true,
    badge: 'POPULAR', isPopular: true, isRecommended: true, isTodaysSpecial: false,
    prepMinutes: 12, rating: 4.8, ratingCount: 412, customizations: spiceCustomizations,
  },
  {
    id: 'item_momos_tandoori', categoryId: 'cat_starters', categoryName: 'Starters', categorySlug: 'starters', name: 'Smoky Tandoori Momos',
    description: 'Char-grilled dumplings marinated in roasted spices, served with fiery chili-garlic dip.',
    priceInr: 249, imageUrl: '/images/chinese-momos.png', isVeg: true, isAvailable: true,
    badge: 'BESTSELLER', isPopular: true, isRecommended: false, isTodaysSpecial: true,
    prepMinutes: 14, rating: 4.9, ratingCount: 530, customizations: spiceCustomizations,
  },
  {
    id: 'item_garlic_bread', categoryId: 'cat_starters', categoryName: 'Starters', categorySlug: 'starters', name: 'Cheesy Pull-Apart Garlic Bread',
    description: 'Toasted sourdough baguette smothered in herb garlic butter and melted mozzarella.',
    priceInr: 189, imageUrl: '/images/sandwich-club.png', isVeg: true, isAvailable: true,
    badge: null, isPopular: false, isRecommended: true, isTodaysSpecial: false,
    prepMinutes: 10, rating: 4.6, ratingCount: 248, customizations: [],
  },
  {
    id: 'item_pizza_margherita', categoryId: 'cat_pizza', categoryName: 'Pizza', categorySlug: 'pizza', name: 'Wood-Fired Margherita',
    description: 'San Marzano tomato sauce, fresh buffalo mozzarella, sweet basil, and blistered sourdough crust.',
    priceInr: 349, imageUrl: '/images/pizza-margherita.png', isVeg: true, isAvailable: true,
    badge: 'BESTSELLER', isPopular: true, isRecommended: true, isTodaysSpecial: false,
    prepMinutes: 18, rating: 4.8, ratingCount: 685, customizations: pizzaCustomizations,
  },
  {
    id: 'item_pizza_farmhouse', categoryId: 'cat_pizza', categoryName: 'Pizza', categorySlug: 'pizza', name: 'Garden Farmhouse Crunch',
    description: 'Loaded bell peppers, black olives, roasted corn, red onions, and wild mushrooms.',
    priceInr: 419, imageUrl: '/images/pizza-farmhouse.png', isVeg: true, isAvailable: true,
    badge: 'POPULAR', isPopular: true, isRecommended: true, isTodaysSpecial: false,
    prepMinutes: 19, rating: 4.7, ratingCount: 492, customizations: pizzaCustomizations,
  },
  {
    id: 'item_pizza_paneer', categoryId: 'cat_pizza', categoryName: 'Pizza', categorySlug: 'pizza', name: 'Tandoori Paneer Tikka Pizza',
    description: 'Smoky marinated paneer cubes, charred peppers, onions, and cool mint mayo drizzle.',
    priceInr: 469, imageUrl: '/images/pizza-paneer.png', isVeg: true, isAvailable: true,
    badge: "CHEF'S PICK", isPopular: true, isRecommended: true, isTodaysSpecial: true,
    prepMinutes: 20, rating: 4.9, ratingCount: 740, customizations: pizzaCustomizations,
  },
  {
    id: 'item_burger_truffle', categoryId: 'cat_burgers', categoryName: 'Burgers', categorySlug: 'burgers', name: 'Truffle Smashed Veg Burger',
    description: 'Crispy herb-crusted patty, melted aged cheddar, caramelized onions, and truffle aioli on brioche.',
    priceInr: 269, imageUrl: '/images/burger-truffle.png', isVeg: true, isAvailable: true,
    badge: 'NEW', isPopular: true, isRecommended: true, isTodaysSpecial: false,
    prepMinutes: 15, rating: 4.7, ratingCount: 318, customizations: burgerCustomizations,
  },
  {
    id: 'item_burger_chicken', categoryId: 'cat_burgers', categoryName: 'Burgers', categorySlug: 'burgers', name: 'Peri-Peri Grilled Chicken Burger',
    description: 'Juicy flame-grilled chicken thigh, crisp slaw, pickled jalapeños, and smoky chipotle sauce.',
    priceInr: 319, imageUrl: '/images/burger-chicken.png', isVeg: false, isAvailable: true,
    badge: 'BESTSELLER', isPopular: true, isRecommended: true, isTodaysSpecial: false,
    prepMinutes: 16, rating: 4.9, ratingCount: 604, customizations: burgerCustomizations,
  },
  {
    id: 'item_sandwich_club', categoryId: 'cat_sandwiches', categoryName: 'Sandwiches', categorySlug: 'sandwiches', name: 'Allen Signature Club Sandwich',
    description: 'Triple-decker toasted sourdough packed with grilled veggies, herb mayo, cheese pull & crisps.',
    priceInr: 239, imageUrl: '/images/sandwich-club.png', isVeg: true, isAvailable: true,
    badge: 'POPULAR', isPopular: false, isRecommended: true, isTodaysSpecial: false,
    prepMinutes: 12, rating: 4.6, ratingCount: 280, customizations: [],
  },
  {
    id: 'item_sandwich_chicken_melt', categoryId: 'cat_sandwiches', categoryName: 'Sandwiches', categorySlug: 'sandwiches', name: 'Smoked Chicken Pesto Melt',
    description: 'Tender shredded chicken, house basil pesto, sun-dried tomatoes, and gooey mozzarella.',
    priceInr: 279, imageUrl: '/images/sandwich-club.png', isVeg: false, isAvailable: true,
    badge: null, isPopular: false, isRecommended: false, isTodaysSpecial: false,
    prepMinutes: 13, rating: 4.7, ratingCount: 196, customizations: [],
  },
  {
    id: 'item_indian_paneer', categoryId: 'cat_indian', categoryName: 'Indian Food', categorySlug: 'indian-food', name: 'Royal Paneer Butter Masala',
    description: 'Velvety tomato-cashew gravy finished with cultured butter, served with flaky garlic naan.',
    priceInr: 369, imageUrl: '/images/indian-paneer.png', isVeg: true, isAvailable: true,
    badge: 'BESTSELLER', isPopular: true, isRecommended: true, isTodaysSpecial: false,
    prepMinutes: 20, rating: 4.9, ratingCount: 515, customizations: spiceCustomizations,
  },
  {
    id: 'item_indian_dal', categoryId: 'cat_indian', categoryName: 'Indian Food', categorySlug: 'indian-food', name: 'Slow-Cooked Dal Makhani Bowl',
    description: '24-hour simmered black lentils with roasted garlic tadka, cream swirl, and jeera rice.',
    priceInr: 319, imageUrl: '/images/indian-paneer.png', isVeg: true, isAvailable: true,
    badge: null, isPopular: false, isRecommended: true, isTodaysSpecial: false,
    prepMinutes: 18, rating: 4.8, ratingCount: 342, customizations: spiceCustomizations,
  },
  {
    id: 'item_chinese_noodles', categoryId: 'cat_chinese', categoryName: 'Chinese Food', categorySlug: 'chinese-food', name: 'Wok-Tossed Hakka Noodles',
    description: 'Smoky high-flame tossed noodles with crisp bell peppers, scallions, garlic & sesame oil.',
    priceInr: 259, imageUrl: '/images/chinese-noodles.png', isVeg: true, isAvailable: true,
    badge: 'POPULAR', isPopular: true, isRecommended: false, isTodaysSpecial: false,
    prepMinutes: 14, rating: 4.7, ratingCount: 389, customizations: spiceCustomizations,
  },
  {
    id: 'item_chinese_momos_platter', categoryId: 'cat_chinese', categoryName: 'Chinese Food', categorySlug: 'chinese-food', name: 'Crispy Chili Garlic Momos',
    description: 'Pan-seared dumplings tossed in zesty Schezwan glaze with spring onions and roasted sesame.',
    priceInr: 269, imageUrl: '/images/chinese-momos.png', isVeg: true, isAvailable: true,
    badge: 'NEW', isPopular: false, isRecommended: true, isTodaysSpecial: false,
    prepMinutes: 15, rating: 4.8, ratingCount: 215, customizations: spiceCustomizations,
  },
  {
    id: 'item_pasta_alfredo', categoryId: 'cat_pasta', categoryName: 'Pasta', categorySlug: 'pasta', name: 'Creamy Wild Mushroom Alfredo',
    description: 'Al-dente penne coated in roasted garlic parmesan cream sauce, sautéed mushrooms & parsley.',
    priceInr: 349, imageUrl: '/images/pasta-alfredo.png', isVeg: true, isAvailable: true,
    badge: 'POPULAR', isPopular: true, isRecommended: true, isTodaysSpecial: false,
    prepMinutes: 17, rating: 4.8, ratingCount: 448, customizations: [],
  },
  {
    id: 'item_pasta_arrabbiata', categoryId: 'cat_pasta', categoryName: 'Pasta', categorySlug: 'pasta', name: 'Fiery Pink Sauce Penne',
    description: 'Rich blend of tangy tomato arrabbiata and velvety cream topped with olives & chili flakes.',
    priceInr: 329, imageUrl: '/images/pasta-alfredo.png', isVeg: true, isAvailable: true,
    badge: null, isPopular: false, isRecommended: false, isTodaysSpecial: false,
    prepMinutes: 16, rating: 4.7, ratingCount: 264, customizations: spiceCustomizations,
  },
  {
    id: 'item_biryani_chicken', categoryId: 'cat_mains', categoryName: 'Main Course', categorySlug: 'main-course', name: 'Hyderabadi Dum Biryani Handi',
    description: 'Slow-steamed saffron basmati rice layered with spiced chicken, crispy onions & mint raita.',
    priceInr: 399, imageUrl: '/images/indian-biryani.png', isVeg: false, isAvailable: true,
    badge: "CHEF'S PICK", isPopular: true, isRecommended: true, isTodaysSpecial: true,
    prepMinutes: 22, rating: 4.9, ratingCount: 622, customizations: spiceCustomizations,
  },
  {
    id: 'item_biryani_veg', categoryId: 'cat_mains', categoryName: 'Main Course', categorySlug: 'main-course', name: 'Subz Zafrani Dum Biryani',
    description: 'Earthen-pot fragrant rice with marinated paneer, seasonal veggies, saffron & cooling raita.',
    priceInr: 349, imageUrl: '/images/indian-biryani.png', isVeg: true, isAvailable: true,
    badge: null, isPopular: false, isRecommended: true, isTodaysSpecial: false,
    prepMinutes: 20, rating: 4.8, ratingCount: 310, customizations: spiceCustomizations,
  },
  {
    id: 'item_dessert_brownie', categoryId: 'cat_desserts', categoryName: 'Desserts', categorySlug: 'desserts', name: 'Warm Belgian Walnut Brownie',
    description: 'Gooey dark chocolate fudge brownie topped with Madagascar vanilla gelato & hot fudge.',
    priceInr: 229, imageUrl: '/images/dessert-brownie.png', isVeg: true, isAvailable: true,
    badge: 'BESTSELLER', isPopular: true, isRecommended: true, isTodaysSpecial: false,
    prepMinutes: 8, rating: 4.9, ratingCount: 590, customizations: [],
  },
  {
    id: 'item_dessert_tiramisu', categoryId: 'cat_desserts', categoryName: 'Desserts', categorySlug: 'desserts', name: 'Classic Espresso Tiramisu',
    description: 'Espresso-soaked savoiardi layered with whipped mascarpone cream and Dutch cocoa dust.',
    priceInr: 279, imageUrl: '/images/dessert-tiramisu.png', isVeg: true, isAvailable: true,
    badge: 'NEW', isPopular: false, isRecommended: true, isTodaysSpecial: true,
    prepMinutes: 6, rating: 4.9, ratingCount: 275, customizations: [],
  },
  {
    id: 'item_bev_mojito', categoryId: 'cat_beverages', categoryName: 'Beverages', categorySlug: 'beverages', name: 'Blueberry Mint Mojito',
    description: 'Crushed blueberries, garden mint, fresh lime juice, and sparkling fizz over pebble ice.',
    priceInr: 179, imageUrl: '/images/beverage-mojito.png', isVeg: true, isAvailable: true,
    badge: 'POPULAR', isPopular: true, isRecommended: false, isTodaysSpecial: false,
    prepMinutes: 5, rating: 4.8, ratingCount: 392, customizations: [],
  },
  {
    id: 'item_bev_shake', categoryId: 'cat_beverages', categoryName: 'Beverages', categorySlug: 'beverages', name: 'Hazelnut Belgian Choco Shake',
    description: 'Thick roasted hazelnut & dark chocolate shake crowned with whipped cream and crisp wafer.',
    priceInr: 249, imageUrl: '/images/beverage-shake.png', isVeg: true, isAvailable: true,
    badge: 'BESTSELLER', isPopular: true, isRecommended: true, isTodaysSpecial: false,
    prepMinutes: 6, rating: 4.9, ratingCount: 460, customizations: [],
  },
  {
    id: 'item_coffee_latte', categoryId: 'cat_coffee', categoryName: 'Coffee & Tea', categorySlug: 'coffee-tea', name: 'Signature Iced Caramel Latte',
    description: 'Double-shot single-origin espresso swirled with silky cold milk & house salted caramel.',
    priceInr: 219, imageUrl: '/images/coffee-latte.png', isVeg: true, isAvailable: true,
    badge: 'BESTSELLER', isPopular: true, isRecommended: true, isTodaysSpecial: false,
    prepMinutes: 5, rating: 4.9, ratingCount: 810, customizations: coffeeCustomizations,
  },
  {
    id: 'item_coffee_cappuccino', categoryId: 'cat_coffee', categoryName: 'Coffee & Tea', categorySlug: 'coffee-tea', name: 'Artisan Roast Cappuccino',
    description: 'Velvety microfoam over balanced medium-dark roast espresso with crisp rosetta latte art.',
    priceInr: 179, imageUrl: '/images/coffee-cappuccino.png', isVeg: true, isAvailable: true,
    badge: 'POPULAR', isPopular: true, isRecommended: true, isTodaysSpecial: false,
    prepMinutes: 5, rating: 4.8, ratingCount: 540, customizations: coffeeCustomizations,
  },
  {
    id: 'item_combo_table', categoryId: 'cat_combos', categoryName: 'Special Combos', categorySlug: 'special-combos', name: 'Cafe Game Night Combo',
    description: 'Truffle Smashed Burger + Peri-Peri Loaded Fries + Iced Caramel Latte — Save ₹140!',
    priceInr: 579, imageUrl: '/images/combo-banner.png', isVeg: true, isAvailable: true,
    badge: 'SAVE 20%', isPopular: true, isRecommended: true, isTodaysSpecial: true,
    prepMinutes: 18, rating: 4.9, ratingCount: 488, customizations: [],
  },
  {
    id: 'item_combo_pizza_date', categoryId: 'cat_combos', categoryName: 'Special Combos', categorySlug: 'special-combos', name: 'Pizza & Coolers Duo Box',
    description: 'Tandoori Paneer Pizza + Cheesy Garlic Bread + 2 Blueberry Mint Mojitos — Built for sharing.',
    priceInr: 799, imageUrl: '/images/pizza-paneer.png', isVeg: true, isAvailable: true,
    badge: 'SAVE 22%', isPopular: false, isRecommended: true, isTodaysSpecial: true,
    prepMinutes: 20, rating: 4.9, ratingCount: 365, customizations: [],
  },
];

export function getFallbackTables(): PublicTableItem[] {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://allen-cafe-smart-qr-restaurant-plat.vercel.app';
  const zones = ['Window Lounge', 'Window Lounge', 'Main Hall', 'Main Hall', 'Center Stage', 'Center Stage', 'Garden Patio', 'Garden Patio', 'Cozy Corner', 'VIP Booth'];
  const capacities = [2, 4, 4, 4, 6, 4, 2, 4, 6, 8];
  return Array.from({ length: 10 }, (_, idx) => {
    const num = String(idx + 1).padStart(2, '0');
    const code = `table-${num}`;
    const sig = `preview-${num}`;
    return {
      id: `tbl_${num}`,
      code,
      label: `Table ${num}`,
      capacity: capacities[idx],
      zone: zones[idx],
      sig,
      qrUrl: `${origin}/t/${code}?sig=${sig}`,
    };
  });
}

export const FALLBACK_REVIEWS: CustomerReview[] = [
  {
    id: 'rev_1', tableId: 'tbl_05', guestName: 'Riya Sharma',
    overallRating: 5, foodRating: 5, serviceRating: 5, atmosphereRating: 5,
    comment: 'Scanned the QR, ordered Tandoori Paneer Pizza and challenged Table 08 to Connect Four before food even arrived. Such a fun evening!',
    isApproved: true, createdAt: new Date(Date.now() - 86400000 * 5).toISOString(),
  },
  {
    id: 'rev_2', tableId: 'tbl_02', guestName: 'Kabir Mehta',
    overallRating: 5, foodRating: 5, serviceRating: 4, atmosphereRating: 5,
    comment: 'The Iced Caramel Latte and Loaded Fries are phenomenal. Live order tracking made waiting completely effortless.',
    isApproved: true, createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
  },
  {
    id: 'rev_3', tableId: 'tbl_08', guestName: 'Ananya Verma',
    overallRating: 5, foodRating: 5, serviceRating: 5, atmosphereRating: 5,
    comment: 'Warm lighting, super friendly staff, and splitting the bill digitally at the table took 10 seconds. Hands down our new favorite hangout!',
    isApproved: true, createdAt: new Date(Date.now() - 86400000 * 1).toISOString(),
  },
];

export const FALLBACK_LEADERBOARD: LeaderboardEntry[] = [
  { tableLabel: 'Table 05', nickname: 'EspressoKing', points: 40, wins: 1, games: 1 },
  { tableLabel: 'Table 08', nickname: 'LatteQueen', points: 30, wins: 1, games: 1 },
  { tableLabel: 'Table 02', nickname: 'PizzaNinja', points: 25, wins: 1, games: 1 },
];
