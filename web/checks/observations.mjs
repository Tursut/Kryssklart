import assert from 'node:assert/strict';
import { pageAsset, watchPolicy } from './pages.mjs';
import { mixpanelConfig } from '../public/site-config.js';

export async function checkObservations(browser) {
  const page = await browser.newPage({serviceWorkers:'block', viewport:{width:360,height:800}});
  const production = mixpanelConfig.origin + mixpanelConfig.path;
  const pagesRoot = 'https://test.pages.dev/';
  let base;
  const sent = [], errors = [];
  let block = false;
  let privacySignal = false;
  await watchPolicy(page, errors);
  page.setDefaultTimeout(8000);
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', route => {
    const req = route.request();
    const url = req.url();
    if (url.endsWith('/vendor/mixpanel.js') || url.startsWith(mixpanelConfig.apiHost + '/')) {
      if (base !== production || privacySignal) errors.push('Unexpected analytics request');
      return route.abort();
    }
    if (url.startsWith(base)) {
      const file = url.slice(base.length) || 'index.html';
      if (block && file === 'observations.js') return route.abort();
      return route.fulfill(pageAsset(file, base === production || base === pagesRoot));
    }
    if (url.endsWith('/observe_search')) {
      sent.push(req.postDataJSON());
      return route.fulfill({status:503, body:''});
    }
    if (url.endsWith('/kryssklart_sok')) {
      return route.fulfill({json:{total:0,words:[]}});
    }
    if (url.endsWith('/kryssklart_answers')) {
      const offset=req.postDataJSON().start_rad;
      return route.fulfill({json:{total:13,words:[...'ABCDEFGHIJKLM'].slice(offset,offset+12),wiki:[]}});
    }
    return route.abort();
  });
  const input = page.locator('#query');
  const first = page.locator('#groups .word').first();
  const notice = page.locator('#automaticSearchNotice');
  try {
    for (base of [pagesRoot + 'unlisted/', production + 'unlisted/', pagesRoot]) {
      await page.goto(base, {waitUntil:'networkidle'});
      await input.fill('Test');
      await input.press('Enter');
      await first.waitFor();
      await page.waitForLoadState('networkidle');
      assert.equal(await notice.isVisible(),false);
      assert.equal(sent.length,0);
    }
    base = production;
    await page.goto(base, {waitUntil:'networkidle'});
    assert.equal(await notice.isVisible(),true);
    assert.equal(await page.locator('#shareSearches, #privacyContact').count(),0);
    await input.fill('Prov');
    await first.waitFor();
    await input.fill('Provfråga');
    await first.waitFor();
    await input.press('Enter');
    await page.click('#showMore');
    await page.locator('#groups .word').nth(12).waitFor();
    await page.waitForLoadState('networkidle');
    assert.equal(sent.length,1);
    assert.deepEqual(Object.keys(sent[0]).sort(),['elapsed_ms','event_id','kind','matches','method','outcome','term']);
    assert.equal(sent[0].term,'provfråga');
    assert.equal(sent[0].method,'form');
    assert.equal(sent[0].matches,13);
    await page.click('#t1');
    await page.locator('#pattern input').first().fill('B?K');
    await page.locator('.empty').waitFor();
    await page.waitForTimeout(2250);
    assert.equal(sent.length,2);
    assert.equal(sent[1].term,'B?K');
    assert.equal(sent[1].matches,0);
    assert.equal(sent[1].method,'preview');
    assert.equal(page.url(), production + '#b=b_k');
    block=true;
    await page.reload({waitUntil:'networkidle'});
    await page.locator('.empty').waitFor();
    assert.equal(await page.locator('#t1').getAttribute('aria-selected'), 'true');
    await page.click('#t0');
    await input.fill('Test');
    await input.press('Enter');
    await first.waitFor();
    assert.equal(sent.length,2);
    block=false;
    privacySignal = true;
    for (const [signal,value] of [['globalPrivacyControl',true],['doNotTrack','1']]) {
      await page.addInitScript(([key,v]) => {
        if (sessionStorage.getItem('signal') === key) Object.defineProperty(navigator,key,{value:v});
      }, [signal,value]);
      await page.evaluate(key => sessionStorage.setItem('signal',key),signal);
      await page.reload({waitUntil:'networkidle'});
      await input.fill('Test');
      await input.press('Enter');
      await first.waitFor();
      await page.waitForLoadState('networkidle');
      assert.equal(await notice.isVisible(),false);
      assert.equal(sent.length,2);
    }
    assert.deepEqual(errors,[]);
  } finally { await page.context().close(); }
}
