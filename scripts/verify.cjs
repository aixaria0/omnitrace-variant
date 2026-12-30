"use strict";
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const assert = require("node:assert/strict");
const out = path.resolve(process.argv[2] || "dist");
const expected = ["app.js", "evidence.js", "index.html", "styles.css"];
const records = JSON.parse(fs.readFileSync(path.join(out, "manifest.json"), "utf8"));
assert.deepEqual(records.map((record) => record.name), expected);
assert.deepEqual(fs.readdirSync(out).sort(), [...expected, "manifest.json"].sort());
for (const record of records) {
  const entry = path.join(out, record.name);
  assert(fs.lstatSync(entry).isFile() && !fs.lstatSync(entry).isSymbolicLink());
  const bytes = fs.readFileSync(entry);
  assert.equal(bytes.length, record.bytes);
  assert.equal(crypto.createHash("sha256").update(bytes).digest("hex"), record.sha256);
  assert.deepEqual(bytes, fs.readFileSync(path.join("site", record.name)), "artifact differs from source");
}
console.log("Exact artifact set, sizes, source bytes and SHA-256 verified.");
