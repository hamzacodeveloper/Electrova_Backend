# Electrova Backend Implementation Guide

> **Purpose:** This file is the execution specification for an AI coding agent. Build a real MongoDB backend that matches the existing Electrova frontend documentation. Follow the source documentation, inspect the actual frontend code, and implement in verified phases. Do not treat this document as permission to redesign or replace the frontend.

## 1. Workspace and folder placement

The workspace must be the parent directory containing both projects:

```text
Main/
├── electrova/                 # Existing Next.js frontend — do not move or recreate
│   ├── AGENT.md
│   ├── package.json
│   ├── docs/
│   │   └── Project_Summary.md # Primary frontend source of truth
│   └── src/
└── backend/                   # New independent backend project
    ├── src/
    ├── tests/
    ├── uploads/
    ├── docs/
    ├── .env.example
    ├── .gitignore
    ├── package.json
    └── README.md
```

If the real frontend folder name differs in casing, confirm it from disk. The backend must be a sibling of `electrova/`, not nested inside it. Keep separate `package.json`, dependencies, environment files, scripts, and documentation. Never move, rename, overwrite, or scaffold a replacement frontend.

## 2. Mandatory source-of-truth workflow

Before writing code, read in this order:

1. `electrova/AGENT.md` — repository-specific rules.
2. `electrova/docs/Project_Summary.md` — frontend routes, features, component contracts, data shapes, Redux state, currency behavior, and known gaps.
3. `electrova/package.json` and Next.js configuration — actual runtime and dependencies.
4. Relevant files under `electrova/src/data/`, `src/services/`, `src/redux/`, `src/app/`, and `src/components/` — inspect actual interfaces and data.
5. Existing root-level project files and Git status — understand the workspace before changing it.

The supplied documentation is the functional contract, but the checked-in code is the implementation evidence. When documentation and code differ, do not silently guess: record the discrepancy in `backend/docs/IMPLEMENTATION_DECISIONS.md`, explain the impact, and ask for approval if the decision changes user-visible behavior or stored data.

The current frontend documentation explicitly describes:
- Next.js App Router, React and JavaScript (`.js` / `.jsx` only).
- Tailwind CSS, Redux Toolkit, Motion/Framer Motion, Lucide React and Next Image.
- Component-first architecture; pages compose components.
- Existing data flow: `src/data/` → `src/services/` → UI; Redux is for shared interactive state.
- Product catalog of 30+ demo records and nine product categories.
- Storefront routes: `/`, `/products`, `/products/[slug]`, `/categories/[slug]`, `/cart`, `/checkout`, `/wishlist`, `/search`, `/compare`, `/account`, `/orders`.
- Auth routes: `/login`, `/register`, `/forgot-password`.
- Auth pages intentionally do not render the storefront Header/Footer.
- Existing currency Redux slice and formatting hook; the documentation says USD/PKR and records a current conversion assumption of **1 USD = 280 PKR**.
- Checkout/payment, newsletter, auth and orders are currently frontend/demo features and require real backend integration.
- Some catalog entries are incomplete; do not invent missing specifications, inventory, images, prices or customer records.

## 3. Technology and coding constraints

### Backend stack

- Node.js with Express.js.
- MongoDB with Mongoose.
- JavaScript only; do not introduce TypeScript.
- REST API under `/api/v1`.
- Use the package manager already used by the backend once created; npm is acceptable by default.
- Use a modular, maintainable MVC/service architecture.
- Use environment variables for secrets and deployment configuration.
- Use a maintained validation library, password hashing library, security middleware and test framework. Add only necessary dependencies.

### Frontend compatibility

- Do not rewrite the Next.js UI or replace Redux Toolkit.
- Preserve existing service function contracts wherever practical. Inspect current function signatures before designing endpoints and adapters.
- Add the API client and backend adapters in the frontend service/lib layer only when integration is approved and required.
- Keep existing loading, error, empty, responsive and hydration behavior working.
- The backend must support the frontend's actual data shapes, slugs, product IDs, variants, filters, sorting, pagination and currency formatting.

## 4. Backend directory structure

Create this structure only after the Phase 0 audit is approved. Adapt filenames when justified by actual requirements, and document changes.

