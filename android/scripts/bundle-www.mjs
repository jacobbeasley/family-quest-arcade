import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const ANDROID_DIR = path.resolve(ROOT, "android");
const OUT_WWW = path.join(ANDROID_DIR, "build", "www");
const SHARED_DIR = path.join(OUT_WWW, "_shared");
const AUDIO_CACHE_DIR = path.join(ANDROID_DIR, "build", "_audio_cache");

export const ALL_APPS = [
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

function findFfmpeg() {
  const candidates = [
    "ffmpeg",
    path.join(process.env.LOCALAPPDATA || "", "ffmpegio", "ffmpeg-downloader", "ffmpeg", "bin", "ffmpeg.exe")
  ];
  for (const c of candidates) {
    if (!c) continue;
    try {
      execFileSync(c, ["-version"], { stdio: "ignore" });
      return c;
    } catch {}
  }
  return null;
}

function findRepoDir(appId) {
  if (appId === "family-quest-arcade") return ROOT;
  const envBase = process.env.REPOS_DIR;
  const candidates = [
    envBase ? path.join(envBase, appId) : null,
    path.resolve(ROOT, "..", appId),
    path.resolve(ROOT, "..", "..", appId)
  ].filter(Boolean);
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, "index.html"))) return dir;
  }
  throw new Error(`Could not locate repo directory for "${appId}". Checked: ${candidates.join(", ")}`);
}

function walkFiles(dir, base = dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full, base));
    else out.push({ full, rel: path.relative(base, full).replace(/\\/g, "/") });
  }
  return out;
}

const APK_SHIM_JS = `/* Family Quest Arcade — Offline Android APK Compatibility Shim */
(function () {
  window.__FQA_NATIVE_APK__ = true;
  try { sessionStorage.setItem("fqa_from_arcade", "1"); } catch (e) {}

  // Hide PWA install buttons inside the already-installed native APK
  var style = document.createElement("style");
  style.textContent = "#btnInstallPortal, #btnInstallPwa, #btnDownloadApk { display: none !important; }";
  (document.head || document.documentElement).appendChild(style);

  // Skip Service Worker registration inside offline APK (served directly from local assets)
  if (navigator.serviceWorker && navigator.serviceWorker.register) {
    navigator.serviceWorker.register = function () {
      return Promise.resolve({ unregister: function () { return Promise.resolve(true); } });
    };
  }

  // Native Android TextToSpeech fallback for Android 5.0-14 WebViews
  if (window.AndroidBridge && typeof window.AndroidBridge.speak === "function") {
    var nativeSynth = window.speechSynthesis;
    var needsPolyfill = !nativeSynth || typeof nativeSynth.speak !== "function" || (nativeSynth.getVoices && nativeSynth.getVoices().length === 0);
    var makeBridgeSynth = function () {
      return {
        speaking: false,
        pending: false,
        paused: false,
        getVoices: function () { return [{ name: "Android TTS", lang: "en-US", default: true }]; },
        cancel: function () {
          try { window.AndroidBridge.stopTts(); } catch (e) {}
        },
        speak: function (utterance) {
          var txt = (utterance && utterance.text) ? String(utterance.text) : "";
          try { window.AndroidBridge.speak(txt); } catch (e) {}
          if (utterance && typeof utterance.onend === "function") {
            var estMs = Math.max(1200, Math.min(18000, txt.length * 62));
            setTimeout(function () {
              try { utterance.onend({}); } catch (e) {}
            }, estMs);
          }
        }
      };
    };
    if (needsPolyfill) {
      try {
        Object.defineProperty(window, "speechSynthesis", { value: makeBridgeSynth(), configurable: true });
      } catch (e) {
        window.speechSynthesis = makeBridgeSynth();
      }
      if (typeof window.SpeechSynthesisUtterance !== "function") {
        window.SpeechSynthesisUtterance = function (t) { this.text = t || ""; this.rate = 1; this.pitch = 1; };
      }
    }
  }

  // Intercept blob: file downloads (Pixel Office Academy .docx/.xlsx/.pptx/.sql/.csv) -> Android Downloads
  if (window.AndroidBridge && typeof window.AndroidBridge.saveBase64File === "function") {
    document.addEventListener("click", function (ev) {
      var a = ev.target && ev.target.closest ? ev.target.closest("a[download]") : null;
      if (!a || !a.href || !a.href.startsWith("blob:")) return;
      ev.preventDefault();
      var fname = a.getAttribute("download") || "arcade-export.bin";
      fetch(a.href).then(function (r) { return r.blob(); }).then(function (blob) {
        var reader = new FileReader();
        reader.onloadend = function () {
          var res = String(reader.result || "");
          var comma = res.indexOf(",");
          var b64 = comma >= 0 ? res.slice(comma + 1) : res;
          window.AndroidBridge.saveBase64File(fname, blob.type || "application/octet-stream", b64);
        };
        reader.readAsDataURL(blob);
      }).catch(function () {});
    }, true);
  }
})();
`;

