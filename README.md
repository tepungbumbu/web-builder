# web-builder

A phase-based, drag-and-drop website builder. Implemented so far:

- **Phase 1: MVP Editor** — five core components, drag-and-drop with
  drop-at-index, property panel, local persistence, JSON import/export.
- **Phase 2: Layout Engine** — flexbox & CSS grid controls, a responsive
  breakpoint model (desktop base + tablet/mobile overrides) with mobile-first
  CSS generation, four-side spacing, alignment, semantic container tags, and a
  nested layers tree.
- **Phase 3: History & UX** — command-pattern undo/redo with batching and a
  50-step limit, copy/cut/paste (cross-tab, validated) + duplicate, multi-select
  (Cmd/Shift click, select-all), a full keyboard-shortcut layer, and a layers
  tree with collapse/expand + visibility/lock toggles.
- **Phase 4: Backend & Auth** — a Fastify + Drizzle API (`apps/api`) over
  Postgres (pglite), Lucia-style session cookies with GitHub/Google OAuth,
  Zod-validated REST routes for projects/pages/assets/members, multipart asset
  upload with type/size validation, CSRF + rate limiting + helmet, team sharing
  with role-based authorization, and a client-side cloud auto-save controller
  (debounced, last-write-wins, save-status states).
- **Phase 5: Preview & Publish** — a static-site generator (`packages/renderer`)
  that walks the tree into semantic HTML with inlined critical CSS, mobile-first
  media queries (reusing the Phase 2 engine), CDN asset rewriting, and full SEO
  (meta/OG, canonical, JSON-LD, sitemap, robots); a `BuildPipeline` (validate →
  optimize → generate → deploy); API publish + public serving + temp-token
  preview; and an in-editor preview mode (device-framed iframe of the real
  rendered output).
- **Phase 6: Components & Themes** — a 35-component library (Layout, Typography,
  Media, Forms, Navigation, Data, Feedback) driven by one shared registry +
  `VNode` description consumed by both the editor and the static renderer; a
  design-token engine with `$colors.x` refs resolving to CSS variables; a theme
  system (light/dark + Modern/Minimal/Bold/Elegant presets) with live switching;
  and an animation system (fade/slide/scale/rotate presets with duration, easing,
  and stagger) emitting real `@keyframes`.
- **Phase 7: Advanced Features** — a plugin system (registry, lifecycle hooks,
  plugin components flowing through the shared VNode pipeline); dynamic data
  binding (CMS collections, `{{template}}` resolution, repeat lists, conditional
  rendering); multi-page sites (per-page documents, page manager, auto nav
  links); a form builder (validation rules + honeypot spam protection); and GA4
  analytics injection.

> Note: the architecture spec named the monorepo root `builder/`, but that
> directory was already occupied by an unrelated GrapesJS project, so this
> monorepo lives in `web-builder/` instead.

## Stack

| Layer    | Tech                              |
| -------- | --------------------------------- |
| Frontend | React 18 + TypeScript 5 (strict)  |
| Build    | Vite 5                            |
| Styling  | Tailwind CSS 3                    |
| State    | Zustand 4                        |
| DnD      | @dnd-kit 6                       |
| Testing  | Vitest + React Testing Library    |
| Monorepo | pnpm workspaces + Turborepo       |

## Layout

```
web-builder/
├── apps/
│   ├── web/                 # Vite + React editor
│   │   └── src/
│   │       ├── api/         # API client + debounced cloud saver
│   │       ├── components/  # Canvas, Sidebar, PropertyPanel, tree, renderer
│   │       ├── hooks/       # autosave, keyboard shortcuts
│   │       ├── stores/      # Zustand editor store (+ history)
│   │       ├── utils/       # tree ops, history, clipboard, defaults
│   │       └── __tests__/   # Vitest + Playwright e2e
│   └── api/                 # Fastify backend
│       └── src/
│           ├── auth/        # sessions, users, OAuth
│           ├── db/          # Drizzle schema + pglite client
│           ├── lib/         # validation, asset storage
│           ├── middleware/  # auth/authorization guards
│           ├── routes/      # projects, pages, assets, members, auth
│           └── __tests__/   # API + security + integration tests
└── packages/
    ├── core/                # shared types, Zod schemas, constants, responsive engine
    └── renderer/            # static HTML/CSS/SEO generator + build pipeline
```

