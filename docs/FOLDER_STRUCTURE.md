# FOLDER_STRUCTURE

Annotated layout. The repo is a single-app Next.js project — no monorepo, no workspaces.

## Top-level

```
AI_Interview/
├── .github/
│   ├── workflows/ci.yml          # CI: pnpm install + biome check (no tests)
│   ├── Issue_Template
│   └── PULL_REQUEST_TEMPLATE
├── .vscode/                      # Editor config
├── public/                       # Static assets — interviewer avatars, logos, PNGs
├── src/                          # All app code
├── biome.json                    # Lint + format config (replaces ESLint/Prettier)
├── components.json               # shadcn-ui generator config
├── docker-compose.yml            # Single-service compose: builds Dockerfile, reads .env
├── Dockerfile                    # Multi-stage Node 23 alpine + pnpm + corepack
├── Makefile                      # Stale — still references Prettier despite Biome migration
├── next.config.js                # Redirect / → /dashboard, allow img.clerk.com images, node: → "" replacement
├── package.json                  # Pinned to Next 16, React 18, pnpm 9.12.3
├── pnpm-lock.yaml                # ~500KB; replaces deleted yarn.lock
├── postcss.config.js             # Tailwind plumbing
├── supabase_schema.sql           # The only DB migration artifact in the repo
├── tailwind.config.ts
├── tsconfig.json                 # target: es5, strict: true, paths: { "@/*": ["./src/*"] }
└── README.md, CONTRIBUTING.md, LICENSE, .env.example, .nvmrc
```

Notable: there is no `prisma/` directory despite `@prisma/client` and `prisma` being in `package.json`. Treat Prisma as installed-but-unused — DB access goes through the Supabase JS client.

## `src/` — application code

```
src/
├── proxy.ts                      # Clerk middleware. Renamed from middleware.ts for Next 16.
│                                 # Protects /dashboard(.*) and /call(.*) only.
│                                 # ⚠ All /api/* routes are NOT in the protected matcher.
│
├── app/                          # Next.js App Router
│   ├── (client)/                 # Authed dashboard route group — uses ClerkProvider + nav chrome
│   │   ├── layout.tsx            # Renders Navbar + SideMenu, wraps everything in Providers
│   │   ├── dashboard/
│   │   │   ├── page.tsx          # "My Interviews" grid; checks plan + response cap
│   │   │   └── interviewers/page.tsx  # Carousel of available interviewer agents
│   │   ├── interviews/[interviewId]/page.tsx
│   │   │                         # Detail view: response list + per-call analytics, theme picker, share modal
│   │   ├── sign-in/[[...sign-in]]/page.tsx
│   │   └── sign-up/[[...sign-up]]/page.tsx
│   │
│   ├── (user)/                   # Public candidate route group — separate layout, separate metadata
│   │   ├── layout.tsx            # ClerkProvider too (used for .id where present, but routes here are not gated)
│   │   └── call/[interviewId]/page.tsx
│   │                             # The candidate-facing page. Loads Interview by id or readable_slug.
│   │
│   ├── api/                      # Route handlers (Next.js App Router REST endpoints)
│   │   ├── create-interview/route.ts          # POST: insert into interview table
│   │   ├── create-interviewer/route.ts        # GET (!): bootstraps Lisa + Bob via Retell SDK
│   │   ├── generate-interview-questions/route.ts # POST: OpenAI question generation. maxDuration=60.
│   │   ├── generate-insights/route.ts         # POST: aggregate-level OpenAI insights
│   │   ├── analyze-communication/route.ts     # POST: per-transcript communication scoring (currently unused?)
│   │   ├── register-call/route.ts             # POST: Retell createWebCall — returns access_token
│   │   ├── get-call/route.ts                  # POST: pull call from Retell + run analytics + persist
│   │   └── response-webhook/route.ts          # POST: Retell server-to-server webhook. ⚠ verification broken
│   │
│   └── globals.css               # Tailwind directives + custom CSS
│
├── actions/
│   └── parse-pdf.ts              # "use server" — PDF → text via langchain PDFLoader (in-memory)
│
├── components/
│   ├── providers.tsx             # Composes 4 contexts + Theme + ReactQuery providers
│   ├── navbar.tsx                # Clerk OrganizationSwitcher + UserButton
│   ├── sideMenu.tsx              # Two hard-coded nav links
│   │
│   ├── call/                     # The candidate-side call experience
│   │   ├── index.tsx             # ⚠ Big component (~550 lines). Owns Retell web client + state machine
│   │   ├── callInfo.tsx          # Dashboard-side per-call review (transcript, scores, controls)
│   │   ├── feedbackForm.tsx      # End-of-call feedback dialog
│   │   └── tabSwitchPrevention.tsx # ⚠ exports a hook AND a component that each call the hook independently — counters drift
│   │
│   ├── dashboard/
│   │   ├── Modal.tsx             # Custom modal (not Radix-based)
│   │   ├── interview/
│   │   │   ├── createInterviewCard.tsx      # Card → opens modal
│   │   │   ├── createInterviewModal.tsx     # 2-step wizard host (details → questions)
│   │   │   ├── editInterview.tsx            # Edit form for an existing interview
│   │   │   ├── interviewCard.tsx            # ⚠ On mount, fans out /api/get-call for every unanalysed response
│   │   │   ├── summaryInfo.tsx              # Aggregate stats + MUI PieCharts
│   │   │   ├── questionAnswerCard.tsx
│   │   │   ├── fileUpload.tsx               # react-dropzone → /actions/parse-pdf
│   │   │   ├── sharePopup.tsx               # URL or iframe embed copy
│   │   │   ├── dataTable.tsx                # @tanstack/react-table sortable table
│   │   │   └── create-popup/
│   │   │       ├── details.tsx              # Step 1 of the wizard
│   │   │       ├── questions.tsx            # Step 2 of the wizard
│   │   │       └── questionCard.tsx         # Editable question + depth slider
│   │   └── interviewer/
│   │       ├── createInterviewerButton.tsx  # Triggers GET /api/create-interviewer (creates Lisa+Bob)
│   │       ├── createInterviewerCard.tsx    # Build a custom interviewer (sliders) — saves to DB only,
│   │       │                                # ⚠ does NOT create a corresponding Retell agent → call won't work
│   │       ├── interviewerCard.tsx
│   │       ├── interviewerDetailsModal.tsx
│   │       └── avatars.ts                   # 8 avatar paths
│   │
│   ├── loaders/{loader-with-logo,mini-loader,loader-with-text}/
│   └── ui/                       # shadcn-style primitives (Radix wrappers)
│
├── contexts/                     # 4 React Context providers
│   ├── interviews.context.tsx    # Loads all interviews for current user/org
│   ├── interviewers.context.tsx  # Loads ALL interviewers globally (no tenant filter — see AI_SUMMARY.md)
│   ├── responses.context.tsx     # Thin wrapper around ResponseService.create/save
│   └── clients.context.tsx       # Upserts user + organization rows on Clerk session ready
│
├── lib/
│   ├── compose.tsx               # Provider chain reducer
│   ├── constants.ts              # RETELL_AGENT_GENERAL_PROMPT template + Lisa/Bob seed data
│   ├── enum.tsx                  # CandidateStatus enum
│   ├── logger.ts                 # console.log wrapper with [LEVEL] prefix
│   ├── utils.ts                  # cn() (tailwind-merge), email regex, date format, isLightColor
│   └── prompts/
│       ├── analytics.ts          # Per-call analytics prompt — used by analytics.service.ts
│       ├── communication-analysis.ts  # Stand-alone communication scoring (unused by main flow?)
│       ├── generate-questions.ts # Used by /api/generate-interview-questions
│       └── generate-insights.ts  # Used by /api/generate-insights
│
├── services/                     # Data-access layer
│   │   ⚠ Every file below imports createClientComponentClient from
│   │   @supabase/auth-helpers-nextjs at module scope. That client uses the
│   │   anon key. These files are imported by BOTH client components AND
│   │   server-side API routes — meaning the anon role is what hits the DB
│   │   server-side too. Combined with no RLS, this is the central
│   │   security/correctness issue. See AI_SUMMARY.md.
│   │
│   ├── analytics.service.ts      # "use server" wrapper — calls OpenAI to generate Analytics JSON
│   ├── clients.service.ts        # User/Org upsert + read
│   ├── feedback.service.ts       # Submit candidate feedback
│   ├── interviewers.service.ts   # CRUD on interviewer table
│   ├── interviews.service.ts     # CRUD on interview table
│   └── responses.service.ts      # CRUD on response table
│
└── types/
    ├── database.types.ts         # Supabase-generated, includes unused pgvector helpers
    ├── interview.ts              # InterviewBase, InterviewDetails, Interview, Question, Quote
    ├── interviewer.ts
    ├── organization.ts
    ├── response.ts               # Response + Analytics + CallData (the Retell SDK shape) + FeedbackData
    └── user.ts
```

