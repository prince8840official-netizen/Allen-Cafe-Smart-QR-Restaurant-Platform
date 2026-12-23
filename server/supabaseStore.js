// Lightweight Supabase PostgREST persistence for orders (zero extra dependencies)
function getSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !key) return null;
  return { url, key };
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
    throw new Error(`Supabase ${resp.status}: ${txt.slice(0, 120)}`);
  }
  const text = await resp.text();
  return text ? JSON.parse(text) : null;
}

export async function sbUpsertOrder(order) {
  try {
    await sbFetch('orders', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({
        id: order.id,
        order_number: order.orderNumber,
        table_id: order.tableId,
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
  } catch {
    // Non-fatal: local JSON store remains active
  }
}

export async function sbUpdateOrderFields(orderId, fields) {
  try {
    await sbFetch(`orders?id=eq.${encodeURIComponent(orderId)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({
        ...fields,
        updated_at: new Date().toISOString(),
      }),
    });
  } catch {
    // Non-fatal
  }
}

export async function sbFetchOrders(tableId = null) {
  try {
    const filter = tableId ? `table_id=eq.${encodeURIComponent(tableId)}&` : '';
    const rows = await sbFetch(`orders?${filter}order=created_at.desc&limit=100`);
    return Array.isArray(rows) ? rows : null;
  } catch {
    return null;
  }
}
