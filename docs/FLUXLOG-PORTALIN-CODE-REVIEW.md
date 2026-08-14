# FluxLog Portalin — Senior Code Review

**Review date:** 2026-08-12
**Scope:** `D:\Product\fluxlog-portalin` (server, public/static output, apps, scripts)
**Reviewer:** Senior Tech Lead review pass
**Companion document:** `docs/FLUXLOG-PORTALIN-GUIDE.md`

**Stated priority:** the harness must never produce a broken or false result while
testing the FluxLog SDK. Findings that break SDK testing or yield false telemetry
signals are flagged **TEST-IMPACT** and listed first in the roadmap.

---

## 1. Executive summary

Portalin is a small, purpose-built local test harness: a 115-line Bun server
(static + mock endpoints), four framework sandboxes, a 546-line test-kit overlay,
and two PowerShell scripts. It is well-suited to its job and the code is readable
and consistent in style.

The review found **1 high**, **6 medium** and **16 low** findings. Because this is
a local, non-production harness, no P0 issues exist. However, several findings
directly undermine the harness's stated purpose — most importantly:

1. **C1 (high, TEST-IMPACT):** the 2100-event **event storm is throttled by the
   SDK's per-type rate limit** (50/min), so the FIFO-eviction verification no
   longer reaches the 2000-event cap — a false result for a core SDK behavior.
2. **C2/C3 (medium, TEST-IMPACT):** app dependencies and `sync-sdk.ps1` use
   hardcoded absolute machine paths, so sandbox builds fail and the committed
   `public/sdk/monitor.global.js` bundle is **stale** — the sandboxes may test an
   old SDK (false results).
3. **V1 (medium):** the test-kit's live-log renderer builds `innerHTML` from
   `JSON.stringify` output, enabling a self-XSS via event content.
4. **V4 (medium):** the `/delay` endpoint has no validation or upper bound.

There are **zero automated tests** in the repo. Every code change is manual. The
test matrix in §9 lists the required suite to close that gap.

| Severity | Count | Theme |
|---|---|---|
| P0 — Critical | 0 | — |
| P1 — High | 1 | Event storm defeated by SDK rate limit (false eviction result) |
| P2 — Medium | 6 | Stale bundle / broken paths, XSS, `/delay`, deps, secrets |
| P3 — Low | 16 | Headers, CORS, tooling, code quality |

---

## 2. Scope and methodology

All source and config files were read in full:

| Area | Files |
|---|---|
| Server | `server/index.ts` |
| Test-kit overlay | `public/sdk/test-kit.js` |
| Sandbox source | `apps/react/src/*`, `apps/vue/src/*`, `apps/angular/src/app/*`, `apps/vanilla/index.html` |
| Sandbox templates | `apps/*/index.html`, `apps/react/vite.config.ts`, `apps/vue/vite.config.ts` |
| Scripts | `scripts/sync-sdk.ps1`, `scripts/build-all.ps1` |
| Manifests/config | root `package.json`, `tsconfig.json`, `.gitignore`, `apps/*/package.json`, `public/index.html` |

Dimensions checked: security & vulnerability, correctness, **test integrity
(impact on SDK testing)**, code quality, packaging/tooling, and test coverage.

### Severity legend

- **P1 — High:** breaks a documented harness capability or produces a wrong
  telemetry result for SDK testing.
- **P2 — Medium:** security-relevant or environment-breaking defect in common use.
- **P3 — Low:** hardening, hygiene, or code-quality issue.

Every finding lists **required test cases** so a future fix can be verified.

---

## 3. Findings — Security & vulnerability

### V1 [P2] Test-kit live-log renderer is an XSS sink (innerHTML + JSON.stringify)
- **Location:** `public/sdk/test-kit.js:359` (`entry.innerHTML = ... JSON.stringify(details)`).
- **Description:** `addLog(type, details)` builds `innerHTML` with the `type` and
  `JSON.stringify(details)`. `JSON.stringify` escapes double quotes but **not**
  `<`, `>`, or `&`. Event content flows into `details` from multiple
  user-controllable sources: the track-event name typed into `prompt()` (§
  test-kit.js:443), user-attached `setUser` data, error messages, and promise
  rejection reasons. A tracked name such as
  `</span><img src=x onerror=alert(1)>` therefore executes in the drawer's origin.
