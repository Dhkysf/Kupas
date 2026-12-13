"use strict";

const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");
const crypto = require("node:crypto");

const TARGETS = ["chrome", "firefox"];
const FORBIDDEN_TOP = new Set(["tests", "tools", "docs", ".agents", "dist"]);
const REQUIRED_FILES = ["manifest.json", "LICENSE", "PRIVACY.md"];
const REQUIRED_DIRS = ["_locales", "src"];

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function validatePath(relPath) {
  const norm = String(relPath || "").replace(/\\/g, "/");
  if (!norm || norm.startsWith("/")) {
    throw new Error(`Invalid archive path: ${relPath}`);
  }
  const parts = norm.split("/");
  if (FORBIDDEN_TOP.has(parts[0])) {
    throw new Error(`Forbidden path in archive: ${norm}`);
  }
  for (const part of parts) {
    if (!part || part === "." || part === ".." || part.startsWith(".")) {
      throw new Error(`Forbidden path segment in archive: ${norm}`);
    }
  }
  return norm;
}

function walkAllowlistedDir(rootDir, dirRel) {
  const fullDir = path.join(rootDir, dirRel);
  if (!fs.existsSync(fullDir) || !fs.statSync(fullDir).isDirectory()) {
    throw new Error(`Missing required directory: ${dirRel}`);
  }
  const out = [];
  function visit(absDir, relBase) {
    const entries = fs.readdirSync(absDir, { withFileTypes: true });
    for (const entry of entries) {
      const rel = validatePath(`${relBase}/${entry.name}`);
      const abs = path.join(absDir, entry.name);
      if (entry.isSymbolicLink()) {
        throw new Error(`Symlinks are not allowed: ${rel}`);
      }
      if (entry.isDirectory()) {
        visit(abs, rel);
      } else if (entry.isFile()) {
        out.push(rel);
      }
    }
  }
  visit(fullDir, validatePath(dirRel));
  if (out.length === 0) {
    throw new Error(`Allowlisted directory is empty: ${dirRel}`);
  }
  return out;
}

