# DATA_FLOW

Three flows define this product. If you understand these, you understand Pramaan.

1. **Bootstrap & Interview creation** — what happens when a hiring user signs in and builds an interview.
2. **Candidate call** — what happens when a candidate opens the share link and talks to the AI.
3. **Post-call analysis & dashboard view** — how transcripts become scores.

Each flow is traced end-to-end with real file paths.

---

## 1. Bootstrap & Interview creation

### 1a. Sign-in & client/org bootstrap

```mermaid
sequenceDiagram
  autonumber
  actor U as Hiring user
  participant B as Browser
  participant Clerk
  participant MW as proxy.ts
  participant L as (client)/layout.tsx
  participant CP as ClientProvider
  participant Sb as Supabase

  U->>B: Visit /
  B->>MW: GET /
  MW->>L: pass through (next.config redirects to /dashboard)
  B->>MW: GET /dashboard
  MW->>Clerk: auth.protect() (route is protected)
  Clerk-->>B: 302 to /sign-in if no session
  U->>Clerk: complete sign-in
  Clerk-->>B: redirect /dashboard
  B->>L: render layout — mounts ClerkProvider + Providers
  L->>CP: useEffect on user.id
  CP->>Sb: select * from "user" where id = clerk_user_id
  alt user row missing
    CP->>Sb: insert user (id, email, organization_id)
  else organization changed
    CP->>Sb: update user.organization_id
  end
  CP->>Sb: select * from organization where id = org_id
  alt org row missing
    CP->>Sb: insert organization (id, name)
  end
```

Key files:

- `src/proxy.ts:3` — `isProtectedRoute = createRouteMatcher(["/dashboard(.*)", "/call(.*)"])`.
- `src/contexts/clients.context.tsx:29-69` — the upsert behaviour.
- `src/services/clients.service.ts:19-106` — the Supabase calls.

Notes:

- The user/org rows are **created lazily** the first time a Clerk user lands on `/dashboard`. There's no Clerk webhook syncing in place. If a user signs up but never visits the dashboard, their Supabase rows don't exist.
- All four other context providers (`InterviewProvider`, `InterviewerProvider`, `ResponseProvider`, the unmounted Query client) also fire fetches in parallel on the same trigger — see `src/components/providers.tsx`.

### 1b. Interview creation (the wizard)

```mermaid
sequenceDiagram
  autonumber
  actor U as Hiring user
  participant Wiz as createInterviewModal
  participant Det as DetailsPopup
  participant Up as parsePdf<br/>(server action)
  participant GenAPI as POST /api/generate-interview-questions
  participant OAI as OpenAI gpt-4o
  participant Q as QuestionsPopup
  participant CrAPI as POST /api/create-interview
  participant IS as InterviewService.createInterview
  participant Sb as Supabase

  U->>Wiz: click "Create Interview"
  Wiz->>Det: render step 1
  U->>Det: fill name, objective, pick interviewer, attach JD
  Det->>Up: parsePdf(formData)  — server action via langchain
  Up-->>Det: { success, text }
  U->>Det: click "Generate Questions"
  Det->>GenAPI: POST { name, objective, number, context }
  GenAPI->>OAI: chat.completions.create(gpt-4o, response_format=json_object)
  OAI-->>GenAPI: { questions: [...], description }
  GenAPI-->>Det: response (string JSON)
  Det->>Wiz: setInterviewData(...)
  Wiz->>Q: render step 2
  U->>Q: edit/confirm questions, edit description
  Q->>CrAPI: POST { organizationName, interviewData }
  CrAPI->>IS: createInterview({ ...payload, id, url, readable_slug })
  IS->>Sb: insert into interview
  CrAPI-->>Q: 200 { response: "Interview created successfully" }
  Q->>Wiz: setOpen(false)
  Q->>InterviewContext: fetchInterviews()
  InterviewContext->>Sb: select interviews
```

Key files:

- `src/components/dashboard/interview/createInterviewModal.tsx` — orchestrates the two-step wizard.
- `src/components/dashboard/interview/create-popup/details.tsx:67-99` — `onGenerateQuestions` (note typo `onGenrateQuestions`).
- `src/app/api/generate-interview-questions/route.ts` — server-side OpenAI call. `maxDuration = 60`.
- `src/lib/prompts/generate-questions.ts` — the prompt template.
- `src/components/dashboard/interview/create-popup/questions.tsx:60-86` — `onSave`, sanitises BigInts → strings, calls `/api/create-interview`.
- `src/app/api/create-interview/route.ts:11-30` — generates `nanoid()` URL slug, builds `readable_slug` from org+interview names, persists.

Trade-offs visible here:

