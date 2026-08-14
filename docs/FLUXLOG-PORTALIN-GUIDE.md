# FluxLog Portalin — Guide

FluxLog **Portalin** is the multi-framework SDK testing harness for the FluxLog
JavaScript telemetry SDK. Every framework sandbox loads the same CDN bundle
(`/sdk/monitor.global.js`) and a shared test-kit overlay (`/sdk/test-kit.js`) to
trigger diagnostics, stress the queue, and verify end-to-end ingestion into the
FluxLog monitoring portal (ClickHouse + dashboard).

This guide explains the harness architecture, every endpoint, the four sandboxes,
the test-kit overlay, the build/sync workflow, and how to verify an SDK change
end-to-end.

---

## 1. Overview & purpose

Portalin exists to answer one question: **does the FluxLog SDK behave correctly in
the browser and deliver correct telemetry to the portal?**

It runs on port `4001` and lets you:

- Verify automatic collectors (errors, unhandled rejections, network, navigation,
  clicks, performance freezes, memory) across **vanilla JS, React, Vue 3 and
  Angular 18**.
- Exercise SDK resilience features (retry/backoff against a mock ingest that can
  fail, FIFO eviction with a 2100-event storm, `beforeSend` filtering).
- Verify privacy/masking behavior (password/card inputs, `data-fluxlog-mask`).
- Watch every event live in a drawer and manually flush the queue.

The harness is intentionally **not** a production service — it is a local
diagnostic tool.

---

## 2. Repository layout

```
fluxlog-portalin/
├── server/index.ts            # Bun static server (port 4001) + mock endpoints
├── public/                    # What port 4001 serves (committed build output)
│   ├── index.html             # Hub page linking to every framework sandbox
│   ├── sdk/monitor.global.js  # FluxLog browser IIFE bundle (synced from fluxlog-sdk)
│   ├── sdk/test-kit.js        # Shared overlay: config, triggers, live logs
│   └── <framework>/           # Built static output per framework app
├── apps/
│   ├── vanilla/               # No build — served directly from public/vanilla
│   ├── react/                 # Vite + React (@fluxlog/react FluxLogErrorBoundary)
│   ├── vue/                   # Vite + Vue (@fluxlog/vue createFluxLog plugin)
│   └── angular/               # Angular 18 (@fluxlog/angular provideFluxLog ErrorHandler)
├── scripts/
│   ├── sync-sdk.ps1           # Copy the SDK bundle from fluxlog-sdk dist
│   └── build-all.ps1          # Build all framework apps into public/
└── docs/                      # This guide + the code review
```

### Ports

| Port | Service |
| ---- | ------- |
| 4000 | FluxLog monitoring portal (ingest + dashboard) — already running |
| 4001 | This harness: hub + framework sandboxes + mock endpoints |

---

## 3. Architecture & data flow

```
                    ┌──────────────── port 4001 (harness) ────────────────┐
                    │                                                     │
 /  (hub) ──► /react /vue /angular /vanilla (sandbox index.html)          │
                    │   loads (in order):                                  │
                    │   1. /sdk/monitor.global.js   (SDK IIFE → window.MonitorSDK)
                    │   2. window.FluxLogFramework  ("React" / "Vue" / …)
                    │   3. /sdk/test-kit.js         (overlay drawer)
                    │                │                                     │
                    │  app code + adapters (React boundary, Vue errorHandler,
                    │  Angular ErrorHandler) bridge to the shared CDN instance
                    │                │                                     │
                    │  test-kit triggers (errors, fetch/XHR, freeze, storm,
                    │  beforeSend, mock-fail) → SDK collectors → queue     │
                    │                │                                     │
                    │  SDK flush → POST {host}/api/v1/monitoring/sync      │
                    │    host = :4000 (real portal) OR :4001 (mock, when   │
                    │    "Force Ingestion Sync failure" is checked)        │
                    └────────────────────────┬─────────────────────────────┘
                                             │
                    ┌────────────────────────▼─────────────────────────────┐
                    │  port 4000 portal ingest → ClickHouse diagnostic_events│
                    │  → Overview / Diagnostic Logs / Issues                │
                    └───────────────────────────────────────────────────────┘
```

