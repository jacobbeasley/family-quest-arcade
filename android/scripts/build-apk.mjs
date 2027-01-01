import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const ANDROID_DIR = path.resolve(ROOT, "android");
const BUILD_DIR = path.join(ANDROID_DIR, "build");
const WWW_DIR = path.join(BUILD_DIR, "www");
const IS_WIN = process.platform === "win32";

function exe(name) {
  return IS_WIN ? `${name}.exe` : name;
}
function bat(name) {
  return IS_WIN ? `${name}.bat` : name;
}

function findJavaHome() {
  if (process.env.JAVA_HOME && fs.existsSync(path.join(process.env.JAVA_HOME, "bin", exe("javac")))) {
    return process.env.JAVA_HOME;
  }
  const roots = IS_WIN
    ? ["C:\\Program Files\\Microsoft", "C:\\Program Files\\Java", "C:\\Program Files\\Eclipse Adoptium", "C:\\Program Files\\Android\\Android Studio\\jbr"]
    : ["/usr/lib/jvm", "/Library/Java/JavaVirtualMachines"];
  for (const r of roots) {
    if (!fs.existsSync(r)) continue;
    if (fs.existsSync(path.join(r, "bin", exe("javac")))) return r;
    for (const sub of fs.readdirSync(r)) {
      const full = path.join(r, sub);
      if (fs.existsSync(path.join(full, "bin", exe("javac")))) return full;
    }
  }
  return "";
}

function findAndroidSdk() {
  const candidates = [
    process.env.ANDROID_HOME,
    process.env.ANDROID_SDK_ROOT,
    IS_WIN ? path.join(process.env.LOCALAPPDATA || "", "Android", "Sdk") : "/usr/local/lib/android/sdk",
    path.join(process.env.HOME || process.env.USERPROFILE || "", "Android", "Sdk")
  ].filter(Boolean);
  for (const c of candidates) {
    if (fs.existsSync(path.join(c, "platforms")) && fs.existsSync(path.join(c, "build-tools"))) {
      return c;
    }
  }
  throw new Error(`Android SDK not found. Checked: ${candidates.join(", ")}`);
}

function latestSubdir(dir) {
  const items = fs.readdirSync(dir).filter((n) => fs.statSync(path.join(dir, n)).isDirectory()).sort();
  if (items.length === 0) throw new Error(`No versions found in ${dir}`);
  return path.join(dir, items[items.length - 1]);
}

function run(cmd, args, opts = {}) {
  console.log(`> ${path.basename(cmd)} ${args.slice(0, 6).join(" ")}${args.length > 6 ? " ..." : ""}`);
  execFileSync(cmd, args, { stdio: "inherit", ...opts });
}

