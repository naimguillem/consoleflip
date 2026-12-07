<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

---

# ConsoleFlip - Project-Specific Instructions for AI Coding Agents

## Project Overview

**ConsoleFlip** is a private PWA for managing console/videogame buy-sell operations on platforms like Vinted, Wallapop, eBay. Built with Next.js 15, React 19, TypeScript, Tailwind CSS v4, Prisma ORM, and shadcn/ui.

**Current State**: Feature-complete MVP with all core pages implemented. Uses SQLite for development, ready for PostgreSQL in production.

---

## Critical Architecture Decisions

### 1. Single-User Demo Mode (No Auth Yet)
- All API routes use hardcoded `userId = 'demo-user'`
- Prisma schema has User model but no authentication implemented
- **Next Step**: Implement NextAuth.js when multi-user support needed

### 2. Pure Calculation Functions (`src/lib/calculations.ts`)
- All financial logic is in pure, deterministic functions
- No side effects, no external dependencies
- **Always import from `@/lib/calculations`** — do not duplicate logic in components
- Functions are unit-testable (no tests exist yet)

### 3. Client-Side Demo Data in Some Pages
- `src/app/market/page.tsx` uses hardcoded `demoMarketPrices`
- `src/app/inventory/page.tsx` uses hardcoded `demoProducts`
- `src/app/historial/page.tsx` uses local state with demo data
- **These should be replaced with API calls** when connecting to real backend

### 4. PWA-First Architecture
- `next-pwa` with custom service worker (`public/service-worker.js`)
- Offline-first: API routes use NetworkFirst, images use CacheFirst
- Background Sync for pending mutations (IndexedDB queue)
- Mobile-specific components: `BottomNavigation`, `FloatingActionButton`, `PWAInstallPrompt`, `OfflineIndicator`

### 5. Tailwind CSS v4 with OKLCH Colors
- CSS variables in `src/app/globals.css` define entire design system
- Uses `--primary`, `--secondary`, `--muted`, etc. (not Tailwind default colors)
- Dark mode via `.dark` class on `<html>` (handled by `next-themes`)
- **Do not use arbitrary values like `bg-blue-500`** — use CSS variables or semantic color names

### 6. Shadcn/ui Components
- 21 base components in `src/components/ui/`
- All use Radix UI primitives + `cn()` utility
- **Import from `@/components/ui/*`** — do not create new base components without discussion

---

## File Conventions

### API Routes (`src/app/api/*/route.ts`)
- Always validate input with Zod schemas from `@/lib/validations`
- Use `prisma` singleton from `@/lib/prisma`
- Return `NextResponse.json()` with proper status codes
- Handle ZodError specifically for 400 responses
- All routes accept optional `userId` query param (defaults to 'demo-user')

### Pages (`src/app/*/page.tsx`)
- Use `'use client'` directive for interactive pages
- Fetch data via `fetch('/api/...')` in `useEffect`
- Show loading skeletons and error states
- Use `formatCurrency`, `formatPercent` from `@/lib/calculations`

### Components
- Prefer composition over inheritance
- Use `cn()` from `@/lib/utils` for classnames
- Icons from `lucide-react`
- TypeScript interfaces for props

---

## Database Schema Key Points

### Product Model
```prisma
totalCost       Float     // Calculated: purchasePrice + shippingCost + repairCost + accessoriesCost + otherCosts
profit          Float?    // Calculated: salePrice - totalCost - saleFees
daysToSell      Int?      // Calculated when saleDate is set
isHistorical    Boolean   @default(false) // Distinguishes history from current inventory
photos          Json      @default("[]")  // Array of URL strings
lotId           String?   // Optional relation to Lot
```

### Enums (Spanish labels in UI)
| Enum | Values |
|------|--------|
| Condition | NEW, LIKE_NEW, GOOD, FAIR, POOR, FOR_PARTS |
| ProductStatus | IN_INVENTORY, LISTED, SOLD, RETURNED, LOST |
| OpportunityStatus | PENDING, CONTACTING, BOUGHT, DISCARDED, EXPIRED |
| OpportunityRating | GOOD, QUESTIONABLE, NOT_PROFITABLE, UNKNOWN |
| Platform | VINTED, WALLAPOP, EBAY, FACEBOOK_MARKETPLACE, CASH_CONVERTERS, GAME, CEC, OTHER |

---

## Known Issues & Technical Debt

