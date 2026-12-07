// End-to-end tests in a real browser (Playwright + Chromium, iPhone 13 profile).
// Run from the repo root:  node breathe/tests/e2e.mjs
// Starts its own static server; uses Playwright's fake clock to move time.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = createRequire(join(execSync('npm root -g').toString().trim(), 'x'))('playwright'); }
const { chromium, devices } = pw;

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
const server = createServer(async (req, res) => {
  try {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const body = await readFile(join(ROOT, p === '/' ? 'index.html' : p));
    res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); res.end(body);
  } catch { res.writeHead(404); res.end(); }
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const BASE = `http://127.0.0.1:${server.address().port}/index.html`;

const S = 1000, M = 60 * S, H = 60 * M, D = 24 * H;
const T0 = new Date('2026-03-01T09:00:00').getTime();
const ARABIC_DIGITS = /[\u0660-\u0669\u06F0-\u06F9]/;
const results = [];
let start1 = T0;
async function step(name, fn) {
  try { await fn(); results.push(['PASS', name]); console.log(`  ✓ ${name}`); }
  catch (e) { results.push(['FAIL', name, e]); console.log(`  ✗ ${name}\n    ${e.message.split('\n').join('\n    ')}`); }
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
let page = await ctx.newPage();
const errors = [];
const watch = (p) => { p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text())); };
watch(page);
await page.clock.install({ time: T0 });
await page.clock.pauseAt(T0); // time only moves when a test moves it

const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('breathe:state:v1')));
const text = (sel) => page.locator(sel).first().innerText();
const tap = async (sel) => { await page.clock.runFor(300); await page.click(sel); await page.clock.runFor(300); };
const go = async (hash) => { await page.goto('about:blank'); await page.goto(BASE + hash); await page.waitForSelector('#view > *'); };
const confirmSheet = () => tap('.sheet [data-close="ok"]');
const noArabicDigits = async () => { const t = await page.evaluate(() => document.body.innerText); assert.ok(!ARABIC_DIGITS.test(t), 'Arabic-Indic digit on screen'); };

console.log('Breathe end-to-end tests');

await step('welcome → setup with defaults (20 / 20 / 2.60 JOD) and calculated costs', async () => {
  await go('');
  assert.equal(await page.evaluate(() => location.hash), '#/welcome');
  assert.match(await text('.welcome'), /تنفّس بعمق/);
  await tap('#begin');
  await page.waitForSelector('#rateForm');
  assert.equal(await page.inputValue('#r-day'), '20');
  assert.equal(await page.inputValue('#r-pack'), '20');
  assert.equal(await page.inputValue('#r-price'), '2.60');
  assert.match(await text('#c-cig'), /0\.13/);
  assert.match(await text('#c-day'), /2\.60/);
  assert.match(await text('#c-month'), /78\.00/);
  await tap('#rateForm button[type=submit]');
  await page.waitForSelector('#startBtn');
});

await step('input validation rejects an invalid price', async () => {
  await go('#/settings/smoking');
  await page.fill('#r-price', '0');
  await tap('#rateForm button[type=submit]');
  assert.match(await text('[data-err=packPrice]'), /أكبر من 0/);
  await go('#/home');
});

await step('start an attempt; timer counts from the stored timestamp', async () => {
  await tap('#startBtn');
  const pressedAt = await page.evaluate(() => Date.now()) + 300;
  await tap('#goStart');
  await page.waitForSelector('#h-hms');
  const s = await state();
  start1 = s.attempts[0].start;
  await page.clock.setSystemTime(start1 + 5 * S);
  await page.clock.runFor(1000 - ((start1 + 5 * S) % 1000) + 10);
  assert.equal(await text('#h-hms'), '00:00:05');
  assert.equal(s.attempts.length, 1);
  assert.equal(s.attempts[0].start, pressedAt, 'start = the exact moment it was pressed');
  assert.equal(s.attempts[0].status, 'active');
});

