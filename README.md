# Shopify Connection — Local OAuth Verification Backend

Standalone Express + TypeScript backend for verifying Shopify OAuth locally via ngrok, structured for later copy into GrowthOAS.

## Flow

```text
GET /api/v1/connections/shopify/authorize?shop=store.myshopify.com
        ↓
Redirect → Shopify OAuth install
        ↓
GET /api/v1/connections/shopify/callback?code=&shop=&state=
        ↓
Exchange code → access_token
        ↓
GET /admin/api/2024-01/shop.json
        ↓
JSON response with token + shop details
```

## Setup

### 1. Install

```bash
npm install
```

### 2. Environment

```bash
cp .env.example .env
```

Fill in:

```env
PORT=5000
SHOPIFY_API_KEY=
SHOPIFY_API_SECRET=
SHOPIFY_CALLBACK_URL=https://YOUR_NGROK_HOST/api/v1/connections/shopify/callback
SHOPIFY_SCOPES=read_products,read_orders,read_customers,read_analytics
SHOPIFY_API_VERSION=2024-01
```

### 3. Run backend

```bash
npm run dev
```

### 4. Expose with ngrok

```bash
ngrok http 5000
```

Copy the HTTPS URL into:

- Shopify Partner App → App URL
- Shopify Partner App → Allowed redirection URL(s)
- `.env` → `SHOPIFY_CALLBACK_URL`

Restart the backend after changing `.env`.

### 5. Verify tunnel

```text
https://YOUR_NGROK_HOST/health
→ { "status": "ok" }
```

### 6. Start OAuth

Open in browser:

```text
https://YOUR_NGROK_HOST/api/v1/connections/shopify/authorize?shop=growthoas-test.myshopify.com
```

Approve install. Callback returns:

```json
{
  "success": true,
  "message": "OAuth successful",
  "accessToken": "shpat_xxxxxxxxx",
  "scope": "read_products,read_orders,read_customers,read_analytics",
  "shop": {
    "name": "GrowthOAS Test",
    "domain": "...",
    "myshopifyDomain": "growthoas-test.myshopify.com",
    "currency": "USD",
    "email": "...",
    "planName": "partner_test"
  }
}
```

Token is also logged to the console (no DB in v1).

## Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Health check |
| GET | `/api/v1/connections/shopify/authorize?shop=` | Start OAuth (redirect) |
| GET | `/api/v1/connections/shopify/callback` | OAuth callback + token + shop verify |

## Project structure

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
