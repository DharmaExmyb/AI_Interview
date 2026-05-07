# AI_SUMMARY

A synthesis doc — pulls together what an AI agent (or a busy senior engineer) needs to operate confidently in this codebase. This is the file to read **before shipping changes** and the file to load into Claude Code / Cursor / Copilot when you want a model to act on this project intelligently.

## What this codebase is, in one sentence

A Next.js 16 monolith that lets a hiring team create AI-voice interviews (Retell agent + an LLM), share a one-click candidate URL, and review LLM-generated scores per candidate. The backend LLM is configurable via env var (`OPENAI_MODEL`) and routed through **OpenRouter** by default when `OPENROUTER_API_KEY` is set, with direct OpenAI as fallback. The Retell-side voice agent uses a separate `RETELL_AGENT_MODEL` (defaults to `gpt-4o`) — Retell hosts its own LLM and does not proxy through OpenRouter.

## The minimum mental model

```
Browser ─┬─ /(client)/* ──── Clerk-protected dashboard
         └─ /(user)/call/[id] ── public candidate WebRTC page

           │
           ▼ axios POST
        /api/* (8 routes, NONE auth-gated by code)
           │
   ┌───────┼─────────────┬─────────────────────────┐
   ▼       ▼             ▼                         ▼
Supabase  Retell SDK   OpenRouter / OpenAI    (no queue, no
(anon     (voice,      (configurable model    workers, no cache)
 key, no   own LLM)    via OPENAI_MODEL env;
 RLS)                  routes through helper
                       src/lib/openai.ts)
```

Six tables: `organization`, `user`, `interviewer`, `interview`, `response`, `feedback`. The tenancy boundary is **Clerk org id**, propagated client-side and trusted by the server.

## Architectural shape

- **Single Node process.** No background workers. No queue. No Redis. No cron.
- **Three categories of state**: Clerk session (in-memory), Supabase rows (durable), Retell call state (external, ephemeral). Local React state is held in 4 Context providers + ad-hoc `useState`.
- **Lazy analysis on dashboard read.** The webhook that *should* trigger post-call analysis is broken; instead `interviewCard.tsx` mass-fires `/api/get-call` whenever the dashboard list mounts. Bursty behaviour — see § Hot spots.
- **Voice never goes through this server.** WebRTC connects browser ⇄ Retell directly.
- **Three component libraries simultaneously** (Radix/shadcn, MUI, NextUI) — bundle bloat, visual inconsistency. See `TECH_STACK.md`.

## What works well

- **Route-group split** between `(client)` (authed) and `(user)` (public) is a clean way to expose two distinct UX shells from one app.
- **Retell offloading** — by punting voice/STT/TTS/recording to Retell, this codebase stays small.
- **Prompt-driven product behaviour** — the agent's personality and pacing live in `RETELL_AGENT_GENERAL_PROMPT` (`src/lib/constants.ts`). Easy to iterate on.
- **Server actions for PDF parsing** — clean separation between the upload UI and the langchain-using server side.
- **App Router conventions are followed** — dynamic routes, route handlers, server components are used appropriately.

## What's structurally weak

These are the patterns that bite back. Listed roughly by impact.

### 1. Anon-key Supabase + no RLS = effectively no DB-level security

