import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  SlidersHorizontal,
  ShoppingBag,
  Bell,
  ArrowRight,
  QrCode,
  Home,
  UtensilsCrossed,
  Gamepad2,
  ClipboardList,
  Coffee,
  Sparkles,
  Users,
  Wifi,
  Clock,
  MapPin,
  Phone,
  Mail,
  ShieldAlert,
  ShieldCheck,
  Instagram,
  Facebook,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import {
  MenuCategory,
  MenuItem,
  CartItem,
  VerifiedTable,
  PublicTableItem,
  Order,
  PaymentRecord,
} from './types';
import { apiFetch, getSocket, mergeOrders, subscribeOrderSync } from './lib/api';
import { FALLBACK_CATEGORIES, FALLBACK_MENU_ITEMS } from './lib/fallbackData';
import { AllenCafeLogo } from './components/AllenCafeLogo';
import { MenuCard } from './components/MenuCard';
import { DishModal } from './components/DishModal';
import { CartDrawer } from './components/CartDrawer';
import { OrderTrackingDrawer } from './components/OrderTrackingDrawer';
import { CallWaiterModal } from './components/CallWaiterModal';
import { TableQrModal } from './components/TableQrModal';
import { GamesArcade } from './components/GamesArcade';
import { ReviewsSection } from './components/ReviewsSection';
import { AdminDashboard } from './components/AdminDashboard';

