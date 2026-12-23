import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import QRCode from 'qrcode';
import { Server as SocketIOServer } from 'socket.io';
import { z } from 'zod';
import {
  loadDb,
  getDb,
  saveDb,
  nextOrderNumber,
  resetOrderSerialCounter,
  getRestaurantStatus,
  setRestaurantStatus,
  getIntegrationStatus,
} from './db.js';
import { sbUpsertOrder, sbUpdateOrderFields, sbFetchOrders, toUuid } from './supabaseStore.js';
import {
  verifyPassword,
  signTableToken,
  verifyTableToken,
  issueAuthToken,
  verifyAuthToken,
  verifyRazorpaySignature,
  verifyRazorpayWebhookSignature,
  sanitizeText,
  generateId,
} from './security.js';
import { attachGameEngine } from './games.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.join(__dirname, '..');
const IS_SERVERLESS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const UPLOADS_DIR = IS_SERVERLESS
  ? path.join('/tmp', 'allen-cafe-uploads')
  : path.join(ROOT_DIR, 'public', 'uploads');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

loadDb();

const PORT = Number(process.env.PORT || 3001);
const GST_PERCENT = Number(process.env.CAFE_GST_PERCENT || 5);

const app = express();
const server = http.createServer(app);
const io = new SocketIOServer(server, {
  cors: { origin: true, credentials: true },
});

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  })
);
app.use(cors({ origin: true, credentials: true }));

// Raw body capture for Razorpay webhook HMAC verification
app.use(
  express.json({
    limit: '2mb',
    verify: (req, _res, buf) => {
      if (req.originalUrl === '/api/payments/webhook') {
        req.rawBody = buf.toString('utf8');
      }
    },
  })
);

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 240,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api', apiLimiter);

const orderLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  message: { error: 'Too many order attempts. Please wait a moment.' },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: { error: 'Too many login attempts. Please try again later.' },
});

// Serve uploaded menu images & public static assets
app.use('/uploads', express.static(UPLOADS_DIR));
app.use('/images', express.static(path.join(ROOT_DIR, 'public', 'images')));

// Multer image upload for admin menu management
const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '') || '.jpg';
      cb(null, `dish-${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`);
    },
  }),
  limits: { fileSize: 4 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    cb(null, allowed.includes(file.mimetype));
  },
});

// Helper: Extract base URL for QR generation
function getAppBaseUrl(req) {
  if (process.env.PUBLIC_APP_URL && !process.env.PUBLIC_APP_URL.includes('localhost')) {
    return process.env.PUBLIC_APP_URL.replace(/\/$/, '');
  }
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  if (host && !host.endsWith(':3001')) return `${proto}://${host}`;
  return process.env.PUBLIC_APP_URL || `${proto}://${host}`;
}

function getTableUrl(req, table) {
  const sig = signTableToken(table.code, table.qrVersion || 1);
  return `${getAppBaseUrl(req)}/t/${table.code}?sig=${encodeURIComponent(sig)}`;
}

// Helper: Admin Auth Middleware
function requireAdmin(roles = ['admin', 'staff', 'kitchen']) {
  return (req, res, next) => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    const payload = verifyAuthToken(token);
    if (!payload) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!roles.includes(payload.role)) {
      return res.status(403).json({ error: 'Insufficient permissions.' });
    }
    req.user = payload;
    next();
  };
}

// Socket.IO room joining for real-time order updates & admin kitchen screen
io.on('connection', (socket) => {
  socket.on('table:subscribe', ({ tableCode, sig } = {}) => {
    const db = getDb();
    const table = db.tables.find((t) => t.code === tableCode && t.isActive);
    if (table && verifyTableToken(table.code, sig, table.qrVersion || 1)) {
      socket.join(`table:${table.id}`);
    }
  });

  socket.on('admin:subscribe', ({ token } = {}) => {
    const user = verifyAuthToken(token);
    if (user) {
      socket.join('admin-room');
    }
  });
});

attachGameEngine(io);

// Waiter request cooldown map: tableId -> lastTimestamp
const waiterCooldowns = new Map();

// ==============================================================================
// PUBLIC ROUTES
// ==============================================================================

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    brand: 'ALLEN CAFE',
    restaurant: getRestaurantStatus(),
    integrations: getIntegrationStatus(),
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/status', (_req, res) => {
  res.json({ restaurant: getRestaurantStatus() });
});