- **Impact on SDK testing:** a malicious/accidental input breaks or hijacks the
  drawer mid-test; event text renders incorrectly (false view of captured data).
- **Required tests:**
  - `addLog('click', { text: '</span><img src=x onerror=…>' })` → the string is
    rendered as text; `document.querySelector('#tk-logs-view img')` is null.
  - A track event named with an HTML payload → drawer shows literal text, no DOM
    node injected.
  - An error/rejection whose message contains HTML → same.
  - Fix: build the entry with `document.createElement` + `textContent`, or HTML-escape
    the interpolated values.

### V2 [P3] Static file serving — path traversal (currently mitigated, unhardened)
- **Location:** `server/index.ts:70` (`join(PUBLIC_DIR, url.pathname)`).
- **Description:** `new URL(req.url).pathname` normalizes `..` and `\` segments,
  and `Bun.file` does not percent-decode `%2e%2e`/`%2e%2e%2f`, so
  `GET /../server/index.ts` and `GET /%2e%2e%2f%2e%2e%2f…` both resolve inside
  `public/` today. This is safe **by accident of normalization**, not by explicit
  defense, and a future change (e.g., using `req.url` or `decodeURIComponent`)
  could reintroduce traversal.
- **Impact on SDK testing:** low (not currently exploitable), but a regression
  here would expose arbitrary files on the harness host.
- **Required tests:**
  - `GET /../server/index.ts` → 404 (not the server source).
  - `GET /..%2f..%2fetc/passwd`, `GET /%2e%2e/%2e%2e/package.json` → 404.
  - `GET /sdk/monitor.global.js` → 200.
  - Fix: normalize then verify `resolvedPath` starts with `PUBLIC_DIR`, and reject
    requests containing decoded `..`.

### V3 [P3] Wide-open CORS on every response
- **Location:** `server/index.ts:16-22, 33, 44, 64`.
- **Description:** All responses set `Access-Control-Allow-Origin: *`, including
  the sync mock. Combined with no api-key validation on the mock, any origin can
  POST to the harness's mock ingest. Harmless locally (nothing is stored), but it
  is a footgun if the harness is ever exposed on a network.
- **Impact on SDK testing:** none while local; a potential data-flood of the mock
  if exposed.
- **Required tests:**
  - `OPTIONS` preflight to `/api/v1/monitoring/sync` returns the documented
    allow-headers/methods.
  - Response to a cross-origin request reflects the configured origin (recommend
    `http://localhost:*` + the portal origin instead of `*`).

### V4 [P2] `/delay` has no validation or upper bound
- **Location:** `server/index.ts:26-29` (`parseInt(url.searchParams.get("ms") || "1000")`).
- **Description:** `ms` is parsed with no validation. `?ms=abc` → `NaN` →
  `setTimeout(..., NaN)` fires immediately; `?ms=-5000` fires immediately;
  `?ms=600000` holds a connection open for 10 minutes. The endpoint is used by the
  sandboxes to trigger `network_slow`, so an invalid value produces a **false
  signal** (request completes instantly → logged as a normal request, or hangs).
- **Impact on SDK testing:** an accidental bad `ms` yields an incorrect
  `network_slow`/`network_error` outcome — a false result for the network
  collector.
- **Required tests:**
  - `?ms=abc` → clamped to a valid minimum (e.g., 0) or 400.
  - `?ms=-100` → clamped to 0.
  - `?ms=999999` → clamped to the configured max (e.g., 30 000).
  - `?ms=2500` → resolves after ~2500 ms with `{ delayedMs: 2500 }`.

### V5 [P2] Secrets and default credentials in source
- **Location:** `public/sdk/test-kit.js:248` (hardcoded `apiKey`),
  `README.md:91` (portal login `admin@qbhsoft.com/admin123`).
- **Description:** A live-looking API key (`flux_live_…`) is the default in the
  overlay, and default portal credentials are documented. For a local harness this
  is expected, but the key is committed to the repo and would leak if the repo
  ever becomes public; the README creds encourage weak/known credentials.
