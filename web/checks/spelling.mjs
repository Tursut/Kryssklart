import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { pageAsset } from './pages.mjs';
import { mixpanelConfig } from '../public/site-config.js';

const digest = text => createHash('sha256').update(text).digest('hex');

export async function checkSpelling(browser, width) {
  const page = await browser.newPage({ viewport: { width, height: 800 }, reducedMotion: 'reduce' });
  const base = mixpanelConfig.origin + mixpanelConfig.path;
  const calls = [], observed = [], errors = [];
  page.setDefaultTimeout(5000);
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', route => {
    const req = route.request();
    const url = req.url();
    if (url === base + 'vendor/mixpanel.js') return route.abort();
    if (url.startsWith(base)) return route.fulfill(pageAsset(url.slice(base.length) || 'index.html', true));
    if (url.endsWith('/observe_search')) {
      observed.push(req.postDataJSON().term);
      return route.fulfill({ status: 204 });
    }
    if (url.endsWith('/kryssklart_answers')) {
      const { nyckel } = req.postDataJSON();
      calls.push(nyckel);
      if (nyckel === digest('författare')) return route.fulfill({ status: 503, body: '' });
      const words = nyckel === digest('stor fågel') ? ['ÖRN'] : [];
      return route.fulfill({ json: { words, total: words.length, wiki: [] } });
    }
    errors.push(new URL(url).pathname);
    return route.abort();
  });
  const query = page.locator('#query');
  const choice = page.getByRole('button', { name: 'Menade du STOR FÅGEL?', exact: true });
  const observation = term => page.waitForResponse(response =>
    response.url().endsWith('/observe_search') && response.request().postDataJSON().term === term);
  try {
    await page.goto(base, { waitUntil: 'networkidle' });
    await query.fill('Stor fåggel');
    await Promise.all([observation('stor fåggel'), query.press('Enter')]);
    await choice.waitFor();
    assert.deepEqual(calls, ['stor fåggel', 'stor fågel'].map(digest));
    assert.deepEqual(observed, ['stor fåggel']);
    assert.equal(await query.inputValue(), 'STOR FÅGGEL');
    assert.equal(await page.locator('.word').count(), 0);
    const original = page.url();
    await page.keyboard.press('Tab');
    assert.ok(await choice.evaluate(el => el === document.activeElement));
    await Promise.all([observation('stor fågel'), page.keyboard.press('Enter')]);
    await page.getByText('ÖRN', { exact: true }).waitFor();
    assert.equal(await query.inputValue(), 'STOR FÅGEL');
    assert.equal(calls.length, 2);
    assert.deepEqual(observed, ['stor fåggel', 'stor fågel']);
    assert.equal(await choice.count(), 0);
    await page.goBack();
    await choice.waitFor();
    assert.equal(page.url(), original);
    assert.equal(await query.inputValue(), 'STOR FÅGGEL');

    // Empty and failed checks must leave the original empty state usable.
    for (const [input, correction] of [['Liten fåggel', 'liten fågel'], ['Förfatare', 'författare']]) {
      const verified = page.waitForResponse(response =>
        response.url().endsWith('/kryssklart_answers') &&
        response.request().postDataJSON().nyckel === digest(correction));
      await query.fill(input);
      await query.press('Enter');
      await verified;
      await page.locator('.empty').waitFor();
      await page.waitForLoadState('networkidle');
      assert.equal(calls.at(-1), digest(correction));
      assert.equal(await page.locator('.spelling button').count(), 0);
      assert.equal(await page.textContent('#notice'), '');
      assert.ok(await page.locator('.switchMode').isVisible());
    }

    // Let a successful verification arrive after editing, even if it was aborted.
    await page.evaluate(key => {
      const request = window.fetch;
      window.fetch = async (url, init) => {
        if (url.endsWith('/kryssklart_answers') && JSON.parse(init.body).nyckel === key) {
          window.checkSignal = init.signal;
          await new Promise(resolve => { window.releaseCheck = resolve; });
          return Response.json({ words: ['FORT'], total: 1, wiki: [] });
        }
        return request(url, init);
      };
    }, digest('snabb'));
    await query.fill('Snabbb');
    await page.waitForFunction(() => !!window.releaseCheck);
    await query.fill('Prata mjölk');
    await query.press('Enter');
    await page.locator('.empty').waitFor();
    assert.ok(await page.evaluate(() => { window.releaseCheck(); return window.checkSignal.aborted; }));
    await page.waitForLoadState('networkidle');
    assert.equal(await page.locator('.spelling button').count(), 0);
    assert.equal(await query.inputValue(), 'PRATA MJÖLK');
    assert.deepEqual(errors, []);
  } finally {
    await page.context().close();
  }
}
