# Facebook Page & Marketplace Integration Guide

This guide explains how the Facebook integration works across `wholesale-backend` and `wholesale-admin-frontend`, how to configure a Meta App locally, and how vendors connect a Facebook Page and publish products.

---

## 1. What It Does

Main vendors (`role: 'vendor'`, `roleType: 'vendor'`) can:

1. **Connect a Facebook Page** under **Settings > Facebook** using Facebook Login for Business (server-side OAuth).
2. **Post published store products to their connected Facebook Page** directly from **My Store Listings**, linking customers back to that vendor's storefront so orders are credited to them.
3. **Prepare a manual Facebook Marketplace listing** using the **List on Marketplace** helper dialog on **My Store Listings**.

### Difference between Page Post, Share to Facebook, and Marketplace Helper

| Feature | Where it lives | How it works | Status |
| --- | --- | --- | --- |
| **Post to Facebook Page** | **My Store Listings** → `Post to Facebook Page` button (published listings only) | Server-side Graph API post using the vendor's encrypted Page token. Posts photo, title, price, plain-text description, and the vendor's store product link. Saves `fb_post_id` and status in MySQL, prevents duplicates, and supports retry on failure. | Active |
| **List on Marketplace** | **My Store Listings** → `List on Marketplace` button | Manual helper dialog with copy buttons (title, numeric price, plain-text description, storefront link on published items), image download, and a link to `https://www.facebook.com/marketplace/create/item`. No Facebook automation is used. | Active |
| **Share to Facebook** (in Product Preview drawer) | **Product Preview Drawer** (`CatalogSocialShareSection.jsx`) | Client-side Facebook JS SDK / native share block (`SocialShareService.js`). Facebook and Instagram buttons are currently marked `disabled: true` (*"This feature is still under development."*). Only WhatsApp sharing is active there. | Disabled in UI |

---

## 2. Meta App Setup