- **Impact on SDK testing:** the committed key enables a wrong-project attribution
  if the portal project is ever rotated; otherwise none.
- **Required tests:**
  - A secrets scan (gitleaks/`rg`) over the repo finds no high-entropy
    `[a-z0-9]{32,}` values; the default key is replaced with a placeholder loaded
    from an environment variable/localStorage.
  - README references credentials only as placeholders.

### V6 [P3] External Google Fonts without SRI
- **Location:** `public/index.html:8-10`, `apps/*/index.html`,
  `public/sdk/test-kit.js:6-12`.
- **Description:** The hub, sandboxes, and the test-kit inject Google Fonts
  stylesheets with no `integrity`/`crossorigin` protection. Adds a third-party
  request per page load (privacy/consent + supply-chain surface).
- **Impact on SDK testing:** none functionally; a failed font load only affects
  cosmetics.
- **Required tests:** if changed — assert the `<link>` has `integrity` + `crossorigin`
  or fonts are self-hosted; document the trade-off.

### V7 [P3] Missing security headers on served HTML
- **Location:** `server/index.ts` (no `Content-Security-Policy`,
  `X-Content-Type-Options`, `Referrer-Policy`).
- **Description:** HTML responses have no security headers. A CSP would need
  `unsafe-inline` given the inline scripts, so the practical gain is small, but
  `X-Content-Type-Options: nosniff` and `Referrer-Policy: no-referrer` are free.
- **Impact on SDK testing:** none today.
- **Required tests:** assert the two headers on `/`, `/react/`, `/vanilla/`
  responses.

---

## 4. Findings — Test integrity (impact on SDK testing)

### C1 [P1 — TEST-IMPACT] Event storm is defeated by the SDK per-type rate limit
- **Location:** `public/sdk/test-kit.js:514-523` (storm), SDK
  `config.maxEventsPerMinute` (default 50).
- **Description:** The storm fires 2100 `MonitorSDK.track('storm_event_N', …)`
  events in a tight loop to verify FIFO eviction at the 2000-event cap. The SDK
  (since the P2 sweep) rate-limits events per type to `maxEventsPerMinute`
  (default 50/min), so only ~50 `track` events actually enter the queue. The
  "size should remain capped at 2000" check now observes ~50 → **false result**.
- **Impact on SDK testing:** the harness's core stress/eviction test no longer
  tests what it claims.
- **Required tests:**
  - Init with `maxEventsPerMinute: 1_000_000` (or a dedicated storm mode) → after
    2100 `track`s the IndexedDB count equals exactly 2000 (cap) and the oldest
    events are evicted.
  - Without raising the limit → count ≈ 50 (documents the current behavior as
    expected, not a bug).
  - Fix: raise the limit for the harness init (`test-kit.js initSDK`) or drive the
    storm through the store API.

### C2 [P2 — TEST-IMPACT] Absolute `file:` dependency paths in the sandbox apps
- **Location:** `apps/react/package.json:13`, plus the equivalent vue/angular
  manifests.
- **Description:** Adapters are declared as
  `"@fluxlog/react": "file:C:/Users/ADMIN/Desktop/QBH/fluxlog-sdk/packages/react"`.
  Absolute machine-specific paths (a) break `bun/npm install` on any other
  machine, and (b) point at the wrong location even here (the SDK lives at
  `D:\Product\fluxlog-sdk`). A clean checkout cannot build the sandboxes → the
  framework adapters cannot be tested.
- **Impact on SDK testing:** sandbox builds fail on non-original machines → the
  React/Vue/Angular adapter integrations cannot be verified.
- **Required tests:**
  - Fresh clone + `bun install` on a clean machine → all three apps resolve their
    adapters.
  - Fix: use repo-relative paths (`../../../../fluxlog-sdk/packages/react`) or a
    workspace protocol.

