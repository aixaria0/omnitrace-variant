"use strict";
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const names = ["app.js", "evidence.js", "index.html", "styles.css"];
const out = path.resolve(process.argv[2] || "dist");
if (fs.existsSync(out)) {
  const entries = fs.readdirSync(out);
  if (entries.length) throw new Error("Output directory must be empty; remove the old artifact explicitly.");
}
fs.mkdirSync(out, { recursive: true });
const manifest = names.map((name) => {
  const bytes = fs.readFileSync(path.join("site", name));
  fs.writeFileSync(path.join(out, name), bytes);
  return { name, bytes: bytes.length, sha256: crypto.createHash("sha256").update(bytes).digest("hex") };
});
fs.writeFileSync(path.join(out, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
console.log("Built portable static artifact.");
