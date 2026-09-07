import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { mkdir } from "node:fs/promises";
import { createLocalD1 } from "./local-d1.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const publicDir = path.join(root, "public");
const host = process.env.HOST || "127.0.0.1";
const port = Number.parseInt(process.env.PORT || "4173", 10);
const env = await loadEnv(path.join(root, ".env"));
await mkdir(path.join(root, "work"), { recursive: true });
env.DB = createLocalD1(path.join(root, "work", "guardian-ledger.sqlite"));

const contentTypes = new Map([
  [".css", "text/css; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".mjs", "text/javascript; charset=utf-8"],
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".svg", "image/svg+xml"],
  [".ico", "image/x-icon"]
]);

const handler = async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://${req.headers.host || `localhost:${port}`}`);
    const staticPath = safeStaticPath(url.pathname);
    if (staticPath) {
      const body = await readFile(staticPath);
      res.writeHead(200, {
        "content-type": contentTypes.get(path.extname(staticPath)) || "application/octet-stream",
        "cache-control": "no-store"
      });
      res.end(body);
      return;
    }

    const workerUrl = pathToFileURL(path.join(root, "src", "worker.mjs")).href;
    const worker = (await import(`${workerUrl}?t=${Date.now()}`)).default;
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (Array.isArray(value)) {
        value.forEach((entry) => headers.append(key, entry));
      } else if (value !== undefined) {
        headers.set(key, value);
      }
    }
    const init = { method: req.method, headers };
    if (req.method !== "GET" && req.method !== "HEAD") {
      init.body = req;
      init.duplex = "half";
    }
    const response = await worker.fetch(new Request(url, init), env, {
      waitUntil(promise) {
        promise.catch((error) => console.error(error));
      }
    });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    if (response.body) {
      const buffer = Buffer.from(await response.arrayBuffer());
      res.end(buffer);
    } else {
      res.end();
    }
  } catch (error) {
    console.error(error);
    res.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
    res.end("Development server error");
  }
};

listen(port);

function listen(candidatePort) {
  const server = createServer(handler);
  server.once("error", (error) => {
    if (error.code === "EADDRINUSE" && candidatePort < port + 20) {
      const nextPort = candidatePort + 1;
      console.warn(`Port ${candidatePort} is in use. Trying ${nextPort}.`);
      listen(nextPort);
      return;
    }
    throw error;
  });
  server.listen(candidatePort, host, () => {
    console.log(`Guardian Field Ledger running at http://${host}:${candidatePort}`);
  });
}

function safeStaticPath(pathname) {
  if (!pathname.startsWith("/assets/") && pathname !== "/screenshot.jpeg" && pathname !== "/og.png") {
    return null;
  }
  const filePath = path.normalize(path.join(publicDir, pathname));
  if (!filePath.startsWith(publicDir) || !existsSync(filePath)) {
    return null;
  }
  return filePath;
}

async function loadEnv(filePath) {
  const values = {};
  if (!existsSync(filePath)) {
    return values;
  }
  const raw = await readFile(filePath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }
    const index = trimmed.indexOf("=");
    if (index === -1) {
      continue;
    }
    const key = trimmed.slice(0, index).trim();
    const value = trimmed.slice(index + 1).trim().replace(/^"|"$/g, "");
    values[key] = value;
  }
  return values;
}