### C3 [P2 — TEST-IMPACT] `sync-sdk.ps1` hardcodes broken paths → stale SDK bundle
- **Location:** `scripts/sync-sdk.ps1:1-2`.
- **Description:** Both paths are hardcoded absolute paths
  (`C:\Users\ADMIN\Desktop\QBH\fluxlog-sdk\...`), which do not exist on this
  machine (the SDK is at `D:\Product\fluxlog-sdk`). The script therefore never
  copies the bundle, and the committed `public/sdk/monitor.global.js` is a stale
  build. Sandboxes load the stale SDK → **the harness tests an old SDK version**
  (false results for any recent SDK change).
- **Impact on SDK testing:** every sandbox exercises an outdated SDK unless the
  bundle is manually refreshed.
- **Required tests:**
  - Run `sync-sdk.ps1` from the repo root on a machine where the SDK repo sits
    adjacent → `public/sdk/monitor.global.js` matches the SDK dist output
    (compare hash).
  - Fix: derive paths from `$PSScriptRoot` (`$PSScriptRoot\..\..\fluxlog-sdk\...`),
    parameterize the SDK path, and fail loudly when the source is missing.

### C4 [P3 — TEST-IMPACT] `build-all.ps1` mixes toolchains and swallows failures
- **Location:** `scripts/build-all.ps1:10-34`.
- **Description:** React/Vue build with `bun`, Angular with `npm`; no
  `$LASTEXITCODE`/`$ErrorActionPreference` checks, so a failed app build is still
  reported as "All apps built successfully." A stale `public/<framework>/` build
  then ships to the sandbox → wrong framework code under test.
- **Impact on SDK testing:** a broken app build silently serves the previous
  (possibly old) sandbox output.
- **Required tests:**
  - Forcing a build failure (e.g., a syntax error) → the script exits non-zero and
    prints the failing app.
  - Fix: consistent toolchain (`bun` everywhere), `$LASTEXITCODE` checks per app,
    `-ErrorAction Stop`.

### C5 [P3] Mixed package tooling (npm vs bun)
- **Location:** root `package.json` (npm `workspaces`/`overrides`,
  `package-lock.json`) vs README/scripts using `bun`.
- **Description:** The root manifest uses npm conventions while the documented
  workflow is `bun install`/`bun run`. Two lockfiles/behaviors can drift and
  confuse contributors.
- **Impact on SDK testing:** install-time friction; not a runtime false result.
- **Required tests:** `bun install` from a clean checkout produces `bun.lock` and
  the apps install; remove the npm `package-lock.json` if bun is canonical.

### C6 [P3 — TEST-IMPACT] Sync mock accepts invalid statuses and GET
- **Location:** `server/index.ts:58-60`.
- **Description:** `status` is passed through `parseInt` unvalidated
  (`?status=999` → invalid HTTP status) and the mock answers GET requests too,
  though the SDK only POSTs. A malformed `status` can produce a response the SDK
  misinterprets (e.g., a non-standard code treated as success/failure differently
  than intended) → subtle false retry behavior.
- **Impact on SDK testing:** a mistyped `status` yields an unexpected retry/backoff
  outcome.
- **Required tests:**
  - `?status=999` and `?status=abc` → clamped to a whitelist
    {400,401,403,500,503} or 400.
  - `GET` to the sync mock → 405 (or explicitly documented) so only real SDK POSTs
    are emulated.

### C7 [P3 — TEST-IMPACT] Test-kit live log crashes on circular rejection reasons
- **Location:** `public/sdk/test-kit.js:359` (`JSON.stringify(details)`).
- **Description:** A promise rejection whose `reason` is a circular object causes
  `JSON.stringify` to throw inside `addLog`, breaking the drawer's click handler
  and hiding subsequent events — the tester sees no logs and may conclude events
  were not captured (false negative).
- **Impact on SDK testing:** a circular rejection is a realistic SDK input; the
  drawer must not die on it.
- **Required tests:**
  - `addLog('error', { rejectionReason: circular })` → renders a safe repr
    (`[Circular]`), does not throw.
  - Fix: wrap in try/catch with a `safeStringify` fallback.

### C8 [P3] Directory without index.html / edge serving
- **Location:** `server/index.ts:77-108`.
- **Description:** If a path is a directory without `index.html`, the code falls
  through to `Bun.file(directory)`; behavior for a directory handle is
  unspecified and the eventual response is a generic 404 with no detail. Also no
  `Cache-Control` headers are set.
