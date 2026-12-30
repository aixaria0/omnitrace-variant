"use strict";

const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const cp = require("node:child_process");

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(file) : [file];
  });
}
for (const file of ["site", "scripts", "tests"].flatMap(walk)) {
  const contents = fs.readFileSync(file, "utf8");
  assert(!contents.split("\n").some((line) => /[ \t]+$/u.test(line)), "trailing whitespace: " + file);
  if (/\.(?:js|cjs)$/u.test(file)) {
    cp.execFileSync(process.execPath, ["--check", file]);
  }
  if (file.startsWith("site/")) {
    assert(!/https?:\/\/|\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|\.innerHTML\s*=|document\.write\s*\(|\beval\s*\(/u.test(contents),
      "prohibited remote or unsafe HTML sink: " + file);
  }
}
const html = fs.readFileSync("site/index.html", "utf8");
assert(html.includes("connect-src 'none'"));
assert(!/\son\w+\s*=/iu.test(html), "inline handler");
console.log("All active scripts checked; browser sources contain no remote endpoints or unsafe HTML sinks.");
