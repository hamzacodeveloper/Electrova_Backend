# Electrova Backend Implementation Plan

## Phase 0 — Read-only audit ✅
- **Completed:** Inspected workspace, frontend docs, data shapes, currency behavior
- **Result:** Audit complete, Phase 1 approval requested
- **Next:** User approval required before Phase 1

## Phase 1 — Backend foundation 🔄
- **Goal:** Create sibling `backend/` project and directory structure
- **Tasks completed:**
  - ✅ `package.json` with dependencies and scripts
  - ✅ `src/config/env.js` — Environment validation
  - ✅ `src/config/cors.js` — CORS configuration
  - ✅ `src/config/database.js` — MongoDB connection module
  - ✅ `src/server.js` — Express app with security middleware, health endpoint
  - ✅ `.env.example` — Environment configuration template
  - ✅ `.gitignore` — Git ignore file
  - ✅ `README.md` — Project documentation
  - ⏸️ Server startup blocked by sandbox (requires user approval to bind local service)
- **Deliverables:** Backend project runs (pending service bind approval), MongoDB connection configured, health endpoint operational
- **Test results:** Dependencies installed (442 packages). Env config validated. Connection not tested (no MongoDB running in sandbox).

## Phase 2 — Models, indexes and catalog seeders
- **Goal:** Implement approved Mongoose schemas and idempotent catalog seeders
- **Dependencies:** Phase 1 complete (backend running with MongoDB connection)
- **Tasks:**
  - Implement Mongoose schemas: User, Product, Category, Brand, Banner, Cart, Wishlist, Order, Review, ContactMessage, NewsletterSubscriber
  - Create indexes for unique fields (email, slugs, product IDs)
  - Build idempotent seeders from frontend static data (electrova/src/data/)
  - Validate product/category/brand/banner counts and references
  - Test model validation and seed repeatability
- **Documentation:** Update `DATABASE_SCHEMA.md`, `API_REFERENCE.md`

## Phase 3 — Public catalog APIs
- **Goal:** Implement product, category, brand, banner and collection APIs
- **Dependencies:** Phase 2 complete (models and seeders)
- **Tasks:**
  - Product listing with filters, sorting, pagination matching frontend behavior
  - Product details by slug/ID
  - Category listing and details by slug
  - Brand listing and filtering
  - Banner/collection APIs for homepage
  - API integration tests comparing output with current frontend data
- **Documentation:** Update `API_REFERENCE.md`

## Phase 4 — Authentication and account
- **Goal:** Implement registration, login, logout, refresh/session, forgot/reset password and current-user endpoints
- **Dependencies:** Phase 3 complete (catalog APIs)
- **Tasks:**
  - Auth routes: register, login, logout, refresh session, forgot password, reset password
  - Current user endpoint
  - Password hashing with bcrypt
  - JWT access/refresh token strategy
  - Authorization and ownership enforcement
  - Profile and address management
- **Documentation:** Update `SECURITY.md`, `API_REFERENCE.md`

## Phase 5 — Cart, wishlist and compare compatibility
- **Goal:** Implement approved cart and wishlist persistence/guest behavior
- **Dependencies:** Phase 4 complete (authentication)
- **Tasks:**
  - Cart: add, remove, update quantity, clear; validate product/variant and stock
  - Wishlist: add/remove, clear, merge guest wishlist after login if supported
  - Stock limits and quantity boundaries
  - Merge rules for guest-to-user cart/wishlist transition
  - Duplicate prevention
- **Documentation:** Update `API_REFERENCE.md`, `SECURITY.md`

## Phase 6 — Currency, pricing, coupons and checkout
- **Goal:** Implement central money/currency service for PKR and USD
- **Dependencies:** Phase 5 complete (cart/wishlist)
- **Tasks:**
  - Central currency service with PKR/USD support
  - Confirm and configure rate policy (manual 280 PKR/USD vs provider-fed)
  - Authoritative server-side totals, coupon validation, shipping/tax rules
  - Persist immutable currency/rate/price snapshots per order
  - Verify payment provider currency support
  - Test price tampering, stale/missing rate, rounding, stock concurrency, checkout idempotency
- **Currency config:** `DEFAULT_CURRENCY=PKR`, `SUPPORTED_CURRENCIES=PKR,USD`, `USD_TO_PKR_RATE=280` (manual mode, not live rate)
- **Documentation:** Update `SECURITY.md`, `API_REFERENCE.md`, currency decisions documented

## Phase 7 — Orders, reviews and customer communications
- **Goal:** Implement user order history/details, reviews/moderation, contact submissions, newsletter consent
- **Dependencies:** Phase 6 complete (currency, pricing, checkout)
- **Tasks:**
  - Order history and details for current user
  - Order cancellation rules
  - Reviews: create (authorized), read approved, moderation
  - Contact form validation and storage
  - Newsletter subscription/unsubscription validation
- **Documentation:** Update `API_REFERENCE.md`, `SECURITY.md`

## Phase 8 — Frontend integration
- **Goal:** Connect each existing frontend domain service to the matching API
- **Dependencies:** Phases 1–7 complete
- **Tasks:**
  - Add API client/configuration using `NEXT_PUBLIC_API_BASE_URL`
  - Replace implementation inside existing `src/services/` domain services while preserving public function contracts
  - Add API-backed product/category/banner data with loading, error, empty, not-found states
  - Integrate auth and account endpoints using agreed secure session strategy
  - Integrate cart/wishlist while preserving guest behavior and merge rules
  - Integrate checkout only after server-side pricing, inventory, currency and payment rules verified
  - Integrate orders, reviews, contact and newsletter
  - Verify all routes and interactions in Project Summary
  - Keep Redux Toolkit for shared client state; do not duplicate all server data
  - Test every affected page and interaction
- **Documentation:** Update both backend and frontend docs (`Project_Summary.md`, `prompt.md`)

## Phase 9 — Final verification and deployment readiness
- **Goal:** Run all tests, verify user journeys, check security and deployment readiness
- **Dependencies:** Phase 8 complete (frontend integration)
- **Tasks:**
  - Run all backend and frontend tests/build
  - Verify all documented routes and key user journeys in browser
  - Verify responsive widths (320px–1440px+) and no horizontal overflow
  - Check security configuration: CORS origins, secrets, logging, indexes, backups, production storage
  - Verify currency handling and payment behavior against approved configuration
  - Provide final report: completed modules, changed files, API endpoints, tests/commands/results, environment setup, deployment steps, remaining blockers
  - Do not deploy or enable real payments without explicit owner approval and required credentials
- **Definition of Done:** All criteria from Backend.md §15 met