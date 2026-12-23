import { hashPassword } from './security.js';

export const QUIZ_QUESTIONS = [
  {
    q: 'Which Italian coffee dessert translates to "pick me up"?',
    options: ['Panna Cotta', 'Tiramisu', 'Affogato', 'Cannoli'],
    answer: 1,
    topic: 'Food',
  },
  {
    q: 'Which spice gives traditional Biryani its golden hue and floral aroma?',
    options: ['Cardamom', 'Turmeric', 'Saffron', 'Star Anise'],
    answer: 2,
    topic: 'Food',
  },
  {
    q: 'What is the main base ingredient of classic pesto sauce?',
    options: ['Cilantro', 'Fresh Basil', 'Spinach', 'Mint'],
    answer: 1,
    topic: 'Food',
  },
  {
    q: 'Which country is credited with inventing the espresso machine?',
    options: ['France', 'Brazil', 'Italy', 'Austria'],
    answer: 2,
    topic: 'Coffee',
  },
  {
    q: 'Paneer Tikka is traditionally cooked inside which clay oven?',
    options: ['Wok', 'Tandoor', 'Skillet', 'Tagine'],
    answer: 1,
    topic: 'Food',
  },
  {
    q: 'What is the capital city of Japan?',
    options: ['Osaka', 'Kyoto', 'Tokyo', 'Seoul'],
    answer: 2,
    topic: 'GK',
  },
  {
    q: 'Which planet in our solar system is known as the Red Planet?',
    options: ['Venus', 'Mars', 'Jupiter', 'Mercury'],
    answer: 1,
    topic: 'GK',
  },
  {
    q: 'An Affogato is made by pouring hot espresso over what?',
    options: ['Brownie', 'Gelato / Ice Cream', 'Waffle', 'Steamed Milk'],
    answer: 1,
    topic: 'Coffee',
  },
  {
    q: 'Which Indian city is famous as the "Pink City"?',
    options: ['Udaipur', 'Jodhpur', 'Jaipur', 'Bikaner'],
    answer: 2,
    topic: 'GK',
  },
  {
    q: 'Margherita pizza colors represent the flag of which country?',
    options: ['Spain', 'Italy', 'Greece', 'France'],
    answer: 1,
    topic: 'Food',
  },
  {
    q: 'Which fruit is known as the "King of Fruits" in India?',
    options: ['Guava', 'Lychee', 'Mango', 'Jackfruit'],
    answer: 2,
    topic: 'GK',
  },
  {
    q: 'How many minutes are in one hour and forty-five minutes?',
    options: ['95', '100', '105', '115'],
    answer: 2,
    topic: 'GK',
  },
];

export const WORD_BANK = [
  { word: 'ESPRESSO', hint: 'Concentrated Italian coffee shot' },
  { word: 'TIRAMISU', hint: 'Layered coffee-flavored dessert' },
  { word: 'MOZZARELLA', hint: 'Stretchy pizza cheese' },
  { word: 'CAPPUCCINO', hint: 'Espresso with thick steamed milk foam' },
  { word: 'BIRYANI', hint: 'Aromatic spiced rice dish' },
  { word: 'BROWNIE', hint: 'Warm chocolate baked square' },
  { word: 'NOODLES', hint: 'Stir-fried wok classic' },
  { word: 'CARAMEL', hint: 'Golden burnt-sugar drizzle' },
  { word: 'ALFREDO', hint: 'Creamy white pasta sauce' },
  { word: 'BRIOCHE', hint: 'Soft buttery burger bun' },
  { word: 'MOJITO', hint: 'Refreshing mint & lime mocktail' },
  { word: 'OREGANO', hint: 'Classic pizza herb seasoning' },
  { word: 'PANEER', hint: 'Fresh Indian cottage cheese' },
  { word: 'SANDWICH', hint: 'Toasted layered cafe favorite' },
];

