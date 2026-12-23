import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  LayoutDashboard,
  ClipboardList,
  UtensilsCrossed,
  QrCode,
  CreditCard,
  BarChart3,
  BellRing,
  MessageSquare,
  LogOut,
  Plus,
  Trash2,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  Printer,
  Download,
  Upload,
  ShieldCheck,
  AlertTriangle,
  Settings,
  RefreshCw,
  Banknote,
  Clock,
  Volume2,
  VolumeX,
  Flame,
  Check,
  XCircle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  AreaChart,
  Area,
} from 'recharts';
import {
  MenuCategory,
  MenuItem,
  Order,
  PaymentRecord,
  WaiterRequest,
  CustomerReview,
  IntegrationStatus,
} from '../types';
import {
  apiFetch,
  formatINR,
  getSocket,
  timeAgo,
  mergeOrders,
  mergeWaiterRequests,
  broadcastOrderSync,
  broadcastRestaurantStatus,
} from '../lib/api';
import { downloadOrderBill } from '../lib/bill';
import { AllenCafeLogo } from './AllenCafeLogo';

type Tab = 'overview' | 'orders' | 'menu' | 'tables' | 'payments' | 'analytics' | 'waiter' | 'reviews' | 'settings';
type OrderStageFilter = 'to_accept' | 'preparing' | 'ready' | 'completed' | 'all';

function playAlertChime() {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(784, ctx.currentTime);
    osc.frequency.setValueAtTime(1046.5, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.38);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.4);
  } catch {
    // ignore autoplay restriction
  }
}

function getElapsedMinutes(iso: string): number {
  return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
}

interface AdminTable {
  id: string;
  code: string;
  label: string;
  capacity: number;
  zone: string;
  qrUrl: string;
  activeOrderCount: number;
  totalTableOrders: number;
}

