# SYSTEM_ARCHITECTURE

## High-level layout

A single Next.js 16 monolith that orchestrates four external SaaS systems. There are no background workers, queues, or separate services — the API routes are short shims that fan calls out to Retell or OpenAI, then write to Supabase.

```mermaid
graph TB
  subgraph Browser
    Cand["Candidate browser<br/>/(user)/call/[id]"]
    Dash["Hiring user browser<br/>/(client)/dashboard"]
  end

  subgraph "Next.js 16 monolith (one process)"
    direction TB
    MW["proxy.ts middleware<br/>Clerk gate on /dashboard, /call"]
    Pages["App Router pages<br/>(client) + (user) groups"]
    API["/api/* route handlers<br/>8 endpoints"]
    Action["Server Actions<br/>parse-pdf"]
    Services["services/*<br/>(uses Supabase anon key)"]
  end

  subgraph "External SaaS"
    Clerk[(Clerk<br/>auth + organizations)]
    Supabase[(Supabase Postgres<br/>6 tables, no RLS)]
    Retell[(Retell AI<br/>WebRTC voice + LLM agent)]
    OpenAI[(OpenAI<br/>GPT-4o)]
  end

  Cand --> MW
  Dash --> MW
  MW --> Pages
  Pages --> API
  Pages --> Action
  API --> Services
  Services --> Supabase
  API --> Retell
  API --> OpenAI
  Pages -.client SDK.-> Clerk
  Cand -."WebRTC voice".-> Retell
  Retell -."webhook (broken)".-> API
```

The dashed edges are interesting:

- **Browser ⇄ Retell**: voice audio never goes through Pramaan's server. The candidate's browser holds the WebRTC channel directly to Retell after Next.js hands back the `access_token` from `/api/register-call`.
- **Retell → /api/response-webhook**: a Retell server-to-server webhook *should* notify on `call_started`, `call_ended`, `call_analyzed`. In this codebase it's broken (see `API_DOCUMENTATION.md`). The dashboard side compensates by polling `/api/get-call` whenever a hiring user opens an unanalysed response — the analysis is triggered lazily by a human view.

## Layered view

```mermaid
graph LR
  subgraph "Presentation"
    P1["app/(client)/* pages"]
    P2["app/(user)/call/[id]/page.tsx"]
    P3["components/call/*<br/>components/dashboard/*"]
    P4["components/ui/*<br/>(shadcn/Radix primitives)"]
  end

  subgraph "State"
    S1["4 Context Providers<br/>composed via lib/compose.tsx"]
    S2["@tanstack/react-query<br/>(provider mounted but unused)"]
  end

  subgraph "API surface"
    A1["/api/create-interview"]
    A2["/api/create-interviewer"]
    A3["/api/generate-interview-questions"]
    A4["/api/generate-insights"]
    A5["/api/analyze-communication"]
    A6["/api/register-call"]
    A7["/api/get-call"]
    A8["/api/response-webhook"]
    SA["actions/parse-pdf<br/>(server action)"]
  end

  subgraph "Domain services"
    D1[InterviewService]
    D2[InterviewerService]
    D3[ResponseService]
    D4[ClientService]
    D5[FeedbackService]
    D6[analytics.service<br/>'use server']
  end

  subgraph "Adapters"
    E1[supabase-js<br/>anon key]
    E2[Retell SDK<br/>RETELL_API_KEY]
    E3[OpenAI SDK<br/>OPENAI_API_KEY]
    E4[Clerk SDK<br/>CLERK_SECRET_KEY]
  end

  P1 --> S1
  P2 --> S1
  P3 --> S1
  S1 --> D1
  S1 --> D2
  S1 --> D3
  S1 --> D4

  P3 --> A6
  P3 --> A7
  P1 --> A1
  P1 --> A3

  A1 --> D1
  A6 --> D2
  A6 --> E2
  A7 --> D3
  A7 --> D6
  A7 --> E2
  A2 --> D2
  A2 --> E2
  A3 --> E3
  A4 --> E3
  A4 --> D1
  A4 --> D3
  A8 --> A7

  D1 --> E1
  D2 --> E1
  D3 --> E1
  D4 --> E1
  D5 --> E1
  D6 --> E1
  D6 --> E3
  S1 --> E4
```