app.get('/api/categories', (_req, res) => {
  const db = getDb();
  const categories = db.categories
    .filter((c) => c.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  res.json({ categories });
});

app.get('/api/menu', (req, res) => {
  const db = getDb();
  const { category, search, veg } = req.query;
  let items = [...db.menuItems];

  if (category && category !== 'all') {
    const cat = db.categories.find((c) => c.slug === category || c.id === category);
    if (cat) items = items.filter((i) => i.categoryId === cat.id);
  }
  if (veg === 'true') items = items.filter((i) => i.isVeg);
  if (veg === 'false') items = items.filter((i) => !i.isVeg);
  if (search && typeof search === 'string') {
    const q = search.toLowerCase().trim();
    items = items.filter(
      (i) => i.name.toLowerCase().includes(q) || i.description.toLowerCase().includes(q)
    );
  }

  const enriched = items.map((item) => {
    const cat = db.categories.find((c) => c.id === item.categoryId);
    return { ...item, categoryName: cat?.name || '', categorySlug: cat?.slug || '' };
  });

  res.json({ items: enriched, gstPercent: GST_PERCENT });
});

// Public table hub list (returns signed preview links strictly for QR demo/scanner showcase)
app.get('/api/tables/public', (req, res) => {
  const db = getDb();
  const tables = db.tables
    .filter((t) => t.isActive)
    .map((t) => ({
      id: t.id,
      code: t.code,
      label: t.label,
      capacity: t.capacity,
      zone: t.zone,
      sig: signTableToken(t.code, t.qrVersion || 1),
      qrUrl: getTableUrl(req, t),
    }));
  res.json({ tables });
});

// Verify QR Table Signature — rejects URL tampering
app.get('/api/tables/verify', (req, res) => {
  const { tableCode, sig } = req.query;
  const db = getDb();
  const table = db.tables.find((t) => t.code === String(tableCode || '') && t.isActive);
  if (!table) {
    return res.status(404).json({ valid: false, error: 'Table not found or inactive.' });
  }
  if (!verifyTableToken(table.code, String(sig || ''), table.qrVersion || 1)) {
    return res.status(403).json({
      valid: false,
      error: 'Invalid or tampered table QR signature. Please scan the physical QR code on your table.',
    });
  }

  // Ensure an active table session exists
  let session = db.tableSessions.find((s) => s.tableId === table.id && s.status === 'active');
  if (!session) {
    session = {
      id: generateId('sess'),
      tableId: table.id,
      sessionToken: generateId('stok'),
      status: 'active',
      startedAt: new Date().toISOString(),
      closedAt: null,
    };
    db.tableSessions.push(session);
    saveDb();
  }

  res.json({
    valid: true,
    table: {
      id: table.id,
      code: table.code,
      label: table.label,
      capacity: table.capacity,
      zone: table.zone,
      sig: String(sig),
    },
    session: { id: session.id, startedAt: session.startedAt },
    welcomeMessage: `Welcome to Allen Cafe! You are dining at ${table.label}.`,
  });
});

// QR Code PNG Image generator
app.get('/api/qr/:tableCode', async (req, res) => {
  const db = getDb();
  const table = db.tables.find((t) => t.code === req.params.tableCode || t.id === req.params.tableCode);
  if (!table) return res.status(404).json({ error: 'Table not found.' });
  const targetUrl = getTableUrl(req, table);
  try {
    const dataUrl = await QRCode.toDataURL(targetUrl, {
      errorCorrectionLevel: 'H',
      margin: 2,
      width: 420,
      color: { dark: '#24150E', light: '#FAF6F0' },
    });
    if (req.query.format === 'png') {
      const base64 = dataUrl.replace(/^data:image\/png;base64,/, '');
      const buf = Buffer.from(base64, 'base64');
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Content-Disposition', `inline; filename="allen-cafe-${table.code}.png"`);
      return res.send(buf);
    }
    res.json({ table: { id: table.id, code: table.code, label: table.label }, url: targetUrl, dataUrl });
  } catch (err) {
    res.status(500).json({ error: 'Failed to generate QR code.' });
  }
});

// Create Order — STRICT server-side pricing, table token validation & idempotency
const createOrderSchema = z.object({
  tableCode: z.string().min(1).max(30),
  sig: z.string().min(1).max(64),
  idempotencyKey: z.string().min(4).max(80).optional(),
  minSerial: z.number().int().min(1).max(999999).optional(),
  specialInstructions: z.string().max(400).optional(),
  items: z
    .array(
      z.object({
        menuItemId: z.string().min(1),
        quantity: z.number().int().min(1).max(25),
        selectedOptions: z.array(z.string()).max(10).optional(),
        notes: z.string().max(200).optional(),
      })
    )
    .min(1)
    .max(30),
});

app.post('/api/orders', orderLimiter, async (req, res) => {
  const parsed = createOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid order payload.', details: parsed.error.flatten() });
  }

  const { tableCode, sig, idempotencyKey, minSerial, specialInstructions, items } = parsed.data;
  const db = getDb();
  const table = db.tables.find((t) => t.code === tableCode && t.isActive);
  if (!table || !verifyTableToken(table.code, sig, table.qrVersion || 1)) {
    return res.status(403).json({
      error: 'Invalid table session. Please scan your table QR code before ordering.',
    });
  }

  // Prevent duplicate orders
  if (idempotencyKey) {
    const existing = db.orders.find((o) => o.idempotencyKey === idempotencyKey);
    if (existing) {
      return res.json({ order: existing, duplicate: true });
    }
  }

  let subtotalInr = 0;
  let maxPrep = 10;
  const resolvedItems = [];

  for (const line of items) {
    const dish = db.menuItems.find((m) => m.id === line.menuItemId);
    if (!dish) {
      return res.status(400).json({ error: `Menu item not found: ${line.menuItemId}` });
    }
    if (!dish.isAvailable) {
      return res.status(400).json({ error: `"${dish.name}" is currently sold out.` });
    }

    // Recompute customization delta strictly on server
    let extraDelta = 0;
    const verifiedCustomizations = [];
    if (Array.isArray(line.selectedOptions) && Array.isArray(dish.customizations)) {
      for (const chosen of line.selectedOptions) {
        for (const group of dish.customizations) {
          const match = group.options.find((opt) => opt.label === chosen);
          if (match) {
            extraDelta += Number(match.priceDelta || 0);
            verifiedCustomizations.push({ group: group.group, label: match.label, priceDelta: match.priceDelta });
          }
        }
      }
    }

    const unitPriceInr = Number(dish.priceInr) + extraDelta;
    const lineTotalInr = Number((unitPriceInr * line.quantity).toFixed(2));
    subtotalInr += lineTotalInr;
    if (dish.prepMinutes > maxPrep) maxPrep = dish.prepMinutes;

    resolvedItems.push({
      menuItemId: dish.id,
      name: dish.name,
      unitPriceInr,
      quantity: line.quantity,
      lineTotalInr,
      customizations: verifiedCustomizations,
      notes: sanitizeText(line.notes || '', 200),
    });
  }

  subtotalInr = Number(subtotalInr.toFixed(2));
  const taxInr = Number(((subtotalInr * GST_PERCENT) / 100).toFixed(2));
  const totalInr = Number((subtotalInr + taxInr).toFixed(2));

  let session = db.tableSessions.find((s) => s.tableId === table.id && s.status === 'active');
  if (!session) {
    session = {
      id: generateId('sess'),
      tableId: table.id,
      sessionToken: generateId('stok'),
      status: 'active',
      startedAt: new Date().toISOString(),
      closedAt: null,
    };
    db.tableSessions.push(session);
  }

  const now = new Date().toISOString();
  const { orderNumber, serialNumber, orderDate } = nextOrderNumber(minSerial || 1);
  const order = {
    id: generateId('ord'),
    orderNumber,
    serialNumber,
    orderDate,
    tableId: table.id,
    tableLabel: table.label,
    tableSessionId: session.id,
    idempotencyKey: idempotencyKey || generateId('idem'),
    status: 'received',
    paymentStatus: 'unpaid',
    items: resolvedItems,
    subtotalInr,
    taxPercent: GST_PERCENT,
    taxInr,
    totalInr,
    specialInstructions: sanitizeText(specialInstructions || '', 350),
    etaMinutes: maxPrep + 4,
    createdAt: now,
    updatedAt: now,
  };

  db.orders.unshift(order);
  saveDb();
  await sbUpsertOrder(order, table);

  io.to('admin-room').emit('order:created', order);
  io.to(`table:${table.id}`).emit('order:updated', order);

  res.status(201).json({ order });
});