- **PDF parsing is synchronous.** The server action holds the request until `langchain`'s PDFLoader finishes. For a large JD this can run several seconds.
- **Question generation is also synchronous.** `maxDuration = 60` is the only mitigation. No retry, no streaming.
- **`organization_id` is set client-side.** `questions.tsx:62-63` does `interviewData.organization_id = organization?.id || ""` — the value is **trusted on the server**. Combined with the unauthenticated `/api/create-interview` route, this means an attacker could `POST` an interview pinned to *any* org id. See `AI_SUMMARY.md`.
- **Prisma is not in this path.** `InterviewService.createInterview` goes directly through Supabase JS at `src/services/interviews.service.ts:76-85`.

### 1c. Interviewer bootstrap (one-time per workspace)

The first time a user lands on `/dashboard/interviewers`, the list is empty. Clicking "Create two Default Interviewers" fires:

```mermaid
sequenceDiagram
  participant Btn as createInterviewerButton
  participant API as GET /api/create-interviewer
  participant Retell
  participant IS as InterviewerService
  participant Sb as Supabase

  Btn->>API: GET (no body!)
  API->>Retell: llm.create({ model: gpt-4o, general_prompt, end_call tool })
  Retell-->>API: { llm_id }
  API->>Retell: agent.create({ llm_id, voice_id: 11labs-Chloe, name: Lisa })
  Retell-->>API: { agent_id }
  API->>IS: createInterviewer(LISA + agent_id)
  IS->>Sb: insert interviewer
  API->>Retell: agent.create({ llm_id, voice_id: 11labs-Brian, name: Bob })
  Retell-->>API: { agent_id }
  API->>IS: createInterviewer(BOB + agent_id)
  IS->>Sb: insert interviewer
  API-->>Btn: 200 { newInterviewer, newSecondInterviewer }
```

Concerns:

- **GET endpoint that mutates state and bills an external service.** Anyone can hit this URL and trigger Retell agent creation. There's no auth on it.
- **Both Lisa and Bob share one Retell `llm_id`.** Two agents, one underlying LLM config. Personality is encoded only in the voice and the seed-data prompt template (`RETELL_AGENT_GENERAL_PROMPT`).
- **The custom interviewer UI doesn't create a Retell agent.** `createInterviewerCard.tsx:40-52` writes a row to Supabase with no `agent_id`. When a candidate later picks that interviewer for a call, `register-call` will pass `agent_id: undefined` to Retell and the call will fail. This UI path is broken end-to-end. See `AI_SUMMARY.md` § Functionality gaps.

---

## 2. Candidate call (the hot path)

The path a candidate takes from clicking the share link to ending the interview. This is the most complex flow in the codebase.

```mermaid
sequenceDiagram
  autonumber
  actor C as Candidate
  participant B as Browser
  participant P as /(user)/call/[id]/page.tsx
  participant IC as InterviewContext.getInterviewById
  participant Sb as Supabase
  participant Call as components/call/index.tsx
  participant RegAPI as POST /api/register-call
  participant IRS as InterviewerService.getInterviewer
  participant Retell as Retell SDK
  participant RWC as RetellWebClient (browser)
  participant CR as ResponseService.createResponse

  C->>B: open https://.../call/<id>
  B->>P: render page
  P->>IC: getInterviewById(id-or-slug)
  IC->>Sb: select * from interview where id.eq.X or readable_slug.eq.X
  Sb-->>IC: interview row
  IC-->>P: interview
  P->>Call: <Call interview={...} />
  Call->>Sb: ResponseService.getAllEmails(interview.id)
  Call->>Call: check OldUser by email
  C->>Call: enter name + email, click Start Interview
  Call->>RegAPI: POST { dynamic_data, interviewer_id }
  RegAPI->>IRS: InterviewerService.getInterviewer(id)
  IRS->>Sb: select * from interviewer where id = X
  Sb-->>IRS: interviewer row (with agent_id)
  RegAPI->>Retell: call.createWebCall({ agent_id, dynamic_variables })
  Retell-->>RegAPI: { call_id, access_token }
  RegAPI-->>Call: { registerCallResponse }
  Call->>RWC: webClient.startCall({ accessToken })
  RWC-->>Retell: WebRTC PeerConnection (browser ⇄ Retell)
  Call->>CR: createResponse({ interview_id, call_id, email, name })
  CR->>Sb: insert into response
  loop conversation
    Retell-->>RWC: incremental transcript updates
    RWC->>Call: emit "update", "agent_start_talking", etc.
    Call->>Call: setLastInterviewerResponse / setLastUserResponse
  end
  Note over Call,RWC: timer hits limit OR candidate ends call
  Call->>RWC: webClient.stopCall()
  Call->>Sb: ResponseService.saveResponse({ is_ended: true, tab_switch_count })
  Note over Retell: Retell finishes call,<br/>queues call_analyzed event<br/>(webhook is broken — see below)
```

