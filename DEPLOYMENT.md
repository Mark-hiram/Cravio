# Cravio — Deployment & Backend Configuration Guide

Cravio is a mobile-first React 19 + Vite + Tailwind CSS PWA marketplace serving Nyeri County, Kenya, backed by Firebase Authentication and Cloud Firestore.

## 1. Static Web Deployment
- **Build command**: `npm install --include=dev && npm run build`
- **Publish directory**: `dist`
- **SPA rewrite**: route `/*` to `/index.html` (`200`)
- **Authorized Domains**: add your deployed domain (e.g., `cravio.co.ke`, preview domain) under **Firebase Console → Authentication → Settings → Authorized domains**.
- **Sign-in Providers**: ensure **Google** and **Email/Password** are enabled under **Firebase Console → Authentication → Sign-in method**.

## 2. Firestore Security Rules & Blueprint
- Schema blueprint: `firebase-blueprint.json`
- Security rules: `firestore.rules` (linted with `@firebase/eslint-plugin-security-rules`)
- Security spec: `security_spec.md`
- Key role isolation:
  - **Customers**: read/write only their own profile, addresses, favorites, orders, and reviews on completed orders.
  - **Hotel Managers** (`hotelStaff/{email}` active): manage menu items, stock, orders, operating details (`description`, `hours`, `deliveryMinutes`, `pickupMinutes`), and M-Pesa Paybill/Till fields **only for their assigned `hotelId`**. They cannot read other restaurants' orders or reviews.
  - **System Admins**: manage restaurants, staff assignments, promotions, platform orders, customer directory, and analytics.

## 3. Payments & Optional Server-Side Order Pricing
Direct **Paybill** and **Buy Goods Till** numbers configured per hotel are live at checkout and on active orders, alongside cash/card on arrival.

If you later deploy Cloud Functions (Firebase **Blaze** plan), you can optionally add:
1. `placeOrder` (callable/HTTPS): reads authoritative prices from `menuItems`, recomputes subtotal, delivery fee, VAT (16%), optional promotion discount, and total on the server, then writes `/orders/{orderId}`.
2. Tighten `firestore.rules` so clients can no longer write `/orders` directly once `placeOrder` is deployed.

## 4. Environment Variables (`.env.example`)
Only public Firebase web config is loaded by the browser (`firebase-applet-config.json`). Keep any private keys and server secrets strictly server-side.

## 5. Verification Commands
```bash
npx eslint firestore.rules
npx tsc --noEmit
npm run build
```
