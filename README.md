# ALLEN CAFE — Smart QR Restaurant Experience

**Tagline:** *Scan • Order • Play • Enjoy*

A full-stack, mobile-first smart restaurant web application combining HMAC-signed QR table ordering, live kitchen order tracking, real-time table-to-table multiplayer games (5 games), Razorpay-ready digital payments with Cash at Counter staff confirmation, waiter assistance calls, moderated guest reviews, and a secure staff/admin dashboard with analytics.

---

## Quick Start (Local Development & Live Server)

```bash
# 1. Install dependencies
npm install

# 2. (Optional) Configure production secrets & gateways
copy .env.example .env

# 3. Build production frontend
npm run build

# 4. Run full-stack server (API + Socket.IO + built UI)
npm start
```

Open **http://localhost:3001** (or run `npm run dev` to run Vite HMR on `5173` + Express API on `3001`).

### Default Admin & Kitchen Credentials
- **Admin Dashboard:** `/admin`
- **Admin:** `admin@allencafe.in` / `AllenCafe@2026`
- **Kitchen:** `kitchen@allencafe.in` / `Kitchen@2026`

*(Override via `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `.env` before first launch.)*

---

## What Is Live vs. Needs External Credentials

| Feature | Status | Details |
|---|---|---|
| **QR Table Ordering (Tables 01–10)** | **Live** | HMAC-SHA256 signed URLs (`/t/table-05?sig=...`). Tampered table URLs are rejected server-side. |
| **Smart Cart & Server-Side Order Pricing** | **Live** | Prices, GST, and customization deltas are recomputed on the server with duplicate-order idempotency keys. |
| **Real-Time Order Tracking** | **Live** | 5-stage animated tracker powered by Socket.IO synced instantly with the Admin Dashboard. |
| **Multiplayer Games (5 Games)** | **Live** | Real-time Socket.IO lobby & rooms across separate tabs/phones: Tic-Tac-Toe, Rock Paper Scissors, Quiz Battle, Connect Four, Word Challenge. |
| **Call Waiter Assistance** | **Live** | Instant staff queue alerts with 30s anti-spam cooldown per request type. |
| **Customer Reviews & Moderation** | **Live** | Reviews submit as pending and appear publicly only after admin approval. |
| **Cash at Counter Payments** | **Live** | Marks `cash_pending` until staff confirms cash receipt in Admin Dashboard, generating digital receipts. |
| **Online Payments (UPI / GPay / PhonePe / Cards / NetBanking)** | **Integration Ready** | Server implements Razorpay order creation, HMAC signature verification, and webhook handler. **Requires** `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` in `.env`. Never fakes a successful online payment when keys are absent. |
| **Database** | **Persistent Local DB + Supabase Schema** | Runs immediately with atomic JSON persistence (`data/allen-cafe-db.json`). Full 13-table PostgreSQL schema with RLS policies provided in `supabase/schema.sql`. |

---

## Project Structure

```
server/
  index.js          # Express REST API, Socket.IO, QR PNG generator, Razorpay routes, Auth
  games.js          # Live multiplayer game engine (all 5 games + matchmaking + scores)
  db.js             # Persistent relational store + integration status checker
  security.js       # scrypt password hashing, HMAC QR tokens, auth tokens, Razorpay HMAC
  seedData.js       # 12 menu categories, 26+ realistic dishes (₹), Tables 01-10, Q&A banks
supabase/
  schema.sql        # Full PostgreSQL schema (13 tables + indexes + RLS policies)
src/
  App.tsx           # Mobile-first customer experience & scroll-based homepage
  components/       # MenuCard, DishModal, CartDrawer, OrderTrackingDrawer, GamesArcade,
                    # CallWaiterModal, TableQrModal, ReviewsSection, AdminDashboard, Logo
public/images/      # Locally stored high-res food & cafe photography
```
