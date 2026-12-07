# Verdict Court — Staging Deployment Package (readiness build, 2026-12-07)

**Shape: Vercel (Next.js app) + Supabase (Postgres/Auth/Edge Functions).**
Nothing in this package is deployed. Every account, key, and project below
is founder-provisioned (checklist F1–F5). Env var NAMES only — values go
straight into the host/Supabase dashboards, never into chat, email, or this
repo.

> **Product boundary (load-bearing, keep in all copy):** Verdict Court is
> structured community deliberation and **entertainment**. It is **not a
> court, arbitration service, law firm, or source of legal advice**, and
> its verdicts are community opinion, not legal findings.

## 1. What exists today

- Next.js 16 / React 19 single-page prototype (VC-01), local-state only.
- `lib/case-state.ts` state machine with the Bench Review gate — now also
  enforcing hypothetical-mode de-identification (readiness addition).
- Supabase helpers (`lib/supabase/*`, `proxy.ts`) + auth/data seams behind
  flags (`lib/auth.ts`, `lib/data/cases.ts`) — **OFF by default**.
- `ai-clerk` Edge Function reference (OpenAI `gpt-5-mini`, server-side key).
- Billing route `app/api/billing/gumroad-ping` — **inert (404) until
  `VC_BILLING_ENABLED` is set with complete config**.
- Test floor: `npm test` (Vitest) — state machine gates, vote
  qualification, billing verification/mapping, policy taxonomy.

## 2. Environment variables (names only)

**Vercel project (app):**
- `NEXT_PUBLIC_SUPABASE_URL` — from the founder's Supabase project.
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — public key (browser-safe).
- `NEXT_PUBLIC_VC_AUTH_ENABLED` — `true` only at go-live step 5.
- `SUPABASE_SERVICE_ROLE_KEY` — **server-only**, billing route + admin
  resolution. Never `NEXT_PUBLIC_`-prefixed, never in the browser.
- `VC_BILLING_ENABLED` — unset/`0` until go-live step 7.
- `VC_BILLING_PING_SECRET` — shared secret carried in the Gumroad Ping URL
  as `?key=`. **Log hygiene: proxy/access logs must exclude raw query
  strings** (the URL carries the secret).
- `VC_GUMROAD_ACCESS_TOKEN` — server-only, Gumroad `view_sales` scope,
  used to re-fetch and verify every pinged sale.
- `VC_GUMROAD_SELLER_ID`, `VC_GUMROAD_PRODUCT_ID` — identity checks.
- `VC_BILLING_PRICE_USD` — `49` (founder-ruled $49/user/month, server
  config only; the payload amount is never trusted).

**Supabase project (Edge Functions):**
- `OPENAI_API_KEY` — server-side secret for `ai-clerk` only. The historic
  exposed key must remain revoked (README); a fresh key is provisioned by
  the founder (F1).

## 3. Database sequence (disposable project FIRST)

1. Founder creates a **disposable** Supabase project (F2).
2. Apply, in order: `supabase/schema-recovered.sql` →
   `supabase/rls-starter.sql` → `supabase/migrations/20261207_readiness_rls_billing.sql`.
3. Egypt verifies RLS behavior against the policy matrix in the migration
   header (party/filer/moderator/public-view cases) with test users.
4. Only after the disposable pass: repeat on the production project.

## 4. Go-live sequence

1. Founder provisions Supabase (production) + OpenAI accounts/keys (F1).
2. Apply the database sequence (§3) to production.
3. Deploy `ai-clerk` Edge Function with `OPENAI_API_KEY` set as a Supabase
   secret; smoke-test a brief on a test case.
4. Create the Vercel project from this repo; set §2 env vars (auth and
   billing flags still OFF); deploy to a staging URL; verify `/api/health`
   and the prototype flows.
5. Flip `NEXT_PUBLIC_VC_AUTH_ENABLED=true`; verify sign-up → profile →
   adult-verification flag → draft case → Bench flow end-to-end with test
   accounts; wire the UI's local-state flows to `lib/data/cases.ts`
   (remaining Egypt build step, scheduled at this point in the sequence —
   the seams and RLS are ready for it).
6. Founder creates the Gumroad $49/user/month listing + completes Gumroad
   Payments (F4/F5); sets the Ping URL to
   `https://<domain>/api/billing/gumroad-ping?key=<VC_BILLING_PING_SECRET>`;
   Egypt confirms the sale-object field names against the live Gumroad API
   with the founder's token (the one staging verification the code cannot
   do blind).
7. On the founder's explicit spend go: set `VC_BILLING_ENABLED=1`, one
   $49 test purchase, verify the subscription row lands **Active** at $49,
   then cancel and verify **Cancelled**; refund the test purchase.
8. Legal gate (F6) + founder launch word. No public release before the
   repo's own release gate is satisfied (privacy/terms/community
   standards live, account deletion, moderation/takedown, human legal
   review of the disclaimer).

## 5. Known pilot-grade seams (honest list)

- Buyer→user resolution in the ping route scans the Supabase auth user
  list (fine at pilot scale). If the user base grows, replace with a
  billing-identities table keyed by email — the `PingDeps` seam isolates
  the change to one function.
- The age gate is still a client-side attestation in the prototype; the
  production build must bind filing/voting to the server-side
  `profiles.is_adult_verified` flag (the RLS insert policies already
  require it).
- No transactional email/SMS exists in this product yet; Supabase Auth's
  built-in mail is the staging default until a provider is chosen.

## 6. Deferred one-line CI change (token scope)

Add a Test step to `.github/workflows/ci.yml` between Typecheck and Lint:

```yaml
      - name: Test
        run: npm test
```

This change is **not** in the readiness branch: the GitHub OAuth token
available to Egypt cannot create/update workflow files (no `workflow`
scope). Whoever merges with a scoped token should include it; until then
CI runs typecheck + lint + build, and the test suite runs locally
(33/33 green at the readiness commit).