The API uses pglite (in-process Postgres) so it runs and is fully tested without
an external database; point `PGLITE_DIR` at a persistent path (or a real Postgres
via a driver swap) for production.

## Commands

```bash
pnpm install          # install workspace deps
pnpm dev              # run the editor (Vite dev server)
pnpm --filter @builder/web test       # unit tests
pnpm --filter @builder/web coverage   # coverage report
pnpm --filter @builder/web build      # typecheck + production build
pnpm --filter @builder/web typecheck  # tsc --noEmit (strict)
```

## Architecture notes

- **Normalized state.** The document is a flat `Record<id, ComponentNode>` plus
  ordered `rootIds`. Parent/child links are by reference. See
  `packages/core/src/types`.
- **Pure tree ops.** All mutations (`addNode`, `moveNode`, `updateNode`,
  `removeNode`) are pure functions in `apps/web/src/utils/tree.ts`; the Zustand
  store is a thin wrapper. This keeps mutation logic exhaustively unit-tested.
- **Composition, not inheritance.** `ComponentRenderer` renders read-only output;
  `EditorWrapper` composes it with selection/hover/drag chrome.
- **Validated boundaries.** Anything entering from localStorage or JSON import is
  validated with a Zod schema (`safeParseDocument`) before use.

## Phase 1 quality gate (QG1) — status ✅ PASSED

| Gate                          | Result                            |
| ----------------------------- | --------------------------------- |
| Unit tests (Vitest)           | ✅ 37 passing (9 files)           |
| E2E (Playwright)              | ✅ 2 passing (`e2e/mvp.spec.ts`)  |
| ESLint (`strictTypeChecked`)  | ✅ 0 errors / 0 warnings          |
| TypeScript `strict`           | ✅ 0 errors (`noUncheckedIndexedAccess` on) |
| Coverage ≥ 80%                | ✅ ~91% statements                |
| Production build              | ✅ succeeds                       |
| Bundle < 200 KB gzipped       | ✅ ~79 KB gzipped                 |

Run the whole gate:

```bash
pnpm lint                                # eslint, 0 errors
pnpm --filter @builder/web typecheck     # tsc --noEmit, strict
pnpm --filter @builder/web coverage      # vitest + coverage
pnpm --filter @builder/web build         # tsc -b && vite build
pnpm --filter @builder/web e2e           # playwright (boots dev server on :5199)
```

### Notes

- **Drop-at-index** is implemented via thin `DropSlot` droppables interleaved
  between children (`components/DropSlot.tsx`), showing a blue placeholder line
  at the exact insertion point. The container body remains a drop target that
  appends when you drop on padding/gaps.
- The E2E drag helper uses real pointer events (not `page.dragAndDrop`) because
  @dnd-kit's PointerSensor ignores native HTML5 drag-and-drop.

## Phase 2 quality gate (QG2) — status ✅ PASSED

| Gate                                    | Result                                     |
| --------------------------------------- | ------------------------------------------ |
| Functional tests (Layout Engine)        | ✅ `layout.test.tsx` (6)                    |
| Responsive Values tests                 | ✅ `responsive.test.ts` (6)                 |
| E2E responsive build                    | ✅ `responsive.spec.ts` (2)                 |
| Visual regression (per breakpoint)      | ✅ `visual.spec.ts` (3: desktop/tablet/mobile) |
| Performance (50-component resolve <50ms)| ✅ `performance.test.ts` (2)                |
| Lint / typecheck / build / bundle       | ✅ 51 unit tests, ~91% cov, ~82 KB gzip     |

### Responsive model

- A node's base `styles` is the **desktop** layer; `responsive.tablet` /
  `responsive.mobile` hold overrides (Phase 1 documents remain valid unchanged).
- `resolveStyles(node, breakpoint)` cascades so smaller breakpoints inherit
  larger ones (`mobile ← tablet ← desktop`) — i.e. a value set only on desktop
  still applies on tablet/mobile ("falls back to desktop when tablet not set").
