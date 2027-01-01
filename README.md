# Events by E-Cell

## Local demo

Use Node 22.18 or later. Run `npm ci`, then `npm run dev`. Open http://localhost:3000. With no environment variables the app uses an in-memory PostgreSQL database shared by all users of the local process. Restarting clears demo changes. Use fictional details only. Do not expose the demo to the public.

Choose **Sign in → Attendee**, then **Founder’s Summit** for a multi-step demo. The steps use original Web Audio effects. A sound toggle persists on the device. Browsers that block autoplay after navigation show a celebration button on confirmation. Demo payments are simulated.

Sign out and choose **Club manager** to edit E-Cell events, add questions, start new steps, view registrations, download CSV files or scan a ticket. The camera needs localhost or HTTPS. Use **Central admin → Manage → Clubs & managers** to manage access. **Reports** opens the central dashboard.

Run `npm test` without database or PayU environment variables. Run `npm run build` to check production compilation and types. The tests use simulated payment responses and a mock audio context. Rebuild the original gradient assets with `node scripts/art.mjs`.

## Supabase and Vercel

1. Create a Supabase project. Run schema.sql once in the SQL editor. If upgrading the earlier reporting schema, run only the section beginning with the upgrade comment. Existing events become drafts. Review their prices and details before publishing. Historical tickets without orders appear in central reports only.
2. Enable Supabase email magic links. Allow SITE_URL/auth/callback and open links in the same browser. Configure custom SMTP before public signup. The default mail service only delivers to project team addresses.
3. Import the project into Vercel as a Next.js app. Copy the variable names from .env.example into your deployment settings. Keep all secrets server-side. Use separate databases and credentials for test and production.
4. Set DATABASE_URL to the Supabase Postgres transaction pooler URI with TLS, SUPABASE_URL to the project URL, SUPABASE_ANON_KEY to the client key, ADMIN_EMAIL to the central admin address, and SITE_URL to the canonical HTTPS origin. Redeploy after changes. The app uses server-side SQL transactions and a verified Supabase access token in an HTTP-only cookie. The proxy refreshes sessions.
5. Sign in as the administrator, create clubs and assign manager emails. Managers sign in with their assigned email. Their actions are scoped to their assigned clubs. Keep the database connection secret since it can access all clubs.

## PayU India Hosted Checkout

Use one merchant account for all clubs. Set PAYU_MODE to test and provide PAYU_KEY and PAYU_SALT from the matching PayU environment. Without credentials, paid checkout is disabled. Free registrations work independently.

Configure successful and failed payment webhooks to POST form data to `https://your-domain/api/payu?webhook=1`. Both browser return URLs use `/api/payu`. Ensure the callback is reachable from PayU and has no deployment password. Test successful, abandoned, failed and duplicate callbacks against the sandbox before using production credentials and PAYU_MODE=live.

Orders reserve one seat per email per event for 15 minutes. Browser returns and webhooks validate the response hash and request verification from PayU. A captured, matching transaction creates one QR ticket. Use **Check payment** under My tickets or **Verify payment** under registrations if the status is pending. Review mismatched amounts, duplicate captures and late payments without inventory manually in PayU. Refunds and settlement reconciliation are not automated. Prices are whole INR, and dates use India Standard Time.

PayU references include [hosted checkout](https://docs.payu.in/docs/payu-hosted-checkout-apis), [response validation](https://docs.payu.in/docs/hashing-request-and-response), and [transaction verification](https://docs.payu.in/reference/verify_payment_api).

## Google Sheets

Enable the Sheets API, create a Google service account and share a dedicated spreadsheet with its email as Editor. Set GOOGLE_SHEET_ID to the ID between /d/ and /edit, GOOGLE_SERVICE_ACCOUNT_EMAIL to client_email, and GOOGLE_PRIVATE_KEY to private_key with line breaks or escaped newlines. Never commit the JSON key.

The central dashboard exports a one-way snapshot on demand and replaces all values in the E-Cell Report tab. Club, event and period filters apply. Ticket IDs are valid check-in credentials, so keep this sheet restricted. Reports sum non-refunded amounts before fees by issue date. Event counts cover all dates. Club totals cover all registrations in the selected club or event. Queries load complete records for each dashboard scope. Use database aggregation and server-side pagination for larger datasets.

## Singularity 2.0

Use [the three-person demo](http://localhost:3000/singularity-hack?demo=3) or [the four-person demo team](http://localhost:3000/singularity-hack?demo=1) to test the form with code `4242`. The demo runs in the browser. Enter 123456789012 as the sample UPI reference and simulate approval or rejection. The optional QR preview uses the actual track payment address. Do not approve payment in a UPI app. The demo does not record payments, register teams, send emails or issue tickets. Refreshing restores the demo draft for up to 24 hours. Use Reset demo to clear it.

For a private event, apply `singularity.sql` to the event database. The seed script expects 65 lines in `private/rosters.txt`, each with a team name and two to four member names separated by vertical bars. Run `node scripts/seed-singularity.mjs` once, then apply the generated `private/teams.sql` to the database. Share each code from `private/team-codes.csv` only with its team. Keep the entire private directory out of Git and deployments.

### Payment sheet

`scripts/singularity-sheet.gs` connects a Google Sheet to `/api/singularity-sheet`. It needs no Google Cloud credentials.

1. Set SHEET_SYNC_KEY in Vercel to a random value of at least 32 characters, then deploy.
2. In a dedicated sheet, open Extensions → Apps Script and paste in the script. Under Project Settings → Script Properties, set SHEET_SYNC_KEY to the same value and SITE_URL to the canonical HTTPS origin.
3. Run `setup` once from one account and approve access. It creates the Payments tab and its triggers.

Change a status from Review to Confirmed or Failed, one cell at a time. Other changes are reverted. Confirming or rejecting is final, and rejecting releases the spot. The sheet refreshes every five minutes or from Singularity → Sync now. Every editor can decide payments and read the key, so restrict edit access. To revoke access, change the key in Vercel and redeploy.

## Deployment

The production branch is `main`. Configure secrets in Vercel environment settings. Keep local overrides in `.env.local` and never commit credentials or participant data.
