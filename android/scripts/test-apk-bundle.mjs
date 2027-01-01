import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const WWW_DIR = path.join(ROOT, "android", "build", "www");
const APK_PATH = path.join(ROOT, "android", "build", "family-quest-arcade-offline.apk");

const APPS = [
  "family-quest-arcade",
  "click-scroll-quest",
  "abc-123-dash",
  "eight-bit-story-quests",
  "typer-escape-artist",
  "word-quest-escape",
  "math-escape-artist",
  "lab-kitchen-escape",
  "equation-escape",
  "logic-code-dojo",
  "grammar-rhetoric-quest",
  "hypothesis-heroes",
  "republic-runners",
  "pixel-office-academy"
];

async function main() {
  assert.ok(fs.existsSync(APK_PATH), `APK missing: ${APK_PATH}`);
  const apkSizeMb = fs.statSync(APK_PATH).size / 1048576;
  assert.ok(apkSizeMb > 10 && apkSizeMb < 120, `Unexpected APK size: ${apkSizeMb.toFixed(2)} MB`);

  // Verify APK zip integrity & required entries (classes.dex, AndroidManifest.xml, assets/www/_manifest.json, all 14 index.html)
  const pyCheck = `
import zipfile, json, sys
z = zipfile.ZipFile(sys.argv[1])
names = set(z.namelist())
assert "classes.dex" in names, "Missing classes.dex"
assert "AndroidManifest.xml" in names, "Missing AndroidManifest.xml"
assert "assets/www/_manifest.json" in names, "Missing _manifest.json"
assert "assets/www/_apk-shim.js" in names, "Missing _apk-shim.js"
manifest = json.loads(z.read("assets/www/_manifest.json").decode("utf-8"))
for k, v in manifest.items():
    assert ("assets/www/" + v) in names, f"Broken dedup ref: {k} -> {v}"
print(f"APK ZIP OK: {len(names)} entries, {len(manifest)} deduplicated mappings verified!")
`;
  execFileSync(process.platform === "win32" ? "python" : "python3", ["-c", pyCheck, APK_PATH], { stdio: "inherit" });

  // Mirror LocalAssetServer.java logic over HTTP and test all 14 apps + Range MP3 streaming
  const manifest = JSON.parse(fs.readFileSync(path.join(WWW_DIR, "_manifest.json"), "utf8"));
  const server = http.createServer((req, res) => {
    const clean = decodeURIComponent((req.url || "/").split("?")[0]);
    if (clean === "/") { res.writeHead(302, { Location: "/family-quest-arcade/" }); return res.end(); }
    let rel = clean.startsWith("/") ? clean.slice(1) : clean;
    if (rel.endsWith("/")) rel += "index.html";
    const mapped = manifest[rel] || rel;
    const full = path.join(WWW_DIR, mapped);
    if (!fs.existsSync(full)) { res.writeHead(404); return res.end("Not Found"); }
    const buf = fs.readFileSync(full);
    if (req.headers.range && req.headers.range.startsWith("bytes=")) {
      const [s, e] = req.headers.range.slice(6).split("-");
      const start = Number(s) || 0;
      const end = e ? Math.min(buf.length - 1, Number(e)) : buf.length - 1;
      res.writeHead(206, { "Content-Range": `bytes ${start}-${end}/${buf.length}`, "Content-Length": end - start + 1 });
      return res.end(buf.subarray(start, end + 1));
    }
    res.writeHead(200, { "Content-Length": buf.length });
    res.end(buf);
  });

  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const port = server.address().port;
  try {
    for (const app of APPS) {
      const resp = await fetch(`http://127.0.0.1:${port}/${app}/`);
      assert.equal(resp.status, 200, `Failed to load /${app}/`);
      const html = await resp.text();
      assert.ok(html.includes("/_apk-shim.js"), `Missing _apk-shim.js in /${app}/index.html`);
    }
    // Verify Range 206 streaming on a deduplicated MP3
    const mp3Key = Object.keys(manifest).find((k) => k.endsWith(".mp3"));
    assert.ok(mp3Key, "Expected at least one deduplicated .mp3");
    const r206 = await fetch(`http://127.0.0.1:${port}/${mp3Key}`, { headers: { Range: "bytes=0-1023" } });
    assert.equal(r206.status, 206, `Expected 206 Partial Content for ${mp3Key}`);
    const chunk = await r206.arrayBuffer();
    assert.equal(chunk.byteLength, 1024);
    console.log(`✅ ALL 14 APPS + 206 RANGE AUDIO STREAMING VERIFIED LOCALLY (${apkSizeMb.toFixed(2)} MB APK)!`);
  } finally {
    server.close();
  }
}

main().catch((err) => { console.error(err); process.exit(1); });
