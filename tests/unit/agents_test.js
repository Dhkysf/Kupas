"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { ROOT } = require("../helpers/harness");

const VALID_TRIGGERS = new Set(["always_on", "glob", "model_decision", "manual"]);

function parseFrontmatter(text) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return null;
  const fields = {};
  for (const line of match[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (kv) fields[kv[1]] = kv[2].trim();
  }
  return fields;
}

module.exports = (test, assert) => {
  test("agents: AGENTS.md size, no frontmatter, required headings, valid doc links", () => {
    const agentsPath = path.join(ROOT, "AGENTS.md");
    const stat = fs.statSync(agentsPath);
    assert.ok(stat.size <= 9000, `AGENTS.md is ${stat.size} bytes (> 9000)`);

    const text = fs.readFileSync(agentsPath, "utf8");
    assert.ok(!text.startsWith("---"), "AGENTS.md must not have YAML frontmatter");

    const requiredHeadings = [
      "## 1. Project",
      "## 2. Hard constraints",
      "## 3. Public repo hygiene",
      "## 4. Ponytail",
      "## 6. Verification",
      "## 7. Git and commits",
      "## Where to find more"
    ];
    for (const heading of requiredHeadings) {
      assert.ok(text.includes(heading), `AGENTS.md missing heading: ${heading}`);
    }

    const section = text.split("## Where to find more")[1] || "";
    for (const m of section.matchAll(/`([^`]+)`/g)) {
      if (!m[1].includes("/") && !m[1].endsWith(".md")) continue;
      const target = path.join(ROOT, m[1]);
      assert.ok(fs.existsSync(target), `AGENTS.md links missing path: ${m[1]}`);
    }
  });

  test("agents: every rule in .agents/rules/ has valid trigger frontmatter and <= 12000 bytes", () => {
    const rulesDir = path.join(ROOT, ".agents", "rules");
    const files = fs.readdirSync(rulesDir).filter((f) => f.endsWith(".md"));
    assert.ok(files.length > 0, "Expected at least one rule file");

    for (const file of files) {
      const full = path.join(rulesDir, file);
      const stat = fs.statSync(full);
      assert.ok(stat.size <= 12000, `${file} is ${stat.size} bytes (> 12000)`);

      const fm = parseFrontmatter(fs.readFileSync(full, "utf8"));
      assert.ok(fm, `${file} missing YAML frontmatter`);
      assert.ok(VALID_TRIGGERS.has(fm.trigger), `${file} invalid trigger: ${fm.trigger}`);
    }
  });

  test("agents: every skill in .agents/skills/ has name and description", () => {
    const skillsDir = path.join(ROOT, ".agents", "skills");
    const dirs = fs.readdirSync(skillsDir, { withFileTypes: true }).filter((d) => d.isDirectory());
    assert.ok(dirs.length > 0, "Expected at least one skill");

    for (const dir of dirs) {
      const skillFile = path.join(skillsDir, dir.name, "SKILL.md");
      assert.ok(fs.existsSync(skillFile), `Missing SKILL.md in ${dir.name}`);
      const fm = parseFrontmatter(fs.readFileSync(skillFile, "utf8"));
      assert.ok(fm && fm.name, `${dir.name}/SKILL.md missing name`);
      assert.ok(fm && fm.description, `${dir.name}/SKILL.md missing description`);
    }
  });
};
