# Pramaan — Design System Migration

---
## Your task

This is my personal fork of [FoloUp](https://github.com/FoloUp/FoloUp) (an open-source AI voice interview tool). I'm rebranding it as **Pramaan** (Sanskrit प्रमाण — "evidence/proof") and replacing FoloUp's default look with the design system specified below.

Two things to do, in order:

1. **Rebrand the codebase** from FoloUp to Pramaan (Step 0 below). Do not touch git URLs or anything inside `.git/`.
2. **Apply the design system** — colors, typography, spacing, component styling. Update the visual layer only.

Do not change business logic, API integrations, route structure, data flows, authentication, fraud detection logic, or any backend behavior. This is a re-skin + rebrand, not a refactor.

## Project context

The codebase is a forked version of FoloUp, currently shaped around Supabase + Clerk + Retell + OpenAI. I'm progressively swapping these out (PostgreSQL, custom JWT auth, LiveKit Agents, Anthropic via OpenRouter) but **that work is not part of this task** — leave the integration layer alone. Touch only branding strings and visual styling.

Two frontend surfaces I need styled:

1. **Candidate Portal** — the candidate-facing interview flow (login, photo capture, permission grants, hardware checks, consent capture, **live interview UI**, completion screen).
2. **Admin Dashboard** — the operator control panel (rubric review/sign-off, fraud queue, AI audit log, performance metrics, candidate list).

Stack: Next.js 14+ (App Router), TypeScript, Tailwind CSS, shadcn/ui for primitives.

## Design direction (non-negotiable)

| Property | Value |
|---|---|
| Aesthetic | Premium minimalist (reference: Linear's app, Vercel dashboard, Resend product UI) |
| Color mode | **Dark only.** Remove every light-mode variant. Do not add a theme toggle. |
| Density | Spacious — generous padding, larger touch targets than Linear's app |
| Type | **Switzer** (Indian Type Foundry) for UI · **JetBrains Mono** for code/IDs/timestamps. NOT Inter, NOT Geist. |
| Default accent | Cool indigo `#5E6AD2` (Linear's signature) — themable per tenant for V2 white-labeling |
| Default radius | `8px` (`--radius-lg`) for buttons, cards, inputs |
| Motion | Restrained — Linear's signature ease-out curve. No bouncy springs except for delight moments. |

---

## Step 0 — Rebrand from FoloUp to Pramaan

Sweep the entire codebase and replace all human-facing FoloUp branding with Pramaan. This is a find-and-replace pass with one critical exclusion.

### Do replace

- `FoloUp` → `Pramaan` (in markdown, page copy, meta tags, alt text, comments)
- `foloup` → `pramaan` (in identifiers, slugs, kebab-case URLs, env var prefixes)
- `FOLOUP` → `PRAMAAN` (in env var names, constants)
- `folo-up` / `folo_up` → `pramaan` (any kebab/snake variants)
- Update `package.json` `"name"` field → `"pramaan"`
- Update `package.json` `"description"`, `"author"`, `"repository"` display fields
- Update `<title>` tags, OpenGraph metadata, manifest.json `name`/`short_name`
- Update README.md hero block, badges, screenshots references
- Update any logo SVGs or wordmarks that say "FoloUp" — replace with a Pramaan wordmark in Switzer, weight 600, letter-spacing -0.02em (use plain text inside an SVG until I provide a real logo)
- Update favicon if it has FoloUp branding (leave the file path the same; just regenerate the asset)
- Update `app/(auth)/sign-in` and `sign-up` page copy ("Sign in to FoloUp" → "Sign in to Pramaan")
- Update email template subject lines and bodies (`/lib/email/*` or `/templates/*`)
- Update toast messages, modal titles, empty-state copy that mention FoloUp by name

### Do NOT replace

- ❌ **Anything inside `.git/`** — never touch this folder
- ❌ **Git remote URLs** in any local config — leave `git remote -v` exactly as-is
- ❌ **The repo origin URL** in README badges if they point to the original FoloUp project for reference — only replace if they point to my fork
- ❌ Code comments that reference FoloUp as the *upstream* source ("originally from FoloUp", "see FoloUp PR #123") — those are attribution, keep them
- ❌ License files (LICENSE, LICENSE.md) — keep upstream attribution intact for MIT compliance
- ❌ NPM dependency names in `package.json` that happen to contain "foloup" if any exist (unlikely but possible)

### Run this before anything else

```bash
# Audit what would change (run first, review output)
git grep -in "foloup" -- ':!.git' ':!LICENSE*' ':!package-lock.json' ':!yarn.lock' ':!pnpm-lock.yaml'

# Then apply replacements to the files that look right
# (do this case-by-case after reviewing the audit output above)
```

After the rebrand sweep, commit it as a single commit titled `chore: rebrand FoloUp → Pramaan` before starting the design system migration. This keeps the diff reviewable and makes the rebrand reversible if needed.

---

## Step 1 — Install fonts

In `app/layout.tsx`, add Switzer (Fontshare CDN) and JetBrains Mono (Google Fonts):

```tsx
// app/layout.tsx
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://api.fontshare.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://api.fontshare.com/v2/css?f[]=switzer@400,500,600,700&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
```

If `next-themes` is installed, hard-code dark mode and disable the system preference:

```tsx
<ThemeProvider attribute="class" defaultTheme="dark" forcedTheme="dark" enableSystem={false}>
  {children}
</ThemeProvider>
```

---

## Step 2 — Replace `app/globals.css`

Replace the entire `:root` / `:root.dark` / `@layer base` block with this. The shadcn/ui aliases at the bottom mean every shadcn component theming "just works" without further changes.

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  :root, :root.dark {
    /* === Surface layers (depth via stacking, not shadows) === */
    --color-canvas: #08090A;
    --color-surface: #0E0F11;
    --color-surface-elevated: #18191B;
    --color-surface-sunken: #050507;
    --color-surface-overlay: rgba(8, 9, 10, 0.85);

    /* === Borders (hairline) === */
    --color-border-subtle: rgba(255, 255, 255, 0.06);
    --color-border-default: rgba(255, 255, 255, 0.10);
    --color-border-strong: rgba(255, 255, 255, 0.18);
    --color-border-focus: rgba(94, 106, 210, 0.50);

    /* === Text === */
    --color-text-primary: #F7F7F8;
    --color-text-secondary: #A6A6AE;
    --color-text-tertiary: #6E6E78;
    --color-text-disabled: #3F3F47;
    --color-text-on-accent: #FFFFFF;

    /* === Accent (override per tenant for V2 white-labeling) === */
    --color-accent-default: #5E6AD2;
    --color-accent-hover: #6E7AE2;
    --color-accent-active: #4E5AC2;
    --color-accent-subtle: rgba(94, 106, 210, 0.12);
    --color-accent-muted: rgba(94, 106, 210, 0.08);

    /* === Status (calibrated for dark — slightly desaturated) === */
    --color-success: #4ADE80;
    --color-success-subtle: rgba(74, 222, 128, 0.12);
    --color-warning: #FBBF24;
    --color-warning-subtle: rgba(251, 191, 36, 0.12);
    --color-danger: #F87171;
    --color-danger-subtle: rgba(248, 113, 113, 0.12);
    --color-info: #60A5FA;
    --color-info-subtle: rgba(96, 165, 250, 0.12);

    /* === shadcn/ui aliases — DO NOT REMOVE === */
    --background: var(--color-canvas);
    --foreground: var(--color-text-primary);
    --card: var(--color-surface);
    --card-foreground: var(--color-text-primary);
    --popover: var(--color-surface-elevated);
    --popover-foreground: var(--color-text-primary);
    --primary: var(--color-accent-default);
    --primary-foreground: var(--color-text-on-accent);
    --secondary: var(--color-surface-elevated);
    --secondary-foreground: var(--color-text-primary);
    --muted: var(--color-surface-elevated);
    --muted-foreground: var(--color-text-secondary);
    --accent: var(--color-accent-subtle);
    --accent-foreground: var(--color-text-primary);
    --destructive: var(--color-danger);
    --destructive-foreground: var(--color-text-on-accent);
    --border: var(--color-border-default);
    --input: var(--color-border-default);
    --ring: var(--color-border-focus);

    /* === Typography === */
    --font-sans: 'Switzer', ui-sans-serif, system-ui, -apple-system, sans-serif;
    --font-mono: 'JetBrains Mono', ui-monospace, 'SF Mono', Menlo, monospace;

    --text-xs: 12px;
    --text-sm: 13px;
    --text-base: 15px;     /* spacious — slightly larger than Linear's 14 */
    --text-md: 16px;
    --text-lg: 18px;
    --text-xl: 22px;
    --text-2xl: 28px;
    --text-3xl: 36px;
    --text-4xl: 48px;
    --text-5xl: 64px;

    --leading-tight: 1.15;
    --leading-snug: 1.35;
    --leading-normal: 1.55;
    --leading-relaxed: 1.7;

    --tracking-tight: -0.02em;
    --tracking-snug: -0.01em;
    --tracking-normal: 0em;
    --tracking-wide: 0.02em;
    --tracking-wider: 0.06em;

    /* === Spacing (4px base, generous scale) === */
    --space-px: 1px;
    --space-1: 4px;
    --space-2: 8px;
    --space-3: 12px;
    --space-4: 16px;
    --space-5: 20px;
    --space-6: 24px;
    --space-7: 28px;
    --space-8: 32px;
    --space-10: 40px;
    --space-12: 48px;
    --space-16: 64px;
    --space-20: 80px;
    --space-24: 96px;

    /* === Radius === */
    --radius-sm: 4px;
    --radius-md: 6px;
    --radius-lg: 8px;       /* default */
    --radius-xl: 12px;
    --radius-2xl: 16px;
    --radius-full: 9999px;

    /* shadcn radius alias */
    --radius: var(--radius-lg);

    /* === Shadow (subtle — depth comes from layering) === */
    --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.3), 0 0 0 1px rgba(255, 255, 255, 0.04);
    --shadow-md: 0 4px 12px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(255, 255, 255, 0.05);
    --shadow-lg: 0 12px 28px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.06);
    --shadow-xl: 0 24px 48px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(255, 255, 255, 0.07);
    --shadow-accent-glow: 0 8px 24px rgba(94, 106, 210, 0.25);

    /* === Motion === */
    --duration-fast: 100ms;
    --duration-base: 150ms;
    --duration-medium: 220ms;
    --duration-slow: 320ms;
    --ease-out: cubic-bezier(0.16, 1, 0.3, 1);    /* Linear's curve — default */
    --ease-in-out: cubic-bezier(0.65, 0, 0.35, 1);
  }

  html {
    font-family: var(--font-sans);
    font-size: var(--text-base);
    color: var(--color-text-primary);
    background: var(--color-canvas);
    -webkit-font-smoothing: antialiased;
    text-rendering: optimizeLegibility;
    font-feature-settings: 'cv11', 'ss01';
  }

  body {
    background:
      radial-gradient(ellipse 80% 50% at 50% -10%, rgba(94, 106, 210, 0.08), transparent 70%),
      var(--color-canvas);
    min-height: 100vh;
  }

  ::selection {
    background: var(--color-accent-subtle);
    color: var(--color-text-primary);
  }

  /* Scrollbar — subtle, dark-aware */
  ::-webkit-scrollbar { width: 10px; height: 10px; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb {
    background: var(--color-border-default);
    border-radius: var(--radius-full);
    border: 2px solid var(--color-canvas);
  }
  ::-webkit-scrollbar-thumb:hover { background: var(--color-border-strong); }
}
```

---

## Step 3 — Update `tailwind.config.ts`

Map Tailwind utilities to the tokens. This makes `bg-card`, `text-muted-foreground`, `border-border`, `font-sans`, etc. work directly with the design system.

```ts
import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        background: 'var(--background)',
        foreground: 'var(--foreground)',
        card: { DEFAULT: 'var(--card)', foreground: 'var(--card-foreground)' },
        popover: { DEFAULT: 'var(--popover)', foreground: 'var(--popover-foreground)' },
        primary: { DEFAULT: 'var(--primary)', foreground: 'var(--primary-foreground)' },
        secondary: { DEFAULT: 'var(--secondary)', foreground: 'var(--secondary-foreground)' },
        muted: { DEFAULT: 'var(--muted)', foreground: 'var(--muted-foreground)' },
        accent: { DEFAULT: 'var(--accent)', foreground: 'var(--accent-foreground)' },
        destructive: { DEFAULT: 'var(--destructive)', foreground: 'var(--destructive-foreground)' },
        border: 'var(--border)',
        input: 'var(--input)',
        ring: 'var(--ring)',
        // semantic — direct token access when needed
        canvas: 'var(--color-canvas)',
        surface: {
          DEFAULT: 'var(--color-surface)',
          elevated: 'var(--color-surface-elevated)',
          sunken: 'var(--color-surface-sunken)',
        },
        success: { DEFAULT: 'var(--color-success)', subtle: 'var(--color-success-subtle)' },
        warning: { DEFAULT: 'var(--color-warning)', subtle: 'var(--color-warning-subtle)' },
        danger: { DEFAULT: 'var(--color-danger)', subtle: 'var(--color-danger-subtle)' },
        info: { DEFAULT: 'var(--color-info)', subtle: 'var(--color-info-subtle)' },
      },
      fontFamily: {
        sans: ['var(--font-sans)'],
        mono: ['var(--font-mono)'],
      },
      fontSize: {
        xs: ['var(--text-xs)', { lineHeight: 'var(--leading-snug)' }],
        sm: ['var(--text-sm)', { lineHeight: 'var(--leading-snug)' }],
        base: ['var(--text-base)', { lineHeight: 'var(--leading-normal)' }],
        md: ['var(--text-md)', { lineHeight: 'var(--leading-snug)' }],
        lg: ['var(--text-lg)', { lineHeight: 'var(--leading-snug)' }],
        xl: ['var(--text-xl)', { lineHeight: 'var(--leading-tight)' }],
        '2xl': ['var(--text-2xl)', { lineHeight: 'var(--leading-tight)' }],
        '3xl': ['var(--text-3xl)', { lineHeight: 'var(--leading-tight)' }],
        '4xl': ['var(--text-4xl)', { lineHeight: 'var(--leading-tight)' }],
        '5xl': ['var(--text-5xl)', { lineHeight: 'var(--leading-tight)' }],
      },
      borderRadius: {
        sm: 'var(--radius-sm)',
        md: 'var(--radius-md)',
        DEFAULT: 'var(--radius-lg)',
        lg: 'var(--radius-lg)',
        xl: 'var(--radius-xl)',
        '2xl': 'var(--radius-2xl)',
      },
      boxShadow: {
        sm: 'var(--shadow-sm)',
        DEFAULT: 'var(--shadow-md)',
        md: 'var(--shadow-md)',
        lg: 'var(--shadow-lg)',
        xl: 'var(--shadow-xl)',
        'accent-glow': 'var(--shadow-accent-glow)',
      },
      transitionTimingFunction: {
        'out-expo': 'var(--ease-out)',
        'in-out-cubic': 'var(--ease-in-out)',
      },
      transitionDuration: {
        fast: '100ms',
        base: '150ms',
        medium: '220ms',
        slow: '320ms',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};