// Get orders for verified table session
app.get('/api/orders/table', async (req, res) => {
  const { tableCode, sig } = req.query;
  const db = getDb();
  const table = db.tables.find((t) => t.code === String(tableCode || '') && t.isActive);
  if (!table || !verifyTableToken(table.code, String(sig || ''), table.qrVersion || 1)) {
    return res.status(403).json({ error: 'Invalid table verification.' });
  }
  const localOrders = db.orders.filter((o) => o.tableId === table.id).slice(0, 20);
  const sbRows = await sbFetchOrders(table.id);
  const orders = sbRows
    ? localOrders.map((lo) => {
        const uuid = toUuid(lo.id);
        const match = sbRows.find((r) => r.id === uuid || r.order_number === lo.orderNumber);
        return match ? { ...lo, status: match.status, paymentStatus: match.payment_status, updatedAt: match.updated_at } : lo;
      })
    : localOrders;
  const payments = db.payments.filter((p) => p.tableId === table.id).slice(0, 20);
  res.json({ orders, payments, table: { id: table.id, code: table.code, label: table.label } });
});

// Call Waiter (with anti-spam cooldown)
const waiterSchema = z.object({
  tableCode: z.string().min(1),
  sig: z.string().min(1),
  requestType: z.enum(['water', 'plates', 'tissue', 'menu', 'bill', 'assistance']),
  note: z.string().max(200).optional(),
});

app.post('/api/waiter-requests', (req, res) => {
  const parsed = waiterSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid waiter request.' });

  const { tableCode, sig, requestType, note } = parsed.data;
  const db = getDb();
  const table = db.tables.find((t) => t.code === tableCode && t.isActive);
  if (!table || !verifyTableToken(table.code, sig, table.qrVersion || 1)) {
    return res.status(403).json({ error: 'Please scan your table QR code first.' });
  }

  const key = `${table.id}:${requestType}`;
  const lastAt = waiterCooldowns.get(key) || 0;
  const waitMs = 30000 - (Date.now() - lastAt);
  if (waitMs > 0) {
    return res.status(429).json({
      error: `Request already sent! Please wait ${Math.ceil(waitMs / 1000)}s before sending it again.`,
      retryAfterSeconds: Math.ceil(waitMs / 1000),
    });
  }
  waiterCooldowns.set(key, Date.now());

  const request = {
    id: generateId('wr'),
    tableId: table.id,
    tableLabel: table.label,
    requestType,
    note: sanitizeText(note || '', 200),
    status: 'pending',
    createdAt: new Date().toISOString(),
    completedAt: null,
  };
  db.waiterRequests.unshift(request);
  saveDb();

  io.to('admin-room').emit('waiter:created', request);
  res.status(201).json({
    request,
    message: 'Your request has been sent. Our staff will assist you shortly.',
  });
});

