# API_DOCUMENTATION

The API consists of:
- **8 route handlers** under `src/app/api/*/route.ts` (HTTP-callable).
- **1 server action** under `src/actions/parse-pdf.ts` (callable from React Server Components / form submissions, not HTTP).

There is no OpenAPI spec. There is no input validation library wired to any boundary (despite `zod` being in `package.json`).

## Auth posture (read this first)

The Clerk middleware in `src/proxy.ts:3` only protects:

```ts
const isProtectedRoute = createRouteMatcher(["/dashboard(.*)", "/call(.*)"]);
```

The middleware matcher includes `/(api|trpc)(.*)` (so the middleware *runs* for API routes), but `auth.protect()` is only called when `isProtectedRoute(req)` returns true. Since neither matcher pattern includes `/api`, **every route below is reachable without a Clerk session** unless the route does its own check (none do).

This is not a documentation choice — it's the actual behaviour as of `0de34c3`. Treat the table below accordingly.

| Route | Method | Auth-required? (in code) | Should be? |
|---|---|---|---|
| `/api/create-interview` | POST | ❌ none | ✅ Yes — writes to org-scoped tables |
| `/api/create-interviewer` | GET | ❌ none | ✅ Yes — bills Retell |
| `/api/generate-interview-questions` | POST | ❌ none | ✅ Yes — bills OpenAI |
| `/api/generate-insights` | POST | ❌ none | ✅ Yes — bills OpenAI, mutates interview |
| `/api/analyze-communication` | POST | ❌ none | ✅ Yes — bills OpenAI |
| `/api/register-call` | POST | ❌ none | 🤔 Public (candidate flow) — but should rate-limit by interview id |
| `/api/get-call` | POST | ❌ none | ✅ Yes — exposes any candidate's analytics by call_id |
| `/api/response-webhook` | POST | ✅ via Retell signature (currently broken) | ✅ Yes — signature verification needed |

---

## `POST /api/create-interview`

**File:** `src/app/api/create-interview/route.ts`

Creates a new interview row. Generates a `nanoid()` slug for the URL and a human-readable slug from `<org-name>-<interview-name>`.

### Request body

```jsonc
{
  "organizationName": "string | undefined",
  "interviewData": {
    "user_id": "string (Clerk user id)",
    "organization_id": "string (Clerk org id)",
    "name": "string",
    "interviewer_id": "string (BigInt serialised)",
    "objective": "string",
    "question_count": 1,
    "time_duration": "1",          // string of integer minutes 1-10
    "is_anonymous": false,
    "questions": [{ "id": "uuid", "question": "string", "follow_up_count": 1 }],
    "description": "string",
    "response_count": "string",
    "logo_url": "string"
  }
}
```

### Response

`200 { "response": "Interview created successfully" }` or `500 { "error": "Internal server error" }`.

### Side effects

- Inserts one row into `public.interview` via Supabase JS (anon key).
- Generates `id = nanoid()` server-side.
- Builds `readable_slug` only if `organizationName` was supplied.

### Concerns

- **No auth, no validation.** A POST with arbitrary `organization_id` will succeed (the anon key + no RLS combination).
- The route doesn't return the created row — clients re-fetch the list after.

---

## `GET /api/create-interviewer`

**File:** `src/app/api/create-interviewer/route.ts`

Bootstrap endpoint that creates two seed Retell agents (Lisa, Bob) and inserts them into `interviewer`. Uses the **GET** method despite mutating state and incurring external billable side effects.

### Request

`GET /api/create-interviewer` — no body, no query params.

### Side effects

1. `retellClient.llm.create({ model: 'gpt-4o', general_prompt: RETELL_AGENT_GENERAL_PROMPT, general_tools: [end_call] })` → returns `llm_id`.
2. `retellClient.agent.create({ llm_id, voice_id: '11labs-Chloe', agent_name: 'Lisa' })` → `agent_id`.
3. `InterviewerService.createInterviewer({ agent_id, ...INTERVIEWERS.LISA })` → DB row.
4. Repeat for Bob (`11labs-Brian`).

### Response

```jsonc
200 {
  "newInterviewer": [...],         // Supabase insert result
  "newSecondInterviewer": [...]
}
```

Or `500 { "error": "Failed to create interviewers" }` on any catch.

### Concerns

- **GET that mutates** is a CSRF and replay risk. Should be POST + auth-gated.
- Calling this endpoint twice would create **four agents** in Retell — Supabase has a duplicate-name guard in `interviewers.service.ts:23-42`, but the Retell-side resources are leaked.
- No transaction: if step 3 fails, step 1's `llm_id` is orphaned in Retell.

---

## `POST /api/generate-interview-questions`

**File:** `src/app/api/generate-interview-questions/route.ts`  
**Vercel timeout:** 60s (`export const maxDuration = 60`).

