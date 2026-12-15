// Size scripts referenced by production HTML. Request dynamic routes from the running production server.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const [fe, out, origin] = process.argv.slice(2);
const next = path.join(fe, ".next");
const manifest = JSON.parse(fs.readFileSync(path.join(next, "server/app-paths-manifest.json"), "utf8"));
const routes = Object.keys(manifest)
  .filter((entry) => entry.endsWith("/page") && !entry.startsWith("/_"))
  .map((entry) => entry.slice(0, -5).replace("[id]", "1") || "/");
const res = {};

for (const route of routes.sort()) {
  const p = path.join(next, "server/app", route === "/" ? "index.html" : route.slice(1) + ".html");
  let html;
  if (fs.existsSync(p)) {
    html = fs.readFileSync(p, "utf8");
  } else if (origin) {
    const response = await fetch(new URL(route, origin), { redirect: "manual" });
    if (response.ok) html = await response.text();
  }
  if (!html) {
    res[route] = null;
    continue;
  }
  const scripts = [...new Set([...html.matchAll(/<script[^>]+src="(\/_next\/[^"?]+)/g)].map((match) => match[1]))];
  let raw = 0;
  let gzip = 0;
  let missing = 0;
  for (const src of scripts) {
    const file = path.join(next, src.replace(/^\/_next\//, ""));
    if (!fs.existsSync(file)) {
      missing++;
      continue;
    }
    const buffer = fs.readFileSync(file);
    raw += buffer.length;
    gzip += zlib.gzipSync(buffer).length;
  }
  res[route] = { scripts: scripts.length, missingFiles: missing, rawKB: +(raw / 1024).toFixed(1), gzipKB: +(gzip / 1024).toFixed(1) };
}
fs.writeFileSync(out, JSON.stringify(res, null, 2));
console.log("[first-load-js]", JSON.stringify(res));
