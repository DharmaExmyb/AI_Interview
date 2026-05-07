# TECH_STACK

What's installed, what's actually used, and where the choices push back.

## Runtime + tooling

| Tool | Version | Notes |
|---|---|---|
| Node.js | declared in `.nvmrc` (file is 4 bytes — likely `20` or `22`); CI uses `20`; Dockerfile uses `node:23-alpine` | **Three different Node versions across `.nvmrc`, CI, and Docker** — pick one and pin everywhere. |
| Package manager | pnpm 9.12.3 (`packageManager` in `package.json`) | Was yarn previously — `yarn.lock` was deleted, `pnpm-lock.yaml` added (visible in `git status`). Lockfile commit pending. |
| Build tool | Webpack via `next dev --webpack` and `next build --webpack` | Pinned **away from Turbopack** intentionally. Likely a Next.js 16 migration workaround. |
| Lint + format | Biome 1.9.4 | Replaces ESLint + Prettier. CI runs `pnpm check:ci`. `Makefile` still references prettier — stale, delete or update. |
| TypeScript | 5.x, `target: es5`, `strict: true` | `target: es5` is unusually conservative for a Next 16 app on Node 23. Cosmetic — output is bundled by Next anyway — but the compiler does extra work. |

## Framework + auth

| Lib | Version | Why it's here |
|---|---|---|
| **Next.js** | 16.0.7 | App Router, route groups, route handlers for the API. **Webpack is forced** via `--webpack` flag. |
| **React** | ^18 | Note: Next.js 16 typically pairs with React 19. This project pins React 18 — likely to avoid concurrent-rendering edge cases during the Next 16 migration. |
| **@clerk/nextjs** | ^6.36.10 | Auth, sessions, **Organizations** (the multi-tenant boundary). Latest version after the recent migration commit `c366c7f`. |

## Data layer

| Lib | Version | Used? | Notes |
|---|---|---|---|
| **@supabase/supabase-js** | ^2.48.1 | Yes | Underlying client. |
| **@supabase/auth-helpers-nextjs** | ^0.8.7 | Yes | All `services/*.ts` use `createClientComponentClient` (the **anon-key** client). |
| @prisma/client | ^5.6.0 | **No** | No `prisma/` directory in the repo. Listed in deps but unused — likely leftover from an earlier iteration. Either restore the schema or remove the dep. |
| prisma | ^5.15.0 (devDep) | **No** | Same. |
| @types/pdf-parse, pdf-parse | declared | **Possibly redundant** | `parse-pdf.ts` actually uses `langchain`'s `PDFLoader`, not `pdf-parse` directly. Audit and prune. |
| pdfjs-dist | ^4.10.38 | Unclear | Not directly imported in `src/`. May be transitively pulled by langchain. |

The combination of "Supabase JS client at the anon key" + "no RLS in `supabase_schema.sql`" is the **central security issue**. See `AI_SUMMARY.md` § Security findings.

## Voice + AI

| Lib | Version | Notes |
|---|---|---|
| **retell-sdk** | ^4.19.0 | Server-side: creates LLMs/agents (`create-interviewer`), creates web calls (`register-call`), retrieves call results (`get-call`). |
| **retell-client-js-sdk** | ^2.0.0 | Browser-side: WebRTC voice. `new RetellWebClient()` in `src/components/call/index.tsx` is a module-level singleton. |
| **openai** | ^4.6.0 | All four prompts use `gpt-4o`. Every instantiation passes `dangerouslyAllowBrowser: true` even on server-side routes — harmless on the server but a code smell that suggests confusion about runtime context. |
| **langchain** | ^0.1.4 | Used **only** for `PDFLoader` in `src/actions/parse-pdf.ts`. langchain pulls a heavy transitive tree (~50 MB) for what is effectively a thin wrapper around pdf-parse. Replacing with direct `pdf-parse` would shed substantial install/build weight. |

## State + data fetching

| Lib | Notes |
|---|---|
| **@tanstack/react-query** ^5.17.15 | A `QueryClient` is created in `providers.tsx`, but the codebase **does not actually use `useQuery`/`useMutation` anywhere meaningful** — data fetching is hand-rolled `useEffect` + service calls. The provider is dead weight; either remove it or migrate the contexts to use it (recommended). |
| **React Context** ×4 | `InterviewProvider`, `InterviewerProvider`, `ResponseProvider`, `ClientProvider` — composed via `lib/compose.tsx`. All re-fetch on Clerk auth events. No memoisation — every consumer re-renders on every list update. |
| **react-hook-form** + zod | Both installed. `react-hook-form` is rarely used in the codebase (forms are largely controlled `useState`); `zod` is **not used at any API boundary** for runtime validation despite being available. |

## UI libraries (the messy part)

This project ships **three component systems** simultaneously. Each has its own theming model.

