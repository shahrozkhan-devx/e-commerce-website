# Morrow — good clothes, good days

A small fashion ecommerce class project with a React + Redux Toolkit storefront, an Express API, and Supabase Auth/Postgres. The code keeps the backend structure close to the SMIT guide through Part 7: Express routes, middleware, request handling, and `next()` for errors. Supabase replaces the MongoDB/JWT stack from later chapters, as requested.

The visual direction is informed by the public Figma reference: a clean fashion-shopping experience, editorial model photography, compact category navigation, vivid coral actions, and a mobile app-like bottom bar. The implementation uses original Morrow branding and its own layout rather than a pixel-for-pixel copy. App source is plain JavaScript and uses a local compound button (`Button.Icon`, `Button.Label`) for composable product actions.

## What works

- The first screen is a Supabase email/password sign-in page. Create an account from there; the shop is only shown after Supabase confirms an authenticated session.
- Password reset email flow with a dedicated new-password screen.
- Fashion product catalog from Supabase, with category filters and search.
- Supabase email/password sign-up, sign-in, and sign-out.
- Redux Toolkit cart with browser persistence.
- Authenticated order creation. Product prices and stock are checked in an authenticated Postgres function; stock rows are locked and the order is created in one transaction.
- Separate `frontend/` and `backend/` deployments, each ready to connect to Vercel.

This project does **not** collect payment or store card details. Checkout records an order with a pending status.

## 1. Create the Supabase database

1. Create a Supabase project and open **SQL Editor**.
2. Run the contents of [`supabase/schema.sql`](./supabase/schema.sql). It creates the products/orders tables, read policy for active products, authenticated atomic order function, and fashion sample catalog. If you already ran an older version, rerun this file to update the order function; the product seed updates existing sample products without resetting stock.
3. In **Project Settings → API**, copy the Project URL and anon/public key.
4. In **Authentication → URL Configuration**, set the local site URL to `http://localhost:5173`. Add the production frontend URL to the redirect allow list when deployed.

## 2. Run locally

Open two terminals from the project root:

```powershell
if (!(Test-Path frontend\.env.local)) { Copy-Item frontend\.env.example frontend\.env.local }
if (!(Test-Path backend\.env)) { Copy-Item backend\.env.example backend\.env }
```

Fill in the values:

- `frontend\.env.local`: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_URL=http://localhost:4000/api`
- `backend\.env`: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `FRONTEND_ORIGIN=http://localhost:5173`. The backend uses the anon key to read the public catalog; order requests forward the signed-in user's access token to Postgres. No service-role key is needed.

Install both folders once:

```powershell
Set-Location frontend
npm install
```

```powershell
Set-Location backend
npm install
```

Stop any already-running Vite process with `Ctrl+C`, then start both the Express API and Vite from the frontend folder:

```powershell
Set-Location frontend
npm run dev
```

Open the Vite URL printed in the terminal. `npm run dev` starts the API on port 4000 and the frontend together, so `/api` requests do not fail with `ECONNREFUSED`. Do not commit either `.env` file.

## 3. Deploy to Vercel

The production projects are deployed separately:

- Storefront: https://morrow-fashion-store-alpha.vercel.app
- API health: https://morrow-store-api.vercel.app/api/health

The storefront remains static and the Express backend runs as a serverless function. Production environment variables are configured in the Vercel projects. In Supabase, set the Site URL to `https://morrow-fashion-store-alpha.vercel.app` and add `https://morrow-fashion-store-alpha.vercel.app/**` to the redirect URL allow list. Run the latest [`supabase/schema.sql`](./supabase/schema.sql) in the Supabase SQL Editor to enable the updated authenticated order function.

### Backend project

1. In Vercel, import this repository and set **Root Directory** to `backend`.
2. Add `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `FRONTEND_ORIGIN` as production environment variables. `FRONTEND_ORIGIN` must be the full deployed frontend origin, such as `https://your-store.vercel.app`.
3. Deploy. The API function is exposed under `/api/*`; verify `/api/health`.

### Frontend project

1. Import the same repository as a second Vercel project and set **Root Directory** to `frontend`.
2. Add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_API_URL` as production environment variables. Set `VITE_API_URL` to the backend deployment origin plus `/api`, e.g. `https://your-api.vercel.app/api`.
3. Deploy, then add the frontend URL to Supabase Auth's allowed redirect URLs.

Vite embeds `VITE_` values at build time, so redeploy after changing them. Vercel and Supabase credentials/access are account-specific; they must be supplied/configured in your own dashboards to publish a live site.

## Project layout

```text
frontend/       React, Vite, Redux Toolkit, Supabase client (JavaScript)
backend/        Express routes/middleware and Vercel serverless entry
supabase/       SQL schema, RLS policy, atomic order function, sample data
```