Calls OpenAI to generate interview questions and a candidate-facing description.

### Request body

```jsonc
{
  "name": "string",
  "objective": "string",
  "number": "1-5",   // sent as a string from the form
  "context": "string"  // PDF-extracted JD text from /actions/parse-pdf
}
```

### Response

```jsonc
200 {
  "response": "{\"questions\": [{\"question\": \"...\"}, ...], \"description\": \"...\"}"
}
```

The response **is a string of JSON**, not parsed JSON. Caller does `JSON.parse(response.data.response)` — see `details.tsx:79`.

Errors: `500 { "error": "internal server error" }`.

### Side effects

- One OpenAI gpt-4o request with `response_format: { type: 'json_object' }`.
- No DB write here — questions are returned and persisted later by `/api/create-interview`.

### Concerns

- **No auth, no rate-limit.** Anonymous bursting hits the OpenAI rate cap and burns credit.
- Prompt is in `src/lib/prompts/generate-questions.ts`. The `body.context` field (PDF text) is interpolated as-is — prompt-injection from a malicious JD upload is theoretically possible.

---

## `POST /api/generate-insights`

**File:** `src/app/api/generate-insights/route.ts`

Aggregates all analysed call summaries for an interview and asks OpenAI for 3 ≤25-word insights, then persists them on the interview row.

### Request body

```jsonc
{ "interviewId": "string" }
```

### Response

```jsonc
200 { "response": "{\"insights\": [\"...\", \"...\", \"...\"]}" }
```

`500` on any catch.

### Side effects

1. `ResponseService.getAllResponses(interviewId)` → all responses for the interview.
2. Concatenates `response.details?.call_analysis?.call_summary` strings — **no separator, no truncation**. For a popular interview this concat can balloon past GPT-4o's input window.
3. OpenAI gpt-4o call.
4. `InterviewService.updateInterview({ insights }, interviewId)` — persists.

### Concerns

- **No auth.** With a known `interviewId`, anyone can re-trigger the insights generation (and incur OpenAI cost).
- Prompt in `src/lib/prompts/generate-insights.ts`.

---

## `POST /api/analyze-communication`

**File:** `src/app/api/analyze-communication/route.ts`

Standalone OpenAI prompt for communication-skills analysis on a transcript. Useful for deeper analysis than the basic `analytics` flow provides.

### Request body

```jsonc
{ "transcript": "string" }
```

### Response

```jsonc
200 {
  "analysis": {
    "communicationScore": 0-10,
    "overallFeedback": "string",
    "supportingQuotes": [{ "quote": "string", "analysis": "string", "type": "strength|improvement_area" }],
    "strengths": ["string"],
    "improvementAreas": ["string"]
  }
}
```

400 if `transcript` is missing; 500 on caught exceptions.

### Side effects

- One OpenAI gpt-4o call.
- **No DB write** — result is returned to caller. The result is *not stored anywhere*.

### Notes

- This route is callable from anywhere with a transcript. There's no reference to it from the rest of the codebase — `grep -r "analyze-communication" src/` only finds the route file itself. **It appears to be dead code** or an earlier feature that wasn't wired up to the dashboard. Confirm before deleting.

---

## `POST /api/register-call`

**File:** `src/app/api/register-call/route.ts`

The bridge between the candidate's browser and Retell. Returns the `access_token` the browser needs to open the WebRTC channel.

### Request body

```jsonc
{
  "interviewer_id": 1,                    // BigInt-as-number
  "dynamic_data": {
    "mins": "1",
    "objective": "string",
    "questions": "comma-joined string",
    "name": "string"
  }
}
```

### Response

```jsonc
200 {
  "registerCallResponse": {
    "call_id": "...",
    "access_token": "...",
    // ... full Retell.call.createWebCall response
  }
}
```

### Side effects

1. `InterviewerService.getInterviewer(interviewer_id)` → reads from DB to get `agent_id`.
2. `retellClient.call.createWebCall({ agent_id, retell_llm_dynamic_variables: dynamic_data })` → Retell allocates a call slot.

### Concerns