```text
backend/
├── src/
│   ├── app.js
│   ├── server.js
│   ├── config/
│   │   ├── env.js
│   │   ├── database.js
│   │   └── cors.js
│   ├── models/
│   ├── controllers/
│   ├── services/
│   ├── routes/
│   ├── middleware/
│   ├── validators/
│   ├── utils/
│   ├── constants/
│   ├── jobs/
│   └── seeders/
├── tests/
│   ├── unit/
│   ├── integration/
│   └── fixtures/
├── uploads/                    # Development/local only; never commit user uploads
├── docs/
│   ├── Backend.md
│   ├── API_REFERENCE.md
│   ├── DATABASE_SCHEMA.md
│   ├── ARCHITECTURE.md
│   ├── SECURITY.md
│   ├── IMPLEMENTATION_PLAN.md
│   ├── IMPLEMENTATION_LOG.md
│   └── IMPLEMENTATION_DECISIONS.md
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

This root `Backend.md` is the master agent instruction file. Keep `backend/docs/Backend.md` either as a short pointer to the root file or omit the duplicate; never maintain two conflicting copies.

## 5. Domain models to derive from frontend requirements

Inspect the real data first, then design Mongoose schemas and indexes. Likely domains:

- **User:** name, normalized unique email, password hash, role/status, verified state, timestamps.
- **Address:** user-owned shipping/billing address records.
- **Product:** stable ID, unique slug, title/name, description, category/brand references, images, specifications, highlights, variants, price fields, stock/inventory, ratings/review aggregates, featured/new/best-seller flags, active status.
- **Category:** name, unique slug, description, image, parent/child relationship if the current data supports it.
- **Brand:** name, slug, logo and metadata where present in frontend data.
- **Banner/Collection:** hero slides, promotional content, featured collections, ordering, active dates/status.
- **Cart:** guest/user association as appropriate, product/variant references, quantity, timestamps.
- **Wishlist:** user or guest association and product references.
- **Order:** immutable item/price/address/currency snapshots, totals, status history, payment and fulfillment metadata.
- **Review:** user/product references, rating, text, moderation status, timestamps.
- **Coupon:** code, validity, limits, discount rules, eligibility and usage tracking.
- **ContactMessage:** validated contact form submissions.
- **NewsletterSubscriber:** normalized email, consent/status, subscription timestamps.
- **RefreshToken/session:** hashed token/session metadata, expiry, revocation and rotation state if refresh-token auth is selected.

Do not add unnecessary models simply because they appear in this suggested list. Confirm relationships, fields, required/optional values, and indexes against actual frontend data and business requirements. Never seed demo customer accounts or fake orders as real records.

## 6. API modules and expected behavior

Use `/api/v1`. Exact endpoint names and response envelopes must be documented in `API_REFERENCE.md` and aligned with the frontend service layer.

| Module | Required capability |
|---|---|
| Health | Liveness/readiness and database connectivity status without leaking secrets |
| Auth | Register, login, logout, refresh session, forgot/reset password, current user |
| Products | List, details by slug/ID, search, filters, sort, pagination, featured, new arrivals, best sellers, related products |
| Categories | List, details by slug, category products |
| Brands | List and brand filtering |
| Banners/collections | Active homepage banners and curated collections |
| Cart | Read, add, update quantity, remove, clear; validate product/variant and stock |
| Wishlist | Read, add/remove, clear, merge guest wishlist after login if supported |
| Compare | Optional server persistence only if frontend requirements require it; otherwise preserve client-side compare state |
| Checkout | Validate customer/address, delivery option, coupon, inventory and final server-side quote |
| Payments | Only implement a real provider after the owner chooses it and credentials/docs are available |
| Orders | Create pending/confirmed orders according to payment flow, list current user's orders, details, permitted cancellation/status changes |
| Account | Get/update profile and manage addresses |
| Reviews | Read approved reviews; create/update only under authorization and purchase/moderation rules |
| Contact | Validate and store contact form submissions |
| Newsletter | Validate and safely store subscription/unsubscription |
| Coupons | Validate eligibility and calculate discount server-side |
| Currency | Return supported currencies, configured conversion data and validated price quotes |

Use consistent status codes, pagination metadata, validation errors and safe error messages. Never expose stack traces, database internals, password hashes, tokens or private user data.

## 7. Authentication, authorization and security

- Hash passwords with a modern password-hashing algorithm and safe parameters.
- Never store plaintext passwords or raw refresh tokens.
- Use short-lived access credentials and a secure refresh/session strategy. Prefer secure, HttpOnly, SameSite cookies where compatible with deployment and frontend requirements; document CSRF protections and local-development behavior.
- Validate and normalize all request input.
- Enforce role-based authorization for admin operations and ownership checks for user resources.
- Rate-limit authentication, password reset, contact and other abuse-prone endpoints.
- Configure CORS for the exact frontend origins; do not use unrestricted wildcard origins with credentialed requests.
- Use Helmet and safe HTTP headers.
- Protect against NoSQL injection, mass assignment, unsafe object updates and excessive payloads.
- Restrict upload type, size and storage path; do not expose local development uploads as a production storage strategy.
- Keep secrets in `.env`; commit only `.env.example`.
- Log security-relevant events without logging passwords, tokens, payment secrets or sensitive personal data.
- Payment webhooks, if later implemented, must verify provider signatures and be idempotent.

## 8. Site-wide currency behavior (PKR and USD)

The frontend documentation states that Electrova already has a currency Redux slice, selectors/formatting hooks and local persistence, and records **1 USD = 280 PKR** as its current configured assumption. Treat this as the documented current frontend value to audit—not as a verified live market rate.

Implementation requirements:

1. Inspect the actual currency slice, selectors, hook and all price-bearing components before changing anything.
2. Support `PKR` (`Rs`) and `USD` (`$`) across all pages: homepage/product cards, product details, listings/search/filters, wishlist, cart, checkout, coupons/discounts, shipping/tax, order confirmation and order history/details.
3. Keep one canonical stored price currency (confirm the actual product data; do not assume if data proves otherwise). Store numeric amounts, not formatted strings.
4. Centralize conversion and formatting. Do not scatter `280` or conversion formulas across components or controllers.
5. Preserve the documented 280 PKR/USD assumption only as a configurable initial/manual rate if the owner approves it. Do not label it a live rate. Do not silently replace it with another number or invent an exchange-rate provider.
6. During Phase 0, identify whether the owner wants a manually configured rate or a provider-fed rate, and document the choice before implementing automated refresh.
7. Use decimal-safe money arithmetic and a single documented rounding rule.
8. The backend must calculate authoritative checkout totals; never trust client-submitted prices, discounts, taxes, shipping amounts or exchange rates.
9. Save order currency, applied rate, rate source/time, canonical amounts and charged/displayed amounts as an immutable order snapshot.
10. Verify the chosen payment provider's supported charge/settlement currencies before enabling payment. Never display USD while silently charging PKR, or vice versa.
11. Historical orders and refunds must use their saved order currency/rate snapshot, not today's rate.
12. Currency preference remains a user display preference; it must not change canonical product prices or corrupt sorting/filtering.

Suggested backend configuration (final names may follow the implementation):

```env
DEFAULT_CURRENCY=PKR
SUPPORTED_CURRENCIES=PKR,USD
USD_TO_PKR_RATE=280
EXCHANGE_RATE_MODE=manual
EXCHANGE_RATE_PROVIDER=
EXCHANGE_RATE_MAX_AGE_MINUTES=
```

Do not hardcode secrets or publicize private configuration. A manual rate is not a live quote. If the rate is missing/invalid, fall back safely to canonical currency display and prevent an incorrectly priced checkout.

## 9. Data migration and seeders

- Read every relevant module in `electrova/src/data/`, especially product, category, banner, footer, contact, cart, order and account demo data.
- Build repeatable, idempotent seeders for genuine catalog content only.
- Preserve stable IDs where possible and generate unique slugs.
- Validate all product prices, original prices, category references, image paths, variants and stock fields.
- Do not convert formatted display strings into numeric prices without checking the original numeric source.
- Do not seed demo user profiles, fake customer orders, fake reviews or payment transactions as production data.
- Record incomplete catalog fields and seed warnings; do not invent missing values.
- Provide a safe seed command and a separate development-only reset command. Never expose destructive reset behavior in production.

## 10. Frontend integration plan

Integrate gradually through existing frontend boundaries:

1. Add a single API client/configuration module using `NEXT_PUBLIC_API_BASE_URL` for the public base URL only. Never expose server secrets via `NEXT_PUBLIC_`.
2. Replace the implementation inside existing `src/services/` domain services while preserving their public function contracts wherever practical.
3. Add API-backed product/category/banner data with loading, error, empty and not-found states.
4. Integrate auth and account endpoints using the agreed secure session strategy.
5. Integrate cart/wishlist while preserving guest behavior and merge rules.
6. Integrate checkout only after server-side pricing, inventory, currency and payment rules are verified.
7. Integrate orders, reviews, contact and newsletter.
8. Keep Redux Toolkit for shared client state and UI preferences; do not duplicate all server data into Redux without a clear need.
9. Verify all routes and interactions in the supplied Project Summary. Auth routes must continue to omit the storefront Header/Footer.
10. Update frontend docs and tests for every completed integration.

## 11. Testing and quality gates

Use unit, integration and API tests. Include:

- Environment validation and database connection failure behavior.
- Model validation, unique indexes and relationship integrity.
- Auth success/failure, password hashing, token expiry/rotation/revocation, role and ownership enforcement.
- Product listing, slug lookup, filters, sorting, pagination, search and category relationships.
- Cart quantity, invalid product/variant, stock limits and guest/user merge behavior.
- Wishlist ownership and duplicate prevention.
- Coupon validity, usage limits and server-side calculation.
- Checkout tampering attempts, stock races, idempotency and order snapshots.
- PKR/USD formatting, conversion, rounding, unavailable/invalid rate, historical order values and payment-currency mismatch.
- Contact/newsletter validation and abuse prevention.
- CORS, rate limits, safe error responses and upload restrictions.
- Frontend route smoke tests, browser console, responsive behavior and regression checks after integration.

Run the actual scripts present in `package.json`; do not claim a test/build passed unless it was executed. Record commands, results and known failures. Never silently “fix” unrelated frontend issues without recording them.

## 12. Required documentation

Maintain these files as implementation progresses:

- `backend/README.md` — setup, scripts, environment, development and deployment.
- `backend/docs/Backend.md` — link/pointer to this root execution specification or a maintained copy; avoid duplicate divergent instructions.
- `backend/docs/API_REFERENCE.md` — endpoints, methods, auth, request/response examples and errors.
- `backend/docs/DATABASE_SCHEMA.md` — models, fields, constraints, indexes and relationships.
- `backend/docs/ARCHITECTURE.md` — layers, request flow, module boundaries and decisions.
- `backend/docs/SECURITY.md` — auth/session, authorization, CORS, rate limits, validation, uploads and secrets.
- `backend/docs/IMPLEMENTATION_PLAN.md` — phases, task checklist, dependencies and status.
- `backend/docs/IMPLEMENTATION_LOG.md` — completed work, changed files, tests and issues per phase.
- `backend/docs/IMPLEMENTATION_DECISIONS.md` — unresolved conflicts, approved choices and rationale.

Also update `electrova/docs/Project_Summary.md` and `electrova/docs/prompt.md` when frontend integration changes are completed, following the existing documentation convention.

## 13. Step-by-step execution phases — approval gates are mandatory

### Phase 0 — Read-only audit (do not create backend implementation files)

- Inspect the parent workspace and confirm the sibling folder layout.
- Read AGENT.md, Project_Summary.md, package.json, Next config and actual frontend code.
- Map every frontend route, service contract, Redux slice, data shape and backend-dependent interaction.
- Audit all price fields and the currency implementation, including the documented 280 PKR/USD assumption.
- Identify missing/inconsistent documentation, incomplete product data and pre-existing errors.
- Propose backend modules, schemas, endpoint contracts, auth/session design, currency policy and test plan.
- Create a concise audit report and proposed implementation plan only in an agreed documentation location.
- **STOP and request approval. Do not scaffold or write backend source code until the user approves Phase 1.**

### Phase 1 — Backend foundation

- Create the sibling `backend/` project and directory structure.
- Add package scripts, environment validation, Express app/server, MongoDB connection, CORS, security middleware, error handling and health endpoint.
- Add `.env.example`, `.gitignore`, README and initial docs.
- Test startup, missing env values, DB success/failure and health endpoint.
- Update implementation log and stop for approval.

### Phase 2 — Models, indexes and catalog seeders

- Implement approved Mongoose schemas and indexes.
- Create idempotent catalog seeders from actual frontend static data.
- Validate product/category/brand/banner counts and references.
- Test model validation and seed repeatability.
- Update docs and stop for approval.

### Phase 3 — Public catalog APIs

- Implement product, category, brand, banner and collection APIs.
- Add search, filters, sort and pagination matching frontend behavior.
- Add API integration tests and compare output with current frontend data.
- Update docs and stop for approval.

### Phase 4 — Authentication and account

- Implement registration, login, logout, refresh/session, forgot/reset password and current-user endpoints.
- Add authorization, profile and address management.
- Test security, ownership and session lifecycle.
- Update docs and stop for approval.

### Phase 5 — Cart, wishlist and compare compatibility

- Implement approved cart and wishlist persistence/guest behavior.
- Preserve client-side compare state unless audit confirms backend persistence is required.
- Validate stock and variant selection on cart operations.
- Test merging, duplicate prevention and quantity boundaries.
- Update docs and stop for approval.

### Phase 6 — Currency, pricing, coupons and checkout

- Implement central money/currency service for PKR and USD.
- Confirm and configure the approved rate policy; never assume the documented 280 is a live rate.
- Implement authoritative server-side totals, coupon validation, shipping/tax rules only after owner confirmation, stock reservation and order creation.
- Persist immutable currency/rate/price snapshots.
- Verify payment provider currency support before implementing real payments.
- Test price tampering, stale/missing rate, rounding, stock concurrency and checkout idempotency.
- Update docs and stop for approval.

### Phase 7 — Orders, reviews and customer communications

- Implement user order history/details and approved cancellation rules.
- Implement reviews/moderation, contact submissions and newsletter consent.
- Test ownership, validation, abuse controls and state transitions.
- Update docs and stop for approval.

### Phase 8 — Frontend integration

- Connect each existing frontend domain service to the matching API.
- Preserve UI, route structure, component architecture, Redux state behavior and responsive design.
- Add loading/error/empty states without redesigning the site.
- Integrate auth, cart, wishlist, currency, checkout and order behavior incrementally.
- Test every affected page and interaction.
- Update both backend and frontend docs, then stop for approval.

### Phase 9 — Final verification and deployment readiness

- Run all backend tests and frontend tests/build.
- Verify all documented routes and key user journeys in a browser.
- Verify 320px–1440px+ responsive widths and no horizontal overflow.
- Check security configuration, CORS origins, secrets, logging, indexes, backups and production storage.
- Verify currency handling and payment behavior against approved configuration.
- Provide a final report: completed modules, changed files, API endpoints, tests/commands/results, environment setup, deployment steps and remaining blockers.
- Do not deploy or enable real payments without explicit owner approval and required credentials.

**At the end of every phase:** update `IMPLEMENTATION_PLAN.md`, `IMPLEMENTATION_LOG.md`, relevant API/schema/security docs, list changed files, report test results and known issues, then wait for explicit user approval before starting the next phase.

## 14. Non-negotiable agent rules

1. Read the source frontend documentation and actual code before implementation.
2. Work only in the sibling `backend/` folder unless a phase explicitly approves frontend integration.
3. Never recreate, move, rename or redesign the existing frontend.
4. JavaScript only; no TypeScript.
5. MongoDB + Mongoose is the database layer.
6. Never invent product data, prices, stock, users, reviews, exchange rates, provider credentials, shipping/tax policies or payment providers.
7. Treat 280 PKR per USD as a documented existing assumption that requires owner confirmation/configuration—not a guaranteed live rate.
8. Never trust client prices or totals; calculate payable amounts on the server.
9. Never claim a feature, test, build, integration or deployment succeeded unless it was actually verified.
10. Keep documentation synchronized with code and preserve decisions/history.
11. Do not skip phase gates. Stop and ask for approval after each phase.
12. If any requirement is unclear or conflicts with the frontend implementation, record it and ask one focused question rather than guessing.

## 15. Definition of Done

The backend is not complete until:

- The backend runs independently from the frontend and connects securely to MongoDB.
- Models and seeders match actual frontend data.
- Documented APIs work and are tested.
- Authentication and authorization are secure.
- Product, category, cart, wishlist, checkout and order flows work end-to-end.
- PKR/USD behavior is consistent across all price-bearing pages and checkout is server-authoritative.
- Historical order totals preserve their original currency/rate snapshot.
- No frontend design or route regression is introduced.
- Tests/builds have actual recorded passing results, with remaining issues disclosed.
- All required documentation reflects the implemented code.
- User has approved final verification and any production deployment/payment activation.