// Customer Reviews
app.get('/api/reviews', (_req, res) => {
  const db = getDb();
  const reviews = db.reviews.filter((r) => r.isApproved).slice(0, 12);
  res.json({ reviews });
});

const reviewSchema = z.object({
  tableCode: z.string().optional(),
  sig: z.string().optional(),
  guestName: z.string().min(1).max(40),
  overallRating: z.number().int().min(1).max(5),
  foodRating: z.number().int().min(1).max(5),
  serviceRating: z.number().int().min(1).max(5),
  atmosphereRating: z.number().int().min(1).max(5),
  comment: z.string().max(500).optional(),
});

app.post('/api/reviews', (req, res) => {
  const parsed = reviewSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Please complete all ratings.' });
  const db = getDb();
  let tableId = null;
  if (parsed.data.tableCode && parsed.data.sig) {
    const t = db.tables.find((tb) => tb.code === parsed.data.tableCode);
    if (t && verifyTableToken(t.code, parsed.data.sig, t.qrVersion || 1)) tableId = t.id;
  }
  const review = {
    id: generateId('rev'),
    tableId,
    orderId: null,
    guestName: sanitizeText(parsed.data.guestName, 40) || 'Happy Guest',
    overallRating: parsed.data.overallRating,
    foodRating: parsed.data.foodRating,
    serviceRating: parsed.data.serviceRating,
    atmosphereRating: parsed.data.atmosphereRating,
    comment: sanitizeText(parsed.data.comment || '', 500),
    isApproved: false, // Requires admin moderation before homepage display
    createdAt: new Date().toISOString(),
  };
  db.reviews.unshift(review);
  saveDb();
  io.to('admin-room').emit('review:created', review);
  res.status(201).json({
    review,
    message: 'Thank you for your feedback! Your review has been submitted for moderation.',
  });
});

// Public Leaderboard
app.get('/api/games/leaderboard', (_req, res) => {
  const db = getDb();
  const byPlayer = new Map();
  for (const s of db.gameScores) {
    const key = `${s.tableLabel}:${s.nickname}`;
    const existing = byPlayer.get(key) || { tableLabel: s.tableLabel, nickname: s.nickname, points: 0, wins: 0, games: 0 };
    existing.points += s.points;
    existing.wins += s.isWin ? 1 : 0;
    existing.games += 1;
    byPlayer.set(key, existing);
  }
  const leaderboard = Array.from(byPlayer.values())
    .sort((a, b) => b.points - a.points)
    .slice(0, 10);
  res.json({ leaderboard, recentScores: db.gameScores.slice(0, 12) });
});

// ==============================================================================
// PAYMENTS (RAZORPAY + CASH AT COUNTER — HONEST SERVER-SIDE VERIFICATION)
// ==============================================================================

const createPaymentSchema = z.object({
  orderId: z.string().min(1),
  tableCode: z.string().min(1),
  sig: z.string().min(1),
  method: z.enum(['upi', 'gpay', 'phonepe', 'card', 'netbanking', 'cash']),
  splitCount: z.number().int().min(1).max(20).optional().default(1),
});

app.post('/api/payments/create-order', async (req, res) => {
  const parsed = createPaymentSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid payment request.' });

  const { orderId, tableCode, sig, method, splitCount } = parsed.data;
  const db = getDb();
  const table = db.tables.find((t) => t.code === tableCode && t.isActive);
  if (!table || !verifyTableToken(table.code, sig, table.qrVersion || 1)) {
    return res.status(403).json({ error: 'Invalid table verification.' });
  }
  const order = db.orders.find((o) => o.id === orderId && o.tableId === table.id);
  if (!order) return res.status(404).json({ error: 'Order not found for this table.' });
  if (order.paymentStatus === 'paid') {
    return res.status(400).json({ error: 'This order is already paid.' });
  }

  const transactionRef = `AC-PAY-${Math.floor(100000 + Math.random() * 900000)}`;

  // Cash at Counter workflow (real pending confirmation by staff in Admin Dashboard)
  if (method === 'cash') {
    const payment = {
      id: generateId('pay'),
      orderId: order.id,
      orderNumber: order.orderNumber,
      tableId: table.id,
      tableLabel: table.label,
      method: 'cash',
      provider: 'counter',
      providerOrderId: null,
      providerPaymentId: null,
      transactionRef,
      amountInr: order.totalInr,
      splitCount,
      status: 'cash_pending',
      verifiedServerSide: false,
      createdAt: new Date().toISOString(),
      paidAt: null,
    };
    order.paymentStatus = 'cash_pending';
    order.updatedAt = new Date().toISOString();
    db.payments.unshift(payment);
    saveDb();

    io.to('admin-room').emit('order:updated', order);
    io.to('admin-room').emit('payment:created', payment);
    io.to(`table:${table.id}`).emit('order:updated', order);

    return res.status(201).json({
      mode: 'cash_pending',
      configured: true,
      payment,
      message: 'Cash at Counter request recorded. Please pay at the desk or ask our waiter — your bill will update to Paid once confirmed by staff.',
    });
  }

  // Online Payment via Razorpay — NEVER fake success if credentials are missing!
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    return res.status(503).json({
      configured: false,
      provider: 'razorpay',
      missingEnv: [
        ...(!keyId ? ['RAZORPAY_KEY_ID'] : []),
        ...(!keySecret ? ['RAZORPAY_KEY_SECRET'] : []),
      ],
      error:
        'Live Razorpay online payments are not yet configured on this server. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to .env to enable UPI / GPay / PhonePe / Cards / NetBanking — or choose Cash at Counter to complete your order with our staff.',
    });
  }

  try {
    const amountPaise = Math.round(order.totalInr * 100);
    const authHeader = 'Basic ' + Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const rzpResp = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: authHeader },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt: transactionRef,
        notes: { orderId: order.id, orderNumber: order.orderNumber, tableLabel: table.label, method },
      }),
    });
    const rzpOrder = await rzpResp.json();
    if (!rzpResp.ok || !rzpOrder.id) {
      return res.status(502).json({ error: rzpOrder.error?.description || 'Failed to create Razorpay order.' });
    }

    const payment = {
      id: generateId('pay'),
      orderId: order.id,
      orderNumber: order.orderNumber,
      tableId: table.id,
      tableLabel: table.label,
      method,
      provider: 'razorpay',
      providerOrderId: rzpOrder.id,
      providerPaymentId: null,
      transactionRef,
      amountInr: order.totalInr,
      splitCount,
      status: 'created',
      verifiedServerSide: false,
      createdAt: new Date().toISOString(),
      paidAt: null,
    };
    db.payments.unshift(payment);
    saveDb();

    res.json({
      configured: true,
      mode: 'razorpay',
      keyId, // Public publishable key only — secret never leaves server
      razorpayOrderId: rzpOrder.id,
      amountPaise,
      currency: 'INR',
      payment,
    });
  } catch (err) {
    res.status(502).json({ error: 'Unable to reach Razorpay API. Please try again or pay at the counter.' });
  }
});