function main() {
  if (!fs.existsSync(path.join(WWW_DIR, "family-quest-arcade", "index.html"))) {
    throw new Error("Bundled www/ not found! Run `node android/scripts/bundle-www.mjs` first.");
  }

  const javaHome = findJavaHome();
  const java = javaHome ? path.join(javaHome, "bin", exe("java")) : exe("java");
  const javac = javaHome ? path.join(javaHome, "bin", exe("javac")) : exe("javac");
  const keytool = javaHome ? path.join(javaHome, "bin", exe("keytool")) : exe("keytool");
  const jar = javaHome ? path.join(javaHome, "bin", exe("jar")) : exe("jar");
  const envWithJava = javaHome
    ? { ...process.env, JAVA_HOME: javaHome, PATH: `${path.join(javaHome, "bin")}${path.delimiter}${process.env.PATH}` }
    : process.env;

  const sdk = findAndroidSdk();
  const buildTools = latestSubdir(path.join(sdk, "build-tools"));
  const platformDir = fs.existsSync(path.join(sdk, "platforms", "android-34"))
    ? path.join(sdk, "platforms", "android-34")
    : latestSubdir(path.join(sdk, "platforms"));
  const androidJar = path.join(platformDir, "android.jar");

  const aapt2 = path.join(buildTools, exe("aapt2"));
  const d8Jar = path.join(buildTools, "lib", "d8.jar");
  const zipalign = path.join(buildTools, exe("zipalign"));
  const apksignerJar = path.join(buildTools, "lib", "apksigner.jar");

  console.log(`Using SDK: ${sdk}`);
  console.log(`Build-Tools: ${path.basename(buildTools)} | Platform: ${path.basename(platformDir)}`);

  const resCompiled = path.join(BUILD_DIR, "res-compiled.zip");
  const genDir = path.join(BUILD_DIR, "gen");
  const classesDir = path.join(BUILD_DIR, "classes");
  const dexDir = path.join(BUILD_DIR, "dex");
  const assetsStaging = path.join(BUILD_DIR, "assets-staging");
  const unsignedApk = path.join(BUILD_DIR, "app-unsigned.apk");
  const alignedApk = path.join(BUILD_DIR, "app-aligned.apk");
  const finalApk = path.join(BUILD_DIR, "family-quest-arcade-offline.apk");

  for (const d of [genDir, classesDir, dexDir]) {
    fs.rmSync(d, { recursive: true, force: true });
    fs.mkdirSync(d, { recursive: true });
  }
  for (const f of [resCompiled, unsignedApk, alignedApk, finalApk]) {
    fs.rmSync(f, { force: true });
  }

  // 1. Compile Android resources
  run(aapt2, ["compile", "--dir", path.join(ANDROID_DIR, "res"), "-o", resCompiled]);

  // 2. Link resources + bundle assets/www/ cleanly via aapt2 -A
  fs.rmSync(assetsStaging, { recursive: true, force: true });
  fs.mkdirSync(assetsStaging, { recursive: true });
  // Symlink or rename/point -A to a staging dir containing `www/`
  const linkArgs = [
    "link",
    "-I", androidJar,
    "--manifest", path.join(ANDROID_DIR, "AndroidManifest.xml"),
    "--min-sdk-version", "21",
    "--target-sdk-version", "34",
    "--version-code", String(process.env.APK_VERSION_CODE || "1"),
    "--version-name", String(process.env.APK_VERSION_NAME || "1.0.0"),
    "--java", genDir,
    "-A", BUILD_DIR, // Note: we use a dedicated staging dir below so only `www/` goes into assets/
    "-o", unsignedApk,
    resCompiled
  ];
  // Move www into assets-staging/www temporarily so -A ONLY packages assets/www/
  const stagedWww = path.join(assetsStaging, "www");
  fs.renameSync(WWW_DIR, stagedWww);
  linkArgs[linkArgs.indexOf("-A") + 1] = assetsStaging;
  try {
    run(aapt2, linkArgs);
  } finally {
    fs.renameSync(stagedWww, WWW_DIR);
  }

  // 3. Compile Java sources (Java 8 bytecode for Android 5.0+ API 21 compatibility)
  const javaFiles = [
    path.join(ANDROID_DIR, "java", "io", "github", "jacobbeasley", "familyarcade", "LocalAssetServer.java"),
    path.join(ANDROID_DIR, "java", "io", "github", "jacobbeasley", "familyarcade", "MainActivity.java")
  ];
  const rJava = path.join(genDir, "io", "github", "jacobbeasley", "familyarcade", "R.java");
  if (fs.existsSync(rJava)) javaFiles.push(rJava);

  run(javac, [
    "--release", "8",
    "-classpath", androidJar,
    "-d", classesDir,
    ...javaFiles
  ], { env: envWithJava });

  // 4. Dex classes with d8 (--min-api 21)
  const classFiles = [];
  const walkClasses = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walkClasses(p);
      else if (e.name.endsWith(".class")) classFiles.push(p);
    }
  };
  walkClasses(classesDir);

  run(java, ["-cp", d8Jar, "com.android.tools.r8.D8", "--min-api", "21", "--lib", androidJar, "--output", dexDir, ...classFiles], { env: envWithJava });

  // 5. Add classes.dex into unsigned APK
  run(jar, ["uf", unsignedApk, "-C", dexDir, "classes.dex"], { env: envWithJava });

  // 6. Align APK with zipalign
  run(zipalign, ["-f", "-p", "4", unsignedApk, alignedApk]);

  // 7. Create or use release keystore & sign with v1 + v2 + v3 (Android 5.0 - Android 15+)
  const keystorePath = process.env.ANDROID_KEYSTORE_PATH || path.join(BUILD_DIR, "fqa-release.jks");
  const ksPass = process.env.ANDROID_KEYSTORE_PASS || "familyquest2026";
  const ksAlias = process.env.ANDROID_KEY_ALIAS || "fqa_release";
  if (!fs.existsSync(keystorePath)) {
    run(keytool, [
      "-genkeypair", "-v",
      "-keystore", keystorePath,
      "-storepass", ksPass,
      "-keypass", ksPass,
      "-alias", ksAlias,
      "-keyalg", "RSA",
      "-keysize", "2048",
      "-validity", "10000",
      "-dname", "CN=Family Quest Arcade, OU=OpenSource, O=Jacob Beasley, L=US, S=US, C=US"
    ], { env: envWithJava });
  }

  run(java, [
    "-jar", apksignerJar,
    "sign",
    "--ks", keystorePath,
    "--ks-pass", `pass:${ksPass}`,
    "--key-pass", `pass:${ksPass}`,
    "--ks-key-alias", ksAlias,
    "--v1-signing-enabled", "true",
    "--v2-signing-enabled", "true",
    "--v3-signing-enabled", "true",
    "--out", finalApk,
    alignedApk
  ], { env: envWithJava });

  // 8. Verify APK signature
  run(java, ["-jar", apksignerJar, "verify", "--verbose", finalApk], { env: envWithJava });

  const mb = (fs.statSync(finalApk).size / 1048576).toFixed(2);
  console.log(`\n✅ BUILT & VERIFIED OFFLINE APK: ${finalApk} (${mb} MB)`);
}

main();