export default config;
```

---

## Step 4 — Audit shadcn/ui components

Walk through `components/ui/*` (or wherever shadcn primitives live). For each one:

1. **Confirm tokens are referenced** via the shadcn aliases (e.g., `bg-primary`, `text-muted-foreground`, `border-border`). If you find hardcoded colors like `bg-zinc-900`, `text-gray-400`, `border-zinc-800` — replace them with the semantic tokens.
2. **Increase padding for spacious density.** shadcn's defaults are compact (px-3 py-2 on Button). Bump them up:
   - Button (default size): `h-10 px-5 py-2`
   - Button (sm): `h-8 px-3`
   - Button (lg): `h-12 px-6`
   - Input: `h-10 px-4`
   - Card padding: `p-7` (was `p-6`)
   - Dialog padding: `p-7` (was `p-6`)
3. **Default border radius is `rounded-lg` (8px)** — not `rounded-md`, not `rounded-xl`. Cards and dialogs may use `rounded-xl` (12px).
4. **Focus rings** — `focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background`.

---

## Step 5 — Re-style domain components

These are the components specific to this product. shadcn does not provide them — they live in `components/candidate/*` and `components/admin/*` (or similar). Apply the patterns below as the source of truth.

### 5.1 — Permission grant card (Candidate Portal)

Three states: `pending`, `granted`, `denied`. Used for camera, microphone, screen-share permission UI.

```tsx
<div className={cn(
  "flex items-center gap-4 p-4 px-5 rounded-lg border transition-all duration-base ease-out",
  state === 'granted' && "border-success/20 bg-gradient-to-r from-success/[0.04] to-transparent",
  state === 'denied' && "border-danger/20",
  state === 'pending' && "border-border-subtle bg-surface"
)}>
  <div className={cn(
    "w-10 h-10 rounded-md flex items-center justify-center flex-shrink-0 border",
    state === 'granted' && "bg-success-subtle text-success border-success/20",
    state === 'denied' && "bg-danger-subtle text-danger border-danger/20",
    state === 'pending' && "bg-surface-elevated text-muted-foreground border-border-subtle"
  )}>
    <Icon className="w-5 h-5" />
  </div>
  <div className="flex-1">
    <div className="text-sm font-medium">{title}</div>
    <div className="text-xs text-muted-foreground">{description}</div>
  </div>
  {/* Status icon + label, or Allow button if pending */}
