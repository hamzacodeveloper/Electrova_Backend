# Phase 8 — Frontend Integration

**Status:** ⏳ Pending execution

## Overview
Connect the existing backend APIs (already implemented through Phase 7) to the Electrova frontend. The frontend currently consumes static data from `src/data/` and `src/services/`. This phase integrates live backend APIs while preserving the existing UI/route structure/Redux behavior.

## Key Integration Points

### 1. Product API Integration
**Frontend currently uses:** `src/services/products/productService.js` returning `productsData`

**Backend endpoints to integrate:**
- `GET /api/v1/products` — List products with filters (category, brand, isNew, isBestSeller, price range, text search, sort, pagination)
- `GET /api/v1/products/:slug` — Get product by slug
- `GET /api/v1/products/category/:slug` — Get products by category slug (maps frontend slugs to category names)
- `GET /api/v1/products/:slug/related` — Get related products (same category, exclude current, limit 4)
- `GET /api/v1/products/:slug/highlights` — Get product highlights

**Integration approach:**
- Create frontend service files that call the backend APIs via `fetch()` or `axios`
- Update `src/services/products/productService.js` to call backend by default, with static data as fallback
- Preserve existing function contracts: `getProducts()`, `getProductBySlug()`, `getNewArrivals()`, `getBestSellers()`, `getProductsByCategorySlug()`, `getRelatedProducts()`, `getProductHighlights()`
- Pagination metadata format per Backend.md §6: `{ count, total, page, pages }`

### 2. Category API Integration
**Frontend currently uses:** `src/services/categories/categoryService.js` returning `categoriesData`

**Backend endpoints to integrate:**
- `GET /api/v1/categories` — Return all categories (9 primary + "More") with frontend structure
- `GET /api/v1/categories/:slug` — Get category by slug with products
- `GET /api/v1/categories/details/:slug` — Full category details with products count and array

**Integration approach:**
- Update `src/services/categories/categoryService.js` to fetch from backend
- Map backend category responses to frontend categoryData structure
- Preserve `getCategories()`, `getCategoryBySlug()`, `getCategoryDetailsBySlug()` function signatures
- Frontend category slug mapping: `smart-watches` → `Smart Watches`, `wireless-earbuds` → `Wireless Earbuds`, etc.

### 3. Banner API Integration
**Frontend currently uses:** `src/services/banners/bannerService.js` returning `heroBannerData`

**Backend endpoints to integrate:**
- `GET /api/v1/banners/active` — Get active banners sorted by order
- `GET /api/v1/banners` — Get all banners sorted by order
- `GET /api/v1/banners/:index` — Get banner by index

**Integration approach:**
- Update `src/services/banners/bannerService.js` to fetch from backend
- Map banner data to frontend hero banner structure
- Preserve `getHeroBanner()`, `getActiveBanners()`, `getBanners()`, `getBannerByIndex()` function signatures

### 4. Cart API Integration
**Frontend currently uses:** `src/redux/features/cart/cartSlice.js` with static cartData

**Backend endpoints to integrate:**
- `GET /api/v1/cart` — Get cart (user-specific or guest by sessionId)
- `POST /api/v1/cart` — Add item to cart with price snapshot and currency
- `DELETE /api/v1/cart/items/:productId` — Remove item from cart
- `PATCH /api/v1/cart/items/:productId` — Update quantity with min:1 validation
- `POST /api/v1/cart/clear` — Clear cart

**Integration approach:**
- Update Redux cartSlice to hydrate from backend on startup
- Implement merge rules for guest-to-user transition
- Cart totalPrice/totalItems recalculation after each operation
- Session-based carts work without authentication
- addItem: adds product with price snapshot and currency; updates quantity if item exists
- All methods recalculate totalPrice and totalItems after modification
- Cart populates product details for full response

### 5. Auth API Integration
**Frontend currently uses:** Redux state with manual auth checks

