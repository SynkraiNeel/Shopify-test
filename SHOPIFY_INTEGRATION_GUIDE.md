# Shopify Integration Guide

## Local Development, OAuth Setup, App Creation & Data Access

**Project:** GrowthOAS (SynkrAI D2C SaaS Backend)  
**Audience:** Backend developers (including first-time Shopify integrators)  
**Environment focus:** Local Development → UAT → Production  
**Document type:** Internal engineering documentation  

---

## Table of Contents

1. [Overview](#1-overview)
2. [Architecture](#2-architecture)
3. [Prerequisites](#3-prerequisites)
4. [Running the Backend](#4-running-the-backend)
5. [Install and Configure ngrok](#5-install-and-configure-ngrok)
6. [Create Shopify Partner Account](#6-create-shopify-partner-account)
7. [Create Development Store](#7-create-development-store)
8. [Create Shopify App](#8-create-shopify-app)
9. [Configure Shopify App](#9-configure-shopify-app)
10. [Configure API Scopes](#10-configure-api-scopes)
11. [Configure Local Environment](#11-configure-local-environment)
12. [Run Local OAuth Flow](#12-run-local-oauth-flow)
13. [Verify Data Access](#13-verify-data-access)
14. [Merchant Connection Flow](#14-merchant-connection-flow)
15. [Internal Team Workflow](#15-internal-team-workflow)
16. [Security Best Practices](#16-security-best-practices)
17. [Troubleshooting](#17-troubleshooting)
18. [Production Migration](#18-production-migration)
19. [API Reference](#19-api-reference)
20. [Final Checklist](#20-final-checklist)

---

## 1. Overview

### 1.1 What is Shopify?

Shopify is an e-commerce platform used by merchants to create and operate online stores. Merchants manage products, orders, customers, inventory, payments, and analytics inside Shopify Admin.

GrowthOAS does **not** replace Shopify. GrowthOAS connects to Shopify so SynkrAI can analyze and operate on D2C store data (products, orders, customers, analytics) on behalf of the merchant.

### 1.2 What is a Shopify Partner Account?

A **Shopify Partner Account** is an account for developers and agencies.

You use it to:

| Capability | Purpose |
|---|---|
| Create apps | Build the GrowthOAS Shopify App |
| Create development stores | Free test stores for OAuth and API testing |
| Manage app credentials | Client ID / Client Secret |
| Configure OAuth redirect URLs | Point Shopify back to GrowthOAS |
| Distribute apps | Later: UAT / production distribution |

> **Important:** The Partner account belongs to **our company** (SynkrAI / GrowthOAS). Merchants do **not** need a Partner account. Merchants only need a Shopify store and must install/authorize our app.

### 1.3 What is a Development Store?

A **Development Store** is a free, non-production Shopify store created from the Partner Dashboard.

Use it to:

- Install your app during local development
- Test OAuth without charging a real merchant
- Call Admin API endpoints safely
- Validate scopes and token exchange

Limitations (high level):

- Not a live merchant store
- Some billing / paid features may be limited
- Intended for development and testing only

### 1.4 What is a Shopify App?

A **Shopify App** is a registered application in Shopify that can request permission to access store data through OAuth.

For GrowthOAS, the app is the legal/technical identity that merchants authorize.

Once authorized, Shopify issues an **access token**. GrowthOAS uses that token to call the Admin API.

### 1.5 Partner Account vs Development Store vs Public App vs Custom App

| Concept | Who owns it? | What is it? | GrowthOAS usage |
|---|---|---|---|
| **Partner Account** | SynkrAI / GrowthOAS team | Developer organization | Create apps + test stores |
| **Development Store** | SynkrAI (test) | Fake/test merchant store | Local OAuth verification |
| **Public App** | SynkrAI | One app many merchants can install | Target model for GrowthOAS SaaS |
| **Custom App** | Usually one merchant | App locked to one store / limited distribution | Not the GrowthOAS SaaS model |

#### Public App (what GrowthOAS needs)

- One official GrowthOAS app under our Partner account
- Many merchants can install the same app
- Each install creates a unique access token for that shop
- Fits multi-tenant SaaS

#### Custom App (usually not our SaaS model)

- Typically tied to a single store or limited distribution
- Useful for one-off merchant integrations
- Not ideal for “any merchant clicks Connect Shopify”

### 1.6 Why GrowthOAS Needs a Shopify App

GrowthOAS needs Shopify data such as:

- Products
- Orders
- Customers
- Analytics

Shopify will not give that data unless the merchant explicitly authorizes an app.

The Shopify App is that authorization vehicle.

### 1.7 Credentials Model (Critical)

GrowthOAS **never** asks for or stores a merchant’s Shopify username/password.

Instead:

1. Merchant clicks **Connect Shopify** in GrowthOAS
2. Merchant is redirected to Shopify
3. Merchant logs into Shopify (on Shopify’s site)
4. Merchant reviews permissions and clicks **Install**
5. Shopify returns an authorization `code`
6. GrowthOAS backend exchanges the code for an `access_token`
7. GrowthOAS stores the token securely and fetches data

### 1.8 OAuth Flow Diagram

```text
Merchant
   │
   ▼
GrowthOAS UI / Backend
   │
   │  GET /api/v1/connections/shopify/authorize?shop=...
   ▼
Redirect to Shopify OAuth
   │
   ▼
Merchant clicks Install / Approve
   │
   ▼
Shopify redirects to callback with Authorization Code
   │
   ▼
GrowthOAS Backend exchanges Code
   │
   ▼
Access Token (shpat_...)
   │
   ▼
GrowthOAS fetches store data via Admin API
   (products, orders, customers, analytics)
```

---

## 2. Architecture

### 2.1 Local Verification Architecture

```text
Browser
   │
   ▼
GrowthOAS Backend (localhost:5000)
   │
   ▼
ngrok HTTPS Tunnel
   │
   ▼
Shopify OAuth (authorize + callback)
   │
   ▼
Shopify Admin API
   │
   ├── /shop.json
   ├── /products.json
   ├── /orders.json
   ├── /customers.json
   └── analytics endpoints
```

### 2.2 Why ngrok Exists

Shopify OAuth requires a **public HTTPS callback URL**.

`http://localhost:5000` is not reachable by Shopify’s servers.

ngrok creates a temporary public HTTPS URL that forwards to your local backend:

```text
https://abcd1234.ngrok-free.app  →  http://localhost:5000
```

### 2.3 Component Responsibilities

| Component | Responsibility |
|---|---|
| Browser | Starts OAuth, shows install screen, receives final JSON |
| GrowthOAS Backend | Builds authorize URL, validates state, exchanges code, calls Admin API |
| ngrok | Exposes local backend publicly over HTTPS |
| Shopify OAuth | Authenticates merchant and issues authorization code |
| Shopify Admin API | Serves store data when a valid access token is presented |

### 2.4 Data Access Layer (after OAuth)

```text
GrowthOAS Backend
        │
        │  Header: X-Shopify-Access-Token: shpat_xxx
        ▼
Shopify Admin API ({shop}/admin/api/2024-01/...)
        │
        ├── Products
        ├── Orders
        ├── Customers
        └── Analytics
```

---

## 3. Prerequisites

Before starting, ensure the following are ready.

| Tool | Why you need it |
|---|---|
| **Node.js (LTS)** | Runtime for the Express + TypeScript backend |
| **npm** | Install dependencies and run scripts |
| **Git** | Clone / version the project |
| **VS Code** (or similar) | Edit code and `.env` |
| **ngrok** | Expose localhost to Shopify over HTTPS |
| **Shopify Partner Account** | Create app + development store |
| **Development Store** | Test install / OAuth without a live merchant |
| **Postman** (optional) | Manually call Admin API after token is received |
| **Browser** | Complete OAuth install UI |

### Quick checks

```bash
node -v
npm -v
ngrok version
```

---

## 4. Running the Backend

This repository is a **local Shopify OAuth verification backend** structured like the future GrowthOAS Connections module.

### 4.1 Project structure (relevant parts)

```text
src/
├── app.ts
├── server.ts
├── config/
│   ├── env.ts
│   └── shopify.ts
├── routes/
│   ├── health.routes.ts
│   └── shopify.routes.ts
├── controllers/
│   └── shopify.controller.ts
├── services/
│   └── shopify.service.ts
├── utils/
│   ├── generateState.ts
│   ├── http.ts
│   └── stateStore.ts
├── types/
│   └── shopify.types.ts
└── middleware/
    └── errorHandler.ts
```

### 4.2 Install dependencies

From the project root:

```bash
npm install
```

### 4.3 Create environment file

```bash
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Fill values after you create the Shopify app and start ngrok (Sections 5–11).

Minimum variables:

```env
PORT=5000
SHOPIFY_API_KEY=
SHOPIFY_API_SECRET=
SHOPIFY_CALLBACK_URL=https://xxxx.ngrok-free.app/api/v1/connections/shopify/callback
SHOPIFY_SCOPES=read_products,read_orders,read_customers,read_analytics
SHOPIFY_API_VERSION=2024-01
```

> **Note:** The server will refuse to start if `SHOPIFY_API_KEY`, `SHOPIFY_API_SECRET`, or `SHOPIFY_CALLBACK_URL` are missing.

### 4.4 Start the backend

```bash
npm run dev
```

Expected console output (similar to):

```text
Server running on http://localhost:5000
Health check: http://localhost:5000/health
Authorize: http://localhost:5000/api/v1/connections/shopify/authorize?shop=YOUR_STORE.myshopify.com
Callback URL (must match Shopify app + .env): https://....ngrok-free.app/api/v1/connections/shopify/callback
```

### 4.5 Verify health

Open or curl:

```text
GET http://localhost:5000/health
```

Expected:

```json
{
  "status": "ok"
}
```

---

## 5. Install and Configure ngrok

### 5.1 What is ngrok?

ngrok is a tunneling tool that creates a secure public URL that forwards traffic to a local port.

### 5.2 Why Shopify cannot use localhost

Shopify’s OAuth servers must call your **callback URL** after the merchant installs the app.

They cannot reach `http://localhost:5000` on your machine.

### 5.3 How ngrok solves this

```text
Shopify  →  https://xxxx.ngrok-free.app/...  →  ngrok cloud  →  http://localhost:5000/...
```

### 5.4 Install ngrok

1. Download from [https://ngrok.com/download](https://ngrok.com/download)
2. Install for your OS
3. Verify:

```bash
ngrok version
```

### 5.5 Create ngrok account and auth token

1. Sign up at [https://ngrok.com](https://ngrok.com)
2. Copy your authtoken from the dashboard
3. Configure locally:

```bash
ngrok config add-authtoken YOUR_TOKEN
```

Verify:

```bash
ngrok config check
```

### 5.6 Start the tunnel

With the backend running on port `5000`:

```bash
ngrok http 5000
```

### 5.7 Understanding the ngrok screen

Typical fields:

| Field | Meaning |
|---|---|
| **Session Status** | Tunnel online / offline |
| **Account** | Your ngrok account |
| **Forwarding** | Public URL → local target |
| **Web Interface** | Local inspector (often `http://127.0.0.1:4040`) |

Example Forwarding line:

```text
https://4fd2-2401-4900.ngrok-free.app -> http://localhost:5000
```

### 5.8 Which URL to copy

Copy **only the HTTPS URL**:

```text
https://4fd2-2401-4900.ngrok-free.app
```

> **Warning:** Never use the HTTP forwarding URL for Shopify. Shopify requires HTTPS for OAuth redirect URLs.

### 5.9 Verify tunnel reaches backend

Open:

```text
https://YOUR_NGROK_HOST/health
```

Expected:

```json
{
  "status": "ok"
}
```

If this fails, Shopify cannot reach your callback either.

### 5.10 Free ngrok caveats

- The free subdomain **changes** when you restart ngrok
- Every time it changes, update:
  - Shopify App URL
  - Shopify Allowed redirection URL(s)
  - `.env` → `SHOPIFY_CALLBACK_URL`
- Then restart the backend

---

## 6. Create Shopify Partner Account

### 6.1 Open Partners

Go to: [https://partners.shopify.com](https://partners.shopify.com)

### 6.2 Create Partner Account

1. Click **Join now** / **Sign up**
2. Sign in with Shopify ID (or create one)
3. Complete partner profile / business information as prompted

Typical fields you may see:

| Field | Guidance |
|---|---|
| Business name | SynkrAI / GrowthOAS company name |
| Business type | Agency / Software / Developer (as applicable) |
| Contact email | Company engineering email |

### 6.3 Verification

Shopify may ask for additional verification depending on region/account status. Complete any email verification prompts before creating apps/stores.

### 6.4 Partner Dashboard

After login you should see areas such as:

- **Apps**
- **Stores**
- **Payouts**
- **Settings**

For GrowthOAS local setup you mainly need **Apps** and **Stores**.

---

## 7. Create Development Store

### 7.1 Why a Development Store?

You need a merchant-like Shopify Admin environment to:

- Install your app
- Approve OAuth scopes
- Produce a real access token
- Call Admin API endpoints

### 7.2 Steps

Partner Dashboard:

```text
Stores → Add store → Development store → Test an app
```

Recommended naming:

```text
growthoas-test
```

Resulting domain example:

```text
growthoas-test.myshopify.com
```

### 7.3 After creation

Verify admin access:

```text
https://growthoas-test.myshopify.com/admin
```

You should land in Shopify Admin for the development store.

### 7.4 Limitations to remember

- This is a test store, not production commerce
- Use it only for OAuth / API verification
- Real merchants will later install the same app into their real stores

---

## 8. Create Shopify App

### 8.1 Steps

Partner Dashboard:

```text
Apps → Create app → Create app manually
```

App name:

```text
GrowthOAS
```

### 8.2 Why “Create app manually”?

| Option | When to use |
|---|---|
| Create app manually | Full control of redirect URLs, scopes, credentials — best for backend OAuth |
| Shopify CLI / templates | Faster scaffolding for embedded React apps; not required for this local backend verification |

For this GrowthOAS local OAuth backend, **Create app manually** is the correct choice.

### 8.3 Public App vs Custom App (decision)

For GrowthOAS SaaS:

- Prefer a **public / multi-merchant installable app** model
- One GrowthOAS app → many merchant installs
- Each install yields a unique shop token

Do **not** create a separate custom app inside every merchant’s Shopify Admin. That does not scale and forces merchants into developer setup work.

---

## 9. Configure Shopify App

After the app is created, open **App setup** / configuration screens.

### 9.1 Credentials (Client ID / Client Secret)

Locate:

```text
Client ID  (also called API key)
Client secret
```

Copy both into `.env`:

```env
SHOPIFY_API_KEY=...
SHOPIFY_API_SECRET=...
```

> **Warning:** Treat the Client Secret like a password. Never commit it to Git. Never share it in chat/screenshots for production.

### 9.2 App URL

For local development, set App URL to your ngrok HTTPS root:

```text
https://4fd2-2401-4900.ngrok-free.app
```

| Environment | Example App URL |
|---|---|
| Local | `https://xxxx.ngrok-free.app` |
| UAT | `https://d2c-saas-uat.duckdns.org` |
| Production | your production HTTPS domain |

### 9.3 Allowed redirection URL(s)

This is the most important OAuth setting.

Local value must be exactly:

```text
https://4fd2-2401-4900.ngrok-free.app/api/v1/connections/shopify/callback
```

It must match:

1. Shopify Partner App redirect allowlist
2. `.env` → `SHOPIFY_CALLBACK_URL`
3. The `redirect_uri` used when building the authorize URL

Even one character difference causes:

```text
redirect_uri_mismatch
```

Common mistakes:

| Mistake | Result |
|---|---|
| Missing `/callback` | mismatch |
| `http://` instead of `https://` | rejected / mismatch |
| Trailing slash inconsistency | mismatch |
| Old ngrok subdomain after restart | mismatch |
| Using UAT domain while testing local | wrong environment |

### 9.4 Embedded App

For this local verification backend:

- You do **not** need a full embedded Admin UI yet
- OAuth still works with redirect-based install/authorize

If Shopify asks about embedding:

- For pure backend OAuth verification, keep configuration minimal
- Embedded UX can be added later in GrowthOAS product UI

### 9.5 Distribution

Distribution controls who can install the app.

| Stage | Typical approach |
|---|---|
| Local / early UAT | Restricted / development installs |
| Production SaaS | Public distribution / listing process as required |

You can develop and test with Partner + development store before full public distribution.

### 9.6 Admin API access

Ensure Admin API is enabled for the app and scopes are selected (next section).

Without scopes, OAuth may succeed but data endpoints return permission errors.

---

## 10. Configure API Scopes

### 10.1 Least privilege

Request only what GrowthOAS currently needs.

For v1 local verification:

```text
read_products
read_orders
read_customers
read_analytics
```

Avoid write scopes during early development unless a feature explicitly requires them.

### 10.2 Scope reference

| Scope | What it unlocks | Example use in GrowthOAS |
|---|---|---|
| `read_products` | Product catalog, variants, images | Product sync / enrichment |
| `read_orders` | Order history, line items, totals | Revenue / funnel analysis |
| `read_customers` | Customer profiles / contact data (per Shopify rules) | Cohort / retention analysis |
| `read_analytics` | Analytics-related access | Performance insights |

Exact available resources still depend on Shopify API version and endpoint.

### 10.3 How scopes appear to merchants

During install, Shopify shows the merchant a permissions screen.

That screen is generated from the scopes you request.

Merchants are authorizing **GrowthOAS** to read those categories of data — not sharing their password with us.

### 10.4 Changing scopes later

If you add scopes after merchants already installed:

- Existing tokens may not include new scopes
- Merchants typically need to re-authorize / reinstall
- Plan scope changes carefully

---

## 11. Configure Local Environment

### 11.1 Complete `.env` example

```env
PORT=5000

SHOPIFY_API_KEY=your_client_id_here
SHOPIFY_API_SECRET=your_client_secret_here

SHOPIFY_CALLBACK_URL=https://4fd2-2401-4900.ngrok-free.app/api/v1/connections/shopify/callback

SHOPIFY_SCOPES=read_products,read_orders,read_customers,read_analytics

SHOPIFY_API_VERSION=2024-01
```

### 11.2 Variable reference

| Variable | Required | Description |
|---|---|---|
| `PORT` | No (default 5000) | Local Express listen port |
| `SHOPIFY_API_KEY` | Yes | Shopify App Client ID |
| `SHOPIFY_API_SECRET` | Yes | Shopify App Client Secret |
| `SHOPIFY_CALLBACK_URL` | Yes | Exact OAuth redirect URI |
| `SHOPIFY_SCOPES` | Recommended | Comma-separated scopes requested at authorize time |
| `SHOPIFY_API_VERSION` | Recommended | Admin API version used for verification calls |

### 11.3 Restart after changes

Any `.env` change requires restart:

```bash
npm run dev
```

Also keep ngrok running in a separate terminal.

---

## 12. Run Local OAuth Flow

### 12.1 Preconditions checklist

- [ ] Backend running on port 5000
- [ ] `GET /health` returns ok locally
- [ ] ngrok forwarding HTTPS → 5000
- [ ] Tunnel `/health` returns ok
- [ ] Shopify App URL = ngrok HTTPS root
- [ ] Redirect URL = ngrok callback path
- [ ] `.env` matches Shopify credentials + callback
- [ ] Development store exists

### 12.2 Start OAuth

Open in browser:

```text
https://YOUR_NGROK_HOST/api/v1/connections/shopify/authorize?shop=growthoas-test.myshopify.com
```

Local equivalent (also works, but final callback still needs public HTTPS):

```text
http://localhost:5000/api/v1/connections/shopify/authorize?shop=growthoas-test.myshopify.com
```

### 12.3 What the backend does on `/authorize`

1. Validates `shop` format (`*.myshopify.com`)
2. Generates random `state`
3. Stores `state` in memory (CSRF protection)
4. Redirects browser to Shopify authorize URL

### 12.4 Merchant install screen

Shopify will:

1. Ask you to log into the development store (if needed)
2. Show requested permissions
3. Ask you to **Install** / **Allow**

Click Install.

### 12.5 Callback

Shopify redirects to:

```text
https://YOUR_NGROK_HOST/api/v1/connections/shopify/callback?code=...&shop=...&state=...
```

Backend then:

1. Validates required params (`code`, `shop`, `state`)
2. Validates `state` (CSRF)
3. Exchanges `code` for `access_token`
4. Calls `GET /admin/api/2024-01/shop.json`
5. Returns JSON success payload
6. Logs token to server console

### 12.6 Expected success response

```json
{
  "success": true,
  "message": "OAuth successful",
  "accessToken": "shpat_xxxxxxxxx",
  "scope": "read_products,read_orders,read_customers,read_analytics",
  "shop": {
    "name": "GrowthOAS Test",
    "domain": "growthoas-test.myshopify.com",
    "myshopifyDomain": "growthoas-test.myshopify.com",
    "currency": "USD",
    "email": "owner@example.com",
    "planName": "partner_test"
  }
}
```

### 12.7 What this proves

| Check | Proven by |
|---|---|
| App credentials valid | Token exchange succeeds |
| Redirect URL correct | Callback is hit without mismatch |
| State/CSRF works | Invalid/expired state is rejected |
| Token works | `shop.json` returns shop data |
| Admin API reachable | Successful authenticated GET |

> **Note (v1):** Token is returned in response + logged. No database persistence yet. In GrowthOAS Connections module, tokens will be stored encrypted per merchant.

---

## 13. Verify Data Access

After OAuth succeeds, use the access token against the Admin API.

### 13.1 Authentication header

All Admin API requests need:

```http
X-Shopify-Access-Token: shpat_xxxxxxxxx
```

Also send:

```http
Content-Type: application/json
Accept: application/json
```

Base pattern:

```text
https://{shop}.myshopify.com/admin/api/{version}/{resource}.json
```

Example shop:

```text
growthoas-test.myshopify.com
```

Example version:

```text
2024-01
```

### 13.2 Store information

```http
GET https://growthoas-test.myshopify.com/admin/api/2024-01/shop.json
```

Expected: shop name, currency, domain, plan, etc.

### 13.3 Products

```http
GET https://growthoas-test.myshopify.com/admin/api/2024-01/products.json
```

Requires: `read_products`

### 13.4 Orders

```http
GET https://growthoas-test.myshopify.com/admin/api/2024-01/orders.json?status=any
```

Requires: `read_orders`

> Tip: Development stores may have few/no orders until you create test orders.

### 13.5 Customers

```http
GET https://growthoas-test.myshopify.com/admin/api/2024-01/customers.json
```

Requires: `read_customers`

### 13.6 Collections

```http
GET https://growthoas-test.myshopify.com/admin/api/2024-01/custom_collections.json
```

```http
GET https://growthoas-test.myshopify.com/admin/api/2024-01/smart_collections.json
```

Often covered by product/catalog related permissions depending on endpoint and app configuration.

### 13.7 Inventory

```http
GET https://growthoas-test.myshopify.com/admin/api/2024-01/inventory_levels.json?location_ids=LOCATION_ID
```

Inventory endpoints may require additional scopes (for example inventory-related read scopes) beyond the v1 set. Add only when needed.

### 13.8 Analytics

Analytics access depends on the specific Shopify APIs and scopes enabled for your app.

For GrowthOAS:

- Start by confirming OAuth + core resources (shop/products/orders/customers)
- Then map analytics endpoints required by SynkrAI product features
- Keep `read_analytics` in scopes when your feature set needs it

### 13.9 Postman quick setup

1. Method: `GET`
2. URL: one of the endpoints above
3. Headers:
   - `X-Shopify-Access-Token: shpat_...`
   - `Accept: application/json`
4. Send

If you get `401` / `403`, see [Troubleshooting](#17-troubleshooting).

---

## 14. Merchant Connection Flow

This is how real customers connect Shopify to GrowthOAS.

### 14.1 End-user scenario

A merchant wants GrowthOAS to analyze their Shopify store.

They do **not** create a Shopify app.  
They do **not** give us their Shopify password.  
They only authorize our official GrowthOAS app.

### 14.2 Step-by-step

1. Merchant logs into GrowthOAS.
2. Merchant clicks **Connect Shopify**.
3. GrowthOAS asks for their shop domain (e.g. `brand-name.myshopify.com`) or discovers it via Shopify flow.
4. GrowthOAS redirects the browser to Shopify OAuth authorize URL.
5. Merchant logs into **their own** Shopify store (on Shopify).
6. Merchant reviews requested permissions (`read_products`, etc.).
7. Merchant clicks **Install App**.
8. Shopify redirects to GrowthOAS callback with `code`, `shop`, `state`.
9. GrowthOAS backend validates state and exchanges code for access token.
10. GrowthOAS securely stores the token against that merchant/tenant.
11. GrowthOAS begins syncing products, orders, customers, and analytics.

### 14.3 Security message for product / support teams

> Merchants never share Shopify passwords with GrowthOAS.  
> Authentication is handled by Shopify OAuth.  
> GrowthOAS only receives an access token for approved scopes.

---

## 15. Internal Team Workflow

### 15.1 One app, many merchants

```text
                    ┌──────────────────────────┐
                    │  SynkrAI Partner Account │
                    │  App: GrowthOAS          │
                    └────────────┬─────────────┘
                                 │
           ┌─────────────────────┼─────────────────────┐
           │                     │                     │
           ▼                     ▼                     ▼
   Merchant A Store       Merchant B Store       Merchant C Store
   token: shpat_A         token: shpat_B         token: shpat_C
           │                     │                     │
           └─────────────────────┼─────────────────────┘
                                 ▼
                         GrowthOAS Backend
                     (stores token per merchant)
```

### 15.2 Team rules

| Rule | Why |
|---|---|
| Create **one** official GrowthOAS Shopify App under company Partner account | Single identity, consistent scopes, simpler ops |
| Every merchant installs **the same** app into their own store | Multi-tenant SaaS model |
| Each install creates a **unique access token** | Tokens are shop-scoped |
| Backend always uses the token for that merchant | Prevents cross-tenant data leaks |
| Never ask merchants for Shopify login/password | OAuth is the only supported auth |
| Never ask merchants to create apps in their Admin for SaaS onboarding | Too much friction; wrong ownership model |

### 15.3 Who does what

| Role | Action |
|---|---|
| SynkrAI engineering | Owns Partner account, app credentials, backend OAuth |
| Merchant | Installs/authorizes GrowthOAS app on their store |
| GrowthOAS backend | Stores token, syncs data, serves insights |

### 15.4 Access model in one sentence

**Anyone who can sign into their Shopify store can grant GrowthOAS access by installing our app; GrowthOAS then fetches data using that store’s access token.**

---

## 16. Security Best Practices

### 16.1 OAuth only

Never collect Shopify passwords. Never scrape Admin login.

### 16.2 CSRF `state`

Always:

1. Generate random `state` at authorize time
2. Persist it server-side (memory for local v1; Redis/DB/session in production)
3. Validate and consume it on callback

This backend already does basic state validation.

### 16.3 HTTPS everywhere (non-local)

- Local: ngrok HTTPS in front of localhost
- UAT/Prod: real TLS certificates on public domains

### 16.4 Environment variables

- Keep secrets in `.env` / secret manager
- Never hardcode Client Secret or access tokens in source

### 16.5 Secret management

| Secret | Storage |
|---|---|
| `SHOPIFY_API_SECRET` | Env / secret manager |
| Merchant `access_token` | Encrypted DB (future GrowthOAS Connections) |
| ngrok authtoken | Local developer machine only |

### 16.6 Never commit secrets

Ensure `.env` is gitignored (already configured in this repo).

### 16.7 Token storage (future production)

When integrating into GrowthOAS Connections:

- Encrypt tokens at rest
- Scope tokens to tenant/merchant IDs
- Support revoke / uninstall cleanup
- Rotate app secrets carefully

### 16.8 Webhook verification (future)

When webhooks are added (app/uninstalled, orders/create, etc.):

- Verify HMAC signatures from Shopify
- Reject unsigned / invalid payloads

### 16.9 Rate limiting

Shopify enforces API rate limits.

Production sync jobs should:

- Use pagination
- Back off on `429`
- Avoid burst loops per shop

---

## 17. Troubleshooting

| Issue | Possible cause | Solution |
|---|---|---|
| `redirect_uri_mismatch` | Callback URL in authorize request ≠ Shopify allowlist / `.env` | Make all three identical (App redirect, `SHOPIFY_CALLBACK_URL`, authorize `redirect_uri`) |
| Invalid Client ID | Wrong `SHOPIFY_API_KEY` | Copy Client ID again from Partner Dashboard |
| Invalid Client Secret | Wrong `SHOPIFY_API_SECRET` | Rotate/copy secret; restart backend |
| Expired code | Auth code reused or delayed exchange | Restart OAuth from `/authorize`; exchange immediately |
| Invalid or expired OAuth state | Backend restarted (in-memory state lost) or callback delayed | Restart OAuth flow; keep same backend process during install |
| Shop mismatch for OAuth state | `shop` on callback differs from authorize shop | Use same `*.myshopify.com` domain end-to-end |
| `401 Unauthorized` on Admin API | Bad/missing access token | Re-run OAuth; check `X-Shopify-Access-Token` header |
| `403 Forbidden` | Missing scopes or restricted resource | Add required scopes and reinstall app |
| `404` on callback via ngrok | Wrong path or backend route not mounted | Confirm `/api/v1/connections/shopify/callback` exists; hit `/health` first |
| ngrok not working | Tunnel down / wrong port | Restart `ngrok http 5000`; verify forwarding target |
| Tunnel health fails, local health works | ngrok not pointing to backend | Ensure backend is on 5000 and ngrok targets 5000 |
| Free ngrok URL changed | ngrok restarted | Update App URL, redirect URL, and `.env`; restart backend |
| Shop not found / invalid shop | Bad shop domain format | Use `store-name.myshopify.com` only |
| Scopes missing in token | App scopes not saved / merchant installed older version | Update app scopes; reinstall / re-authorize |
| OAuth opens but install fails | Wrong store logged in | Log into the intended development/merchant store |
| Backend won’t start | Missing required env vars | Fill `SHOPIFY_API_KEY`, `SHOPIFY_API_SECRET`, `SHOPIFY_CALLBACK_URL` |
| Callback returns 400 Missing required parameters | Manual open of callback without query params | Expected; start from `/authorize` instead |
| Products/orders empty | Dev store has no sample data | Create test products/orders in Shopify Admin |

---

## 18. Production Migration

Promote only after local OAuth + Admin API verification succeed.

### 18.1 Path

```text
Local (ngrok) → UAT domain → Production domain
```

### 18.2 Replace URLs

#### Local

```text
App URL:      https://xxxx.ngrok-free.app
Redirect URL: https://xxxx.ngrok-free.app/api/v1/connections/shopify/callback
```

#### UAT example

```text
App URL:      https://d2c-saas-uat.duckdns.org
Redirect URL: https://d2c-saas-uat.duckdns.org/api/v1/connections/shopify/callback
```

#### Production

```text
App URL:      https://api.your-production-domain.com
Redirect URL: https://api.your-production-domain.com/api/v1/connections/shopify/callback
```

### 18.3 Update environment

```env
SHOPIFY_CALLBACK_URL=https://d2c-saas-uat.duckdns.org/api/v1/connections/shopify/callback
```

Keep the same:

- Client ID
- Client Secret
- Scopes (unless intentionally changing)

### 18.4 Restart and retest

1. Deploy/restart backend
2. Run OAuth against a test store on UAT
3. Confirm token + `shop.json`
4. Confirm products/orders/customers fetches
5. Only then promote to production

### 18.5 Why this order matters

| Stage | What you isolate |
|---|---|
| Local | OAuth logic, scopes, credentials, Admin API contract |
| UAT | Real domain, TLS, deployment config, env wiring |
| Production | Real merchants, persistence, monitoring, rate limits |

---

## 19. API Reference

Base local URL:

```text
http://localhost:5000
```

Public local URL (via ngrok):

```text
https://YOUR_NGROK_HOST
```

### 19.1 Health

#### `GET /health`

**Purpose:** Liveness check for backend and tunnel.

**Parameters:** none

**Example request**

```http
GET /health HTTP/1.1
Host: localhost:5000
```

**Example response `200`**

```json
{
  "status": "ok"
}
```

---

### 19.2 Start Shopify OAuth

#### `GET /api/v1/connections/shopify/authorize`

**Purpose:** Generate `state`, build Shopify authorize URL, redirect browser.

**Query parameters**

| Name | Required | Description |
|---|---|---|
| `shop` | Yes | Shop domain, e.g. `growthoas-test.myshopify.com` |

**Example request**

```http
GET /api/v1/connections/shopify/authorize?shop=growthoas-test.myshopify.com HTTP/1.1
Host: YOUR_NGROK_HOST
```

**Success behavior**

- HTTP `302` redirect to Shopify `/admin/oauth/authorize`

**Error responses**

| Status | When |
|---|---|
| `400` | Missing `shop` or invalid shop domain |

**Example error**

```json
{
  "success": false,
  "message": "Missing required query parameter: shop (e.g. growthoas-test.myshopify.com)"
}
```

---

### 19.3 OAuth Callback

#### `GET /api/v1/connections/shopify/callback`

**Purpose:** Receive authorization code, validate state, exchange token, verify shop.

**Query parameters (from Shopify)**

| Name | Required | Description |
|---|---|---|
| `code` | Yes | Authorization code |
| `shop` | Yes | Shop domain |
| `state` | Yes | CSRF state previously issued by backend |
| `error` | No | Present if merchant denies / error occurs |
| `error_description` | No | Human-readable error detail |

**Success response `200`**

```json
{
  "success": true,
  "message": "OAuth successful",
  "accessToken": "shpat_xxxxxxxxx",
  "scope": "read_products,read_orders,read_customers,read_analytics",
  "shop": {
    "name": "GrowthOAS Test",
    "domain": "growthoas-test.myshopify.com",
    "myshopifyDomain": "growthoas-test.myshopify.com",
    "currency": "USD",
    "email": "owner@example.com",
    "planName": "partner_test"
  }
}
```

**Error responses**

| Status | Example message |
|---|---|
| `400` | Missing required parameters |
| `400` | Invalid or expired OAuth state |
| `400` | Shop mismatch for OAuth state |
| `400` | Shopify `error` / `error_description` |
| `500` | Token exchange failed / shop verification failed |

---

### 19.4 External Shopify endpoints used by this backend

#### Exchange token

```http
POST https://{shop}/admin/oauth/access_token
Content-Type: application/json

{
  "client_id": "YOUR_API_KEY",
  "client_secret": "YOUR_API_SECRET",
  "code": "AUTH_CODE"
}
```

#### Verify shop

```http
GET https://{shop}/admin/api/2024-01/shop.json
X-Shopify-Access-Token: shpat_xxxxxxxxx
```

---

## 20. Final Checklist

### Local readiness

- [ ] Node.js and npm installed
- [ ] Dependencies installed (`npm install`)
- [ ] `.env` created from `.env.example`
- [ ] Backend starts (`npm run dev`)
- [ ] `GET /health` returns `{ "status": "ok" }`

### Tunnel readiness

- [ ] ngrok installed and authed
- [ ] `ngrok http 5000` running
- [ ] HTTPS tunnel `/health` returns ok
- [ ] Copied HTTPS URL only

### Shopify readiness

- [ ] Partner account created
- [ ] Development store created
- [ ] Shopify app created manually
- [ ] Client ID / Client Secret copied
- [ ] App URL set to ngrok HTTPS root
- [ ] Redirect URL set to exact callback path
- [ ] Scopes set (`read_products`, `read_orders`, `read_customers`, `read_analytics`)

### OAuth verification

- [ ] `SHOPIFY_CALLBACK_URL` matches Shopify redirect URL
- [ ] Backend restarted after env update
- [ ] `/authorize?shop=...` opens Shopify install screen
- [ ] App installed successfully
- [ ] Callback returns `success: true`
- [ ] Access token received (`shpat_...`)
- [ ] Shop details returned from `shop.json`

### Data access verification

- [ ] `shop.json` works with token
- [ ] `products.json` works (or empty list is acceptable)
- [ ] `orders.json` works (create test order if needed)
- [ ] `customers.json` works (create test customer if needed)

### Team understanding

- [ ] Confirmed merchants never give Shopify passwords to GrowthOAS
- [ ] Confirmed one GrowthOAS app is installed by many merchants
- [ ] Confirmed each merchant gets a unique access token
- [ ] Confirmed local → UAT → production promotion path

---

## Appendix A — Recommended Local Terminal Layout

Use 2 terminals:

**Terminal 1 — Backend**

```bash
npm run dev
```

**Terminal 2 — Tunnel**

```bash
ngrok http 5000
```

Then use the browser for OAuth.

---

## Appendix B — Quick Start (Cheat Sheet)

```bash
npm install
cp .env.example .env
# fill SHOPIFY_API_KEY, SHOPIFY_API_SECRET, SHOPIFY_CALLBACK_URL
npm run dev
```

```bash
ngrok http 5000
```

Browser:

```text
https://YOUR_NGROK_HOST/api/v1/connections/shopify/authorize?shop=growthoas-test.myshopify.com
```

Success means OAuth + token + Admin API access are verified.

---

## Appendix C — Document Ownership

| Item | Value |
|---|---|
| Product | GrowthOAS / SynkrAI D2C SaaS |
| Integration | Shopify OAuth + Admin API |
| Local backend path | this repository |
| Next production step | Persist tokens in Connections module |

---

**End of document**
