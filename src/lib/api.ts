import { io, Socket } from 'socket.io-client';

const API_BASE = ((import.meta as any).env?.VITE_API_URL || '').replace(/\/$/, '');

export async function apiFetch<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('allen_cafe_admin_token');
  const headers: Record<string, string> = {
    ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers as Record<string, string>),
  };
  if (token && path.startsWith('/api/admin')) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  const resp = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });
  const text = await resp.text();
  let data: any = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = {};
  }
  if (!resp.ok) {
    const err: any = new Error(data.error || `Request failed (${resp.status})`);
    err.status = resp.status;
    err.data = data;
    throw err;
  }
  if (!text || (text.trim().startsWith('<') && path.startsWith('/api/'))) {
    const err: any = new Error('Backend API is not connected on this host.');
    err.status = 503;
    throw err;
  }
  return data as T;
}

let sharedSocket: Socket | null = null;

export function getSocket(): Socket {
  if (!sharedSocket) {
    sharedSocket = io(API_BASE || undefined, {
      autoConnect: Boolean(API_BASE) || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1',
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 3,
    });
  }
  return sharedSocket;
}

export function formatINR(value: number): string {
  return `₹${Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function timeAgo(iso: string): string {
  const diff = Math.max(0, Date.now() - new Date(iso).getTime());
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

const ORDER_STATUS_RANK: Record<string, number> = {
  received: 1,
  accepted: 2,
  preparing: 3,
  ready: 4,
  served: 5,
  rejected: 5,
};

const PAYMENT_STATUS_RANK: Record<string, number> = {
  unpaid: 1,
  cash_pending: 2,
  failed: 2,
  paid: 3,
  refunded: 4,
};

/**
 * Stable monotonic order merge: prevents orders from flickering or vanishing
 * when serverless containers return an older/cold snapshot.
 */
export function mergeOrders<T extends { id: string; status: string; paymentStatus: string; updatedAt: string; createdAt: string }>(
  current: T[],
  incoming: T[]
): T[] {
  const map = new Map<string, T>();
  for (const o of current) map.set(o.id, o);

  for (const next of incoming) {
    const prev = map.get(next.id);
    if (!prev) {
      map.set(next.id, next);
      continue;
    }
    const prevRank = ORDER_STATUS_RANK[prev.status] || 0;
    const nextRank = ORDER_STATUS_RANK[next.status] || 0;
    const prevPayRank = PAYMENT_STATUS_RANK[prev.paymentStatus] || 0;
    const nextPayRank = PAYMENT_STATUS_RANK[next.paymentStatus] || 0;
    const prevTime = new Date(prev.updatedAt || prev.createdAt).getTime();
    const nextTime = new Date(next.updatedAt || next.createdAt).getTime();

    const mergedStatus = nextRank >= prevRank ? next.status : prev.status;
    const mergedPayment = nextPayRank >= prevPayRank ? next.paymentStatus : prev.paymentStatus;
    const base = nextTime >= prevTime ? next : prev;
    map.set(next.id, {
      ...base,
      status: mergedStatus,
      paymentStatus: mergedPayment,
      updatedAt: nextTime >= prevTime ? next.updatedAt : prev.updatedAt,
    });
  }

  return Array.from(map.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

const WAITER_STATUS_RANK: Record<string, number> = {
  pending: 1,
  acknowledged: 2,
  completed: 3,
};

export function mergeWaiterRequests<T extends { id: string; status: string; createdAt: string }>(
  current: T[],
  incoming: T[]
): T[] {
  const map = new Map<string, T>();
  for (const w of current) map.set(w.id, w);
  for (const next of incoming) {
    const prev = map.get(next.id);
    if (!prev || (WAITER_STATUS_RANK[next.status] || 0) >= (WAITER_STATUS_RANK[prev.status] || 0)) {
      map.set(next.id, next);
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

// Instant cross-tab sync (updates customer tab immediately when Admin updates an order/payment in another tab)
export function broadcastOrderSync(order: { id: string; tableId?: string; tableLabel?: string; status: string; paymentStatus: string; updatedAt: string }) {
  // Persist straight into the table's localStorage cache so even unopened/reloaded customer tabs see the exact update immediately
  try {
    const tableNum = (order.tableLabel || order.tableId || '').replace(/\D+/g, '').padStart(2, '0');
    if (tableNum && tableNum !== '00') {
      const cacheKey = `allen_cafe_orders_table-${tableNum}`;
      const existingRaw = localStorage.getItem(cacheKey);
      if (existingRaw) {
        const list = JSON.parse(existingRaw);
        if (Array.isArray(list)) {
          const updatedList = list.map((o: any) => (o.id === order.id ? { ...o, ...order } : o));
          localStorage.setItem(cacheKey, JSON.stringify(updatedList));
        }
      }
    }
  } catch {
    // ignore storage errors
  }

  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel('allen_cafe_sync');
      ch.postMessage({ type: 'order:updated', order });
      ch.close();
    }
  } catch {
    // ignore unsupported browsers
  }
}

export function broadcastRestaurantStatus(status: { isOpen: boolean; mode?: string; openedAt?: string | null }) {
  try {
    localStorage.setItem('allen_cafe_live_status', JSON.stringify(status));
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel('allen_cafe_sync');
      ch.postMessage({ type: 'restaurant:status', status });
      ch.close();
    }
  } catch {
    // ignore
  }
}

export function subscribeOrderSync(
  onOrder: (order: any) => void,
  onStatus?: (status: { isOpen: boolean }) => void
): () => void {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel('allen_cafe_sync');
      ch.onmessage = (evt) => {
        if (evt.data?.type === 'order:updated' && evt.data.order) {
          onOrder(evt.data.order);
        } else if (evt.data?.type === 'restaurant:status' && evt.data.status && onStatus) {
          onStatus(evt.data.status);
        }
      };
      return () => ch.close();
    }
  } catch {
    // ignore
  }
  return () => {};
}
