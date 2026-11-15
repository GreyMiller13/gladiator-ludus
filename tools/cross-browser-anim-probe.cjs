// Диагностика кросс-браузерности анимаций: замер кадров меню в Chrome и Firefox.
// Запуск: node tools/cross-browser-anim-probe.mjs [--headed]
// Эксперименты: базовый замер, отключение свечения (shadowBlur), принудительный dpr=1.
const pw = require('playwright');
const { chromium, firefox } = pw;

const URL = 'http://127.0.0.1:8765/index.html';
const headed = process.argv.includes('--headed');
const SEC = 8;

async function probe(launcher, name, { dpr1 = false, noGlow = false, viewport = { width: 1280, height: 800 } } = {}) {
  // локальный Chrome через channel (скачанный chromium не используется)
  const browser = await launcher.launch({ headless: !headed, ...(launcher === chromium ? { channel: 'chrome' } : {}) });
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') logs.push(`[${m.type()}] ${m.text().slice(0, 200)}`); });
  page.on('pageerror', e => logs.push(`[pageerror] ${e.message.slice(0, 300)}`));
  if (dpr1) await page.addInitScript(() => {
    Object.defineProperty(window, 'devicePixelRatio', { get: () => 1, configurable: true });
  });
  await page.goto(`${URL}?probe=${Date.now()}`, { waitUntil: 'load' });
  await page.waitForSelector('#menu:not([hidden])', { timeout: 10000 }).catch(() => logs.push('[probe] меню не открылось'));
  await page.waitForTimeout(1500); // прогрев: шрифты, первый цикл анимации
  if (noGlow) {
    await page.evaluate(() => {
      for (const f of (window.SHELL_ART && SHELL_ART.fighters) || [])
        for (const k of ['weapon', 'offhand', 'helmet', 'arms', 'legs', 'belt']) if (f[k]) f[k].q = 0;
      if (typeof paintMenuBg === 'function') paintMenuBg();
    });
    await page.waitForTimeout(300);
  }
  const stats = await page.evaluate(sec => new Promise(res => {
    const deltas = []; let last = performance.now(); const t0 = last;
    function tick(t) {
      deltas.push(t - last); last = t;
      if (t - t0 < sec * 1000) requestAnimationFrame(tick);
      else {
        deltas.sort((a, b) => a - b);
        const q = p => Math.round(deltas[Math.min(deltas.length - 1, Math.floor(deltas.length * p))]);
        const over = ms => deltas.filter(d => d > ms).length;
        res({ frames: deltas.length, fps: +(deltas.length / sec).toFixed(1), p50: q(.5), p95: q(.95), max: Math.round(deltas[deltas.length - 1]), over25: over(25), over50: over(50) });
      }
    }
    requestAnimationFrame(tick);
  }), SEC);
  const info = await page.evaluate(() => {
    const c = document.querySelector('#menu canvas');
    return c ? { canvas: `${c.width}x${c.height}`, dpr: window.devicePixelRatio, zoom: document.documentElement.style.zoom || '1' } : null;
  });
  await browser.close();
  return { name, stats, info, logs: [...new Set(logs)].slice(0, 8) };
}

const runs = [
  ['Chrome базовый', chromium, {}],
  ['Firefox базовый', firefox, {}],
  ['Firefox без свечения (q→0)', firefox, { noGlow: true }],
  ['Firefox dpr=1', firefox, { dpr1: true }],
  ['Firefox 1920x1080', firefox, { viewport: { width: 1920, height: 1080 } }],
];
(async () => {
  for (const [name, launcher, opts] of runs) {
    const r = await probe(launcher, name, opts);
    console.log(`\n== ${r.name} ==`);
    console.log(' info:', JSON.stringify(r.info));
    console.log(' stats:', JSON.stringify(r.stats));
    if (r.logs.length) console.log(' logs:', r.logs.join('\n       '));
  }
})();
