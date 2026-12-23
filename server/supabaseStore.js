import crypto from 'node:crypto';

// Lightweight Supabase PostgREST persistence for orders (zero extra dependencies)
function getSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !key) return null;
  return { url, key };
}

// Deterministic valid UUID from any string ID (e.g. 'ord_abc' or 'tbl_06')
export function toUuid(str) {
  if (!str) return crypto.randomUUID();
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str)) {
    return str;
  }
  const h = crypto.createHash('sha256').update(String(str)).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

async function sbFetch(path, options = {}) {
  const cfg = getSupabaseConfig();
  if (!cfg) return null;
  const resp = await fetch(`${cfg.url}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: cfg.key,
      Authorization: `Bearer ${cfg.key}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  if (!resp.ok) {
    const txt = await resp.text().catch(() => '');
    throw new Error(`Supabase ${resp.status}: ${txt.slice(0, 160)}`);
  }
  const text = await resp.text();
  return text ? JSON.parse(text) : null;
}

export async function sbUpsertOrder(order, table) {
  try {
    const tableUuid = toUuid(order.tableId);
    if (table) {
      await sbFetch('restaurant_tables', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({
          id: tableUuid,
          code: table.code,
          label: table.label,
          capacity: table.capacity || 4,
          zone: table.zone || 'Main Hall',
          is_active: true,
        }),
      });
    }
    await sbFetch('orders', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({
        id: toUuid(order.id),
        order_number: order.orderNumber,
        table_id: tableUuid,
        idempotency_key: order.idempotencyKey,
        status: order.status,
        payment_status: order.paymentStatus,
        subtotal_inr: order.subtotalInr,
        tax_percent: order.taxPercent,
        tax_inr: order.taxInr,
        total_inr: order.totalInr,
        special_instructions: order.specialInstructions || '',
        eta_minutes: order.etaMinutes || 15,
        created_at: order.createdAt,
        updated_at: order.updatedAt,
      }),
    });
  } catch (err) {
    console.error('[Supabase] sbUpsertOrder error:', err.message);
  }
}

export async function sbUpdateOrderFields(orderId, fields) {
  try {
    await sbFetch(`orders?id=eq.${encodeURIComponent(toUuid(orderId))}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({
        ...fields,
        updated_at: new Date().toISOString(),
      }),
    });
  } catch (err) {
    console.error('[Supabase] sbUpdateOrderFields error:', err.message);
  }
}

export async function sbFetchOrders(tableId = null) {
  try {
    const filter = tableId ? `table_id=eq.${encodeURIComponent(toUuid(tableId))}&` : '';
    const rows = await sbFetch(`orders?${filter}order=created_at.desc&limit=100`);
    return Array.isArray(rows) ? rows : null;
  } catch (err) {
    console.error('[Supabase] sbFetchOrders error:', err.message);
    return null;
  }
}
