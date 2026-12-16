# Spec: Minimalist Whitespace Landing Redesign (`@digiyac/campus-pwa`)

Date: 2026-12-15 · Status: Active · Merge Danger: **Two-Way Door** (UI-only in `apps/campus-pwa/src/**`)

## 1. Goal & Non-Goals
- **Goal:** Distill the `@digiyac/campus-pwa` landing page (`HomePage.tsx`), header, and footer (`App.tsx`) into a calm, high-whitespace minimalist surface on pure `#ffffff` with `#a9e6ff` primary CTAs and `#0b2230` ink.
- **Goal:** Preserve every functional flow (live TTU route fee preview, `/send` prefill, `/d/:code` quick tracking, OpenFreeMap `CampusMap`, and `/runner` courier onboarding) while eliminating visual clutter, redundant sections, and boxed cards.
- **Non-Goals:** No changes to `packages/shared/src/index.ts`, backend APIs, `super-admin`, or `CampusMap` tile providers.

## 2. Domain Terms & References
- Grounded in [docs/DOMAIN.md](../DOMAIN.md): `@digiyac/campus-pwa`, `CampusLandmarkPreset`, `PaymentMode` (`ESCROW` | `PAY_ON_DELIVERY`), `CampusMap`.
- Ghana pilot truth preserved: Takoradi Technical University (`TTU, Takoradi`), `GHS` (`GH₵`) via `formatMinorCurrency()`, package delivery only.

## 3. Spatial Thesis & Craft Contract
- **Surface & Rhythm:** Pure `#ffffff` canvas throughout (no alternating `#f5fbff` section bands, no card wrappers). Generous vertical breathing room (`py-24`–`py-32` desktop) separated by `1px` `border-slate-100` hairlines inside `max-w-6xl`, contrasted against tight internal control groups (`gap-2.5`).
- **4-Band Big-Company Minimalist Flow (`HomePage.tsx`):**
  1. **Spacious Split Hero + Quick-Errand Chips:** Direct `<h1>Send on campus</h1>` (no kicker), compact `Pickup` / `Drop-off` selects, `Escrow OTP` / `Pay at gate` toggle, single `#a9e6ff` `See fee · GH₵...` CTA, 4 one-tap errand preset chips (`Hostel keys`, `Lecture notes`, `Food pack`, `Charger`), and borderless `/images/hero.jpg`.
  2. **Factual Spec Strip:** 4-column typographic proof strip (`GH₵10.00` base fee, `50m` GPS geofence, `4-digit` OTP escrow, `80%` courier share) separated by `1px` hairlines — 100% real backend invariants.
  3. **Interactive Product Preview:** Asymmetric split pairing 3 clickable steps (`01 Pin route`, `02 Verified courier check-in`, `03 4-digit OTP release`) with a live DIGIYAC order-state UI preview synced to the selected TTU route and fee.
  4. **Live TTU Map & Deep-Slate Courier Close:** OpenFreeMap `CampusMap` + `/d/:code` quick tracker on pure white, closed by a single `#0b2230` deep-slate TTU courier CTA block (`#a9e6ff` primary button).
- **Shell Minimalism (`App.tsx`):** Slim `h-16` hairline header (`DIGIYAC.`, plain text nav links + `Log in`, single `#a9e6ff` `Sign up` pill) and calm single-row desktop footer (retaining mobile 4-tab bottom nav).
- **Design Engineering (`index.css`):** Custom `::selection` (`#a9e6ff`/`#0b2230`), `caret-color: #0284c7`, `:focus-visible` ring, explicit property transitions (`< 200ms`, `cubic-bezier(0.23, 1, 0.32, 1)`, never `transition: all`), `:active { transform: scale(0.97) }`, `@media (hover: hover) and (pointer: fine)` hover gating, and `prefers-reduced-motion: reduce`.

## 4. Merge Danger & Rollout
- **Two-Way Door:** Strictly presentation changes inside `apps/campus-pwa/src/index.css`, `apps/campus-pwa/src/App.tsx`, and `apps/campus-pwa/src/pages/HomePage.tsx`. Zero wire-contract, auth, or backend impact.

## 5. Runtime Proof Criteria
- `pnpm --dir digiyac-frontend typecheck` and `pnpm --dir digiyac-frontend build` exit with code `0`.
- Live check on `http://localhost:3000/` across desktop & mobile: hero route selects update fee & `CampusMap`, `See fee` pre-fills `/send`, quick track navigates to `/d/:code`, and fresh read-only Judge subagent audits the raw `git diff` against this spec and `docs/DOMAIN.md`.

## 6. Implementation Slices
- **Slice 1:** `apps/campus-pwa/src/index.css` (browser surfaces, focus-visible, refined motion) + `apps/campus-pwa/src/App.tsx` (slim hairline header + single-row footer).
- **Slice 2:** `apps/campus-pwa/src/pages/HomePage.tsx` (3-beat minimalist landing with generous whitespace).

