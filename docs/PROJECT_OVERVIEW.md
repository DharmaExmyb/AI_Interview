# PROJECT_OVERVIEW

## What this is

**Pramaan** (`package.json` name `pramaan-app`) is a multi-tenant SaaS web app that lets a company conduct **AI-powered voice interviews** with candidates. A hiring manager creates an "interview" (job description, objective, set of questions). The system generates a one-click shareable URL. A candidate opens the URL, the browser opens a real-time WebRTC voice channel to a Retell AI agent, the agent runs the interview using a GPT-4o LLM behind it, and after the call ends the transcript is analyzed by OpenAI to produce per-candidate scores, sentiment, soft-skills summary, and per-question summaries.

The original upstream is the open-source `FoloUp/FoloUp` repo on GitHub; this checkout is a fork at `0de34c3` on `main` (see `git log`).

## Who it's for

- **Hiring teams** — create interviews from a job description, share a link, review AI-scored candidate responses.
- **Candidates** — open a link, talk to a voice agent for ≤10 minutes, get filtered/ranked.
- **Self-hosters** — the README pushes Vercel; the repo also ships a working `Dockerfile` + `docker-compose.yml`.

## What ships in the repo

| Surface | Where | Notes |
|---|---|---|
| Authed dashboard | `src/app/(client)/` | Clerk-protected. Lists interviews, shows analytics, edits questions. |
| Public candidate flow | `src/app/(user)/call/[interviewId]/` | No auth required. Loads interview by id-or-slug, runs `Call` component. |
| Auth pages | `src/app/(client)/sign-in`, `src/app/(client)/sign-up` | Wraps Clerk's `<SignIn />` / `<SignUp />`. |
| API routes | `src/app/api/*/route.ts` | 8 routes — see `API_DOCUMENTATION.md`. |
| Server action | `src/actions/parse-pdf.ts` | PDF → text via `langchain` for JD upload. |
| Middleware | `src/proxy.ts` | Clerk middleware, renamed from `middleware.ts` for Next.js 16 compat. |
| DB schema | `supabase_schema.sql` | Raw SQL — 6 tables, 1 enum. No RLS. |
| Generated DB types | `src/types/database.types.ts` | Supabase-generated. Includes pgvector extension types (unused). |
| Prompts | `src/lib/prompts/*.ts` | 4 OpenAI prompt templates. |

## The big picture in one paragraph

The app is a Next.js 16 App-Router monolith deployed as a single Node service. Authentication is **Clerk** (with native organization support — every interview is scoped to a Clerk org). Storage is **Supabase Postgres** (accessed via the JS client, not Prisma — `prisma` is in `devDependencies` but no `prisma/` directory exists in this checkout). Voice calls are handled entirely by **Retell AI** via WebRTC; Pramaan never touches audio bytes. **OpenAI GPT-4o** generates interview questions, scores responses, and produces aggregated insights. State on the client is held in a stack of React Context providers wrapping `@tanstack/react-query`. Styling is Tailwind on top of an unfortunate mix of three component libraries (Radix/shadcn, MUI, NextUI).

## Why this stack

| Choice | Stated/inferred reason | Tradeoff |
|---|---|---|
| Next.js 16 App Router | Single deploy target (Vercel-friendly), server actions for PDF parse, route-level middleware for auth | Webpack pinned via `next dev --webpack` flag — Turbopack disabled, likely a compatibility workaround. |
| Clerk | Drop-in auth + first-class **organizations** (multi-tenant boundary) | Coupling: org-id is the tenancy key everywhere; switching auth providers later would touch ~40 files. |
| Supabase | Postgres with a JS client, free-tier-friendly, generates TS types | RLS is **not used** (no policies in `supabase_schema.sql`). All queries run with the anon key. Auth is enforced only at the Next.js middleware layer. See `AI_SUMMARY.md` for the security implications. |
| Retell AI (voice) | Outsources the hard parts: ASR, TTS, turn-taking, recording, sentiment | Vendor lock-in for the whole interview experience. Webhook integration (`/api/response-webhook`) is currently broken (see `AI_SUMMARY.md`). |
| OpenAI GPT-4o | Highest-quality model for the analytical workloads | Hard-coded model string in 4 places; no fallback or routing. Cost scales linearly with response volume. |
| 3 component libs | Historical accumulation: shadcn for primitives, MUI for charts, NextUI for `CircularProgress` | Bundle bloat; visual inconsistency. See `TECH_STACK.md`. |
| pnpm + Biome | Faster installs; Biome replaces ESLint+Prettier | Lockfile recently switched from yarn → pnpm (`yarn.lock` deleted, `pnpm-lock.yaml` added in working tree). Makefile still references `prettier` (stale). |

## Status of this checkout

```
Branch: main
Recent commits:
  0de34c3 Update Retell AI backlink URL from retell.ai to retellai.com (#33)
  2480744 Merge pull request #29 from brijeshmarch16/fix/nextjs16-compatibility
  a0e78d0 refactor: Component imports and formatting for consistency
  fa7aa71 fix: Improve code formatting and ensure Next.js 16 compatibility
  c366c7f chore: Migrate the clerk to latest
```

The recent work was a **Next.js 16 + Clerk-latest migration** — that's why `middleware.ts` is now `proxy.ts` (Next 16 renamed the file convention) and `--webpack` is pinned in dev/build scripts. There are unstaged modifications (`Dockerfile`, `package.json`, `.gitignore`, `.github/workflows/ci.yml`) — likely the migration's local cleanup that hasn't been committed yet.

## Read these next, in this order

1. `SYSTEM_ARCHITECTURE.md` — the layered diagram + how Clerk, Supabase, Retell, and OpenAI fit together.
2. `DATA_FLOW.md` — three end-to-end traces: interview creation, candidate call, post-call analysis.
3. `AI_SUMMARY.md` — synthesis + the security/correctness findings (read before shipping anything).

For local setup, jump to `DEV_SETUP_GUIDE.md`.