// Verify Razorpay Checkout Callback Signature
app.post('/api/payments/verify', (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keySecret) {
    return res.status(503).json({ error: 'Razorpay secret not configured.' });
  }
  const valid = verifyRazorpaySignature(razorpay_order_id, razorpay_payment_id, razorpay_signature, keySecret);
  if (!valid) {
    return res.status(400).json({ error: 'Payment signature verification failed.' });
  }

  const db = getDb();
  const payment = db.payments.find((p) => p.providerOrderId === razorpay_order_id);
  if (!payment) return res.status(404).json({ error: 'Payment record not found.' });

  payment.providerPaymentId = razorpay_payment_id;
  payment.status = 'paid';
  payment.verifiedServerSide = true;
  payment.paidAt = new Date().toISOString();

  const order = db.orders.find((o) => o.id === payment.orderId);
  if (order) {
    order.paymentStatus = 'paid';
    order.updatedAt = new Date().toISOString();
    io.to('admin-room').emit('order:updated', order);
    io.to(`table:${order.tableId}`).emit('order:updated', order);
  }
  saveDb();

  io.to('admin-room').emit('payment:updated', payment);
  res.json({ ok: true, payment, order, message: 'Thank You for Dining at Allen Cafe!' });
});

// Razorpay Server-to-Server Webhook
app.post('/api/payments/webhook', (req, res) => {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!webhookSecret) return res.status(503).json({ error: 'Webhook secret not configured.' });
  const signature = req.headers['x-razorpay-signature'];
  const valid = verifyRazorpayWebhookSignature(req.rawBody || '', String(signature || ''), webhookSecret);
  if (!valid) return res.status(400).json({ error: 'Invalid webhook signature.' });

  const event = req.body;
  if (event?.event === 'payment.captured') {
    const entity = event.payload?.payment?.entity;
    if (entity?.order_id) {
      const db = getDb();
      const payment = db.payments.find((p) => p.providerOrderId === entity.order_id);
      if (payment && payment.status !== 'paid') {
        payment.providerPaymentId = entity.id;
        payment.status = 'paid';
        payment.verifiedServerSide = true;
        payment.paidAt = new Date().toISOString();
        const order = db.orders.find((o) => o.id === payment.orderId);
        if (order) {
          order.paymentStatus = 'paid';
          order.updatedAt = new Date().toISOString();
          io.to('admin-room').emit('order:updated', order);
          io.to(`table:${order.tableId}`).emit('order:updated', order);
        }
        saveDb();
        io.to('admin-room').emit('payment:updated', payment);
      }
    }
  }
  res.json({ ok: true });
});

// ==============================================================================
// ADMIN AUTHENTICATION & PROTECTED DASHBOARD API
// ==============================================================================

