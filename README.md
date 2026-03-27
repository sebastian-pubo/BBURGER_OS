# BBURGER OS

Greenfield BBURGER build for a Loyverse-inspired POS, kitchen display, and reporting system.

## Confirmed v1 scope

- Takeaway and delivery orders
- Cash and card payments
- Single kitchen station
- No table service
- No users or roles in v1
- English UI with GBP pricing
- No VAT charged at the moment
- No customer details required inside this app

## Current architecture

- `/app/pos` runs the cashier flow
- `/app/kds` runs the kitchen board
- `/app/reports` reads the same order stream for reporting
- `/app/api/orders` and `/app/api/orders/[orderId]/status` provide the shared order API
- `/lib/server/order-repository.ts` chooses storage automatically:
  - local file fallback in `/data/orders.json` for local development
  - Supabase REST when `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are set

## Local development

1. Install dependencies with `npm install`.
2. Run the app with `npm run dev`.
3. Orders will persist locally in `/data/orders.json` instead of browser-only storage.

## Supabase setup

1. Create a new Supabase project.
2. Run the SQL in `/docs/schema-draft.sql` in the Supabase SQL editor.
3. Copy `.env.example` to `.env.local`.
4. Fill in:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
5. Restart the app.

Once those env vars are present, the same app routes will read and write real shared records from Supabase.

## Vercel deployment

1. Push this project to GitHub.
2. Import the repo into Vercel.
3. Add the same environment variables in the Vercel project settings:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
4. Deploy.

That gives you one HTTPS app URL that can be opened from any iPad, Android tablet, or desktop browser.

## Important notes

- The app now uses server routes, so POS, KDS, and reports are no longer tied to one browser's localStorage.
- Realtime is currently polling-based from the client for compatibility and simplicity.
- This is enough for a working hosted MVP, and we can add true Supabase realtime after the hosted path is stable.