await step('only one active attempt can exist (start button hidden while active)', async () => {
  await go('#/history');
  assert.equal(await page.locator('#startBtn').count(), 0);
});

await step('timer stays correct after a refresh', async () => {
  await page.clock.setSystemTime(start1 + 1 * D + 2 * H + 3 * M + 4 * S);
  await go('#/home');
  await page.clock.runFor(50);
  assert.equal(await text('#h-days'), '1');
  assert.equal(await text('#h-hms'), '02:03:04');
});

await step('timer stays correct after closing and reopening the app', async () => {
  await page.close();
  page = await ctx.newPage(); watch(page);
  await page.clock.install({ time: start1 + 3 * D + 30 * S });
  await page.clock.pauseAt(start1 + 3 * D + 30 * S);
  await go('#/attempt');
  assert.equal(await text('#a-d'), '3');
  assert.equal(await text('#a-h'), '00');
  assert.equal(await text('#a-m'), '00');
  assert.equal(await text('#a-s'), '30');
});

await step('savings for the active attempt use elapsed time (3 days = 60 cigarettes = 7.80 JOD)', async () => {
  await page.clock.setSystemTime(start1 + 3 * D);
  await go('#/attempt');
  assert.equal(await text('#a-cigs'), '60');
  assert.match(await text('#a-money'), /7\.80/);
});

await step('ending asks for confirmation, then archives with exact end + duration', async () => {
  await tap('#endBtn');
  await tap('.sheet [data-close=""]'); // cancel first
  await page.clock.runFor(400);
  assert.equal((await state()).attempts[0].status, 'active', 'cancel keeps the attempt');
  await page.clock.setSystemTime(start1 + 3 * D);
  await tap('#endBtn');
  const pressedAt = await page.evaluate(() => Date.now()) + 300; // tap settles 300 ms before the click
  await confirmSheet();
  const s = await state();
  const a = s.attempts[0];
  assert.equal(a.status, 'ended');
  assert.equal(a.end, pressedAt);
  assert.equal(a.duration, a.end - a.start);
  await tap('.sheet [data-close=""]'); // "later" on the summary sheet
  await page.clock.runFor(400);
});

await step('starting a new attempt keeps the previous one; no overlap is counted twice', async () => {
  await page.clock.setSystemTime(T0 + 4 * D);
  await go('#/home');
  await tap('#startBtn');
  await tap('#goStart');
  await page.clock.runFor(100);
  await page.clock.setSystemTime(T0 + 5 * D + 5 * S);
  await go('#/stats');
  const s = await state();
  assert.equal(s.attempts.length, 2);
  assert.equal(s.attempts[1].number, 2);
  // all-time: 3 days + 1 day = 4 days of smoke-free time, 80 cigarettes, 10.40 JOD (gap day excluded)
  const kv = await page.locator('.stats-section.smoke .kv').innerText();
  assert.match(kv, /\b80\b/);
  assert.match(kv, /10\.40/);
  assert.match(kv, /4 ي/);
});

await step('history shows every attempt with longest + average', async () => {
  await go('#/history');
  assert.equal(await page.locator('.tl-item').count(), 2);
  const t = await page.locator('.page').innerText();
  assert.match(t, /المحاولة رقم 1/);
  assert.match(t, /مؤرشفة/);
  assert.match(t, /جارية/);
  assert.match(t, /3 ي 0 س 0 د/); // longest
  assert.match(t, /2 ي 0 س 0 د/); // average of 3d and 1d
});

await step('settings change keeps historical rates', async () => {
  await go('#/settings/smoking');
  await page.fill('#r-price', '3.00');
  await tap('#rateForm button[type=submit]');
  await page.clock.runFor(100);
  const s = await state();
  assert.equal(s.rates.length, 2);
  assert.equal(s.rates[0].packPrice, 2.6);
  assert.equal(s.rates[1].packPrice, 3);
  assert.ok(Math.abs(s.rates[1].from - (T0 + 5 * D)) < 10 * S, 'new rate applies from now');
});

