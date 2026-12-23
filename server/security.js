import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const IS_SERVERLESS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const SECRET_FILE = IS_SERVERLESS
  ? path.join('/tmp', 'allen-cafe-secrets.json')
  : path.join(__dirname, '..', 'data', '.secrets.json');

function loadOrCreateSecrets() {
  if (IS_SERVERLESS) {
    // Stable fallback HMAC keys across serverless cold starts when env vars aren't set yet.
    // Always set strong TABLE_SIGNING_SECRET and SESSION_SECRET in Vercel for production!
    return {
      tableSecret: crypto.createHash('sha256').update('allen-cafe-table-qr-key-v1').digest('hex'),
      sessionSecret: crypto.createHash('sha256').update('allen-cafe-admin-session-key-v1').digest('hex'),
    };
  }
  const dir = path.dirname(SECRET_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  let persisted = {};
  if (fs.existsSync(SECRET_FILE)) {
    try {
      persisted = JSON.parse(fs.readFileSync(SECRET_FILE, 'utf8'));
    } catch {
      persisted = {};
    }
  }

  let changed = false;
  if (!persisted.tableSecret) {
    persisted.tableSecret = crypto.randomBytes(32).toString('hex');
    changed = true;
  }
  if (!persisted.sessionSecret) {
    persisted.sessionSecret = crypto.randomBytes(32).toString('hex');
    changed = true;
  }
  if (changed) {
    fs.writeFileSync(SECRET_FILE, JSON.stringify(persisted, null, 2), 'utf8');
  }
  return persisted;
}

const localSecrets = loadOrCreateSecrets();

export const TABLE_SIGNING_SECRET =
  process.env.TABLE_SIGNING_SECRET && !process.env.TABLE_SIGNING_SECRET.startsWith('replace-')
    ? process.env.TABLE_SIGNING_SECRET
    : localSecrets.tableSecret;

export const SESSION_SECRET =
  process.env.SESSION_SECRET && !process.env.SESSION_SECRET.startsWith('replace-')
    ? process.env.SESSION_SECRET
    : localSecrets.sessionSecret;

// Password hashing with per-user salt (scrypt)
export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

// HMAC-SHA256 QR table token — prevents customers from editing table ID in URL
export function signTableToken(tableCode, qrVersion = 1) {
  const payload = `${tableCode}:v${qrVersion}`;
  return crypto
    .createHmac('sha256', TABLE_SIGNING_SECRET)
    .update(payload)
    .digest('base64url')
    .slice(0, 22);
}

export function verifyTableToken(tableCode, signature, qrVersion = 1) {
  if (!tableCode || !signature || typeof signature !== 'string') return false;
  const expected = signTableToken(tableCode, qrVersion);
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

// Signed admin auth token (stateless HMAC-verified bearer token)
export function issueAuthToken(user) {
  const payload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    exp: Date.now() + 1000 * 60 * 60 * 12, // 12 hours
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAuthToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  const expected = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  const a = Buffer.from(expected);
  const b = Buffer.from(sig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload.exp || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

// Signed Razorpay payment verification (server-side only)
export function verifyRazorpaySignature(orderId, paymentId, signature, secret) {
  if (!secret || !orderId || !paymentId || !signature) return false;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function verifyRazorpayWebhookSignature(rawBody, signature, webhookSecret) {
  if (!webhookSecret || !rawBody || !signature) return false;
  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function sanitizeText(value, maxLen = 300) {
  if (typeof value !== 'string') return '';
  return value.replace(/[<>]/g, '').trim().slice(0, maxLen);
}

export function generateId(prefix = '') {
  const rand = crypto.randomBytes(8).toString('hex');
  return prefix ? `${prefix}_${rand}` : rand;
}
