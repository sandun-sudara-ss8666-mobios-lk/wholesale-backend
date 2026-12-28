# Wholesale API Contract

The disposable MySQL suite covers migration discovery, catalog creation, session cutoffs, shop isolation, repeat publication, public detail and competing orders. The refresh unit test uses a GAS test double. External identity, delivery and payment providers require deployment-specific integration testing.

All paths are relative to `/api/v1`.  
Base URL example: `https://api.example.com/api/v1`

---

## Table of Contents

1. [Authentication](#1-authentication)
2. [Roles and Access](#2-roles-and-access)
3. [Central Catalog Management](#3-central-catalog-management)
4. [Vendor Catalog Browsing](#4-vendor-catalog-browsing)
5. [Storefront (Public)](#5-storefront-public)
6. [Notifications](#6-notifications)
7. [Orders and Checkout](#7-orders-and-checkout)
8. [Schema and Migrations](#8-schema-and-migrations)
9. [Error Reference](#9-error-reference)
10. [Open Decisions](#10-open-decisions)

---

## 1. Authentication

### 1.1 Admin login

```
POST /auth/admin/login
```

**Request body**
```json
{ "email": "admin@example.com", "password": "secret" }
```

**Response**
```json
{
  "id": 1,
  "email": "admin@example.com",
  "role": "admin",
  "roleType": "admin",
  "access_token": "<jwt>",
  "refresh_token": "<jwt>"
}
```

### 1.2 Vendor login

```
POST /auth/vendor/login
```

Accepts **email + password** in the body, _or_ a GAS temporary token in `token`.

**Request body (email + password)**
```json
{ "email": "vendor@example.com", "password": "secret" }
```

**Request body (GAS token)**
```json
{ "token": "<gas-temporary-token>" }
```

**Response — returning vendor (previousLoginAt is Monday's timestamp)**
```json
{
  "id": 42,
  "email": "vendor@example.com",
  "role": "vendor",
  "roleType": "vendor",
  "previousLoginAt": "2026-11-24T07:00:00.000000Z",
  "firstLogin": false,
  "access_token": "<gas-access-token>",
  "refresh_token": "gas.<gas-refresh-token>"
}
```

**Response — first-ever login**
```json
{
  "id": 42,
  "email": "vendor@example.com",
  "role": "vendor",
  "roleType": "vendor",
  "previousLoginAt": null,
  "firstLogin": true,
  "access_token": "<gas-access-token>",
  "refresh_token": "gas.<gas-refresh-token>"
}
```

> **Login cutoff semantics (Increment 3)**  
> On every _interactive_ login the server atomically reads `wholesale_last_login`
> (the cutoff the new session will use) and then advances `wholesale_last_login` to
> `UTC_TIMESTAMP(6)`.  
> This happens inside a `FOR UPDATE` transaction; concurrent logins queue.  
> `previousLoginAt` is embedded in the GAS access-token payload and also returned
> in the HTTP response body. Token refresh does **not** change the cutoff —
> `previousLoginAt` from the original login is baked in.  
> Sub-vendor sessions do **not** receive the cutoff fields.

**Monday/Tuesday example**

| Event | `wholesale_last_login` before | Cutoff returned | `wholesale_last_login` after |
|---|---|---|---|
| Vendor's first login (Monday 09:00) | `NULL` | `null` (`firstLogin: true`) | `2026-11-23T03:30:00Z` |
| Monday afternoon product created | — | — | — |
| Tuesday login (09:00) | `2026-11-23T03:30:00Z` | `"2026-11-23T03:30:00.000000Z"` | `2026-11-24T03:30:00Z` |
| Tuesday token refresh | unchanged | same `previousLoginAt` as Tuesday login | unchanged |

Products created after `previousLoginAt` have `isNew: true`.  
On first login (`firstLogin: true`) all products have `isNew: false` regardless of creation time.

### 1.3 Customer / user login

```
POST /auth/user/login
```

Returns `access_token` and `refresh_token` without wholesale fields.

### 1.4 Token refresh

```
POST /auth/refresh-token
Body: { "refresh_token": "<token>" }
```

For vendor refresh tokens the GAS service issues a new access token.  
`previousLoginAt` from the original login is preserved in the new token payload.

---

## 2. Roles and Access

| Actor | Token type | Wholesale capabilities |
|---|---|---|
| **Super Admin** | `role=admin`, `roleType=admin`, DB role name `Super Admin` | All MainVendor operations plus all existing admin operations |
| **MainVendor** | `role=vendor`, `roleType=vendor`, row in `wholesale_operator(slot='main')` | Create/edit central catalog products; assign MainVendor slot (admin-only); read all vendor listings |
| **Vendor A/B** | `role=vendor`, `roleType=vendor` | Browse catalog; manage own shop listing overrides and publication |
| **Sub-vendor** | `role=vendor`, `roleType=sub-vendor` | No wholesale catalog access |
| **Customer / guest** | `role=user` / `role=guest_user` | Public storefront reads and checkout only |

**MainVendor singleton enforcement**  
`wholesale_operator` has a single `slot='main'` primary key.  
`POST /wholesale/central/operator` creates the account and claims the singleton slot in one transaction. A concurrent losing request rolls back its account.

**Guards in use**

| Guard | Strategies | Used on |
|---|---|---|
| `UnifiedRolesGuard` | admin-jwt, vendor-jwt, vendor-gas, user-jwt, guest-jwt | All `@Controller('wholesale')` routes |
| `AuthGuard(['admin-jwt','vendor-jwt','vendor-gas'])` | — | All `@Controller('wholesale/central')` routes |
| `WholesaleManagementGuard` | admin-jwt, vendor-jwt, vendor-gas | Routes that require Super Admin _or_ MainVendor |

Refresh tokens (`tokenType: 'refresh'`) are rejected on all wholesale write routes.

---

## 3. Central Catalog Management

> Access: **Super Admin or MainVendor** only.

### 3.1 Create MainVendor

```
POST /wholesale/central/operator
Authorization: Bearer <admin-token>
```

**Request body**
```json
{
  "f_name": "Main",
  "l_name": "Vendor",
  "email": "operator@example.com",
  "phone": "0771234567",
  "password": "example-password"
}
```

**Response**
```json
{ "vendorId": 7 }
```

Only Super Admin can create the MainVendor. Success returns HTTP 201. The account is active immediately and has no shop. The frontend should send the account fields above and use the standard vendor login afterward. An occupied slot returns HTTP 409. Existing assignments and their shops are preserved.

MainVendor creates ordinary vendors through `POST /vendor/admin/register`, which also creates their customer shop.

Customer clients continue to use `POST /products/list` and `POST /products/view` with the existing response envelopes. Include the current storefront as `shop_id`, `vendor_id`, or `slug`. Detail also requires `product_id`.

### 3.2 Create master product

Operators can browse central products through `GET /wholesale/central/products?page=1&limit=24`. It returns the same paginated product shape as the vendor catalog, with master values. Primary vendor login returns `isMainVendor` for admin navigation. Server authorization checks the operator assignment on every central request.

```
POST /wholesale/central/products
Authorization: Bearer <admin-or-mainvendor-token>
```

All fields in LKR. `retail` must be ≥ `wholesale`.

**Request body — simple product**
```json
{
  "title": "Ceylon Tea 100g",
  "description": "Single-origin black tea.",
  "categoryId": 5,
  "wholesale": 120.00,
  "retail": 180.00,
  "stock": 500,
  "images": ["tea-100g-front.jpg", "tea-100g-back.jpg"]
}
```

**Request body — product with variants**
```json
{
  "title": "Cotton T-Shirt",
  "categoryId": 3,
  "wholesale": 350.00,
  "retail": 650.00,
  "stock": 0,
  "variants": [
    { "variation": "Small / White", "wholesale": 350.00, "retail": 650.00, "stock": 50 },
    { "variation": "Large / White", "wholesale": 380.00, "retail": 720.00, "stock": 30, "sku": "TSHW-L" }
  ]
}
```

**Response**
```json
{ "product_id": "550e8400-e29b-41d4-a716-446655440000", "currency": "LKR" }
```

After creation:
- Product is inserted into `products` and `wholesale_catalog`.
- A `new_product` event is inserted into `wholesale_event`.
- One `wholesale_notification` row is inserted per active vendor (fan-out).
- Every vendor's catalog immediately shows the product as hidden (no listing row = not published).

### 3.3 Update master product

The existing Admin product form loads its edit data from `GET /wholesale/central/products/:id`. The create and update routes also accept product metadata in `productFields`, related category levels, brand and product type in `relations`, and arrays for `specifications` and `attributeValues`. When the form sends `replaceVariants: true`, removed variants are marked deleted for future sales and historical references are retained.

```
PATCH /wholesale/central/products/:productId
Authorization: Bearer <admin-or-mainvendor-token>
```

Send only the fields to change. All fields are optional on update.

**Raise wholesale floor example**
```json
{ "variants": [{ "id": 12, "wholesale": 400.00 }] }
```

When `wholesale` increases, any shop's `selling_price` below the new floor is automatically lifted to the new floor.

**Partial update — restock only**
```json
{ "stock": 150 }
```

**Add a new variant to an existing product**
```json
{
  "variants": [
    { "id": 12, "stock": 0 },
    { "variation": "XL / White", "wholesale": 400.00, "retail": 780.00, "stock": 20 }
  ]
}
```

Variants with an `id` are updated; variants without an `id` are added.

**Response** — same as the vendor catalog read for that product:
```json
{ "product_id": "550e8400-...", "currency": "LKR" }
```

---

## 4. Vendor Catalog Browsing

> Access: **authenticated vendor** (own shop only).  
> `previousLoginAt` is taken from the access token's payload.

### 4.1 List catalog products

```
GET /wholesale/shops/:shopId/catalog
Authorization: Bearer <vendor-token>
```

The shop must be owned by the authenticated vendor.

**Query parameters**

| Parameter | Type | Default | Description |
|---|---|---|---|
| `page` | integer ≥ 1 | 1 | One-based page number |
| `limit` | integer 1–100 | 24 | Items per page |
| `q` | string | — | Search in effective title (shop override or master) |
| `categoryId` | integer | — | Filter by category |
| `newOnly` | `true` | — | Return only products created after `previousLoginAt` |
| `sort` | `newFirst` | — | Sort newest catalog addition first, then by `product_id DESC` |

Filters and sort apply before pagination.

Both catalog lists include `portalUnitsSold`, the all-time sum of units in `DELIVERED` and `HAND_OVER` orders across all A2Z shops and variants of the master product. Shop catalog responses also include `shopUnitsSold` for the authenticated vendor's selected shop. Both totals default to zero for products without sales.

**Response**
```json
{
  "items": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "categoryId": 5,
      "title": "Ceylon Tea 100g",
      "description": "Single-origin black tea.",
      "images": ["tea-100g-front.jpg", "tea-100g-back.jpg"],
      "stock": 500,
      "portalUnitsSold": 138,
      "shopUnitsSold": 12,
      "sellingPrice": "180.00",
      "wholesale": "120.00",
      "suggestedRetail": "180.00",
      "published": false,
      "isNew": true,
      "createdAt": "2026-11-25T10:30:00.000000Z",
      "currency": "LKR",
      "variants": [
        {
          "id": 12,
          "variation": "Small / White",
          "sku": "",
          "image": "",
          "stock": 50,
          "wholesale": "350.00",
          "suggestedRetail": "650.00",
          "sellingPrice": "650.00"
        }
      ]
    }
  ],
  "total": 1,
  "page": 1,
  "limit": 24
}
```

> **isNew logic**  
> `isNew = (catalog.created_at > previousLoginAt)` evaluated in SQL.  
> When `previousLoginAt` is `null` (first login), all products have `isNew = false`.  
> `wholesale` and `suggestedRetail` are **vendor-visible only** — never sent to customers.

### 4.2 Edit shop listing

```
PATCH /wholesale/shops/:shopId/catalog/:productId
Authorization: Bearer <vendor-token>
Content-Type: application/json
```

Allowed body keys: `title`, `description`, `images`, `sellingPrice`, `variants`, `published`.  
All keys are optional. Send only what changes. Unknown keys return `400`.

**Publish with defaults (no overrides)**
```json
{ "published": true }
```

**Save overrides without publishing**
```json
{
  "title": "Ceylon Tea Gift Box",
  "description": "Premium single-origin black tea in a gift box.",
  "sellingPrice": "220.00",
  "variants": [
    { "id": 12, "sellingPrice": "680.00" },
    { "id": 13, "sellingPrice": null }
  ]
}
```

Sending `null` for `sellingPrice`, `title`, `description`, or `images` restores inheritance from master.  
Sending `null` for a variant's `sellingPrice` restores the suggested retail price.

**Publish a saved draft**
```json
{ "published": true }
```

**Unpublish**
```json
{ "published": false }
```

> **Idempotency** — if `published` matches the current state, no event or notification is generated.

**Rules**
- `sellingPrice` must be a number ≥ the master `wholesale` floor (LKR).
- Each variant `sellingPrice` must be ≥ that variant's `wholesale` floor.
- Sending the exact same `published` state is a no-op (no duplicate audit entry).
- One vendor's edits do **not** affect any other shop's listing.

**Publication side-effects (transition only)**

When `published` changes from `false → true`:
- One `wholesale_event` row (`kind='published'`) is inserted with shop, product, effective selling price, and storefront link `https://<shop>.<storefront-domain>/products/<productSlug>/<productId>`. Configure `STOREFRONT_ORIGIN` to match the customer frontend root origin (default `https://shopbuddy.lk`).
- One `wholesale_notification` per Super Admin in `admins` table.
- One `wholesale_notification` for the MainVendor (`wholesale_operator.vendor_id`).

When `published` changes from `true → false`:
- One `wholesale_event` row (`kind='unpublished'`).
- **No** notification to admins/MainVendor on unpublish.

**Response** — full catalog detail for that product (same shape as §4.1 item, singular):
```json
{
  "id": "550e8400-...",
  "title": "Ceylon Tea Gift Box",
  "sellingPrice": "220.00",
  "wholesale": "120.00",
  "suggestedRetail": "180.00",
  "published": false,
  "isNew": true,
  "currency": "LKR",
  "variants": [ ... ]
}
```

---

## 5. Storefront (Public)

> No authentication required. All products scoped to the shop resolved by slug.  
> Published-and-available products only. Wholesale cost and suggested retail are **not returned**.  
> `isNew`, `wholesale`, `suggestedRetail`, `published` are **stripped**.

### 5.1 List published products

```
GET /wholesale/store/:slug/products
```

**Query parameters** — same as §4.1 (`page`, `limit`, `q`, `categoryId`).  
`newOnly` and `sort` are accepted but `isNew` is not returned.

**Response**
```json
{
  "items": [
    {
      "id": "550e8400-...",
      "categoryId": 5,
      "title": "Ceylon Tea 100g",
      "description": "Single-origin black tea.",
      "images": ["tea-100g-front.jpg"],
      "stock": 500,
      "sellingPrice": "180.00",
      "currency": "LKR",
      "variants": [
        {
          "id": 12,
          "variation": "Small / White",
          "sku": "",
          "image": "",
          "stock": 50,
          "sellingPrice": "650.00"
        }
      ]
    }
  ],
  "total": 1,
  "page": 1,
  "limit": 24
}
```

### 5.2 Public product detail

```
GET /wholesale/store/:slug/products/:productId
```

Returns the same shape as a single item from §5.1.  
Returns `404` if the product is not published, is hidden, or the shop/product does not exist.

> Direct links to hidden products always return `404` — same as if the product does not exist.

---

## 6. Notifications

> Access: **authenticated vendor or admin** (non-refresh token only).

### 6.1 List notifications

```
GET /wholesale/notifications
Authorization: Bearer <vendor-or-admin-token>
```

Returns events addressed to the caller, newest first.

**Response**
```json
[
  {
    "id": 1,
    "kind": "new_product",
    "product_id": "550e8400-...",
    "shop_id": null,
    "effective_price": null,
    "storefront_link": null,
    "created_at": "2026-11-25T10:30:00.000000Z",
    "read_at": null
  },
  {
    "id": 2,
    "kind": "published",
    "product_id": "550e8400-...",
    "shop_id": 7,
    "effective_price": "220.00",
    "storefront_link": "https://gift-shop.shopbuddy.lk/products/550e8400-.../550e8400-...",
    "created_at": "2026-11-26T08:00:00.000000Z",
    "read_at": "2026-11-26T08:05:00.000000Z"
  }
]
```

**Event kinds**

| `kind` | Recipient | Trigger |
|---|---|---|
| `new_product` | All active vendors | New master product created |
| `published` | Super Admins + MainVendor | Vendor publishes a listing |
| `unpublished` | _(no notification)_ | Vendor hides a listing |

### 6.2 Mark notification read

```
PUT /wholesale/notifications/:id/read
Authorization: Bearer <vendor-or-admin-token>
```

Idempotent — if already read, `read_at` is not overwritten.

**Response**
```json
{ "id": 1, "read": true }
```

---

## 7. Orders and Checkout

> These routes are on the existing `OrdersModule`. The wholesale catalog integrates
> transparently through the existing `PricingService`.

### 7.1 Quote

```
POST /orders/quote
Authorization: Bearer <user-or-guest-token>
```

**Request body**
```json
{
  "shop_slug": "gift-shop",
  "product": [
    { "product_id": "550e8400-...", "qty": 2 },
    { "product_id": "550e8400-...", "variation_id": 12, "qty": 1 }
  ],
  "shipping_method": "DELIVERY"
}
```

**What the server validates inside a read transaction**
1. Shop exists (by `slug`).
2. Product is in `wholesale_catalog`, `published=1` in `wholesale_listing` for this shop.
3. Effective selling price ≥ wholesale floor (prevents stale listings).
4. Central stock (`products.current_stock`) ≥ requested qty.
5. Variant stock ≥ requested qty if a variant is selected.

**Response** (abbreviated)
```json
{
  "shop_id": 7,
  "currency": "LKR",
  "lines": [
    {
      "product_id": "550e8400-...",
      "variation_id": null,
      "name": "Ceylon Tea 100g",
      "qty": 2,
      "unit_price": "180.00",
      "subtotal": "360.00",
      "discount": "0.00",
      "tax": "0.00",
      "shipping": "0.00"
    }
  ],
  "subtotal": "360.00",
  "total": "360.00",
  "quote_token": "<sha256-hash>"
}
```

The `quote_token` is a SHA-256 hash of the quote. It must be passed to `/orders/create`.

### 7.2 Create order

```
POST /orders/create
Authorization: Bearer <user-or-guest-token>
```

**Request body**
```json
{
  "shop_slug": "gift-shop",
  "product": [
    { "product_id": "550e8400-...", "qty": 2 }
  ],
  "quote_token": "<token-from-quote>",
  "payment_method": "CASH_ON_DELIVERY",
  "shipping_method": "DELIVERY",
  "billing": { "contact_name": "Nimal", "contact_phone": "0771234567", "email": "nimal@example.com" },
  "shipping": { ... }
}
```

**What the server validates inside a write transaction**
1. All quote validations re-run under `FOR UPDATE` locks (pessimistic).
2. Recomputed `quote_token` must match the submitted one — rejects if prices changed (409).
3. Stock is deducted from `products.current_stock` (and variant stock).
4. `orders.shop` is set to the shop resolved by `shop_slug` (selling shop recorded).
5. Order line unit prices reflect the agreed selling price at the moment of purchase.

**Stock contention — two shops, same product**

Both shops share `products.current_stock`. The first transaction to commit wins; the second sees insufficient stock and returns `409`.

**Response** — full order object including `order_id`, `tracking_id`, `total`.

---

## 8. Schema and Migrations

For a fresh local database, create the empty MySQL database and point the backend's database environment variables to it. Set `DATABASE_SYNCHRONIZE=true` for the initial local start so TypeORM creates the base and wholesale tables. Stop the server, set `DATABASE_SYNCHRONIZE=false`, and run `npm run migration:run` to record the wholesale migration. Provision an active Super Admin before creating the first MainVendor. For an existing database, keep synchronization disabled and run the migration directly.

### 8.1 New tables (migration `1796000000000-WholesaleCatalog`)

| Table | Purpose |
|---|---|
| `wholesale_operator` | Singleton `slot='main'` row; foreign key to `vendors` |
| `wholesale_catalog` | One row per master product; wholesale floor and suggested retail |
| `wholesale_listing` | Optional shop/product override; `published` flag |
| `wholesale_variant` | Per-variant wholesale floor and suggested retail |
| `wholesale_variant_price` | Per-shop per-variant selling price override |
| `wholesale_event` | Audit log for `new_product` / `published` / `unpublished` |
| `wholesale_notification` | Per-recipient delivery record; `read_at` |

### 8.2 Column added to existing table

```sql
ALTER TABLE vendors ADD wholesale_last_login DATETIME(6) NULL;
```

No existing columns are removed. `price_currency` and `display_currency` columns on `products` and `shops` remain untouched.

### 8.3 Running migrations in a disposable local database

```bash
docker run --rm -d --name wholesale-qa --tmpfs /var/lib/mysql \
  -e MYSQL_ROOT_PASSWORD=wholesale_qa -e MYSQL_DATABASE=wholesale_qa \
  -p 127.0.0.1:3399:3306 mysql:8
# Once MySQL is ready
WHOLESALE_QA_PORT=3399 npm run test:wholesale-db
docker stop wholesale-qa
```

The runner creates a uniquely named local schema, builds the existing entity schema, runs the production migration through TypeORM, exercises catalog and order operations, and removes its temporary schema. The migration for existing installations is discovered by `npm run migration:show` and applied by `npm run migration:run`. Keep automatic synchronization disabled on migrated deployments.

### 8.4 Additive migration policy

All future migrations are additive (`ALTER TABLE … ADD`, `CREATE TABLE`).  
Columns are never dropped. Existing orders and vendor rows are preserved.  
Historical products outside `wholesale_catalog` are unaffected.

---

## 9. Error Reference

| HTTP status | Meaning | Example trigger |
|---|---|---|
| `400 Bad Request` | Invalid input | `retail < wholesale`, unknown body key, negative stock, `currency` ≠ `LKR` |
| `401 Unauthorized` | Missing or invalid token | Expired GAS token, wrong JWT secret |
| `403 Forbidden` | Authenticated but not authorised | Vendor accessing another vendor's shop, refresh token used on write route |
| `404 Not Found` | Resource missing or hidden | Hidden product via public direct link, unknown shop slug |
| `409 Conflict` | Stale quote or insufficient stock | Quote token mismatch, product sold out between quote and create |

**Error body**
```json
{ "statusCode": 400, "message": "Selling price must meet the wholesale floor in LKR", "error": "Bad Request" }
```

---

## 10. Open Decisions

| # | Decision | Resolution |
|---|---|---|
| 1 | **First vendor login** — do pre-existing catalog products appear as New? | **No.** `previousLoginAt: null` → `firstLogin: true`. All products have `isNew: false`. Products added after this login are New at the _next_ login. |
| 2 | **Existing vendor products** — which become master products? | **None yet.** Central catalog starts empty. Existing products and order history are preserved outside `wholesale_catalog`. Raise a task before converting any legacy product. |
| 3 | **Subscriptions / bundles** — block catalog/publication/checkout? | **No.** Billing records and existing Super Admin billing tools are kept. No subscription check gates wholesale operations. |
| 4 | **Variant pricing** | **Per-variant override.** Each variant's `sellingPrice` is set independently and must meet its own wholesale floor. |
| 5 | **Override currency** | **LKR only.** Wholesale prices and vendor overrides are stored and enforced in LKR. The existing `price_currency` / `display_currency` columns are retained. |
| 6 | **First-login label** | Pending owner decision. The API returns `firstLogin: true` and `previousLoginAt: null`. UI copy (e.g. "Welcome — no New products yet" vs. another message) is a frontend concern. |

---

*Last updated: 2026-11-30 by wholesale-backend implementation agent.*