- **No auth** is correct in principle (the candidate isn't logged in), but the route should **rate-limit per interview id** to prevent abuse — currently nothing stops a script from spinning up 1000 Retell calls.
- **No validation** that the supplied `interviewer_id` belongs to the interview the candidate is supposedly taking. A scripted client could register a call against any interviewer in any org.
- Custom-built interviewers from the `createInterviewerCard` UI have **no `agent_id`** — Retell will be called with `agent_id: undefined` and reject the request. See `AI_SUMMARY.md`.

---

## `POST /api/get-call`

**File:** `src/app/api/get-call/route.ts`

Returns the analysis for a given Retell `call_id`, computing it lazily if `is_analysed` is false.

### Request body

```jsonc
{ "id": "retell_call_id_string" }
```

### Response

```jsonc
200 {
  "callResponse": {           // full Retell CallData when freshly fetched, or response.details when cached
    "call_id": "...",
    "transcript": "...",
    "recording_url": "...",
    "call_analysis": { "call_summary": "...", "user_sentiment": "...", ... },
    // ...
  },
  "analytics": {
    "overallScore": 87,
    "overallFeedback": "...",
    "communication": { "score": 8, "feedback": "..." },
    "questionSummaries": [{ "question": "...", "summary": "..." }],
    "softSkillSummary": "..."
  }
}
```

### Side effects (when not cached)

1. `ResponseService.getResponseByCallId(id)` → Supabase row.
2. If `is_analysed=true`: short-circuit, return `details` + `analytics`.
3. Else: `retell.call.retrieve(id)` → full Retell `CallData`.
4. `generateInterviewAnalytics({ callId, interviewId, transcript })` from `src/services/analytics.service.ts` → OpenAI gpt-4o.
5. `ResponseService.saveResponse({ details, is_analysed: true, duration, analytics }, id)` — persists.

### Concerns

- **No auth.** With a known `call_id` (32-char-ish Retell id), anyone can read any candidate's full transcript, recording URL, and AI analytics. Major data exposure.
- **No idempotency lock.** Two concurrent requests for the same `call_id` both pass the `is_analysed=false` check, both run OpenAI analysis, both write — paying twice.
- **Reads `response.details?.call_analysis?.call_summary`** when `is_analysed=true`, but the `details` JSONB blob is the entire Retell payload and is large (1–3 KB minimum). Could be slimmed.

---

## `POST /api/response-webhook`

**File:** `src/app/api/response-webhook/route.ts`

The intended Retell server-to-server event sink. **Currently non-functional.**

### Expected request

A signed webhook from Retell on `call_started`, `call_ended`, or `call_analyzed`.

```
Headers:
  x-retell-signature: <hmac signature>
Body:
  { "event": "call_analyzed", "call": { "call_id": "..." } }
```

### Bugs

1. **Signature verification is wrong.**

   ```ts
   if (!Retell.verify(JSON.stringify(req.body), apiKey, req.headers.get("x-retell-signature"))) {
   ```

   In the App Router, `req.body` is a `ReadableStream`, not a parsed JSON object. `JSON.stringify(stream)` produces `"{}"`, which won't match any real signature. The signature check effectively always fails. **Fix:** capture the raw body via `await req.text()` *before* parsing.

2. **Body parsing is wrong.**

   ```ts
   const { event, call } = req.body as unknown as { event: string; call: any };
   ```

   `req.body` here is still the stream — destructuring it yields `undefined` for both fields. **Fix:** parse the captured raw text with `JSON.parse`.

3. **Relative-URL fetch from server.**

   ```ts
   const result = await axios.post("/api/get-call", { id: call.call_id });
   ```

   In Node, `axios` can't resolve a relative URL — there's no implied origin server-side. **Fix:** either call the analysis logic in-process (preferred) or build an absolute URL from `NEXT_PUBLIC_LIVE_URL`.

### Net effect

The webhook never successfully runs. Post-call analysis only happens lazily when a hiring user opens the dashboard (see `DATA_FLOW.md` § 3b).

---

## Server action: `parsePdf`

**File:** `src/actions/parse-pdf.ts`  
Called from `src/components/dashboard/interview/fileUpload.tsx`.

### Signature

```ts
async function parsePdf(formData: FormData): Promise<
  | { success: true; text: string }
  | { success: false; error: string }
>
```

### Flow

1. Reads `file` from `formData`.
2. Constructs `new PDFLoader(file)` from `langchain/document_loaders/fs/pdf`.
3. `loader.load()` → page Document objects.
4. Joins `pageContent` with `\n`.

### Concerns

- `PDFLoader` runs in the Node serverless function. **Memory footprint** is non-trivial for big PDFs; nothing limits file size on the server (the client does enforce a 10 MB cap in `fileUpload.tsx:33`, but a direct caller could bypass this).
- Pulls heavy `langchain` transitive deps for what is effectively a thin wrapper. Replacing with direct `pdf-parse` would shed many MB.

---

## Patterns and conventions

- **Every handler returns `NextResponse.json(...)`** with explicit status codes.
- **Every handler that hits OpenAI** instantiates a fresh client in the handler. The clients all pass `dangerouslyAllowBrowser: true` even though they're server-side.
- **Errors are swallowed.** Most catch blocks call `logger.error("Error doing X")` (no actual error message) and return a generic 500. Debugging in production is difficult.
- **No Zod validation** at any boundary. The `zod` package is installed but unused at the API boundary.
- **No middleware-level body-size limits, no rate limiting.**

If you're adding a new route, copy the shape of `generate-insights/route.ts` (it's the most representative). But **do** authenticate it and validate the body — none of the existing routes are good role models in that respect.