export default function App() {
  const [route, setRoute] = useState<'home' | 'admin'>(() =>
    window.location.pathname.startsWith('/admin') ? 'admin' : 'home'
  );

  // Catalog State
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [gstPercent, setGstPercent] = useState(5);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [vegFilter, setVegFilter] = useState<'all' | 'veg' | 'nonveg'>('all');
  const [showFilterBar, setShowFilterBar] = useState(false);

  // Verified Table QR Session
  const [verifiedTable, setVerifiedTable] = useState<VerifiedTable | null>(null);
  const [tableError, setTableError] = useState('');
  const [qrHubOpen, setQrHubOpen] = useState(false);
  const [backendOffline, setBackendOffline] = useState(false);
  const [restaurantOpen, setRestaurantOpen] = useState<boolean>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('allen_cafe_live_status') || 'null');
      return saved ? Boolean(saved.isOpen) : true;
    } catch {
      return true;
    }
  });

  // Cart & Favorites
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('allen_cafe_cart') || '[]');
    } catch {
      return [];
    }
  });
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('allen_cafe_favs') || '[]');
    } catch {
      return [];
    }
  });
  const [cartPulse, setCartPulse] = useState(false);

  // Drawers & Modals (persist trackingOpen across page refreshes via URL query / sessionStorage)
  const [activeDish, setActiveDish] = useState<MenuItem | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [trackingOpen, setTrackingOpenState] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('view') === 'track' || sessionStorage.getItem('allen_cafe_track_open') === '1';
    } catch {
      return false;
    }
  });
  const [waiterOpen, setWaiterOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const setTrackingOpen = useCallback((open: boolean) => {
    setTrackingOpenState(open);
    try {
      if (open) sessionStorage.setItem('allen_cafe_track_open', '1');
      else sessionStorage.removeItem('allen_cafe_track_open');
      const url = new URL(window.location.href);
      if (open) url.searchParams.set('view', 'track');
      else url.searchParams.delete('view');
      window.history.replaceState({}, '', url.pathname + url.search);
    } catch {
      // ignore
    }
  }, []);

  // Real-time Orders
  const [orders, setOrders] = useState<Order[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  useEffect(() => {
    localStorage.setItem('allen_cafe_cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem('allen_cafe_favs', JSON.stringify(favorites));
  }, [favorites]);

  const loadCatalog = useCallback(() => {
    Promise.all([
      apiFetch<{ categories: MenuCategory[] }>('/api/categories'),
      apiFetch<{ items: MenuItem[]; gstPercent: number }>('/api/menu'),
    ])
      .then(([catRes, menuRes]) => {
        if (catRes.categories?.length && menuRes.items?.length) {
          setCategories(catRes.categories);
          setMenuItems(menuRes.items);
          setGstPercent(menuRes.gstPercent || 5);
          setBackendOffline(false);

          // Automatically upgrade any stale preview-* table session cached in localStorage
          const savedRaw = localStorage.getItem('allen_cafe_table');
          if (savedRaw) {
            try {
              const saved = JSON.parse(savedRaw);
              if (saved?.code && typeof saved?.sig === 'string' && saved.sig.startsWith('preview-')) {
                apiFetch<{ tables: PublicTableItem[] }>('/api/tables/public')
                  .then((tblRes) => {
                    const real = tblRes.tables?.find((t) => t.code === saved.code);
                    if (real) {
                      localStorage.setItem('allen_cafe_table', JSON.stringify({ code: real.code, sig: real.sig }));
                      setVerifiedTable({
                        id: real.id,
                        code: real.code,
                        label: real.label,
                        capacity: real.capacity,
                        zone: real.zone,
                        sig: real.sig,
                      });
                      setTableError('');
                      window.history.replaceState({}, '', `/t/${real.code}?sig=${encodeURIComponent(real.sig)}`);
                    }
                  })
                  .catch(() => {});
              }
            } catch {
              localStorage.removeItem('allen_cafe_table');
            }
          }
        } else {
          throw new Error('Empty catalog response');
        }
      })
      .catch(() => {
        setCategories(FALLBACK_CATEGORIES);
        setMenuItems(FALLBACK_MENU_ITEMS);
        setGstPercent(5);
        setBackendOffline(true);
      });
  }, []);

  const isOrderForTable = useCallback((o: Pick<Order, 'tableId' | 'tableLabel'>, tbl: VerifiedTable) => {
    return o.tableId === tbl.id || o.tableLabel === tbl.label;
  }, []);

  const loadTableOrders = useCallback(async (tbl: VerifiedTable | null) => {
    if (!tbl) {
      setOrders([]);
      setPayments([]);
      return;
    }
    const cacheKey = `allen_cafe_orders_${tbl.code}`;

    // Hydrate cached orders strictly belonging to THIS table only
    try {
      const cachedRaw = localStorage.getItem(cacheKey);
      if (cachedRaw) {
        const cached = (JSON.parse(cachedRaw) as Order[]).filter((o) => isOrderForTable(o, tbl));
        if (cached.length > 0) {
          setOrders((prev) => mergeOrders(prev.filter((o) => isOrderForTable(o, tbl)), cached));
        } else {
          setOrders((prev) => prev.filter((o) => isOrderForTable(o, tbl)));
        }
      } else {
        setOrders((prev) => prev.filter((o) => isOrderForTable(o, tbl)));
      }
    } catch {
      setOrders((prev) => prev.filter((o) => isOrderForTable(o, tbl)));
    }

    try {
      const res = await apiFetch<{ orders: Order[]; payments: PaymentRecord[] }>(
        `/api/orders/table?tableCode=${encodeURIComponent(tbl.code)}&sig=${encodeURIComponent(tbl.sig)}`
      );
      const serverTableOrders = (res.orders || []).filter((o) => isOrderForTable(o, tbl));
      setOrders((prev) => {
        const merged = mergeOrders(
          prev.filter((o) => isOrderForTable(o, tbl)),
          serverTableOrders
        );
        try {
          localStorage.setItem(cacheKey, JSON.stringify(merged.slice(0, 20)));
        } catch {
          // ignore quota error
        }
        return merged;
      });
      if (res.payments?.length) {
        setPayments(res.payments.filter((p) => p.tableId === tbl.id || p.tableLabel === tbl.label));
      } else {
        setPayments((prev) => prev.filter((p) => p.tableId === tbl.id || p.tableLabel === tbl.label));
      }
    } catch {
      // keep strictly this table's cached orders visible on temporary network / cold-start error
    }
  }, [isOrderForTable]);

  const verifyTableFromParams = useCallback(
    async (tableCode: string, sig: string, updateUrl = false, fallbackMeta?: PublicTableItem) => {
      setTableError('');

      const applyPreviewTable = () => {
        const matched = fallbackMeta || {
          id: `tbl_${tableCode.replace(/\D+/g, '').padStart(2, '0') || '01'}`,
          code: tableCode,
          label: `Table ${tableCode.replace(/\D+/g, '').padStart(2, '0') || '01'}`,
          capacity: 4,
          zone: 'Main Hall',
          sig,
        };
        setVerifiedTable({
          id: matched.id,
          code: matched.code,
          label: matched.label,
          capacity: matched.capacity,
          zone: matched.zone,
          sig: matched.sig,
        });
        setOrders((prev) => prev.filter((o) => o.tableId === matched.id || o.tableLabel === matched.label));
        setPayments((prev) => prev.filter((p) => p.tableId === matched.id || p.tableLabel === matched.label));
        localStorage.setItem('allen_cafe_table', JSON.stringify({ code: matched.code, sig: matched.sig }));
        if (updateUrl) {
          window.history.replaceState({}, '', `/t/${matched.code}?sig=${encodeURIComponent(matched.sig)}`);
        }
        showToast(`Welcome to Allen Cafe! Selected ${matched.label} (preview mode).`);
      };

      // If we already know the backend is offline, apply locally
      if (backendOffline) {
        applyPreviewTable();
        return;
      }

      try {
        const res = await apiFetch<{ valid: boolean; table: VerifiedTable; welcomeMessage: string }>(
          `/api/tables/verify?tableCode=${encodeURIComponent(tableCode)}&sig=${encodeURIComponent(sig)}`
        );
        const nextTbl = res.table;
        setVerifiedTable(nextTbl);
        // Immediately isolate orders to the newly verified table (never show a previous table's orders)
        setOrders((prev) => prev.filter((o) => o.tableId === nextTbl.id || o.tableLabel === nextTbl.label));
        setPayments((prev) => prev.filter((p) => p.tableId === nextTbl.id || p.tableLabel === nextTbl.label));
        localStorage.setItem('allen_cafe_table', JSON.stringify({ code: nextTbl.code, sig: nextTbl.sig }));
        if (updateUrl) {
          window.history.replaceState({}, '', `/t/${nextTbl.code}?sig=${encodeURIComponent(nextTbl.sig)}`);
        }
        showToast(res.welcomeMessage);
        loadTableOrders(nextTbl);
        getSocket().emit('table:subscribe', { tableCode: nextTbl.code, sig: nextTbl.sig });
      } catch (err: any) {
        // Only treat 403 as a real HMAC tamper error when the API actually returned a JSON error payload
        const hasRealServerError = Boolean(err?.data?.error);
        if (hasRealServerError && (err.status === 403 || err.status === 404)) {
          setVerifiedTable(null);
          setTableError(err.data.error);
        } else {
          // Static host without Express backend (403/404/503 HTML response or network error)
          setBackendOffline(true);
          applyPreviewTable();
        }
      }
    },
    [loadTableOrders, backendOffline]
  );

  // Initial load + QR URL inspection
  useEffect(() => {
    loadCatalog();

    const pathMatch = window.location.pathname.match(/^\/t\/([^/]+)/);
    const params = new URLSearchParams(window.location.search);
    const sigParam = params.get('sig');

    if (pathMatch) {
      const codeFromPath = decodeURIComponent(pathMatch[1]);
      if (sigParam) {
        verifyTableFromParams(codeFromPath, sigParam, false);
      } else {
        setTableError(
          'Missing table QR verification signature. Customers cannot switch tables by editing the URL manually.'
        );
      }
    } else {
      const saved = localStorage.getItem('allen_cafe_table');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (parsed.code && parsed.sig) verifyTableFromParams(parsed.code, parsed.sig, false);
        } catch {
          localStorage.removeItem('allen_cafe_table');
        }
      }
    }
  }, [loadCatalog, verifyTableFromParams]);

  // Real-time Socket.IO + Cross-tab BroadcastChannel Listeners (strictly scoped to current table!)
  useEffect(() => {
    const sock = getSocket();
    const applyOrderUpdate = (updated: Order) => {
      if (!verifiedTable || !isOrderForTable(updated, verifiedTable)) return;
      setOrders((prev) => {
        const merged = mergeOrders(
          prev.filter((o) => isOrderForTable(o, verifiedTable)),
          [updated]
        );
        try {
          localStorage.setItem(`allen_cafe_orders_${verifiedTable.code}`, JSON.stringify(merged.slice(0, 20)));
        } catch {
          // ignore
        }
        return merged;
      });
      showToast(
        updated.paymentStatus === 'paid'
          ? `Order #${updated.orderNumber}: PAID — Thank you!`
          : `Order #${updated.orderNumber}: ${updated.status.toUpperCase()}`
      );
    };
    const onMenuUpdated = () => loadCatalog();

    sock.on('order:updated', applyOrderUpdate);
    sock.on('menu:updated', onMenuUpdated);
    const onRestaurantStatus = (st: { isOpen: boolean }) => {
      if (typeof st?.isOpen === 'boolean') setRestaurantOpen(st.isOpen);
    };
    sock.on('restaurant:status', onRestaurantStatus);
    const unsubBroadcast = subscribeOrderSync(
      (updated) => {
        if (verifiedTable && isOrderForTable(updated, verifiedTable)) {
          applyOrderUpdate(updated);
        }
      },
      (st) => {
        if (typeof st?.isOpen === 'boolean') setRestaurantOpen(st.isOpen);
      }
    );

    // Native cross-tab localStorage event listener (works across tabs in every browser)
    const onStorage = (evt: StorageEvent) => {
      if (evt.key === 'allen_cafe_live_status' && evt.newValue) {
        try {
          const st = JSON.parse(evt.newValue);
          if (typeof st?.isOpen === 'boolean') setRestaurantOpen(st.isOpen);
        } catch {
          // ignore
        }
        return;
      }
      if (verifiedTable && evt.key === `allen_cafe_orders_${verifiedTable.code}` && evt.newValue) {
        try {
          const list = JSON.parse(evt.newValue) as Order[];
          const mine = list.filter((o) => isOrderForTable(o, verifiedTable));
          setOrders((prev) => mergeOrders(prev.filter((o) => isOrderForTable(o, verifiedTable)), mine));
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('storage', onStorage);

    return () => {
      window.removeEventListener('storage', onStorage);
      sock.off('order:updated', applyOrderUpdate);
      sock.off('menu:updated', onMenuUpdated);
      sock.off('restaurant:status', onRestaurantStatus);
      unsubBroadcast();
    };
  }, [loadCatalog, verifiedTable, isOrderForTable]);

  // Poll live order updates every 2.5s while tracker is open OR while table has active orders
  useEffect(() => {
    if (!verifiedTable || backendOffline) return;
    const hasActive = orders.some((o) => !['served', 'rejected'].includes(o.status) || o.paymentStatus !== 'paid');
    if (!trackingOpen && !hasActive) return;
    const id = window.setInterval(() => {
      loadTableOrders(verifiedTable);
    }, 2500);
    return () => window.clearInterval(id);
  }, [trackingOpen, verifiedTable, backendOffline, orders, loadTableOrders]);

  // Popstate for Admin / Storefront navigation
  useEffect(() => {
    const onPop = () => setRoute(window.location.pathname.startsWith('/admin') ? 'admin' : 'home');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigateAdmin = () => {
    window.history.pushState({}, '', '/admin');
    setRoute('admin');
    window.scrollTo(0, 0);
  };

  const navigateHome = () => {
    const path = verifiedTable ? `/t/${verifiedTable.code}?sig=${encodeURIComponent(verifiedTable.sig)}` : '/';
    window.history.pushState({}, '', path);
    setRoute('home');
  };

  // Cart Actions
  const addToCart = (
    item: MenuItem,
    quantity = 1,
    selectedOptions: string[] = [],
    extraDelta = 0,
    notes = ''
  ) => {
    const key = `${item.id}|${selectedOptions.sort().join(',')}|${notes.trim()}`;
    setCart((prev) => {
      const existing = prev.find((ci) => ci.cartKey === key);
      if (existing) {
        return prev.map((ci) =>
          ci.cartKey === key ? { ...ci, quantity: ci.quantity + quantity } : ci
        );
      }
      return [...prev, { cartKey: key, menuItem: item, quantity, selectedOptions, extraDelta, notes }];
    });
    setCartPulse(true);
    setTimeout(() => setCartPulse(false), 500);
    showToast(`Added ${item.name} to cart!`);
  };

  const decrementSimpleItem = (item: MenuItem) => {
    setCart((prev) => {
      const idx = prev.findIndex((ci) => ci.menuItem.id === item.id);
      if (idx === -1) return prev;
      const target = prev[idx];
      if (target.quantity <= 1) return prev.filter((_, i) => i !== idx);
      return prev.map((ci, i) => (i === idx ? { ...ci, quantity: ci.quantity - 1 } : ci));
    });
  };

  const updateCartQty = (cartKey: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((ci) => (ci.cartKey === cartKey ? { ...ci, quantity: ci.quantity + delta } : ci))
        .filter((ci) => ci.quantity > 0)
    );
  };

  const removeCartItem = (cartKey: string) => {
    setCart((prev) => prev.filter((ci) => ci.cartKey !== cartKey));
  };

  const handlePlaceOrder = async (specialInstructions: string) => {
    if (!verifiedTable) return;
    if (!restaurantOpen) {
      throw new Error('Allen Cafe is currently closed for new orders. Please check back when the restaurant goes live!');
    }
    if (backendOffline) {
      throw new Error(
        'Cannot send a live order yet: the Node.js backend API (server/index.js) is not connected on this static host. Deploy the backend and set VITE_API_URL in Vercel to enable live kitchen ordering.'
      );
    }
    let activeTable = verifiedTable;
    if (activeTable.sig.startsWith('preview-')) {
      const tblRes = await apiFetch<{ tables: PublicTableItem[] }>('/api/tables/public');
      const real = tblRes.tables?.find((t) => t.code === activeTable.code);
      if (!real) throw new Error('Could not verify your table. Please re-select your table from Scan Table QR.');
      activeTable = {
        id: real.id,
        code: real.code,
        label: real.label,
        capacity: real.capacity,
        zone: real.zone,
        sig: real.sig,
      };
      setVerifiedTable(activeTable);
      localStorage.setItem('allen_cafe_table', JSON.stringify({ code: activeTable.code, sig: activeTable.sig }));
      window.history.replaceState({}, '', `/t/${activeTable.code}?sig=${encodeURIComponent(activeTable.sig)}`);
    }
    const todayKey = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    let nextMinSerial = 1;
    try {
      const seqRaw = JSON.parse(localStorage.getItem('allen_cafe_serial_counter') || 'null');
      if (seqRaw && seqRaw.date === todayKey && typeof seqRaw.next === 'number') {
        nextMinSerial = seqRaw.next;
      }
    } catch {
      // ignore
    }

    const idempotencyKey = `ord-${activeTable.code}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const res = await apiFetch<{ order: Order }>('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        tableCode: activeTable.code,
        sig: activeTable.sig,
        idempotencyKey,
        minSerial: nextMinSerial,
        specialInstructions,
        items: cart.map((ci) => ({
          menuItemId: ci.menuItem.id,
          quantity: ci.quantity,
          selectedOptions: ci.selectedOptions,
          notes: ci.notes,
        })),
      }),
    });

    try {
      const assignedNum = Number((res.order.orderNumber || '').replace(/\D+/g, '')) || nextMinSerial;
      localStorage.setItem(
        'allen_cafe_serial_counter',
        JSON.stringify({ date: todayKey, next: Math.max(nextMinSerial, assignedNum) + 1 })
      );
    } catch {
      // ignore
    }
    setCart([]);
    setCartOpen(false);
    setOrders((prev) => {
      const merged = mergeOrders(prev, [res.order]);
      try {
        localStorage.setItem(`allen_cafe_orders_${activeTable.code}`, JSON.stringify(merged.slice(0, 20)));
      } catch {
        // ignore
      }
      return merged;
    });
    setTrackingOpen(true);
    showToast(`Order #${res.order.orderNumber} sent to kitchen!`);
  };

  const totalCartCount = cart.reduce((sum, ci) => sum + ci.quantity, 0);
  const activeOrdersCount = orders.filter((o) => !['served', 'rejected'].includes(o.status)).length;

  const qtyByItem = useMemo(() => {
    const map: Record<string, number> = {};
    cart.forEach((ci) => {
      map[ci.menuItem.id] = (map[ci.menuItem.id] || 0) + ci.quantity;
    });
    return map;
  }, [cart]);

  const filteredMenu = useMemo(() => {
    return menuItems.filter((item) => {
      if (selectedCategory !== 'all' && item.categorySlug !== selectedCategory) return false;
      if (vegFilter === 'veg' && !item.isVeg) return false;
      if (vegFilter === 'nonveg' && item.isVeg) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          item.name.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          (item.categoryName || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [menuItems, selectedCategory, vegFilter, searchQuery]);

  const popularDishes = useMemo(() => menuItems.filter((i) => i.isPopular).slice(0, 6), [menuItems]);
  const todaysSpecials = useMemo(() => menuItems.filter((i) => i.isTodaysSpecial).slice(0, 4), [menuItems]);

  const scrollTo = (id: string) => {
    window.setTimeout(() => {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const toggleFavorite = (id: string) => {
    setFavorites((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSelectTable = (t: PublicTableItem) => {
    verifyTableFromParams(t.code, t.sig, true, t);
  };

  if (route === 'admin') {
    return <AdminDashboard onExit={navigateHome} />;
  }

  return (
    <div className="min-h-screen bg-cream-100 text-espresso-900 pb-24 lg:pb-0">
      {/* Live Toast Notification (truly centered via flex wrapper so Framer Motion doesn't override translateX) */}
      <AnimatePresence>
        {toast && (
          <div className="fixed top-20 inset-x-0 z-[60] flex justify-center px-4 pointer-events-none">
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="pointer-events-auto px-5 py-2.5 rounded-full bg-espresso-900 text-cream-50 text-xs font-bold shadow-2xl border border-caramel-400/40 flex items-center gap-2 max-w-[92vw]"
            >
              <CheckCircle2 className="w-4 h-4 text-caramel-400 shrink-0" />
              <span className="truncate">{toast}</span>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* =================================================================== */}
      {/* STICKY NAVIGATION BAR (Desktop Full + Reference-Inspired Mobile!)   */}
      {/* =================================================================== */}
      <header className="sticky top-0 z-40 bg-cream-50/92 backdrop-blur-md border-b border-cream-300/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-3">
          {/* Mobile Greeting + Table Chip / Desktop Logo */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => scrollTo('home')}
              className="text-left focus:outline-none"
            >
              <AllenCafeLogo variant="dark" compact />
            </button>

            <button
              type="button"
              onClick={() => setQrHubOpen(true)}
              className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                verifiedTable
                  ? 'bg-forest-100 text-forest-800 border-forest-500/30'
                  : 'bg-caramel-100 text-caramel-600 border-caramel-400/40 hover:bg-caramel-500 hover:text-white'
              }`}
            >
              <QrCode className="w-3.5 h-3.5" />
              {verifiedTable ? verifiedTable.label : 'Scan Table QR'}
            </button>
          </div>

          {/* Desktop Center Nav Links */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-bold text-espresso-700">
            {[
              { label: 'Home', target: 'home' },
              { label: 'Explore Menu', target: 'menu' },
              { label: 'Our Story', target: 'story' },
              { label: 'Games', target: 'games' },
              { label: 'Contact', target: 'contact' },
            ].map((link) => (
              <button
                key={link.target}
                type="button"
                onClick={() => scrollTo(link.target)}
                className="hover:text-caramel-600 transition-colors"
              >
                {link.label}
              </button>
            ))}
          </nav>

          {/* Right Action Icons (Reference-inspired bell + cart badges!) */}
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setQrHubOpen(true)}
              aria-label="Table QR Hub"
              className="sm:hidden w-10 h-10 rounded-full bg-white border border-cream-300 flex items-center justify-center text-espresso-900 shadow-sm"
            >
              <QrCode className="w-4 h-4 text-caramel-600" />
            </button>

            <button
              type="button"
              onClick={() => setTrackingOpen(true)}
              aria-label="Track orders"
              className="relative w-10 h-10 rounded-full bg-white border border-cream-300 flex items-center justify-center text-espresso-900 shadow-sm hover:border-caramel-400 transition"
            >
              <Bell className="w-4 h-4" />
              {activeOrdersCount > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-forest-800 text-white text-[10px] font-extrabold flex items-center justify-center ring-2 ring-cream-50">
                  {activeOrdersCount}
                </span>
              )}
            </button>

            <motion.button
              type="button"
              animate={cartPulse ? { scale: [1, 1.18, 1] } : {}}
              onClick={() => setCartOpen(true)}
              aria-label="Open cart"
              className="relative w-10 h-10 rounded-full bg-white border border-cream-300 flex items-center justify-center text-espresso-900 shadow-sm hover:border-caramel-400 transition"
            >
              <ShoppingBag className="w-4 h-4" />
              {totalCartCount > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-caramel-500 text-white text-[10px] font-extrabold flex items-center justify-center ring-2 ring-cream-50">
                  {totalCartCount}
                </span>
              )}
            </motion.button>

            <button
              type="button"
              onClick={() => scrollTo('menu')}
              className="hidden sm:inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-espresso-900 hover:bg-caramel-500 text-cream-50 text-xs font-extrabold transition-colors shadow-md"
            >
              Order Now <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* =================================================================== */}
      {/* TABLE WELCOME OR TAMPER ERROR BANNER                                */}
      {/* =================================================================== */}
      {!restaurantOpen && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-3">
          <div className="px-4 py-2.5 rounded-2xl bg-rose-50 border border-rose-300 text-rose-900 text-xs font-semibold flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0" />
            <span>
              <strong>Allen Cafe is currently closed</strong> for new orders. Feel free to browse our menu and play games until we open!
            </span>
          </div>
        </div>
      )}

      {backendOffline && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-3">
          <div className="px-4 py-2.5 rounded-2xl bg-amber-50 border border-amber-300/80 text-amber-900 text-xs flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>Preview Mode:</strong> Showing built-in Allen Cafe menu &amp; tables because the Node.js backend API isn&apos;t connected on this static host yet. To enable live kitchen orders, Socket.IO multiplayer, and Razorpay, deploy <code className="font-mono">server/index.js</code> and set <code className="font-mono">VITE_API_URL</code>.
            </span>
          </div>
        </div>
      )}

      {tableError && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-4">
          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-red-800">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <div className="font-extrabold">Table QR Verification Blocked</div>
                <p>{tableError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setQrHubOpen(true)}
              className="px-4 py-2 rounded-full bg-red-700 text-white font-bold whitespace-nowrap"
            >
              Open Table QR Hub
            </button>
          </div>
        </div>
      )}

      {verifiedTable && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-3">
          <div className="px-4 py-2.5 rounded-2xl bg-forest-800 text-cream-50 flex flex-wrap items-center justify-between gap-2 text-xs shadow-sm">
            <div className="flex items-center gap-2 font-semibold">
              <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
              <span>
                Welcome to Allen Cafe! You are dining at <strong className="text-amber-300">{verifiedTable.label}</strong> ({verifiedTable.zone}).
              </span>
            </div>
            <button
              type="button"
              onClick={() => setTrackingOpen(true)}
              className="text-amber-300 font-bold hover:underline"
            >
              {activeOrdersCount > 0 ? `Track ${activeOrdersCount} live order(s) →` : 'View orders & bill →'}
            </button>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* HERO SECTION (Reference-inspired Crisp Dark Card + Full Cafe Vibe!) */}
      {/* =================================================================== */}
      <section id="home" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-7 pb-6 space-y-5">
        {/* Search Bar + Filter Button (matching uploaded reference!) */}
        <div className="flex items-center gap-2.5 max-w-2xl mx-auto lg:max-w-none">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-espresso-500 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (e.target.value.trim().length === 1) scrollTo('menu');
              }}
              placeholder="Search pizzas, burgers, biryani, iced latte..."
              className="w-full h-12 pl-11 pr-4 rounded-full bg-white border border-cream-300 text-sm text-espresso-900 placeholder:text-espresso-500/70 shadow-sm focus:outline-none focus:ring-2 focus:ring-caramel-500/35"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowFilterBar((s) => !s)}
            aria-label="Filter menu"
            className={`w-12 h-12 rounded-full border flex items-center justify-center shadow-sm transition ${
              showFilterBar || vegFilter !== 'all'
                ? 'bg-espresso-900 text-cream-50 border-espresso-900'
                : 'bg-white text-espresso-800 border-cream-300 hover:border-caramel-400'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        </div>

        {/* Optional Veg / Non-veg Quick Filter Pills */}
        <AnimatePresence>
          {showFilterBar && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="flex flex-wrap items-center gap-2"
            >
              {[
                { id: 'all', label: 'All Dishes' },
                { id: 'veg', label: 'Pure Veg Only' },
                { id: 'nonveg', label: 'Non-Veg Specials' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setVegFilter(f.id as any);
                    scrollTo('menu');
                  }}
                  className={`px-4 py-1.5 rounded-full text-xs font-bold border transition ${
                    vegFilter === f.id
                      ? 'bg-forest-800 text-white border-forest-800'
                      : 'bg-white text-espresso-700 border-cream-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Signature Dark Forest Green Hero Banner Card (inspired by reference image!) */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="relative rounded-[28px] sm:rounded-[36px] bg-forest-900 overflow-hidden shadow-2xl min-h-[380px] sm:min-h-[460px] flex items-center"
        >
          <img
            src="/images/hero-pizza-banner.png"
            alt="Allen Cafe wood-fired artisanal pizza"
            className="absolute inset-0 w-full h-full object-cover object-right opacity-85 sm:opacity-100"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-forest-900 via-forest-900/90 sm:via-forest-900/75 to-forest-900/20" />

          <div className="relative z-10 p-6 sm:p-12 lg:p-16 max-w-2xl space-y-4 sm:space-y-5">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-caramel-500 text-white text-[11px] font-extrabold uppercase tracking-wider shadow-md">
              <Sparkles className="w-3.5 h-3.5" /> Scan • Order • Play • Enjoy
            </span>

            <h1 className="font-display font-extrabold text-4xl sm:text-6xl text-cream-50 leading-[1.06] tracking-tight">
              Welcome to <span className="text-caramel-400">ALLEN CAFE</span>
            </h1>

            <p className="font-display italic text-lg sm:text-2xl text-cream-200/95">
              Great Food. Great People. Unforgettable Moments.
            </p>

            <p className="text-sm sm:text-base text-cream-200/85 max-w-lg leading-relaxed">
              Discover delicious food, order directly from your table and enjoy interactive multiplayer games while your favourite meals are being prepared.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => scrollTo('menu')}
                className="inline-flex items-center gap-2.5 pl-6 pr-2.5 py-2.5 rounded-full bg-caramel-500 hover:bg-caramel-400 text-white font-extrabold text-sm shadow-lg shadow-caramel-500/30 transition-all hover:scale-[1.02]"
              >
                <span>Explore Our Menu</span>
                <span className="w-7 h-7 rounded-full bg-white text-caramel-600 flex items-center justify-center">
                  <ArrowRight className="w-4 h-4" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => setQrHubOpen(true)}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-cream-50/15 hover:bg-cream-50/25 backdrop-blur border border-cream-100/30 text-cream-50 font-bold text-sm transition"
              >
                <QrCode className="w-4 h-4 text-caramel-400" />
                Start Your Experience
              </button>
            </div>
          </div>
        </motion.div>

        {/* Circular Category Thumbnail Strip (directly matching reference UI polish!) */}
        <div className="pt-2">
          <div className="flex items-start gap-3.5 sm:gap-5 overflow-x-auto no-scrollbar pb-2">
            {/* All Button */}
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                scrollTo('menu');
              }}
              className="flex flex-col items-center gap-1.5 shrink-0 group"
            >
              <div
                className={`w-16 h-16 sm:w-[74px] sm:h-[74px] rounded-full p-[3px] transition ${
                  selectedCategory === 'all'
                    ? 'bg-gradient-to-tr from-caramel-500 to-amber-500 shadow-md'
                    : 'bg-cream-300 group-hover:bg-caramel-400'
                }`}
              >
                <div className="w-full h-full rounded-full bg-cream-50 flex flex-col items-center justify-center">
                  <span className="font-display font-extrabold text-[11px] text-espresso-900 leading-none">ALLEN</span>
                  <span className="font-extrabold text-[9px] text-caramel-500 tracking-wider">ALL</span>
                </div>
              </div>
              <span
                className={`text-[11px] font-bold ${
                  selectedCategory === 'all' ? 'text-caramel-600' : 'text-espresso-700'
                }`}
              >
                All
              </span>
            </button>

            {categories.map((cat) => {
              const active = selectedCategory === cat.slug;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat.slug);
                    scrollTo('menu');
                  }}
                  className="flex flex-col items-center gap-1.5 shrink-0 group"
                >
                  <div
                    className={`w-16 h-16 sm:w-[74px] sm:h-[74px] rounded-full p-[3px] transition ${
                      active
                        ? 'bg-gradient-to-tr from-caramel-500 to-amber-500 shadow-md scale-105'
                        : 'bg-white border border-cream-300 group-hover:border-caramel-400'
                    }`}
                  >
                    <img
                      src={cat.imageUrl}
                      alt={cat.name}
                      className="w-full h-full rounded-full object-cover"
                    />
                  </div>
                  <span
                    className={`text-[11px] font-bold whitespace-nowrap ${
                      active ? 'text-caramel-600' : 'text-espresso-700'
                    }`}
                  >
                    {cat.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* POPULAR PICKS SECTION                                               */}
      {/* =================================================================== */}
      {selectedCategory === 'all' && !searchQuery && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-espresso-900">
                Popular Favorites
              </h2>
              <p className="text-xs text-espresso-600">Most ordered across Allen Cafe tables this week</p>
            </div>
            <button
              type="button"
              onClick={() => scrollTo('menu')}
              className="text-xs font-extrabold text-caramel-600 hover:underline inline-flex items-center gap-1"
            >
              View All <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {popularDishes.map((item) => (
              <MenuCard
                key={`pop-${item.id}`}
                item={item}
                cartQty={qtyByItem[item.id] || 0}
                isFavorite={favorites.includes(item.id)}
                onToggleFavorite={toggleFavorite}
                onQuickAdd={(d) => addToCart(d)}
                onDecrement={decrementSimpleItem}
                onOpenCustomize={(d) => setActiveDish(d)}
              />
            ))}
          </div>
        </section>
      )}

      {/* =================================================================== */}
      {/* EXCLUSIVE DEAL PROMO BANNER (matching uploaded reference!)          */}
      {/* =================================================================== */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5">
        <div className="relative rounded-[28px] bg-gradient-to-r from-[#EDE3D4] via-[#F5EDE1] to-[#E6D9C7] border border-cream-300 overflow-hidden shadow-card p-6 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2.5 text-center md:text-left max-w-lg">
            <span className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-forest-800">
              Exclusive Table Deal
            </span>
            <h3 className="font-display font-extrabold text-3xl sm:text-4xl text-espresso-900">
              Save up to <span className="text-caramel-600">22% OFF</span> Combos
            </h3>
            <p className="text-sm text-espresso-700">
              Pair our wood-fired pizzas or truffle burgers with iced caramel lattes & loaded fries — crafted for sharing while you play.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('special-combos');
                scrollTo('menu');
              }}
              className="mt-1 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-caramel-500 hover:bg-caramel-600 text-white text-xs font-extrabold shadow-md transition"
            >
              Order Combos Now <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="relative shrink-0 flex items-center gap-4">
            <img
              src="/images/combo-banner.png"
              alt="Cafe Combo Deal"
              className="w-56 h-36 sm:w-72 sm:h-44 object-cover rounded-2xl shadow-lg border-2 border-white"
            />
            <div className="hidden sm:flex w-20 h-20 rounded-full bg-caramel-500 text-white flex-col items-center justify-center shadow-lg rotate-6">
              <span className="font-extrabold text-xl leading-none">22%</span>
              <span className="text-[10px] font-bold uppercase">OFF</span>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* FULL INTERACTIVE DIGITAL MENU                                       */}
      {/* =================================================================== */}
      <section id="menu" className="scroll-mt-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-caramel-600">
              Freshly Crafted Daily
            </span>
            <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-espresso-900 mt-1">
              {selectedCategory === 'all'
                ? 'Explore Our Full Menu'
                : categories.find((c) => c.slug === selectedCategory)?.name || 'Menu'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(['all', 'veg', 'nonveg'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setVegFilter(mode)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition ${
                  vegFilter === mode
                    ? 'bg-espresso-900 text-cream-50 border-espresso-900'
                    : 'bg-white text-espresso-700 border-cream-300'
                }`}
              >
                {mode === 'all' ? 'All' : mode === 'veg' ? 'Veg' : 'Non-Veg'}
              </button>
            ))}
            {selectedCategory !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-caramel-100 text-caramel-600"
              >
                Reset Category
              </button>
            )}
          </div>
        </div>

        {/* Today's Special Ribbon */}
        {selectedCategory === 'all' && !searchQuery && todaysSpecials.length > 0 && (
          <div className="p-4 sm:p-5 rounded-3xl bg-white border border-cream-300 shadow-card space-y-3">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-forest-800">
              <Sparkles className="w-4 h-4 text-caramel-500" /> Today&apos;s Chef Specials
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {todaysSpecials.map((sp) => (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => setActiveDish(sp)}
                  className="p-2.5 rounded-2xl bg-cream-50 hover:bg-caramel-100/60 border border-cream-200 flex items-center gap-3 text-left transition"
                >
                  <img src={sp.imageUrl} alt={sp.name} className="w-14 h-14 rounded-xl object-cover shrink-0" />
                  <div className="min-w-0">
                    <div className="font-bold text-xs text-espresso-900 truncate">{sp.name}</div>
                    <div className="text-xs font-extrabold text-caramel-600 mt-0.5">₹{sp.priceInr}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {filteredMenu.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-cream-300">
            <UtensilsCrossed className="w-10 h-10 mx-auto text-espresso-400 mb-3" />
            <h3 className="font-display font-bold text-xl">No dishes match your search</h3>
            <p className="text-sm text-espresso-600 mt-1">Try clearing your search or switching category filters.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
            {filteredMenu.map((item) => (
              <MenuCard
                key={item.id}
                item={item}
                cartQty={qtyByItem[item.id] || 0}
                isFavorite={favorites.includes(item.id)}
                onToggleFavorite={toggleFavorite}
                onQuickAdd={(d) => addToCart(d)}
                onDecrement={decrementSimpleItem}
                onOpenCustomize={(d) => setActiveDish(d)}
              />
            ))}
          </div>
        )}
      </section>

      {/* =================================================================== */}
      {/* ABOUT / OUR STORY SECTION ("More Than Just a Cafe")                 */}
      {/* =================================================================== */}
      <section id="story" className="scroll-mt-24 py-16 sm:py-24 bg-white border-y border-cream-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-2 gap-10 lg:gap-14 items-center">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            className="relative"
          >
            <img
              src="/images/hero-cafe.png"
              alt="Allen Cafe warm interior atmosphere"
              className="w-full h-[360px] sm:h-[460px] object-cover rounded-[32px] shadow-2xl"
            />
            <div className="absolute -bottom-5 -right-3 sm:right-6 bg-espresso-900 text-cream-50 p-4 rounded-2xl shadow-xl border border-caramel-400/30">
              <div className="font-display font-extrabold text-2xl text-caramel-400">4.9 ★</div>
              <div className="text-[11px] font-semibold text-cream-200">Rated by 2,400+ table guests</div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            className="space-y-6"
          >
            <div>
              <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-caramel-600">
                Our Story
              </span>
              <h2 className="font-display font-extrabold text-3xl sm:text-5xl text-espresso-900 mt-2">
                More Than Just a Cafe
              </h2>
              <p className="text-base text-espresso-700 mt-3 leading-relaxed">
                At Allen Cafe, we bring great food, smart technology, and joyful entertainment together to create an unforgettable dining experience. No waiting for menus, no boring silences — just scan, order, play with nearby tables, and savour every bite.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              {[
                { icon: Coffee, title: 'Artisan Quality', desc: 'Single-origin roasts, wood-fired sourdough & fresh daily ingredients.' },
                { icon: QrCode, title: 'Instant QR Ordering', desc: 'Zero app downloads or sign-ups — direct table-to-kitchen ordering.' },
                { icon: Users, title: 'Social Table Gaming', desc: 'Challenge nearby tables live in Tic-Tac-Toe, Quiz Battle & more.' },
                { icon: Wifi, title: 'Warm Vibe & Service', desc: 'Cozy tungsten lighting, fast Wi-Fi & one-tap waiter assistance.' },
              ].map((feat) => {
                const Icon = feat.icon;
                return (
                  <div key={feat.title} className="p-4 rounded-2xl bg-cream-50 border border-cream-200 space-y-1.5">
                    <div className="w-9 h-9 rounded-xl bg-caramel-100 text-caramel-600 flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h4 className="font-bold text-sm text-espresso-900">{feat.title}</h4>
                    <p className="text-xs text-espresso-600 leading-relaxed">{feat.desc}</p>
                  </div>
                );
              })}
            </div>
          </motion.div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* MULTIPLAYER GAMES ARCADE ("PLAY WHILE YOU WAIT")                    */}
      {/* =================================================================== */}
      <GamesArcade verifiedTable={verifiedTable} />

      {/* =================================================================== */}
      {/* CUSTOMER FEEDBACK & REVIEWS                                         */}
      {/* =================================================================== */}
      <ReviewsSection verifiedTable={verifiedTable} />

      {/* =================================================================== */}
      {/* CONTACT & PREMIUM FOOTER                                            */}
      {/* =================================================================== */}
      <footer id="contact" className="bg-espresso-950 text-cream-100 pt-16 pb-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          {/* Final CTA Banner */}
          <div className="p-8 sm:p-12 rounded-[32px] bg-gradient-to-r from-forest-900 to-espresso-800 border border-cream-100/10 text-center space-y-4">
            <h2 className="font-display font-extrabold text-3xl sm:text-5xl text-cream-50">
              Your Table. Your Food. Your Experience.
            </h2>
            <p className="text-sm sm:text-base text-cream-300 max-w-xl mx-auto">
              Thank You for Choosing Allen Cafe. Ready for your next round of freshly brewed coffee, gourmet pizza, or a friendly table showdown?
            </p>
            <div className="pt-2 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => scrollTo('menu')}
                className="px-7 py-3 rounded-full bg-caramel-500 hover:bg-caramel-400 text-white font-extrabold text-sm shadow-lg transition"
              >
                Start Ordering
              </button>
              <button
                type="button"
                onClick={() => setQrHubOpen(true)}
                className="px-6 py-3 rounded-full bg-cream-100/10 hover:bg-cream-100/20 text-cream-50 font-bold text-sm border border-cream-100/20"
              >
                View Table QR Codes
              </button>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8 text-sm">
            <div className="space-y-3">
              <AllenCafeLogo variant="light" />
              <p className="text-xs text-cream-300 leading-relaxed">
                A smart, interactive cafe blending artisan culinary craft, real-time digital ordering, and live table-to-table multiplayer games.
              </p>
              <div className="flex gap-2.5 pt-1">
                <a href="#contact" aria-label="Instagram" className="w-9 h-9 rounded-full bg-espresso-800 hover:bg-caramel-500 flex items-center justify-center transition">
                  <Instagram className="w-4 h-4" />
                </a>
                <a href="#contact" aria-label="Facebook" className="w-9 h-9 rounded-full bg-espresso-800 hover:bg-caramel-500 flex items-center justify-center transition">
                  <Facebook className="w-4 h-4" />
                </a>
              </div>
            </div>

            <div className="space-y-2.5">
              <h4 className="font-bold text-cream-50 uppercase tracking-wider text-xs">Contact</h4>
              <p className="text-xs text-cream-300 flex items-center gap-2"><Phone className="w-3.5 h-3.5 text-caramel-400" /> +91 98765 43210 (Placeholder)</p>
              <p className="text-xs text-cream-300 flex items-center gap-2"><Mail className="w-3.5 h-3.5 text-caramel-400" /> hello@allencafe.in (Placeholder)</p>
              <p className="text-xs text-cream-300 flex items-start gap-2"><MapPin className="w-3.5 h-3.5 text-caramel-400 shrink-0 mt-0.5" /> 42 Coffee Avenue, Connaught Place, New Delhi (Placeholder)</p>
            </div>

            <div className="space-y-2.5">
              <h4 className="font-bold text-cream-50 uppercase tracking-wider text-xs">Opening Hours</h4>
              <p className="text-xs text-cream-300 flex items-center gap-2"><Clock className="w-3.5 h-3.5 text-caramel-400" /> Mon – Thu: 9:00 AM – 11:00 PM</p>
              <p className="text-xs text-cream-300 pl-5">Fri – Sun: 9:00 AM – 12:30 AM</p>
              <p className="text-xs text-caramel-400 font-semibold pl-5">Happy Coffee Hours: 4 – 6 PM</p>
            </div>

            <div className="space-y-2.5">
              <h4 className="font-bold text-cream-50 uppercase tracking-wider text-xs">Quick Links</h4>
              <div className="flex flex-col items-start gap-1.5 text-xs text-cream-300">
                <button type="button" onClick={() => scrollTo('menu')} className="hover:text-caramel-400">Digital Menu</button>
                <button type="button" onClick={() => scrollTo('games')} className="hover:text-caramel-400">Play While You Wait</button>
                <button type="button" onClick={() => setTrackingOpen(true)} className="hover:text-caramel-400">Track Live Order</button>
                <button type="button" onClick={navigateAdmin} className="inline-flex items-center gap-1.5 text-amber-300 font-bold hover:underline pt-1">
                  <Lock className="w-3.5 h-3.5" /> Staff / Admin Dashboard
                </button>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-cream-100/10 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-cream-400">
            <span>© {new Date().getFullYear()} ALLEN CAFE. All rights reserved.</span>
            <span>Thank You for Choosing Allen Cafe.</span>
          </div>
        </div>
      </footer>

      {/* =================================================================== */}
      {/* DESKTOP FLOATING CART BUTTON                                        */}
      {/* =================================================================== */}
      {totalCartCount > 0 && (
        <motion.button
          type="button"
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          whileHover={{ scale: 1.05 }}
          onClick={() => setCartOpen(true)}
          className="hidden lg:flex fixed right-6 bottom-6 z-40 items-center gap-3 pl-5 pr-4 py-3.5 rounded-full bg-caramel-500 hover:bg-caramel-600 text-white font-extrabold text-sm shadow-fab transition"
        >
          <ShoppingBag className="w-5 h-5" />
          <span>View Cart ({totalCartCount})</span>
          <ArrowRight className="w-4 h-4" />
        </motion.button>
      )}

      {/* =================================================================== */}
      {/* MOBILE STICKY BOTTOM NAV (Matching Uploaded Reference Image!)       */}
      {/* =================================================================== */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-cream-300 shadow-nav h-16 px-4 flex items-center justify-around">
        <button
          type="button"
          onClick={() => scrollTo('home')}
          className="flex flex-col items-center gap-0.5 text-espresso-700 hover:text-caramel-600"
        >
          <Home className="w-5 h-5" />
          <span className="text-[10px] font-bold">Home</span>
        </button>

        <button
          type="button"
          onClick={() => scrollTo('menu')}
          className="flex flex-col items-center gap-0.5 text-espresso-700 hover:text-caramel-600"
        >
          <UtensilsCrossed className="w-5 h-5" />
          <span className="text-[10px] font-bold">Menu</span>
        </button>

        {/* Center Raised Floating Circular Cart/Order Button (like reference!) */}
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          aria-label="Open order cart"
          className="relative -mt-7 w-14 h-14 rounded-full bg-caramel-500 text-white shadow-fab border-4 border-cream-50 flex flex-col items-center justify-center active:scale-95 transition"
        >
          <ShoppingBag className="w-5 h-5" />
          {totalCartCount > 0 && (
            <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-espresso-900 text-white text-[10px] font-extrabold flex items-center justify-center">
              {totalCartCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => scrollTo('games')}
          className="flex flex-col items-center gap-0.5 text-espresso-700 hover:text-caramel-600"
        >
          <Gamepad2 className="w-5 h-5" />
          <span className="text-[10px] font-bold">Games</span>
        </button>

        <button
          type="button"
          onClick={() => setTrackingOpen(true)}
          className="relative flex flex-col items-center gap-0.5 text-espresso-700 hover:text-caramel-600"
        >
          <ClipboardList className="w-5 h-5" />
          <span className="text-[10px] font-bold">Track</span>
          {activeOrdersCount > 0 && (
            <span className="w-2 h-2 rounded-full bg-forest-500 absolute top-0 right-1" />
          )}
        </button>
      </nav>

      {/* =================================================================== */}
      {/* FLOATING CALL WAITER + DRAWERS & MODALS                             */}
      {/* =================================================================== */}
      <CallWaiterModal
        verifiedTable={verifiedTable}
        onOpenTableSelector={() => setQrHubOpen(true)}
        forceOpen={waiterOpen}
        onCloseExternal={() => setWaiterOpen(false)}
      />

      <DishModal
        item={activeDish}
        onClose={() => setActiveDish(null)}
        onAdd={addToCart}
      />

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        gstPercent={gstPercent}
        verifiedTable={verifiedTable}
        onUpdateQty={updateCartQty}
        onRemoveItem={removeCartItem}
        onPlaceOrder={handlePlaceOrder}
        onOpenTableSelector={() => {
          setCartOpen(false);
          setQrHubOpen(true);
        }}
      />

      <OrderTrackingDrawer
        open={trackingOpen}
        onClose={() => setTrackingOpen(false)}
        orders={orders}
        payments={payments}
        verifiedTable={verifiedTable}
        backendOffline={backendOffline}
        onOrdersUpdated={() => loadTableOrders(verifiedTable)}
        onOpenTableSelector={() => {
          setTrackingOpen(false);
          setQrHubOpen(true);
        }}
      />

      <TableQrModal
        open={qrHubOpen}
        onClose={() => setQrHubOpen(false)}
        verifiedTable={verifiedTable}
        onSelectTable={handleSelectTable}
      />
    </div>
  );
}