- `generateComponentCss(node, selector)` emits **mobile-first** output: the base
  rule is the mobile-resolved styles, with `min-width: 768px`/`1440px` media
  queries carrying only the properties that change.
- The active `device` in the store doubles as the breakpoint being edited, so
  the property panel authors overrides for whichever breakpoint is selected.

### Visual regression

Baselines live in `apps/web/e2e/visual.spec.ts-snapshots/` (committed).
Regenerate after intentional UI changes:

```bash
pnpm --filter @builder/web exec playwright test visual --update-snapshots
```

## Phase 3 quality gate (QG3) — status ✅ PASSED

| Gate                                | Result                                          |
| ----------------------------------- | ----------------------------------------------- |
| History tests                       | ✅ `history.test.ts` (7)                         |
| Clipboard + Duplicate tests         | ✅ `clipboard.test.ts` (7)                       |
| Selection tests                     | ✅ `selection.test.ts` (6)                       |
| Keyboard shortcuts (accessibility)  | ✅ `shortcuts.test.tsx` (5)                      |
| E2E full workflow                   | ✅ `workflow.spec.ts` (2)                        |
| Lint / typecheck / build / bundle   | ✅ 76 unit tests, ~92% cov, ~84 KB gzip          |

### Editing model

- **Undo/redo** ([`utils/history.ts`](apps/web/src/utils/history.ts)): the
  command pattern over immutable document snapshots (`past` / `present` /
  `future`). The store funnels every mutation through one `commit` helper;
  `beginBatch`/`endBatch` coalesce related changes into a single undo step, and
  history is capped at 50 (`DEFAULT_HISTORY_LIMIT`, configurable via
  `historyLimit`).
- **Clipboard** ([`utils/clipboard.ts`](apps/web/src/utils/clipboard.ts)):
  `serializeSelection` → `ClipboardData`, validated on paste with Zod;
  `pasteComponents` regenerates every id so paste/duplicate never collide.
  `clipboardIO` prefers the OS clipboard and mirrors to localStorage for
  cross-tab paste and headless/test contexts.
- **Selection**: `selectedIds` (multi) + `selectedId` (primary). Cmd/Ctrl+Click
  toggles, Shift+Click range-selects (DFS order), Cmd+A selects siblings.
- **Keyboard** ([`hooks/useKeyboardShortcuts.ts`](apps/web/src/hooks/useKeyboardShortcuts.ts)):
  undo/redo, copy/cut/paste, duplicate, delete, escape, arrow-key nudge (1px /
  Shift 10px). Suppressed while a form field is focused (Escape still blurs).

### Accessibility

Toolbar and tree controls carry `aria-label`/`aria-pressed`; the layers tree
uses `role="tree"`/`treeitem` with `aria-expanded`/`aria-selected`; every
shortcut works without a mouse (covered by `shortcuts.test.tsx`).

### Deferred within earlier phases

- Drag-to-resize spacing on component edges (spec 2.5) and marquee/box-select
  (spec 3.5) — spacing uses four-side preset controls; selection is via
  click/Cmd/Shift and the layers tree.
- Tree drag-to-reorder (spec 3.6) — reordering is currently done by dragging on
  the canvas (drop-at-index); tree rows support select + visibility/lock.

## Phase 4 quality gate (QG4) — status ✅ PASSED

| Gate                                  | Result                                             |
| ------------------------------------- | -------------------------------------------------- |
| API tests (auth, CRUD, assets)        | ✅ `api.test.ts` (7, incl. full-journey integration) |
| Security (SQLi, XSS, CSRF, rate limit)| ✅ `security.test.ts` (7)                           |
| Unit (OAuth, storage, slug)           | ✅ `units.test.ts` (6)                              |
| Authorization enforcement             | ✅ owner/editor/viewer + cross-user isolation       |
| Lint / typecheck                      | ✅ 0 errors; ~86% API coverage                      |

Run the API gate:

```bash
pnpm --filter @builder/api test        # 20 tests, in-memory pglite via app.inject
pnpm --filter @builder/api typecheck
pnpm --filter @builder/api dev         # starts the server (file-backed pglite)
```

### Backend notes

