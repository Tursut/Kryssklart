import assert from 'node:assert/strict';
import { join } from 'node:path';

export async function checkReset(browser, options) {
  const base = 'http://127.0.0.1/Kryssklart/';
  const page = await browser.newPage({ ...options, reducedMotion: 'reduce', serviceWorkers: 'block' });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const url = route.request().url();
    if (!url.startsWith(base)) return route.abort();
    return route.fulfill({ path: join('web/public', url.slice(base.length) || 'index.html') });
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { value: undefined });
    Object.defineProperty(navigator, 'clipboard', { value: undefined });
    window.calls = 0;
    window.fetch = async (url, { signal }) => {
      window.calls++;
      if (window.outcome === 'error') return new Response(null, { status: 503 });
      if (window.outcome === 'slow') {
        // Simulate a response that arrives even though the client aborted the request.
        window.pendingSignal = signal;
        await new Promise(resolve => { window.release = resolve; });
      }
      const words = window.outcome === 'empty' ? [] : [url.endsWith('_sok') ? 'BOK' : 'FORT'];
      return Response.json({ words, total: words.length, wiki: [] });
    };
  });

  try {
    await page.goto(base);
    const initialExamples = await page.locator('#intro .samples button').allTextContents();
    const initialPlaceholder = await page.getAttribute('#query', 'placeholder');
    const reset = page.locator('#reset');
    const home = page.getByRole('link', { name: 'Kryssklart – till startsidan' });
    const cells = page.locator('#pattern input');
    for (const letters of [false, true]) {
      const tab = page.locator(letters ? '#t1' : '#t0');
      if (letters) await tab.click();
      const field = letters ? cells.first() : page.locator('#query');
      const checkEmpty = async (selected = tab) => {
        assert.equal(await selected.getAttribute('aria-selected'), 'true');
        assert.equal(await page.inputValue('#query'), '');
        assert.deepEqual(await cells.evaluateAll(nodes => nodes.map(n => n.value)), Array(5).fill(''));
        assert.equal(await page.locator('.samples button:visible').count(), 3);
        assert.ok(await page.isHidden('#answers'));
        assert.equal(await page.getAttribute('#answers', 'aria-busy'), null);
        assert.equal(await page.inputValue('#shareLink'), '');
        assert.equal((await page.locator('.output [role=status]').allTextContents()).join('').trim(), '');
        assert.equal(page.url(), base);
      };

      for (const outcome of ['example', 'empty', 'error', 'slow', 'success']) {
        await page.evaluate(value => { window.outcome = value; }, outcome);
        if (outcome === 'example') await page.locator('.samples button').first().click();
        else {
          await field.fill(letters ? 'B?K' : 'Snabb');
          await page.keyboard.press('Enter');
        }
        if (outcome === 'slow') await page.getByText('Söker…').waitFor();
        else if (outcome === 'error') {
          await page.getByText(/Det gick inte/).waitFor();
          assert.ok(await page.isHidden('.empty'));
        }
        else if (outcome === 'empty') await page.locator('.empty').waitFor();
        else await page.locator('.word').waitFor();
        if (outcome === 'success') {
          await page.click('#share');
          await page.locator('#shareLink').waitFor();
          assert.match(await page.inputValue('#shareLink'), /&via=share$/);
        }
        const previous = page.url();
        const useKeyboard = outcome === 'empty';
        if (useKeyboard) await reset.press('Enter');
        else if (options.hasTouch) {
          await page.evaluate(() => window.scrollTo(0, 15));
          await reset.tap();
          assert.equal(await page.evaluate(() => window.scrollY), 15);
        } else await reset.click();
        await checkEmpty();
        if (options.hasTouch && !useKeyboard) {
          assert.ok(await reset.evaluate(el => el === document.activeElement));
        } else {
          assert.ok(await field.evaluate(el => el === document.activeElement &&
            getComputedStyle(el.closest('.field') || el).boxShadow.includes('3px')));
        }
        if (outcome === 'slow') {
          assert.ok(await page.evaluate(() => { window.release(); return window.pendingSignal.aborted; }));
          await checkEmpty();
        }
        if (outcome === 'success') {
          await page.goBack();
          await page.locator('.word').waitFor();
          assert.equal(page.url(), previous);
          await page.goForward();
          await page.locator('#intro').waitFor();
          await checkEmpty();
        }
      }
      const calls = await page.evaluate(() => window.calls);
      await field.fill(letters ? 'B?K' : 'Snabb');
      if (options.hasTouch) await reset.tap();
      else await reset.press('Enter');
      await page.waitForTimeout(550);
      assert.equal(await page.evaluate(() => window.calls), calls);
      await checkEmpty();

      await page.locator('#intro .samples button').first().click();
      await page.locator('.word').waitFor();
      const previous = page.url();
      assert.equal(await home.evaluate(link => link.href), base);
      await page.evaluate(() => window.scrollTo(0, 12));
      if (options.hasTouch) await home.locator('.logo').tap();
      else await home.click();
      await checkEmpty(page.locator('#t0'));
      assert.equal(await page.evaluate(() => window.scrollY), 0);
      assert.deepEqual(await page.locator('#intro .samples button').allTextContents(), initialExamples);
      assert.equal(await page.getAttribute('#query', 'placeholder'), initialPlaceholder);
      await page.goBack();
      await page.locator('.word').waitFor();
      assert.equal(page.url(), previous);
      assert.equal(await tab.getAttribute('aria-selected'), 'true');
      await home.press('Enter');
      await checkEmpty(page.locator('#t0'));
    }
    await page.evaluate(() => { window.outcome = 'slow'; });
    await page.locator('#intro .samples button').first().click();
    await page.getByText('Söker…').waitFor();
    await home.click();
    assert.ok(await page.evaluate(() => { window.release(); return window.pendingSignal.aborted; }));
    assert.ok(await page.isHidden('#answers'));
    assert.equal(await page.innerText('#notice'), '');
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
}