app.post('/api/admin/login', authLimiter, (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required.' });
  const db = getDb();
  const user = db.users.find((u) => u.email === String(email).toLowerCase().trim() && u.isActive);
  if (!user || !verifyPassword(String(password), user.passwordHash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  const token = issueAuthToken(user);
  res.json({
    token,
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
  });
});

app.get('/api/admin/me', requireAdmin(), (req, res) => {
  res.json({
    user: { id: req.user.sub, email: req.user.email, name: req.user.name, role: req.user.role },
    integrations: getIntegrationStatus(),
  });
});

app.get('/api/admin/overview', requireAdmin(), (_req, res) => {
  const db = getDb();
  const todayStr = new Date().toISOString().slice(0, 10);
  const todaysOrders = db.orders.filter((o) => o.createdAt.slice(0, 10) === todayStr);
  const pendingOrders = db.orders.filter((o) => o.status === 'received').length;
  const preparingOrders = db.orders.filter((o) => o.status === 'accepted' || o.status === 'preparing').length;
  const completedOrders = db.orders.filter((o) => o.status === 'served').length;
  const todaysRevenue = db.payments
    .filter((p) => p.status === 'paid' && (p.paidAt || p.createdAt).slice(0, 10) === todayStr)
    .reduce((sum, p) => sum + Number(p.amountInr || 0), 0);
  const totalRevenue = db.payments
    .filter((p) => p.status === 'paid')
    .reduce((sum, p) => sum + Number(p.amountInr || 0), 0);
  const activeTableIds = new Set(
    db.orders.filter((o) => !['served', 'rejected'].includes(o.status)).map((o) => o.tableId)
  );
  const pendingWaiterRequests = db.waiterRequests.filter((w) => w.status === 'pending').length;

  // Daily revenue (last 7 days)
  const dailyMap = new Map();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' });
    dailyMap.set(key, { date: key, label, revenue: 0, orders: 0 });
  }
  for (const o of db.orders) {
    const key = o.createdAt.slice(0, 10);
    if (dailyMap.has(key)) {
      const bucket = dailyMap.get(key);
      bucket.orders += 1;
      if (o.paymentStatus === 'paid') bucket.revenue = Number((bucket.revenue + o.totalInr).toFixed(2));
    }
  }

  // Popular food items
  const itemCounts = new Map();
  for (const o of db.orders) {
    for (const line of o.items) {
      const cur = itemCounts.get(line.name) || { name: line.name, count: 0, revenue: 0 };
      cur.count += line.quantity;
      cur.revenue = Number((cur.revenue + line.lineTotalInr).toFixed(2));
      itemCounts.set(line.name, cur);
    }
  }
  const topItems = Array.from(itemCounts.values()).sort((a, b) => b.count - a.count).slice(0, 6);

  res.json({
    kpis: {
      totalOrdersToday: todaysOrders.length,
      totalOrdersAll: db.orders.length,
      pendingOrders,
      preparingOrders,
      completedOrders,
      todaysRevenue: Number(todaysRevenue.toFixed(2)),
      totalRevenue: Number(totalRevenue.toFixed(2)),
      activeTables: activeTableIds.size,
      totalTables: db.tables.filter((t) => t.isActive).length,
      pendingWaiterRequests,
    },
    charts: {
      dailyRevenue: Array.from(dailyMap.values()),
      topItems,
    },
    integrations: getIntegrationStatus(),
  });
});

// Admin Orders
app.get('/api/admin/orders', requireAdmin(), async (_req, res) => {
  const db = getDb();
  const sbRows = await sbFetchOrders();
  const orders = sbRows
    ? db.orders.map((lo) => {
        const uuid = toUuid(lo.id);
        const match = sbRows.find((r) => r.id === uuid || r.order_number === lo.orderNumber);
        return match ? { ...lo, status: match.status, paymentStatus: match.payment_status, updatedAt: match.updated_at } : lo;
      })
    : db.orders;
  res.json({
    orders,
    nextOrderSeq: db.meta?.nextOrderSeq || 1,
    lastSerialDate: db.meta?.lastSerialDate || null,
  });
});

app.post('/api/admin/orders/reset-counter', requireAdmin(['admin']), (_req, res) => {
  const result = resetOrderSerialCounter();
  res.json({ ok: true, ...result, message: 'Order serial counter reset. Next order will be #AC-001.' });
});

app.post('/api/admin/restaurant/status', requireAdmin(['admin']), (req, res) => {
  const { isOpen, clearDemoOrders } = req.body || {};
  const result = setRestaurantStatus({
    isOpen: typeof isOpen === 'boolean' ? isOpen : true,
    mode: isOpen ? 'live' : 'closed',
    clearDemoOrders: Boolean(clearDemoOrders),
  });
  io.emit('restaurant:status', result.status);
  res.json({
    ok: true,
    restaurant: result.status,
    clearedCount: result.clearedCount,
    nextOrderSeq: result.nextOrderSeq,
    message: result.status.isOpen
      ? clearDemoOrders
        ? `Restaurant is now LIVE! Cleared ${result.clearedCount} demo orders & reset counter to #AC-001.`
        : 'Restaurant is now LIVE and accepting orders!'
      : 'Restaurant is now CLOSED for new orders.',
  });
});

app.patch('/api/admin/orders/:id/status', requireAdmin(), async (req, res) => {
  const { status, etaMinutes } = req.body || {};
  const allowed = ['received', 'accepted', 'preparing', 'ready', 'served', 'rejected'];
  if (!allowed.includes(status)) return res.status(400).json({ error: 'Invalid status.' });
  const db = getDb();
  const order = db.orders.find((o) => o.id === req.params.id);
  if (!order) {
    await sbUpdateOrderFields(req.params.id, { status });
    return res.json({ order: { id: req.params.id, status, updatedAt: new Date().toISOString() } });
  }

  order.status = status;
  if (typeof etaMinutes === 'number' && etaMinutes >= 0 && etaMinutes <= 180) {
    order.etaMinutes = etaMinutes;
  }
  order.updatedAt = new Date().toISOString();
  saveDb();
  await sbUpdateOrderFields(order.id, { status: order.status });

  io.to('admin-room').emit('order:updated', order);
  io.to(`table:${order.tableId}`).emit('order:updated', order);
  res.json({ order });
});

// Admin Menu CRUD
app.post('/api/admin/upload', requireAdmin(['admin', 'staff']), upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Please upload a valid image (JPG, PNG, WEBP, GIF, max 4MB).' });
  res.json({ imageUrl: `/uploads/${req.file.filename}` });
});