## Conventions worth knowing

- **Path alias**: `@/*` → `src/*`. Use it in all imports — no relative `../../../` paths anywhere.
- **Route groups**: `(client)` and `(user)` are App Router parenthesised groups — they don't affect URLs, only layout grouping. Both layouts mount `ClerkProvider`, but **only `(client)` mounts the Navbar+SideMenu chrome**.
- **Server boundaries**: `"use server"` at the top of `src/services/analytics.service.ts` and `src/actions/parse-pdf.ts`. Everything else in `services/` is *not* marked server-only — it's importable from client components, which is how dashboard pages currently fetch data.
- **No tests directory**. No `__tests__/`, no `*.spec.ts`, no Vitest/Jest config. CI runs `pnpm check:ci` (Biome only).
- **`prisma/` is missing.** Prisma is in `package.json` but unused. Probably leftover from an earlier iteration — flagged in `TECH_STACK.md`.
- **No `app/api/.../route.ts` are co-located with pages.** All API routes are flat under `src/app/api/`.

## Files that punch above their weight

When something breaks, these are the most-likely-culprit files:

| File | Why it matters |
|---|---|
| `src/proxy.ts` | One-line bug here = unauthenticated dashboard or auth-gated public flow. |
| `src/components/call/index.tsx` | Owns the entire candidate UX: 550 lines of state, Retell webclient, timer, transcript, end-of-call routing. |
| `src/app/api/response-webhook/route.ts` | Currently broken (signature verification + relative URL). Without this, post-call analysis is only triggered lazily by dashboard reads. |
| `src/services/interviews.service.ts` | All interview CRUD. The `getInterviewById` `.or(...)` filter is interpolated unsafely — touch with care. |
| `src/lib/constants.ts` | The Retell agent prompt template lives here. Tweaks to interview personality / pacing happen here, not in code. |
| `supabase_schema.sql` | Only source of truth for the schema. There are no migrations — schema changes happen by re-running this manually. |
