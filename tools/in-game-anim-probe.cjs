// Замер FPS внутриигровых анимаций (двор тренировок и бой) в Chrome и Firefox.
// Запуск: node tools/in-game-anim-probe.cjs
const pw = require('playwright');
const URL = 'http://127.0.0.1:8765/index.html';

async function measureFps(page, sec = 6) {
  return page.evaluate(s => new Promise(res => {
    const deltas = []; let last = performance.now(); const t0 = last;
    function tick(t) {
      deltas.push(t - last); last = t;
      if (t - t0 < s * 1000) requestAnimationFrame(tick);
      else {
        deltas.sort((a, b) => a - b);
        res({ fps: +(deltas.length / s).toFixed(1), p50: Math.round(deltas[Math.floor(deltas.length * .5)]), p95: Math.round(deltas[Math.floor(deltas.length * .95)]) });
      }
    }
    requestAnimationFrame(tick);
  }), sec);
}

async function probe(browserType, name, channel) {
  const browser = await browserType.launch({ channel: channel || undefined });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
  await page.goto(`${URL}?probe=${Date.now()}`, { waitUntil: 'load' });
  await page.waitForSelector('#menu:not([hidden])');
  // убираем влияние меню: фильтр уже известная проблема, проверяем игру
  await page.evaluate(() => {
    newGame('Замер'); hideMenu();
    STATE.gladiators = ['murmillo', 'retiarius', 'sagittarius'].map(c => createGladiator(c, 8, { autoSpend: true, quality: 2 }));
    STATE.gold = 5000; STATE.fame = 100; STATE.settings = { mode: 'manual' };
    STATE.events = [{ id: uid(), tier: 0, size: 3, gold: 170, fame: 8, enemies: ['thraex', 'secutor', 'gallus'].map(c => createGladiator(c, 6, { autoSpend: true, quality: 1 })) }];
    save(); UI.tab = 'arena'; UI.eventId = STATE.events[0].id; UI.picked = STATE.gladiators.map(g => g.id); render();
  });

  // Двор тренировок: вкладка «Лудус»
  await page.evaluate(() => { UI.tab = 'ludus'; render(); });
  await page.waitForTimeout(2500); // дождаться тренировки
  const training = await page.evaluate(() => {
    const c = document.querySelector('#game-shell .training canvas');
    return c ? { canvas: `${c.width}x${c.height}` } : null;
  });
  const trainFps = await measureFps(page);

  // Бой: экран расстановки
  await page.evaluate(() => { UI.tab = 'arena'; UI.eventId = STATE.events[0].id; UI.picked = STATE.gladiators.map(g => g.id); render(); });
  await page.locator('[data-act=startBattle]').click();
  await page.waitForFunction(() => COMBAT.view?.art?.naturalWidth > 0, null, { timeout: 15000 }).catch(() => errors.push('бой не открылся'));
  await page.waitForTimeout(2000);
  const combatInfo = await page.evaluate(() => {
    const c = document.querySelector('#combat-canvas');
    return c ? { canvas: `${c.width}x${c.height}`, filter: getComputedStyle(c).filter } : null;
  });
  const combatFps = await measureFps(page);
  console.log(`\n== ${name} ==`);
  console.log(' тренировки:', JSON.stringify(training), JSON.stringify(trainFps));
  console.log(' бой:', JSON.stringify(combatInfo), JSON.stringify(combatFps));
  if (errors.length) console.log(' ошибки:', errors.slice(0, 5).join(' | '));
  await browser.close();
}

(async () => {
  await probe(pw.chromium, 'Chrome', 'chrome');
  await probe(pw.firefox, 'Firefox', null);
  await probe(pw.webkit, 'WebKit', null).catch(e => console.log('WebKit пропущен:', e.message.slice(0, 120)));
})();
