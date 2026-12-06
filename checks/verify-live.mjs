#!/usr/bin/env node
// VERIFY_LIVE — the site's own real-path script, run by the release runner with
// VERIFY_LIVE_URL set (the deployed copy to prove, preview or production).
//
// It drives the equalizer's real job end to end, the way a visitor does:
//   load sample song → play (button toggles to Pause, position advances) →
//   export WAV → the success area must hold a download control whose accessible
//   name is exactly "Download WAV" → download it and verify the bytes →
//   export MP3 → same for exactly "Download MP3" → verify the bytes.
//
// Timing uses Playwright's own timeouts only. The shell `timeout` command is
// absent on the runner (it exits 127) and must never be used here.
// Exits 0 only when every step passed; failures print "VERIFY_LIVE FAIL …".

import { open, stat } from "node:fs/promises";

const base = (process.env.VERIFY_LIVE_URL || process.argv[2] || "").replace(/\/+$/, "");
if (!base) {
  console.error("VERIFY_LIVE FAIL: set VERIFY_LIVE_URL (or pass the URL as the first argument), e.g. https://<preview-worker>.workers.dev");
  process.exit(1);
}

let chromium;
try {
  ({ chromium } = await import("playwright"));
} catch (error) {
  console.error(`VERIFY_LIVE FAIL: playwright is not installed (${error?.message ?? error}); run: npm install`);
  process.exit(1);
}

const TOOL = '[data-tool="browser-audio-equalizer"]';
const PLAY = '[data-testid="preview-play"]';
const pauseLabel = (label) =>
  page.waitForFunction(
    (expected) => document.querySelector('[data-testid="preview-play"]')?.textContent?.trim() === expected,
    label,
    { timeout: 15000 },
  );

const browser = await chromium.launch();
let page;
try {
  const context = await browser.newContext({ acceptDownloads: true });
  page = await context.newPage();
  page.setDefaultTimeout(30000);

  const target = new URL(base);
  if (target.pathname === "") target.pathname = "/";
  await page.goto(target.toString(), { waitUntil: "load", timeout: 60000 });

  const tool = page.locator(TOOL);
  await tool.waitFor({ state: "visible", timeout: 30000 });
  console.log(`VERIFY_LIVE ok: tool surface visible on ${target}`);

  // 1. Load the built-in sample song (real audio, credited).
  await page.locator(".ae-sample").click({ timeout: 15000 });
  await page.locator(`${TOOL}[data-state="ready"]`).waitFor({ state: "visible", timeout: 120000 });
  console.log("VERIFY_LIVE ok: sample song decoded (state=ready)");

  // 2. Play: the button must reach Pause and the position readout must advance.
  const play = page.locator(PLAY);
  await play.click({ timeout: 15000 });
  await pauseLabel("Pause");
  const readPosition = () => page.evaluate(() => document.querySelector(".ae-timeline span")?.textContent ?? "");
  const positionA = await readPosition();
  await page.waitForTimeout(1500);
  const positionB = await readPosition();
  if (positionA === positionB) throw new Error(`playback position did not advance while playing (${positionA})`);
  await play.click({ timeout: 15000 });
  await pauseLabel("Play");
  console.log(`VERIFY_LIVE ok: play toggled to Pause, position advanced ${positionA} → ${positionB}, toggled back`);

  // 3./4. Export each frozen format and download its exactly-named control.
  for (const [format, label, minBytes] of [["wav", "Download WAV", 200000], ["mp3", "Download MP3", 100000]]) {
    await page.selectOption('[data-tool-input="export-format"]', format, { timeout: 15000 });
    await page.locator('[data-action="export"]').click({ timeout: 15000 });
    await page.locator(`${TOOL}[data-state="success"]`).waitFor({ state: "visible", timeout: 240000 });

    // The frozen routes match the result control by EXACT accessible name.
    const link = page.getByRole("link", { name: label, exact: true });
    await link.waitFor({ state: "visible", timeout: 30000 });
    const domText = (await link.textContent() ?? "").trim();
    if (domText !== label) throw new Error(`download control reads "${domText}", expected exactly "${label}"`);
    const describedBy = await link.getAttribute("aria-describedby");
    if (!describedBy) throw new Error("download control lost its aria-describedby qualifier");
    const note = (await page.locator(`#${describedBy}`).textContent() ?? "").trim();
    if (!note) throw new Error("qualifier element is empty");

    const settingsVisible = await page.locator(".ae-result dl").isVisible();
    if (!settingsVisible) throw new Error("applied-settings summary missing from the success state");

    const [download] = await Promise.all([
      page.waitForEvent("download", { timeout: 60000 }),
      link.click(),
    ]);
    const suggested = download.suggestedFilename();
    const path = await download.path();
    const { size } = await stat(path);
    if (!suggested.endsWith(`.${format}`)) throw new Error(`download filename "${suggested}" is not .${format}`);
    if (size < minBytes) throw new Error(`download holds only ${size} bytes`);

    const handle = await open(path, "r");
    const head = Buffer.alloc(4096);
    const { bytesRead } = await handle.read(head, 0, head.length, 0);
    await handle.close();
    const chunk = head.subarray(0, bytesRead);

    if (format === "wav") {
      if (chunk.length < 12 || chunk.toString("ascii", 0, 4) !== "RIFF" || chunk.toString("ascii", 8, 12) !== "WAVE") {
        throw new Error("WAV download is not a RIFF/WAVE file");
      }
      let offset = 12;
      let byteRate = 0;
      let dataLength = 0;
      while (offset + 8 <= chunk.length) {
        const kind = chunk.toString("ascii", offset, offset + 4);
        const chunkSize = chunk.readUInt32LE(offset + 4);
        if (kind === "fmt " && chunkSize >= 16) byteRate = chunk.readUInt32LE(offset + 16);
        if (kind === "data") { dataLength = chunkSize; break; }
        offset += 8 + chunkSize + (chunkSize % 2);
      }
      const seconds = byteRate > 0 && dataLength > 0 ? dataLength / byteRate : 0;
      if (seconds < 5) throw new Error(`WAV holds only ${seconds.toFixed(1)}s of audio`);
      console.log(`VERIFY_LIVE ok: ${label} — exact accessible name, ${size} bytes RIFF/WAVE, ${seconds.toFixed(1)}s audio (${suggested})`);
    } else {
      const isMp3 = chunk.length >= 4 && (chunk.toString("ascii", 0, 3) === "ID3" || (chunk[0] === 0xff && (chunk[1] & 0xe0) === 0xe0));
      if (!isMp3) throw new Error("MP3 download has no ID3 header or frame sync");
      console.log(`VERIFY_LIVE ok: ${label} — exact accessible name, ${size} bytes valid MP3 (${suggested})`);
    }
  }

  console.log(`VERIFY_LIVE OK ${target}: sample → play → export → exact-name downloads verified`);
  process.exitCode = 0;
} catch (error) {
  console.error(`VERIFY_LIVE FAIL: ${error?.message ?? String(error)}`);
  process.exitCode = 1;
} finally {
  await browser.close();
}
