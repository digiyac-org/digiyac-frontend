# DIGIYAC Frontend Domain Map

Canonical ubiquitous language, module boundaries, and merge-danger rules for the `digiyac-frontend` pnpm workspace (`apps/*`, `packages/*`).

## 1. Ubiquitous Language & Entry-Point Map

| Canonical Term | Exact Domain Meaning | Banned Synonyms (Do Not Use) | Entry Points (Plain Paths) |
| --- | --- | --- | --- |
| `@digiyac/campus-pwa` | Student & courier PWA for sending packages (`/send`), order activity (`/orders`), public tracking (`/d/:code`), and courier ops (`/runner`). | `WebApp`, `CustomerPortal`, `MobileApp` | `apps/campus-pwa/src/App.tsx`, `apps/campus-pwa/src/pages/SendPackagePage.tsx` |
| `@digiyac/super-admin` | Operations & ledger admin console for campus radar (`/`), dispute/order inspection (`/disputes`), KYC queue (`/kyc`), and pricing (`/campuses`). | `Backoffice`, `OpsDashboard`, `AdminPanel` | `apps/super-admin/src/App.tsx` |
| `CampusLandmarkPreset` | Named campus pickup/dropoff coordinate preset (`CAMPUS_LANDMARKS`) with zone metadata used for pin selection and map markers. | `CampusStop`, `PickupZone`, `LocationPin` | `packages/shared/src/index.ts`, `apps/campus-pwa/src/components/CampusMap.tsx` |
| `DeliveryOrderResponse` | Canonical delivery order DTO from `/api/v1/deliveries/**` carrying `trackingCode`, `OrderStatus`, `PaymentMode`, coordinates, and `deliveryFeeMinor`. | `ShipmentDto`, `ParcelOrder`, `JobTicket` | `packages/shared/src/index.ts`, `apps/campus-pwa/src/pages/CourierHubPage.tsx` |
| `PaymentMode` | Settlement mode union (`ESCROW` \| `PAY_ON_DELIVERY`) determining whether delivery fees lock in escrow or settle on delivery. | `BillingMethod`, `CheckoutType`, `CashOnDelivery` | `packages/shared/src/index.ts`, `apps/campus-pwa/src/pages/SendPackagePage.tsx` |
| `PublicTrackingResponse` | Unauthenticated tracking DTO from `/api/v1/deliveries/track/:code` exposing status, route pins, `deliveryFeeMinor`, and `waitingTimerStartedAt`. | `TrackingStatus`, `ShipmentTracker`, `LiveTrackDto` | `packages/shared/src/index.ts`, `apps/campus-pwa/src/pages/TrackingPage.tsx` |
| `WalletSummaryResponse` | Minor-unit wallet balance DTO (`availableBalanceMinor`, `lockedBalanceMinor`, `debtLimitMinor`, `cashDeliveriesLocked`) paired with `WalletTransactionResponse` and `PlatformFinanceSnapshot`. | `AccountBalance`, `PayoutWallet`, `EarningsSummary` | `packages/shared/src/index.ts`, `apps/campus-pwa/src/pages/CourierHubPage.tsx` |
| `RunnerKycResponse` | Courier verification profile (`kycStatus`, `matricNumber`, `transportMode`, `trustTier`, `online`) submitted via `SubmitRunnerKycRequest`. | `DriverProfile`, `RiderVerification`, `CourierAccount` | `packages/shared/src/index.ts`, `apps/campus-pwa/src/pages/CourierHubPage.tsx` |
| `CampusMap` | MapLibre GL map component using OpenFreeMap Liberty street tiles with automatic Esri World Street raster fallback, Esri satellite toggle, landmarks, and route GeoJSON. | `RouteMap`, `GeoCanvas`, `LeafletMap` | `apps/campus-pwa/src/components/CampusMap.tsx`, `apps/campus-pwa/src/pages/TrackingPage.tsx` |

## 2. Strategic Module Boundaries

- **Dependency Direction:** `apps/campus-pwa` & `apps/super-admin` -> `@digiyac/shared` (`packages/shared/src/index.ts`) -> backend `/api/v1/**` via `fetchApi` / `api`. Apps never import from each other.
- **Shared API & Session Contract:** All backend DTOs, `ApiResponse<T>`, `api.*` endpoints, and localStorage session sync (`digiyac.auth.session.v1` / `subscribeSession`) live exclusively in `packages/shared/src/index.ts`; `401` responses clear stored session automatically.
- **Integer Minor-Unit Money:** All monetary fields (`*Minor`) are integer minor units (pesewas for `GHS`) calculated via `estimateDeliveryFeeMinor` and formatted only via `formatMinorCurrency`—zero floating-point currency math in UI components.
- **Resilient Map Rendering:** Both `CampusMap` and `OperationsRadarPage` load OpenFreeMap Liberty vector tiles (`tiles.openfreemap.org/styles/liberty`) and fall back automatically to Esri World Street raster tiles on style error, with `CampusMap` also supporting Esri World Imagery satellite mode.

## 3. Repo Merge-Danger Map

| Risk Level | Paths | Why |
| --- | --- | --- |
| **Two-Way Door (Reversible)** | `apps/campus-pwa/src/**`, `apps/super-admin/src/**` (UI pages, components, styles, hooks) | Local presentation/state changes; safely gated by `pnpm typecheck` and `pnpm build`. |
| **One-Way Door (Coordinated)** | `packages/shared/src/index.ts` | Shared wire-contract DTOs, `/api/v1/**` paths, auth session storage key, and fee/currency helpers coupled to backend contracts. |
| **One-Way Door (Infra / CI)** | `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `.github/workflows/ci.yml` | Workspace topology, Node 22 / `pnpm@10.33.3` toolchain, frozen lockfile installs, and `main`/`develop` CI gates. |
