# web-builder

A production-grade, drag-and-drop website builder — a Webflow/Framer-style visual
editor with a static-site publisher, a cloud backend, a component/theme system,
and a plugin + dynamic-data layer. Built as a **pnpm + Turborepo monorepo** in
seven phases, each gated by a mandatory quality bar (tests, types, lint,
coverage, visual regression).

**Status:** Phases 1–7 complete, plus a round of post-7 editor-UX work (no-code
custom components, confirm/toast feedback, collapsible panels — see
[Since Phase 7](#since-phase-7--editor-ux-additions)). All quality gates pass.

| Metric | Value |
| ------ | ----- |
| Unit tests | **201 passing** — core 28, renderer 27, api 32, web 114 |
| E2E tests (Playwright) | **15 passing** across 7 specs |
| TypeScript | 0 errors, all 4 packages `strict` + `noUncheckedIndexedAccess` |
| ESLint | 0 errors / 0 warnings (`strictTypeChecked` + `stylisticTypeChecked`) |
| Editor bundle | ~95 KB JS + ~3 KB CSS (gzipped) |
| Components | 36 built-in across 7 categories, plus unlimited user-created custom components |

> Note: the original spec named the monorepo root `builder/`, but that directory
> was already occupied by an unrelated GrapesJS project, so this monorepo lives
> in `web-builder/` instead.

---

## Table of contents

- [What it does](#what-it-does)
- [Tech stack](#tech-stack)
- [Repository layout](#repository-layout)
- [Getting started](#getting-started)
- [Commands](#commands)
- [Environment variables](#environment-variables)
- [Core concepts](#core-concepts)
- [Component library](#component-library)
- [Since Phase 7 — editor UX additions](#since-phase-7--editor-ux-additions)
- [API reference](#api-reference)
- [Testing & quality gates](#testing--quality-gates)
- [Per-phase quality gates](#per-phase-quality-gates)
- [Roadmap / deferred work](#roadmap--deferred-work)

---

## What it does

- **Phase 1 — MVP Editor.** Drag-and-drop canvas with drop-at-index, five core
  components, a live property panel, localStorage persistence, and JSON
  import/export.
- **Phase 2 — Layout Engine.** Flexbox & CSS-grid controls, a responsive
  breakpoint model (desktop base + tablet/mobile overrides) with mobile-first CSS
  generation, four-side spacing, alignment, semantic container tags, and a nested
  layers tree.
- **Phase 3 — History & UX.** Command-pattern undo/redo with batching and a
  50-step limit, copy/cut/paste (cross-tab, validated) + duplicate, multi-select
  (Cmd/Shift-click, select-all), a full keyboard-shortcut layer, and a layers
  tree with collapse/expand + visibility/lock toggles.
- **Phase 4 — Backend & Auth.** A Fastify + Drizzle API over Postgres (pglite),
  Lucia-style session cookies with GitHub/Google OAuth, Zod-validated REST routes
  for projects/pages/assets/members, multipart asset upload with type/size
  validation, CSRF + rate limiting + helmet, role-based team sharing, and a
  client-side cloud auto-save controller (debounced, last-write-wins).
- **Phase 5 — Preview & Publish.** A static-site generator that walks the tree to
  semantic HTML with inlined critical CSS, mobile-first media queries, CDN asset
  rewriting, and full SEO (meta/OG, canonical, JSON-LD, sitemap, robots); a
  `BuildPipeline`; API publish + public serving + temp-token preview; and an
  in-editor preview mode (a device-framed iframe of the real rendered output).
- **Phase 6 — Components & Themes.** A 35-component library driven by one shared
  registry + `VNode` description consumed by both the editor and the renderer; a
  design-token engine (`$colors.x` → CSS variables); a theme system (light/dark +
  Modern/Minimal/Bold/Elegant presets) with live switching; and an animation
  system emitting real `@keyframes`.
- **Phase 7 — Advanced Features.** A plugin system (registry + lifecycle hooks),
  dynamic data binding (CMS collections, `{{templates}}`, repeat lists,
  conditionals), multi-page sites (per-page documents + auto nav links), a form
  builder (validation + honeypot), and GA4 analytics injection.

---

## Tech stack

| Layer | Technology | Version |
| ----- | ---------- | ------- |
| Language | TypeScript (`strict`, `noUncheckedIndexedAccess`) | 5.x |
| Editor UI | React | 18.3 |
| Editor build | Vite | 5.x |
| Styling (editor chrome) | Tailwind CSS | 3.x |
| State | Zustand | 4.x |
| Drag & drop | @dnd-kit/core + sortable | 6.x / 8.x |
| API server | Fastify | 5.x |
| ORM | Drizzle ORM | 0.45 |
| Database | pglite (in-process Postgres, WASM) | 0.5 |
| Validation | Zod | 3.x |
| Auth | Lucia-style sessions (implemented over Drizzle) | — |
| Unit testing | Vitest + React Testing Library | 1.6 / 16 |
| E2E / visual | Playwright (Chromium) | 1.x |
| Monorepo | pnpm workspaces + Turborepo | pnpm 10, turbo 2 |
| Runtime | Node.js | 22.x |

There are **no external service dependencies to run or test** — pglite provides a
real Postgres in-process, so the API boots and its whole test suite runs with no
database server, no fixtures, and no network.

---

## Repository layout

```
web-builder/
├── apps/
│   ├── web/                      # Vite + React editor
│   │   ├── e2e/                  # Playwright specs + snapshots + gallery fixture
│   │   └── src/
│   │       ├── api/              # typed API client + debounced CloudSaver
│   │       ├── components/       # Canvas, Sidebar, PropertyPanel/Controls,
│   │       │                     #   ComponentRenderer, EditorWrapper, DropSlot,
│   │       │                     #   ComponentTree, Topbar, PreviewCanvas,
│   │       │                     #   ThemeStyle, PageManager, AddCustomComponentMenu,
│   │       │                     #   ConfirmDialog, ToastHost, CollapseToggle
│   │       ├── hooks/            # useAutosave, useKeyboardShortcuts,
│   │       │                     #   useBackendBootstrap, useConfirm
│   │       ├── plugins/          # editor plugin registry singleton
│   │       ├── stores/           # Zustand editor store (document + history + pages
│   │       │                     #   + custom components), toastStore
│   │       ├── utils/            # tree ops, history, clipboard(+IO), dnd, strings,
│   │       │                     #   customComponentDefinition
│   │       └── __tests__/        # Vitest suites + setup
│   └── api/                      # Fastify backend
│       └── src/
│           ├── auth/             # session.ts, users.ts, oauth.ts
│           ├── db/               # schema.ts (Drizzle) + client.ts (pglite + DDL)
│           ├── lib/              # validation.ts (Zod), storage.ts (assets)
│           ├── middleware/       # guards.ts (requireAuth, authorizeProject)
│           ├── routes/           # auth, projects, pages, assets, members, publish,
│           │                     #   customComponents
│           ├── app.ts            # Fastify factory (helmet, cookie, rate-limit, CSRF)
│           ├── server.ts         # production entry (file-backed pglite)
│           └── __tests__/        # api, security, publish, customComponents, units + harness
└── packages/
    ├── core/                     # framework-agnostic shared engine
    │   └── src/
    │       ├── types/            # ComponentNode, BuilderDocument, StyleMap, …
    │       ├── schemas/          # Zod document validators
    │       ├── constants/        # component types, breakpoints, presets
    │       ├── responsive/       # resolveStyles + mobile-first CSS generation
    │       ├── tokens/           # design tokens + theme presets + resolver
    │       ├── animation/        # keyframes + animation property resolver
    │       ├── components/       # registry.ts, vnode.ts, baseCss.ts
    │       ├── plugins/          # PluginRegistry + lookupSpec
    │       ├── data/             # CMS store, bindings, templates, conditionals
    │       ├── forms/            # validateField / validateForm + honeypot
    │       └── analytics/        # GA4 snippet + event tracking
    └── renderer/                 # static HTML/CSS/SEO generator
        └── src/                  # html, css, seo, nav, page, pipeline,
                                   #   staticExport (multi-file project export), types
```

### Package responsibilities

| Package | Role | Depends on |
| ------- | ---- | ---------- |
| `@builder/core` | All shared logic: types, schemas, the component registry, responsive/token/animation/plugin/data/form/analytics engines. Framework-agnostic, no React. | zod |
| `@builder/renderer` | Turns a document into a standalone HTML page (build pipeline, SEO, nav). | core |
| `@builder/web` | The Vite/React editor. | core, renderer |
| `@builder/api` | The Fastify backend (auth, CRUD, assets, publish). | core, renderer |

---

## Getting started

Prerequisites: **Node 22+** and **pnpm 10+**.

```bash
git clone <this-repo> && cd web-builder
pnpm install                      # installs all workspaces
pnpm --filter @builder/web dev    # editor at http://localhost:5173
```

Run the backend (optional — the editor works standalone with localStorage):

```bash
pnpm --filter @builder/api dev    # API at http://localhost:3001 (file-backed pglite)
```

First run of Playwright needs the browser once:

```bash
pnpm --filter @builder/web exec playwright install chromium
```

---

## Commands

Root (Turborepo fans out to every package):

```bash
pnpm dev          # run dev tasks
pnpm build        # build all packages
pnpm test         # run all test tasks
pnpm lint         # eslint . (flat config, whole workspace)
pnpm typecheck    # tsc --noEmit per package
```

Per package:

```bash
# Editor (apps/web)
pnpm --filter @builder/web dev         # Vite dev server
pnpm --filter @builder/web build       # tsc -b && vite build
pnpm --filter @builder/web test        # Vitest unit tests
pnpm --filter @builder/web coverage    # Vitest + v8 coverage
pnpm --filter @builder/web e2e         # Playwright (boots the dev server on :5199)
pnpm --filter @builder/web typecheck

# API (apps/api)
pnpm --filter @builder/api dev         # tsx watch server.ts
pnpm --filter @builder/api start       # run server.ts
pnpm --filter @builder/api test        # Vitest (in-memory pglite via app.inject)
pnpm --filter @builder/api coverage

# Shared packages
pnpm --filter @builder/core test
pnpm --filter @builder/renderer test
```

Update Playwright snapshots after intentional visual changes:

```bash
pnpm --filter @builder/web exec playwright test visual gallery --update-snapshots
```

---

## Environment variables

All are optional; the API runs with sane defaults out of the box.

| Variable | Default | Purpose |
| -------- | ------- | ------- |
| `PORT` | `3001` | API listen port |
| `HOST` | `0.0.0.0` | API listen host |
| `PGLITE_DIR` | `./.data/pg` | Persistent pglite data directory |
| `NODE_ENV` | — | `production` enables Secure cookies + CSP |
| `RATE_LIMIT_MAX` | `100` | Requests/min per IP |
| `ASSET_DIR` | `./uploads` | Where uploaded assets are written |
| `PUBLIC_SITE_URL` | — | Absolute site origin for canonical URLs / sitemap |
| `ASSET_BASE_URL` | — | CDN origin prepended to `/uploads/...` on publish |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` / `GITHUB_REDIRECT_URI` | — | GitHub OAuth |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` / `GOOGLE_REDIRECT_URI` | — | Google OAuth |

For production Postgres, swap the pglite driver in
[`apps/api/src/db/client.ts`](apps/api/src/db/client.ts) for `postgres-js` and
point it at `DATABASE_URL`; the schema DDL and Drizzle queries are unchanged.

---

## Core concepts

### Document model

A page is a **normalized document**: a flat `Record<id, ComponentNode>` plus an
ordered `rootIds` array. Parent/child links are by reference (`parentId` /
`childIds`), so any node is looked up, moved, or updated in O(1) without walking a
nested tree.

```ts
interface ComponentNode {
  id: string;                 // uuid v4
  type: ComponentType;        // 'Container' | 'Heading' | … (35 types)
  props: Record<string, unknown>;
  styles: StyleMap;           // base (desktop) inline styles
  responsive?: { tablet?: StyleMap; mobile?: StyleMap };  // overrides
  parentId: string | null;    // null = canvas root
  childIds: string[];
  order: number;
}
```

Every mutation is a **pure function** (`addNode`, `moveNode`, `updateNode`,
`removeNode`, `setNodeStyles` in [`utils/tree.ts`](apps/web/src/utils/tree.ts));
the Zustand store is a thin wrapper that routes them through one `commit` helper
for undo/redo. Anything crossing a trust boundary (localStorage, JSON import) is
validated with a Zod schema (`safeParseDocument`) first.

### Responsive model

The base `styles` is the **desktop** layer; `responsive.tablet`/`responsive.mobile`
hold overrides. `resolveStyles(node, breakpoint)` cascades so smaller breakpoints
inherit larger ones (`mobile ← tablet ← desktop`). `generateComponentCss` emits
**mobile-first** CSS: the base rule is the mobile-resolved styles, with
`min-width: 768px`/`1440px` media queries carrying only what changes.

### One registry, two renderers

`COMPONENT_REGISTRY` ([`components/registry.ts`](packages/core/src/components/registry.ts))
is the single source of truth for every component: category, sidebar metadata,
default props/styles, editable fields, and a `describe()` returning a
framework-agnostic `VNode`. The editor renders it to React; the publisher
serializes it to HTML. Adding a component is a one-place change. Plugin components
plug into the same lookup (`lookupSpec`) and pipeline, so they can only describe
escaped structure — never inject raw HTML.

### Design tokens & themes

Styles may reference tokens as `$colors.primary`; the resolver rewrites refs to
`var(--colors-primary)`, and the active theme's tokens are emitted as `:root`
variables. Switching preset/mode rewrites those variables, restyling everything
live with no re-render of component styles.

### Publish pipeline

`renderPage(page, opts)` produces a single self-contained HTML document with
inlined critical CSS (no blocking stylesheet), token variables, keyframes,
`loading="lazy"` images, full SEO tags + JSON-LD, and optional GA4. The
`BuildPipeline` ([`renderer/src/pipeline.ts`](packages/renderer/src/pipeline.ts))
adds `validate → optimizeAssets → generateHTML/CSS → buildSite → deploy`, with
deployment abstracted behind a pluggable `Deployer`.

---

## Component library

36 built-in components across 7 categories. Container types (bold) accept
children; everything else is a leaf described by a shared `VNode`.

| Category | Components |
| -------- | --------- |
| Layout | **Container**, **Grid**, **Flex**, **Hero**, Divider, Spacer |
| Typography | Heading, Text, Paragraph, Quote, List |
| Media | Image, Video, Icon, Avatar |
| Forms | **Form**, Input, Textarea, Select, Checkbox, Radio, Button |
| Navigation | **Navbar**, Link, Breadcrumb, Pagination |
| Data | **Card**, Table, Badge, Progress, Accordion, Tabs |
| Feedback | Alert, Toast, Modal, Tooltip |

Modal/Tabs/Accordion/Toast/Tooltip currently render as faithful **static
structures** (e.g. Accordion uses native `<details>`, Tabs shows the first panel,
Tooltip uses CSS `:hover`); stateful runtime behavior is a later enhancement.

An 8th category, **Custom**, holds no built-ins — it's where user-created
[custom components](#since-phase-7--editor-ux-additions) appear in the sidebar.

---

## Since Phase 7 — editor UX additions

A follow-up round of editor-UX work, built and tested the same way as the
phases above (unit-tested, typed, linted) but not run through the formal
per-phase gate ceremony below — so it's called out separately rather than
folded into "Phase 7."

**No-code custom components.** Anyone using the editor — no code required —
can turn part of their page into a reusable block:

- **Save selection as component**, capturing the selected node and its
  children, or **start blank** from a Row/Column/Grid/Empty starter layout.
- Saved components are persisted server-side (a new `custom_components` table,
  scoped to a project) and show up in a dedicated **Custom** tab in the
  sidebar, right alongside a **Default** tab holding the built-in library.
- **Edit** a saved component to rename it, change its sidebar icon, or
  **replace its saved content** with whatever's currently selected on the
  canvas — without deleting and recreating it.
- Dropping a custom component clones its saved subtree with fresh ids (the
  same mechanism as copy/paste), so nesting and styles carry over exactly.

Implementation-wise, a custom component is just a plugin-contributed
`ComponentSpec` (category `'Custom'`) registered at runtime under a
`custom/{id}` type — it flows through the exact same drag-and-drop, sidebar,
and rendering pipeline as every built-in, with zero special-casing beyond
resolving its saved subtree at drop time.

**Confirm + feedback everywhere destructive.** Every delete and edit action —
custom components, canvas components (via the property panel), and page
deletion (via the top bar) — now asks "are you sure?" through a shared modal
(`useConfirm`/`ConfirmDialog`) before mutating anything, and reports success or
failure via an auto-dismissing toast (`toastStore`/`ToastHost`) for the
actions that hit the network (saving/deleting a custom component).

**Collapsible side panels.** Both the component palette (left) and the
property panel (right) can be collapsed to a slim rail via a chevron toggle,
freeing up canvas width, and expanded back with one click. Collapse state is
local UI state (not persisted) via `CollapseToggle`.

**Deterministic multi-file code export.** The Topbar's **Export Code** button
generates a conventional static-site project — `index.html` (+ one HTML file
per additional page), `css/main.css` + `css/components.css` +
`css/responsive.css`, a minimal `js/main.js` + `js/utils.js`, and a `README.md`
— zipped client-side (`utils/zip.ts`, a dependency-free STORE writer) and
downloaded directly in the browser. It's built on
[`generateStaticExport`](packages/renderer/src/staticExport.ts), which reuses
the exact same HTML/CSS engine as `renderPage` (the single-file output behind
`/publish`), just split across files instead of inlined. There's no AI/LLM
involved and no backend round-trip — it runs entirely offline against the
editor's in-memory document, so it works with no API key and no network call.

**Editor-wide dark mode.** The Topbar's light/dark toggle (`themeMode`) now
drives the editor's own UI chrome, not just the design tokens used for
preview/export. Tailwind is configured with `darkMode: 'class'`; toggling
flips a `dark` class on `<html>` (`App.tsx`), and every chrome
surface — Sidebar, PropertyPanel, Canvas, Topbar, ComponentTree, dialogs,
menus — carries matching `dark:` variants. The canvas artboard's background
and grid lines are wired to the active theme's `--colors-background`/
`--colors-border` CSS variables (the same ones `ThemeStyle` injects at
`:root`), so the page being designed visually darkens along with the rest of
the app instead of staying fixed white.

---

## API reference

All routes are JSON. Mutating requests require a session cookie **and** a CSRF
token (`GET /api/auth/csrf` → send the value back in the `x-csrf-token` header).
Rate limited to 100 req/min/IP. Errors: `401` unauthenticated, `403` forbidden /
CSRF, `404` not found / not a member, `400` invalid body, `429` rate limited.

| Method | Path | Auth | Purpose |
| ------ | ---- | ---- | ------- |
| GET | `/health` | — | Liveness |
| GET | `/api/auth/csrf` | — | Issue CSRF double-submit token |
| POST | `/api/auth/login/dev` | — | Dev credential login (disabled in prod) |
| POST | `/api/auth/logout` | session | End session |
| GET | `/api/auth/me` | session | Current user |
| GET | `/api/auth/:provider` | — | Start GitHub/Google OAuth |
| GET | `/api/auth/:provider/callback` | — | OAuth callback → session |
| GET | `/api/projects` | session | List owned + shared projects |
| POST | `/api/projects` | session | Create project |
| GET | `/api/projects/:id` | member | Get project |
| PUT | `/api/projects/:id` | editor | Update project |
| DELETE | `/api/projects/:id` | owner | Delete project |
| GET | `/api/projects/:id/pages` | member | List pages |
| POST | `/api/projects/:id/pages` | editor | Create page |
| GET | `/api/pages/:id` | member | Get page (with components) |
| PUT | `/api/pages/:id` | editor | Save page (last-write-wins) |
| DELETE | `/api/pages/:id` | editor | Delete page |
| GET | `/api/projects/:id/custom-components` | member | List a project's custom components |
| POST | `/api/projects/:id/custom-components` | editor | Save a new custom component (name, icon, subtree) |
| PUT | `/api/custom-components/:id` | editor | Rename, re-icon, or replace a custom component's content |
| DELETE | `/api/custom-components/:id` | editor | Delete a custom component |
| POST | `/api/assets/upload` | editor | Multipart upload (type/size validated) |
| GET | `/api/assets/:id` | member | Get asset metadata |
| DELETE | `/api/assets/:id` | editor | Delete asset |
| GET | `/api/projects/:id/members` | member | List members |
| POST | `/api/projects/:id/members` | owner | Invite by email + role |
| DELETE | `/api/projects/:id/members/:userId` | owner | Remove member |
| POST | `/api/pages/:id/publish` | editor | Render + store static site |
| POST | `/api/pages/:id/preview-token` | editor | Mint a temporary preview token |
| GET | `/sites/:slug` | public | Serve a published site |
| GET | `/preview/:token` | public | Serve a live token preview |

Roles: **owner** (project creator, full control incl. delete + member management),
**editor** (read/write pages & assets), **viewer** (read-only). The project owner
always has full access; other users are authorized via `project_members`.

---

## Testing & quality gates

Every phase must pass a mandatory gate before the next begins: all tests green,
`tsc` zero errors, ESLint zero errors, coverage ≥ 80% on new code, and (from
Phase 2) visual-regression snapshots.

| Suite | Location | Count |
| ----- | -------- | ----- |
| Core unit | `packages/core/src/__tests__` | 28 |
| Renderer unit | `packages/renderer/src/__tests__` | 27 |
| API (unit + integration + security) | `apps/api/src/__tests__` | 32 |
| Editor unit | `apps/web/src/__tests__` | 114 |
| E2E + visual (Playwright) | `apps/web/e2e` | 15 |

Coverage (statements): editor ~90%, API ~87%. E2E drag interactions use real
pointer events (not `page.dragAndDrop`, which @dnd-kit ignores) and run with one
retry to absorb rare pointer-contention flakes under parallel workers.

Run the full gate:

```bash
pnpm lint
pnpm typecheck
pnpm test                                   # or: turbo run test
pnpm --filter @builder/web e2e
```

---

## Per-phase quality gates

### QG1 — MVP Editor ✅

| Gate | Result |
| ---- | ------ |
| Unit (Vitest) | ✅ core CRUD/render/persistence |
| E2E | ✅ `mvp.spec.ts` (build page, persist on refresh) |
| ESLint `strictTypeChecked` | ✅ 0 errors |
| TypeScript `strict` | ✅ 0 errors (`noUncheckedIndexedAccess`) |
| Coverage ≥ 80% | ✅ |
| Bundle < 200 KB gzip | ✅ |

**Drop-at-index** is implemented via thin `DropSlot` droppables interleaved
between children, showing a placeholder line at the exact insertion point; the
container body still catches drops on padding/gaps.

### QG2 — Layout Engine ✅

| Gate | Result |
| ---- | ------ |
| Layout functional tests | ✅ `layout.test.tsx` |
| Responsive values | ✅ `responsive.test.ts` |
| E2E responsive build | ✅ `responsive.spec.ts` |
| Visual regression (per breakpoint) | ✅ `visual.spec.ts` (desktop/tablet/mobile) |
| Performance (50-component resolve < 50 ms) | ✅ `performance.test.ts` |

### QG3 — History & UX ✅

| Gate | Result |
| ---- | ------ |
| History | ✅ `history.test.ts` |
| Clipboard + Duplicate | ✅ `clipboard.test.ts` |
| Selection | ✅ `selection.test.ts` |
| Keyboard / accessibility | ✅ `shortcuts.test.tsx` |
| E2E full workflow | ✅ `workflow.spec.ts` |

Undo/redo is the command pattern over immutable snapshots (`past`/`present`/
`future`) with `beginBatch`/`endBatch` coalescing and a 50-step cap. Clipboard
regenerates every id on paste; `clipboardIO` mirrors to localStorage for cross-tab
paste. Toolbar/tree controls carry ARIA; the layers tree uses `role="tree"`.

### QG4 — Backend & Auth ✅

| Gate | Result |
| ---- | ------ |
| API (auth, CRUD, assets, full journey) | ✅ `api.test.ts` |
| Security (SQLi, XSS, CSRF, rate limit) | ✅ `security.test.ts` |
| Unit (OAuth, storage, slug) | ✅ `units.test.ts` |
| Publish routes | ✅ `publish.test.ts` |
| Authorization (owner/editor/viewer + isolation) | ✅ |

Sessions store only the SHA-256 hash of an HTTP-only token. Drizzle
parameterizes all queries (SQLi-safe); helmet `nosniff` + JSON responses keep
payloads inert; CSRF is a double-submit cookie.

### QG5 — Preview & Publish ✅

| Gate | Result |
| ---- | ------ |
| Renderer (HTML/CSS/SEO/pipeline) | ✅ `renderer.test.ts` |
| Publish API + preview token | ✅ `publish.test.ts` |
| Preview mode | ✅ `preview.test.tsx` |
| E2E publish workflow (real-browser responsive) | ✅ `publish.spec.ts` |

The in-editor preview iframe renders the exact same output as `publish`, so the
E2E asserts the published grid is 3 columns on desktop and 1 on mobile in a real
browser.

### QG6 — Components & Themes ✅

| Gate | Result |
| ---- | ------ |
| Tokens + theme | ✅ `tokens.test.ts` |
| Animation + timing | ✅ `animation.test.ts` |
| Registry renders all components | ✅ `registry.test.ts` |
| Editor render / tokens / theme / anim | ✅ `componentLibrary.test.tsx` |
| Visual regression (gallery, light + dark) | ✅ `gallery.spec.ts` (all components) |

### QG7 — Advanced Features ✅

| Gate | Result |
| ---- | ------ |
| Plugin / data / forms / analytics engines | ✅ `core/phase7.test.ts` |
| Renderer data-bind / form / nav / GA4 | ✅ `renderer/phase7.test.ts` |
| Editor plugins + multi-page | ✅ `web/phase7.test.tsx` |
| E2E multi-page | ✅ `multipage.spec.ts` |
| Security: XSS in dynamic content | ✅ escaped via the VNode/`escapeHtml` pipeline |
| Security: form validation + honeypot | ✅ `validateForm` + hidden honeypot |

Plugins contribute components + lifecycle hooks; `lookupSpec` resolves built-ins
then plugins. Dynamic data resolves CMS `{{templates}}`, `showIf` conditionals,
and `repeat` lists into escaped output. Multi-page keeps a document per page and
`generateNav` auto-links them.

---

## Roadmap / deferred work

Consciously out of scope so far, with the enabling architecture already in place:

- **Editing UX:** drag-to-resize spacing on component edges, marquee/box-select,
  tree drag-to-reorder (reordering works today via canvas drop-at-index).
- **Backend:** live GitHub/Google OAuth needs provider secrets (flow + callback
  are implemented and unit-tested); `sharp` WebP/AVIF transcoding + thumbnails;
  the asset-library, profile, and CMS-authoring UIs; real-time WebSocket
  collaboration + activity log.
- **Publish:** Vercel/Netlify deploy adapters, custom domains + SSL, CDN cache
  invalidation (the `Deployer` seam + build pipeline are in place); live
  Lighthouse/TTFB/LCP measurement (needs a hosted URL).
- **Components/themes:** a full custom-token editor UI (preset + light/dark
  switching ships), Google-Fonts/variable-font management UI, and stateful runtime
  behavior for Modal/Tabs/Accordion/Toast/Tooltip.
- **Plugins:** iframe sandbox for plugin *code* execution, hot-reload, and a
  plugin marketplace UI (the registry, hooks, and data-level escaping ship).
