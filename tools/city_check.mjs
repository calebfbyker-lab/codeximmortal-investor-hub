// city_check.mjs: opens the built city page in headless Chromium and measures it.
// Writes report.md (PR comment text), report.json and shots/*.png. It never fails the job:
// the PR comment is the result, and a human decides. Software WebGL only: frame rate is not measured.
import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = process.env.BASE || 'http://127.0.0.1:8080/';
const SIZES = { desktop: [1280, 720], phone: [390, 844] };
const out = { sizes: {}, pass: true };
const rows = [];
fs.mkdirSync('shots', { recursive: true });

const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});

for (const [name, [w, h]] of Object.entries(SIZES)) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const logs = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__city, null, { timeout: 25000 }).catch(() => logs.push('error: city did not boot'));
  await page.waitForTimeout(3500);

  const m = await page.evaluate(() => {
    const rect = (e) => e && e.getBoundingClientRect();
    const st = rect(document.getElementById('stage'));
    const main = rect(document.querySelector('main'));
    const lb = [...document.querySelectorAll('#labels .lb')]
      .filter((e) => e.style.display !== 'none')
      .map((e) => ({ c: e.className, r: rect(e) }))
      .filter((o) => o.r.width > 0 && o.r.right > st.left && o.r.left < st.right && o.r.bottom > st.top && o.r.top < st.bottom);
    let overlaps = 0;
    for (let i = 0; i < lb.length; i++) {
      for (let j = i + 1; j < lb.length; j++) {
        const a = lb[i].r, b = lb[j].r;
        if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) overlaps++;
      }
    }
    const visible = (s) => { const e = document.querySelector(s); return !!e && rect(e).height > 0; };
    return {
      stageW: st.width, stageH: st.height, mainW: main.width,
      labels: lb.filter((o) => !o.c.includes('dist')).length,
      overlaps,
      notice: visible('.notice'),
      legend: visible('#legend-short'),
      stats: window.__labels ? window.__labels.stats() : null,
      stageClass: document.documentElement.classList.contains('cx-stage-fit'),
    };
  });

  const shot = await page.locator('#stage').screenshot({ path: `shots/${name}-stage.png` });
  await page.screenshot({ path: `shots/${name}-page.png` });

  const checks = [
    ['console clean', logs.length === 0, logs.slice(0, 3).join(' | ') || 'none'],
    ['labels <= 8', m.labels <= 8, String(m.labels)],
    ['no label overlaps', m.overlaps === 0, String(m.overlaps)],
    ['stage width >= 90%', m.stageW >= 0.9 * m.mainW, Math.round(m.stageW) + '/' + Math.round(m.mainW)],
    ['stage height >= 480', name === 'phone' || m.stageH >= 480, String(Math.round(m.stageH))],
    ['stage patch applied', m.stageClass, String(m.stageClass)],
    ['notice visible', m.notice, String(m.notice)],
    ['legend visible', m.legend, String(m.legend)],
    ['canvas not blank (heuristic)', shot.length > 60000, shot.length + ' bytes'],
  ];
  for (const c of checks) {
    if (!c[1]) out.pass = false;
    rows.push('| ' + name + ' | ' + c[0] + ' | ' + (c[1] ? 'PASS' : 'FAIL') + ' | ' + c[2] + ' |');
  }
  out.sizes[name] = m;
  await page.close();
}
await browser.close();

const md = '### City visual check: ' + (out.pass ? 'PASS' : 'FAIL') + '\n\n| size | check | result | detail |\n|---|---|---|---|\n' + rows.join('\n') +
  '\n\nSoftware WebGL, not a real GPU: frame rate and exact look are not measured. Screenshots are in the job artifacts (city-shots).';
fs.writeFileSync('report.md', md);
fs.writeFileSync('report.json', JSON.stringify(out, null, 1));