await step('urge resistance: independent 5-minute countdown, question, session saved', async () => {
  await go('#/urge');
  assert.equal(await text('#u-left'), '05:00');
  await tap('#urgeStart');
  await tap('[data-act=water]');
  await page.clock.runFor(2 * M);
  assert.equal(await text('#u-left'), '03:00');
  await page.clock.setSystemTime(T0 + 5 * D + 6 * M); // leaving and coming back later
  await go('#/urge');
  await page.waitForSelector('#urgeQuestion:not([hidden])');
  assert.match(await text('#urgeQuestion'), /هل تجاوزت الرغبة؟/);
  await tap('[data-out=overcome]');
  const s = await state();
  assert.equal(s.urges.length, 1);
  assert.equal(s.urges[0].outcome, 'overcome');
  assert.equal(s.urges[0].completed, true);
  assert.ok(s.urges[0].actions.water);
  assert.equal(s.attempts.filter((a) => a.status === 'active').length, 1, 'quit attempt untouched');
});

await step('youth gathering: success does not end the attempt', async () => {
  await go('#/gathering');
  await tap('#gStart');
  await page.clock.setSystemTime(T0 + 5 * D + 2 * H);
  await go('#/gathering');
  assert.match(await text('#g-time'), /^1:5\d:\d\d$|^2:00:\d\d$/);
  await tap('#gSuccess');
  await confirmSheet();
  const s = await state();
  assert.equal(s.gatherings[0].status, 'success');
  assert.equal(s.attempts[1].status, 'active');
  assert.match(await page.locator('.stat-grid').innerText(), /\b1\b/);
});

await step('youth gathering: smoking ends + archives the attempt and fails the gathering', async () => {
  await tap('#gStart');
  await page.clock.setSystemTime(T0 + 5 * D + 4 * H);
  await go('#/gathering');
  await tap('#gSmoked');
  const pressedAt = await page.evaluate(() => Date.now()) + 300;
  await confirmSheet();
  const s = await state();
  assert.equal(s.gatherings[1].status, 'failed');
  assert.equal(s.attempts[1].status, 'ended');
  assert.equal(s.attempts[1].endReason, 'gathering');
  assert.equal(s.attempts[1].end, pressedAt);
  assert.equal(s.gatherings[1].end, pressedAt);
  await go('#/gathering');
  assert.equal(await page.locator('#startAttempt').count(), 1, 'cannot start a gathering without an attempt');
});

await step('manual dive: add with validation', async () => {
  await go('#/dive/new');
  await page.fill('#f-loc', '');
  await tap('#diveForm button[type=submit]');
  assert.match(await text('[data-err=location]'), /موقع/);
  await page.fill('#f-date', '2026-03-05');
  await page.fill('#f-loc', 'العقبة');
  await page.fill('#f-depth', '12.5');
  await page.fill('[name=holdMin]', '1');
  await page.fill('[name=holdSec]', '20');
  await tap('label.chip-opt:has-text("CWT")');
  await page.fill('#f-notes', 'رؤية ممتازة');
  await tap('#diveForm button[type=submit]');
  await page.waitForSelector('.dive-hero');
  const s = await state();
  assert.equal(s.dives.length, 1);
  assert.equal(s.dives[0].depth, 12.5);
  assert.equal(s.dives[0].holdSec, 80);
  assert.equal(s.dives[0].buddy, true);
  const t = await page.locator('.dive-page').innerText();
  assert.match(t, /12\.5 m/);
  assert.match(t, /1:20/);
});

await step('manual dive: attachment stored on device', async () => {
  await tap('.dive-item');
  await page.setInputFiles('#attInput', { name: 'reef.png', mimeType: 'image/png', buffer: await readFile(join(ROOT, 'assets/icons/icon-192.png')) });
  await page.waitForSelector('.att img');
  await tap('#diveForm button[type=submit]');
  await page.waitForSelector('.dive-hero');
  const s = await state();
  assert.equal(s.dives[0].attachments.length, 1);
  const stored = await page.evaluate((id) => new Promise((res) => { const r = indexedDB.open('breathe-media'); r.onsuccess = () => { const g = r.result.transaction('files').objectStore('files').get(id); g.onsuccess = () => res(!!g.result && g.result.size > 0); }; }), s.dives[0].attachments[0].id);
  assert.ok(stored);
});