export const AdminDashboard: React.FC<{ onExit: () => void }> = ({ onExit }) => {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('allen_cafe_admin_token'));
  const [user, setUser] = useState<{ name: string; email: string; role: string } | null>(null);
  const [email, setEmail] = useState('admin@allencafe.in');
  const [password, setPassword] = useState('');
  const [loginErr, setLoginErr] = useState('');
  const [tab, setTab] = useState<Tab>('overview');

  const [kpis, setKpis] = useState<any>(null);
  const [charts, setCharts] = useState<{ dailyRevenue: any[]; topItems: any[] }>({ dailyRevenue: [], topItems: [] });
  const [integrations, setIntegrations] = useState<IntegrationStatus | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [tables, setTables] = useState<AdminTable[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [waiterReqs, setWaiterReqs] = useState<WaiterRequest[]>([]);
  const [reviews, setReviews] = useState<CustomerReview[]>([]);
  const [toast, setToast] = useState('');
  const [orderFilter, setOrderFilter] = useState<OrderStageFilter>('to_accept');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [autoSync, setAutoSync] = useState(true);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [nextOrderSeq, setNextOrderSeq] = useState<number>(1);
  const [restaurantOpen, setRestaurantOpen] = useState<boolean>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('allen_cafe_live_status') || 'null');
      return saved ? Boolean(saved.isOpen) : true;
    } catch {
      return true;
    }
  });
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const seenOrderIdsRef = useRef<Set<string> | null>(null);
  const seenWaiterIdsRef = useRef<Set<string> | null>(null);
  const isPollingRef = useRef(false);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  const isEphemeral = Boolean(integrations?.database?.ephemeral);

  // Menu Editor State
  const [showMenuForm, setShowMenuForm] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [formState, setFormState] = useState({
    name: '',
    description: '',
    priceInr: '249',
    categoryId: 'cat_pizza',
    imageUrl: '/images/pizza-margherita.png',
    isVeg: true,
    isAvailable: true,
    badge: '',
    prepMinutes: '15',
  });

  // New Table State
  const [newTableLabel, setNewTableLabel] = useState('');
  const [newTableZone, setNewTableZone] = useState('Main Hall');
  const [newTableCapacity, setNewTableCapacity] = useState('4');
  const [qrModal, setQrModal] = useState<{ label: string; code: string; url: string; dataUrl: string } | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const loadAll = useCallback(async () => {
    if (!token) return;
    try {
      const [meRes, ovRes, ordRes, menuRes, catRes, tblRes, payRes, wrRes, revRes] = await Promise.all([
        apiFetch('/api/admin/me'),
        apiFetch('/api/admin/overview'),
        apiFetch('/api/admin/orders'),
        apiFetch('/api/menu'),
        apiFetch('/api/categories'),
        apiFetch('/api/admin/tables'),
        apiFetch('/api/admin/payments'),
        apiFetch('/api/admin/waiter-requests'),
        apiFetch('/api/admin/reviews'),
      ]);
      setUser(meRes.user);
      setKpis(ovRes.kpis);
      setCharts(ovRes.charts);
      setIntegrations(ovRes.integrations);
      // Automatically pause aggressive polling on ephemeral Vercel /tmp containers so orders stay under staff control
      if (ovRes.integrations?.database?.ephemeral) {
        setAutoSync(false);
      }
      // Merge with cached admin orders so completed orders stay saved across refreshes (never revert 7 -> 5!)
      let cachedOrders: Order[] = [];
      try {
        cachedOrders = JSON.parse(localStorage.getItem('allen_cafe_admin_orders') || '[]');
      } catch {
        cachedOrders = [];
      }
      const hiddenDemo = localStorage.getItem('allen_cafe_hide_demo') === '1';
      const incoming = (ordRes.orders || []).filter((o: Order) => !(hiddenDemo && o.id.startsWith('ord_hist_')));
      setOrders((prev) => {
        const merged = mergeOrders(mergeOrders(prev, cachedOrders), incoming);
        try {
          localStorage.setItem('allen_cafe_admin_orders', JSON.stringify(merged.slice(0, 150)));
        } catch {
          // ignore
        }
        return merged;
      });
      if (typeof ordRes.nextOrderSeq === 'number') setNextOrderSeq(ordRes.nextOrderSeq);
      setMenuItems(menuRes.items);
      setCategories(catRes.categories);
      setTables(tblRes.tables);
      setPayments(payRes.payments);
      setWaiterReqs((prev) => mergeWaiterRequests(prev, wrRes.requests || []));
      setReviews(revRes.reviews);
      setLastSyncedAt(Date.now());
      if (!seenOrderIdsRef.current) {
        seenOrderIdsRef.current = new Set((ordRes.orders || []).map((o: Order) => o.id));
      } else {
        (ordRes.orders || []).forEach((o: Order) => seenOrderIdsRef.current!.add(o.id));
      }
      if (!seenWaiterIdsRef.current) {
        seenWaiterIdsRef.current = new Set((wrRes.requests || []).map((w: WaiterRequest) => w.id));
      } else {
        (wrRes.requests || []).forEach((w: WaiterRequest) => seenWaiterIdsRef.current!.add(w.id));
      }
    } catch (err: any) {
      if (err.status === 401) {
        localStorage.removeItem('allen_cafe_admin_token');
        setToken(null);
      }
    }
  }, [token]);

  // Fast real-time queue polling (every 2.5s) so orders & waiter alerts arrive instantly on Vercel serverless too
  const pollLiveQueue = useCallback(async () => {
    if (!token || isPollingRef.current) return;
    isPollingRef.current = true;
    try {
      const [ordRes, wrRes, ovRes] = await Promise.all([
        apiFetch<{ orders: Order[] }>('/api/admin/orders'),
        apiFetch<{ requests: WaiterRequest[] }>('/api/admin/waiter-requests'),
        apiFetch('/api/admin/overview'),
      ]);

      const incomingOrders = ordRes.orders || [];
      const incomingWaiters = wrRes.requests || [];

      if (seenOrderIdsRef.current) {
        const brandNew = incomingOrders.filter((o) => !seenOrderIdsRef.current!.has(o.id) && o.status === 'received');
        if (brandNew.length > 0) {
          if (soundEnabledRef.current) playAlertChime();
          notify(`New order #${brandNew[0].orderNumber} from ${brandNew[0].tableLabel}!`);
        }
        incomingOrders.forEach((o) => seenOrderIdsRef.current!.add(o.id));
      } else {
        seenOrderIdsRef.current = new Set(incomingOrders.map((o) => o.id));
      }

      if (seenWaiterIdsRef.current) {
        const newWr = incomingWaiters.filter((w) => !seenWaiterIdsRef.current!.has(w.id) && w.status === 'pending');
        if (newWr.length > 0) {
          if (soundEnabledRef.current) playAlertChime();
          notify(`Waiter call: ${newWr[0].tableLabel} needs ${newWr[0].requestType.toUpperCase()}!`);
        }
        incomingWaiters.forEach((w) => seenWaiterIdsRef.current!.add(w.id));
      } else {
        seenWaiterIdsRef.current = new Set(incomingWaiters.map((w) => w.id));
      }

      const hiddenDemo = localStorage.getItem('allen_cafe_hide_demo') === '1';
      const filteredIncoming = incomingOrders.filter((o) => !(hiddenDemo && o.id.startsWith('ord_hist_')));
      setOrders((prev) => {
        const merged = mergeOrders(prev, filteredIncoming);
        try {
          localStorage.setItem('allen_cafe_admin_orders', JSON.stringify(merged.slice(0, 150)));
        } catch {
          // ignore
        }
        return merged;
      });
      if (typeof (ordRes as any).nextOrderSeq === 'number') setNextOrderSeq((ordRes as any).nextOrderSeq);
      setWaiterReqs((prev) => mergeWaiterRequests(prev, incomingWaiters));
      setKpis((prev: any) => prev || ovRes.kpis);
      if (ovRes.charts?.dailyRevenue?.length) setCharts(ovRes.charts);
      setLastSyncedAt(Date.now());
    } catch (err: any) {
      if (err.status === 401) {
        localStorage.removeItem('allen_cafe_admin_token');
        setToken(null);
      }
    } finally {
      isPollingRef.current = false;
    }
  }, [token]);

  useEffect(() => {
    if (!token) return;
    loadAll();
    const sock = getSocket();
    sock.emit('admin:subscribe', { token });

    const refresh = () => pollLiveQueue();
    const onNewOrder = (o: Order) => {
      if (soundEnabledRef.current) playAlertChime();
      notify(`New order #${o.orderNumber} from ${o.tableLabel}!`);
      pollLiveQueue();
    };
    const onNewWaiter = (w: WaiterRequest) => {
      if (soundEnabledRef.current) playAlertChime();
      notify(`Waiter request from ${w.tableLabel}: ${w.requestType.toUpperCase()}`);
      pollLiveQueue();
    };

    sock.on('order:created', onNewOrder);
    sock.on('order:updated', refresh);
    sock.on('waiter:created', onNewWaiter);
    sock.on('waiter:updated', refresh);
    sock.on('payment:created', refresh);
    sock.on('payment:updated', refresh);
    sock.on('review:created', refresh);

    const clockId = window.setInterval(() => setTick((t) => t + 1), 15000);

    return () => {
      window.clearInterval(clockId);
      sock.off('order:created', onNewOrder);
      sock.off('order:updated', refresh);
      sock.off('waiter:created', onNewWaiter);
      sock.off('waiter:updated', refresh);
      sock.off('payment:created', refresh);
      sock.off('payment:updated', refresh);
      sock.off('review:created', refresh);
    };
  }, [token, loadAll, pollLiveQueue]);

  // Separate polling effect controlled cleanly by autoSync toggle
  useEffect(() => {
    if (!token || !autoSync) return;
    const pollId = window.setInterval(pollLiveQueue, 5000);
    return () => window.clearInterval(pollId);
  }, [token, autoSync, pollLiveQueue]);

  // Continuous repeating alarm: rings every 2.5s while any order is awaiting Accept/Reject OR any waiter call is pending
  useEffect(() => {
    if (!token || !soundEnabled) return;
    const hasPendingOrder = orders.some((o) => o.status === 'received');
    const hasPendingWaiter = waiterReqs.some((w) => w.status === 'pending');
    if (!hasPendingOrder && !hasPendingWaiter) return;

    playAlertChime();
    const alarmId = window.setInterval(() => {
      playAlertChime();
    }, 2500);
    return () => window.clearInterval(alarmId);
  }, [token, soundEnabled, orders, waiterReqs]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginErr('');
    try {
      const res = await apiFetch('/api/admin/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      localStorage.setItem('allen_cafe_admin_token', res.token);
      setToken(res.token);
      setUser(res.user);
    } catch (err: any) {
      setLoginErr(err.message);
    }
  };

  const toggleRestaurantLive = async (openNow: boolean, clearDemo = false) => {
    if (clearDemo && !window.confirm('Go Live Fresh? This clears the 5 demo orders and resets your live serial counter to #AC-001.')) {
      return;
    }
    try {
      const res = await apiFetch('/api/admin/restaurant/status', {
        method: 'POST',
        body: JSON.stringify({ isOpen: openNow, clearDemoOrders: clearDemo }),
      });
      setRestaurantOpen(openNow);
      broadcastRestaurantStatus(res.restaurant || { isOpen: openNow });
      if (clearDemo) {
        localStorage.setItem('allen_cafe_hide_demo', '1');
        setOrders((prev) => {
          const cleaned = prev.filter((o) => !o.id.startsWith('ord_hist_'));
          try {
            localStorage.setItem('allen_cafe_admin_orders', JSON.stringify(cleaned));
          } catch {
            // ignore
          }
          return cleaned;
        });
        setPayments((prev) => prev.filter((p) => !p.id.startsWith('pay_hist_')));
        setNextOrderSeq(1);
      }
      notify(res.message);
    } catch (err: any) {
      setRestaurantOpen(openNow);
      broadcastRestaurantStatus({ isOpen: openNow });
      if (clearDemo) {
        localStorage.setItem('allen_cafe_hide_demo', '1');
        setOrders((prev) => prev.filter((o) => !o.id.startsWith('ord_hist_')));
        setNextOrderSeq(1);
      }
      notify(err.message || (openNow ? 'Restaurant is now LIVE!' : 'Restaurant is now CLOSED.'));
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('allen_cafe_admin_token');
    setToken(null);
    setUser(null);
  };

  const updateOrderStatus = async (orderId: string, status: string, label?: string) => {
    setBusyOrderId(orderId);
    const currentOrder = orders.find((o) => o.id === orderId);
    const nextOrder = currentOrder
      ? { ...currentOrder, status: status as Order['status'], updatedAt: new Date().toISOString() }
      : null;
    // Instant optimistic UI transfer + cross-tab broadcast so customer page updates immediately
    if (nextOrder) {
      setOrders((prev) => {
        const updated = prev.map((o) => (o.id === orderId ? nextOrder : o));
        try {
          localStorage.setItem('allen_cafe_admin_orders', JSON.stringify(updated.slice(0, 150)));
        } catch {
          // ignore
        }
        return updated;
      });
      broadcastOrderSync(nextOrder);
    }
    try {
      await apiFetch(`/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      notify(label || `Order moved to ${status.toUpperCase()}`);
      if (!isEphemeral) pollLiveQueue();
    } catch (err: any) {
      if (err.status === 404 && isEphemeral) {
        notify(`Moved locally — Vercel temporary storage reset this order. Connect Supabase/Render for permanent sync.`);
      } else {
        notify(err.message || 'Failed to update order status');
      }
    } finally {
      setBusyOrderId(null);
    }
  };

  const markCashOnTable = async (orderId: string) => {
    setBusyOrderId(orderId);
    const currentOrder = orders.find((o) => o.id === orderId);
    const nextOrder = currentOrder
      ? { ...currentOrder, paymentStatus: 'cash_pending' as Order['paymentStatus'], updatedAt: new Date().toISOString() }
      : null;
    if (nextOrder) {
      setOrders((prev) => {
        const updated = prev.map((o) => (o.id === orderId ? nextOrder : o));
        try {
          localStorage.setItem('allen_cafe_admin_orders', JSON.stringify(updated.slice(0, 150)));
        } catch {
          // ignore
        }
        return updated;
      });
      broadcastOrderSync(nextOrder);
    }
    try {
      await apiFetch(`/api/admin/payments/${orderId}/cash-on-table`, { method: 'POST' });
      notify('Marked as Cash on Table (awaiting collection)');
      if (!isEphemeral) pollLiveQueue();
    } catch (err: any) {
      if (err.status === 404 && isEphemeral) {
        notify('Marked Cash on Table locally (connect Supabase/Render for permanent cross-device sync).');
      } else {
        notify(err.message || 'Could not update payment status');
      }
    } finally {
      setBusyOrderId(null);
    }
  };

  const markCashPaid = async (orderId: string) => {
    setBusyOrderId(orderId);
    const currentOrder = orders.find((o) => o.id === orderId);
    const nextOrder = currentOrder
      ? { ...currentOrder, paymentStatus: 'paid' as Order['paymentStatus'], updatedAt: new Date().toISOString() }
      : null;
    if (nextOrder) {
      setOrders((prev) => {
        const updated = prev.map((o) => (o.id === orderId ? nextOrder : o));
        try {
          localStorage.setItem('allen_cafe_admin_orders', JSON.stringify(updated.slice(0, 150)));
        } catch {
          // ignore
        }
        return updated;
      });
      broadcastOrderSync(nextOrder);
    }
    try {
      await apiFetch(`/api/admin/payments/${orderId}/mark-cash-paid`, { method: 'POST' });
      notify('Cash payment confirmed & receipt updated!');
      if (!isEphemeral) loadAll();
    } catch (err: any) {
      if (err.status === 404 && isEphemeral) {
        notify('Marked Cash Paid locally (connect Supabase/Render for permanent cross-device sync).');
      } else {
        notify(err.message || 'Could not confirm cash payment');
      }
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleUploadImage = async (file: File) => {
    const fd = new FormData();
    fd.append('image', file);
    const res = await apiFetch('/api/admin/upload', { method: 'POST', body: fd });
    setFormState((s) => ({ ...s, imageUrl: res.imageUrl }));
    notify('Dish image uploaded!');
  };

  const saveMenuItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      ...formState,
      priceInr: Number(formState.priceInr),
      prepMinutes: Number(formState.prepMinutes),
      badge: formState.badge || null,
    };
    if (editingItem) {
      await apiFetch(`/api/admin/menu/${editingItem.id}`, { method: 'PATCH', body: JSON.stringify(payload) });
      notify('Menu item updated!');
    } else {
      await apiFetch('/api/admin/menu', { method: 'POST', body: JSON.stringify(payload) });
      notify('New menu item added!');
    }
    setShowMenuForm(false);
    setEditingItem(null);
    loadAll();
  };

  const toggleAvailability = async (item: MenuItem) => {
    await apiFetch(`/api/admin/menu/${item.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isAvailable: !item.isAvailable }),
    });
    loadAll();
  };

  const deleteMenuItem = async (id: string) => {
    await apiFetch(`/api/admin/menu/${id}`, { method: 'DELETE' });
    notify('Menu item removed.');
    loadAll();
  };

  const addTable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTableLabel.trim()) return;
    await apiFetch('/api/admin/tables', {
      method: 'POST',
      body: JSON.stringify({ label: newTableLabel, zone: newTableZone, capacity: Number(newTableCapacity) }),
    });
    setNewTableLabel('');
    notify('New table & signed QR created!');
    loadAll();
  };

  const deleteTable = async (id: string) => {
    await apiFetch(`/api/admin/tables/${id}`, { method: 'DELETE' });
    notify('Table removed.');
    loadAll();
  };

  const completeWaiterReq = async (id: string) => {
    await apiFetch(`/api/admin/waiter-requests/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'completed' }),
    });
    notify('Waiter request marked completed.');
    loadAll();
  };

  const toggleReview = async (rev: CustomerReview) => {
    await apiFetch(`/api/admin/reviews/${rev.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isApproved: !rev.isApproved }),
    });
    notify(rev.isApproved ? 'Review hidden from homepage.' : 'Review approved for homepage!');
    loadAll();
  };

  const openQrPreview = async (t: AdminTable) => {
    const res = await apiFetch(`/api/qr/${t.code}`);
    setQrModal({ label: t.label, code: t.code, url: res.url, dataUrl: res.dataUrl });
  };

  // ============================================================================
  // LOGIN VIEW
  // ============================================================================
  if (!token) {
    return (
      <div className="min-h-screen bg-espresso-900 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-cream-50 rounded-[28px] p-7 sm:p-8 shadow-2xl space-y-6">
          <div className="flex flex-col items-center text-center">
            <AllenCafeLogo variant="dark" />
            <h1 className="font-display font-bold text-2xl text-espresso-900 mt-5">
              Staff & Admin Portal
            </h1>
            <p className="text-xs text-espresso-600 mt-1">
              Authorized Allen Cafe management only
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-espresso-800 mb-1">Staff Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-cream-300 bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-caramel-500/40"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-espresso-800 mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
                className="w-full rounded-xl border border-cream-300 bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-caramel-500/40"
              />
            </div>
            {loginErr && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                {loginErr}
              </div>
            )}
            <button
              type="submit"
              className="w-full h-11 rounded-full bg-espresso-900 hover:bg-caramel-500 text-cream-50 font-bold text-sm transition-colors"
            >
              Sign In to Dashboard
            </button>
          </form>

          <div className="p-3.5 rounded-2xl bg-cream-200/70 text-[11px] text-espresso-700 space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-forest-700" /> Default Seed Credentials (.env overridable)
            </div>
            <div className="font-mono">admin@allencafe.in / AllenCafe@2026</div>
            <div className="font-mono">kitchen@allencafe.in / Kitchen@2026</div>
          </div>

          <button
            type="button"
            onClick={onExit}
            className="w-full text-xs font-bold text-espresso-600 hover:text-caramel-600 inline-flex items-center justify-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Allen Cafe Website
          </button>
        </div>
      </div>
    );
  }

  // ============================================================================
  // DASHBOARD VIEW
  // ============================================================================
  // Compute live sidebar badge counts directly from stable merged state (no cold-start flicker!)
  const livePendingCount = orders.filter((o) => o.status === 'received').length;
  const livePreparingCount = orders.filter((o) => o.status === 'accepted' || o.status === 'preparing').length;
  const liveWaiterCount = waiterReqs.filter((w) => w.status === 'pending').length;

  const NAV_ITEMS: { id: Tab; label: string; icon: any; badge?: number }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'orders', label: 'Orders', icon: ClipboardList, badge: livePendingCount + livePreparingCount },
    { id: 'menu', label: 'Menu', icon: UtensilsCrossed },
    { id: 'tables', label: 'Tables & QR', icon: QrCode },
    { id: 'payments', label: 'Payments', icon: CreditCard },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'waiter', label: 'Waiter Queue', icon: BellRing, badge: liveWaiterCount },
    { id: 'reviews', label: 'Reviews', icon: MessageSquare },
    { id: 'settings', label: 'Integrations', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-cream-100 flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="no-print lg:w-64 bg-espresso-900 text-cream-50 flex flex-col shrink-0">
        <div className="p-5 border-b border-cream-100/10 flex items-center justify-between lg:block">
          <AllenCafeLogo variant="light" compact />
          <div className="text-[11px] text-cream-300 mt-1.5 hidden lg:block">
            {user?.name} • <span className="uppercase text-caramel-400 font-bold">{user?.role}</span>
          </div>
          <button type="button" onClick={onExit} className="lg:hidden text-xs font-bold text-caramel-400">
            Storefront →
          </button>
        </div>

        <nav className="flex lg:flex-col gap-1 p-3 overflow-x-auto no-scrollbar lg:flex-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl text-xs font-bold whitespace-nowrap transition ${
                  active
                    ? 'bg-caramel-500 text-white shadow-md'
                    : 'text-cream-300 hover:bg-espresso-800 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </span>
                {item.badge ? (
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${active ? 'bg-white text-caramel-600' : 'bg-caramel-500 text-white'}`}>
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-cream-100/10 hidden lg:flex flex-col gap-2">
          <button
            type="button"
            onClick={onExit}
            className="w-full px-3.5 py-2 rounded-xl bg-espresso-800 hover:bg-espresso-700 text-xs font-bold text-cream-100 flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" /> View Customer Site
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full px-3.5 py-2 rounded-xl text-xs font-bold text-rose-300 hover:bg-rose-950/40 flex items-center gap-2"
          >
            <LogOut className="w-4 h-4" /> Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 overflow-x-hidden">
        {toast && (
          <div className="fixed top-4 right-4 z-50 px-5 py-3 rounded-2xl bg-espresso-900 text-cream-50 text-xs font-bold shadow-2xl border border-caramel-400/50 flex items-center gap-2">
            <BellRing className="w-4 h-4 text-caramel-400" />
            {toast}
          </div>
        )}

        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-espresso-900 capitalize">
              {tab === 'tables' ? 'Table & QR Management' : tab === 'waiter' ? 'Waiter Request Queue' : tab}
            </h1>
            <p className="text-xs text-espresso-600">Real-time kitchen & operations control panel</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {/* GO LIVE / CLOSE RESTAURANT CONTROL */}
            <button
              type="button"
              onClick={() => toggleRestaurantLive(!restaurantOpen, false)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11px] font-extrabold border shadow-sm transition ${
                restaurantOpen
                  ? 'bg-forest-800 text-cream-50 border-forest-900 hover:bg-forest-700'
                  : 'bg-rose-600 text-white border-rose-700 hover:bg-rose-500'
              }`}
              title="Open or close restaurant for incoming customer orders"
            >
              <span className={`w-2 h-2 rounded-full ${restaurantOpen ? 'bg-emerald-400 animate-pulse' : 'bg-white'}`} />
              {restaurantOpen ? 'RESTAURANT LIVE' : 'RESTAURANT CLOSED'}
            </button>
            {user?.role === 'admin' && (
              <button
                type="button"
                onClick={() => toggleRestaurantLive(true, true)}
                className="px-3 py-1.5 rounded-full bg-caramel-500 hover:bg-caramel-600 text-white text-[11px] font-extrabold shadow-sm transition"
                title="Clear demo orders and start live service fresh at #AC-001"
              >
                Go Live Fresh (#001)
              </button>
            )}
            <button
              type="button"
              onClick={() => setAutoSync((s) => !s)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-extrabold border transition ${
                autoSync
                  ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                  : 'bg-amber-100 text-amber-900 border-amber-300'
              }`}
              title="Toggle automatic background polling"
            >
              <span className={`w-2 h-2 rounded-full ${autoSync ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
              {autoSync ? 'AUTO-SYNC ON' : 'MANUAL SYNC'}
              {lastSyncedAt ? ` • ${new Date(lastSyncedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}` : ''}
            </button>
            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              className={`px-3 py-2 rounded-full border text-xs font-bold inline-flex items-center gap-1.5 transition ${
                soundEnabled ? 'bg-espresso-900 text-cream-50 border-espresso-900' : 'bg-white text-espresso-600 border-cream-300'
              }`}
              title="Toggle new order & waiter sound alerts"
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-caramel-400" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{soundEnabled ? 'Alert On' : 'Muted'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                pollLiveQueue();
                loadAll();
              }}
              className="px-4 py-2 rounded-full bg-white border border-cream-300 text-xs font-bold inline-flex items-center gap-1.5 hover:border-caramel-400"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Sync
            </button>
          </div>
        </div>

        {/* Honest Storage Warning Banner when running on Vercel ephemeral /tmp without Supabase */}
        {isEphemeral && (
          <div className="no-print p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 text-xs flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-extrabold">Shared Database Not Connected (Why Orders May Fluctuate on Vercel)</div>
              <p className="leading-relaxed">
                Vercel routes requests across multiple temporary serverless containers (<code className="font-mono">/tmp</code>), so auto-sync is paused to keep your screen stable and under your control.
                To get <strong>100% real-time, rock-solid syncing</strong> between customer phones and this admin dashboard, either:
                {' '}<strong>(1)</strong> Deploy this repo on <strong>Render</strong> using <code className="font-mono">render.yaml</code> and set <code className="font-mono">VITE_API_URL</code> in Vercel, or
                {' '}<strong>(2)</strong> Connect <strong>Supabase PostgreSQL</strong> (<code className="font-mono">supabase/schema.sql</code>).
              </p>
            </div>
          </div>
        )}

        {/* OVERVIEW TAB */}
        {tab === 'overview' && kpis && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: 'Orders Today', value: kpis.totalOrdersToday, sub: `${kpis.totalOrdersAll} total` },
                { label: 'Pending / Preparing', value: `${kpis.pendingOrders} / ${kpis.preparingOrders}`, sub: 'Active kitchen load' },
                { label: 'Today Revenue', value: formatINR(kpis.todaysRevenue), sub: `${formatINR(kpis.totalRevenue)} all-time` },
                { label: 'Active Tables', value: `${kpis.activeTables} / ${kpis.totalTables}`, sub: `${kpis.pendingWaiterRequests} waiter alerts` },
              ].map((card) => (
                <div key={card.label} className="bg-white rounded-3xl p-5 border border-cream-300 shadow-card">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-espresso-500">{card.label}</div>
                  <div className="font-display font-extrabold text-2xl sm:text-3xl text-espresso-900 mt-1">{card.value}</div>
                  <div className="text-xs text-caramel-600 font-semibold mt-1">{card.sub}</div>
                </div>
              ))}
            </div>

            <div className="grid lg:grid-cols-2 gap-5">
              <div className="bg-white rounded-3xl p-5 border border-cream-300 shadow-card">
                <h3 className="font-bold text-sm text-espresso-900 mb-4">Weekly Revenue (₹)</h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={charts.dailyRevenue}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E8DDD0" />
                      <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Area type="monotone" dataKey="revenue" stroke="#C86428" fill="#FCECE2" strokeWidth={2.5} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white rounded-3xl p-5 border border-cream-300 shadow-card">
                <h3 className="font-bold text-sm text-espresso-900 mb-4">Most Popular Dishes</h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={charts.topItems} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#E8DDD0" />
                      <XAxis type="number" tick={{ fontSize: 11 }} />
                      <YAxis dataKey="name" type="category" width={130} tick={{ fontSize: 10 }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#1D3A2B" radius={[0, 8, 8, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ORDERS TAB — ONE-WAY AUTO-ADVANCE PIPELINE */}
        {tab === 'orders' && (() => {
          void tick; // keep elapsed timer fresh
          const toAccept = orders.filter((o) => o.status === 'received');
          const preparing = orders.filter((o) => o.status === 'accepted' || o.status === 'preparing');
          const ready = orders.filter((o) => o.status === 'ready');
          const completed = orders.filter((o) => o.status === 'served' || o.status === 'rejected');

          const stageTabs: { id: OrderStageFilter; label: string; count: number; dot: string }[] = [
            { id: 'to_accept', label: 'To Accept', count: toAccept.length, dot: 'bg-rose-500' },
            { id: 'preparing', label: 'Preparing', count: preparing.length, dot: 'bg-caramel-500' },
            { id: 'ready', label: 'Ready to Serve', count: ready.length, dot: 'bg-emerald-500' },
            { id: 'completed', label: 'Completed', count: completed.length, dot: 'bg-espresso-400' },
            { id: 'all', label: 'All Orders', count: orders.length, dot: 'bg-espresso-900' },
          ];

          const visibleOrders =
            orderFilter === 'to_accept'
              ? toAccept
              : orderFilter === 'preparing'
              ? preparing
              : orderFilter === 'ready'
              ? ready
              : orderFilter === 'completed'
              ? completed
              : orders;

          return (
            <div className="space-y-4">
              {/* Stage Pipeline Bar + Live Serial Counter */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                <div className="flex gap-2 overflow-x-auto no-scrollbar">
                  {stageTabs.map((st) => {
                    const active = orderFilter === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setOrderFilter(st.id)}
                        className={`px-4 py-2.5 rounded-2xl text-xs font-extrabold whitespace-nowrap inline-flex items-center gap-2 border transition shadow-sm ${
                          active
                            ? 'bg-espresso-900 text-cream-50 border-espresso-900 scale-[1.01]'
                            : 'bg-white text-espresso-800 border-cream-300 hover:border-caramel-400'
                        }`}
                      >
                        <span className={`w-2 h-2 rounded-full ${st.dot}`} />
                        <span>{st.label}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                            active ? 'bg-caramel-500 text-white' : 'bg-cream-200 text-espresso-900'
                          }`}
                        >
                          {st.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2">
                  <span className="px-3 py-2 rounded-xl bg-white border border-cream-300 text-[11px] font-bold text-espresso-700">
                    Next Order: <strong className="text-caramel-600">#AC-{String(nextOrderSeq).padStart(3, '0')}</strong>
                  </span>
                  {user?.role === 'admin' && (
                    <button
                      type="button"
                      onClick={async () => {
                        if (!window.confirm('Reset today’s live order serial counter back to #AC-001?')) return;
                        try {
                          const r = await apiFetch('/api/admin/orders/reset-counter', { method: 'POST' });
                          setNextOrderSeq(r.nextOrderSeq || 1);
                          notify(r.message);
                        } catch (e: any) {
                          notify(e.message || 'Could not reset counter');
                        }
                      }}
                      className="px-3 py-2 rounded-xl bg-espresso-900 hover:bg-caramel-500 text-cream-50 text-[11px] font-bold transition"
                    >
                      Reset to #001
                    </button>
                  )}
                </div>
              </div>

              {visibleOrders.length === 0 ? (
                <div className="bg-white rounded-3xl p-10 text-center border border-cream-300 space-y-2">
                  <CheckCircle2 className="w-10 h-10 mx-auto text-emerald-500" />
                  <div className="font-display font-bold text-lg text-espresso-900">
                    {orderFilter === 'to_accept'
                      ? 'All caught up — no orders waiting to accept!'
                      : `No orders in "${stageTabs.find((s) => s.id === orderFilter)?.label}"`}
                  </div>
                  <p className="text-xs text-espresso-500">
                    New table orders appear here automatically (synced every 5s + live socket).
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                  {visibleOrders.map((order) => {
                    const mins = getElapsedMinutes(order.createdAt);
                    const isLate = !['served', 'rejected'].includes(order.status) && mins >= 15;
                    const isBusy = busyOrderId === order.id;

                    return (
                      <div
                        key={order.id}
                        className={`bg-white rounded-3xl p-4 sm:p-5 border-2 shadow-card flex flex-col gap-3 transition ${
                          order.status === 'received'
                            ? 'border-rose-300'
                            : order.status === 'preparing' || order.status === 'accepted'
                            ? 'border-caramel-300'
                            : order.status === 'ready'
                            ? 'border-emerald-400'
                            : 'border-cream-200'
                        }`}
                      >
                        {/* Header row */}
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-extrabold text-lg text-espresso-900">#{order.orderNumber}</span>
                              <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-espresso-900 text-cream-50">
                                {order.tableLabel}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                                  order.status === 'received'
                                    ? 'bg-rose-100 text-rose-700'
                                    : order.status === 'preparing' || order.status === 'accepted'
                                    ? 'bg-caramel-100 text-caramel-700'
                                    : order.status === 'ready'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-cream-200 text-espresso-700'
                                }`}
                              >
                                {order.status === 'received' ? 'New' : order.status}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                                  order.paymentStatus === 'paid'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : order.paymentStatus === 'cash_pending'
                                    ? 'bg-amber-100 text-amber-900'
                                    : 'bg-rose-100 text-rose-800'
                                }`}
                              >
                                {order.paymentStatus === 'cash_pending' ? 'Cash on Table' : order.paymentStatus}
                              </span>
                            </div>
                            <div className="text-xs text-espresso-500 mt-1 flex flex-wrap items-center gap-2">
                              <span className={`inline-flex items-center gap-1 font-bold ${isLate ? 'text-rose-600' : 'text-espresso-600'}`}>
                                <Clock className="w-3 h-3" /> {mins}m ago {isLate ? '• URGENT' : ''}
                              </span>
                              <span>• Total <strong className="text-espresso-900">{formatINR(order.totalInr)}</strong></span>
                            </div>
                          </div>
                        </div>

                        {/* Items */}
                        <div className="bg-cream-50 rounded-2xl p-3 space-y-1.5 text-xs flex-1">
                          {order.items.map((li, i) => (
                            <div key={i} className="flex justify-between gap-2">
                              <span>
                                <strong className="text-espresso-900">{li.quantity}×</strong> {li.name}
                                {li.notes ? <span className="text-caramel-600 italic"> (“{li.notes}”)</span> : ''}
                              </span>
                              <span className="font-semibold shrink-0">{formatINR(li.lineTotalInr)}</span>
                            </div>
                          ))}
                          {order.specialInstructions && (
                            <div className="pt-1.5 border-t border-cream-200 text-caramel-600 font-bold">
                              Kitchen Note: {order.specialInstructions}
                            </div>
                          )}
                        </div>

                        {/* One-Way Next Step Actions + Cash on Table */}
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {order.status === 'received' && (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  updateOrderStatus(
                                    order.id,
                                    'preparing',
                                    `Order #${order.orderNumber} accepted & moved to Preparing!`
                                  )
                                }
                                className="flex-1 min-w-[180px] py-2.5 px-4 rounded-2xl bg-forest-800 hover:bg-forest-700 disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm transition active:scale-95"
                              >
                                <Flame className="w-4 h-4 text-amber-300" />
                                Accept → Preparing
                                <ArrowRight className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => updateOrderStatus(order.id, 'rejected', `Order #${order.orderNumber} rejected.`)}
                                className="py-2.5 px-3.5 rounded-2xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold inline-flex items-center gap-1"
                              >
                                <XCircle className="w-4 h-4" /> Reject
                              </button>
                            </>
                          )}

                          {(order.status === 'accepted' || order.status === 'preparing') && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => updateOrderStatus(order.id, 'ready', `Order #${order.orderNumber} is Ready to Serve!`)}
                              className="flex-1 min-w-[160px] py-2.5 px-4 rounded-2xl bg-caramel-500 hover:bg-caramel-600 disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm transition active:scale-95"
                            >
                              <BellRing className="w-4 h-4" /> Mark Ready to Serve
                            </button>
                          )}

                          {order.status === 'ready' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => updateOrderStatus(order.id, 'served', `Order #${order.orderNumber} Served at ${order.tableLabel}!`)}
                              className="flex-1 min-w-[160px] py-2.5 px-4 rounded-2xl bg-emerald-700 hover:bg-emerald-600 disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm transition active:scale-95"
                            >
                              <Check className="w-4 h-4" /> Mark Served
                            </button>
                          )}

                          {order.paymentStatus !== 'paid' && order.status !== 'rejected' && (
                            <>
                              {order.paymentStatus !== 'cash_pending' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => markCashOnTable(order.id)}
                                  className="py-2.5 px-3.5 rounded-2xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-extrabold inline-flex items-center gap-1.5 transition"
                                >
                                  <Banknote className="w-4 h-4" /> Cash on Table
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => markCashPaid(order.id)}
                                className="py-2.5 px-3.5 rounded-2xl bg-espresso-900 hover:bg-forest-800 text-cream-50 text-xs font-extrabold inline-flex items-center gap-1.5 transition"
                              >
                                <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Cash Paid
                              </button>
                            </>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              downloadOrderBill(
                                order,
                                payments.find((p) => p.orderId === order.id)
                              )
                            }
                            className="py-2.5 px-3.5 rounded-2xl bg-cream-200 hover:bg-cream-300 text-espresso-900 text-xs font-extrabold inline-flex items-center gap-1.5 transition"
                          >
                            <Download className="w-4 h-4" /> Bill
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}

        {/* MENU TAB */}
        {tab === 'menu' && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setEditingItem(null);
                  setFormState({
                    name: '',
                    description: '',
                    priceInr: '249',
                    categoryId: categories[0]?.id || 'cat_pizza',
                    imageUrl: '/images/pizza-margherita.png',
                    isVeg: true,
                    isAvailable: true,
                    badge: '',
                    prepMinutes: '15',
                  });
                  setShowMenuForm(true);
                }}
                className="px-5 py-2.5 rounded-full bg-caramel-500 text-white font-bold text-xs inline-flex items-center gap-1.5 shadow-md"
              >
                <Plus className="w-4 h-4" /> Add New Dish
              </button>
            </div>

            {showMenuForm && (
              <form onSubmit={saveMenuItem} className="bg-white rounded-3xl p-5 border border-cream-300 shadow-card grid sm:grid-cols-2 gap-3.5">
                <input required placeholder="Dish name" value={formState.name} onChange={(e) => setFormState({ ...formState, name: e.target.value })} className="rounded-xl border border-cream-300 px-3 py-2 text-sm" />
                <select value={formState.categoryId} onChange={(e) => setFormState({ ...formState, categoryId: e.target.value })} className="rounded-xl border border-cream-300 px-3 py-2 text-sm">
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <input required type="number" min="0" placeholder="Price (₹)" value={formState.priceInr} onChange={(e) => setFormState({ ...formState, priceInr: e.target.value })} className="rounded-xl border border-cream-300 px-3 py-2 text-sm" />
                <input placeholder="Badge (BESTSELLER / POPULAR / NEW)" value={formState.badge} onChange={(e) => setFormState({ ...formState, badge: e.target.value })} className="rounded-xl border border-cream-300 px-3 py-2 text-sm" />
                <textarea rows={2} placeholder="Short description" value={formState.description} onChange={(e) => setFormState({ ...formState, description: e.target.value })} className="sm:col-span-2 rounded-xl border border-cream-300 px-3 py-2 text-sm" />
                <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
                  <input placeholder="Image URL" value={formState.imageUrl} onChange={(e) => setFormState({ ...formState, imageUrl: e.target.value })} className="flex-1 rounded-xl border border-cream-300 px-3 py-2 text-sm" />
                  <label className="px-4 py-2 rounded-xl bg-cream-200 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5" /> Upload Photo
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && handleUploadImage(e.target.files[0])} />
                  </label>
                </div>
                <label className="flex items-center gap-2 text-xs font-bold">
                  <input type="checkbox" checked={formState.isVeg} onChange={(e) => setFormState({ ...formState, isVeg: e.target.checked })} />
                  Vegetarian Dish
                </label>
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setShowMenuForm(false)} className="px-4 py-2 rounded-full bg-cream-200 text-xs font-bold">Cancel</button>
                  <button type="submit" className="px-5 py-2 rounded-full bg-espresso-900 text-white text-xs font-bold">Save Dish</button>
                </div>
              </form>
            )}

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {menuItems.map((item) => (
                <div key={item.id} className="bg-white rounded-3xl border border-cream-300 p-3.5 flex gap-3 shadow-sm">
                  <img src={item.imageUrl} alt={item.name} className="w-20 h-20 rounded-2xl object-cover shrink-0 bg-cream-100" />
                  <div className="flex-1 min-w-0">
                    <div className="font-bold text-sm truncate">{item.name}</div>
                    <div className="text-xs text-espresso-500">{item.categoryName} • {formatINR(item.priceInr)}</div>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      <button
                        type="button"
                        onClick={() => toggleAvailability(item)}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${item.isAvailable ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}
                      >
                        {item.isAvailable ? 'Available' : 'Sold Out'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingItem(item);
                          setFormState({
                            name: item.name,
                            description: item.description,
                            priceInr: String(item.priceInr),
                            categoryId: item.categoryId,
                            imageUrl: item.imageUrl,
                            isVeg: item.isVeg,
                            isAvailable: item.isAvailable,
                            badge: item.badge || '',
                            prepMinutes: String(item.prepMinutes),
                          });
                          setShowMenuForm(true);
                        }}
                        className="px-2.5 py-1 rounded-full bg-cream-200 text-[10px] font-bold"
                      >
                        Edit
                      </button>
                      <button type="button" onClick={() => deleteMenuItem(item.id)} className="p-1 text-rose-600 hover:bg-rose-50 rounded-full">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TABLES & QR TAB */}
        {tab === 'tables' && (
          <div className="space-y-5">
            <form onSubmit={addTable} className="no-print bg-white rounded-3xl p-4 border border-cream-300 flex flex-wrap gap-3 items-center">
              <input placeholder="Table Label (e.g., Table 11)" value={newTableLabel} onChange={(e) => setNewTableLabel(e.target.value)} className="rounded-xl border border-cream-300 px-3 py-2 text-sm flex-1 min-w-[160px]" />
              <input placeholder="Zone" value={newTableZone} onChange={(e) => setNewTableZone(e.target.value)} className="rounded-xl border border-cream-300 px-3 py-2 text-sm w-36" />
              <input type="number" min="1" max="20" value={newTableCapacity} onChange={(e) => setNewTableCapacity(e.target.value)} className="rounded-xl border border-cream-300 px-3 py-2 text-sm w-20" />
              <button type="submit" className="px-5 py-2 rounded-full bg-espresso-900 text-white text-xs font-bold inline-flex items-center gap-1.5">
                <Plus className="w-4 h-4" /> Add Table
              </button>
              <button type="button" onClick={() => window.print()} className="px-4 py-2 rounded-full bg-cream-200 text-espresso-900 text-xs font-bold inline-flex items-center gap-1.5">
                <Printer className="w-4 h-4" /> Print QRs
              </button>
            </form>

            {qrModal && (
              <div className="bg-white rounded-3xl p-6 border border-cream-300 shadow-card flex flex-col sm:flex-row items-center gap-6">
                <img src={qrModal.dataUrl} alt={qrModal.label} className="w-44 h-44 rounded-2xl border p-2 bg-cream-50" />
                <div className="space-y-2 flex-1">
                  <div className="text-xs font-bold text-caramel-600 uppercase">Signed QR Ready for Print</div>
                  <h3 className="font-display font-bold text-2xl">{qrModal.label}</h3>
                  <p className="text-xs font-mono bg-cream-100 px-3 py-2 rounded-xl break-all">{qrModal.url}</p>
                  <div className="flex gap-2">
                    <a href={`/api/qr/${qrModal.code}?format=png`} download={`allen-cafe-${qrModal.code}.png`} className="px-4 py-2 rounded-full bg-espresso-900 text-white text-xs font-bold inline-flex items-center gap-1.5">
                      <Download className="w-3.5 h-3.5" /> Download PNG
                    </a>
                    <button type="button" onClick={() => setQrModal(null)} className="px-4 py-2 rounded-full bg-cream-200 text-xs font-bold">Close</button>
                  </div>
                </div>
              </div>
            )}

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {tables.map((t) => (
                <div key={t.id} className="bg-white rounded-3xl p-4 border border-cream-300 shadow-sm space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-extrabold text-lg text-espresso-900">{t.label}</div>
                      <div className="text-xs text-espresso-500">{t.zone} • {t.capacity} seats</div>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-cream-200">
                      {t.activeOrderCount} active
                    </span>
                  </div>
                  <div className="flex gap-2 no-print">
                    <button type="button" onClick={() => openQrPreview(t)} className="flex-1 py-2 rounded-xl bg-espresso-900 text-cream-50 text-xs font-bold inline-flex items-center justify-center gap-1.5">
                      <QrCode className="w-3.5 h-3.5" /> Show QR
                    </button>
                    <button type="button" onClick={() => deleteTable(t.id)} className="p-2 rounded-xl bg-rose-50 text-rose-600">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* PAYMENTS TAB */}
        {tab === 'payments' && (
          <div className="bg-white rounded-3xl border border-cream-300 shadow-card overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-cream-100 text-espresso-700 uppercase">
                <tr>
                  <th className="p-3.5">Txn Ref</th>
                  <th className="p-3.5">Order</th>
                  <th className="p-3.5">Table</th>
                  <th className="p-3.5">Method</th>
                  <th className="p-3.5">Amount</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Verified</th>
                  <th className="p-3.5 text-right">Bill</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-200">
                {payments.map((p) => {
                  const matchedOrder = orders.find((o) => o.id === p.orderId);
                  return (
                    <tr key={p.id}>
                      <td className="p-3.5 font-mono font-bold">{p.transactionRef}</td>
                      <td className="p-3.5 font-bold">#{p.orderNumber}</td>
                      <td className="p-3.5">{p.tableLabel}</td>
                      <td className="p-3.5 uppercase">{p.method}</td>
                      <td className="p-3.5 font-bold">{formatINR(p.amountInr)}</td>
                      <td className="p-3.5">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${p.status === 'paid' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                          {p.status}
                        </span>
                      </td>
                      <td className="p-3.5">{p.verifiedServerSide ? 'Yes' : 'Pending'}</td>
                      <td className="p-3.5 text-right">
                        {matchedOrder ? (
                          <button
                            type="button"
                            onClick={() => downloadOrderBill(matchedOrder, p)}
                            className="px-3 py-1.5 rounded-full bg-cream-200 hover:bg-cream-300 text-espresso-900 text-[10px] font-extrabold inline-flex items-center gap-1"
                          >
                            <Download className="w-3 h-3" /> Download
                          </button>
                        ) : (
                          <span className="text-espresso-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* ANALYTICS TAB */}
        {tab === 'analytics' && (
          <div className="grid lg:grid-cols-2 gap-5">
            <div className="bg-white rounded-3xl p-5 border border-cream-300 shadow-card">
              <h3 className="font-bold text-sm mb-4">Daily Order Volume</h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={charts.dailyRevenue}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8DDD0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="orders" fill="#C86428" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="bg-white rounded-3xl p-5 border border-cream-300 shadow-card">
              <h3 className="font-bold text-sm mb-4">Revenue by Top Dish (₹)</h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={charts.topItems}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8DDD0" />
                    <XAxis dataKey="name" tick={{ fontSize: 9 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="revenue" fill="#24150E" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {/* WAITER REQUESTS TAB */}
        {tab === 'waiter' && (
          <div className="space-y-3">
            {waiterReqs.length === 0 ? (
              <div className="bg-white rounded-3xl p-10 text-center text-sm text-espresso-500 border border-cream-300">
                No waiter requests yet. Tables can tap “Call Waiter” anytime.
              </div>
            ) : (
              waiterReqs.map((w) => (
                <div key={w.id} className="bg-white rounded-2xl p-4 border border-cream-300 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-extrabold text-sm">
                      {w.tableLabel} — <span className="uppercase text-caramel-600">{w.requestType}</span>
                    </div>
                    <div className="text-xs text-espresso-500">{timeAgo(w.createdAt)}</div>
                  </div>
                  {w.status === 'completed' ? (
                    <span className="text-xs font-bold text-emerald-700 inline-flex items-center gap-1">
                      <CheckCircle2 className="w-4 h-4" /> Completed
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => completeWaiterReq(w.id)}
                      className="px-4 py-2 rounded-full bg-espresso-900 text-white text-xs font-bold hover:bg-caramel-500"
                    >
                      Mark Completed
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* REVIEWS TAB */}
        {tab === 'reviews' && (
          <div className="grid md:grid-cols-2 gap-4">
            {reviews.map((rev) => (
              <div key={rev.id} className="bg-white rounded-3xl p-5 border border-cream-300 shadow-sm space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="font-bold text-sm">{rev.guestName} ({rev.overallRating}★)</div>
                  <button
                    type="button"
                    onClick={() => toggleReview(rev)}
                    className={`px-3 py-1 rounded-full text-[10px] font-bold ${rev.isApproved ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}
                  >
                    {rev.isApproved ? 'Published on Site' : 'Pending Approval'}
                  </button>
                </div>
                <p className="text-xs text-espresso-700">“{rev.comment}”</p>
              </div>
            ))}
          </div>
        )}

        {/* INTEGRATIONS STATUS TAB */}
        {tab === 'settings' && integrations && (
          <div className="grid md:grid-cols-2 gap-4">
            <div className="bg-white rounded-3xl p-5 border border-cream-300 space-y-2">
              <div className="flex items-center gap-2 font-bold text-sm">
                {integrations.payments.configured ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-amber-600" />
                )}
                Razorpay Payment Gateway
              </div>
              <p className="text-xs text-espresso-600">
                Status: <strong>{integrations.payments.configured ? 'Live Configured' : 'Needs .env Credentials'}</strong>
              </p>
              {integrations.payments.missingEnv.length > 0 && (
                <div className="text-xs font-mono bg-amber-50 border border-amber-200 p-3 rounded-xl">
                  Missing: {integrations.payments.missingEnv.join(', ')}
                </div>
              )}
              <p className="text-[11px] text-espresso-500">
                Cash at Counter is fully active and requires staff confirmation before marking Paid.
              </p>
            </div>

            <div className="bg-white rounded-3xl p-5 border border-cream-300 space-y-2">
              <div className="flex items-center gap-2 font-bold text-sm">
                <ShieldCheck className="w-5 h-5 text-forest-700" />
                Database & Real-time Engine
              </div>
              <p className="text-xs text-espresso-600">
                Active DB: <strong>{integrations.database.mode}</strong>
              </p>
              <p className="text-xs text-espresso-600">
                Supabase PostgreSQL schema ready at <code className="font-mono">{integrations.database.schemaPath}</code>.
              </p>
              <p className="text-xs text-espresso-600">
                Realtime Transport: <strong>Socket.IO ({integrations.realtime.status})</strong>
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
