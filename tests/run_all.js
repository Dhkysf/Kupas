"use strict";

const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

const unitDir = path.join(__dirname, "unit");
const files = fs
  .readdirSync(unitDir)
  .filter((name) => name.endsWith("_test.js"))
  .sort();

const queue = [];

function test(name, fn) {
  queue.push({ name, fn });
}

for (const file of files) {
  const register = require(path.join(unitDir, file));
  if (typeof register === "function") {
    register(test, assert);
  }
}

(async () => {
  let passed = 0;
  let failed = 0;

  for (const item of queue) {
    try {
      await item.fn();
      passed += 1;
      console.log(`PASS ${item.name}`);
    } catch (err) {
      failed += 1;
      console.error(`FAIL ${item.name}`);
      console.error(err && err.stack ? err.stack : String(err));
    }
  }

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed > 0 || passed === 0) {
    process.exitCode = 1;
  }
})();
