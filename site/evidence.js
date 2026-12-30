"use strict";

(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.OmniEvidence = api;
})(globalThis, function () {
  const SCHEMA = "omni-evidence/v1";
  const MAX_BYTES = 512 * 1024;
  const MAX_RECORDS = 1000;
  const FIELDS = ["id", "timestamp", "source", "description"];
  const LIMITS = { id: 80, timestamp: 24, source: 120, description: 1000 };
  const encoder = new TextEncoder();
  const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;

  function checkSize(text) {
    if (typeof text !== "string" || text.length > MAX_BYTES || encoder.encode(text).length > MAX_BYTES) {
      throw new Error("Input exceeds the 512 KiB limit or is not text.");
    }
  }

  function validateRecord(item, index) {
    const row = index + 1;
    if (!item || typeof item !== "object" || Array.isArray(item) ||
        Object.keys(item).length !== FIELDS.length ||
        !FIELDS.every((key) => Object.hasOwn(item, key))) {
      throw new Error("Record " + row + " must contain exactly id, timestamp, source, description.");
    }
    const record = {};
    for (const field of FIELDS) {
      const value = item[field];
      if (typeof value !== "string" || !value.trim() ||
          value.length > LIMITS[field] || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(value)) {
        throw new Error("Record " + row + ": invalid " + field + ".");
      }
      record[field] = value;
    }
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/u.test(record.timestamp)) {
      throw new Error("Record " + row + ": timestamp must be UTC ISO 8601.");
    }
    const when = new Date(record.timestamp);
    const expected = record.timestamp.length === 20
      ? record.timestamp.replace("Z", ".000Z") : record.timestamp;
    if (!Number.isFinite(when.getTime()) || when.toISOString() !== expected) {
      throw new Error("Record " + row + ": timestamp is not a valid calendar time.");
    }
    record.timestamp = expected;
    return Object.freeze(record);
  }

  function normalize(rows) {
    if (!Array.isArray(rows) || rows.length === 0 || rows.length > MAX_RECORDS) {
      throw new Error("Import must contain between 1 and 1000 records.");
    }
    const ids = new Set();
    const records = rows.map((item, index) => {
      const record = validateRecord(item, index);
      if (ids.has(record.id)) throw new Error("Duplicate record ID at row " + (index + 1) + ".");
      ids.add(record.id);
      return record;
    });
    return Object.freeze(records.sort((a, b) =>
      compare(a.timestamp, b.timestamp) || compare(a.id, b.id)));
  }

  function parseCsv(text) {
    checkSize(text);
    const rows = [];
    let row = [], cell = "", quoted = false, closed = false;
    function finishCell() {
      row.push(cell);
      cell = "";
      closed = false;
      if (row.length > FIELDS.length) throw new Error("CSV contains too many columns.");
    }
    function finishRow() {
      finishCell();
      if (row.length !== FIELDS.length) throw new Error("CSV must have four columns.");
      rows.push(row);
      row = [];
      if (rows.length > MAX_RECORDS + 1) throw new Error("CSV contains too many records.");
    }
    for (let i = 0; i < text.length; i += 1) {
      const char = text[i];
      if (quoted) {
        if (char === '"') {
          if (text[i + 1] === '"') { cell += '"'; i += 1; }
          else { quoted = false; closed = true; }
        } else cell += char;
      } else if (char === ",") finishCell();
      else if (char === "\n" || char === "\r") {
        if (char === "\r" && text[i + 1] === "\n") i += 1;
        finishRow();
      } else if (char === '"' && cell === "" && !closed) quoted = true;
      else if (char === '"' || closed) throw new Error("Invalid CSV quote placement.");
      else cell += char;
    }
    if (quoted) throw new Error("Unclosed CSV quote.");
    if (row.length || cell.length || closed) finishRow();
    const header = rows.shift();
    if (!header || header.some((field, index) => field !== FIELDS[index])) {
      throw new Error("CSV header must be id,timestamp,source,description.");
    }
    return normalize(rows.map((values) => Object.fromEntries(
      FIELDS.map((field, index) => [field, values[index]]))));
  }

  function parse(text, format) {
    checkSize(text);
    if (format === "csv") return parseCsv(text);
    if (format !== "json") throw new Error("Choose JSON or CSV.");
    let items;
    try { items = JSON.parse(text); } catch { throw new Error("Invalid JSON."); }
    return normalize(items);
  }

  async function sha256(text) {
    if (!globalThis.crypto?.subtle) throw new Error("SHA-256 unavailable: open with a modern browser or localhost.");
    const bytes = await globalThis.crypto.subtle.digest("SHA-256", encoder.encode(text));
    return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
  }

  async function report(rows) {
    const records = normalize(rows);
    const datasetSha256 = await sha256(JSON.stringify(records));
    const hashed = await Promise.all(records.map(async (record) => ({
      ...record, sha256: await sha256(JSON.stringify(record))
    })));
    return {
      schema: SCHEMA,
      scope: "Local supplied records; hashes establish content integrity, not truth or source authenticity.",
      recordCount: records.length,
      datasetSha256,
      records: hashed
    };
  }

  function filter(records, keyword, source) {
    const query = keyword.trim().toLowerCase();
    return records.filter((record) => (!source || record.source === source) &&
      (!query || FIELDS.some((field) => record[field].toLowerCase().includes(query))));
  }

  return Object.freeze({ SCHEMA, MAX_BYTES, MAX_RECORDS, parse, report, filter });
});
