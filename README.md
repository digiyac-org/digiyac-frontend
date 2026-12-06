# DIGIYAC Frontend (`digiyac-frontend`)

The client application workspace for **DIGIYAC** — providing mobile-first campus package sending, shareable recipient drop-off pin links, real-time courier dispatch, and operations oversight across university campuses.

---

## Workspace Structure

| Package / App | Port | Description |
| :--- | :--- | :--- |
| `apps/campus-pwa` | `3000` | Mobile-first Progressive Web App for students (senders & recipients) and campus couriers — interactive MapLibre GL + OpenFreeMap pin selection (TTU Takoradi pilot, `GHS` / `GH₵`, `+233`), `/d/:code` 10-second recipient pin/checkout links, live courier tracking, and timed dispatch offers. |
| `apps/super-admin` | `3001` | Operations & Finance Console — live campus radar, courier KYC verification queue, dynamic demand/weather surge toggles, and delivery dispute desk. |
| `packages/shared` (`@digiyac/shared`) | — | Shared TypeScript API response envelopes, domain enums, Ghana/TTU Takoradi pilot defaults (`GHS`, `+233`), integer minor-unit currency formatting (`formatMinorCurrency`), and HTTP client utilities. |

---

## Technology Stack

- **Framework & Language:** React 19, TypeScript 5.7+, React Router 7
- **Build & Styling:** Vite 6, Tailwind CSS v4 (`@tailwindcss/vite`)
- **Maps & Geospatial UI:** MapLibre GL JS + OpenFreeMap vector tiles (with Esri Satellite & Street fallback)
- **Workspace Manager:** `pnpm` (`pnpm@10.33.3`)

---

## Getting Started

### Prerequisites
- Node.js 22+ (or 24+ / 26+)
- `pnpm` 10+

### 1. Install Dependencies
```bash
pnpm install
```

### 2. Run Applications Locally
```bash
# Both apps in parallel (PWA on :3000 + Super Admin on :3001)
pnpm dev

# Or run individually:
# Student & Courier PWA (http://localhost:3000)
pnpm dev:pwa

# Super Admin Operations Console (http://localhost:3001)
pnpm dev:admin
```

Both Vite dev servers proxy `/api` and `/ws` requests to `digiyac-backend` at `http://localhost:8080`.

### 3. Typecheck & Production Build
```bash
pnpm typecheck
pnpm build
```

---

## Engineering Conventions

- **Strict Minor-Unit Formatting:** Never perform floating-point currency math in UI components; pass integer minor units (`amountMinor`) to `formatMinorCurrency()` from `@digiyac/shared`.
- **Shared Contracts:** Keep all backend DTO types and status enums synchronized in `packages/shared/src/index.ts`.
- **Workflow & CI:** Branch off `develop` (`feat/...` or `fix/...`). Every Pull Request to `main` or `develop` runs `pnpm install --frozen-lockfile`, `pnpm typecheck`, and `pnpm build` via GitHub Actions. See [CONTRIBUTING.md](CONTRIBUTING.md).