function collectAllowlistedFiles(rootDir, manifest) {
  const files = new Set();

  for (const rel of REQUIRED_FILES) {
    const norm = validatePath(rel);
    const full = path.join(rootDir, norm);
    if (!fs.existsSync(full) || !fs.statSync(full).isFile()) {
      throw new Error(`Missing required file: ${norm}`);
    }
    files.add(norm);
  }

  for (const dirRel of REQUIRED_DIRS) {
    for (const rel of walkAllowlistedDir(rootDir, dirRel)) {
      files.add(rel);
    }
  }

  const iconsDir = path.join(rootDir, "icons");
  if (!fs.existsSync(iconsDir) || !fs.statSync(iconsDir).isDirectory()) {
    throw new Error("Missing required directory: icons");
  }
  let pngCount = 0;
  for (const entry of fs.readdirSync(iconsDir, { withFileTypes: true })) {
    const rel = validatePath(`icons/${entry.name}`);
    if (entry.isSymbolicLink() || !entry.isFile()) {
      throw new Error(`Unexpected entry in icons/: ${rel}`);
    }
    if (!entry.name.endsWith(".png")) {
      throw new Error(`Only .png files are allowed in icons/: ${rel}`);
    }
    files.add(rel);
    pngCount += 1;
  }
  if (pngCount === 0) {
    throw new Error("No .png files found in icons/");
  }

  const declaredIcons = [
    ...Object.values(manifest.icons || {}),
    ...Object.values((manifest.action && manifest.action.default_icon) || {})
  ];
  for (const iconRel of declaredIcons) {
    const norm = validatePath(iconRel);
    if (!files.has(norm)) {
      throw new Error(`Manifest icon missing from allowlist: ${norm}`);
    }
  }

  return [...files].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

function buildZip(entries) {
  const sorted = [...entries].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  // Fixed DOS timestamp: 1980-01-01 00:00:00
  const modTime = 0x0000;
  const modDate = 0x0021;
  const flags = 0x0800; // UTF-8 filename

  for (const entry of sorted) {
    const name = validatePath(entry.name);
    const nameBuf = Buffer.from(name, "utf8");
    const raw = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(entry.data);
    const compressed = zlib.deflateRawSync(raw, { level: 9 });
    const crc = crc32(raw);

    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(flags, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt16LE(modTime, 10);
    local.writeUInt16LE(modDate, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    nameBuf.copy(local, 30);

    localParts.push(local, compressed);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(0x0314, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(flags, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(modTime, 12);
    central.writeUInt16LE(modDate, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(raw.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE((0o100644 << 16) >>> 0, 38);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);

    centralParts.push(central);
    offset += local.length + compressed.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(sorted.length, 8);
  eocd.writeUInt16LE(sorted.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuf, eocd]);
}

function buildManifestForTarget(manifest, target) {
  if (!TARGETS.includes(target)) {
    throw new Error(`Invalid target: ${target} (expected chrome or firefox)`);
  }
  const out = {};
  for (const [key, val] of Object.entries(manifest)) {
    if (target === "chrome" && key === "browser_specific_settings") continue;
    if (target === "firefox" && key === "minimum_chrome_version") continue;
    if (key === "background" && val && typeof val === "object") {
      const bg = {};
      for (const [bgKey, bgVal] of Object.entries(val)) {
        if (target === "chrome" && bgKey === "scripts") continue;
        if (target === "firefox" && bgKey === "service_worker") continue;
        bg[bgKey] = bgVal;
      }
      if (target === "chrome" && (typeof bg.service_worker !== "string" || !bg.service_worker)) {
        throw new Error("manifest.background.service_worker is required for chrome");
      }
      if (target === "firefox" && (!Array.isArray(bg.scripts) || bg.scripts.length === 0)) {
        throw new Error("manifest.background.scripts is required for firefox");
      }
      out[key] = bg;
      continue;
    }
    out[key] = val;
  }
  if (target === "firefox" && !out.browser_specific_settings?.gecko?.id) {
    throw new Error("manifest.browser_specific_settings.gecko.id is required for firefox");
  }
  return JSON.stringify(out, null, 2) + "\n";
}

function packTarget({ resolvedRoot, resolvedOut, manifest, files, target }) {
  const manifestJson = buildManifestForTarget(manifest, target);
  const entries = files.map((name) => ({
    name,
    data:
      name === "manifest.json"
        ? Buffer.from(manifestJson, "utf8")
        : fs.readFileSync(path.join(resolvedRoot, name))
  }));
  const zipBuf = buildZip(entries);

  fs.mkdirSync(resolvedOut, { recursive: true });
  const zipPath = path.join(resolvedOut, `kupas-${manifest.version}-${target}.zip`);
  fs.writeFileSync(zipPath, zipBuf);
  const sha256 = crypto.createHash("sha256").update(zipBuf).digest("hex");

  return {
    target,
    zipPath,
    version: manifest.version,
    files,
    size: zipBuf.length,
    sha256
  };
}

function pack({ rootDir = path.resolve(__dirname, ".."), outDir, target } = {}) {
  if (target !== undefined && !TARGETS.includes(target)) {
    throw new Error(`Invalid target: ${target} (expected chrome or firefox)`);
  }
  const resolvedRoot = path.resolve(rootDir);
  const resolvedOut = path.resolve(outDir || path.join(resolvedRoot, "dist"));
  const manifestPath = path.join(resolvedRoot, "manifest.json");
  if (!fs.existsSync(manifestPath)) {
    throw new Error("Missing required file: manifest.json");
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  if (typeof manifest.version !== "string" || !/^\d+\.\d+\.\d+$/.test(manifest.version)) {
    throw new Error(`Invalid manifest.json version: ${manifest.version}`);
  }

  const files = collectAllowlistedFiles(resolvedRoot, manifest);
  if (target) {
    return packTarget({ resolvedRoot, resolvedOut, manifest, files, target });
  }
  return {
    chrome: packTarget({ resolvedRoot, resolvedOut, manifest, files, target: "chrome" }),
    firefox: packTarget({ resolvedRoot, resolvedOut, manifest, files, target: "firefox" })
  };
}

function parseCliTarget(argv) {
  let target;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--target") {
      target = argv[i + 1];
      if (!target) throw new Error("Missing value for --target");
      i += 1;
    } else if (arg.startsWith("--target=")) {
      target = arg.slice("--target=".length);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  if (target !== undefined && !TARGETS.includes(target)) {
    throw new Error(`Invalid target: ${target} (expected chrome or firefox)`);
  }
  return target;
}

function printResult(res) {
  console.log(`=== ${res.target} ===`);
  for (const file of res.files) {
    console.log(file);
  }
  console.log(`Files: ${res.files.length}`);
  console.log(`Output: ${path.relative(process.cwd(), res.zipPath).replace(/\\/g, "/")}`);
  console.log(`Size: ${res.size} bytes`);
  console.log(`SHA-256: ${res.sha256}`);
}

if (require.main === module) {
  try {
    const target = parseCliTarget(process.argv.slice(2));
    const out = pack({ target });
    if (target) {
      printResult(out);
    } else {
      printResult(out.chrome);
      printResult(out.firefox);
    }
  } catch (err) {
    console.error(err && err.message ? err.message : String(err));
    process.exit(1);
  }
}

module.exports = { pack, buildManifestForTarget, validatePath, buildZip };