**Backend endpoints to integrate:**
- `POST /api/v1/auth/register` — Register new user
- `POST /api/v1/auth/login` — Login with email/password
- `GET /api/v1/auth/me` — Get current user profile
- `POST /api/v1/auth/logout` — Logout (clear token cookie)
- `POST /api/v1/auth/refresh-token` — Refresh access token
- `POST /api/v1/auth/forgot-password` — Forgot password
- `POST /api/v1/auth/reset-password/validate` — Validate reset token from request body
- `PUT /api/v1/auth/reset-password` — Reset password using token/password/confirmation in request body

**Integration approach:**
- Implement auth state management with JWT tokens stored in HttpOnly cookies
- Token auto-refresh on 401 responses
- Protected routes that check authentication status
- Register/login forms connect to backend endpoints
- Current user displayed in UI header

### 6. Order API Integration
**Frontend currently uses:** `src/app/(storefront)/checkout/page.js` and cart state

**Backend endpoints to integrate:**
- `POST /api/v1/orders` — Create order from cart with snapshotted prices
- `GET /api/v1/orders/:id` — Get order by orderId
- `GET /api/v1/orders` — Get user's order history
- `GET /api/v1/orders/:id/total-in-currency/:targetCurrency` — Convert total to target currency using snapshotted rate

**Integration approach:**
- Order creation: Submit cart data, backend calculates subtotal, shipping, tax, discount, grandTotal with immutable currency/rate snapshots
- Order history displays user's orders with status and totals
- Currency conversion uses saved snapshots (not live rates) per PKR/USD behavior
- Order status tracking and cancellation rules

### 7. Review API Integration
**Frontend currently uses:** Static review data or non-existent

**Backend endpoints to integrate:**
- `GET /api/v1/reviews/product/:productId` — Get product reviews (filter by status)
- `GET /api/v1/reviews/product/:productId/approved` — Get approved reviews only
- `POST /api/v1/reviews/product/:productId` — Create review (prevents duplicates)
- `GET /api/v1/reviews/approved` — Get last 10 approved reviews (public)

**Integration approach:**
- Product detail page fetches approved reviews from backend
- Review creation form connects to backend with duplicate prevention
- Admin review moderation endpoints available

### 8. Contact API Integration
**Frontend currently uses:** `src/components/contact/ContactForm.jsx` with static data

**Backend endpoints to integrate:**
- `POST /api/v1/contact` — Submit contact message (validates name/email/subject/message)
- `GET /api/v1/contact` — Get all contact messages (admin, filter by status/category)
- `PUT /api/v1/contact/:id/status` — Admin update message status/category
- `GET /api/v1/contact/:id` — Admin get single message

**Integration approach:**
- Contact form submits to backend with validation
- Admin endpoints protected with auth middleware
- Messages stored with userAgent and ipAddress for tracking

## Integration Strategy

### Approach A: Full Backend Replacement (Recommended)
- Frontend services call backend APIs via `fetch()`/`axios`
- Backend responses map to frontend data shapes
- Static data files become fallback/offline mode
- Full CRUD operations enabled

### Approach B: Hybrid Mode
- Frontend uses static data by default
- Backend APIs available for when backend is connected
- Toggle between modes via environment variable or UI switch
- Good for development/testing workflow

### Approach C: Backend-First with Static Fallback
- Frontend always attempts backend calls first
- On error/failure, fall back to static data
- Seamless offline/dev mode experience

## Files to Modify (Frontend)

1. `src/services/products/productService.js` — Call backend APIs
2. `src/services/categories/categoryService.js` — Call backend APIs
3. `src/services/banners/bannerService.js` — Call backend APIs
4. `src/redux/features/cart/cartSlice.js` — Hydrate from backend
5. `src/redux/features/wishlist/wishlistSlice.js` — Hydrate from backend
6. `src/redux/store.js` — Add auth middleware
7. `src/components/layout/Header.jsx` — Show user auth status
8. `src/app/(storefront)/cart/page.js` — Fetch cart from backend
9. `src/app/(storefront)/products/page.js` — Fetch products from backend
10. `src/app/(storefront)/product/[slug]/page.js` — Fetch product by slug
11. `src/app/(storefront)/categories/[slug]/page.js` — Fetch category by slug
12. `src/app/(storefront)/checkout/page.js` — Create order via backend
13. `src/app/(storefront)/wishlist/page.js` — Wishlist backend integration
14. `src/app/(storefront)/contact/page.js` — Contact form backend integration

