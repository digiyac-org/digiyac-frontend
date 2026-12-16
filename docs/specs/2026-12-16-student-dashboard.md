# Spec: Logged-In Student Command Center (`@digiyac/campus-pwa`)

Date: 2026-12-16 · Status: Active · Merge Danger: **Two-Way Door** (UI-only in `apps/campus-pwa/src/**`)

## 1. Goal & Non-Goals
- **Goal:** Give authenticated users a dedicated utility-first app home (`StudentDashboardPage.tsx`) on `/` instead of showing the public marketing landing page (`HomePage.tsx`) after sign-up or login.
- **Goal:** Surface active deliveries, live TTU quick-dispatch + `CampusMap`, recent delivery history with 1-tap `Send again`, and `GHS` wallet balance immediately on `/`.
- **Non-Goals:** No backend API changes, no changes to `packages/shared/src/index.ts`, and no changes to `super-admin`.

## 2. Domain Terms & References
- Grounded in [docs/DOMAIN.md](../DOMAIN.md): `@digiyac/campus-pwa`, `DeliveryOrderResponse`, `WalletSummaryResponse`, `CampusLandmarkPreset`, `PaymentMode`, `CampusMap`.
- Minor-unit money invariant: all currency readouts strictly via `formatMinorCurrency(..., 'GHS')` and `estimateDeliveryFeeMinor()`.

## 3. Interface & UX Contract
- **Route Switch (`App.tsx`):**
  - `/` renders `<StudentDashboardPage />` when `session` is present, and `<HomePage />` when signed out.
  - Hide the public marketing `<footer>` when `session` is present so the logged-in experience feels like a focused web app (`Operate` mode).
- **Student Command Center (`StudentDashboardPage.tsx`):**
  1. **Top Command Bar:** Personal greeting (`Hi, {firstName}` + `TTU, Takoradi`), live `GHS` wallet balance readout (`api.wallets.me('GHS')`), refresh button, and compact `/d/:code` quick-track input.
  2. **Active Delivery Banner (conditional):** Shown at top whenever any order from `api.deliveries.myOrders()` has an active status (`AWAITING_PAYMENT`, `SEARCHING_RUNNER`, `ASSIGNED`, `ARRIVED_PICKUP`, `IN_TRANSIT`), with `OrderStatusBadge`, route, and 1-click `Track live` (`/d/:code`).
  3. **Quick Dispatch + Live TTU Map:** Asymmetric 12-column split with Pickup/Drop-off selects, `Escrow OTP` / `Pay at gate` switch, distance-calculated `GHS` CTA (`Dispatch · GH₵...` -> `/send`), 4 one-tap errand chips, and interactive `<CampusMap />`.
  4. **Recent Delivery History & 1-Tap `Send again`:** Lists up to 5 recent orders with `trackingCode`, route, recipient, `OrderStatusBadge`, `formatMinorCurrency`, `Track` link (`/d/:code`), and `Send again` button pre-filling `/send`; clean empty state when no orders exist yet; `View all` link to `/orders`.
- **Craft & Motion:** Pure `#ffffff` canvas, WCAG AA contrast `>= 4.5:1`, single elevation (border only, zero ghost-cards), `tabular-nums`, `.pressable` `scale(0.97)` on `:active`, zero em dashes.

## 4. Merge Danger & Rollout
- **Two-Way Door:** Scoped to `apps/campus-pwa/src/pages/StudentDashboardPage.tsx` and `apps/campus-pwa/src/App.tsx`.

## 5. Runtime Proof Criteria
- `pnpm --dir digiyac-frontend typecheck` and `pnpm --dir digiyac-frontend build` exit with code `0`.
- Independent Judge subagent audits the diff against this spec, `docs/DOMAIN.md`, and craft-floor rules.
- Live browser check: logged-out `/` shows marketing landing; after `/login` or `/signup` (Student), `/` immediately shows the Student Command Center with live orders, map, and wallet balance.

## 6. Implementation Slices
- **Slice 1:** Create `apps/campus-pwa/src/pages/StudentDashboardPage.tsx`.
- **Slice 2:** Update `apps/campus-pwa/src/App.tsx` to switch `/` by `session` and hide marketing footer for signed-in users.
