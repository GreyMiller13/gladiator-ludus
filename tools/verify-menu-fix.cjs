// Проверка адаптивного снятия фильтра: FPS в первые 2 с и после, состояние фильтра.
const pw = require('playwright');
const URL = 'http://127.0.0.1:8765/index.html';
async function measureFps(page, sec) {
  return page.evaluate(s => new Promise(res => {
    const deltas = []; let last = performance.now(); const t0 = last;
    function tick(t) { deltas.push(t - last); last = t; if (t - t0 < s * 1000) requestAnimationFrame(tick);
      else { deltas.sort((a, b) => a - b); res({ fps: +(deltas.length / s).toFixed(1), p50: Math.round(deltas[Math.floor(deltas.length * .5)]), p95: Math.round(deltas[Math.floor(deltas.length * .95)]) }); } }
    requestAnimationFrame(tick);
  }), sec);
}
async function probe(type, name, channel, opts = {}) {
  const browser = await type.launch({ channel: channel || undefined });
  const page = await browser.newPage({ viewport: { width: opts.w || 1280, height: opts.h || 800 }, deviceScaleFactor: opts.dsf || 1 });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message.slice(0, 150)));
  await page.goto(`${URL}?probe=${Date.now()}`, { waitUntil: 'load' });
  await page.waitForSelector('#menu:not([hidden])');
  await page.waitForTimeout(500);
  const early = await measureFps(page, 2);
  const later = await measureFps(page, 5);
  const state = await page.evaluate(() => ({
    filter: document.querySelector('#menu .menu-bg').style.filter || '(из CSS)',
    canvas: (c => `${c.width}x${c.height}`)(document.querySelector('#menu canvas')),
  }));
  console.log(`\n== ${name}${opts.dsf ? ' dsf=' + opts.dsf : ''}${opts.w === 1920 ? ' 1920x1080' : ''} ==`);
  console.log(` первые 2 с: ${JSON.stringify(early)}`);
  console.log(` дальше 5 с: ${JSON.stringify(later)}`);
  console.log(` фильтр: ${state.filter}, канвас: ${state.canvas}`);
  if (errors.length) console.log(' ошибки:', errors.slice(0, 3).join(' | '));
  await browser.close();
}
(async () => {
  await probe(pw.chromium, 'Chrome', 'chrome');
  await probe(pw.firefox, 'Firefox', null);
  await probe(pw.firefox, 'Firefox', null, { dsf: 2 });
  await probe(pw.firefox, 'Firefox', null, { w: 1920, h: 1080 });
  await probe(pw.webkit, 'WebKit', null);
})();