## Files to Verify/Update (Backend)

1. `src/server.js` — Ensure all route mountings are correct
2. Route files under `src/routes/` — All mounted under `/api/v1`
3. Controller files — All handlers complete and tested
4. Models — All schemas defined with proper validations and indexes
5. `src/services/currencyService.js` — Ensure PKR/USD conversion works correctly
6. `src/models/Order.js` — Immutable currency/rate snapshots verified

## Data Shape Mapping

### Product Response Backend → Frontend
```javascript
// Backend returns:
// {
//   status: "success",
//   data: {
//     products: [...],
//     pagination: { count, total, page, pages }
//   }
// }

// Frontend expects (via productService):
// {
//   id, name, slug, category, categorySlug, subCategory, brand,
//   price, originalPrice, formattedPrice, originalPrice: formattedOriginalPrice,
//   rating, reviewCount, isNew, isBestSeller,
//   description, highlights, image, images,
//   stock, sku, specifications
// }
```

### Category Response Backend → Frontend
```javascript
// Backend returns category structure matching categoryDetailsData keys:
// slug, title, highlight, fullTitle, subtitle, bannerImage,
// promoTitle, promoDiscount, promoImage, features, subCategories
```

### Banner Response Backend → Frontend
```javascript
// Backend returns banners with: order, title, subtitle, ctaText, ctaLink, image, isActive, startDate, endDate
// Map to frontend: eyeword, heading, description, primaryCta, secondaryCta, autoSlideInterval, slides[]
```

### Cart Response Backend → Frontend
```javascript
// Items array with: product, productId, variant, quantity, priceAtAddition, currency
// totalPrice, totalItems, coupon, currency
// Methods: addItem, removeItem, updateQuantity, clear
```

## PKR/USD Integration (Critical)
- Backend uses manual rate 280 PKR/USD as configured assumption
- All order currency/rate snapshots are immutable (saved at order time)
- Frontend currency conversions use snapshotted rates for historical orders
- Format price using `formatCurrency` or backend-formatted prices
- Coupon discounts apply before tax/shipping calculations
- Tax: 15% in PKR, 10% in USD (equivalent in PKR)
- Shipping: Free above 2000 PKR / 10 USD; flat rate otherwise

## Success Criteria
- [ ] All 8 product endpoints return data matching frontend data shapes
- [ ] All 3 category endpoints return data matching frontend category structure
- [ ] All 3 banner endpoints return data matching frontend hero banner structure
- [ ] Cart operations (add/remove/update/clear) work with backend data
- [ ] Auth flows (register/login/logout/refresh) work end-to-end
- [ ] Order creation from cart works with snapshotted currency/rate
- [ ] Review creation and retrieval works with duplicate prevention
- [ ] Contact form submission works with validation
- [ ] Pagination metadata format matches Backend.md §6 specifications
- [ ] No breaking changes to existing UI routes or Redux behavior
- [ ] Loading/error/empty states added where APIs replace static data

## Rollback Plan
If integration causes issues:
1. Frontend services can fall back to static data imports
2. Redux hydration can be opt-in via environment variable
3. Route mountings remain unchanged — new services are additive
4. Backend APIs remain available at /api/v1 even if frontend switches off

## Next Steps
1. Begin with Product API integration (highest impact — home page, product listing, product detail)
2. Category API integration (categories page, product filtering)
3. Banner API integration (hero section)
4. Cart API integration (cart view, checkout)
5. Auth API integration (login, user profile)
6. Order, Review, Contact API integration
7. Test all user journeys in browser (320px–1440px+)
8. Verify pagination metadata format
9. Document any data shape discrepancies and resolve