</div>
```

### 5.2 — Hardware check row (Candidate Portal)

Single-display, no-bluetooth, supported-browser, etc.

```tsx
<div className="grid grid-cols-[1fr_auto] items-center gap-4 p-3 px-4 rounded-md border border-border-subtle bg-surface text-sm">
  <div className="flex items-center gap-3">
    <Icon className="w-4 h-4 text-muted-foreground" />
    {label}
  </div>
  <div className={cn("flex items-center gap-1.5 text-xs font-medium",
    status === 'pass' && "text-success",
    status === 'fail' && "text-danger",
    status === 'checking' && "text-muted-foreground"
  )}>
    {status === 'checking' ? <Spinner /> : status === 'pass' ? <Check /> : <X />}
    {statusLabel}
  </div>
</div>
```

### 5.3 — Photo capture frame (Candidate Portal)

For first-time onboarding face reference.

```tsx
<div className="relative w-80 aspect-[4/5] bg-surface-sunken rounded-xl overflow-hidden flex items-center justify-center">
  {/* Corner brackets */}
  <div className="absolute inset-3 pointer-events-none">
    <div className="absolute top-0 left-0 w-6 h-6 border-l-2 border-t-2 border-primary rounded-tl-md" />
    <div className="absolute bottom-0 right-0 w-6 h-6 border-r-2 border-b-2 border-primary rounded-br-md" />
  </div>
  {/* Detection circle */}
  <div className={cn(
    "absolute inset-6 border-2 rounded-full pointer-events-none transition-colors duration-base",
    detected ? "border-success border-solid" : "border-border-strong border-dashed"
  )} />
  {/* Live video stream goes here */}
  <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover" />
  {/* Status pill */}
  <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 px-4 py-2 bg-background/85 backdrop-blur-md rounded-full text-xs font-medium whitespace-nowrap">
    {detected
      ? <><Check className="w-3 h-3 text-success" /><span className="text-success">Face detected · ready to capture</span></>
      : <><Spinner /><span>Position your face inside the circle</span></>
    }
  </div>