A few important observations from this diagram:

1. **Services double as both client-side and server-side data access.** `D1`–`D5` are imported from React components *and* from `/api` route handlers. Both call paths use the same `createClientComponentClient` (anon key). On the server side, this means Supabase calls have **no privileged role** — they're effectively the same as if a browser ran them.
2. **`@tanstack/react-query` is plumbed but unused.** Every list/detail fetch is hand-rolled in `useEffect` with `setLoading` flags.
3. **Auth is enforced exactly once: at `proxy.ts`.** No service-layer authorisation, no row-level filtering. If the middleware matcher doesn't catch a path, that path is open.

## Route group split

Two route groups, two layouts, two distinct UX models.

```mermaid
graph TB
  subgraph "src/app/"
    direction TB
    subgraph "(client) — internal app"
      L1[layout.tsx]
      L1 --> N1[Navbar + SideMenu chrome]
      L1 --> P1[/dashboard/]
      L1 --> P2[/dashboard/interviewers/]
      L1 --> P3["/interviews/[interviewId]/"]
      L1 --> A1[/sign-in/]
      L1 --> A2[/sign-up/]
    end
    subgraph "(user) — public candidate flow"
      L2[layout.tsx]
      L2 --> P4["/call/[interviewId]/"]
    end
    R[/"redirect / → /dashboard"/]
  end
```