| System | Coverage | Where it lives |
|---|---|---|
| **Radix UI primitives + shadcn-style wrappers** | Most primitives — Dialog/AlertDialog, Select, Switch, Tooltip, Tabs, Slider, ScrollArea, Toast, etc. | `src/components/ui/*`. Generated via the shadcn CLI (`components.json`). |
| **MUI** (`@mui/material`, `@mui/x-charts`) | Charts (`PieChart` in `summaryInfo.tsx`) and `@emotion` styling for the chart sx prop | Heavy — pulls in `@emotion/react`, `@emotion/styled`. Only used for one or two charts. |
| **NextUI** (`@nextui-org/react`, `@nextui-org/progress`) | One component: `<CircularProgress>` in `callInfo.tsx` | Bringing in NextUI just for a circular progress component is excessive. |
| `@shadcn/ui` and `shadcn-ui` | Both packages are listed | Likely one is redundant — audit and remove. |
| `framer-motion` ^11.3.21 | Imported transitively? | Direct usage not visible in `src/`. Audit and possibly drop. |
| `embla-carousel-react` | Carousel | Used in some interview-creation flows. |
| `react-color` | ChromePicker for theme picker in interview detail page | Targeted use — fine. |
| `lucide-react` ^0.294.0 | Icon set | Used heavily, version is now ~ a year old; safe to bump. |
| `marked` ^13.0.3 | Renders Retell transcript as markdown via `dangerouslySetInnerHTML` in `callInfo.tsx` | ⚠ See security note in `AI_SUMMARY.md` — candidate-supplied `name` is interpolated into markdown then HTML-rendered. |

**Recommendation:** consolidate on Radix/shadcn. The MUI charts can be replaced with `recharts` (no emotion dep, plays nicer with Tailwind). The single NextUI `CircularProgress` can be hand-rolled in ~30 lines of Tailwind + SVG. This would meaningfully shrink the install footprint and the production bundle.

## Files / utilities

| Lib | Notes |
|---|---|
| `nanoid` ^5.0.4 | URL slugs for interviews. |
| `uuid` ^10.0.0 | Question IDs in the create wizard. **Two ID generators for similar purposes** — pick one (nanoid is sufficient). |
| `clsx` + `tailwind-merge` | Powering `cn()` in `lib/utils.ts`. Standard. |
| `axios` | All client→/api calls. Could use `fetch` natively — but axios provides interceptors which is helpful for adding auth headers later. |
| `sonner` ^1.4.41 | Toast notifications. |
| `next-themes` ^0.2.1 | Theme switcher. Not actually exposed in the UI. |
| `react-dropzone` ^14.2.3 | PDF upload. |
| `react-audio-player` ^0.17.0 | Plays the Retell call recording in the dashboard. |
| `react-hook-form` ^7.49.0 | Imported but barely used. |
| `md5` + `@types/md5` | No call sites visible in `src/`. **Likely dead.** |
| `init` ^0.1.2 | Cryptic dependency. **Almost certainly dead** — looks like an accidental `npm install init` from the early days of the project. |
| `fs` ^0.0.1-security | npm-published security stub for the built-in `fs`. **Definitely dead** and worth removing. |
| `regenerator-runtime` types only | For older transpile targets. Likely unneeded with `target: es5` already handled by Next's transform. |
| `sharp` ^0.33.2 | Required by Next.js for image optimisation in production. Keep. |

## Build + deploy

| Layer | Notes |
|---|---|
| **Dockerfile** | Multi-stage: `node:23-alpine` base, `pnpm install --frozen-lockfile`, `pnpm build`, runs as non-root `nextjs` user. Doesn't use Next's `output: 'standalone'`, so the runtime image carries `node_modules` and `package.json` rather than just `.next/standalone/`. Image size will be larger than necessary. |
| **docker-compose.yml** | Single service, port 3000 (overridable via `DOCKER_PORT`), reads `.env`. No DB service — Supabase is external. |
| **CI** (`.github/workflows/ci.yml`) | Only runs Biome (`pnpm check:ci`). **No type-check, no test, no build.** Quick but lets type errors and runtime regressions slip through. |
| **Vercel** (recommended in README) | App is App-Router-friendly out of the box. The `register-call` and `get-call` routes are short; `generate-interview-questions` sets `maxDuration = 60` for Vercel. |

## Things that look weird

The list below isn't editorialising — these are concrete inconsistencies a reviewer should resolve.

1. **Three different Node versions** across `.nvmrc`, CI, and Docker. Pick one.
2. **Prisma is installed but there's no schema.** Either restore `prisma/schema.prisma` or remove the dep.
3. **Both `@shadcn/ui` and `shadcn-ui`** in `package.json`. Pick one.
4. **`fs`, `init`, possibly `md5`** are dead deps. Remove.
5. **`@tanstack/react-query` is wired up but unused.** Either adopt it for data fetching or drop the provider.
6. **Webpack pinned over Turbopack** via the `--webpack` flag. Re-evaluate after Next 16 stabilises locally.
7. **`dangerouslyAllowBrowser: true`** on every server-side OpenAI call. Remove the flag in server contexts — it doesn't enable anything there, but it normalises a footgun.
8. **`Makefile` still calls Prettier** despite the Biome migration. Either update or delete.
9. **`response-webhook` route is broken** (see `API_DOCUMENTATION.md`). Currently the post-call analysis only happens when a dashboard user opens the response detail page (which fires `/api/get-call` lazily) — the webhook is *not* what's triggering it.
