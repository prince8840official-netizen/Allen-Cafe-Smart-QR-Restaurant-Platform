import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createSeedDatabase } from './seedData.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const IS_SERVERLESS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const DATA_DIR = IS_SERVERLESS
  ? path.join('/tmp', 'allen-cafe-data')
  : path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'allen-cafe-db.json');

let state = null;

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function loadDb() {
  ensureDir();
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      state = JSON.parse(raw);
      return state;
    } catch (err) {
      console.error('[DB] Failed reading DB file, creating backup and reseeding:', err.message);
      fs.copyFileSync(DB_FILE, `${DB_FILE}.bak.${Date.now()}`);
    }
  }
  state = createSeedDatabase();
  saveDb();
  return state;
}

export function getDb() {
  if (!state) return loadDb();
  return state;
}

export function saveDb() {
  ensureDir();
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function nextOrderNumber() {
  const db = getDb();
  const seq = db.meta.nextOrderSeq || 1046;
  db.meta.nextOrderSeq = seq + 1;
  saveDb();
  return `AC-${seq}`;
}

export function getIntegrationStatus() {
  const supabaseConfigured = Boolean(
    process.env.SUPABASE_URL &&
    process.env.SUPABASE_ANON_KEY &&
    process.env.SUPABASE_SERVICE_ROLE_KEY
  );
  const razorpayConfigured = Boolean(
    process.env.RAZORPAY_KEY_ID &&
    process.env.RAZORPAY_KEY_SECRET
  );
  const razorpayWebhookConfigured = Boolean(process.env.RAZORPAY_WEBHOOK_SECRET);

  const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
  return {
    database: {
      mode: supabaseConfigured ? 'supabase_configured' : 'local_persistent_json',
      supabaseConfigured,
      ephemeral: isServerless && !supabaseConfigured,
      missingEnv: supabaseConfigured
        ? []
        : ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY'].filter((k) => !process.env[k]),
      schemaPath: 'supabase/schema.sql',
    },
    payments: {
      provider: 'razorpay',
      configured: razorpayConfigured,
      webhookConfigured: razorpayWebhookConfigured,
      missingEnv: [
        ...(!process.env.RAZORPAY_KEY_ID ? ['RAZORPAY_KEY_ID'] : []),
        ...(!process.env.RAZORPAY_KEY_SECRET ? ['RAZORPAY_KEY_SECRET'] : []),
        ...(!process.env.RAZORPAY_WEBHOOK_SECRET ? ['RAZORPAY_WEBHOOK_SECRET'] : []),
      ],
      cashAtCounterEnabled: true,
    },
    realtime: {
      mode: 'socket.io',
      status: 'live',
    },
  };
}