- **Impact on SDK testing:** cosmetic; a direct hit on `/react/assets/` may return
  an empty body.
- **Required tests:** `GET /react/assets/` → 404 (not an empty/200 body).

---

## 5. Findings — Code quality & maintainability

### Q1 [P3] Duplicate `class` attribute on the card input
- **Location:** `public/sdk/test-kit.js:305`.
- **Description:** `<input ... class="tk-input" class="fluxlog-mask" ...>` — two
  `class` attributes is invalid HTML; the second is dropped by the parser, so the
  `fluxlog-mask` styling intent may not apply.
- **Required tests:** if changed, the card input keeps `tk-input` styling and the
  masking behavior is verified via the click collector.

### Q2 [P3] `tsconfig.json` does not cover the test-kit
- **Location:** `tsconfig.json:13` (`include: server/**, scripts/**`).
- **Description:** `public/sdk/test-kit.js` (the most logic-heavy file) is not
  type-checked. It is plain JS inside an IIFE, so extraction to a checked module
  would let the required unit tests run.
- **Required tests:** a vitest suite over extracted test-kit helpers (see §9).

### Q3 [P3] No request logging on the server
- **Location:** `server/index.ts` (only error logs at `:110`).
- **Description:** No access log makes debugging "why didn't the flush arrive?"
  harder. A one-line log per request (method, path, status) is cheap.
- **Required tests:** a request to `/missing` appears in the server log with a 404.

### Q4 [P3] Hardcoded port and config
- **Location:** `server/index.ts:3`.
- **Description:** `PORT = 4001` is a constant with no env override
  (`Bun.env.PORT || 4001`). Minor DX issue for parallel harness instances.

### Q5 [P3] `delay`/`missing` responses lack `Cache-Control`
- **Location:** `server/index.ts:30-35, 40-46`.
- **Description:** Responses could be cached by a proxy; for the harness this is
  cosmetic but `Cache-Control: no-store` on the mock endpoints is a cheap guard so
  the sandboxes always hit the live endpoint (avoids a stale mock result).

---

## 6. Findings — Packaging & repository hygiene

### H1 [P3] Committed build output in `public/`
- **Location:** `public/**` (hub, framework dist, `sdk/monitor.global.js`).
- **Description:** Built artifacts (hashed JS/CSS, the SDK bundle) are committed.
  Combined with C3 (stale bundle), this means the repo can serve old code silently.
  Either gitignore `public/<framework>`/`public/sdk` or add a CI freshness check.
- **Required tests:** a CI step asserting `public/sdk/monitor.global.js` matches
  the current SDK dist hash (or a documented manual refresh gate).

### H2 [P3] README credentials & default DSN
- **Location:** `README.md:66-67, 91`.
- **Description:** The default DSN and portal login are hardcoded in the README
  (see V5). Keep them as documented placeholders for local use.

### H3 [P3] No CI for the harness
- **Location:** repo root (no `.github/workflows`).
- **Description:** Nothing builds/tests the harness on change. Adding a workflow
  that runs the server test suite (once it exists), builds the apps, and runs the
  secrets scan closes the loop.

---

## 7. Testing gaps — current state

| Area | Status | Notes |
|---|---|---|
| `server/index.ts` | **No tests** | Static serving, mocks, CORS, traversal all untested |
| `public/sdk/test-kit.js` | **No tests** | No framework to run it under (plain IIFE, DOM-dependent) |
| Sandbox apps | **No tests** | Vite apps are build-only |
| Scripts | **No tests** | PowerShell; verified manually |
| E2E / smoke | **No tests** | No check that sandboxes serve + SDK loads |
| Secrets scan | **None** | No gitleaks-style gate |

---

## 8. Required test suite (closes the gaps)

### Server — `bun:test` (`server/*.test.ts`)
Refactor `server/index.ts` to export the `fetch` handler (or a `createServer`
factory) so it can be tested without binding a port. Tests:

1. `/delay?ms=2500` resolves ≥ 2 s with `{ delayedMs: 2500 }`.
2. `/delay` with `abc`, `-100`, `999999` → clamped (V4).
3. `/missing` → 404 (V7/C6-related).
4. Sync mock: `?status=500/403` → matching status; `?status=999`/`abc` → clamped
   (C6); `GET` → 405 (C6).
