import assert from 'node:assert/strict';
import { join } from 'node:path';
import { mixpanelConfig } from '../public/site-config.js';

export async function checkLinks(browser, width) {
  const base = mixpanelConfig.origin + mixpanelConfig.path;
  const context = await browser.newContext({ viewport: {width, height: 800}, serviceWorkers: 'block' });
  const errors = [], events = [], sent = [], lookups = [];
  context.setDefaultTimeout(5000);
  context.on('page', page => page.on('pageerror', e => errors.push(e.message)));
  await context.addInitScript(native => {
    window.initialEntries = history.length;
    Object.defineProperty(navigator, 'share', {value: native ? async data => { window.sent = data.url; } : undefined});
    Object.defineProperty(navigator, 'clipboard', {value: {writeText: async url => { window.sent = url; }}});
  }, width === 360);
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === mixpanelConfig.origin) {
      const file = url.pathname.slice(1) || 'index.html';
      if (file === 'observations.js') await new Promise(resolve => setTimeout(resolve, 200));
      return route.fulfill({ path: join('web', 'public', file) });
    }
    if (url.pathname.endsWith('/observe_search')) {
      sent.push(request.postDataJSON());
      return route.fulfill({status: 204});
    }
    if (url.pathname.endsWith('/kryssklart_answers')) {
      lookups.push(request.postDataJSON());
      return route.fulfill({json: {words:['DAG'], total:1, wiki:[]}});
    }
    if (url.pathname.endsWith('/kryssklart_sok')) {
      lookups.push(request.postDataJSON());
      return route.fulfill({json: {words:[], total:0}});
    }
    if (url.origin === mixpanelConfig.apiHost && url.pathname === '/track/') {
      if (request.method() === 'POST') {
        const raw = new URLSearchParams(request.postData()).get('data');
        events.push(JSON.parse(raw.startsWith('{') ? raw : Buffer.from(raw,'base64').toString()));
      }
      return route.fulfill({body:'1', headers:{
        'Access-Control-Allow-Origin':mixpanelConfig.origin, 'Access-Control-Allow-Credentials':'true'
      }});
    }
    errors.push(url.origin);
    return route.abort();
  });
  const open = async url => {
    const page = await context.newPage();
    await page.goto(url, {waitUntil:'networkidle'});
    return page;
  };
  try {
    const page = await open(base + '?utm_source=PRIVATE');
    await page.fill('#query','Ljus tid');
    await page.locator('.word').waitFor();
    assert.equal(new URL(page.url()).hash, '#q=ljus+tid');
    await page.press('#query','Enter');
    await page.click('#share');
    const shared = await page.evaluate(() => window.sent);
    assert.equal(shared, base + '#q=ljus+tid&via=share');
    assert.equal(new URL(page.url()).hash, '#q=ljus+tid');
    if (width !== 360) assert.equal(await page.innerText('#shareStatus'), 'Länken har kopierats');
    await page.click('.back-to-search');
    assert.equal(new URL(page.url()).hash, '#q=ljus+tid');
    await page.click('.word');
    await page.waitForURL(url => url.hash === '#q=dag');
    await page.goBack();
    await page.locator('.word').waitFor();
    assert.equal(await page.inputValue('#query'), 'LJUS TID');
    await page.goForward();
    await page.locator('.word').waitFor();
    assert.equal(await page.inputValue('#query'), 'DAG');
    await page.click('#t1');
    assert.equal(new URL(page.url()).hash, '');
    await page.locator('#pattern input').first().fill('ÄP?LE');
    await page.locator('.empty').waitFor();
    const plain = page.url();
    assert.equal(new URL(plain).hash, '#b=%C3%A4p_le');
    await page.click('#share');
    const letters = await page.evaluate(() => window.sent);
    assert.equal(letters, base + '#b=%C3%A4p_le&via=share');
    await page.click('#reset');
    assert.equal(new URL(page.url()).hash, '');
    assert.equal(await page.isVisible('#share'), false);

    const before = lookups.length;
    const recipient = await open(shared);
    assert.equal(await recipient.inputValue('#query'), 'LJUS TID');
    assert.equal(await recipient.innerText('.word'), 'DAG');
    assert.equal(recipient.url(), base + '#q=ljus+tid');
    assert.equal(await recipient.evaluate(() => history.length - window.initialEntries), 0);
    await recipient.reload({waitUntil:'networkidle'});
    assert.equal(await recipient.inputValue('#query'), 'LJUS TID');
    await recipient.fill('#query','Ny fråga');
    await recipient.press('#query','Enter');
    await recipient.waitForURL('**/#q=ny+fr%C3%A5ga');
    for (const url of [plain, letters]) {
      const other = await open(url);
      assert.equal(await other.getAttribute('#t1', 'aria-selected'), 'true');
      assert.deepEqual(await other.locator('#pattern input').evaluateAll(nodes => nodes.map(n => n.value)), ['Ä','P','','L','E']);
      assert.equal(await other.isVisible('.empty'), true);
      assert.equal(lookups.at(-1).monster, 'ÄP?LE');
    }
    await open(base + '#q=ljus+tid');
    assert.equal(lookups.length - before, 6);
    assert.deepEqual(sent.map(e => e.method), ['form','answer','preview','shared_link','form','deeplink','shared_link','deeplink']);
    const ofType = name => events.filter(e => e.event === name);
    assert.equal(ofType('share_clicked').length, 2);
    assert.equal(ofType('share_link_copied').length, width === 360 ? 0 : 2);
    assert.deepEqual(ofType('search_link_opened').map(e => e.properties.search_source),
      ['shared_link','deeplink','shared_link','deeplink']);
    for (const name of ['search_submitted','search_results_viewed']) {
      assert.deepEqual(ofType(name).map(e => e.properties.search_source), ['answer','form']);
    }
    assert.doesNotMatch(JSON.stringify(events), /PRIVATE|ljus|fråga|ÄP|%C3|current_url|referrer/i);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
}
