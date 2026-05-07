# Clerk & Retell AI — Dependency Audit

This document audits how Pramaan (this fork) uses **Clerk** (auth + organizations) and **Retell AI** (voice agent infrastructure), explains why each is in the stack, and walks through what it would take to remove or replace them.

Sources at the bottom of the file — pricing in particular changes often, so verify with the vendor before committing to a budget.

---

## A. Clerk

Clerk is the multi-tenant auth provider. It owns sign-in/sign-up UI, the user identity, the organization model, and the middleware that gates `/dashboard(.*)` and `/call(.*)` routes. Clerk's user IDs and organization IDs are stored on `interview.user_id` / `interview.organization_id` / `user.id` rows in Supabase, so the two services are coupled at the data layer.

### A.1 Where Clerk is used

| File | What it does | Clerk surface |
|---|---|---|
| [package.json:16](../package.json#L16) | `@clerk/nextjs ^6.36.10` dependency | SDK install |
| [.env.example:6-8](../.env.example#L6) | `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | API keys |
| [src/proxy.ts:1-18](../src/proxy.ts#L1) | `clerkMiddleware(...)` + `createRouteMatcher` gate `/dashboard(.*)` and `/call(.*)`; runs `auth.protect()` to redirect unauthed users to sign-in | `clerkMiddleware`, `createRouteMatcher` |
| [src/app/(client)/layout.tsx:54-92](../src/app/(client)/layout.tsx#L54) | Wraps recruiter app in `<ClerkProvider dynamic signInFallbackRedirectUrl="/dashboard" afterSignOutUrl="/sign-in">` | `ClerkProvider` |
| [src/app/(user)/layout.tsx:42-58](../src/app/(user)/layout.tsx#L42) | Wraps candidate `/call/[interviewId]` page in a (more permissive) `<ClerkProvider dynamic>` | `ClerkProvider` |
| [src/app/(client)/sign-in/[[...sign-in]]/page.tsx:7](../src/app/(client)/sign-in/[[...sign-in]]/page.tsx#L7) | `<SignIn forceRedirectUrl="/dashboard" />` — entire sign-in form is a Clerk component | `<SignIn>` |
| [src/app/(client)/sign-up/[[...sign-up]]/page.tsx:7](../src/app/(client)/sign-up/[[...sign-up]]/page.tsx#L7) | `<SignUp forceRedirectUrl="/dashboard" />` | `<SignUp>` |
| [src/components/navbar.tsx:18-32](../src/components/navbar.tsx#L18) | `<OrganizationSwitcher>` and `<UserButton>` in the top nav — switching between Clerk orgs flips `organization?.id`, which downstream queries scope on | `OrganizationSwitcher`, `UserButton` |
| [src/contexts/clients.context.tsx:22-46](../src/contexts/clients.context.tsx#L22) | `useClerk()` + `useOrganization()` to bootstrap `ClientService.getClientById(user.id, user.emailAddresses[0].emailAddress, organization.id)` and `getOrganizationById(organization.id, organization.name)` | `useClerk`, `useOrganization` |
| [src/contexts/interviews.context.tsx:32-63](../src/contexts/interviews.context.tsx#L32) | Fetches interviews scoped to `user?.id` AND `organization?.id` | `useClerk`, `useOrganization` |
| [src/contexts/interviewers.context.tsx:30-55](../src/contexts/interviewers.context.tsx#L30) | Fetches interviewers scoped to `user?.id` | `useClerk` |
| [src/components/dashboard/interview/create-popup/questions.tsx:20-63](../src/components/dashboard/interview/create-popup/questions.tsx#L20) | On save, stamps `interviewData.user_id = user?.id`, `interviewData.organization_id = organization?.id`, `logo_url = organization?.imageUrl` onto the new interview row | `useClerk`, `useOrganization` |
| [src/components/dashboard/interviewer/createInterviewerCard.tsx:37-58](../src/components/dashboard/interviewer/createInterviewerCard.tsx#L37) | Stamps `user_id: user?.id` when saving a new interviewer | `useClerk` |
| [src/app/(client)/dashboard/page.tsx:18-39](../src/app/(client)/dashboard/page.tsx#L18) | Uses `organization?.id` to look up plan/billing on render | `useOrganization` |
| [src/app/(client)/interviews/[interviewId]/page.tsx:63-104](../src/app/(client)/interviews/[interviewId]/page.tsx#L63) | Uses `organization?.id` to look up plan/billing on the interview detail page | `useOrganization` |

**Clerk-shaped data on disk** (Supabase schema):
- `"user".id` is `TEXT PRIMARY KEY` and stores the **Clerk user ID** (e.g. `user_2nXvOQR...`)
- `"user".email` cached from `user.emailAddresses[0].emailAddress`
- `"user".organization_id` references `organization.id`
- `organization.id` is `TEXT PRIMARY KEY` and stores the **Clerk organization ID** (e.g. `org_2nXv...`)
- `organization.name` cached from `organization?.name`
- Every interview, response, and feedback row hangs off these IDs

### A.2 Why we need Clerk today

| Capability | What Clerk provides | What we'd lose without it |
|---|---|---|
| **Multi-tenant orgs** | Native organizations primitive — users can belong to multiple orgs, switch between them via `<OrganizationSwitcher>`, invite teammates, set roles | Currently the *only* way the app scopes data per company. Every interview row has `organization_id`. RLS is expected to enforce isolation. |
| **Hosted auth UI** | `<SignIn>` and `<SignUp>` components ship with email/password, OAuth (Google, GitHub, etc.), MFA, password reset, email verification — zero UI to build | We'd need to build all of that against Supabase Auth ourselves |
| **Middleware-level route protection** | `clerkMiddleware` + `createRouteMatcher` does session validation in Next.js middleware | We'd write our own middleware with Supabase server-side helpers |
| **User profile widget** | `<UserButton>` shows avatar, account settings link, sign-out | Custom-built |
| **Webhooks for user lifecycle** | Clerk sends webhooks on user.created / org.created / membership.created (not yet used in this codebase, but available) | N/A |

Bottom line: **Clerk's organization model is what makes this a B2B app rather than a single-tenant tool**. Replacing it without losing multi-tenancy is the bulk of the work.

### A.3 Removing Clerk and using only Supabase Auth

This is doable but non-trivial. Supabase Auth (GoTrue) is solid for users, social login, password reset, and JWT — but it has **no native organization model**. You'd have to build multi-tenancy yourself with junction tables and RLS policies.

#### Step 1 — Database changes

Add these tables (or rename `organization` if you keep it):

```sql
-- New: org membership junction (many-to-many users <-> orgs)
CREATE TABLE organization_member (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id text REFERENCES organization(id),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member', -- 'owner' | 'admin' | 'member'
  created_at timestamptz DEFAULT now(),
  UNIQUE (organization_id, user_id)
);

-- Change "user".id from TEXT (Clerk format) to uuid (Supabase auth.users.id)
-- ALTER TABLE: see migration notes below
```

Existing `interview.user_id` and `interview.organization_id` columns stay shape-compatible. Only their *values* change (Clerk-format strings → Supabase UUIDs / new org IDs). You'll need a backfill script that maps Clerk IDs → Supabase IDs row-by-row.

#### Step 2 — RLS policies (replace Clerk's runtime enforcement)

Clerk doesn't enforce tenancy on the DB — it just provides the IDs. Today the JS client queries are trusted to scope correctly. Once Clerk goes away, you need real RLS:

```sql
ALTER TABLE interview ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users see interviews in their orgs"
  ON interview FOR SELECT
  USING (
    organization_id IN (
      SELECT organization_id FROM organization_member
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "users insert interviews in their orgs"
  ON interview FOR INSERT
  WITH CHECK (
    organization_id IN (
      SELECT organization_id FROM organization_member
      WHERE user_id = auth.uid()
    )
  );
-- Similar for UPDATE / DELETE, on interview / response / feedback / interviewer
```

This is a hard prerequisite. The current codebase queries Supabase from the browser without server-side gating; without RLS, removing Clerk would let any authenticated user read any tenant's interviews.

#### Step 3 — Code changes

| File | Action |
|---|---|
| `package.json` | Remove `@clerk/nextjs`. Already have `@supabase/auth-helpers-nextjs` and `@supabase/supabase-js`. |
| `src/proxy.ts` | Replace `clerkMiddleware` with Supabase's middleware pattern: `createMiddlewareClient`, call `supabase.auth.getSession()`, redirect unauthenticated users hitting `/dashboard` or `/call` |
| `src/app/(client)/layout.tsx` and `src/app/(user)/layout.tsx` | Remove `<ClerkProvider>` wrappers entirely |
| `src/app/(client)/sign-in/page.tsx` | Build a custom email/password (and optional OAuth) form using `supabase.auth.signInWithPassword` / `signInWithOAuth`. Or adopt [`@supabase/auth-ui-react`](https://supabase.com/docs/guides/auth/auth-helpers/auth-ui) for a drop-in component, but it's less polished than Clerk's. |
| `src/app/(client)/sign-up/page.tsx` | Same treatment — `supabase.auth.signUp`, plus email verification flow |
| `src/components/navbar.tsx` | Replace `<UserButton>` with a custom dropdown (avatar, settings, sign-out via `supabase.auth.signOut`). Replace `<OrganizationSwitcher>` with a custom select pulling from `organization_member` joined to `organization`. **This is the chunkiest UI rewrite** — Clerk's switcher handles invites, role management, and creation flows out of the box. |
| `src/contexts/clients.context.tsx` | Replace `useClerk()` / `useOrganization()` with a Zustand/Context store that holds `{ user, currentOrg }` derived from `supabase.auth.getUser()` + a query against `organization_member` |
| `src/contexts/interviews.context.tsx`, `interviewers.context.tsx` | Same treatment — read user/org from your new auth store |
| `src/components/dashboard/interview/create-popup/questions.tsx` | `interviewData.user_id = user?.id`, `interviewData.organization_id = currentOrg?.id` from the new store |
| `src/components/dashboard/interviewer/createInterviewerCard.tsx` | `user_id: user?.id` from the new store |
| `src/app/(client)/dashboard/page.tsx`, `interviews/[interviewId]/page.tsx` | `currentOrg?.id` from new store |

#### Step 4 — Migration of existing data

| Item | Approach |
|---|---|
| **Existing users** | Export from Clerk (Clerk dashboard → Users → CSV export). For each, create a Supabase user via admin API. **Passwords cannot be migrated transparently** — Clerk uses bcrypt at a different work factor than Supabase, so you have two options: (a) force everyone to reset password on first sign-in via magic-link, or (b) Supabase supports password-hash import for some hash types — check [supabase docs](https://supabase.com/docs/guides/auth/server-side/password-based-auth) at the time of migration. |
| **User IDs in DB** | Build an `id_map (clerk_id text, supabase_id uuid)` table during migration, then rewrite `user.id`, `interview.user_id`, etc. through it. Run inside a transaction. |
| **Orgs** | `organization.id` rows already exist (Clerk-format strings). You can keep them as-is — they're just opaque IDs. You don't have to remap orgs unless you want UUIDs everywhere. |
| **Memberships** | Backfill `organization_member` from Clerk's "Memberships" CSV export — for every (clerk_user_id, clerk_org_id, role) row, write `(supabase_user_id, organization_id, role)`. |

#### Step 5 — UI features you will need to rebuild

These come "for free" in Clerk and have to be hand-built against Supabase:

- Org creation flow (recruiter creates a new company workspace)
- Org invitation flow (invite-by-email, accept invitation, role assignment)
- Org switcher dropdown (with the create + invite affordances)
- Account settings page (change email, change password, manage MFA)
- Email verification UX (Supabase sends the email; you build the "please verify" gate)
- Password reset flow

**Rough effort**: 1–2 weeks for a single engineer if you're disciplined and skip nice-to-haves. The org-invitation flow is the most time-consuming because Clerk's is genuinely polished.

#### Step 6 — What you gain

- **No Clerk bill** (~$25/mo Pro tier or higher for B2B features in 2026)
- **Single auth provider** — no need to JWT-sync between Clerk and Supabase RLS (today this is implicit because the client trusts queries; it would be required if you turned on real RLS while keeping Clerk)
- **Full ownership of the user table** — easier to do compliance, deletion, and exports

#### Step 7 — What you lose

- ~1–2 weeks of dev time to rebuild org/invite UI
- Clerk's hardened auth UI (rate limiting, bot protection, password policies are built-in; Supabase has them too but you wire them yourself)
- Easy MFA (Clerk: one toggle. Supabase: you build the enrollment UI)
- Clerk's user-impersonation / admin tooling (useful for support)

**Recommendation**: only worth it if (a) Clerk's bill is hurting, or (b) you're doing other Supabase-native work (Edge Functions, real-time) and want one source of truth. For a small B2B SaaS that just needs to ship, Clerk earns its keep. The `docs/PRAMAAN.md` spec hints at this migration ("PostgreSQL, custom JWT auth"), so it's clearly on the future roadmap — just plan it as a 2-week project, not an afternoon.

---

## B. Retell AI

Retell AI is the voice-agent platform. It owns the WebRTC channel between the candidate's browser and the LLM, runs the voice agent (STT → LLM → TTS), stores transcripts and recordings, and emits webhooks when calls finish.

### B.1 Where Retell is used

| File | What it does | Retell surface |
|---|---|---|
| [package.json:71-72](../package.json#L71) | `retell-client-js-sdk ^2.0.0` (browser) + `retell-sdk ^4.19.0` (server) | SDKs |
| [.env.example:14-34](../.env.example#L14) | `RETELL_API_KEY`, `RETELL_AGENT_MODEL` | API key + model selection |
| [src/app/api/create-interviewer/route.ts:7-54](../src/app/api/create-interviewer/route.ts#L7) | `retell.llm.create({ model, general_prompt, general_tools })` then `retell.agent.create({ response_engine, voice_id: "11labs-Chloe", agent_name })` to provision two default voice agents (Lisa + Bob). Stores `agent_id` on `interviewer` rows. | `retell.llm.create`, `retell.agent.create` |
| [src/app/api/register-call/route.ts:6-22](../src/app/api/register-call/route.ts#L6) | Looks up the interviewer's `agent_id`, calls `retell.call.createWebCall({ agent_id, retell_llm_dynamic_variables })`, returns `{ call_id, access_token }` to the browser | `retell.call.createWebCall` |
| [src/app/api/get-call/route.ts:6-51](../src/app/api/get-call/route.ts#L6) | `retell.call.retrieve(call_id)` to pull the analyzed call (transcript, recording URL, sentiment, end timestamp) and persist `details` + `analytics` onto the `response` row | `retell.call.retrieve` |
| [src/app/api/response-webhook/route.ts:3-46](../src/app/api/response-webhook/route.ts#L3) | Verifies webhook signature with `Retell.verify(...)`. On `call_analyzed`, self-calls `/api/get-call` to fetch and persist | `Retell.verify` (HMAC), webhook handler |
| [src/components/call/index.tsx:26-220](../src/components/call/index.tsx#L26) | Browser SDK: `new RetellWebClient()`, `webClient.startCall({ accessToken, ... })`, listens for transcript update events, triggers end-call. The audio never touches our server — it's a direct WebRTC channel from the browser to Retell. | `RetellWebClient` |
| [src/lib/constants.ts:1](../src/lib/constants.ts#L1) | `RETELL_AGENT_GENERAL_PROMPT` — the system prompt the Retell-hosted LLM uses, with placeholders like `{{mins}}` for dynamic variables | Prompt + dynamic variables |
| [supabase_schema.sql `interviewer.agent_id`](../supabase_schema.sql#L24) | DB column — every interviewer row has a Retell-side `agent_id` | Persisted Retell ID |
| [supabase_schema.sql `response.call_id, details, analytics`](../supabase_schema.sql#L66) | DB columns — `call_id` is the Retell call identifier; `details` caches the JSON payload Retell returns; `analytics` is OpenAI's analysis of `details.transcript` | Persisted Retell artifacts |

**Retell-shaped data on disk:**
- `interviewer.agent_id` (Retell agent ID, format `agent_xxxxx`)
- `response.call_id` (Retell call ID, format `call_xxxxx`)
- `response.details` is the **full Retell call object** cached as JSONB (transcript, recording URL, sentiment, call_completion_rating, etc.)

### B.2 Why we need Retell today

| Capability | What Retell provides | Effort to replicate |
|---|---|---|
| **WebRTC voice channel** | Browser ↔ agent audio over WebRTC. No media handling on our server. | High. Requires WebRTC infrastructure (LiveKit / Daily / custom). |
| **Voice agent loop** | Mic → STT (Deepgram/etc.) → LLM (GPT-4o or any) → TTS (ElevenLabs/etc.) → speaker, with VAD, barge-in handling, interruption recovery. | High. This is a real-time orchestration problem with tight latency budgets. |
| **Voice library** | Curated voices from ElevenLabs, OpenAI, Cartesia, etc. via `voice_id` (e.g. `11labs-Chloe`, `11labs-Brian`). | Low (you can bring your own ElevenLabs API key elsewhere too). |
| **Recording & transcript storage** | Recording URL + full transcript persisted by Retell. We just cache them. | Medium. You'd store recordings in S3 and transcripts in your DB. |
| **Post-call analysis** | Retell auto-runs `call_analysis` (sentiment, summary, completion rating) before firing `call_analyzed`. | Low — we already do most of this ourselves via `src/services/analytics.service.ts` (OpenAI on the transcript). |
| **Webhook signature verification** | `Retell.verify(...)` validates HMAC | Trivial to write yourself once you control the source |
| **Tools (function calling)** | `general_tools: [{ type: "end_call", ... }]` lets the agent terminate the call | Available on every modern agent platform |
| **Dynamic prompt variables** | `retell_llm_dynamic_variables: { mins, name, ... }` — runtime-injected into the prompt template | Standard feature |
| **Telephony (PSTN)** | Inbound/outbound phone numbers (not used by this codebase — we only do web calls) | Not relevant for this fork |

### B.3 Alternatives — comparison

The voice-AI space in 2026 splits into three camps: **all-in-one platforms** (Retell, Vapi, Bland), **DIY frameworks on managed WebRTC** (LiveKit Agents, Pipecat), and **single-model speech-to-speech APIs** (OpenAI Realtime, ElevenLabs Conversational AI).

| Platform | Type | Per-minute cost (mid-stack, web call) | Web-call SDK | Self-host | Recordings | Built-in analytics | Fit for this codebase |
|---|---|---|---|---|---|---|---|
| **Retell AI** (current) | Managed all-in-one | $0.07/min platform + LLM ($0.01–0.06) + voice (ElevenLabs ≈ $0.06) ≈ **$0.13–0.30/min** total | Yes | No | Yes | Yes | — |
| **Vapi** | Managed all-in-one | $0.05/min platform + provider passthrough (STT + LLM + TTS) — total often **$0.10–0.20/min**, but stack costs can balloon to $0.25–0.33/min depending on choices | Yes | No (cloud only) | Yes | Yes | **Most drop-in alternative.** Same primitives — agents, calls, webhooks, transcripts. Provider-agnostic so you can mix-and-match STT/LLM/TTS. Best if you want flexibility and have engineers. |
| **LiveKit Agents** | Open-source framework + LiveKit Cloud (or self-host) | Cloud: $0.01/min agent session + $0.0004/min WebRTC + provider passthrough = **~$0.06–0.12/min** total. **Self-hosted: only provider costs (~$0.04–0.08/min)** | Yes (LiveKit's WebRTC SDK) | **Yes — fully self-hostable** | Yes (you store) | Build yourself | **Most cost-efficient at scale, but biggest engineering lift.** You write the agent loop in Python or Node. LiveKit owns the WebRTC; you own the orchestration. ~60–80% cheaper than Retell above 10k min/month. The PRAMAAN.md roadmap explicitly calls this out as the destination ("LiveKit Agents"). |
| **Pipecat** (Daily.co) | Open-source framework on Daily WebRTC | Provider costs only + Daily WebRTC ~$0.004/min = **~$0.05–0.10/min** total | Yes (Daily SDK) | Partly (Daily is managed; agent code is yours) | Yes (Daily) | Build yourself | Similar profile to LiveKit Agents. Python-first. Less mature ecosystem than LiveKit but same price model. |
| **OpenAI Realtime API** (`gpt-realtime`) | Single-model speech-to-speech | Audio-token pricing — varies, but typically **$0.10–0.30/min** for premium use; cheaper with `gpt-4o-mini-realtime` (~$0.06–0.12/min) | No (you build the WebRTC/WebSocket transport) | No (OpenAI-hosted) | No (you build) | No (you build) | Lowest latency (single model handles speech in + out, no STT/TTS round-trip). But you build everything around it: WebRTC, recording storage, transcripts, analytics, post-call hooks. |
| **ElevenLabs Conversational AI** | Managed all-in-one | ~$0.10–0.18/min depending on tier (ElevenLabs voices come at no extra markup) | Yes | No | Yes | Some | Best voice quality (ElevenLabs heritage). Newer platform — fewer enterprise features than Retell/Vapi. |
| **Bland AI** | Managed (phone-call focused) | $499/mo Scale + $0.11/min ≈ **$0.11+/min after subscription** | Limited (phone-first) | No | Yes | Yes | Optimized for outbound dial / cold-call use cases. Worse fit for browser-based interviews. |

**Cost example for this app's scale.** Assume 10,000 candidate calls/month × 4 min avg = 40,000 minutes:

| Platform | Estimated monthly cost (40k min) |
|---|---|
| Retell @ $0.15/min mid-stack | **~$6,000** |
| Vapi @ $0.13/min (lean stack) | ~$5,200 |
| Vapi @ $0.25/min (premium voices) | ~$10,000 |
| LiveKit Cloud @ $0.10/min | ~$4,000 |
| **LiveKit self-hosted @ $0.05/min provider passthrough** | **~$2,000** |
| OpenAI Realtime mini @ $0.10/min | ~$4,000 |

These are illustrative — your real cost depends on which LLM and which voice you pick. **All vendors with platform fees disappear when you self-host on LiveKit Agents**; you're left paying only Deepgram (STT) + your LLM provider + ElevenLabs/Cartesia (TTS) + ~$50/mo for compute.

### B.4 Recommendations

**Stay with Retell if:** you're at <10k minutes/month, you don't have engineers to spare for an integration project, and you value the polished out-of-the-box experience (`call_analyzed` webhook, transcript storage, sentiment analysis — all included). At your current scale, the per-minute cost is a rounding error vs. engineering time.

**Move to Vapi if:** you want a near-drop-in replacement with more control over the LLM/STT/TTS stack and a slightly lower bill. The migration is mostly swapping `retell-sdk` for `@vapi-ai/server-sdk` and renaming the equivalent endpoints (`vapi.calls.create`, `vapi.assistants.create`). Webhook payloads differ — you'll rewrite `response-webhook/route.ts` and the call-detail mapping in `get-call/route.ts`. Estimated effort: 3–5 days.

**Move to LiveKit Agents if:** you're scaling past 10k minutes/month or you want full control over the agent loop (custom interruption handling, custom barge-in, MCP tool integration). This is what `docs/PRAMAAN.md` already names as the eventual destination. Estimated effort: 2–3 weeks for the first cut, plus ongoing ownership of the agent runtime. **Biggest cost win** at scale (60–80% reduction).

**Move to OpenAI Realtime if:** latency is the most important thing and you want the agent and the LLM to be the same model (no STT/TTS handoff). Build cost is highest because you're writing your own WebRTC transport, recording pipeline, and analytics. Worth it for very latency-sensitive use cases — interview screens are not that.

**Don't move to Bland AI** — it's optimized for outbound phone calls, not browser-based interviews.

### B.5 Migration sketch (Retell → Vapi)

For the most likely near-term move, here's a concrete file-level diff sketch:

| File | Retell today | Vapi after |
|---|---|---|
| `package.json` | `retell-sdk`, `retell-client-js-sdk` | `@vapi-ai/server-sdk`, `@vapi-ai/web` |
| `.env` | `RETELL_API_KEY`, `RETELL_AGENT_MODEL` | `VAPI_API_KEY`, `VAPI_PUBLIC_KEY` |
| `src/app/api/create-interviewer/route.ts` | `retell.llm.create(...)` + `retell.agent.create(...)` | `vapi.assistants.create({ model, voice, firstMessage, ... })` — single call instead of two |
| `src/app/api/register-call/route.ts` | `retell.call.createWebCall({ agent_id, retell_llm_dynamic_variables })` | `vapi.calls.create({ assistantId, assistantOverrides: { variableValues } })` |
| `src/app/api/get-call/route.ts` | `retell.call.retrieve(call_id)` | `vapi.calls.get(call_id)` — different payload shape; map fields |
| `src/app/api/response-webhook/route.ts` | `Retell.verify(...)` + `event === "call_analyzed"` | Vapi has webhook signature verification + an `end-of-call-report` event with similar semantics |
| `src/components/call/index.tsx` | `new RetellWebClient(); webClient.startCall({ accessToken })` | `import Vapi from "@vapi-ai/web"; const vapi = new Vapi(publicKey); vapi.start(assistantId)` — different event API for transcript updates |
| `interviewer.agent_id` column | Holds Retell agent IDs | Holds Vapi assistant IDs (rename to `assistant_id` if you want, but keeping `agent_id` is fine) |
| `response.call_id`, `response.details` | Retell call ID + Retell call object JSON | Vapi call ID + Vapi call object JSON — both have transcript, recording URL, end timestamp, summary |

The OpenAI-based analytics layer (`src/services/analytics.service.ts`) doesn't change — it just receives a transcript string. The bulk of the work is mapping Vapi's call object to the shape the recruiter dashboard expects (`details.call_analysis.user_sentiment`, `details.transcript`, `details.recording_url`, `details.start_timestamp`, `details.end_timestamp`).

---

## Sources

**Clerk / Supabase Auth**
- [Supabase vs Clerk (2026): Built-in Auth vs Dedicated Auth Service — buildmvpfast](https://www.buildmvpfast.com/compare/supabase-vs-clerk)
- [How to Migrate from Clerk to Supabase Auth (Save $200+/month) — DEV.to](https://dev.to/depfixer/how-to-migrate-from-clerk-to-supabase-auth-save-200month-2j4p)
- [Authentication in 2026: Supabase vs Clerk vs Auth.js vs Firebase Auth — NetworkersHome](https://ai.networkershome.com/blog/auth-compared)
- [Implementing multi-tenancy into a Supabase app with Clerk — Clerk blog](https://clerk.com/blog/multitenancy-clerk-supabase-b2b)
- [Clerk + Supabase third-party auth integration — Supabase docs](https://supabase.com/docs/guides/auth/third-party/clerk)

**Retell AI**
- [Retell AI Pricing page](https://www.retellai.com/pricing)
- [Retell AI pricing 2026: Per-minute costs & plan guide — eesel.ai](https://www.eesel.ai/blog/retell-ai-pricing)
- [Retell AI Pricing 2026: Per-Minute Costs, Hidden Fees & Cheaper Alternative — Dialora](https://www.dialora.ai/blog/retell-ai-pricing)
- [Real-Time Pricing Showdown: What 10k Minutes Cost — Retell AI](https://www.retellai.com/resources/voice-ai-platform-pricing-comparison-2025)

**Vapi**
- [Vapi vs Retell: Find the Best Alternative for AI Phone Agents — Retell AI](https://www.retellai.com/comparisons/retell-vs-vapi)
- [Retell AI vs Vapi 2026: Which Platform Is Actually Better? — Famulor blog](https://www.famulor.io/blog/retell-ai-vs-vapi-2026-which-platform-is-actually-better)
- [Difference Between VAPI AI vs RETELL AI Voice AI Platforms — F22 Labs](https://www.f22labs.com/blogs/difference-between-vapi-ai-vs-retell-ai-voice-ai-platforms/)

**LiveKit Agents**
- [LiveKit Pricing](https://livekit.com/pricing)
- [livekit/agents — open-source framework on GitHub](https://github.com/livekit/agents)
- [LiveKit Agents documentation](https://docs.livekit.io/agents/)
- [Build and Deploy LiveKit AI Voice Agents: The 2026 Playbook — Forasoft](https://www.forasoft.com/blog/article/livekit-ai-agents-guide)

**Voice AI overview**
- [How Much Does Voice AI Cost? Full Pricing Breakdown for 2026 — CloudTalk](https://www.cloudtalk.io/blog/how-much-does-voice-ai-cost/)
- [Top 12 AI Voice Agents in 2026 (Compared) — Pickaxe](https://pickaxe.co/post/top-ai-voice-agents)