Key files:

- `src/app/(user)/call/[interviewId]/page.tsx` — the page shell. Calls `getInterviewById`. Shows "Invalid URL" / "Interview Is Unavailable" / `<Call/>`.
- `src/components/call/index.tsx` — the 550-line state machine. Uses a **module-level** `webClient = new RetellWebClient()` singleton (line 33).
- `src/app/api/register-call/route.ts` — fetches interviewer, calls Retell `createWebCall`. **No auth, no rate limit, no input validation.**
- `src/services/responses.service.ts:5-18` — `createResponse` insert with `email`/`name` accepted as-is.
- `src/components/call/tabSwitchPrevention.tsx` — exports both `TabSwitchWarning` and `useTabSwitchPrevention`. Both are called as separate hook instances in the same tree, so the count seen by the parent is **not** the same as what triggers the dialog. The number persisted to `response.tab_switch_count` is the parent's; the dialog shows a separate counter that the parent never reads.

Voice traffic flow:

- The browser establishes a **direct WebRTC connection to Retell** using the `access_token` returned by `createWebCall`. Pramaan's server is not in the audio path. This is why no media handling, no recording storage, and no streaming endpoints exist in this codebase.
- Transcript "update" events arrive at the browser via the websocket part of the Retell SDK. The component only keeps `lastInterviewerResponse` and `lastUserResponse` — it does **not** maintain a full transcript locally. The full transcript is fetched later from Retell via `/api/get-call`.

Dynamic variables sent to the agent (`Call.startConversation`):

```js
{
  mins: interview.time_duration,
  objective: interview.objective,
  questions: interview.questions.map(q => q.question).join(", "),
  name: name || "not provided"
}
```

These are interpolated into `RETELL_AGENT_GENERAL_PROMPT` (`src/lib/constants.ts`) by Retell at runtime via `{{mins}}`, `{{objective}}`, `{{questions}}`, `{{name}}`. **Question text is sent to the LLM as a single comma-joined string** — depth/follow-up settings (`question.follow_up_count`) are stored in the DB but **never reach Retell**. The "Low/Medium/High" depth UI is currently cosmetic.

Edge cases observed in the code:

- `OldUser` logic at `src/components/call/index.tsx:200-203`:
  ```js
  const OldUser =
    oldUserEmails.includes(email) ||
    (interview?.respondents && !interview?.respondents.includes(email));
  ```
  If `interview.respondents` is set to a non-empty array, only emails in that array can take the interview. If it's set to `[]`, the truthy-array short-circuit blocks everyone (empty arrays are truthy in JS). If it's null/undefined, anyone can join. This logic is fragile; document or rewrite.
- Timer at `src/components/call/index.tsx:106-120` uses `setInterval(() => setTime(time + 1), 10)` with `time` captured in closure — the effect runs every render, repeatedly clearing and re-creating the interval. The end-of-call comparison divides by 100 to convert the 10ms ticks into seconds. It works but is a brittle micro-pattern.

---

## 3. Post-call analysis & dashboard view

This is where the lazy / fragile design choices show up.

### 3a. The webhook path (currently broken)

```mermaid
sequenceDiagram
  participant Retell
  participant WH as POST /api/response-webhook
  participant GC as POST /api/get-call

  Retell->>WH: POST x-retell-signature, body=event JSON
  WH->>WH: Retell.verify(JSON.stringify(req.body), apiKey, sig)
  Note right of WH: BUG: req.body is a ReadableStream<br/>JSON.stringify on it produces "{}"<br/>verification fails (or always passes)
  WH-->>Retell: 401 (or 200 if false-pass)
  alt event === "call_analyzed"
    WH->>GC: axios.post("/api/get-call", { id })
    Note right of WH: BUG: relative URL on server-side<br/>has no base host; axios throws.
  end
```

Both bugs in `src/app/api/response-webhook/route.ts`:

1. **Lines 13-22**: `JSON.stringify(req.body)` — but in the App Router `req.body` is a `ReadableStream`. The correct pattern is `await req.text()` and pass the raw string to `Retell.verify`.
2. **Line 34**: `axios.post("/api/get-call", { id: call.call_id })` — relative URL with no base host on server-side Node. Needs an absolute URL or to be replaced with a direct service call.

Net effect: the webhook is dead. Analytics generation only happens on dashboard read (3b).

### 3b. Lazy analysis on dashboard read

