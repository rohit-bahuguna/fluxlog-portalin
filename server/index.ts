import { join } from "path";

const PORT = 4001;
const PUBLIC_DIR = join(import.meta.dir, "../public");

console.log(`[FluxLog Mock Server] Starting on http://localhost:${PORT}`);
console.log(`[FluxLog Mock Server] Serving static files from: ${PUBLIC_DIR}`);

Bun.serve({
  port: PORT,
  async fetch(req) {
    const url = new URL(req.url);

    // Enable CORS preflight handling
    if (req.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, x-api-key, x-project-id"
        }
      });
    }

    // Endpoint: /delay?ms=3000 -> Simulate slow response (network_slow)
    if (url.pathname === "/delay") {
      const msStr = url.searchParams.get("ms") || "1000";
      const ms = parseInt(msStr, 10);
      await new Promise((resolve) => setTimeout(resolve, ms));
      return new Response(JSON.stringify({ delayedMs: ms, status: "ok" }), {
        headers: { 
          "Content-Type": "application/json", 
          "Access-Control-Allow-Origin": "*" 
        }
      });
    }

    // Endpoint: /missing -> Returns 404 (network_error)
    if (url.pathname === "/missing") {
      return new Response(JSON.stringify({ error: "Not Found", code: 404 }), {
        status: 404,
        headers: { 
          "Content-Type": "application/json", 
          "Access-Control-Allow-Origin": "*" 
        }
      });
    }

    // Endpoint: /api/v1/monitoring/sync -> Simulate ingestion failure (500/403).
    // The SDK always POSTs to {host}/api/v1/monitoring/sync — when the test-kit
    // "Force Ingestion Sync failure" toggle points the SDK host at this server,
    // the exact request lands here and exercises retry/backoff.
    if (
      url.pathname === "/api/v1/monitoring/sync" ||
      url.pathname === "/api/v1/monitoring/sync-error" ||
      url.pathname === "/mock-error-sync"
    ) {
      const statusStr = url.searchParams.get("status") || "500";
      const statusVal = parseInt(statusStr, 10);
      return new Response(JSON.stringify({ error: "Mock Ingestion Sync Failure", code: statusVal }), {
        status: statusVal,
        headers: { 
          "Content-Type": "application/json", 
          "Access-Control-Allow-Origin": "*" 
        }
      });
    }

    // Resolve static files paths
    let filePath = join(PUBLIC_DIR, url.pathname);

    // Default to index.html for root path
    if (url.pathname === "/" || url.pathname === "") {
      filePath = join(PUBLIC_DIR, "index.html");
    }

    try {
      // If the path is a directory (does not end with a file extension or ends with /)
      if (url.pathname.endsWith("/") || !url.pathname.split("/").pop()?.includes(".")) {
        const potentialIndex = join(filePath, "index.html");
        if (await Bun.file(potentialIndex).exists()) {
          filePath = potentialIndex;
        }
      }

      let file = Bun.file(filePath);
      let exists = await file.exists();

      // SPA fallback routing
      if (!exists) {
        if (url.pathname.startsWith("/react")) {
          filePath = join(PUBLIC_DIR, "react/index.html");
          file = Bun.file(filePath);
          exists = await file.exists();
        } else if (url.pathname.startsWith("/vue")) {
          filePath = join(PUBLIC_DIR, "vue/index.html");
          file = Bun.file(filePath);
          exists = await file.exists();
        } else if (url.pathname.startsWith("/angular")) {
          filePath = join(PUBLIC_DIR, "angular/index.html");
          file = Bun.file(filePath);
          exists = await file.exists();
        }
      }

      if (exists) {
        return new Response(file);
      }
    } catch (e) {
      console.error(`[FluxLog Mock Server] File serve error: ${filePath}`, e);
    }

    return new Response("Not Found", { status: 404 });
  }
});
