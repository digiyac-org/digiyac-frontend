# DIGIYAC Frontend (`digiyac-frontend`)

`pnpm` workspace containing both trusted frontend applications and shared TypeScript contracts:
- `apps/campus-pwa` — Mobile-first Student & Runner PWA (MapLibre GL JS + Tailwind v4, port `3000`)
- `apps/super-admin` — Super Admin & Ops Control Console (Eagle-View Radar + KYC + Surge, port `3001`)
- `packages/shared` — Shared types, `formatMinorCurrency`, and `fetchApi` (`@digiyac/shared`)

## Run Locally
```bash
pnpm install
pnpm dev:pwa     # http://localhost:3000
pnpm dev:admin   # http://localhost:3001
```
Both apps proxy `/api` and `/ws` to `digiyac-backend` (`http://localhost:8080`).