- **No external services needed to run or test.** The API uses **pglite**
  (Postgres compiled to WASM) as its Drizzle driver, so `createDb()` spins up a
  real Postgres in-process. Tests build the app around an ephemeral in-memory DB
  and drive it with `app.inject()` — no network, no server, no fixtures.
- **Auth** ([`auth/session.ts`](apps/api/src/auth/session.ts)) is the Lucia model
  implemented over Drizzle: a random token in an HTTP-only cookie, only its
  SHA-256 hash stored server-side. OAuth start/callback for GitHub & Google is
  wired ([`auth/oauth.ts`](apps/api/src/auth/oauth.ts)); the dev credential login
  substitutes for a live provider in tests.
- **Security**: parameterized queries (Drizzle) neutralize SQL injection; JSON
  responses + helmet `nosniff` keep script payloads inert; CSRF uses a
  double-submit cookie; `@fastify/rate-limit` enforces 100 req/min per IP.
- **Cloud auto-save** ([`api/cloudSaver.ts`](apps/web/src/api/cloudSaver.ts)):
  debounced (2s), `saving`/`saved`/`error` states, sends the last-known
  `updatedAt` so the server applies last-write-wins.

### Deferred within Phase 4

- OAuth requires real provider secrets (`GITHUB_/GOOGLE_CLIENT_ID|SECRET|REDIRECT_URI`)
  to complete the live `exchangeCode` flow; the URL builders + callback are
  implemented and unit-tested.
- Automatic WebP/AVIF transcoding + thumbnails (needs `sharp`), the asset-library
  and profile UIs, and real-time WebSocket collaboration + activity log — the
  data model and REST surface for sharing/assets are in place.

## Phase 5 quality gate (QG5) — status ✅ PASSED

| Gate                                     | Result                                              |
| ---------------------------------------- | --------------------------------------------------- |
| Renderer unit (HTML/CSS/SEO/pipeline)    | ✅ `renderer.test.ts` (12)                           |
| Publish API (serve site, preview token)  | ✅ `publish.test.ts` (3)                             |
| Preview mode (toggle, device, live)      | ✅ `preview.test.tsx` (3)                            |
| E2E publish workflow                     | ✅ `publish.spec.ts` (2) — real-browser responsive   |
| Lint / typecheck (all 4 packages)        | ✅ 0 errors                                          |

Run the publish flow:

```bash
pnpm --filter @builder/renderer test           # generator unit tests
pnpm --filter @builder/api test                # incl. publish + preview routes
pnpm --filter @builder/web e2e -- publish       # build → preview → verify responsive
```

### Publish notes

- **The preview *is* the publish output.** In-editor preview renders the current
  document through `@builder/renderer` into an `<iframe srcDoc>` — byte-for-byte
  what `POST /api/pages/:id/publish` stores and serves at `/sites/:slug`. The
  QG5 E2E drives the editor, opens preview, and asserts the grid is 3 columns on
  desktop and 1 on mobile inside the real rendered frame.
- **Performance-by-construction.** Output is a single self-contained HTML file
  with inlined critical CSS (no blocking stylesheet request), `loading="lazy"`
  images, semantic tags, `lang`, alt-text validation, and full meta/JSON-LD —
  aimed at the Lighthouse targets. (Running Lighthouse itself needs a hosted URL
  and is out of scope for the local gate.)
- **Deployment** is abstracted behind a `Deployer` interface
  ([pipeline.ts](packages/renderer/src/pipeline.ts)); the default is a pure
  no-op that reports the file set. Vercel/Netlify adapters + custom domains/SSL
  and cache invalidation are env-configured deployment concerns, deferred.

### Deferred within Phase 5

- Live Lighthouse/TTFB/LCP measurement (needs a deployed URL).
- Vercel/Netlify deploy adapters, custom domain + SSL provisioning, and CDN
  cache invalidation — the build pipeline and `Deployer` seam are in place.

## Phase 6 quality gate (QG6) — status ✅ PASSED

