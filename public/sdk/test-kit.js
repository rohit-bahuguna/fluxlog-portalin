// FluxLog Shared SDK Test Kit Overlay
(function () {
  const frameworkName = window.FluxLogFramework || 'Vanilla';
  
  // Inject Font Awesome icons or Outfit Font if needed
  if (!document.getElementById('font-outfit')) {
    const link = document.createElement('link');
    link.id = 'font-outfit';
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;700&display=swap';
    document.head.appendChild(link);
  }

  // Create Container
  const overlay = document.createElement('div');
  overlay.id = 'fluxlog-test-kit-overlay';
  overlay.innerHTML = `
    <style>
      #fluxlog-test-kit-overlay {
        position: fixed;
        top: 0;
        right: 0;
        width: 420px;
        height: 100vh;
        background: rgba(13, 15, 20, 0.85);
        backdrop-filter: blur(20px);
        border-left: 1px solid rgba(255, 255, 255, 0.08);
        box-shadow: -10px 0 40px rgba(0, 0, 0, 0.5);
        color: #f3f4f6;
        font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
        display: flex;
        flex-direction: column;
        z-index: 999999;
        transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1);
        font-size: 0.9rem;
      }
      #fluxlog-test-kit-overlay.collapsed {
        transform: translateX(380px);
      }
      .tk-header {
        padding: 1.5rem;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        display: flex;
        justify-content: space-between;
        align-items: center;
        background: rgba(255, 255, 255, 0.02);
      }
      .tk-title {
        font-family: 'Outfit', sans-serif;
        font-size: 1.2rem;
        font-weight: 700;
        color: #818cf8;
        display: flex;
        align-items: center;
        gap: 0.5rem;
      }
      .tk-badge {
        font-size: 0.75rem;
        padding: 0.2rem 0.5rem;
        border-radius: 99px;
        background: rgba(99, 102, 241, 0.15);
        border: 1px solid rgba(99, 102, 241, 0.3);
        color: #a5b4fc;
        font-weight: 600;
      }
      .tk-toggle {
        cursor: pointer;
        background: none;
        border: none;
        color: #9ca3af;
        font-size: 1.25rem;
        padding: 0.5rem;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: color 0.2s;
      }
      .tk-toggle:hover {
        color: #ffffff;
      }
      .tk-content {
        flex-grow: 1;
        overflow-y: auto;
        padding: 1.5rem;
        display: flex;
        flex-direction: column;
        gap: 1.5rem;
      }
      .tk-section-title {
        font-family: 'Outfit', sans-serif;
        font-weight: 600;
        color: #ffffff;
        margin-bottom: 0.75rem;
        font-size: 0.95rem;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .tk-group {
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
        background: rgba(255, 255, 255, 0.02);
        padding: 1rem;
        border-radius: 12px;
        border: 1px solid rgba(255, 255, 255, 0.04);
      }
      .tk-field {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
      }
      .tk-label {
        font-size: 0.75rem;
        color: #9ca3af;
        font-weight: 600;
      }
      .tk-input {
        background: rgba(0, 0, 0, 0.3);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 8px;
        padding: 0.5rem 0.75rem;
        color: #ffffff;
        font-size: 0.85rem;
        outline: none;
        transition: border-color 0.2s;
      }
      .tk-input:focus {
        border-color: #6366f1;
      }
      .tk-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.5rem;
      }
      .tk-btn {
        background: #4f46e5;
        color: #ffffff;
        border: none;
        border-radius: 8px;
        padding: 0.55rem 0.75rem;
        font-size: 0.8rem;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.2s;
        text-align: center;
      }
      .tk-btn:hover {
        background: #6366f1;
      }
      .tk-btn-secondary {
        background: rgba(255, 255, 255, 0.05);
        color: #f3f4f6;
        border: 1px solid rgba(255, 255, 255, 0.08);
      }
      .tk-btn-secondary:hover {
        background: rgba(255, 255, 255, 0.1);
        border-color: rgba(255, 255, 255, 0.2);
      }
      .tk-btn-danger {
        background: #dc2626;
      }
      .tk-btn-danger:hover {
        background: #ef4444;
      }
      .tk-btn-full {
        grid-column: span 2;
      }
      .tk-checkbox-row {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        cursor: pointer;
        font-size: 0.8rem;
        color: #d1d5db;
        user-select: none;
      }
      .tk-checkbox-row input {
        cursor: pointer;
      }
      .tk-logs {
        background: rgba(0, 0, 0, 0.4);
        border: 1px solid rgba(255, 255, 255, 0.06);
        border-radius: 10px;
        padding: 0.75rem;
        height: 180px;
        overflow-y: auto;
        font-family: monospace;
        font-size: 0.75rem;
        color: #34d399;
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
      }
      .tk-log-entry {
        border-bottom: 1px solid rgba(255, 255, 255, 0.04);
        padding-bottom: 0.25rem;
        line-height: 1.4;
        word-break: break-all;
      }
      .tk-log-entry .time {
        color: #9ca3af;
      }
      .tk-log-entry .type {
        font-weight: bold;
        color: #f59e0b;
      }
      .pii-showcase {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
      }
      .pii-masked {
        background: rgba(220, 38, 38, 0.1);
        border: 1px dashed rgba(220, 38, 38, 0.3);
        padding: 0.5rem;
        border-radius: 6px;
        color: #fca5a5;
        font-size: 0.8rem;
      }
    </style>

    <div class="tk-header">
      <div class="tk-title">
        <span>FluxLog Toolkit</span>
        <span class="tk-badge">${frameworkName}</span>
      </div>
      <button class="tk-toggle" id="tk-toggle-collapse">➡️</button>
    </div>

    <div class="tk-content">
      <!-- SDK CONFIGURATION -->
      <div class="tk-field-group">
        <div class="tk-section-title">DSN Setup</div>
        <div class="tk-group">
          <div class="tk-field">
            <span class="tk-label">API Host</span>
            <input type="text" class="tk-input" id="tk-cfg-host" value="http://localhost:4000">
          </div>
          <div class="tk-field">
            <span class="tk-label">Project ID</span>
            <input type="text" class="tk-input" id="tk-cfg-project" value="fluxlog-sdk-test">
          </div>
          <div class="tk-field">
            <span class="tk-label">API Key</span>
            <input type="text" class="tk-input" id="tk-cfg-key" value="flux_live_4e46924fabd548da58d0ba5ba7c3f6aa">
          </div>
          <div class="tk-grid">
            <button class="tk-btn tk-btn-full" id="tk-btn-init">Apply & Initialize SDK</button>
          </div>
        </div>
      </div>

      <!-- BASIC TELEMETRY TRIGGERS -->
      <div>
        <div class="tk-section-title">Telemetry Triggers</div>
        <div class="tk-group tk-grid">
          <button class="tk-btn tk-btn-secondary" id="tk-trig-error">JS Error</button>
          <button class="tk-btn tk-btn-secondary" id="tk-trig-reject">Rejection</button>
          <button class="tk-btn tk-btn-secondary" id="tk-trig-track">Track Event</button>
          <button class="tk-btn tk-btn-secondary" id="tk-trig-nav">PushState Nav</button>
          <button class="tk-btn tk-btn-secondary" id="tk-trig-slow-fetch">Slow Fetch</button>
          <button class="tk-btn tk-btn-secondary" id="tk-trig-err-fetch">Error Fetch</button>
          <button class="tk-btn tk-btn-secondary" id="tk-trig-slow-xhr">Slow XHR</button>
          <button class="tk-btn tk-btn-secondary" id="tk-trig-err-xhr">Error XHR</button>
          <button class="tk-btn tk-btn-secondary" id="tk-trig-set-user">Set User</button>
          <button class="tk-btn tk-btn-secondary" id="tk-trig-clear-user">Clear User</button>
          <button class="tk-btn tk-btn-secondary tk-btn-full" id="tk-trig-refused">Simulate Offline Connection (Status 0)</button>
        </div>
      </div>

      <!-- EDGE CASE SIMULATORS -->
      <div>
        <div class="tk-section-title">Edge Case Simulators</div>
        <div class="tk-group">
          <button class="tk-btn tk-btn-secondary" id="tk-trig-freeze">Freeze UI Thread (350ms)</button>
          
          <div class="tk-checkbox-row">
            <input type="checkbox" id="tk-cfg-beforesend">
            <label for="tk-cfg-beforesend">Enable beforeSend filter (Drop Navs)</label>
          </div>

          <div class="tk-checkbox-row">
            <input type="checkbox" id="tk-cfg-mock-fail">
            <label for="tk-cfg-mock-fail">Force Ingestion Sync failure (500 Error)</label>
          </div>

          <button class="tk-btn tk-btn-danger" id="tk-trig-storm">Trigger Event Storm (2100 events)</button>
        </div>
      </div>

      <!-- PII MASKING ZONE -->
      <div>
        <div class="tk-section-title">PII Masking Zone</div>
        <div class="tk-group pii-showcase">
          <div class="pii-masked">Click elements/inputs here to verify masking.</div>
          <div class="tk-field">
            <span class="tk-label">Password Input</span>
            <input type="password" class="tk-input" id="pii-pass" value="super-secret-password">
          </div>
          <div class="tk-field">
            <span class="tk-label">Card Number Input</span>
            <input type="text" class="tk-input" id="pii-card" class="fluxlog-mask" value="4111-2222-3333-4444" placeholder="CC number">
          </div>
          <div class="tk-field">
            <span class="tk-label">Masked Div Element (Click to Test)</span>
            <div data-fluxlog-mask style="background: rgba(255,255,255,0.05); padding: 0.5rem; border-radius: 8px; cursor: pointer; text-align: center;" id="pii-masked-div">
              User secret token data
            </div>
          </div>
        </div>
      </div>

      <!-- LIVE TELEMETRY LOGS -->
      <div style="flex-grow: 1; display: flex; flex-direction: column;">
        <div class="tk-section-title">
          <span>Live Captured Logs</span>
          <button class="tk-btn tk-btn-secondary" style="padding: 0.1rem 0.4rem; font-size: 0.7rem;" id="tk-clear-logs">Clear</button>
        </div>
        <div class="tk-logs" id="tk-logs-view">
          <div class="tk-log-entry"><span class="time">[System]</span> Tool overlay ready. Waiting for events...</div>
        </div>
      </div>

      <!-- FLUSH / CONTROL PANEL -->
      <div class="tk-grid">
        <button class="tk-btn" id="tk-btn-flush">Flush Buffer Now</button>
        <button class="tk-btn tk-btn-secondary" id="tk-btn-destroy">Destroy SDK</button>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  // Toggle Collapse Drawer
  const collapseBtn = document.getElementById('tk-toggle-collapse');
  collapseBtn.addEventListener('click', () => {
    overlay.classList.toggle('collapsed');
    collapseBtn.textContent = overlay.classList.contains('collapsed') ? '⬅️' : '➡️';
  });

  // Load Config Defaults from localStorage
  const cfgHost = document.getElementById('tk-cfg-host');
  const cfgProject = document.getElementById('tk-cfg-project');
  const cfgKey = document.getElementById('tk-cfg-key');
  const cbBeforeSend = document.getElementById('tk-cfg-beforesend');
  const cbMockFail = document.getElementById('tk-cfg-mock-fail');

  if (localStorage.getItem('fluxlog_test_host')) cfgHost.value = localStorage.getItem('fluxlog_test_host');
  if (localStorage.getItem('fluxlog_test_project')) cfgProject.value = localStorage.getItem('fluxlog_test_project');
  if (localStorage.getItem('fluxlog_test_key')) cfgKey.value = localStorage.getItem('fluxlog_test_key');

  const logView = document.getElementById('tk-logs-view');
  function addLog(type, details) {
    const entry = document.createElement('div');
    entry.className = 'tk-log-entry';
    entry.innerHTML = `<span class="time">[${new Date().toLocaleTimeString()}]</span> <span class="type">${type}</span>: ${JSON.stringify(details)}`;
    logView.appendChild(entry);
    logView.scrollTop = logView.scrollHeight;
  }

  // Clear Logs
  document.getElementById('tk-clear-logs').addEventListener('click', () => {
    logView.innerHTML = '';
  });

  // re-init function
  function initSDK() {
    // Save to LocalStorage
    localStorage.setItem('fluxlog_test_host', cfgHost.value);
    localStorage.setItem('fluxlog_test_project', cfgProject.value);
    localStorage.setItem('fluxlog_test_key', cfgKey.value);

    addLog('System', 'Re-initializing SDK instance...');
    
    if (window.MonitorSDK) {
      try {
        window.MonitorSDK.destroy();
      } catch(e) {}

      // Build target host (support mocking fail syncing)
      let targetHost = cfgHost.value;
      if (cbMockFail.checked) {
        // The SDK always POSTs to {host}/api/v1/monitoring/sync — point it at this
        // mock server, which answers that exact path with a 500 (see server/index.ts).
        targetHost = window.location.origin;
      }

      // Initialize
      window.MonitorSDK.init({
        host: targetHost,
        projectId: cfgProject.value,
        apiKey: cfgKey.value,
        debug: true,
        collect: {
          errors: true,
          network: true,
          navigation: true,
          clicks: true,
          performance: true,
          memory: true
        },
        syncIntervalMs: 15000, // Sync every 15s for visual validation
        networkSlowThresholdMs: 2000,
        freezeThresholdMs: 200,
        beforeSend: function (event) {
          addLog(event.type, event);

          // beforeSend filter check: Drop navigation logs if checked
          if (cbBeforeSend.checked && event.type === 'navigation') {
            addLog('Filter', 'Dropped navigation event due to beforeSend filter');
            return null;
          }
          return event;
        }
      });
      addLog('System', 'SDK Initialized with DSN: ' + cfgHost.value + ' / ' + cfgProject.value);
    } else {
      addLog('Error', 'MonitorSDK is not available on window. Ensure CDN script is loaded.');
    }
  }

  document.getElementById('tk-btn-init').addEventListener('click', initSDK);
  cbMockFail.addEventListener('change', initSDK);

  // Trigger handlers
  document.getElementById('tk-trig-error').addEventListener('click', () => {
    // We run it inside a setTimeout to decouple it from our button click event handler context
    setTimeout(() => {
      throw new Error(`Explicit test exception generated in ${frameworkName} sandbox`);
    }, 0);
  });

  document.getElementById('tk-trig-reject').addEventListener('click', () => {
    setTimeout(() => {
      Promise.reject(new Error(`Explicit test Promise Rejection generated in ${frameworkName} sandbox`));
    }, 0);
  });

  document.getElementById('tk-trig-track').addEventListener('click', () => {
    const eventName = prompt('Enter event name to track:', 'button_trial_run');
    if (eventName && window.MonitorSDK) {
      window.MonitorSDK.track(eventName, { source: 'test-kit', framework: frameworkName });
    }
  });

  document.getElementById('tk-trig-nav').addEventListener('click', () => {
    const section = Math.floor(Math.random() * 100);
    window.history.pushState({ page: section }, `Section ${section}`, `#section-${section}`);
  });

  document.getElementById('tk-trig-slow-fetch').addEventListener('click', () => {
    fetch('/delay?ms=2500')
      .then(res => res.json())
      .then(data => addLog('Fetch (200 OK)', data))
      .catch(err => addLog('Fetch Fail', err.message));
  });

  document.getElementById('tk-trig-err-fetch').addEventListener('click', () => {
    fetch('/missing')
      .then(res => res.json())
      .then(data => addLog('Fetch (404)', data))
      .catch(err => addLog('Fetch Fail', err.message));
  });

  document.getElementById('tk-trig-slow-xhr').addEventListener('click', () => {
    const xhr = new XMLHttpRequest();
    xhr.open('GET', '/delay?ms=2500');
    xhr.onload = () => addLog('XHR (200 OK)', JSON.parse(xhr.responseText));
    xhr.send();
  });

  document.getElementById('tk-trig-err-xhr').addEventListener('click', () => {
    const xhr = new XMLHttpRequest();
    xhr.open('GET', '/missing');
    xhr.onload = () => addLog('XHR (404)', JSON.parse(xhr.responseText));
    xhr.send();
  });

  document.getElementById('tk-trig-refused').addEventListener('click', () => {
    fetch('http://localhost:9999/connection-refused')
      .then(res => res.json())
      .catch(err => addLog('Fetch Refused (Status 0)', err.message));
  });

  document.getElementById('tk-trig-set-user').addEventListener('click', () => {
    const id = prompt('Enter user id to attach:', 'user_test_001');
    if (id && window.MonitorSDK) {
      window.MonitorSDK.setUser({ id, name: id, email: `${id}@fluxlog.test`, role: 'tester' });
      addLog('System', 'User attached to subsequent events: ' + id);
    }
  });

  document.getElementById('tk-trig-clear-user').addEventListener('click', () => {
    if (window.MonitorSDK) {
      window.MonitorSDK.clearUser();
      addLog('System', 'User detached from events');
    }
  });

  // UI Freeze
  document.getElementById('tk-trig-freeze').addEventListener('click', () => {
    addLog('System', 'Starting synchronous thread freeze for 350ms...');
    setTimeout(() => {
      const end = Date.now() + 350;
      while (Date.now() < end) {}
      addLog('System', 'Thread unfrozen. Check for ui_freeze performance event log.');
    }, 50);
  });

  // Event Storm (2100 events for FIFO eviction check)
  document.getElementById('tk-trig-storm').addEventListener('click', () => {
    if (!window.MonitorSDK) return;
    addLog('System', 'Firing Event Storm: writing 2100 logs directly into queue...');
    setTimeout(() => {
      for (let i = 1; i <= 2100; i++) {
        window.MonitorSDK.track(`storm_event_${i}`, { index: i });
      }
      addLog('System', 'Event Storm Complete. Check logs viewer or IndexedDB: size should remain capped at 2000.');
    }, 0);
  });

  // Manual Flush
  document.getElementById('tk-btn-flush').addEventListener('click', () => {
    if (window.MonitorSDK) {
      addLog('System', 'Triggering manual flush of timeline buffer...');
      window.MonitorSDK.flush()
        .then(res => addLog('Flush Result', res))
        .catch(err => addLog('Flush Error', err.message));
    }
  });

  // Destroy SDK
  document.getElementById('tk-btn-destroy').addEventListener('click', () => {
    if (window.MonitorSDK) {
      window.MonitorSDK.destroy();
      addLog('System', 'SDK destroyed. Collectors detached.');
    }
  });

  // Autoload/Initialize SDK after script finishes loading
  setTimeout(initSDK, 500);

})();
