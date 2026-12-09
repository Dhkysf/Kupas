"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const zlib = require("node:zlib");
const { ROOT } = require("../helpers/harness");
const { pack, validatePath } = require("../../tools/pack");

function parseCentralDirectory(zipBuf) {
  let eocdOffset = -1;
  for (let i = zipBuf.length - 22; i >= 0; i -= 1) {
    if (zipBuf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) throw new Error("EOCD not found");

  const totalEntries = zipBuf.readUInt16LE(eocdOffset + 10);
  const cdOffset = zipBuf.readUInt32LE(eocdOffset + 16);
  const entries = [];
  let pos = cdOffset;

  for (let i = 0; i < totalEntries; i += 1) {
    if (zipBuf.readUInt32LE(pos) !== 0x02014b50) {
      throw new Error(`Bad central directory signature at ${pos}`);
    }
    const compSize = zipBuf.readUInt32LE(pos + 20);
    const nameLen = zipBuf.readUInt16LE(pos + 28);
    const extraLen = zipBuf.readUInt16LE(pos + 30);
    const commentLen = zipBuf.readUInt16LE(pos + 32);
    const localOffset = zipBuf.readUInt32LE(pos + 42);
    const name = zipBuf.subarray(pos + 46, pos + 46 + nameLen).toString("utf8");

    if (zipBuf.readUInt32LE(localOffset) !== 0x04034b50) {
      throw new Error(`Bad local header signature for ${name}`);
    }
    const localNameLen = zipBuf.readUInt16LE(localOffset + 26);
    const localExtraLen = zipBuf.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    const compressed = zipBuf.subarray(dataStart, dataStart + compSize);

    entries.push({ name, compressed });
    pos += 46 + nameLen + extraLen + commentLen;
  }

  return entries;
}

module.exports = (test, assert) => {
  test("pack: builds deterministic allowlisted zip with valid central directory", () => {
    const tmp1 = fs.mkdtempSync(path.join(os.tmpdir(), "kupas-pack-1-"));
    const tmp2 = fs.mkdtempSync(path.join(os.tmpdir(), "kupas-pack-2-"));
    try {
      const res1 = pack({ rootDir: ROOT, outDir: tmp1 });
      const res2 = pack({ rootDir: ROOT, outDir: tmp2 });

      assert.equal(res1.sha256, res2.sha256, "Two pack runs must produce identical SHA-256");
      const buf1 = fs.readFileSync(res1.zipPath);
      const buf2 = fs.readFileSync(res2.zipPath);
      assert.equal(Buffer.compare(buf1, buf2), 0, "Two pack runs must produce identical bytes");

      const entries = parseCentralDirectory(buf1);
      const names = entries.map((e) => e.name);
      assert.deepEqual(names, res1.files);

      for (const name of names) {
        assert.ok(!name.includes(".."), `Unexpected .. in ${name}`);
        assert.ok(!name.split("/").some((p) => p.startsWith(".")), `Dotfile in zip: ${name}`);
        assert.ok(!/^(?:tests|tools|docs|\.agents|dist)\//.test(name), `Forbidden dir in zip: ${name}`);
      }

      assert.ok(names.includes("manifest.json"));
      assert.ok(names.includes("LICENSE"));
      assert.ok(names.includes("PRIVACY.md"));
      assert.ok(names.includes("_locales/en/messages.json"));
      assert.ok(names.includes("_locales/id/messages.json"));
      assert.ok(names.includes("icons/icon-16.png"));
      assert.ok(names.includes("icons/icon-128.png"));
      assert.ok(names.includes("src/background/worker.js"));
      assert.ok(names.includes("src/panel/panel.js"));

      const manifestEntry = entries.find((e) => e.name === "manifest.json");
      const inflated = JSON.parse(zlib.inflateRawSync(manifestEntry.compressed).toString("utf8"));
      assert.equal(inflated.version, res1.version);
    } finally {
      fs.rmSync(tmp1, { recursive: true, force: true });
      fs.rmSync(tmp2, { recursive: true, force: true });
    }
  });

  test("pack: refuses missing allowlisted files, dotfiles, and forbidden paths", () => {
    for (const bad of [
      "../manifest.json",
      "tests/run_all.js",
      "tools/pack.js",
      "docs/PLAN.md",
      ".agents/rules/testing.md",
      ".gitignore",
      "src/.secret.js"
    ]) {
      assert.throws(() => validatePath(bad), /Invalid|Forbidden/);
    }

    const fakeRoot = fs.mkdtempSync(path.join(os.tmpdir(), "kupas-pack-bad-"));
    const outDir = path.join(fakeRoot, "out");
    try {
      fs.writeFileSync(path.join(fakeRoot, "manifest.json"), JSON.stringify({ version: "0.1.0" }));
      fs.writeFileSync(path.join(fakeRoot, "LICENSE"), "MIT");
      assert.throws(() => pack({ rootDir: fakeRoot, outDir }), /Missing required file: PRIVACY\.md/);
    } finally {
      fs.rmSync(fakeRoot, { recursive: true, force: true });
    }
  });
};