</div>
```

### 5.4 — Live interview UI (Candidate Portal · signature component)

The most-tested screen in this product. Two-column layout: AI interaction stage (left) + live transcript and JD coverage (right).

**Key elements:**
- **AI orb** — 160px circle, gradient `radial-gradient(circle at 30% 30%, #7E8AE8, #5E6AD2 60%, #4E5AC2)`, with two `::before/::after` pulse rings using `@keyframes orbpulse` (3s ease-out infinite, second delayed 1.5s).
- **Turn indicator pill** — shows "AI is speaking" / "Listening" with an animated 10-bar waveform when AI speaks.
- **Question card** — centered, max-width 520px, `text-lg font-medium leading-snug`, with an uppercase tertiary eyebrow above (`Question 4 of ~8`).
- **Candidate tile** — picture-in-picture style, 140×105px, bottom-right of the AI stage, `rounded-lg border border-border bg-surface-elevated`.
- **Live transcript panel** — scrollable, last line has a blinking cursor when actively transcribing.
- **JD coverage** — bottom of right panel, list of criteria with thin progress bars (`h-1 bg-surface-elevated rounded-full`, accent fill).

```tsx
<div className="border border-border-subtle rounded-2xl overflow-hidden bg-card">
  <header className="flex items-center justify-between px-6 py-4 border-b border-border-subtle bg-gradient-to-b from-surface-elevated to-transparent">
    <div className="flex items-center gap-4 text-sm">
      <span className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-danger">
        <span className="w-1.5 h-1.5 bg-danger rounded-full animate-live-pulse" />
        Recording
      </span>
      <span className="text-muted-foreground">·</span>
      <span className="text-secondary">{requirementTitle}</span>
    </div>
    <div className="flex items-center gap-4">
      <span className="font-mono text-sm text-muted-foreground tabular-nums">{elapsed} / {duration}</span>
      <Button variant="secondary" size="sm">End interview</Button>
    </div>
  </header>
  <div className="grid grid-cols-[1fr_320px] min-h-[480px]">
    <div className="relative flex flex-col items-center justify-center gap-8 p-12 px-8
      bg-[radial-gradient(circle_at_50%_30%,rgba(94,106,210,0.08),transparent_60%)]">
      <AIOrb state={aiState} />
      <TurnIndicator state={aiState} />
      <div className="max-w-[520px] text-center">
        <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-3">
          Question {n} of ~{total}
        </div>
        <p className="text-lg font-medium leading-snug">{currentQuestion}</p>
      </div>
      <CandidateTile videoRef={videoRef} />
    </div>
    <aside className="border-l border-border-subtle bg-surface-sunken flex flex-col">
      <TranscriptPanel lines={transcript} liveLineId={currentLineId} />
      <JDCoverage criteria={coverage} />
    </aside>
  </div>
</div>
```

Add to `globals.css` for the orb pulse and live indicator pulse:

```css
@layer utilities {
  @keyframes live-pulse {
    0% { box-shadow: 0 0 0 0 rgba(248, 113, 113, 0.6); }
    70% { box-shadow: 0 0 0 8px rgba(248, 113, 113, 0); }
    100% { box-shadow: 0 0 0 0 rgba(248, 113, 113, 0); }
  }
  .animate-live-pulse { animation: live-pulse 1.6s ease-out infinite; }

  @keyframes orb-pulse {
    0% { transform: scale(1); opacity: 0.6; }
    100% { transform: scale(1.5); opacity: 0; }
  }
  .animate-orb-pulse { animation: orb-pulse 3s ease-out infinite; }

  @keyframes wave {
    0%, 100% { height: 6px; }
    50% { height: 24px; }
  }
  .animate-wave { animation: wave 1s ease-in-out infinite; }
}
```

### 5.5 — Consent capture (Candidate Portal)

DPDP-aligned. Each consent line is its own card, plain language, no buried legalese. Required items are pre-checked and disabled; optional items are explicitly opt-in.

```tsx
<div className="bg-card border border-border-subtle rounded-xl p-7 max-w-xl">
  <header className="flex items-start gap-4 mb-5">
    <div className="w-10 h-10 rounded-md bg-primary/12 text-primary flex items-center justify-center">
      <Shield className="w-5 h-5" />
    </div>
    <div>
      <div className="text-md font-semibold">Before we begin</div>
      <div className="text-sm text-muted-foreground leading-snug">
        A few permissions we need before recording. You can revoke any of these at any time after the interview.
      </div>
    </div>
  </header>
  <div className="flex flex-col gap-3 mb-5">
    {consentItems.map((item) => (
      <label key={item.id} className="flex items-start gap-3 p-3 px-4 bg-surface-sunken rounded-md cursor-pointer">
        <Checkbox checked={item.checked} disabled={item.required} />
        <div className="text-sm flex-1 leading-snug">
          <span className="font-medium">
            {item.label}
            {item.required && <span className="ml-1 text-xs font-medium text-primary">required</span>}
          </span>
          <div className="text-xs text-muted-foreground mt-0.5">{item.description}</div>
        </div>
      </label>
    ))}
  </div>
  <div className="flex justify-between gap-3">
    <Button variant="ghost">Read full policy</Button>
    <Button variant="default">Agree &amp; continue</Button>
  </div>
</div>
```

### 5.6 — Fraud queue card (Admin Dashboard)

List view item in the fraud review queue. 4px severity bar at left.

```tsx
<div className="grid grid-cols-[auto_1fr_auto] gap-5 p-5 bg-card border border-border-subtle rounded-lg items-center hover:border-border-strong transition-colors duration-fast">
  <div className={cn("w-1 self-stretch rounded-full",
    severity === 'high' && "bg-danger",
    severity === 'med' && "bg-warning",
    severity === 'low' && "bg-info"
  )} />
  <div className="min-w-0">
    <div className="text-sm font-medium mb-1">{candidateName} · {requirement}</div>
    <div className="flex gap-2 items-center text-xs text-muted-foreground mb-2">
      <span>{client}</span>
      <span>·</span>
      <span>completed {timeAgo}</span>
      <span>·</span>
      <span className="font-mono">{interviewId}</span>
    </div>
    <div className="flex flex-wrap gap-1.5">
      {flags.map(flag => <Badge key={flag.id} variant={flag.variant}>{flag.label}</Badge>)}
    </div>
  </div>
  <div className="flex gap-2">
    <Button variant="ghost" size="sm">Review</Button>
    <Button variant={primaryActionVariant} size="sm">{primaryActionLabel}</Button>
  </div>
</div>
```

### 5.7 — Rubric review card (Admin Dashboard)

Per-JD rubric — generated by AI from the JD, signed off by an admin operator before any candidate interviews start.

```tsx
<div className="bg-card border border-border-subtle rounded-xl overflow-hidden">
  <header className="flex items-center justify-between gap-3 p-5 px-6 border-b border-border-subtle">
    <div className="min-w-0">
      <div className="text-sm font-semibold mb-0.5">{jdTitle}</div>
      <div className="text-xs text-muted-foreground">
        Generated {timeAgo} by {model} · awaiting your sign-off
      </div>
    </div>
    <Badge variant="warning"><span className="w-1.5 h-1.5 bg-current rounded-full" />Awaiting sign-off</Badge>
  </header>
  <div className="px-6 py-2">
    {criteria.map(c => (
      <div key={c.id} className="grid grid-cols-[1fr_auto_auto] gap-4 py-3 border-b border-border-subtle last:border-b-0 items-center">
        <div>
          <div className="text-sm">{c.label}</div>
          <div className="text-xs text-muted-foreground mt-0.5">Probes: {c.probes.join(', ')}</div>
        </div>
        <div className="font-mono text-xs text-muted-foreground tabular-nums">weight {c.weight}</div>
        <Button variant="ghost" size="sm">Edit</Button>
      </div>
    ))}
  </div>
  <footer className="flex items-center justify-between gap-3 p-4 px-7 border-t border-border-subtle">
    <span className="text-xs text-muted-foreground">
      Total weight {totalWeight} / 100 · {isReady ? 'ready to sign off' : 'must equal 100'}
    </span>
    <div className="flex gap-2">
      <Button variant="ghost" size="sm">Regenerate</Button>
      <Button variant="default" size="sm" disabled={!isReady}>Sign off &amp; activate</Button>
    </div>
  </footer>
</div>
```

### 5.8 — AI audit log row (Admin Dashboard)

Every AI decision logged with timestamp, decision context, and reasoning. Time format is mono, semantic verbs are bolded.

```tsx
<div className="grid grid-cols-[110px_1fr_auto] gap-5 p-4 px-5 border-b border-border-subtle items-center hover:bg-surface-elevated">
  <div className="font-mono text-xs text-muted-foreground tabular-nums">{time}</div>
  <div className="text-sm">
    <div><strong className="font-medium">{verb}</strong> — {summary}</div>
    <div className="text-xs text-muted-foreground mt-0.5">{detail}</div>
  </div>
  <Badge variant={sourceBadgeVariant}>{source}</Badge>
</div>
```

### 5.9 — Metric tile (Admin Dashboard)

Performance dashboard widget. Big tabular-mono numerals + delta indicator + optional sparkline.

```tsx
<div className="bg-card border border-border-subtle rounded-xl p-6">
  <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-3">
    {label}
  </div>
  <div className="text-3xl font-semibold tabular-nums leading-none mb-3">
    {value}{suffix && <span className="text-xl text-muted-foreground">{suffix}</span>}
  </div>
  <div className={cn("inline-flex items-center gap-1.5 text-xs font-medium",
    delta.direction === 'up' ? "text-success" : "text-danger"
  )}>
    {delta.direction === 'up' ? <ChevronUp /> : <ChevronDown />}
    {delta.label}
  </div>
  {sparkline && (
    <svg className="h-8 mt-3 w-full" viewBox="0 0 100 32" preserveAspectRatio="none">
      <path d={sparkline.areaPath} fill="var(--color-accent-subtle)" />
      <path d={sparkline.linePath} fill="none" stroke="var(--color-accent-default)" strokeWidth="1.5" />
    </svg>
  )}
</div>
```

---

## Step 6 — Sweep for hardcoded colors

Run a search across all `*.tsx`, `*.ts`, `*.css` files for these patterns and replace with token references:

- `bg-zinc-*`, `bg-gray-*`, `bg-neutral-*`, `bg-slate-*` → `bg-card`, `bg-surface-elevated`, `bg-muted`, `bg-background` (whichever fits semantically)
- `text-zinc-*`, `text-gray-*`, `text-white`, `text-black` → `text-foreground`, `text-muted-foreground` (secondary), `text-tertiary` if available
- `border-zinc-*`, `border-gray-*` → `border-border`, `border-border-subtle`, `border-border-strong`
- Any inline hex codes (`#xxxxxx`) → look up the closest token; if none fits, ask before introducing a new color.

---

## Migration checklist

When done, verify each item:

**Rebrand (Step 0):**
- [ ] `git grep -in "foloup" -- ':!.git' ':!LICENSE*' ':!*lock*'` returns only intentional attribution comments
- [ ] `package.json` `"name"` field is `"pramaan"`
- [ ] Browser tab title says "Pramaan" on every page
- [ ] `git remote -v` is unchanged from before this work started
- [ ] LICENSE file is intact with original FoloUp attribution preserved
- [ ] The rebrand sweep landed as its own commit before any design system commits

**Design system:**
- [ ] Switzer + JetBrains Mono load on every page (check Network tab)
- [ ] `<html>` has `className="dark"` and there is no light-mode toggle anywhere
- [ ] `app/globals.css` contains the full token block with shadcn aliases
- [ ] `tailwind.config.ts` extends with the token mappings
- [ ] Every shadcn component renders with the new accent (indigo) — buttons, dialogs, popovers, dropdowns
- [ ] No hardcoded `#xxxxxx` hex codes remain in component files
- [ ] No `bg-zinc-*` / `text-gray-*` / `border-slate-*` Tailwind escape-hatch colors remain
- [ ] Cards use `rounded-xl` (12px), buttons & inputs use `rounded-lg` (8px)
- [ ] Default body text size is 15px (`text-base`) — confirm by inspecting computed style
- [ ] Live interview UI orb pulses, waveform animates, transcript shows blinking cursor on active line
- [ ] Focus ring is visible on every interactive element (keyboard-test with Tab key)
- [ ] No console errors in dev mode after running `npm run dev`
- [ ] Run `npm run build` and confirm production build succeeds
- [ ] Run `npm run lint` and confirm no new violations introduced

---

## Do NOT

- ❌ Add new features or functionality
- ❌ Change page routes or URL structure
- ❌ Modify API client code or backend integration logic
- ❌ Touch fraud detection thresholds or AI integration code
- ❌ Add a light-mode toggle (dark only — this is intentional)
- ❌ Use Inter, Geist, Roboto, or any other font besides Switzer + JetBrains Mono
- ❌ Add animations beyond what's specified (orb pulse, waveform, live indicator, transcript cursor, focus rings, hover transitions)
- ❌ Introduce new colors outside the token system — if a color is genuinely missing, ask first
- ❌ Modify test files unless they contain hardcoded color assertions that need updating
- ❌ Reformat code unrelated to the design system migration

---

## V2 white-labeling (informational — not required for this migration)

When you ship V2 and onboard a paying tenant, theming any tenant requires only overriding the four accent variables:

```css
/* tenants/infosys.css — example */
[data-tenant="infosys"] {
  --color-accent-default: #007CC3;
  --color-accent-hover: #1A8FD0;
  --color-accent-active: #0067A8;
  --color-accent-subtle: rgba(0, 124, 195, 0.12);
}
```

Apply by setting `data-tenant` on the root `<html>` element based on subdomain or login context. Build out V2 plumbing later — not part of this migration.

---

End of migration spec. After completing, reply with: `(1)` a list of files modified, `(2)` any tokens you needed to introduce that weren't in the spec (with justification), and `(3)` any places where the existing design diverged enough that you couldn't apply the spec cleanly.