| Gate                                    | Result                                            |
| --------------------------------------- | ------------------------------------------------- |
| Tokens + theme system                   | ✅ `tokens.test.ts` (8)                            |
| Animation system + timing               | ✅ `animation.test.ts` (6)                         |
| Component registry (renders 34)         | ✅ `registry.test.ts` (3)                          |
| Editor render / tokens / theme / anim   | ✅ `componentLibrary.test.tsx` (4)                 |
| Visual regression (gallery, light+dark) | ✅ `gallery.spec.ts` (2) — all 34 components       |
| Lint / typecheck (all 4 packages)       | ✅ 0 errors                                        |

### Architecture

- **One registry, two renderers.** `COMPONENT_REGISTRY`
  ([registry.ts](packages/core/src/components/registry.ts)) is the single source
  of truth: each component declares its category, defaults, editable fields, and
  a `describe()` that returns a framework-agnostic `VNode`. The editor renders it
  to React and the publisher serializes it to HTML — so a new component is added
  in exactly one place. Container types render children (with drop slots); the
  four Phase 1 leaves keep bespoke interactive rendering.
- **Design tokens** ([tokens/index.ts](packages/core/src/tokens/index.ts)):
  styles reference `$colors.primary`; the resolver rewrites refs to
  `var(--colors-primary)` and the active theme's tokens are emitted as `:root`
  variables, so switching preset/mode (Topbar) restyles everything live.
- **Animations** ([animation/index.ts](packages/core/src/animation/index.ts)):
  presets compile to `@keyframes` + resolved `animation-*` properties with
  per-index stagger — no runtime JS needed for on-load animations.

### Deferred within Phase 6

- A full custom-token editor UI (preset + light/dark switching ships; per-token
  editing is API/registry-ready but not surfaced) and Google-Fonts/variable-font
  management UI (upload already exists via the Phase 4 asset API).
- Interactive runtime behavior for Modal/Tabs/Accordion/Toast/Tooltip — these
  render as faithful static structures (Tabs shows the first panel, Accordion
  uses native `<details>`, Tooltip uses CSS `:hover`); wiring stateful behavior
  is a later enhancement.

## Phase 7 quality gate (QG7) — status ✅ PASSED

| Gate                                     | Result                                              |
| ---------------------------------------- | --------------------------------------------------- |
| Plugin / data / forms / analytics engine | ✅ `core/phase7.test.ts` (11)                        |
| Renderer data-bind / form / nav / GA4    | ✅ `renderer/phase7.test.ts` (6)                     |
| Editor plugins + multi-page              | ✅ `web/phase7.test.tsx` (5)                         |
| E2E multi-page                           | ✅ `multipage.spec.ts` (1)                           |
| Security: XSS in dynamic content         | ✅ escaped via the VNode/`escapeHtml` pipeline       |
| Security: form validation + honeypot     | ✅ `validateForm` + hidden honeypot field           |
| Lint / typecheck (all 4 packages)        | ✅ 0 errors                                          |

### Architecture

- **Plugins are first-class components.** A `PluginRegistry`
  ([plugins/index.ts](packages/core/src/plugins/index.ts)) collects plugin
  `ComponentDefinition`s and lifecycle hooks; `lookupSpec` resolves built-ins
  then plugins, so plugin components appear in the sidebar and render through the
  exact same escaped VNode pipeline — a plugin can only describe structure, never
  inject raw HTML (the data-level half of the sandbox model; iframe isolation of
  plugin *code* is the deferred runtime half).
- **Dynamic data** ([data/index.ts](packages/core/src/data/index.ts)): CMS
  collections + `{{path}}` templates + `showIf` conditionals + `repeat` lists,
  all resolved at render into escaped output.
- **Multi-page**: the store keeps a document per page and swaps on switch; the
  renderer's `generateNav` auto-links every page.
- **Forms** ([forms/index.ts](packages/core/src/forms/index.ts)): shared
  `validateForm` (required/email/length/number/pattern) + honeypot; the `Form`
  component renders a `<form>` with the hidden honeypot and submission config.

### Deferred within Phase 7

- Iframe sandbox for plugin *code* execution, hot-reload, and a plugin
  marketplace UI (the registry, hooks, and data-level isolation ship).
- CMS authoring UI, REST-endpoint binding UI, page templates + transitions, and
  the analytics dashboard (the underlying engines + render output ship and are
  tested).
```
