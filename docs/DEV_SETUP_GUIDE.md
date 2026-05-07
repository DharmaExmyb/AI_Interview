# DEV_SETUP_GUIDE

How to get the app running locally end-to-end. This is the practical sibling of `PROJECT_OVERVIEW.md` — it walks you through every external service signup.

## TL;DR for someone in a hurry

```bash
# Prerequisites: Node 22, pnpm 9, a recent browser, and patience for 4 SaaS signups
git clone <this repo>
cd AI_Interview
cp .env.example .env             # then fill in 6 values
nvm use                          # picks up .nvmrc → Node v22
corepack enable                  # so pnpm 9.12.3 is available
pnpm install --frozen-lockfile
# In Supabase SQL editor: paste & run supabase_schema.sql
pnpm dev                         # http://localhost:3000
# In the dashboard, click "Create two Default Interviewers" once
```

Read on if any of those steps fails.

---

## Prerequisites

| Tool | Version | How to get it |
|---|---|---|
| **Node.js** | v22 (per `.nvmrc`) | `nvm install 22 && nvm use` |
| **pnpm** | 9.12.3 (per `package.json` `packageManager`) | `corepack enable` (Node 22 ships corepack, just enable it) |
| **A modern browser with mic** | latest Chrome / Edge / Firefox | Required for the candidate WebRTC flow |
| **A code editor** | optional | `.vscode/` ships some workspace settings |

⚠ Note: the repo has an inconsistency — CI uses Node 20, Dockerfile uses Node 23, `.nvmrc` is Node 22. Stick with `.nvmrc` for local dev.

## Required external services

You need **all four** of these. Free tiers are sufficient for development; only Retell and OpenAI cost money in any volume.

| Service | What it provides | Free tier? | Where to sign up |
|---|---|---|---|
| **Clerk** | Auth + Organizations | Yes | https://dashboard.clerk.com/ |
| **Supabase** | Postgres database | Yes | https://supabase.com/ |
| **Retell AI** | Voice agent + WebRTC | Free credits, then pay-as-you-go | https://retellai.com/ |
| **OpenAI** | GPT-4o for question generation + analysis | Pay-as-you-go (no free tier) | https://platform.openai.com/ |