5. Static serving: `/` → hub HTML; `/sdk/monitor.global.js` → 200; unknown → 404.
6. Traversal attempts → 404 (V2).
7. SPA fallback: `/react/anything` → react `index.html`; `/angular/x` → angular
   `index.html` (V2/§4).
8. Directory without index → 404 (C8).
9. CORS: preflight headers + allow-origin value (V3).
10. Security headers on HTML responses (V7).

### Test-kit — extracted helpers under vitest + jsdom
Extract pure functions (`safeLog`, `formatEvent`, `loadConfig`, `saveConfig`,
`resolveTargetHost`, `stormConfig`) and test:

1. `safeLog` escapes HTML / uses textContent → no DOM injection (V1, C7).
2. `safeLog` survives circular objects → `[Circular]` repr, no throw (C7).
3. `resolveTargetHost` switches host to the mock origin when force-fail is set (V3/§6).
4. `stormConfig` sets `maxEventsPerMinute` high enough that 2100 events hit the
   2000 cap (C1) — and asserts the cap behavior with a fake store.
5. Config load/save round-trips through localStorage.

### E2E smoke (script or CI job)
1. Start the server; `GET /`, `/vanilla/`, `/react/`, `/vue/`, `/angular/` all
   200 with the framework title.
2. `GET /sdk/monitor.global.js` + `/sdk/test-kit.js` → 200; bundle contains
   `MonitorSDK`.
3. Post a minimal event to `http://localhost:4000/api/v1/monitoring/sync`-style
   mock on `:4001` and assert the mock's failure status path.

### Secrets scan
`gitleaks` or an `rg` pattern for `[a-z0-9]{32,}` and `api[_-]?key` → must be
placeholders/env-driven (V5).

---

## 9. Prioritized roadmap

### Fix first — anything that breaks or falsifies SDK testing
1. **C1** — storm vs rate limit (raise `maxEventsPerMinute` for the harness or
   bypass rate limiting for the storm) → eviction test is real again.
2. **C3** — `sync-sdk.ps1` relative paths + regenerate `public/sdk/monitor.global.js`
   → sandboxes test the current SDK.
3. **C2** — repo-relative `file:` deps → sandboxes build on any machine.
4. **V1/C7** — test-kit log escaping + safe stringify → drawer never breaks or
   executes event content.
5. **V4/C6** — `/delay` clamp + sync-mock status whitelist → correct
   `network_slow`/retry outcomes.

### Fix second — hardening
6. **V5** — de-scope hardcoded key/creds (env-driven defaults, secrets scan).
7. **V2** — explicit traversal guard + tests.
8. **V3** — restrict CORS origins.
9. **V7/H1** — security headers + cache-control; un-commit or gate `public/` output.
10. **C4/C5/H3** — consistent tooling, build-error checks, CI workflow.
11. **Q1–Q5** — code-quality cleanups.

### Roadmap for "no issues while testing the SDK"
The harness must be treated as **test infrastructure** for the SDK: the SDK repo's
changes (e.g., the rate-limit default) must be mirrored here (C1), the bundle must
be kept in sync (C3), and every new SDK behavior should get a harness verification
case. The E2E smoke suite in §8 is the guardrail that keeps the harness honest.

---

## 10. Appendix — verified facts

- Server: Bun, port 4001, `Bun.serve` with a single `fetch` handler; CORS preflight
  + `*` on all responses; `/delay`, `/missing`, sync-mock aliases; static + SPA
  fallback via `Bun.file`.
- Scripts: `sync-sdk.ps1` (absolute broken paths), `build-all.ps1` (bun + npm mix,
  no error checks).
- Apps: vanilla (static), react/vue (Vite + bun), angular (npm); all load
  `monitor.global.js` → `FluxLogFramework` → `test-kit.js`; adapters bridge to the
  shared instance.
- Test-kit: localStorage-persisted DSN, triggers, edge-case simulators (freeze,
  beforeSend filter, force-fail, 2100-event storm), PII zone, live log via
  `innerHTML`.