await step('manual dive: edit and delete (with confirmation)', async () => {
  await tap('.dive-item');
  await page.fill('#f-depth', '10');
  await tap('#diveForm button[type=submit]');
  await page.waitForSelector('.dive-hero');
  assert.equal((await state()).dives[0].depth, 10);
  await tap('.dive-item');
  await tap('#delDive');
  await tap('.sheet [data-close=""]');
  await page.clock.runFor(400);
  assert.equal((await state()).dives.length, 1, 'cancel keeps the record');
  await tap('#delDive');
  await confirmSheet();
  await page.waitForSelector('.dive-hero');
  assert.equal((await state()).dives.length, 0);
});

await step('statistics: weekly / monthly / yearly render, smoking and diving separate', async () => {
  await go('#/dive/new');
  await page.fill('#f-loc', 'دهب');
  await page.fill('#f-depth', '15');
  await tap('#diveForm button[type=submit]');
  await page.waitForSelector('.dive-hero');
  for (const p of ['week', 'month', 'year']) {
    await go('#/stats');
    await tap(`[data-seg=period] [data-val=${p}]`);
    await page.waitForSelector(`[data-seg=period] [data-val=${p}].on`);
    assert.ok(await page.locator('.stats-section.smoke .chart').count() >= 1);
    assert.ok(await page.locator('.stats-section.dive .chart').count() >= 1);
    await noArabicDigits();
  }
});

await step('achievements: smoking milestones survive the end of attempts', async () => {
  await go('#/achievements');
  assert.ok(await page.locator('.badge.on').count() >= 5, '1h, 6h, 12h, 24h, 3d reached by attempt #1');
  await tap('[data-seg=ach] [data-val=dive]');
  await page.clock.runFor(100);
  assert.ok(await page.locator('.badge.dive.on').count() >= 1, 'first dive logged');
});

await step('backup → wipe → restore round trip', async () => {
  const backup = await page.evaluate(async () => JSON.stringify(await window.__breathe.S.buildBackup()));
  const before = await state();
  await go('#/settings/data');
  await tap('#delAll');
  await page.fill('#confirmTxt', 'حذف');
  await tap('#doDel');
  await page.waitForSelector('.welcome');
  assert.equal((await state()).attempts.length, 0);
  await page.evaluate(async (b) => { await window.__breathe.S.restoreBackup(JSON.parse(b)); }, backup);
  const after = await state();
  assert.equal(after.attempts.length, before.attempts.length);
  assert.equal(after.dives.length, before.dives.length);
  await page.evaluate(() => window.__breathe.render());
});

await step('RTL, English numerals and iPhone width on every screen', async () => {
  assert.equal(await page.evaluate(() => document.documentElement.dir), 'rtl');
  for (const h of ['#/home', '#/attempt', '#/history', '#/challenges', '#/urge', '#/gathering', '#/dive', '#/dive/new', '#/stats', '#/achievements', '#/more', '#/settings/smoking', '#/settings/data']) {
    await go(h);
    await noArabicDigits();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflow <= 0, `${h} overflows horizontally by ${overflow}px`);
  }
});

await step('no notifications are requested or scheduled', async () => {
  const src = (await Promise.all(['js/app.js', 'js/store.js', 'js/ui.js', 'js/screens-quit.js', 'js/screens-dive.js', 'js/screens-more.js', 'sw.js'].map((f) => readFile(join(ROOT, f), 'utf8')))).join('\n');
  assert.ok(!/Notification\.requestPermission|showNotification|pushManager|addEventListener\(['"]push/.test(src));
});

await step('no runtime errors', async () => { assert.deepEqual(errors, []); });

await browser.close();
server.close();
const failed = results.filter((r) => r[0] === 'FAIL');
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