Every file in `src/services/*` uses `createClientComponentClient` at module scope. That client uses `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Imported by both client *and* server code, so both call paths run with the anon role. `supabase_schema.sql` defines no RLS policies.

Net effect: **anyone with the public anon key (which is shipped to the browser) can read and write every table directly through the Supabase HTTP API**, bypassing the Next.js app entirely. The application enforces tenancy in JavaScript, but the database doesn't enforce anything.

What "right" looks like:

- Service-role key in the server-only API routes.
- Anon key + RLS policies for any browser-side reads.
- Or: stop doing browser-side Supabase calls entirely, route everything through `/api/*`.

### 2. API routes are unauthenticated

`src/proxy.ts` only protects `/dashboard(.*)` and `/call(.*)`. The middleware matcher includes `/api`, but the `auth.protect()` call only runs for the protected route patterns. **All 8 API routes are reachable without a Clerk session.** Some of them mutate org-scoped data (`/api/create-interview`), some bill external services (`/api/create-interviewer`, `/api/generate-*`, `/api/analyze-communication`), and one exposes any candidate's full transcript and recording URL (`/api/get-call`).

What "right" looks like: explicit `auth()` check in each route handler that mutates or reads tenant data; a public allowlist for the few candidate-flow routes (`register-call`); rate-limit per-IP and per-interview-id on those.

### 3. The post-call webhook is broken (3 distinct bugs)

`src/app/api/response-webhook/route.ts`:

- `JSON.stringify(req.body)` on a `ReadableStream` produces `"{}"`. Signature verification is therefore garbage.
- The destructure `const { event, call } = req.body` reads from the same stream — `undefined`.
- `axios.post("/api/get-call", ...)` uses a relative URL on the server; Node has no implied origin, so axios throws.

Net effect: Retell webhooks 401 (or silently fail). The system **only** does post-call analysis when a hiring user opens the dashboard and `interviewCard.tsx` fan-fires `/api/get-call`. This is the most-likely reason for "stuck on score loading" complaints.

Fix sketch:

```ts
export async function POST(req: NextRequest) {
  const raw = await req.text();
  const sig = req.headers.get("x-retell-signature") || "";
  if (!Retell.verify(raw, apiKey, sig)) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  const { event, call } = JSON.parse(raw);
  if (event === "call_analyzed") {
    await analyzeCallInProcess(call.call_id); // extracted from get-call/route.ts
  }
  return NextResponse.json({ status: 204 });
}
```

### 4. The `interviewCard` mount fan-out

`src/components/dashboard/interview/interviewCard.tsx:40-74`: on every mount, it fetches all responses for the interview, then for every unanalysed response fires `axios.post("/api/get-call")` in parallel. Each of those triggers a Retell call retrieval **and** an LLM request (via `src/lib/openai.ts` → OpenRouter or OpenAI).

With a dashboard showing 10 interview cards each with 20 unanalysed responses, you'll fire 200 concurrent LLM requests on a single page load. This will hit rate limits (OpenRouter or OpenAI, depending on routing) and burn cost — and reasoning models are dramatically more expensive per request.

What "right" looks like: a queue/worker that processes new responses asynchronously (the webhook *should* do this, once fixed); the dashboard reads cached `analytics` only.

### 5. SQL-filter injection in `getInterviewById`

`src/services/interviews.service.ts:21-34`:

```ts
.or(`id.eq.${id},readable_slug.eq.${id}`)
```

`id` is candidate-supplied URL path. PostgREST OR filters use comma as a separator and `.` for column.op syntax — a malicious `id` containing `,` or `.` can break the filter and select against arbitrary columns. Combined with no RLS, this is a real risk.

Fix: use `.or()` with parameterised structure, or do two separate queries (`.eq("id", id)` then `.eq("readable_slug", id)`).

### 6. Tenancy boundary leaks

- **`interviewer` has no `organization_id` column.** All custom interviewers created by the `createInterviewerCard` UI are globally visible across all tenants.
- **The custom interviewer creation flow is broken** anyway (no Retell agent is created — `agent_id` will be missing — see `DATA_FLOW.md` § 1c). So the leak is currently inert, but if someone fixes the UI, the leak becomes real.
- **Client-supplied `organization_id` is trusted** by `/api/create-interview`. A scripted client can create interviews against any org id.
- **`InterviewerService.getAllInterviewers()`** ignores the `clientId` parameter it receives — it just selects all rows.

### 7. No Zod / runtime validation at any boundary

`zod` is in `package.json` but isn't called from any `route.ts`. Every API route does `await req.json()` and trusts the result. Combined with #2 and #6 above, this means the threat model is "any malformed JSON crashes the route" at best, "data injection wherever the client controls a string" at worst.

### 8. The candidate `Call` component bugs

`src/components/call/index.tsx`:

- Module-level `webClient = new RetellWebClient()` singleton — fine in production, fragile in dev (StrictMode double-binds listeners).
- Timer `setInterval(() => setTime(time + 1), 10)` with stale-closure `time`. The effect re-runs every render, repeatedly creating/clearing the interval. Works by accident.
- `tabSwitchPrevention.tsx` exports a hook called from *both* the parent `Call` and the inner `TabSwitchWarning` component → two independent counters. The number persisted to DB is the parent's; the dialog displays the child's. Drift between the two is invisible to the user.
- "Old user" gate (`oldUserEmails.includes(email) || (interview?.respondents && !interview?.respondents.includes(email))`) — empty arrays in JS are truthy, so `respondents = []` blocks everyone.

### 9. Insights aggregation will silently overflow tokens

`src/app/api/generate-insights/route.ts`:

```ts
for (const response of responses) {
  callSummaries += response.details?.call_analysis?.call_summary;
}
```

No separator, no truncation, no token budget check. With 50+ responses this concat will hit the model's input context limit (varies by model — gpt-4o is 128K tokens; smaller models are tighter) and the call will 500. Fix: chunk + summarise hierarchically, or impose a budget.

### 10. XSS surface in transcript rendering

`src/components/call/callInfo.tsx:419`:

```tsx
<div dangerouslySetInnerHTML={{ __html: marked(transcript) }} />
```

`transcript` is built from Retell's transcript text with the candidate's `name` interpolated as `**${name}:**`. If `name` contains markdown-flavoured HTML, marked will render it. The other input — Retell's transcript text — is candidate speech transcribed by Retell, but Retell may pass through tool-call traces or system messages that contain markup.

Fix: render through `react-markdown` (which sanitises) or pipe through DOMPurify after `marked`.

### 11. Dead / unused / wrong dependencies

- `prisma` and `@prisma/client` — no schema, no usage.
- `fs: "^0.0.1-security"` — security stub. Almost certainly an accidental install.
- `init: "^0.1.2"` — cryptic. Probably accidental `npm install init`.
- Both `@shadcn/ui` and `shadcn-ui` — pick one.
- `md5`, `@types/md5` — no call sites in `src/`.
- `@tanstack/react-query` — provider mounted, never used.

### 12. Three Node versions, one project

`.nvmrc` says v22, CI uses 20, Dockerfile uses 23. Pick one and pin everywhere.

### 13. No tests, no type-check in CI

CI runs Biome. That's it. There's no `pnpm test`, no Vitest, no Playwright. CI doesn't even run `tsc --noEmit`. The Next.js build catches type errors only when CI builds — and CI doesn't build either.

### 14. Schema flaws

- No `interviewer.organization_id` (see #6).
- `response` has no `organization_id` (must be JOIN-fetched).
- `interview.questions` is JSONB, not a proper table — can't query by question content, can't index follow-up depth.
- Two ID generators: `nanoid` (interview.id) and `uuidv4` (question.id within JSONB). Pick one.
- No DB constraint enforcing the `plan` enum semantically (e.g., `allowed_responses_count` not constrained against the plan).

### 15. Performance hot spots

- `interviewCard.tsx` fan-out (#4).
- The interview detail page's `useEffect` re-fires on every `interview` state change because `interview` is in its own dep array (`src/app/(client)/interviews/[interviewId]/page.tsx:80-99`). Only the conditional `!interview ||` short-circuit avoids an infinite loop.
- All four context providers fetch on every Clerk auth event in parallel. No caching, no SWR-style revalidation.

## Hot spots — where to look first when something breaks

| Symptom | Suspect file |
|---|---|
| "I can't sign in / dashboard is empty" | `src/proxy.ts`, `src/contexts/clients.context.tsx` |
| "Candidate gets 'Interview Is Unavailable'" | `interview.is_active = false` in DB; `src/services/interviews.service.ts:21` for slug resolution |
| "Candidate clicks Start, nothing happens" | Browser console + Network tab on `/api/register-call`; check `RETELL_API_KEY` and `interviewer.agent_id` |
| "Score badge stays empty" | `src/components/dashboard/interview/interviewCard.tsx:40-74` (fan-out fails silently) and `src/app/api/get-call/route.ts` |
| "Insights generation 500s" | Token overflow in `generate-insights/route.ts`; or OpenAI rate-limit |
| "Question generation hangs >60s" | OpenRouter/OpenAI RPM limit, or reasoning model latency; `maxDuration = 60` in route |
| "Tab switch count is wrong" | `src/components/call/tabSwitchPrevention.tsx` — two independent hook instances |
| "Wrong protocol in share URL" | `NEXT_PUBLIC_LIVE_URL` lacks scheme; logic in `interviews/[id]/page.tsx` and `interviewCard.tsx` |

## What to fix first (priority queue)

If this codebase is production-bound, fix in this order:

1. **Auth on `/api/*` routes** (#2). Highest risk-to-effort ratio.
2. **Server-side Supabase calls via service-role key + RLS policies** (#1). The single biggest architectural change but unavoidable for a real product.
3. **Webhook fix** (#3). Unblocks correct, non-bursty post-call analysis.
4. **`interviewCard.tsx` fan-out** (#4). Prevents OpenAI cost surprise once #3 is in.
5. **Zod validation at API boundaries** (#7). Cheap, catches a category of bugs.
6. **`getInterviewById` filter injection** (#5). Easy patch.
7. **Tenant-scope `interviewer` table** (#6). Schema migration.
8. **Add CI type-check + Vitest scaffolding** (#13). Foundation for safe refactoring.
9. **Trim dead deps** (#11). Faster installs, smaller image.
10. **Fix the `Call` component subtleties** (#8). UX polish.

Items 1–3 are the "before-shipping-anything" bar. Items 4–8 are the "before-onboarding-real-users" bar.

## What an AI agent should know before generating code here

- **Path alias**: `@/*` → `src/*`. Use it.
- **Lint config**: Biome 1.9.4. Double quotes, semicolons, 100-char line, 2-space indent. Self-closing JSX elements required.
- **Server vs client**: Components default to server in App Router. Add `"use client"` only when needed. Services in `src/services/*` are client-component-style despite being importable from server contexts.
- **Don't add new component libraries.** Three is too many already.
- **Don't add tests in a separate runner.** There's no testing infra. If you add the first test, scaffold Vitest + a minimal config and document it.
- **The only DB migration tool is "edit `supabase_schema.sql` and run it manually."** Schema changes are not in version-controlled migrations — flag this when proposing schema changes.
- **LLM calls are server-side and centralised.** Always use `getLLMClient()` from `src/lib/openai.ts` — never instantiate `new OpenAI()` directly. The helper handles OpenRouter vs OpenAI routing, model selection, and the OpenRouter-only `reasoning` param. (Earlier inline clients used `dangerouslyAllowBrowser: true`; the helper removed that — don't reintroduce it.)
- **Retell calls are also server-side**, except for `RetellWebClient` which is intentionally browser-side.
- **Don't add features to the broken paths** without first fixing the brokenness — particularly the webhook and the custom interviewer creator.
- **The middleware-protected paths matter.** If you add a new authed page, make sure it's caught by the matcher. If you add a new public page, double-check it isn't.

## What an AI agent should NOT do

- Don't guess that a route is auth-protected. Check `src/proxy.ts`.
- Don't write to Supabase from new server routes assuming RLS will catch missing tenant filters. It won't.
- Don't introduce a new ID-generation library. Use `nanoid` if you need a URL slug.
- Don't render user-supplied content with `dangerouslySetInnerHTML` without a sanitiser.
- Don't extend the agent prompt template with secrets or PII — Retell stores prompts.
- Don't introduce blocking synchronous operations in API routes that already do an OpenAI call (most do). Vercel will time them out.
- Don't `pnpm install` something you can replace with native fetch / native APIs.

## Recent changes worth knowing

### LLM routing migrated to OpenRouter (configurable)

The four backend OpenAI calls (`/api/generate-interview-questions`, `/api/analyze-communication`, `/api/generate-insights`, `services/analytics.service.ts`) were refactored to a single helper `src/lib/openai.ts`. Behaviour:

- If `OPENROUTER_API_KEY` is set → calls go through `https://openrouter.ai/api/v1` with model `OPENAI_MODEL` (default `gpt-4o`). If `OPENAI_REASONING_ENABLED=true`, the OpenRouter-specific `reasoning: { enabled: true }` param is added.
- If `OPENROUTER_API_KEY` is absent → falls back to direct OpenAI with `OPENAI_API_KEY`. Reasoning is auto-disabled (would 400 against direct OpenAI).
- The Retell-side voice agent (in `/api/create-interviewer`) is on a separate `RETELL_AGENT_MODEL` env var (default `gpt-4o`) — **Retell does not proxy through OpenRouter.**

What this did NOT change: any of findings #1–#15 above. The migration is a vendor swap and helper extraction; all security and architectural debt is intact.

Files changed by the migration: `src/lib/openai.ts` (new), the four LLM call sites, `src/app/api/create-interviewer/route.ts`, `.env.example`, `package.json` (added `@types/uuid@^10` to fix a pre-existing build break).

## Closing observations

This codebase has a lot of velocity baked in — most of the features that actually ship a product (auth, voice, AI, persistence) are bought from vendors, and the Pramaan glue around them is thin. That's the strength.

The weakness is that the glue **trusts every layer** to enforce things that only the application can enforce: tenancy, auth on API routes, OpenAI cost discipline, idempotency. Production-readiness is mostly about adding those guardrails, not about reworking the architecture. The architecture is fine; the trust assumptions aren't.

Read `DEV_SETUP_GUIDE.md` to run it; read `ONBOARDING_GUIDE.md` to learn it; come back here when you're about to break something.
