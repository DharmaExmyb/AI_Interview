# ONBOARDING_GUIDE

For your first week on this codebase. Plan: get hands on the product, then read the code in the order that builds the right mental model, then make a small change end-to-end.

## Day 1 — Run it, use it

Don't read code today. Use the product the way a candidate and a hiring manager would.

1. Follow `DEV_SETUP_GUIDE.md` start-to-finish. Get a real interview created and complete one as a candidate in another browser tab.
2. Review the resulting analytics in the dashboard. Notice:
   - Overall score, communication score, per-question summaries.
   - Tab switch counter (try switching tabs during the interview to see it tick).
   - The recording player and the transcript with `**AI interviewer:**` / `**candidate-name:**` interleaved.
3. Try the soft edges:
   - Click **Insights** on the interview detail page (note: insights generation requires multiple completed responses).
   - Open the share popup and copy the embed code.
   - Toggle the interview between active/inactive.

You should now have *a working intuition* for what the product does. Until you do, the code is going to feel like a maze.

## Day 2 — Top-to-bottom architecture

Read in this order:

1. `PROJECT_OVERVIEW.md` — what / who / why.
2. `SYSTEM_ARCHITECTURE.md` — the layered diagram, the route group split, the provider chain. Pay special attention to the Mermaid diagrams.
3. `DATA_FLOW.md` § 1 (interview creation) and § 2 (candidate call). Skip § 3 for now.

Then open these three files in your editor and skim them — you don't need to fully understand them yet:

- `src/proxy.ts` — middleware (10 lines).
- `src/app/(client)/layout.tsx` — the dashboard shell, including provider composition.
- `src/components/providers.tsx` — the context stack.

Total Day-2 reading is ~30 minutes.

## Day 3 — The candidate flow in depth

This is the most product-critical and most fragile part of the codebase.

Trace `Call` end-to-end with the code open:

1. `src/app/(user)/call/[interviewId]/page.tsx` — the page shell.
2. `src/components/call/index.tsx` — the 550-line component. Read top-to-bottom slowly. Pay attention to:
   - `useEffect` hooks 99–264. They mostly bind event listeners on the module-level `webClient`.
   - `startConversation` (line 188) — the call setup ritual.
   - The timer logic (line 106) — read it carefully, there's a subtle bug masked by integer arithmetic.
   - The "old user" gate (line 200) — read the truth table.
3. `src/components/call/tabSwitchPrevention.tsx` — note that `useTabSwitchPrevention` is a hook called from *two* places (the parent `Call` and the inner `TabSwitchWarning` component). Each consumer holds its own counter state.
4. `src/app/api/register-call/route.ts` — what the browser actually POSTs to.
5. `src/lib/constants.ts` — the agent prompt template. **The interviewer's personality, pacing, and follow-up policy live here in plain English.** Tweaking this string is how you change the product's behaviour.

By the end of Day 3 you should be able to draw the candidate flow on a whiteboard from memory.

## Day 4 — The dashboard side

Read `DATA_FLOW.md` § 3 (post-call analysis) again. Then with code open:

1. `src/app/(client)/dashboard/page.tsx` — the interview list.
2. `src/components/dashboard/interview/interviewCard.tsx` — note the mass `/api/get-call` fan-out on mount. This is the most expensive thing on the dashboard.
3. `src/app/(client)/interviews/[interviewId]/page.tsx` — the detail page that shows responses.
4. `src/components/call/callInfo.tsx` — per-call view (transcript, scores, audio).
5. `src/services/analytics.service.ts` and `src/lib/prompts/analytics.ts` — the OpenAI call that produces the score.

Look at `src/services/*` as a group. They all use the same pattern: anon-key Supabase client at module scope, ad-hoc `try/catch` returning `[]`. Copy the pattern when adding new data access — but be aware of the implications described in `AI_SUMMARY.md` § Security.

## Day 5 — Make a small change end-to-end

Pick one of these starter tasks. They're scoped to be doable in a day, exercise multiple layers, and produce an obviously-shippable diff.

### Starter task A: Fix the broken webhook (high value)

`src/app/api/response-webhook/route.ts` has three bugs documented in `API_DOCUMENTATION.md`. Fix all three:

