"use strict";
const { test } = require("node:test");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const cp = require("node:child_process");
const assert = require("node:assert/strict");
test("portable artifact deterministic and tampering rejected", (t) => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "omni-build-"));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
  const a = path.join(temp, "a"), b = path.join(temp, "b");
  function run(script, out) { return cp.execFileSync(process.execPath, ["scripts/" + script + ".cjs", out], { stdio: "pipe" }); }
  run("build", a); run("build", b);
  run("verify", a); run("verify", b);
  assert.deepEqual(fs.readFileSync(path.join(a, "manifest.json")), fs.readFileSync(path.join(b, "manifest.json")));
  fs.appendFileSync(path.join(a, "index.html"), "\n");
  assert.throws(() => run("verify", a));
  assert.throws(() => run("build", b));
});
