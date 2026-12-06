#!/usr/bin/env node
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

mkdirSync('/opt/cursor/artifacts', { recursive: true });

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 956, height: 440 } });

async function shot(name) {
  await page.screenshot({ path: `/opt/cursor/artifacts/${name}` });
}

await page.goto('http://127.0.0.1:3847/', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(2500);
const noQa = await page.evaluate(() => !!document.getElementById('tf-qa-tester'));
await shot('gx1-qa-hidden.png');

await page.goto('http://127.0.0.1:3847/?qa=1', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(3500);
const hasQa = await page.evaluate(() => !!document.getElementById('tf-qa-tester'));
await shot('gx1-qa-button.png');

let panelOpen = false;
if (hasQa) {
  await page.evaluate(() => {
    const host = document.getElementById('tf-qa-tester');
    const btn = host?.shadowRoot?.querySelector('button');
    btn?.click();
  });
  await page.waitForTimeout(400);
  panelOpen = await page.evaluate(() => {
    const host = document.getElementById('tf-qa-tester');
    const section = host?.shadowRoot?.querySelector('section');
    return !!section && !section.hidden;
  });
  await shot('gx1-qa-panel-open.png');

  await page.evaluate(() => {
    const host = document.getElementById('tf-qa-tester');
    const root = host?.shadowRoot;
    if (!root) return;
    const pass = root.querySelector('button[data-state="pass"]');
    const fail = root.querySelector('button[data-state="fail"]');
    pass?.click();
    fail?.click();
    const note = root.querySelector('textarea');
    if (note) {
      note.value = 'GX1 smoke: panel opened';
      note.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });
  await page.waitForTimeout(300);
  await shot('gx1-qa-after-checks.png');
}

console.log(JSON.stringify({ noQa, hasQa, panelOpen }, null, 2));
await browser.close();
if (noQa !== false || hasQa !== true || panelOpen !== true) process.exit(2);