- Read the raw body with `await req.text()` *before* parsing.
- Pass that raw text to `Retell.verify(...)`.
- Replace the relative `axios.post("/api/get-call", ...)` with a direct call into the analysis logic — i.e. extract a service function from `get-call/route.ts` and call it in-process.

Why it's a good first task: forces you to understand the App Router request model, the analysis pipeline, and the production deployment story (because you'll want to test it).

### Starter task B: Add basic auth + per-org filter to `/api/create-interview`

Currently anyone can POST to `/api/create-interview` with any `organization_id`. Fix it:

- Use `auth()` from `@clerk/nextjs/server` inside the handler to get the calling user + org.
- Server-side, **override** `organization_id` and `user_id` from the Clerk session, ignoring whatever the client sent.
- Reject the request with 401 if there's no Clerk session.

Why it's a good first task: introduces you to Clerk's server-side auth helpers and the multi-tenant boundary.

### Starter task C: Wire the depth-level UI through to Retell

The "Low/Medium/High" follow-up depth buttons in `questionCard.tsx` set `follow_up_count` on each question, but that field is never sent to Retell. The `RETELL_AGENT_GENERAL_PROMPT` in `src/lib/constants.ts` doesn't reference per-question follow-up depth at all.

- Modify the prompt template to include a per-question follow-up directive.
- Modify `Call.startConversation` to pass per-question follow-up info as dynamic variables (or stringify the questions richly).
- Verify a real call respects the new depth.

Why it's a good first task: forces you to think about the LLM-as-API contract and how product features cross the language-model boundary.

## Common pitfalls that will trip you up

These are the things you'll trip over because they're not obvious:

1. **Auth runs only in `proxy.ts`.** If you're tempted to assume a route is auth-checked, check the matcher. API routes are *not* protected.
2. **Services call Supabase with the anon key, even server-side.** Server context doesn't help you here — a service-role client doesn't exist. If you add an admin operation, you need to introduce one.
3. **No RLS in `supabase_schema.sql`.** Tenancy isolation is purely application-side. If you skip the org check in JS, the DB won't catch it.
4. **`createClientComponentClient` at module scope** in every service. Mocking these in tests is hard. (There are no tests, but if you add them, you'll feel this.)
5. **Two unrelated `/call` paths** exist: the public candidate page (`/call/[id]`) and the dashboard query param (`?call=<call_id>` on `/interviews/[id]`). The middleware matcher `/call(.*)` matches the first — which is supposed to be public. This looks like a misconfiguration; flag it before "fixing" it.
6. **`webClient` is a module-level singleton** in `src/components/call/index.tsx`. React Strict Mode in dev causes the listeners to be bound twice. Add `webClient.removeAllListeners()` carefully.
7. **The `--webpack` flag is intentional.** Don't drop it; Next.js 16 + Turbopack has compatibility issues this codebase hasn't navigated yet.
8. **`next.config.js` has a `node:` → `""` regex replacement** in webpack config — a workaround for a Next.js issue. Don't remove it without understanding why it's there.
9. **The custom interviewer creation UI is broken** (no Retell `agent_id` is generated). Don't be confused if a user-created interviewer's call fails.
10. **CI runs only Biome.** It doesn't run TypeScript or any tests. Run `pnpm exec tsc --noEmit` and your starter-task functional test manually before opening a PR.

## Where to ask questions

- Architecture questions: read `SYSTEM_ARCHITECTURE.md`. If your question isn't answered there, it's worth asking the team.
- "What's the right way to add X?": there isn't a written style guide. Look at the closest analog in the codebase (e.g., copying the shape of `interviews.service.ts` for new tables). Be ready for the answer to be "do it the same way the existing code does it, even if it's not great" — refactoring is a separate conversation.
- Security questions: `AI_SUMMARY.md` is the running list. Read it before asking.

## Suggested daily check

Each day, run:

```bash
pnpm check:ci          # Biome
pnpm exec tsc --noEmit # TypeScript (CI doesn't do this!)
```

Both should pass on `main`. If they don't on a freshly-pulled `main`, *that* is what to ask about first.
