const { chromium } = require('playwright');
require('node:fs').mkdirSync('test-output', { recursive: true });
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ headless: true });
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  let errors = [];
  p.on('pageerror', (e) => {
    console.log('ERROR', e);
    errors.push(e.message);
  });
  p.on('console', (m) => {
    if (m.type() === 'error') console.log('Console', m.text());
  });
  const path = require('node:path');
  let url = process.argv[2] || require('node:url').pathToFileURL(path.resolve('index.html')).href;
  let click = async (a) =>
      p
        .locator('[data-act="' + a + '"]:visible')
        .last()
        .click({ timeout: 3000 }),
    wait = (n) => p.waitForTimeout(n),
    evalp = (fn, arg) => p.evaluate(fn, arg);
  async function snap(name, w, h) {
    if (w) await p.setViewportSize({ width: w, height: h });
    await wait(400);
    await p.screenshot({ path: 'test-output/' + name + '.png', animations: 'disabled' });
    console.log(
      name,
      await evalp(() => [
        document.body.scrollWidth,
        document.body.scrollHeight,
        innerWidth,
        innerHeight,
      ]),
    );
  }
  try {
    await p.goto(url);
    await click('home');
    await click('start');
    await click('enter');
    await click('zone:0');
    await click('case:i1');
    await p.setViewportSize({ width: 390, height: 844 });
    await click('zoom');
    await click('spot:0');
    await click('spot:1');
    await snap('zoom');
    await click('close');
    await click('tab:4');
    assert.equal(await p.locator('#pane .card').count(), 2);
    await click('tab:2');
    await click('tab:3');
    await click('tab:5');
    await click('pick:choice:0');
    await click('pick:reason:0');
    await click('submit');
    await click('continue');
    assert.equal(await evalp(() => page), 'case');
    await click('map');
    await click('settings');
    await p.locator('#anim').uncheck();
    await click('close');
    for (let w of [320, 390, 768, 1024, 1536]) {
      await p.setViewportSize({ width: w, height: w === 320 ? 640 : w === 390 ? 844 : 900 });
      const err = await evalp(() => {
        let bad = [];
        const check = (label) => {
          if (document.documentElement.scrollWidth > innerWidth + 1)
            bad.push([label, document.documentElement.scrollWidth]);
        };
        S.run = run = null;
        S.size = 100;
        prefs();
        menu();
        check('menu');
        map();
        check('map');
        inventory();
        check('bag');
        stats();
        check('stats');
        for (let z = 0; z < 5; z++) {
          zoneScreen(z);
          check('zone' + z);
          let c = zoneFiles(z)[0];
          begin(c.id, 'story', true);
          check('file' + z);
          see(2);
          see(3);
          run.tab = 5;
          renderTab();
          check('decision' + z);
          finish('skip');
          check('result' + z);
        }
        return bad;
      });
      console.log('layout', w, JSON.stringify(err));
      assert.deepEqual(err, []);
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await evalp(() => begin('v3', 'story', true));
    await p.waitForFunction(() => player().readyState >= 2);
    await click('mark:3.5:1');
    assert.ok(await evalp(() => run.pins[0].includes('Home 8')));
    await click('tab:4');
    assert.ok((await p.locator('#pane').textContent()).includes('Home 8'));
    await p.route('**/assets/videos/v4.mp4', (route) => route.abort());
    await p.route('**/assets/audio/a5.wav', (route) => route.abort());
    await p.route('**/assets/images/i4.png', (route) => route.abort());
    for (let id of ['v4', 'a5', 'i4']) {
      await evalp((id) => begin(id, 'story', true), id);
      if (id !== 'i4')
        await p.waitForFunction(
          () => document.querySelector('#mediaerr').textContent.includes('unavailable'),
          null,
          { timeout: 5000 },
        );
      await click('tab:2');
      await click('tab:3');
      await click('tab:5');
      let correct = await evalp(() => current().answer);
      await click('pick:choice:' + correct);
      await click('pick:reason:0');
      await click('submit');
      assert.ok(await evalp(() => out.valid));
    }
    console.log('PASS detail pins, mobile submission, three intentional media failures');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
