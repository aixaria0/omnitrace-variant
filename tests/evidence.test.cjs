"use strict";
const assert = require("node:assert/strict");
const test = require("node:test");
const crypto = require("node:crypto");
const api = require("../site/evidence.js");
const row = (id = "a", overrides = {}) => ({ id, timestamp: "2026-01-02T01:02:03Z", source: "fixture", description: "inert", ...overrides });

test("canonical chronology and independent digests", async () => {
  const a = row("a"), b = row("b", { timestamp: "2026-01-01T00:00:00Z" });
  const input = api.parse(JSON.stringify([a, b]), "json");
  const report = await api.report(input);
  assert.deepEqual(input.map((x) => x.id), ["b", "a"]);
  assert.equal(report.datasetSha256, crypto.createHash("sha256").update(JSON.stringify(input)).digest("hex"));
  assert.equal(report.records[0].sha256, crypto.createHash("sha256").update(JSON.stringify(input[0])).digest("hex"));
  const swapped = await api.report([a, b].reverse());
  assert.equal(report.datasetSha256, swapped.datasetSha256);
  assert.notEqual(report.datasetSha256, (await api.report([a, row("b", { description: "changed" })])).datasetSha256);
});

test("strict CSV with escaped quotes, embedded commas and CRLF", async () => {
  const csv = 'id,timestamp,source,description\r\na,2026-01-02T01:02:03Z,fixture,"one, ""two""\nthree"\r\n';
  const records = api.parse(csv, "csv");
  assert.equal(records[0].description, 'one, "two"\nthree');
  assert.equal((await api.report(records)).datasetSha256,
    (await api.report(api.parse(JSON.stringify([row("a", { description: 'one, "two"\nthree' })]), "json"))).datasetSha256);
});

test("malformed and oversized inputs fail closed", () => {
  for (const value of ["{}", "[]", "[", JSON.stringify([row("a"), row("a")]),
    JSON.stringify([row("a", { unexpected: "no" })]),
    JSON.stringify([row("a", { timestamp: "2026-02-30T00:00:00Z" })]),
    JSON.stringify([row("a", { timestamp: "2026-01-02T00:00:00+00:00" })]),
    JSON.stringify([row("a", { description: "x".repeat(1001) })]),
    JSON.stringify([row("a", { source: "\u0000" })]),
    JSON.stringify([row("a", { id: 5 })]),
    JSON.stringify(Array.from({ length: 1001 }, (_, i) => row(String(i))))]) {
    assert.throws(() => api.parse(value, "json"));
  }
  assert.throws(() => api.parse("x".repeat(api.MAX_BYTES + 1), "json"));
  for (const csv of ['id,timestamp,source,description\na,2026-01-02T01:02:03Z,fixture,"bad',
    'id,timestamp,source,description\na,2026-01-02T01:02:03Z,fixture,"ok"x',
    'description,id,timestamp,source\na,b,c,d']) assert.throws(() => api.parse(csv, "csv"));
});

test("filter is local and treats markup as inert text", () => {
  const payload = '<img src=x onerror=alert(1)>';
  const records = api.parse(JSON.stringify([row("x", { description: payload }), row("y", { source: "other" })]), "json");
  assert.equal(records[0].description, payload);
  assert.equal(api.filter(records, "onerror", "").length, 1);
  assert.equal(api.filter(records, "", "other")[0].id, "y");
  assert.equal(api.filter(records, "missing", "").length, 0);
});
