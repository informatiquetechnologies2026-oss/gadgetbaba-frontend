# Deploying the three frontends

All three apps are served by the backend on one domain:

| Address | App | Build output |
|---|---|---|
| `https://informatiquetechnologies.com/` | Customer website | `client/dist` |
| `https://informatiquetechnologies.com/seller/` | Seller panel | `seller/dist` |
| `https://informatiquetechnologies.com/admin/` | Admin panel | `admin/dist` |
| `https://informatiquetechnologies.com/api/v1/` | Backend API | (backend) |

Because the pages and the API share one domain, no CORS setup is needed for them.

## 1. Build

Use Node 20 or newer (minimum Node 18). `.env.production` in each app sets `VITE_API_URL=/`, which means "the API is on this same domain".

From the repository root, you can install and build all three apps into a single combined `dist/` directory (`dist/` for customer, `dist/seller/` for seller, `dist/admin/` for admin):

```bash
npm install
npm run build
```

To override the API origin at build time (for example, when hosting the combined `dist/` on a static host separate from the backend), set `VITE_API_URL=https://informatiquetechnologies.com` in the environment before `npm run build` and ensure the backend allows CORS for your frontend origin.

You can also still build each app individually:

```bash
cd client && npm ci && npm run build && cd ..
cd seller && npm ci && npm run build && cd ..
cd admin  && npm ci && npm run build && cd ..
```

## 2. Serve from the backend (Express)

Copy `dist/` (from the root build) or the three `dist` folders to the server, for example into `frontend/client`, `frontend/seller` and `frontend/admin` (or serve `dist/` directly as `frontend/`). Add this **after** all `/api/v1` routes and **before** the 404 handler:

```js
const path = require("path");
const express = require("express");

const FRONTEND = path.join(__dirname, "frontend");
const apps = [
  ["/seller", path.join(FRONTEND, "seller")],
  ["/admin", path.join(FRONTEND, "admin")],
  ["/", path.join(FRONTEND, "client")],
];

for (const [prefix, dir] of apps) {
  // Built files: assets have hashed names, so they can be cached for a long time.
  app.use(prefix, express.static(dir, { index: false, maxAge: "30d" }));
  // Any other page (for example /orders or /seller/products) returns that app's index.html,
  // and the app shows the right page. index.html itself must not be cached.
  app.get(prefix === "/" ? /^(?!\/api\/).*/ : new RegExp(`^${prefix}(/.*)?$`), (req, res) => {
    res.set("Cache-Control", "no-cache");
    res.sendFile(path.join(dir, "index.html"));
  });
}
```

Order matters: `/seller` and `/admin` must come before `/`.

## 3. Helmet / Content-Security-Policy

The backend sends Helmet's default `Content-Security-Policy`, which also applies to these pages. Fonts already pass (`https:` is allowed for styles and fonts), but these would be blocked:

- `img-src 'self' data:` blocks product and category photos on other hosts. Add `https:` (or the exact image hosts, such as `https://images.unsplash.com` and the upload CDN).
- `script-src 'self'` blocks Razorpay. Add `https://checkout.razorpay.com`.
- No `frame-src`, so the Razorpay window cannot open. Add `frame-src https://api.razorpay.com https://checkout.razorpay.com`.

For example:

```js
app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      "img-src": ["'self'", "data:", "https:"],
      "script-src": ["'self'", "https://checkout.razorpay.com"],
      "frame-src": ["'self'", "https://api.razorpay.com", "https://checkout.razorpay.com"],
      "connect-src": ["'self'", "https://lumberjack.razorpay.com"],
    },
  },
}));
```

## 4. Payment return address

PhonePe must send customers back to `https://informatiquetechnologies.com/payment/return?orderId=<masterOrderId>`.

## 5. Updating

Build again and replace the three folders. Old asset files can be deleted; each build makes new file names.

## Local development

- **Demo data (no backend):** run `npm run dev` in an app folder. The shop is at http://127.0.0.1:5173/, the seller panel at http://127.0.0.1:5176/seller/ and the admin panel at http://127.0.0.1:5177/admin/.
- **Against the live API:** create `.env.development.local` in the app folder with:

  ```
  VITE_API_URL=/
  VITE_DEV_PROXY=https://informatiquetechnologies.com
  ```

  The dev server then forwards `/api` to the live backend, so CORS is not needed.
