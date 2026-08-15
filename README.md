# FluxLog Portalin

## About

FluxLog Portalin is a multi-framework testing harness for the FluxLog JavaScript telemetry SDK. It runs the same CDN bundle across Vanilla, React, Vue, and Angular sandboxes with a shared test-kit overlay for triggering diagnostics and verifying end-to-end ingestion. It exists to stress the SDK's queue and confirm events land in the FluxLog monitoring portal.

Multi-framework SDK testing harness for the FluxLog JavaScript telemetry SDK.
Every framework sandbox loads the same CDN bundle (`/sdk/monitor.global.js`) and a shared
test-kit overlay (`/sdk/test-kit.js`) to trigger diagnostics, stress the queue, and verify
end-to-end ingestion into the FluxLog monitoring portal (ClickHouse + dashboard).

## Architecture

```
fluxlog-portalin/
├── server/index.ts            # Bun static server (port 4001) + mock endpoints
├── public/                    # What port 4001 serves
│   ├── index.html             # Hub page linking to every framework sandbox
│   ├── sdk/monitor.global.js  # FluxLog browser bundle (synced from fluxlog-sdk)
│   ├── sdk/test-kit.js        # Shared overlay: config, triggers, live logs
│   └── <framework>/           # Built static output per framework app
├── apps/
│   ├── vanilla/               # No build — served directly
│   ├── react/                 # Vite + React (@fluxlog/react FluxLogErrorBoundary)
│   ├── vue/                   # Vite + Vue (@fluxlog/vue createFluxLog plugin)
│   └── angular/               # Angular 18 (@fluxlog/angular provideFluxLog ErrorHandler)
└── scripts/
    ├── sync-sdk.ps1           # Copy the SDK bundle from fluxlog-sdk dist
    └── build-all.ps1          # Build all framework apps into public/
```

## Ports

| Port | Service |
| ---- | ------- |
| 4000 | FluxLog monitoring portal (ingest + dashboard) — already running |
| 4001 | This harness: hub + framework sandboxes + mock endpoints |

## Quickstart

```bash
bun install                      # install workspace deps
powershell -File scripts/sync-sdk.ps1   # refresh SDK bundle from fluxlog-sdk (after SDK rebuilds)
bun run build:all                # build react/vue/angular into public/
bun run dev                      # http://localhost:4001/
```

Sandbox URLs: `http://localhost:4001/vanilla/`, `/react/`, `/vue/`, `/angular/`.

## Mock endpoints (server/index.ts)

- `GET /delay?ms=3000` — responds after N ms → triggers `network_slow` (threshold: 2s)
- `GET /missing` — 404 → triggers `network_error`
- `POST|GET /api/v1/monitoring/sync` (also `/api/v1/monitoring/sync-error`, `/mock-error-sync?status=500`)
  — simulates ingest failure. The test-kit "Force Ingestion Sync failure" toggle points the SDK
  host at this server so the SDK's real flush URL lands here → exercises retry/backoff.

## Test-kit overlay

Open any sandbox → right-side drawer:

- **DSN Setup** — host / projectId / apiKey (persisted in localStorage), "Apply & Initialize SDK"
- **Telemetry Triggers** — JS error, promise rejection, track, pushState nav, slow/error fetch &
  XHR, offline simulation (status 0), set/clear user
- **Edge Case Simulators** — UI thread freeze (350ms → `ui_freeze`), `beforeSend` filter,
  forced sync failure, **event storm (2100 events → FIFO eviction at 2000)**
- **PII Masking Zone** — password/card inputs + `data-fluxlog-mask` element to verify masking
- **Live Captured Logs** — every event via `beforeSend`; **Flush Buffer Now** shows sync result

Default DSN targets the portal client `FluxLog SDK Test` / `fluxlog-sdk-test` on
`http://localhost:4000`.

## Adding a new framework

1. Scaffold the app under `apps/<name>/` (Vite works best).
2. Set `base: '/<name>/'` and `build.outDir: '../../public/<name>'` (Angular: `baseHref` +
   `outputPath`).
3. In `index.html`, load the shared scripts (order matters):
   ```html
   <script src="/sdk/monitor.global.js"></script>
   <script>window.FluxLogFramework = "MyFramework";</script>
   <script src="/sdk/test-kit.js"></script>
   ```
4. Add the framework-idiomatic error hook using the matching **adapter package** (`@fluxlog/react`,
   `@fluxlog/vue`, `@fluxlog/angular`) — e.g. `<FluxLogErrorBoundary>`, `app.use(createFluxLog())`,
   or `provideFluxLog()` in `providers`. Adapters auto-bridge to the harness's shared CDN instance
   (falling back to `init()` when no instance exists).
5. Add a card to `public/index.html` linking to `/name/`.
6. Add the app to `scripts/build-all.ps1`.

## Verifying end-to-end

1. Open a sandbox, click triggers → events appear in the drawer's live log.
2. Network tab shows `POST http://localhost:4000/api/v1/monitoring/sync` returning 200.
3. Check the portal dashboard (`http://localhost:4000`, login `admin@qbhsoft.com` / `admin123`)
   → Overview / Diagnostic Logs; error events auto-create Issues.

## SDK sync

`scripts/sync-sdk.ps1` copies `fluxlog-sdk/packages/browser/dist/monitor.global.js` into
`public/sdk/`. Run it after every SDK rebuild.
