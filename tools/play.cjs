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
    await wait(6100);
    assert.equal(await evalp(() => page), 'menu');
    await p.keyboard.press('ArrowDown');
    assert.equal(await evalp(() => document.activeElement.dataset.act), 'start');
    await click('help');
    await p.keyboard.press('Escape');
    await click('about');
    await click('close');
    await click('mute');
    await click('mute');
    await click('settings');
    await p.locator('#music').uncheck();
    await p.locator('#sfx').uncheck();
    await p.locator('#anim').uncheck();
    await p.selectOption('#size', '112');
    await click('close');
    await click('start');
    await click('enter');
    await click('zone:0');
    await click('mode:2');
    await click('case:i1');
    await click('zoom');
    await click('close');
    await click('tab:5');
    assert.equal(await p.locator('[data-act=submit]').count(), 0);
    await click('tab:4');
    await p.locator('textarea').fill('first <test>');
    await p.reload();
    await click('start');
    assert.equal(await p.locator('textarea').inputValue(), 'first <test>');
    assert.equal(await evalp(() => S.size), 112);
    await click('home');
    await click('start');
    await click('map');
    await click('resume');
    await click('settings');
    await p.selectOption('#size', '100');
    await click('close');
    console.log('Intro, navigation, keyboard, zoom, submit lock, local restore OK');
    await evalp(() => {
      window.press = (a) => {
        let el = (dialog.open ? dialog : document).querySelector('[data-act="' + a + '"]');
        if (!el || el.disabled) throw Error('Cannot press ' + a + ' on ' + page + ' in ' + run?.id);
        el.click();
      };
      window.answer = (behavior = 'good', hints = false) => {
        let c = current();
        if (behavior === 'skip') {
          press('skip');
          press('pass');
          return;
        }
        press('tab:0');
        press('tab:1');
        c.clues.forEach((_, i) => press('reveal:' + i));
        press('tab:2');
        press('tab:3');
        if (hints) {
          press('hint');
          press('hint');
          press('hint');
          press('close');
          if (run.hints !== 3) throw Error('hints');
        }
        press('tab:4');
        press('tab:5');
        press(
          'pick:choice:' +
            (behavior === 'wrong' ? (c.answer + 1) % 5 : behavior === 'uncertain' ? 4 : c.answer),
        );
        press('pick:reason:' + (behavior === 'wrong' ? 1 : 0));
        if (c.type === 4) press('pick:uncertain:0');
        if (run.m === 2) press('pick:weak:0');
        press('submit');
        if (page !== 'result' || !document.body.textContent.includes(c.why))
          throw Error('result ' + c.id);
        if (behavior === 'good' && (!out.careful || out.stars !== 3)) throw Error('grading ' + c.id);
      };
      if (
        new Set(CASES.map((c) => c.id)).size !== 27 ||
        CASES.some(
          (c) => c.hints.length !== 3 || !c.why || !c.source || !c.context || c.reasons.length !== 3,
        )
      )
        throw Error('case data');
    });
    const press = (a) => evalp((a) => press(a), a),
      ans = (b = 'good', h = false) => evalp(([b, h]) => answer(b, h), [b, h]);
    await ans('uncertain');
    assert.equal(await evalp(() => out.valid), false);
    await press('retry');
    await ans('good', true);
    assert.equal(await evalp(() => count(0)), 1);
    await snap('result', 1280, 800);
    await press('continue');
    await press('map');
    await press('zone:0');
    await p.locator('#timed').check();
    await click('case:i2');
    await evalp(() => {
      run.time = 230;
    });
    await wait(650);
    assert.equal(await evalp(() => out.kind), 'timeout');
    await press('continue');
    await press('map');
    await press('zone:0');
    await p.locator('#timed').uncheck();
    await press('next');
    await press('map');
    await press('daily');
    await press('close');
    await press('resume');
    await ans('skip');
    await press('map');
    await press('daily');
    await ans();
    await press('continue');
    assert.equal(await evalp(() => count(0)), 3);
    console.log('Hints, uncertainty, improved replay, accelerated timeout, daily, skip OK');
    async function reset() {
      await press('stats');
      await press('restart');
      await press('reset');
      assert.equal(await evalp(() => total()), 0);
      await press('start');
      await press('enter');
    }
    async function journey(behavior, media = false) {
      for (let z = 0; z < 5; z++) {
        assert.equal(await evalp(() => cores()), z);
        await press('zone:' + z);
        await press('mode:' + (z % 3));
        await press('next');
        for (let j = 0; j < 5; j++) {
          let c = await evalp(() => current());
          assert.equal(c.zone, z);
          if (media && [1, 2].includes(c.type)) await playerTest(c.id);
          if (c.type === 4) {
            for (const id of ['fi', 'fa', 'fv', 'fn']) {
              await press('recap:' + id);
              await press('close');
            }
          }
          await ans(behavior === 'mixed' ? (j % 2 ? 'wrong' : 'skip') : behavior, media);
          await press('continue');
        }
        assert.equal(await evalp(() => page), 'zoneend');
        await press('map');
        console.log('zone', z + 1, behavior);
      }
      await press('portal');
      await press('ending');
      console.log('ending', await evalp(() => [S.endings, total(), S.badges]));
      assert.equal(await evalp(() => page), 'ending');
    }
    async function playerTest(id) {
      await p.waitForFunction(() => player()?.readyState >= 2, null, { timeout: 4500 });
      await click('play');
      await p.waitForFunction(() => player()?.currentTime > 0.05, null, { timeout: 4000 });
      assert.ok(await evalp(() => player().currentTime > 0));
      await click('play');
      assert.ok(await evalp(() => player().paused));
      await evalp(() => {
        for (let [k, v] of [
          ['#vol', 0.35],
          ['#seek', 1.25],
        ]) {
          let el = $(k);
          el.value = v;
          el.dispatchEvent(new Event('input', { bubbles: true }));
        }
      });
      assert.ok(
        await evalp(() => player().volume === 0.35 && Math.abs(player().currentTime - 1.25) < 0.05),
      );
      await click('replay');
      await wait(100);
      await click('play');
      assert.ok(await evalp(() => player().currentTime < 1.2));
      if (await p.locator('video').count()) {
        for (let a of await evalp(() =>
          Array.from(document.querySelectorAll('[data-act^="mark:"]'), (b) => b.dataset.act),
        )) {
          await click(a);
          await wait(90);
          assert.ok(Math.abs((await evalp(() => player().currentTime)) - +a.split(':')[1]) < 0.02);
        }
        let t = await evalp(() => player().currentTime);
        await click('frame:1');
        assert.ok((await evalp(() => player().currentTime)) > t);
        await click('frame:-1');
      }
      if (['v3', 'a2'].includes(id)) await snap(id, 1216, 820);
      console.log(id, 'controls OK');
    }
    await reset();
    await journey('mixed');
    assert.deepEqual(await evalp(() => S.endings), [1]);
    await reset();
    await journey('good', true);
    assert.deepEqual(await evalp(() => S.endings), [2]);
    await snap('ending', 1366, 768);
    await press('stats');
    await press('review:i1');
    await press('case:i1');
    await ans('wrong');
    assert.equal(await evalp(() => cores()), 5);
    await press('map');
    await press('inventory');
    await press('bonus');
    await press('case:ba');
    await playerTest('ba');
    await ans('good', true);
    await press('continue');
    await press('case:bn');
    await ans('good', true);
    await press('continue');
    await press('portal');
    await press('ending');
    assert.deepEqual(await evalp(() => S.endings), [2, 3]);
    console.log('Completed bonus, review, all media and special ending');
    await reset();
    await journey('wrong');
    assert.deepEqual(await evalp(() => S.endings), [1]);
    await reset();
    await journey('skip');
    assert.deepEqual(await evalp(() => S.endings), [1]);
    await press('map');
    for (let z = 0; z < 4; z++) {
      await press('zone:' + z);
      let ids = await evalp((z) => zoneFiles(z).map((c) => c.id), z);
      for (let id of ids) {
        await press('case:' + id);
        await ans();
        await press('map');
        await press('zone:' + z);
      }
      await press('map');
    }
    await press('portal');
    await press('ending');
    assert.deepEqual(await evalp(() => S.endings), [1, 0]);
    console.log('PASS all four endings');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