export function createSeedDatabase() {
  const now = Date.now();
  const iso = (msOffset = 0) => new Date(now + msOffset).toISOString();

  const adminEmail = process.env.ADMIN_EMAIL || 'admin@allencafe.in';
  const adminPassword = process.env.ADMIN_PASSWORD || 'AllenCafe@2026';
  const adminName = process.env.ADMIN_NAME || 'Allen Cafe Manager';

  const users = [
    {
      id: 'usr_admin_1',
      email: adminEmail.toLowerCase(),
      name: adminName,
      passwordHash: hashPassword(adminPassword),
      role: 'admin',
      isActive: true,
      createdAt: iso(-86400000 * 30),
    },
    {
      id: 'usr_kitchen_1',
      email: 'kitchen@allencafe.in',
      name: 'Kitchen Head Chef',
      passwordHash: hashPassword('Kitchen@2026'),
      role: 'kitchen',
      isActive: true,
      createdAt: iso(-86400000 * 20),
    },
  ];

  const tables = Array.from({ length: 10 }, (_, idx) => {
    const num = String(idx + 1).padStart(2, '0');
    const zones = ['Window Lounge', 'Window Lounge', 'Main Hall', 'Main Hall', 'Center Stage', 'Center Stage', 'Garden Patio', 'Garden Patio', 'Cozy Corner', 'VIP Booth'];
    const capacities = [2, 4, 4, 4, 6, 4, 2, 4, 6, 8];
    return {
      id: `tbl_${num}`,
      code: `table-${num}`,
      label: `Table ${num}`,
      capacity: capacities[idx],
      zone: zones[idx],
      qrVersion: 1,
      isActive: true,
      createdAt: iso(-86400000 * 30),
    };
  });

  const categories = [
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

  const menuItems = [
    // Starters
    {
      id: 'item_fries_loaded', categoryId: 'cat_starters', name: 'Peri-Peri Loaded Fries',
      description: 'Crispy skin-on fries drizzled with aged cheddar sauce, jalapeños, and house peri-peri dust.',
      priceInr: 229, imageUrl: '/images/starter-fries.png', isVeg: true, isAvailable: true,
      badge: 'POPULAR', isPopular: true, isRecommended: true, isTodaysSpecial: false,
      prepMinutes: 12, rating: 4.8, ratingCount: 412, customizations: spiceCustomizations,
    },
    {
      id: 'item_momos_tandoori', categoryId: 'cat_starters', name: 'Smoky Tandoori Momos',
      description: 'Char-grilled dumplings marinated in roasted spices, served with fiery chili-garlic dip.',
      priceInr: 249, imageUrl: '/images/chinese-momos.png', isVeg: true, isAvailable: true,
      badge: 'BESTSELLER', isPopular: true, isRecommended: false, isTodaysSpecial: true,
      prepMinutes: 14, rating: 4.9, ratingCount: 530, customizations: spiceCustomizations,
    },
    {
      id: 'item_garlic_bread', categoryId: 'cat_starters', name: 'Cheesy Pull-Apart Garlic Bread',
      description: 'Toasted sourdough baguette smothered in herb garlic butter and melted mozzarella.',
      priceInr: 189, imageUrl: '/images/sandwich-club.png', isVeg: true, isAvailable: true,
      badge: null, isPopular: false, isRecommended: true, isTodaysSpecial: false,
      prepMinutes: 10, rating: 4.6, ratingCount: 248, customizations: [],
    },
    // Pizza
    {
      id: 'item_pizza_margherita', categoryId: 'cat_pizza', name: 'Wood-Fired Margherita',
      description: 'San Marzano tomato sauce, fresh buffalo mozzarella, sweet basil, and blistered sourdough crust.',
      priceInr: 349, imageUrl: '/images/pizza-margherita.png', isVeg: true, isAvailable: true,
      badge: 'BESTSELLER', isPopular: true, isRecommended: true, isTodaysSpecial: false,
      prepMinutes: 18, rating: 4.8, ratingCount: 685, customizations: pizzaCustomizations,
    },
    {
      id: 'item_pizza_farmhouse', categoryId: 'cat_pizza', name: 'Garden Farmhouse Crunch',
      description: 'Loaded bell peppers, black olives, roasted corn, red onions, and wild mushrooms.',
      priceInr: 419, imageUrl: '/images/pizza-farmhouse.png', isVeg: true, isAvailable: true,
      badge: 'POPULAR', isPopular: true, isRecommended: true, isTodaysSpecial: false,
      prepMinutes: 19, rating: 4.7, ratingCount: 492, customizations: pizzaCustomizations,
    },
    {
      id: 'item_pizza_paneer', categoryId: 'cat_pizza', name: 'Tandoori Paneer Tikka Pizza',
      description: 'Smoky marinated paneer cubes, charred peppers, onions, and cool mint mayo drizzle.',
      priceInr: 469, imageUrl: '/images/pizza-paneer.png', isVeg: true, isAvailable: true,
      badge: "CHEF'S PICK", isPopular: true, isRecommended: true, isTodaysSpecial: true,
      prepMinutes: 20, rating: 4.9, ratingCount: 740, customizations: pizzaCustomizations,
    },
    // Burgers
    {
      id: 'item_burger_truffle', categoryId: 'cat_burgers', name: 'Truffle Smashed Veg Burger',
      description: 'Crispy herb-crusted patty, melted aged cheddar, caramelized onions, and truffle aioli on brioche.',
      priceInr: 269, imageUrl: '/images/burger-truffle.png', isVeg: true, isAvailable: true,
      badge: 'NEW', isPopular: true, isRecommended: true, isTodaysSpecial: false,
      prepMinutes: 15, rating: 4.7, ratingCount: 318, customizations: burgerCustomizations,
    },
    {
      id: 'item_burger_chicken', categoryId: 'cat_burgers', name: 'Peri-Peri Grilled Chicken Burger',
      description: 'Juicy flame-grilled chicken thigh, crisp slaw, pickled jalapeños, and smoky chipotle sauce.',
      priceInr: 319, imageUrl: '/images/burger-chicken.png', isVeg: false, isAvailable: true,
      badge: 'BESTSELLER', isPopular: true, isRecommended: true, isTodaysSpecial: false,
      prepMinutes: 16, rating: 4.9, ratingCount: 604, customizations: burgerCustomizations,
    },
    // Sandwiches
    {
      id: 'item_sandwich_club', categoryId: 'cat_sandwiches', name: 'Allen Signature Club Sandwich',
      description: 'Triple-decker toasted sourdough packed with grilled veggies, herb mayo, cheese pull & crisps.',
      priceInr: 239, imageUrl: '/images/sandwich-club.png', isVeg: true, isAvailable: true,
      badge: 'POPULAR', isPopular: false, isRecommended: true, isTodaysSpecial: false,
      prepMinutes: 12, rating: 4.6, ratingCount: 280, customizations: [],
    },
    {
      id: 'item_sandwich_chicken_melt', categoryId: 'cat_sandwiches', name: 'Smoked Chicken Pesto Melt',
      description: 'Tender shredded chicken, house basil pesto, sun-dried tomatoes, and gooey mozzarella.',
      priceInr: 279, imageUrl: '/images/sandwich-club.png', isVeg: false, isAvailable: true,
      badge: null, isPopular: false, isRecommended: false, isTodaysSpecial: false,
      prepMinutes: 13, rating: 4.7, ratingCount: 196, customizations: [],
    },
    // Indian Food
    {
      id: 'item_indian_paneer', categoryId: 'cat_indian', name: 'Royal Paneer Butter Masala',
      description: 'Velvety tomato-cashew gravy finished with cultured butter, served with flaky garlic naan.',
      priceInr: 369, imageUrl: '/images/indian-paneer.png', isVeg: true, isAvailable: true,
      badge: 'BESTSELLER', isPopular: true, isRecommended: true, isTodaysSpecial: false,
      prepMinutes: 20, rating: 4.9, ratingCount: 515, customizations: spiceCustomizations,
    },
    {
      id: 'item_indian_dal', categoryId: 'cat_indian', name: 'Slow-Cooked Dal Makhani Bowl',
      description: '24-hour simmered black lentils with roasted garlic tadka, cream swirl, and jeera rice.',
      priceInr: 319, imageUrl: '/images/indian-paneer.png', isVeg: true, isAvailable: true,
      badge: null, isPopular: false, isRecommended: true, isTodaysSpecial: false,
      prepMinutes: 18, rating: 4.8, ratingCount: 342, customizations: spiceCustomizations,
    },
    // Chinese Food
    {
      id: 'item_chinese_noodles', categoryId: 'cat_chinese', name: 'Wok-Tossed Hakka Noodles',
      description: 'Smoky high-flame tossed noodles with crisp bell peppers, scallions, garlic & sesame oil.',
      priceInr: 259, imageUrl: '/images/chinese-noodles.png', isVeg: true, isAvailable: true,
      badge: 'POPULAR', isPopular: true, isRecommended: false, isTodaysSpecial: false,
      prepMinutes: 14, rating: 4.7, ratingCount: 389, customizations: spiceCustomizations,
    },
    {
      id: 'item_chinese_momos_platter', categoryId: 'cat_chinese', name: 'Crispy Chili Garlic Momos',
      description: 'Pan-seared dumplings tossed in zesty Schezwan glaze with spring onions and roasted sesame.',
      priceInr: 269, imageUrl: '/images/chinese-momos.png', isVeg: true, isAvailable: true,
      badge: 'NEW', isPopular: false, isRecommended: true, isTodaysSpecial: false,
      prepMinutes: 15, rating: 4.8, ratingCount: 215, customizations: spiceCustomizations,
    },
    // Pasta
    {
      id: 'item_pasta_alfredo', categoryId: 'cat_pasta', name: 'Creamy Wild Mushroom Alfredo',
      description: 'Al-dente penne coated in roasted garlic parmesan cream sauce, sautéed mushrooms & parsley.',
      priceInr: 349, imageUrl: '/images/pasta-alfredo.png', isVeg: true, isAvailable: true,
      badge: 'POPULAR', isPopular: true, isRecommended: true, isTodaysSpecial: false,
      prepMinutes: 17, rating: 4.8, ratingCount: 448, customizations: [],
    },
    {
      id: 'item_pasta_arrabbiata', categoryId: 'cat_pasta', name: 'Fiery Pink Sauce Penne',
      description: 'Rich blend of tangy tomato arrabbiata and velvety cream topped with olives & chili flakes.',
      priceInr: 329, imageUrl: '/images/pasta-alfredo.png', isVeg: true, isAvailable: true,
      badge: null, isPopular: false, isRecommended: false, isTodaysSpecial: false,
      prepMinutes: 16, rating: 4.7, ratingCount: 264, customizations: spiceCustomizations,
    },
    // Main Course
    {
      id: 'item_biryani_chicken', categoryId: 'cat_mains', name: 'Hyderabadi Dum Biryani Handi',
      description: 'Slow-steamed saffron basmati rice layered with spiced chicken, crispy onions & mint raita.',
      priceInr: 399, imageUrl: '/images/indian-biryani.png', isVeg: false, isAvailable: true,
      badge: "CHEF'S PICK", isPopular: true, isRecommended: true, isTodaysSpecial: true,
      prepMinutes: 22, rating: 4.9, ratingCount: 622, customizations: spiceCustomizations,
    },
    {
      id: 'item_biryani_veg', categoryId: 'cat_mains', name: 'Subz Zafrani Dum Biryani',
      description: 'Earthen-pot fragrant rice with marinated paneer, seasonal veggies, saffron & cooling raita.',
      priceInr: 349, imageUrl: '/images/indian-biryani.png', isVeg: true, isAvailable: true,
      badge: null, isPopular: false, isRecommended: true, isTodaysSpecial: false,
      prepMinutes: 20, rating: 4.8, ratingCount: 310, customizations: spiceCustomizations,
    },
    // Desserts
    {
      id: 'item_dessert_brownie', categoryId: 'cat_desserts', name: 'Warm Belgian Walnut Brownie',
      description: 'Gooey dark chocolate fudge brownie topped with Madagascar vanilla gelato & hot fudge.',
      priceInr: 229, imageUrl: '/images/dessert-brownie.png', isVeg: true, isAvailable: true,
      badge: 'BESTSELLER', isPopular: true, isRecommended: true, isTodaysSpecial: false,
      prepMinutes: 8, rating: 4.9, ratingCount: 590, customizations: [],
    },
    {
      id: 'item_dessert_tiramisu', categoryId: 'cat_desserts', name: 'Classic Espresso Tiramisu',
      description: 'Espresso-soaked savoiardi layered with whipped mascarpone cream and Dutch cocoa dust.',
      priceInr: 279, imageUrl: '/images/dessert-tiramisu.png', isVeg: true, isAvailable: true,
      badge: 'NEW', isPopular: false, isRecommended: true, isTodaysSpecial: true,
      prepMinutes: 6, rating: 4.9, ratingCount: 275, customizations: [],
    },
    // Beverages
    {
      id: 'item_bev_mojito', categoryId: 'cat_beverages', name: 'Blueberry Mint Mojito',
      description: 'Crushed blueberries, garden mint, fresh lime juice, and sparkling fizz over pebble ice.',
      priceInr: 179, imageUrl: '/images/beverage-mojito.png', isVeg: true, isAvailable: true,
      badge: 'POPULAR', isPopular: true, isRecommended: false, isTodaysSpecial: false,
      prepMinutes: 5, rating: 4.8, ratingCount: 392, customizations: [],
    },
    {
      id: 'item_bev_shake', categoryId: 'cat_beverages', name: 'Hazelnut Belgian Choco Shake',
      description: 'Thick roasted hazelnut & dark chocolate shake crowned with whipped cream and crisp wafer.',
      priceInr: 249, imageUrl: '/images/beverage-shake.png', isVeg: true, isAvailable: true,
      badge: 'BESTSELLER', isPopular: true, isRecommended: true, isTodaysSpecial: false,
      prepMinutes: 6, rating: 4.9, ratingCount: 460, customizations: [],
    },
    // Coffee & Tea
    {
      id: 'item_coffee_latte', categoryId: 'cat_coffee', name: 'Signature Iced Caramel Latte',
      description: 'Double-shot single-origin espresso swirled with silky cold milk & house salted caramel.',
      priceInr: 219, imageUrl: '/images/coffee-latte.png', isVeg: true, isAvailable: true,
      badge: 'BESTSELLER', isPopular: true, isRecommended: true, isTodaysSpecial: false,
      prepMinutes: 5, rating: 4.9, ratingCount: 810, customizations: coffeeCustomizations,
    },
    {
      id: 'item_coffee_cappuccino', categoryId: 'cat_coffee', name: 'Artisan Roast Cappuccino',
      description: 'Velvety microfoam over balanced medium-dark roast espresso with crisp rosetta latte art.',
      priceInr: 179, imageUrl: '/images/coffee-cappuccino.png', isVeg: true, isAvailable: true,
      badge: 'POPULAR', isPopular: true, isRecommended: true, isTodaysSpecial: false,
      prepMinutes: 5, rating: 4.8, ratingCount: 540, customizations: coffeeCustomizations,
    },
    // Special Combos
    {
      id: 'item_combo_table', categoryId: 'cat_combos', name: 'Cafe Game Night Combo',
      description: 'Truffle Smashed Burger + Peri-Peri Loaded Fries + Iced Caramel Latte — Save ₹140!',
      priceInr: 579, imageUrl: '/images/combo-banner.png', isVeg: true, isAvailable: true,
      badge: 'SAVE 20%', isPopular: true, isRecommended: true, isTodaysSpecial: true,
      prepMinutes: 18, rating: 4.9, ratingCount: 488, customizations: [],
    },
    {
      id: 'item_combo_pizza_date', categoryId: 'cat_combos', name: 'Pizza & Coolers Duo Box',
      description: 'Tandoori Paneer Pizza + Cheesy Garlic Bread + 2 Blueberry Mint Mojitos — Built for sharing.',
      priceInr: 799, imageUrl: '/images/pizza-paneer.png', isVeg: true, isAvailable: true,
      badge: 'SAVE 22%', isPopular: false, isRecommended: true, isTodaysSpecial: true,
      prepMinutes: 20, rating: 4.9, ratingCount: 365, customizations: [],
    },
  ];

  // Historical orders so Admin Sales Analytics looks meaningful on first launch
  const orders = [
    {
      id: 'ord_hist_1', orderNumber: 'AC-1041', tableId: 'tbl_02', tableLabel: 'Table 02', tableSessionId: null,
      idempotencyKey: 'seed_1', status: 'served', paymentStatus: 'paid',
      items: [
        { menuItemId: 'item_pizza_paneer', name: 'Tandoori Paneer Tikka Pizza', unitPriceInr: 469, quantity: 1, lineTotalInr: 469, customizations: [], notes: '' },
        { menuItemId: 'item_coffee_latte', name: 'Signature Iced Caramel Latte', unitPriceInr: 219, quantity: 2, lineTotalInr: 438, customizations: [], notes: '' },
      ],
      subtotalInr: 907, taxPercent: 5, taxInr: 45.35, totalInr: 952.35,
      specialInstructions: 'Less ice in one latte', etaMinutes: 20,
      createdAt: iso(-86400000 * 6), updatedAt: iso(-86400000 * 6 + 1500000),
    },
    {
      id: 'ord_hist_2', orderNumber: 'AC-1042', tableId: 'tbl_05', tableLabel: 'Table 05', tableSessionId: null,
      idempotencyKey: 'seed_2', status: 'served', paymentStatus: 'paid',
      items: [
        { menuItemId: 'item_burger_chicken', name: 'Peri-Peri Grilled Chicken Burger', unitPriceInr: 319, quantity: 2, lineTotalInr: 638, customizations: [], notes: '' },
        { menuItemId: 'item_fries_loaded', name: 'Peri-Peri Loaded Fries', unitPriceInr: 229, quantity: 1, lineTotalInr: 229, customizations: [], notes: '' },
      ],
      subtotalInr: 867, taxPercent: 5, taxInr: 43.35, totalInr: 910.35,
      specialInstructions: '', etaMinutes: 18,
      createdAt: iso(-86400000 * 4), updatedAt: iso(-86400000 * 4 + 1200000),
    },
    {
      id: 'ord_hist_3', orderNumber: 'AC-1043', tableId: 'tbl_08', tableLabel: 'Table 08', tableSessionId: null,
      idempotencyKey: 'seed_3', status: 'served', paymentStatus: 'paid',
      items: [
        { menuItemId: 'item_biryani_chicken', name: 'Hyderabadi Dum Biryani Handi', unitPriceInr: 399, quantity: 2, lineTotalInr: 798, customizations: [], notes: '' },
        { menuItemId: 'item_dessert_brownie', name: 'Warm Belgian Walnut Brownie', unitPriceInr: 229, quantity: 2, lineTotalInr: 458, customizations: [], notes: '' },
      ],
      subtotalInr: 1256, taxPercent: 5, taxInr: 62.8, totalInr: 1318.8,
      specialInstructions: '', etaMinutes: 22,
      createdAt: iso(-86400000 * 2), updatedAt: iso(-86400000 * 2 + 1600000),
    },
    {
      id: 'ord_hist_4', orderNumber: 'AC-1044', tableId: 'tbl_04', tableLabel: 'Table 04', tableSessionId: null,
      idempotencyKey: 'seed_4', status: 'served', paymentStatus: 'paid',
      items: [
        { menuItemId: 'item_combo_table', name: 'Cafe Game Night Combo', unitPriceInr: 579, quantity: 1, lineTotalInr: 579, customizations: [], notes: '' },
        { menuItemId: 'item_momos_tandoori', name: 'Smoky Tandoori Momos', unitPriceInr: 249, quantity: 1, lineTotalInr: 249, customizations: [], notes: '' },
      ],
      subtotalInr: 828, taxPercent: 5, taxInr: 41.4, totalInr: 869.4,
      specialInstructions: 'Extra mint chutney', etaMinutes: 18,
      createdAt: iso(-86400000 * 1), updatedAt: iso(-86400000 * 1 + 1200000),
    },
    {
      id: 'ord_hist_5', orderNumber: 'AC-1045', tableId: 'tbl_03', tableLabel: 'Table 03', tableSessionId: null,
      idempotencyKey: 'seed_5', status: 'preparing', paymentStatus: 'unpaid',
      items: [
        { menuItemId: 'item_pizza_margherita', name: 'Wood-Fired Margherita', unitPriceInr: 349, quantity: 1, lineTotalInr: 349, customizations: [], notes: '' },
        { menuItemId: 'item_coffee_cappuccino', name: 'Artisan Roast Cappuccino', unitPriceInr: 179, quantity: 2, lineTotalInr: 358, customizations: [], notes: '' },
      ],
      subtotalInr: 707, taxPercent: 5, taxInr: 35.35, totalInr: 742.35,
      specialInstructions: 'Bring coffee first please', etaMinutes: 16,
      createdAt: iso(-1000 * 60 * 12), updatedAt: iso(-1000 * 60 * 6),
    },
  ];

  const payments = [
    {
      id: 'pay_hist_1', orderId: 'ord_hist_1', orderNumber: 'AC-1041', tableId: 'tbl_02', tableLabel: 'Table 02',
      method: 'upi', provider: 'seed_demo', providerOrderId: null, providerPaymentId: null,
      transactionRef: 'AC-PAY-8041', amountInr: 952.35, splitCount: 2, status: 'paid',
      verifiedServerSide: true, createdAt: iso(-86400000 * 6), paidAt: iso(-86400000 * 6),
    },
    {
      id: 'pay_hist_2', orderId: 'ord_hist_2', orderNumber: 'AC-1042', tableId: 'tbl_05', tableLabel: 'Table 05',
      method: 'card', provider: 'seed_demo', providerOrderId: null, providerPaymentId: null,
      transactionRef: 'AC-PAY-8042', amountInr: 910.35, splitCount: 1, status: 'paid',
      verifiedServerSide: true, createdAt: iso(-86400000 * 4), paidAt: iso(-86400000 * 4),
    },
    {
      id: 'pay_hist_3', orderId: 'ord_hist_3', orderNumber: 'AC-1043', tableId: 'tbl_08', tableLabel: 'Table 08',
      method: 'gpay', provider: 'seed_demo', providerOrderId: null, providerPaymentId: null,
      transactionRef: 'AC-PAY-8043', amountInr: 1318.8, splitCount: 2, status: 'paid',
      verifiedServerSide: true, createdAt: iso(-86400000 * 2), paidAt: iso(-86400000 * 2),
    },
    {
      id: 'pay_hist_4', orderId: 'ord_hist_4', orderNumber: 'AC-1044', tableId: 'tbl_04', tableLabel: 'Table 04',
      method: 'cash', provider: 'counter', providerOrderId: null, providerPaymentId: null,
      transactionRef: 'AC-PAY-8044', amountInr: 869.4, splitCount: 1, status: 'paid',
      verifiedServerSide: true, createdAt: iso(-86400000 * 1), paidAt: iso(-86400000 * 1),
    },
  ];

  const reviews = [
    {
      id: 'rev_1', tableId: 'tbl_05', orderId: 'ord_hist_2', guestName: 'Riya Sharma',
      overallRating: 5, foodRating: 5, serviceRating: 5, atmosphereRating: 5,
      comment: 'Scanned the QR, ordered Tandoori Paneer Pizza and challenged Table 08 to Connect Four before food even arrived. Such a fun evening!',
      isApproved: true, createdAt: iso(-86400000 * 5),
    },
    {
      id: 'rev_2', tableId: 'tbl_02', orderId: 'ord_hist_1', guestName: 'Kabir Mehta',
      overallRating: 5, foodRating: 5, serviceRating: 4, atmosphereRating: 5,
      comment: 'The Iced Caramel Latte and Loaded Fries are phenomenal. Live order tracking made waiting completely effortless.',
      isApproved: true, createdAt: iso(-86400000 * 3),
    },
    {
      id: 'rev_3', tableId: 'tbl_08', orderId: 'ord_hist_3', guestName: 'Ananya Verma',
      overallRating: 5, foodRating: 5, serviceRating: 5, atmosphereRating: 5,
      comment: 'Warm lighting, super friendly staff, and splitting the bill digitally at the table took 10 seconds. Hands down our new favorite hangout!',
      isApproved: true, createdAt: iso(-86400000 * 1),
    },
  ];

  const gameScores = [
    { id: 'gs_1', roomId: null, gameType: 'quiz', tableLabel: 'Table 05', nickname: 'EspressoKing', points: 40, isWin: true, recordedAt: iso(-86400000 * 2) },
    { id: 'gs_2', roomId: null, gameType: 'tictactoe', tableLabel: 'Table 02', nickname: 'PizzaNinja', points: 25, isWin: true, recordedAt: iso(-86400000 * 1) },
    { id: 'gs_3', roomId: null, gameType: 'connect4', tableLabel: 'Table 08', nickname: 'LatteQueen', points: 30, isWin: true, recordedAt: iso(-3600000 * 5) },
  ];

  return {
    meta: { nextOrderSeq: 1, lastSerialDate: new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }), createdAt: iso() },
    users,
    tables,
    tableSessions: [],
    categories,
    menuItems,
    orders,
    payments,
    waiterRequests: [],
    gameRooms: [],
    gameScores,
    reviews,
  };
}
