# OFF-CUT

**Make more. Waste less.** A campus exchange where design students pass on leftover making materials — foam board, card, timber, acrylic, fabric — and collect them from a staffed OFF-CUT Station with a verifiable pickup code. No payments, no checkout.

Next.js (App Router, TypeScript) · custom CSS · Supabase (Postgres, Auth, Storage, RLS) · Lucide icons · Vercel.

---

## Two backends: live and demo

| | **Supabase mode** (production) | **Demo mode** |
|---|---|---|
| When | `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are set | Those variables are empty |
| Data | Postgres with Row Level Security + `SECURITY DEFINER` functions | A JSON file on the server (`.data/`, or `/tmp/offcut-demo` on Vercel) |
| Auth | Supabase Auth (email confirmation, password reset emails) | Scrypt-hashed passwords + signed cookie; no emails are sent |
| UI | Normal | A permanent black **"Demo mode"** strip on every page; sample listings carry a **Sample listing** badge |

Demo mode is for trying the product; it is **not** a live backend. On Vercel its `/tmp` storage is per-instance and is wiped on cold starts.

### Demo accounts (demo mode only)

All use the password `offcut-demo`; the sign-in page also has one-click buttons.

| Email | Role |
|---|---|
| maya@example.edu, theo@example.edu, ama@example.edu | Student |
| station@example.edu | Station admin |
| admin@example.edu | Super admin |

Super admins can reset demo data from **Station → Settings**.

---

## Run locally

```bash
npm install
cp .env.example .env.local     # leave Supabase empty for demo mode
npm run dev                    # http://localhost:3000
```

Other scripts: `npm run build`, `npm start`, `npm run lint`.

## Environment variables

| Variable | Required | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | for live mode | Supabase → Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | for live mode | The public anon key. **Never** use the `service_role` key; this app does not need it anywhere. |
| `NEXT_PUBLIC_SITE_URL` | yes in production | e.g. `https://offcut.example.ac.uk`. Used in auth email links and in pickup QR codes. It is inlined at build time, so set it **before** building. |
| `NEXT_PUBLIC_CONTACT_EMAIL` | optional | Shown on /contact |
| `ANTHROPIC_API_KEY` | optional | Enables "Ask AI" on the listing form (server-only). Without it, a keyword-based suggester still works. |
| `AI_MODEL` | optional | Defaults to `claude-opus-5-5` |
| `DEMO_SESSION_SECRET` | optional | Demo-mode cookie signing secret; a random one is generated if unset |
| `DEMO_DATA_DIR` | optional | Where demo-mode data lives |

---

## Set up Supabase (live mode)

1. **Create a project** at supabase.com.
2. **Run the migrations** in order, using the SQL editor or `supabase db push`:
   - `supabase/migrations/20261212000001_schema.sql`: tables, enums, constraints, indexes, `public_profiles` view
   - `supabase/migrations/20261212000002_security_and_functions.sql`: triggers, RLS policies, column grants, reservation/pickup functions
   - `supabase/migrations/20261212000003_storage.sql`: the `material-images` bucket (5 MB, JPEG/PNG/WebP) and its policies
3. **Auth settings** (Authentication → URL Configuration):
   - Site URL: your `NEXT_PUBLIC_SITE_URL`.
   - Redirect URLs: add `https://<your-domain>/auth/confirm`.
   - Keep **Confirm email** on.
   - In the email templates, the confirmation and reset links should point to `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email` (use `type=recovery` for the reset template). The default `{{ .ConfirmationURL }}` links also work, via the `code` exchange.
4. **Restrict sign-ups to your university** (optional). After step 6, set the allowed domains in **Station → Settings**, or in SQL:
   ```sql
   update public.platform_settings set allowed_email_domains = '{uni.ac.uk}';
   ```
   This is enforced by the database trigger that creates profiles, not only in the UI.
