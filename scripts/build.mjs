import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const publicDir = path.join(root, "public");

await rm(dist, { recursive: true, force: true });
await mkdir(path.join(dist, "server"), { recursive: true });
await mkdir(path.join(dist, "client"), { recursive: true });

if (!existsSync(path.join(publicDir, "assets", "orbit-field.png"))) {
  await import("./make-orbit-png.mjs");
}

await cp(publicDir, path.join(dist, "client"), { recursive: true });
await cp(path.join(root, "src"), path.join(dist, "server"), { recursive: true });
await cp(path.join(root, "src", "worker.mjs"), path.join(dist, "server", "index.js"));

await mkdir(path.join(dist, ".openai"), { recursive: true });
const hosting = await readFile(path.join(root, ".openai", "hosting.json"), "utf8");
await writeFile(path.join(dist, ".openai", "hosting.json"), hosting);

if (existsSync(path.join(root, "drizzle"))) {
  await cp(path.join(root, "drizzle"), path.join(dist, ".openai", "drizzle"), { recursive: true });
}

console.log("Built dist/server/index.js and dist/client assets.");