app.post('/api/admin/menu', requireAdmin(['admin']), (req, res) => {
  const db = getDb();
  const { name, description, priceInr, categoryId, imageUrl, isVeg, isAvailable, badge, isPopular, isRecommended, isTodaysSpecial, prepMinutes } = req.body || {};
  if (!name || !categoryId || typeof Number(priceInr) !== 'number' || Number(priceInr) < 0) {
    return res.status(400).json({ error: 'Name, category, and valid price are required.' });
  }
  const item = {
    id: generateId('item'),
    categoryId: String(categoryId),
    name: sanitizeText(name, 80),
    description: sanitizeText(description || '', 260),
    priceInr: Number(priceInr),
    imageUrl: sanitizeText(imageUrl || '/images/pizza-margherita.png', 300),
    isVeg: Boolean(isVeg),
    isAvailable: isAvailable !== false,
    badge: badge ? sanitizeText(badge, 24) : null,
    isPopular: Boolean(isPopular),
    isRecommended: Boolean(isRecommended),
    isTodaysSpecial: Boolean(isTodaysSpecial),
    prepMinutes: Number(prepMinutes) || 15,
    rating: 4.8,
    ratingCount: 1,
    customizations: [],
  };
  db.menuItems.unshift(item);
  saveDb();
  io.emit('menu:updated');
  res.status(201).json({ item });
});

app.patch('/api/admin/menu/:id', requireAdmin(['admin', 'staff']), (req, res) => {
  const db = getDb();
  const item = db.menuItems.find((m) => m.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Menu item not found.' });
  const allowedFields = ['name', 'description', 'priceInr', 'categoryId', 'imageUrl', 'isVeg', 'isAvailable', 'badge', 'isPopular', 'isRecommended', 'isTodaysSpecial', 'prepMinutes'];
  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      if (field === 'priceInr' || field === 'prepMinutes') item[field] = Number(req.body[field]);
      else if (typeof req.body[field] === 'boolean' || req.body[field] === null) item[field] = req.body[field];
      else item[field] = sanitizeText(String(req.body[field]), 300);
    }
  }
  saveDb();
  io.emit('menu:updated');
  res.json({ item });
});