function main() {
  const ffmpeg = findFfmpeg();
  console.log(`Bundling all ${ALL_APPS.length} Family Quest Arcade apps (ffmpeg: ${ffmpeg ? "YES - 64k MP3 compression" : "NO - raw MP3"})...`);

  fs.rmSync(OUT_WWW, { recursive: true, force: true });
  fs.mkdirSync(SHARED_DIR, { recursive: true });
  fs.mkdirSync(AUDIO_CACHE_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUT_WWW, "_apk-shim.js"), APK_SHIM_JS);

  const manifest = {};
  const hashToShared = new Map();
  let rawBytes = 0;
  let storedBytes = 0;
  let dedupedFiles = 0;
  let totalFiles = 0;

  for (const appId of ALL_APPS) {
    const repoDir = findRepoDir(appId);
    const distDir = path.join(repoDir, "dist");
    if (!fs.existsSync(distDir)) {
      console.log(`  Building ${appId}...`);
      execFileSync(process.platform === "win32" ? "npm.cmd" : "npm", ["run", "build"], { cwd: repoDir, stdio: "inherit" });
    }

    const appOut = path.join(OUT_WWW, appId);
    fs.mkdirSync(appOut, { recursive: true });

    const files = walkFiles(distDir);
    for (const f of files) {
      // Skip GitHub README demo GIFs and Service Worker scripts (not needed inside offline APK)
      if (f.rel === "assets/demo.gif" || f.rel === "sw.js" || f.rel.endsWith(".DS_Store")) continue;

      totalFiles++;
      let buf = fs.readFileSync(f.full);
      rawBytes += buf.length;
      const ext = path.extname(f.rel).toLowerCase();

      // Inject APK offline shim into index.html
      if (f.rel === "index.html") {
        let html = buf.toString("utf8");
        if (!html.includes("/_apk-shim.js")) {
          html = html.replace("<head>", '<head>\n  <script src="/_apk-shim.js"></script>');
        }
        buf = Buffer.from(html, "utf8");
      }

      // Deduplicate binary assets (>= 4 KB) across all 14 apps by SHA-256
      const shouldDedup = buf.length >= 4096 && [".mp3", ".png", ".jpg", ".jpeg", ".webp", ".ogg", ".wav"].includes(ext);
      if (shouldDedup) {
        const hash = crypto.createHash("sha256").update(buf).digest("hex").slice(0, 16);
        let sharedRel = hashToShared.get(hash);
        if (!sharedRel) {
          sharedRel = `_shared/${hash}${ext}`;
          const sharedOut = path.join(OUT_WWW, sharedRel);
          if (ext === ".mp3" && ffmpeg && buf.length > 400_000) {
            const cachedMp3 = path.join(AUDIO_CACHE_DIR, `${hash}.mp3`);
            if (!fs.existsSync(cachedMp3)) {
              execFileSync(ffmpeg, ["-y", "-i", f.full, "-codec:a", "libmp3lame", "-b:a", "64k", "-ac", "2", "-ar", "32000", cachedMp3], { stdio: "ignore" });
            }
            fs.copyFileSync(cachedMp3, sharedOut);
          } else {
            fs.writeFileSync(sharedOut, buf);
          }
          storedBytes += fs.statSync(sharedOut).size;
          hashToShared.set(hash, sharedRel);
        } else {
          dedupedFiles++;
        }
        manifest[`${appId}/${f.rel}`] = sharedRel;
      } else {
        const dst = path.join(appOut, f.rel);
        fs.mkdirSync(path.dirname(dst), { recursive: true });
        fs.writeFileSync(dst, buf);
        storedBytes += buf.length;
      }
    }
    console.log(`  ✓ ${appId}`);
  }

  fs.writeFileSync(path.join(OUT_WWW, "_manifest.json"), JSON.stringify(manifest));
  storedBytes += fs.statSync(path.join(OUT_WWW, "_manifest.json")).size;
  console.log(`\nBundled ${ALL_APPS.length} apps (${totalFiles} files, ${dedupedFiles} deduplicated).`);
  console.log(`Size reduction: ${(rawBytes / 1048576).toFixed(1)} MB raw -> ${(storedBytes / 1048576).toFixed(1)} MB bundled!`);
}

main();