5. **Create your account** through `/join`, confirm the email, then promote yourself:
   ```sql
   update public.profiles set role = 'super_admin' where email = 'you@uni.ac.uk';
   ```
   After that, promote station staff from **Station → Users & roles**.
6. **Seed** (optional): run `supabase/seed.sql`. It adds two station locations and 10 listings flagged `is_sample = true`, which are shown as samples in the UI. Edit the locations to match your real station.
7. **Expire overdue reservations.** The app expires them automatically on page loads. To do it on a timer instead, enable `pg_cron` and schedule:
   ```sql
   select cron.schedule('offcut-expire', '*/15 * * * *', $$select public.expire_overdue_reservations()$$);
   ```

## Deploy to Vercel

1. Push this repository to GitHub and import it in Vercel. Framework: Next.js, default build settings.
2. Add the environment variables above for the Production and Preview environments. At minimum set the two Supabase variables and `NEXT_PUBLIC_SITE_URL`.
3. Deploy, then add the deployed domain to Supabase's redirect URLs (step 3 above).

Without the Supabase variables, the deployment runs in demo mode.

---

## Security model

- **No secrets in code.** The browser only ever receives the public anon key. There is no service-role key anywhere.
- **Roles live in the database** (`profiles.role`) and are checked server-side:
  - Page guards: `requireStaff`, `requireSuperAdmin`.
  - Every server action re-checks the role.
  - RLS policies and `SECURITY DEFINER` functions check again. A trigger stops students changing their own role, suspension or protected listing fields.
- **Reservations** can only be changed through functions:
  - `reserve_material` locks the material row (`FOR UPDATE`), so concurrent requests can't over-reserve.
  - A partial unique index blocks duplicate active reservations.
  - Reserving your own listing, reserving unavailable material and reserving while suspended are all refused.
- **Pickup codes**:
  - A 6-character code (`OC-XXXXXX`, no ambiguous characters) plus a random 24-byte QR token.
  - Both columns are hidden by column-level grants. Only the reserving student can read them, through `get_pickup_pass()`.
  - The QR encodes `/station/verify?t=<token>`, so it contains no personal data.
  - Staff lookups (`lookup_pickup`) and completion (`complete_pickup`) are staff-only, and a code can't be completed twice.
- **Privacy**:
  - Other students only see a short name ("Maya R.") and department, through the `public_profiles` view.
  - Emails are never shown in listings.
- **Uploads**:
  - File type is checked by magic bytes; JPEG, PNG and WebP only, up to 5 MB, at most 4 per listing.
  - Storage policies only allow writing into your own folder.
- **AI** is optional and suggestion-only. It never sets dimensions, quantity, condition or availability, and never publishes anything.

## Tests

**Database security tests** run on plain Postgres 16, with stubs for Supabase's `auth` and `storage` schemas:

```bash
createdb offcut_test
psql -d offcut_test -f supabase/tests/00_local_supabase_stub.sql \
  -f supabase/migrations/20261212000001_schema.sql \
  -f supabase/migrations/20261212000002_security_and_functions.sql \
  -f supabase/migrations/20261212000003_storage.sql \
  -f supabase/tests/security_test.sql
```

The script prints each scenario. Every `ERROR` in its output is an expected rejection, for example a duplicate reservation, an over-quantity request, a student trying to confirm someone else's reservation, or a second completion of the same code.

**End-to-end tests** were run with Playwright against a production build in demo mode (see the project report). There is no committed test runner for them yet.

## Project layout

```
src/app/                 routes (App Router)
  (auth)/                sign-in, join, forgot/reset password
  station/               station admin + super admin dashboards
  actions/               server actions (all re-check auth + role)
  api/uploads/[name]/    serves demo-mode photos
src/components/          UI components
src/lib/data/            Repo interface; supabase/ and demo/ implementations
src/proxy.ts             session refresh + signed-out redirects
supabase/migrations/     schema, RLS, functions, storage
supabase/seed.sql        locations + sample listings
supabase/tests/          SQL security tests
```
