import { checkSocial } from './social.mjs';
import assert from 'node:assert/strict';
import { pageAsset, watchPolicy } from './pages.mjs';
import { puzzles } from '../public/kluring/puzzles.js';

export async function checkKluring(browser) {
  for (const live of [false, true]) {
    const page = await browser.newPage({ viewport: {width:live?1280:320, height:800} });
    const base = live ? 'https://kryssklart.se/' : 'https://preview.test/unlisted/';
    const errors = [];
    await watchPolicy(page, errors);
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => Object.defineProperty(navigator,'share',{
      value: async data => { window.payload = data; }
    }));
    await page.route('**/*', route => {
      const url = route.request().url();
      if (!url.startsWith(base)) {
        errors.push('Unexpected request');
        return route.abort();
      }
      const file = url.slice(base.length).split('?')[0];
      return route.fulfill(pageAsset(file === 'kluring/' ? 'kluring/index.html' : file, live));
    });
    page.setDefaultTimeout(4000);
    for (const [id, clue, word, order] of puzzles) {
      await page.goto(base+'kluring/?id='+id+'&extra=discard');
      assert.equal(await page.innerText('h1'), clue);
      const inputs = page.locator('input');
      assert.equal(await inputs.count(), word.length);
      assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
      await page.click('#hint');
      assert.equal(await inputs.nth(order[0]).inputValue(),word[order[0]]);
      await page.locator('input:not([readonly])').first().fill(word.toLowerCase());
      await page.click('#check');
      assert.match(await page.innerText('#status'),/^Rätt!/);
      await page.click('#share');
      const data = await page.evaluate(() => window.payload);
      assert.equal(data.url, live ? base+'kluring/?id='+id : undefined);
      assert.ok(!data.text.includes(word));
      await page.click('#answer');
      assert.equal(await page.locator('input[readonly]').count(),0);
    }
    await checkSocial(page, 'Vill du ha fler kluringar?');
    await page.click('#next');
    await page.waitForFunction(()=>location.search==='?id=krona');
    await page.fill('input','kung');
    await page.click('#check');
    assert.match(await page.innerText('#status'),/^Rätt!/);
    assert.deepEqual(errors,[]);
    await page.close();
  }
}