app.delete('/api/admin/menu/:id', requireAdmin(['admin']), (req, res) => {
  const db = getDb();
  const idx = db.menuItems.findIndex((m) => m.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Menu item not found.' });
  db.menuItems.splice(idx, 1);
  saveDb();
  io.emit('menu:updated');
  res.json({ ok: true });
});

// Admin Tables & QR Management
app.get('/api/admin/tables', requireAdmin(), (req, res) => {
  const db = getDb();
  const tables = db.tables.map((t) => {
    const activeOrders = db.orders.filter((o) => o.tableId === t.id && !['served', 'rejected'].includes(o.status));
    return {
      ...t,
      sig: signTableToken(t.code, t.qrVersion || 1),
      qrUrl: getTableUrl(req, t),
      activeOrderCount: activeOrders.length,
      totalTableOrders: db.orders.filter((o) => o.tableId === t.id).length,
    };
  });
  res.json({ tables });
});

app.post('/api/admin/tables', requireAdmin(['admin']), (req, res) => {
  const db = getDb();
  const label = sanitizeText(req.body?.label || '', 30);
  const capacity = Number(req.body?.capacity || 4);
  const zone = sanitizeText(req.body?.zone || 'Main Hall', 40);
  if (!label) return res.status(400).json({ error: 'Table label is required.' });
  const slugBase = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const code = db.tables.some((t) => t.code === slugBase) ? `${slugBase}-${Date.now().toString().slice(-3)}` : slugBase;
  const table = {
    id: generateId('tbl'),
    code,
    label,
    capacity: Math.max(1, Math.min(20, capacity)),
    zone,
    qrVersion: 1,
    isActive: true,
    createdAt: new Date().toISOString(),
  };
  db.tables.push(table);
  saveDb();
  res.status(201).json({ table: { ...table, sig: signTableToken(table.code, 1), qrUrl: getTableUrl(req, table) } });
});

app.delete('/api/admin/tables/:id', requireAdmin(['admin']), (req, res) => {
  const db = getDb();
  const idx = db.tables.findIndex((t) => t.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Table not found.' });
  db.tables.splice(idx, 1);
  saveDb();
  res.json({ ok: true });
});

// Admin Payments & Cash Confirmation
app.get('/api/admin/payments', requireAdmin(), (_req, res) => {
  const db = getDb();
  res.json({ payments: db.payments });
});

app.post('/api/admin/payments/:orderId/cash-on-table', requireAdmin(['admin', 'staff']), async (req, res) => {
  const db = getDb();
  const order = db.orders.find((o) => o.id === req.params.orderId);
  if (!order) {
    await sbUpdateOrderFields(req.params.orderId, { payment_status: 'cash_pending' });
    return res.json({ ok: true, order: { id: req.params.orderId, paymentStatus: 'cash_pending' } });
  }
  if (order.paymentStatus === 'paid') {
    return res.status(400).json({ error: 'This order is already paid.' });
  }
  order.paymentStatus = 'cash_pending';
  order.updatedAt = new Date().toISOString();
  await sbUpdateOrderFields(order.id, { payment_status: 'cash_pending' });

  let payment = db.payments.find((p) => p.orderId === order.id && p.method === 'cash');
  if (!payment) {
    payment = {
      id: generateId('pay'),
      orderId: order.id,
      orderNumber: order.orderNumber,
      tableId: order.tableId,
      tableLabel: order.tableLabel,
      method: 'cash',
      provider: 'cash_on_table',
      providerOrderId: null,
      providerPaymentId: null,
      transactionRef: `AC-TBL-${Math.floor(100000 + Math.random() * 900000)}`,
      amountInr: order.totalInr,
      splitCount: 1,
      status: 'cash_pending',
      verifiedServerSide: false,
      createdAt: new Date().toISOString(),
      paidAt: null,
    };
    db.payments.unshift(payment);
  }
  saveDb();

  io.to('admin-room').emit('order:updated', order);
  io.to('admin-room').emit('payment:updated', payment);
  io.to(`table:${order.tableId}`).emit('order:updated', order);
  res.json({ ok: true, order, payment });
});

app.post('/api/admin/payments/:orderId/mark-cash-paid', requireAdmin(['admin', 'staff']), async (req, res) => {
  const db = getDb();
  const order = db.orders.find((o) => o.id === req.params.orderId);
  if (!order) {
    await sbUpdateOrderFields(req.params.orderId, { payment_status: 'paid' });
    return res.json({ ok: true, order: { id: req.params.orderId, paymentStatus: 'paid' } });
  }
  order.paymentStatus = 'paid';
  order.updatedAt = new Date().toISOString();
  await sbUpdateOrderFields(order.id, { payment_status: 'paid' });

  let payment = db.payments.find((p) => p.orderId === order.id && p.method === 'cash');
  if (payment) {
    payment.status = 'paid';
    payment.verifiedServerSide = true;
    payment.paidAt = new Date().toISOString();
  } else {
    payment = {
      id: generateId('pay'),
      orderId: order.id,
      orderNumber: order.orderNumber,
      tableId: order.tableId,
      tableLabel: order.tableLabel,
      method: 'cash',
      provider: 'counter',
      providerOrderId: null,
      providerPaymentId: null,
      transactionRef: `AC-CASH-${Math.floor(100000 + Math.random() * 900000)}`,
      amountInr: order.totalInr,
      splitCount: 1,
      status: 'paid',
      verifiedServerSide: true,
      createdAt: new Date().toISOString(),
      paidAt: new Date().toISOString(),
    };
    db.payments.unshift(payment);
  }
  saveDb();

  io.to('admin-room').emit('order:updated', order);
  io.to('admin-room').emit('payment:updated', payment);
  io.to(`table:${order.tableId}`).emit('order:updated', order);
  res.json({ ok: true, order, payment });
});

// Admin Waiter Requests
app.get('/api/admin/waiter-requests', requireAdmin(), (_req, res) => {
  const db = getDb();
  res.json({ requests: db.waiterRequests });
});

app.patch('/api/admin/waiter-requests/:id', requireAdmin(), (req, res) => {
  const db = getDb();
  const wr = db.waiterRequests.find((w) => w.id === req.params.id);
  if (!wr) return res.status(404).json({ error: 'Request not found.' });
  wr.status = req.body?.status === 'acknowledged' ? 'acknowledged' : 'completed';
  if (wr.status === 'completed') wr.completedAt = new Date().toISOString();
  saveDb();
  io.to('admin-room').emit('waiter:updated', wr);
  res.json({ request: wr });
});

// Admin Reviews Moderation
app.get('/api/admin/reviews', requireAdmin(), (_req, res) => {
  const db = getDb();
  res.json({ reviews: db.reviews });
});

app.patch('/api/admin/reviews/:id', requireAdmin(['admin', 'staff']), (req, res) => {
  const db = getDb();
  const rev = db.reviews.find((r) => r.id === req.params.id);
  if (!rev) return res.status(404).json({ error: 'Review not found.' });
  rev.isApproved = Boolean(req.body?.isApproved);
  saveDb();
  res.json({ review: rev });
});

// Production Static SPA Serving
if (!IS_SERVERLESS && fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

if (!IS_SERVERLESS) {
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`\n☕ ALLEN CAFE Server running at http://localhost:${PORT}`);
    const status = getIntegrationStatus();
    console.log(`   Database : ${status.database.mode}`);
    console.log(`   Realtime : ${status.realtime.mode} (${status.realtime.status})`);
    console.log(`   Payments : Razorpay configured = ${status.payments.configured} (Cash at Counter enabled)\n`);
  });
}

export { app };
export default app;
