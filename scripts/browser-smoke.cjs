"use strict";
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const crypto = require("node:crypto");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

async function main() {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
    const external = [], dialogs = [], errors = [];
    page.on("request", (request) => {
      if (!/^(?:file|blob|data):/u.test(request.url())) external.push(request.url());
    });
    page.on("dialog", (dialog) => {
      dialogs.push(dialog.type());
      void dialog.dismiss();
    });
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route("**/*", (route) => /^file:|^blob:|^data:/u.test(route.request().url()) ? route.continue() : route.abort());
    await page.goto(pathToFileURL(path.resolve("dist/index.html")).href);
    await page.locator("#demo").click();
    await page.waitForFunction(() => document.getElementById("count").textContent === "3");
    assert.equal(await page.locator(".event").count(), 3);
    assert.match(await page.locator(".event h3").first().innerText(), /^E-001/u);
    const before = await page.locator("#digest").innerText();
    assert.match(before, /^[a-f0-9]{64}$/u);
    await page.locator("#source").selectOption("Notebook");
    assert.equal(await page.locator(".event").count(), 2);
    await page.locator("#search").fill("follow-up");
    assert.equal(await page.locator(".event").count(), 1);
    await page.locator("#source").selectOption("");
    await page.locator("#search").fill("");
    await page.locator("summary").click();
    await page.locator("#payload").fill("{broken");
    await page.locator("#paste").click();
    await page.waitForFunction(() => document.getElementById("status").classList.contains("error"));
    assert.equal(await page.locator("#digest").innerText(), before);
    const fixture = { id: "X-1", timestamp: "2026-01-02T00:00:00Z", source: "fixture", description: "<img src=x onerror=alert(1)>" };
    await page.locator("#file").setInputFiles({
      name: "fixture.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify([fixture]))
    });
    await page.waitForFunction(() => document.getElementById("count").textContent === "1");
    assert.equal(await page.locator(".event p").innerText(), fixture.description);
    assert.equal(await page.locator(".event img").count(), 0);
    const [download] = await Promise.all([page.waitForEvent("download"), page.locator("#export").click()]);
    const audit = JSON.parse(fs.readFileSync(await download.path(), "utf8"));
    assert.equal(audit.recordCount, 1);
    const { id, timestamp, source, description } = audit.records[0];
    const independent = crypto.createHash("sha256").update(JSON.stringify([{ id, timestamp, source, description }])).digest("hex");
    assert.equal(audit.datasetSha256, independent);
    await page.locator("#payload").fill("x".repeat(512 * 1024 + 1));
    await page.locator("#paste").click();
    await page.waitForFunction(() => document.getElementById("status").classList.contains("error"));
    assert.equal(await page.locator("#count").innerText(), "1");
    for (const width of [1440, 768, 320]) {
      await page.setViewportSize({ width, height: 900 });
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    }
    await page.locator("#clear").click();
    assert.equal(await page.locator("#count").innerText(), "0");
    assert.deepEqual(external, []);
    assert.deepEqual(dialogs, []);
    assert.deepEqual(errors, []);
    console.log("PASS: local file browser, three viewports, XSS inert, rejected imports preserved, export hash, zero external requests/errors.");
  } finally {
    await browser.close();
  }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