| Aspect | `(client)` group | `(user)` group |
|---|---|---|
| Auth required | Yes (Clerk middleware on `/dashboard(.*)`) | No (the `/call(.*)` matcher in middleware is for the dashboard's call-detail view, not this candidate page — see note below) |
| Layout chrome | Navbar + SideMenu, conditionally hidden on auth pages | None — full-screen interview UI |
| ClerkProvider wrapping | Yes (`dynamic`, redirect to `/dashboard`) | Yes (configured but anonymous candidates have no session) |
| Metadata | Inline (because layout is `"use client"`) | Static export (server component layout) |

**Naming overload alert.** There are two unrelated `/call` paths:

- `/call/[interviewId]` (in `(user)` group) — public candidate-facing voice interview page.
- `?call=<call_id>` (a *query param* on `/interviews/[interviewId]`) — dashboard view of one specific call result.

The middleware matcher `^/call(.*)` matches the first path — but that path is **the public candidate flow**, which has no business being auth-gated. This appears to be a misconfiguration. See `AUTHENTICATION_AND_SECURITY` notes in `AI_SUMMARY.md`.

## Provider chain

```mermaid
graph LR
  Root[RootLayout] --> CP[ClerkProvider]
  CP --> NTP[NextThemesProvider]
  NTP --> QCP[QueryClientProvider]
  QCP --> IP[InterviewProvider]
  IP --> IRP[InterviewerProvider]
  IRP --> RP[ResponseProvider]
  RP --> CLP[ClientProvider]
  CLP --> Children[App pages]
```

Composition is reduce-style in `src/lib/compose.tsx`. Each provider:

- mounts its own `useEffect` keyed on `user?.id` and/or `organization?.id`,
- fires a Supabase fetch, holds a useState array, exposes a setter + a fetch function.

Result: every page mount triggers 4 parallel Supabase round-trips (interviews list, interviewers list, client/org upsert) regardless of whether the page actually needs them.

## Data store topology

One Supabase Postgres database. Six tables. No views, no functions, no triggers, no RLS policies (the `database.types.ts` shows pgvector helper *types* — those come from the extension being installed, not from any code in this repo using vectors).

```mermaid
erDiagram
  organization ||--o{ "user" : has
  organization ||--o{ interview : owns
  "user" ||--o{ interview : creates
  interviewer ||--o{ interview : "is used in"
  interview ||--o{ response : receives
  interview ||--o{ feedback : receives

  organization {
    text id PK
    text name
    text image_url
    int allowed_responses_count
    plan plan
    timestamptz created_at
  }
  "user" {
    text id PK "Clerk user id"
    text email
    text organization_id FK
    timestamptz created_at
  }
  interviewer {
    serial id PK
    text agent_id "Retell agent_id"
    text name
    text description
    text image
    text audio
    int empathy
    int exploration
    int rapport
    int speed
    timestamptz created_at
  }
  interview {
    text id PK "nanoid()"
    text name
    text description
    text objective
    text organization_id FK
    text user_id FK
    int interviewer_id FK
    bool is_active
    bool is_anonymous
    bool is_archived
    text logo_url
    text theme_color
    text url
    text readable_slug
    jsonb questions
    jsonb_array quotes
    text_array insights
    text_array respondents
    int question_count
    int response_count
    text time_duration
  }
  response {
    serial id PK
    text interview_id FK
    text name
    text email
    text call_id "Retell call_id"
    text candidate_status
    int duration
    jsonb details "Full Retell CallData blob"
    jsonb analytics "OpenAI Analytics blob"
    bool is_analysed
    bool is_ended
    bool is_viewed
    int tab_switch_count
    timestamptz created_at
  }
  feedback {
    serial id PK
    text interview_id FK
    text email
    text feedback
    int satisfaction
    timestamptz created_at
  }
```

Notes:

- `interviewer` has **no `organization_id`** — interviewers are *globally* shared across all tenants. Any org can pick any interviewer. This is by design for the seed data (Lisa, Bob) but the `createInterviewerCard.tsx` UI lets users build custom interviewers — those also become globally shared. See `AI_SUMMARY.md` § Tenancy boundary leaks.
- Two integer-PK tables (`interviewer`, `response`, `feedback`) and three text-PK tables. The text PKs are Clerk IDs (`user.id`, `organization.id`) or app-generated nanoids (`interview.id`).
- `interview.questions` is JSONB containing `Question[]`. `interview.quotes` is a JSONB array. Storing arrays of structured records as JSONB blobs precludes querying by question content.
- `response.details` stores the **entire Retell CallData payload** verbatim (~1–3 KB per row). `response.analytics` stores the OpenAI scoring JSON (~0.5 KB).

## Where the secrets are

| Secret | Loaded by | Where used |
|---|---|---|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Browser | Clerk client SDK |
| `CLERK_SECRET_KEY` | Server | Clerk middleware in `proxy.ts` |
| `NEXT_PUBLIC_SUPABASE_URL` | Both | Supabase client |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Both | Supabase client (the only key in use anywhere) |
| `RETELL_API_KEY` | Server | All Retell SDK calls in `/api/*/route.ts` |
| `OPENAI_API_KEY` | Server | All OpenAI calls in `/api/*/route.ts` and `services/analytics.service.ts` |
| `NEXT_PUBLIC_LIVE_URL` | Both | Used to construct interview share URLs |

There is **no service-role Supabase key** anywhere — which is what allows the anon-key + no-RLS combination to be problematic.

## Deployment shape

```mermaid
graph LR
  Internet --> CDN[Vercel/CDN]
  CDN --> NextSrv[Next.js<br/>node 23-alpine container]
  NextSrv --> Clerk[(Clerk)]
  NextSrv --> Supabase[(Supabase)]
  NextSrv --> Retell[(Retell)]
  NextSrv --> OpenAI[(OpenAI)]
  Browser["Candidate browser"] -. WebRTC voice .-> Retell
```

The README recommends Vercel; the repo also supports Docker (`Dockerfile`, `docker-compose.yml`). On Vercel, the `/api/generate-interview-questions` route declares `export const maxDuration = 60` to extend the default 10s function timeout. None of the other AI routes set this — they implicitly accept the platform default, which is fine when GPT-4o is fast but will edge-case time out on long transcripts.

## Failure modes the architecture invites

1. **Webhook failure → no analysis.** If Retell's webhook were ever fixed and started firing, the route would currently 401 every event because of the broken signature verification.
2. **Lazy analysis → cost surprise.** `interviewCard.tsx` opens *every* response on mount and calls `/api/get-call`, which calls OpenAI. A dashboard with 100 unanalysed responses fires 100 concurrent GPT-4o calls.
3. **No retry, no idempotency.** `register-call` is fire-and-forget. If Retell returns a transient error, the user sees a console log and a half-disabled UI.
4. **No rate limiting.** Any of the public-ish routes can be hit unauthenticated.
5. **Single-process design.** Long-running synchronous OpenAI calls block the same Node process serving page renders. On Vercel this is hidden by per-request lambdas; on a single Docker container it isn't.

The next document, `DATA_FLOW.md`, walks through the three flows where these architectural choices actually exercise.