You will end up with **6 environment variables** by the end. Keep `.env` untracked (it's already in `.gitignore`).

---

## Step 1 — Clone & install

```bash
git clone <repo-url>
cd AI_Interview
cp .env.example .env
nvm use            # → Node v22
corepack enable    # → pnpm available
pnpm install --frozen-lockfile
```

If `pnpm install` complains about a lockfile mismatch, it usually means the `package.json` was edited without a fresh `pnpm install`. Don't pass `--no-frozen-lockfile` blindly — investigate why.

---

## Step 2 — Clerk

1. Go to https://dashboard.clerk.com/ and create a new application. Pick "Email" + "Password" (or social, your call) for sign-in.
2. Copy the keys from **API Keys** tab into your `.env`:

   ```env
   NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
   CLERK_SECRET_KEY=sk_test_...
   ```

   Do **not** wrap values in quotes — the README explicitly warns against this.

3. **Enable Organizations.** Navigate to **Organization Settings → Enable** in the Clerk dashboard. The app's tenancy boundary is the Clerk org id; without organizations enabled, the dashboard will not function (the `OrganizationSwitcher` in the navbar will be empty and all `getAllInterviews(userId, orgId)` calls will fail because `orgId` is undefined).
4. Create an organization in Clerk and invite your account email to it (or you'll be a user with no org).

`.env` adjacent values that ship pre-filled in `.env.example`:

```env
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL=/dashboard
NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL=/dashboard
NEXT_PUBLIC_LIVE_URL=localhost:3000
```

`NEXT_PUBLIC_LIVE_URL` has no scheme. The `interviewCard.tsx` and `interviews/[id]/page.tsx` decide the protocol on the fly: `localhost` → `http`, anything else → `https`. So leave it as `localhost:3000` for local dev.

---

## Step 3 — Supabase

1. https://supabase.com/ → **New project**. Pick a region close to you. Save the database password (you won't need it for the app, but you'll need it if you want to inspect via psql).
2. **SQL Editor → New query** → paste the entire contents of `supabase_schema.sql` from this repo → **Run**.

   This creates: `organization`, `user`, `interviewer`, `interview`, `response`, `feedback` tables, plus the `plan` enum.

3. **Settings → API** → copy these into your `.env`:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://xxxxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
   ```

4. **Do not enable RLS** — the app does not provide policies, and enabling RLS would block every query. (If you want to lock things down later, you'll need to add policies and test thoroughly. See `AI_SUMMARY.md` for the security context.)

If you ever need to reset, in the SQL editor:

```sql
DROP TABLE IF EXISTS feedback, response, interview, interviewer, "user", organization CASCADE;
DROP TYPE IF EXISTS plan;
```

then re-run `supabase_schema.sql`.

---

## Step 4 — Retell AI

1. Sign up at https://retellai.com/. Add a payment method (free credits will keep you running for dev).
2. Go to **API Keys** in the Retell dashboard, create a key, paste into `.env`:

   ```env
   RETELL_API_KEY=key_...
   ```

3. You **do not** need to create agents manually. The app's `/api/create-interviewer` endpoint handles that — see Step 7 below.

---

## Step 5 — OpenAI

1. Sign up at https://platform.openai.com/. Add billing (no free tier).
2. **Make sure your account has gpt-4o access.** All four prompts in this codebase hard-code `model: "gpt-4o"`. If your org doesn't have it, every AI feature will 500.
3. Create an API key → `.env`:

   ```env
   OPENAI_API_KEY=sk-...
   ```

---

## Step 6 — Run

```bash
pnpm dev
```

Opens on http://localhost:3000. The app immediately redirects to `/dashboard`, which redirects to `/sign-in`.

After signing in:

- `Providers` mounts `InterviewProvider`, `InterviewerProvider`, `ResponseProvider`, `ClientProvider` — the latter upserts your Clerk user/org into Supabase. Verify by checking Supabase Studio → `user` and `organization` tables.
- The dashboard renders. It will be empty.

## Step 7 — Bootstrap the default interviewers (one-time)

The dashboard is empty because there are no interviewer rows. Click on **Interviewers** in the sidebar, then click **Create two Default Interviewers**.

This calls `GET /api/create-interviewer`, which:

1. Creates a Retell LLM (`gpt-4o`) with the agent prompt template from `src/lib/constants.ts`.
2. Creates two Retell agents (Lisa with `11labs-Chloe` voice, Bob with `11labs-Brian`).
3. Inserts both into the `interviewer` table in Supabase.

Verify in Supabase Studio that the `interviewer` table now has two rows with non-empty `agent_id`.

⚠ **Don't click the button twice.** The DB has a duplicate-name guard so the second insert no-ops, but two extra Retell agents will leak (you can clean them up in the Retell dashboard manually if it happens).

## Step 8 — Smoke test

1. Dashboard → **Create an Interview**.
2. Fill name + objective, pick Lisa or Bob, optionally upload a JD PDF, choose 2 questions and 1 minute duration. Click **Generate Questions**.
3. Wait ~5–15s for OpenAI to respond. Edit questions if you like, click **Save**.
4. The new interview appears as a card. Click it → **Share (link icon)** → copy the URL.
5. Paste the URL in another browser window (or incognito — you don't need to be logged in).
6. Enter a name + email, allow microphone, click **Start Interview**.
7. Talk for ~30s, click **End Interview**.
8. Back in the dashboard tab, click the interview card → wait while it spins. After a few seconds you'll see the candidate row with an **Overall Score** badge. The analysis is generated lazily by `/api/get-call` on this view (see `DATA_FLOW.md` § 3b).

If any step hangs or errors, the next section is the troubleshooting map.

---

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| `pnpm install` fails on lockfile mismatch | `package.json` and `pnpm-lock.yaml` drifted | `rm -rf node_modules; pnpm install`, then commit a fresh lockfile if you intentionally bumped a dep |
| Clicking "Create two Default Interviewers" returns 500 | `RETELL_API_KEY` missing/invalid OR your Retell account lacks credits | Check key in `.env`, top up credits in Retell dashboard |
| Question generation hangs >60s and times out | OpenAI rate-limit on free org, or no gpt-4o access | Open https://platform.openai.com/account/limits and confirm gpt-4o RPM > 0 |
| Interview detail page shows responses but **no analytics scores** | Lazy `/api/get-call` is failing silently | Check the network tab → `/api/get-call` for the OpenAI/Retell error message; check server logs |
| "Interview Is Unavailable" on the candidate URL | The interview row has `is_active = false`, or the `readable_slug` resolution failed | In Supabase Studio, set `is_active = true` on that row |
| Candidate clicks Start Interview, nothing happens | Browser blocked microphone access, or Retell `register-call` returned no `access_token` | Check browser console; check the Network tab for `/api/register-call` response |
| Candidate page reloads to "You have already responded" loop | The email is in either `oldUserEmails` or *not* in `interview.respondents` | If `respondents` is set, only those emails can take the interview; clear that field for testing |
| Candidate gets through the call but the recording is empty | Retell call ended too quickly (< 5s) | Talk for longer, or check Retell dashboard for the call's actual disposition |
| `/api/response-webhook` 401s every event | The webhook signature verification is broken (see `API_DOCUMENTATION.md`). You don't need to point Retell webhook at this URL during local dev. | Just leave it disconnected; lazy analysis still works |
| Dashboard list of interviews is suspiciously slow on load | `interviewCard.tsx` mass-fires `/api/get-call` for every unanalysed response on screen | Don't open 50 interviews at once during dev; see `AI_SUMMARY.md` for the mitigation roadmap |

---

## Useful command reference

```bash
pnpm dev           # next dev --webpack
pnpm build         # next build --webpack
pnpm start         # next start
pnpm lint          # biome lint .
pnpm lint:fix      # biome lint --write .
pnpm format        # biome format --write .
pnpm check         # biome check --write .
pnpm check:ci      # biome check . (no auto-fix; what CI runs)
```

There is **no `pnpm test`**. There are no tests in the repo.

There is **no `pnpm typecheck`**. CI does not run `tsc`. Run it manually: `pnpm exec tsc --noEmit`.

## Docker (alternative)

```bash
docker compose up --build
# → http://localhost:3000 (or DOCKER_PORT if set in .env)
```

The Dockerfile runs `pnpm build` at build time, so any TypeScript or build errors block the image. It does **not** include `output: 'standalone'`, so the resulting image is larger than necessary (carries `node_modules`).

Note: `docker-compose.yml` reads `.env` from the repo root, so the same `.env` you used for `pnpm dev` works.

## What you can ignore

- The `prisma` and `@prisma/client` packages — there is no Prisma schema in this repo. They're vestigial (see `TECH_STACK.md`).
- The `pgvector` types in `src/types/database.types.ts` — Supabase generated them because the extension is installed, but no code uses them.
- The `Makefile` — it references Prettier, the project uses Biome. Stale.

## After you're set up

Read `ONBOARDING_GUIDE.md` for what to do in your first week. Read `AI_SUMMARY.md` before shipping any change to production — there are real security issues you need to know about.