Key point: the **adapter packages** (`@fluxlog/react`, `@fluxlog/vue`,
`@fluxlog/angular`) do **not** create a second SDK. They call `getSdkOrInit()`,
which reuses the existing `window.MonitorSDK` instance (falling back to `init()`
when no instance exists). The sandbox therefore has a single SDK instance that
both the framework error hooks and the test-kit drawer share.

---

## 4. Server & mock endpoints

`server/index.ts` is a [Bun](https://bun.sh) server on port `4001` with three
responsibilities: CORS, mock endpoints, and static/SPA file serving.

### CORS

Every response carries `Access-Control-Allow-Origin: *`. `OPTIONS` preflights
return `Access-Control-Allow-Methods: GET, POST, OPTIONS` and
`Access-Control-Allow-Headers: Content-Type, x-api-key, x-project-id` — the exact
headers the SDK sends.

### Mock endpoints

| Endpoint | Behavior | What it tests |
|---|---|---|
| `GET /delay?ms=<n>` | Responds after `n` ms (default 1000) | `network_slow` (SDK threshold is 2 s, so use `?ms=2500`) |
| `GET /missing` | Returns 404 | `network_error` |
| `GET|POST /api/v1/monitoring/sync` | Returns `{ error, code }` with the `status` query param (default **500**) | SDK retry/backoff when "Force Ingestion Sync failure" is checked |
| `GET|POST /api/v1/monitoring/sync-error` | Alias of the sync mock | same |
| `GET|POST /mock-error-sync` | Alias of the sync mock | same |

The sync mock deliberately **does not** validate `x-api-key`/`x-project-id` or read
the request body — it only exists to return failure statuses and exercise the
SDK's retry scheduler.

### Static & SPA serving

- Root `/` serves `public/index.html` (the hub).
- Paths ending in `/` (or without a file extension) try `<path>/index.html`.
- Missing paths under `/react`, `/vue`, `/angular` fall back to that framework's
  `index.html` (SPA routing).
- Files are served via `Bun.file` (content-type inferred). Unknown paths → 404.

---

## 5. Framework sandboxes

Every sandbox `index.html` loads the SDK scripts **in this order**:

```html
<script src="/sdk/monitor.global.js"></script>
<script>window.FluxLogFramework = "Vue";</script>
<script src="/sdk/test-kit.js"></script>
```

### Vanilla (`/vanilla/`)

No build step. Serves `public/vanilla/index.html` directly. Relies purely on the
SDK's global listeners (`window.onerror`, fetch/XHR patches, click capture).

### React (`/react/`)

Vite + React 19. `main.tsx` mounts `<App>`; `App.tsx` renders a `BuggyCounter`
inside `<FluxLogErrorBoundary>` from `@fluxlog/react`. When the counter reaches 3
it throws a render error; the boundary intercepts it, renders the fallback, and
reports a `[React Boundary]` event with the component stack. `key={resetKey}`
lets the user reset the boundary.

### Vue (`/vue/`)

Vite + Vue 3. `main.ts` calls `app.use(createFluxLog())`, which chains
`app.config.errorHandler`. `App.vue` increments a counter; at 3 the template
accesses `(null as any).nonExistentProperty`, throwing a render error routed to
the handler → `[Vue Handler]` event with `vueInfo`.

### Angular (`/angular/`)

Angular 18 (standalone). `app.config.ts` includes `provideFluxLog()` in
`providers`, overriding the `ErrorHandler`. `app.component.ts` throws from the
click handler at count 3 → `[Angular Handler]` event.

---

## 6. Test-kit overlay reference

`/sdk/test-kit.js` injects a right-side drawer into every sandbox.

### DSN Setup

- **API Host** (default `http://localhost:4000`), **Project ID**
  (default `fluxlog-sdk-test`), **API Key** (default a hardcoded test key).
- Values persist in `localStorage` (`fluxlog_test_host` / `_project` / `_key`).
- **Apply & Initialize SDK** destroys any existing instance and re-inits with:

```js
window.MonitorSDK.init({
  host: targetHost, projectId, apiKey,
  debug: true,
  syncIntervalMs: 15000,        // fast visual validation
  networkSlowThresholdMs: 2000,
  freezeThresholdMs: 200,
  beforeSend: (event) => {      // live log + optional filter
    addLog(event.type, event)
    if (cbBeforeSend.checked && event.type === 'navigation') return null
    return event
  }
})
```

When **Force Ingestion Sync failure** is checked, `targetHost` is switched to
`window.location.origin` (the harness :4001), so the SDK's real flush URL lands on
the sync mock → 500 → retry/backoff.

### Telemetry Triggers

JS Error (thrown in a `setTimeout`), Promise Rejection, Track Event (prompt for a
name), PushState Nav, Slow Fetch (`/delay?ms=2500`), Error Fetch (`/missing`),
Slow XHR, Error XHR, Set User / Clear User, Simulate Offline (fetch to port 9999 →
`status 0`).

### Edge Case Simulators

- **Freeze UI Thread (350 ms)** — synchronous busy loop → `ui_freeze`.
- **Enable beforeSend filter** — drops `navigation` events (shows the hook).
- **Force Ingestion Sync failure** — points the SDK at the :4001 mock.
- **Trigger Event Storm (2100 events)** — writes 2100 `track` events to verify
  FIFO eviction at the 2000-event cap.

> **Note:** the SDK now rate-limits events per type (`maxEventsPerMinute`,
> default 50/min). The 2100-event storm will therefore only queue ~50 `track`
> events unless the harness raises the limit. See the code review (C1).

### PII Masking Zone

A password input, a card-number input, and a `data-fluxlog-mask` div. Clicking
them verifies the SDK emits masked click text (`***`).

### Live Captured Logs

Every event seen by `beforeSend` is rendered in the drawer. **Flush Buffer Now**
calls `MonitorSDK.flush()` and shows `{ success, totalSynced, skipped }`;
**Destroy SDK** detaches collectors.

---

## 7. Build & sync workflow

```bash
bun install                       # install workspace deps (apps/*)
powershell -File scripts/build-all.ps1   # build react/vue/angular into public/
powershell -File scripts/sync-sdk.ps1    # copy SDK bundle from fluxlog-sdk dist
bun run dev                       # http://localhost:4001/
```

- **`scripts/build-all.ps1`** builds `apps/react` and `apps/vue` with `bun`, and
  `apps/angular` with `npm`, into `public/<framework>/`.
- **`scripts/sync-sdk.ps1`** copies
  `fluxlog-sdk/packages/browser/dist/monitor.global.js` into `public/sdk/`.
  Run it after every SDK rebuild.

> **Note:** `sync-sdk.ps1` currently hardcodes absolute machine-specific paths, so
> it fails outside the original environment and the committed
> `public/sdk/monitor.global.js` may be stale. See the code review (C3).

---

## 8. End-to-end verification walkthrough

1. Start the portal (`:4000`) and this harness (`:4001`).
2. Open a sandbox (e.g. `/react/`). The drawer auto-initializes the SDK after
   500 ms against `http://localhost:4000`.
3. Click triggers (JS Error, Slow Fetch, PushState Nav) → events appear in the
   drawer's live log.
4. Network tab shows `POST http://localhost:4000/api/v1/monitoring/sync`
   returning 200 (the flush interval is 15 s in the harness).
5. In the portal dashboard, check Overview / Diagnostic Logs; `error` events
   auto-create Issues.
6. To test resilience: check **Force Ingestion Sync failure**, re-init, trigger
   events, and watch the SDK retry against `:4001/api/v1/monitoring/sync`.

---

## 9. Adding a new framework

1. Scaffold the app under `apps/<name>/` (Vite works best).
2. Set `base: '/<name>/'` and `build.outDir: '../../public/<name>'` (Angular:
   `baseHref` + `outputPath`).
3. In `index.html`, load the shared scripts in order (see §5).
4. Add the framework-idiomatic error hook using the matching adapter package
   (`@fluxlog/react`, `@fluxlog/vue`, `@fluxlog/angular`) — the adapter bridges to
   the harness's shared CDN instance.
5. Add a card to `public/index.html` linking to `/name/`.
6. Add the app to `scripts/build-all.ps1`.

---

## 10. Appendix

- **Testing the SDK locally:** build `fluxlog-sdk`, run `sync-sdk.ps1`, then use
  the harness sandboxes. For the SDK's own test suite, see the SDK guide.
- **Mock server ports:** harness `:4001`, portal `:4000`.
- **Related docs:** `docs/FLUXLOG-PORTALIN-CODE-REVIEW.md` (findings, required
  tests, and the roadmap for keeping the harness free of SDK-testing issues).