### 1. No Authentication System
- **Impact**: Single user only, no data isolation
- **Files**: All API routes hardcode `'demo-user'`
- **Fix**: Implement NextAuth.js with Credentials/Email provider

### 2. Demo Data in Pages (Not Connected to API)
- **Files**: `market/page.tsx`, `inventory/page.tsx`, `historial/page.tsx`
- **Impact**: Data doesn't persist, no real CRUD
- **Fix**: Replace local state with `fetch('/api/...')` calls

### 3. Missing API Routes for PUT/DELETE
- **Opportunities**: Only GET/POST implemented, missing PUT/DELETE on `/api/opportunities/[id]`
- **Products**: PUT/DELETE exist but not fully tested
- **Market Prices**: Only GET/POST
- **Lots**: Only GET/POST

### 4. No Automated Tests
- No unit tests for calculations
- No integration tests for API routes
- No E2E tests

### 5. TypeScript `any` Usage
- Some `eslint-disable` comments in dashboard chart tooltips
- Recharts types not fully typed

### 6. PWA Service Worker Limitations
- Background sync uses IndexedDB but no UI to show pending operations
- iOS Safari has 50MB cache limit
- No push notifications implemented

### 7. CSV Import/Export Encoding
- Uses PapaParse (handles UTF-8)
- Column headers in Spanish — may need i18n if expanding

---

## Development Workflow

### Start Development
```bash
npm run dev        # Starts with Turbopack on localhost:3000
npm run db:studio  # Opens Prisma Studio (optional)
```

### Database Changes
```bash
# Edit prisma/schema.prisma
npm run db:push    # Sync schema to SQLite (dev)
# For production: npx prisma migrate deploy
```

### Regenerate Prisma Client
```bash
npx prisma generate
```

### Build & Type Check
```bash
npm run build      # Runs tsc + next build
npm run lint       # ESLint
```

### Generate PWA Icons
```bash
npm run icons      # Runs scripts/generate-icons.js (requires sharp)
```

---

## Important File Paths

| Purpose | Path |
|---------|------|
| Main layout + providers | `src/app/layout.tsx` |
| Global styles + design system | `src/app/globals.css` |
| Financial calculations | `src/lib/calculations.ts` |
| Zod validation schemas | `src/lib/validations.ts` |
| Prisma client singleton | `src/lib/prisma.ts` |
| Database schema | `prisma/schema.prisma` |
| Seed data | `prisma/seed.ts` |
| PWA manifest | `public/manifest.json` |
| Service Worker | `public/service-worker.js` |
| Next.js config | `next.config.ts` |
| TypeScript config | `tsconfig.json` |

---

## Do's and Don'ts

### ✅ DO
- Import calculations from `@/lib/calculations`
- Use Zod schemas from `@/lib/validations`
- Use `cn()` for classnames
- Use CSS variables for colors (`bg-[var(--primary)]`)
- Keep API routes thin — delegate to lib functions
- Add loading skeletons for async data
- Handle error states in client components

### ❌ DON'T
- Duplicate calculation logic in components
- Use Tailwind arbitrary colors (`bg-blue-500`) — use design system
- Create new UI base components in `src/components/ui/` without need
- Hardcode user IDs in new code (use query param pattern)
- Modify `AGENTS.md` Next.js rule blocks (auto-regenerated)
- Commit `node_modules/` or `.next/`
- Use `any` type without `eslint-disable` comment

---

## Next Priority Tasks (If Continuing Development)

1. **Implement NextAuth.js** — Add authentication, protect API routes
2. **Connect demo pages to APIs** — Replace local state in `market/`, `inventory/`, `historial/`
3. **Complete CRUD APIs** — Add PUT/DELETE for all resources
4. **Add unit tests** — Vitest for calculations, API routes
5. **Implement push notifications** — Web Push API for PWA
6. **Add multi-currency support** — Exchange rates, currency field in models

---

## Environment Variables Reference

```env
# Development (SQLite)
DATABASE_URL="file:./dev.db"

# Production (PostgreSQL)
DATABASE_URL="postgresql://user:pass@host:5432/db?schema=public"
NEXTAUTH_SECRET="generate-with-openssl-rand-base64-32"
NEXTAUTH_URL="https://your-domain.com"
```

---

*Last updated: December 2026*
*Project path: `C:\Users\naimg\Documents\Default Project\consoleflip`*