1. Create or open an app in the [Meta App Dashboard](https://developers.facebook.com/apps/).
2. Add the **Facebook Login for Business** product/use case.
3. Under **Facebook Login for Business > Configurations**, create a configuration (`META_CONFIG_ID`) that requests a **User / Page access token** with these three permissions:
   - `pages_show_list`
   - `pages_read_engagement`
   - `pages_manage_posts`
4. Under **Facebook Login for Business > Settings**, add your exact backend callback URL to **Valid OAuth Redirect URIs**, matching `META_REDIRECT_URI`:
   - Example local URL (using default port `9001`): `http://localhost:9001/v1/meta/callback`
   - If your local backend runs on a different `PORT` (for example `4466`), use `http://localhost:4466/v1/meta/callback`.
5. Copy these values from **App Settings > Basic** and **Configurations**:
   - **App ID** → `META_APP_ID`
   - **App Secret** → `META_APP_SECRET` (backend only, never commit or expose to frontend)
   - **Configuration ID** → `META_CONFIG_ID`

---

## 3. Local Setup

### 3.1 Backend environment (`wholesale-backend/.env`)

Copy `.env.example` to `.env` and fill in your local database, auth, and Meta values:

```bash
cp .env.example .env
```

Generate a 32-byte encryption key for `META_TOKEN_ENCRYPTION_KEY`:

```bash
openssl rand -hex 32
```

Verify the Meta and public URL variables in `wholesale-backend/.env`:

| Variable | Required | Purpose |
| --- | --- | --- |
| `META_APP_ID` | Yes | Meta App ID |
| `META_APP_SECRET` | Yes | Meta App Secret |
| `META_CONFIG_ID` | Yes | Facebook Login for Business Configuration ID |
| `META_REDIRECT_URI` | Yes | Backend callback URL (`http://localhost:<PORT>/v1/meta/callback`) |
| `META_TOKEN_ENCRYPTION_KEY` | Yes | 64-char hex or 32-byte base64 key for AES-256-GCM token encryption |
| `META_GRAPH_API_VERSION` | Yes | Graph API version (e.g., `v21.0`) |
| `FRONTEND_URL` | Yes | Vendor admin frontend origin (`http://localhost:5175` by default in `vite.config.js`) |
| `META_FRONTEND_CALLBACK_PATH` | Optional (set `/settings/facebook`) | Frontend path appended to `FRONTEND_URL` on OAuth callback (code defaults to `/vendor/settings/facebook`, so set `/settings/facebook`) |
| `STOREFRONT_ORIGIN` | Yes (unless `STOREFRONT_URL` or `SHOP_BASE_DOMAIN` is set) | Root customer storefront URL used to build `https://<shop-slug>.<domain>/products/<product-slug>/<product-id>` |
| `SHOP_BASE_DOMAIN` | Fallback if `STOREFRONT_ORIGIN`/`STOREFRONT_URL` is unset | Base storefront domain without scheme (e.g., `example.com`) |
| `API_BASE_URL_MEDIA` | Yes for filename-based photos (falls back to `API_BASE_URL`) | Public backend API base URL (including `/v1` or `/api/v1`) used to build `/media/<filename>?type=brand` URLs |
| `META_WEB_BASE_URL` | Optional | Overrides `https://www.facebook.com` when building `postUrl` |

### 3.2 Frontend environment (`wholesale-admin-frontend/.env`)

Copy `.env.example` to `.env` if needed and set:

| Variable | Required | Purpose |
| --- | --- | --- |
| `VITE_BASE_URL` | Yes | Backend API base URL including `/v1` (e.g., `http://localhost:9001/v1`) |
| `VITE_CUSTOMER_URL` | Yes (for storefront links) | Customer storefront root URL (used in **List on Marketplace** and Shop Information) |
| `PORT` | Optional | Vite dev/preview port (defaults to `5175`) |
| `VITE_META_APP_ID` | Optional (not used by active flow) | Only read by the currently disabled `CatalogSocialShareSection` client SDK helper |

### 3.3 Database Migrations

Two Meta migrations live in `wholesale-backend/src/database/migrations/`:

1. `1798070400000-MetaPageConnection.ts` — creates `meta_oauth_states`, `meta_connections`, and `meta_selected_pages`.
2. `1798156800000-MetaProductPosts.ts` — creates `meta_product_posts`.

Run migrations (with `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_USER`, `DATABASE_PASSWORD`, `DATABASE_NAME` pointing to MySQL):

```bash
npm run migration:run
```

*(Note: if `DATABASE_SYNCHRONIZE=true` is enabled in local development, TypeORM also syncs entities automatically on startup, but keep migrations up to date and run `npm run migration:run` for staging/production.)*

### 3.4 Run Both Apps

Backend (`wholesale-backend`):

```bash
npm install
npm run start:dev
```

Frontend (`wholesale-admin-frontend`):

```bash
npm install
npm run dev
```

---

## 4. How a Vendor Connects a Facebook Page

1. Log in to the vendor dashboard as a **main vendor** (`role: 'vendor'`, `roleType: 'vendor'`).
2. Open **SYSTEM SETTINGS > BUSINESS SETUP > Facebook** in the sidebar (or open **Settings** from the sidebar / profile menu and select the **Facebook** tab).
   - Direct URL: `/settings/facebook`
3. Click **Connect Facebook**.
   - Frontend calls `GET /v1/meta/connect` and redirects the browser to Facebook's Business Login dialog.
4. Approve all requested permissions and grant access to the Facebook Page(s) you manage.
5. Facebook redirects back to `GET /v1/meta/callback`, which exchanges the authorization code for a long-lived user token, checks all 3 required permissions, encrypts and saves the token, and redirects to `/settings/facebook?meta_status=connected`.
6. The UI fetches `GET /v1/meta/pages`. Choose an eligible Page (must have `CREATE_CONTENT` task permission and not already be claimed by another vendor) and click **Connect Selected Page** (`POST /v1/meta/pages/select`).
7. Once connected, **Settings > Facebook** displays the connected Page and Facebook account with **Change Page**, **Reconnect**, and **Disconnect** (`POST /v1/meta/disconnect`) controls.

---

## 5. How to Post a Product

1. Open **PRODUCT MANAGEMENT > MY STORE PRODUCTS > My Store Listings** (`/catalog/my-products`) as the owning main vendor.
2. Make sure the product's **Show in Store** switch is enabled (**Visible** / published). The **Post to Facebook Page** button appears only on published products.
3. Click **Post to Facebook Page** in the **Facebook** column.
4. The confirm dialog loads `GET /v1/meta/posts/preview/:productId` and shows:
   - Connected Facebook Page name
   - Product photo preview
   - Product title, formatted price, and plain-text description
   - Public vendor storefront link (`https://<shop-slug>.<domain>/products/<product-slug>/<listing-id>`)
5. Click **Confirm & Post to Facebook Page** (`POST /v1/meta/posts`).

### Post Statuses

- **Not posted**: Shows **Post to Facebook Page** button.
- **`PENDING`**: Request in progress; button is disabled (`Posting...`) and a database write lock prevents concurrent duplicate posts.
- **`POSTED`**: Saves `fb_post_id`, `post_url`, and `posted_at`; displays a green **Posted** chip linking to the post on Facebook. Re-posting the same product is blocked (`409 Conflict`).
- **`FAILED`**: Saves the error message; displays a **Failed** chip (hover to see the error) and a **Retry** button that re-opens the preview dialog.

---

## 6. How to Use the Marketplace Helper

1. On **My Store Listings** (`/catalog/my-products`), click **List on Marketplace** on a product row.
2. Use the copy buttons in the dialog to copy **Title**, **Price** (numeric value), **Description** (HTML stripped to plain text), and **Storefront Product Link** (shown for published listings).
3. Click **Download Image** to save the product photo (if CORS blocks direct file download, the image opens in a new tab so you can save it).
4. Click **Open Facebook Marketplace** (`https://www.facebook.com/marketplace/create/item`) and manually paste the details and upload the downloaded photo on Facebook.

---

## 7. API Endpoints & Database Tables

All routes below are mounted under `/v1/meta` (`MetaController` with `UnifiedRolesGuard`).

### Endpoints

| Method & Path | Auth | Purpose |
| --- | --- | --- |
| `GET /v1/meta/connect` | Main vendor (`@Roles('vendor')`, `roleType === 'vendor'`) | Creates single-use hashed OAuth state and returns `{ url, expiresAt }` |
| `GET /v1/meta/callback` | `@Public()` | Verifies OAuth state, exchanges code for long-lived user token, checks permissions, saves connection, redirects to frontend |
| `GET /v1/meta/pages` | Main vendor | Lists managed Facebook Pages with `canCreateContent`, `isSelected`, and `connectedToOtherVendor` flags |
| `POST /v1/meta/pages/select` | Main vendor | Body `{ pageId }`; verifies `CREATE_CONTENT` and uniqueness, encrypts and saves Page token |
| `GET /v1/meta/status` | Main vendor | Returns connection status, permissions, Meta user, and selected Page (no tokens returned) |
| `POST /v1/meta/disconnect` | Main vendor | Deletes selected Page, connection, and pending OAuth states for the vendor |
| `GET /v1/meta/posts` | Main vendor | Lists the vendor's `meta_product_posts` statuses |
| `GET /v1/meta/posts/preview/:productId` | Main vendor | Returns preview payload (`photoUrl`, `productUrl`, `formattedPrice`, `message`, `existingPost`) for an owned published listing |
| `POST /v1/meta/posts` | Main vendor | Body `{ productId }`; posts photo/feed via Page token, prevents duplicates, saves `fb_post_id` / status |

### Database Tables

| Table | Purpose | Key Constraints / Security |
| --- | --- | --- |
| `meta_oauth_states` | Short-lived OAuth CSRF state tokens (10 min TTL) | Stores SHA-256 `state_hash` (`UQ_meta_oauth_states_state_hash`); consumed once (`used_at`) |
| `meta_connections` | Connected Meta user & long-lived user token per vendor | Unique per `vendor_id`; `encrypted_user_token` encrypted with AES-256-GCM (`@Exclude()`) |
| `meta_selected_pages` | Selected Facebook Page & Page token per vendor | Unique per `vendor_id` and unique per `page_id` (one vendor per Page); `encrypted_page_token` encrypted with AES-256-GCM (`@Exclude()`) |
| `meta_product_posts` | Facebook Page post tracking per store listing | Unique `(vendor_id, product_id)`; cascades from `vendors`, `shops`, and `products`; tracks `status`, `fb_post_id`, `post_url`, `product_url`, `error_message` |

---

## 8. Troubleshooting Common Errors

- **`meta_status=cancelled`**: The vendor clicked Cancel on Facebook's login dialog. No changes were saved; click **Connect Facebook** to try again.
- **`meta_error=invalid_or_expired_state`**: The OAuth state expired (>10 minutes) or was already used. Start again from **Settings > Facebook**.
- **`meta_error=missing_permissions`**: One or more of `pages_show_list`, `pages_read_engagement`, `pages_manage_posts` were declined. Reconnect and approve all permissions.
- **`meta_error=meta_not_configured` / `503 ServiceUnavailableException`**: Required `META_*` or public URL env vars (`STOREFRONT_ORIGIN` / `SHOP_BASE_DOMAIN` / `API_BASE_URL_MEDIA`) are missing or still set to `replace_me`.
- **`403 Forbidden` ("Only main vendor owners...")**: Logged in as a sub-vendor (`roleType: 'sub-vendor'`) or admin. Only the owning main vendor (`roleType: 'vendor'`) can connect Pages or publish.
- **No Pages returned / missing `CREATE_CONTENT`**: Make sure the Facebook account manages a Facebook Page, selected that Page during Business Login, and has content creation permissions (`CREATE_CONTENT`).
- **`409 Conflict` when selecting a Page**: That Facebook Page is already linked to another vendor account.
- **`409 Conflict` when posting a product**: That product was already posted (`POSTED`) or another post request is currently in progress (`PENDING`).
- **`401` / token expired or revoked (Graph error code `190`)**: Reconnect the Facebook account from **Settings > Facebook**.
- **Image download opens a new tab instead of saving directly**: The media server does not send CORS headers allowing browser `fetch()`; save the image manually from the opened tab.

---

## 9. Limits & Meta Platform Constraints

- **Localhost URLs**: Meta's servers cannot crawl `localhost` product links or fetch images from `http://localhost:...` via `url`. Note that if a product image file exists locally in `assets/brand/` on the backend, `MetaService` uploads the image bytes directly (`source` multipart upload), which still works in local development; otherwise `API_BASE_URL_MEDIA` must be publicly reachable over HTTPS.
- **Unpublished (Development mode) Meta app**: While the Meta app is in Development mode, only users listed under **App Roles** (Admins, Developers, Testers) can authorize and post to Pages they manage.
- **App Review**: Before non-role/external vendors can connect Pages in Live mode, Meta App Review must approve `pages_show_list`, `pages_read_engagement`, and `pages_manage_posts`.
- **Business Verification**: Meta Business Portfolio verification is required by Meta for Live-mode Login for Business and advanced Page permissions.
- **No Facebook Marketplace API**: Meta does not provide a public Graph API for third-party apps to publish individual vendor listings to Facebook Marketplace. Use the manual **List on Marketplace** helper instead.
