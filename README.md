# akatsuki-Store

Trilingual (Arabic RTL, English, French) digital gaming top-up storefront and static administration console priced in Algerian Dinars (DA).

## Overview

akatsuki-Store is a client-side React + TypeScript application backed by a validated static catalog file (`public/store-data.json`) with direct WhatsApp order fulfillment and mandatory payment receipt verification.

### Storefront Flow (3 Views)

1. **Catalog Home (`/`)**: Category filtering (`All`, `Player ID`, `Username`, `Digital Cards`) and poster grid showing starting prices and offer counts.
2. **Game Drop Sheet (`/game/:productId`)**: Split lookbook plate with quick-switch game strip and interactive pack selection grid.
3. **Focused Checkout (`/game/:productId/checkout`)**: Delivery identifier validation, ban-list enforcement, one-tap copy for BaridiMob / Binance ID / Bybit ID payment accounts, receipt image upload preview, and pre-filled WhatsApp order handoff.

### Admin Console (`/admin`)

The built-in `/admin` route allows store operators to edit store identity, products, pricing offers, payment channels, and banned identifiers with local draft preview before publishing live.

## Architecture

```text
public/
  store-data.json          # Live catalog, payment channels, and ban list (validated with Zod)
  _redirects               # SPA fallback rules for Cloudflare Pages
  manifest.json            # PWA manifest and app icons

src/
  domain/                  # Pure business logic: types, Zod schemas, catalog validation, ban matching, WhatsApp formatting
  services/                # External I/O: store-data repository, local draft persistence, receipt/artwork image processing, GitHub Contents API publisher
  i18n/                    # Trilingual (ar/en/fr) dictionary, RTL/LTR direction sync, and interpolation
  features/
    storefront/            # 3-view customer storefront (TopNav, CatalogHomeView, GameDropView, PackDropGrid, CheckoutView, OrderManifestForm)
    admin/                 # Store management console (StoreSettingsPanel, ProductCatalogEditor, PaymentMethodsEditor, BanListEditor, PublishPanel)
  components/              # Shared UI primitives (Icons, StatusBanner, ErrorBoundary)
  context/                 # React StoreDataContext managing live vs. local draft state
  styles/                  # Design tokens, logical-property CSS reset, and shared layout utilities
```

## Scripts

Install dependencies with `npm install`, then run:

| Command | Description |
| --- | --- |
| `npm run dev` | Start the local Vite development server |
| `npm run verify` | Run `typecheck`, `lint`, `test` (Vitest), and production `build` |
| `npm run build` | Compile production static assets into `dist/` |
| `npm run preview` | Preview the production build locally |

## Deployment

Build output is a static single-page application in `dist/` with SPA client-side routing enabled:

- **Vercel**: Configured via `vercel.json` rewrites (`/(.*) -> /index.html`).
- **Cloudflare Pages**: Configured via `public/_redirects` (`/* /index.html 200`).

### Updating Store Data

Operators can update `public/store-data.json` from `/admin` using either workflow:

1. **JSON Export / Import**: Download a Zod-validated `store-data.json` snapshot from the **Publish and Backup** tab and commit it to `public/store-data.json`.
2. **GitHub Contents API**: Configure repository owner, name, branch, file path, and a fine-grained Personal Access Token (stored locally in the browser only when saved) to commit validated updates directly to GitHub and trigger an automatic redeploy.