```mermaid
sequenceDiagram
  actor H as Hiring user
  participant List as InterviewCard (dashboard list)
  participant RS as ResponseService.getAllResponses
  participant Sb as Supabase
  participant GCApi as POST /api/get-call
  participant Retell
  participant ASvc as analytics.service.ts<br/>(use server)
  participant OAI as OpenAI

  H->>List: open dashboard
  List->>RS: getAllResponses(interview.id)
  RS->>Sb: select responses where is_ended=true
  loop for each response not yet analysed
    List->>GCApi: POST { id: response.call_id }
    GCApi->>Sb: getResponseByCallId(call_id)
    alt is_analysed=true
      GCApi-->>List: cached analytics
    else
      GCApi->>Retell: retell.call.retrieve(call_id)
      Retell-->>GCApi: full CallData (transcript, recording_url, call_analysis)
      GCApi->>ASvc: generateInterviewAnalytics({ callId, interviewId, transcript })
      ASvc->>OAI: gpt-4o with analytics prompt
      OAI-->>ASvc: { overallScore, communication, questionSummaries, softSkillSummary }
      ASvc-->>GCApi: analytics
      GCApi->>Sb: ResponseService.saveResponse({ is_analysed:true, duration, analytics })
      GCApi-->>List: { callResponse, analytics }
    end
  end
```

Key files:

- `src/components/dashboard/interview/interviewCard.tsx:40-74` — fans out `/api/get-call` for **every** unanalysed response on mount. With N unanalysed responses across M interview cards on screen, you get N×M parallel API calls.
- `src/app/api/get-call/route.ts:13-62` — the analysis pipeline.
- `src/services/analytics.service.ts:10-66` — OpenAI prompt construction and parsing.
- `src/lib/prompts/analytics.ts` — the analytics prompt.

Trade-offs:

- **No queue, no rate limit.** Bursty OpenAI fan-out can hit RPM limits or run up cost.
- **No idempotency lock.** Two simultaneous loads of the dashboard can both detect `is_analysed=false`, both call OpenAI, both write analytics — duplicate spend.
- **Analytics cached forever.** Once `is_analysed=true`, the result is final. There's no path to re-analyse if the prompt is improved.

### 3c. Per-call detail view

`/interviews/[interviewId]?call=<call_id>` opens `CallInfo` which fetches the same `/api/get-call` (cached if analysed) and additionally:

- Fetches the response row directly from Supabase (`getResponseByCallId`) for `email`, `name`, `candidate_status`, `tab_switch_count`.
- Renders the Retell transcript via `marked()` + `dangerouslySetInnerHTML` (`callInfo.tsx:417-420`).
- Replaces the literal substrings `Agent:` and `User:` with the candidate name. Note: this is a string replace, not parsing — if Retell's transcript ever changes format, the rendering breaks silently.
- Plays `recording_url` via `react-audio-player` (the URL is hosted on Retell's CDN).

XSS concern: `marked()` followed by `dangerouslySetInnerHTML` on a string built from candidate-supplied `name` and Retell-supplied transcript content is a non-trivial trust surface. Even if Retell sanitises its output, the `name` field is interpolated into the markdown source. See `AI_SUMMARY.md`.

### 3d. Aggregate insights (manual trigger)

The detail page has an "Insights" button (in `summaryInfo.tsx` ancestors) that calls `/api/generate-insights`. That route reads all analysed responses for an interview, concatenates `details.call_analysis.call_summary`, asks GPT-4o for 3 insights ≤25 words each, and writes them to `interview.insights`. The insights are then displayed on the interview detail page.

```mermaid
sequenceDiagram
  participant Btn as Insights trigger
  participant InsAPI as POST /api/generate-insights
  participant RS as ResponseService.getAllResponses
  participant IS as InterviewService.getInterviewById
  participant OAI as OpenAI
  participant Sb as Supabase

  Btn->>InsAPI: POST { interviewId }
  InsAPI->>RS: getAllResponses(interviewId)
  InsAPI->>IS: getInterviewById(interviewId)
  InsAPI->>InsAPI: concat call_summary text
  InsAPI->>OAI: gpt-4o → { insights: [...3] }
  InsAPI->>IS: updateInterview({ insights }, interviewId)
  IS->>Sb: update interview set insights = ...
  InsAPI-->>Btn: response
```

Notes:

- Concatenation just `+= response.details?.call_analysis?.call_summary` for every response — no separator, no summary truncation. With many interviews this can blow past prompt token budgets silently.
- Result has the same lazy-write characteristic: the `insights` are stored permanently and re-running requires a UI trigger.

---

## What the three flows tell us

- The **happy path is simple**: read interview → register call → talk → store response. The UI gets out of the way and Retell does the heavy lifting.
- The **post-call path is fragile**: the webhook is broken, so analysis is on-read; on-read fan-out is unbounded; the analysis cache is permanent.
- The **multi-tenant boundary is enforced exclusively in JavaScript**: client passes `organization_id`, server inserts as-is, DB has no RLS to verify. Every flow above assumes a well-behaved client.

These three points are recurring themes in `AI_SUMMARY.md`.
