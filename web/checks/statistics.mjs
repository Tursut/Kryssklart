import assert from 'node:assert/strict';
import { pageAsset, watchPolicy } from './pages.mjs';
import { mixpanelConfig } from '../public/site-config.js';

// Run the real SDK at the configured origin, with no external traffic.
export async function checkStatistics(browser) {
  const page = await browser.newPage({ serviceWorkers: 'block' });
  const base = mixpanelConfig.origin + mixpanelConfig.path;
  const events = [],
    errors = [];
  let blocked = false;
  page.on('pageerror', (error) => errors.push(error.message));
  await watchPolicy(page, errors);
  page.setDefaultTimeout(5000);
  await page.route('**/*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.url().startsWith(base)) {
      const name = url.pathname.slice(mixpanelConfig.path.length) || 'index.html';
      if (blocked && name === 'vendor/mixpanel.js') return route.abort();
      return route.fulfill(pageAsset(name, true));
    }
    if (url.pathname === '/rest/v1/rpc/observe_search') return route.fulfill({ status: 204 });
    if (url.pathname === '/rest/v1/rpc/kryssklart_report') return route.fulfill({ json: true });
    if (url.pathname === '/rest/v1/rpc/kryssklart_answers') return route.fulfill({ json: { words: ['FORT','KABA'], total: 2, wiki: [] } });
    if (url.pathname === '/rest/v1/rpc/kryssklart_sok') return route.fulfill({ status: 503, body: '' });
    if (url.origin === 'https://api-eu.mixpanel.com' && url.pathname === '/track/') {
      if (request.method() === 'POST') {
        assert.equal(url.searchParams.get('ip'), '0');
        const raw = new URLSearchParams(request.postData()).get('data');
        events.push(JSON.parse(raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString()));
      }
      return route.fulfill({
        body: '1',
        headers: {
          'Access-Control-Allow-Origin': mixpanelConfig.origin,
          'Access-Control-Allow-Credentials': 'true'
        }
      });
    }
    errors.push(url.origin);
    return route.abort();
  });
  try {
    await page.goto(base + '?utm_source=PRIVATE', { waitUntil: 'networkidle' });
    await page.click('.samples button:first-child');
    await page.click('#report');
    await page.selectOption('#reportAnswer', 'FORT');
    await page.fill('#reportNote', 'PRIVATE');
    await page.click('#reportSend');
    await page.locator('#reportThanks').waitFor();
    await page.click('#reportClose');
    await page.locator('.word').filter({ hasText: 'FORT' }).click();
    await page.locator('.word').first().waitFor();
    await page.click('#t1');
    await page.locator('#pattern input').first().fill('ZZZZZ');
    await page.click('#findWords');
    await page.locator('#notice').filter({ hasText: 'Det gick inte' }).waitFor();
    await page.waitForLoadState('networkidle');
    assert.deepEqual(
      events.map((item) => item.event),
      [
        'page_viewed',
        'example_used',
        'search_submitted',
        'search_results_viewed',
        'search_submitted',
        'search_results_viewed',
        'search_mode_changed',
        'search_submitted',
        'search_failed'
      ]
    );
    const props = events.map((e) => e.properties);
    assert.equal(props[2].is_example, true);
    assert.ok(props[3].result_count > 0);
    assert.equal(props[4].search_source, 'answer');
    assert.equal(props[5].word_length, 0);
    assert.equal(props[7].search_mode, 'letters');
    assert.equal(props[7].known_letter_count, 5);
    assert.equal(props[8].error_type, 'request_failed');
    assert.doesNotMatch(JSON.stringify(props), /PRIVATE|PIPPI|SKUM|BÄR|VIND|FORT|ZZZZZ|nyckel|current_url|referrer/);
    assert.equal(new Set(props.map((p) => p.distinct_id)).size, 1);
    await page.reload({ waitUntil: 'networkidle' });
    assert.equal(events.at(-1).event, 'page_viewed');
    assert.notEqual(events.at(-1).properties.distinct_id, props[0].distinct_id);
    const beforeGuide = events.length;
    await page.click('.search-help [data-example=clue]');
    await page.locator('.word').first().waitFor();
    await page.waitForLoadState('networkidle');
    const guide = events.slice(beforeGuide);
    assert.deepEqual(guide.map(e => e.event), ['example_used', 'search_submitted', 'search_results_viewed']);
    assert.equal(guide[1].properties.search_source, 'example');
    assert.equal(guide[1].properties.is_example, true);
    assert.doesNotMatch(JSON.stringify(guide), /SNABB|FORT/);
    blocked = true;
    const before = events.length;
    await page.reload({ waitUntil: 'networkidle' });
    await page.fill('#query', 'Gås runt i Mekka');
    await page.click('#search');
    await page.locator('.word').filter({ hasText: 'KABA' }).waitFor();
    assert.equal(events.length, before);
    assert.deepEqual(errors, []);
  } finally {
    await page.context().close();
  }
}
