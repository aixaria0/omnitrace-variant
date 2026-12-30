"use strict";

const $ = (id) => document.getElementById(id);
const api = globalThis.OmniEvidence;
let records = [], audit = null, generation = 0;

function status(message, bad = false) {
  $("status").textContent = message;
  $("status").classList.toggle("error", bad);
}

function render() {
  const list = $("timeline");
  list.replaceChildren();
  const visible = api.filter(records, $("search").value, $("source").value);
  $("visible").textContent = visible.length + " of " + records.length + " records";
  for (const record of visible) {
    const article = document.createElement("article");
    article.className = "event";
    const time = document.createElement("time");
    time.dateTime = record.timestamp;
    time.textContent = record.timestamp;
    const text = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = record.id + " · " + record.source;
    const description = document.createElement("p");
    description.textContent = record.description;
    const witness = document.createElement("code");
    witness.textContent = audit.records.find((item) => item.id === record.id).sha256;
    text.append(title, description, witness);
    article.append(time, text);
    list.append(article);
  }
}

function clear() {
  generation += 1;
  records = [];
  audit = null;
  $("file").value = "";
  $("payload").value = "";
  $("search").value = "";
  $("source").replaceChildren(new Option("All source labels", ""));
  $("count").textContent = "0";
  $("sources").textContent = "0";
  $("digest").textContent = "Awaiting record set";
  $("export").disabled = true;
  status("No records loaded.");
  render();
}

async function load(text, format, ticket = ++generation) {
  try {
    const next = api.parse(text, format);
    const nextAudit = await api.report(next);
    if (ticket !== generation) return;
    records = next;
    audit = nextAudit;
    const sources = [...new Set(records.map((record) => record.source))].sort();
    $("source").replaceChildren(new Option("All source labels", ""));
    for (const source of sources) $("source").add(new Option(source, source));
    $("search").value = "";
    $("count").textContent = String(records.length);
    $("sources").textContent = String(sources.length);
    $("digest").textContent = audit.datasetSha256;
    $("export").disabled = false;
    status("Validated " + records.length + " local records.");
    render();
  } catch (error) {
    if (ticket === generation) status(error.message + " Previous record set unchanged.", true);
  }
}

$("file").addEventListener("change", async () => {
  const ticket = ++generation;
  const file = $("file").files[0];
  if (!file) return;
  if (file.size > api.MAX_BYTES) { status("Input exceeds 512 KiB.", true); return; }
  const format = file.name.toLowerCase().endsWith(".csv") ? "csv" :
    file.name.toLowerCase().endsWith(".json") ? "json" : "";
  if (!format) { status("Choose a .json or .csv file.", true); return; }
  try { await load(await file.text(), format, ticket); }
  catch { if (ticket === generation) status("Could not read that local file.", true); }
});
$("paste").addEventListener("click", () => load($("payload").value, $("format").value));
$("clear").addEventListener("click", clear);
$("search").addEventListener("input", render);
$("source").addEventListener("change", render);
$("demo").addEventListener("click", () => load(JSON.stringify([
  { id: "E-003", timestamp: "2026-01-02T12:10:00Z", source: "Notebook", description: "A synthetic follow-up note records a question for later review." },
  { id: "E-001", timestamp: "2026-01-02T09:00:00Z", source: "Archive", description: "A fictional document was added to the local evidence set." },
  { id: "E-002", timestamp: "2026-01-02T10:30:00Z", source: "Notebook", description: "A synthetic observation was recorded; no external source was consulted." }
]), "json"));
$("export").addEventListener("click", () => {
  if (!audit) return;
  const url = URL.createObjectURL(new Blob([JSON.stringify(audit, null, 2) + "\n"], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "omnitrace-audit.json";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
});
