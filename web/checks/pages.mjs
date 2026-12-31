import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildPages } from '../pages.mjs';
import { endpoint } from '../public/search.js';
import { mixpanelConfig } from '../public/site-config.js';

// Serve the actual generated HTML and wildcard response headers to Chromium.
// The remaining files are copied verbatim by Pages.
function fixture(target) {
  const root = mkdtempSync(join(tmpdir(), 'kryssklart-headers-'));
  try {
    buildPages(root, target, '100644 blob a\tindex.html', () => readFileSync('web/public/index.html'));
    const [rule, ...lines] = readFileSync(join(root, '_headers'), 'utf8').trimEnd().split('\n');
    assert.equal(rule, '/*');
    const headers = Object.fromEntries(lines.map(line => line.trim().split(': ')));
    const body = readFileSync(join(root, target.key || '', 'index.html'));
    return { headers, body };
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const unlisted = fixture({ key: 'x'.repeat(43) });
const live = fixture({ publicSite: true });

export function pageAsset(file, publicSite = false) {
  const { headers, body } = publicSite ? live : unlisted;
  return file === 'index.html'
    ? { headers, body, contentType: 'text/html; charset=utf-8' }
    : { headers, path: join('web', 'public', file) };
}

export async function watchPolicy(page, errors) {
  await page.exposeFunction('policyFailure', directive => errors.push('CSP: ' + directive));
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', event => window.policyFailure(event.effectiveDirective));
  });
}

// Exercise enforcement separately so expected violations cannot mask app errors.
export async function checkPolicy(browser) {
  const page = await browser.newPage({ serviceWorkers: 'block' });
  page.setDefaultTimeout(5000);
  const base = 'https://preview.test/unlisted/';
  const parent = 'https://other.test/';
  const wiki = 'https://sv.wiktionary.org/wiki/fort';
  const doi = 'https://doi.org/10.23695/agcm-ny22';
  const unexpected = [];
  const blocked = [
    'https://other.test/blocked', endpoint + '/rest/v1/rpc/observe_search',
    mixpanelConfig.apiHost + '/track/'
  ];
  await page.route('**/*', route => {
    const url = route.request().url();
    if (url === parent) return route.fulfill({ contentType: 'text/html', body: `<iframe src="${base}"></iframe>` });
    if (url.startsWith(base)) return route.fulfill(pageAsset(url.slice(base.length) || 'index.html'));
    if (url.endsWith('/rest/v1/rpc/kryssklart_answers')) {
      return route.fulfill({ json: { words: ['FORT'], total: 1, wiki: ['FORT'] } });
    }
    if (url === wiki || url === doi) return route.fulfill({ contentType: 'text/html', body: 'OK' });
    unexpected.push(url);
    return route.abort();
  });
  try {
    await page.goto(base);
    await page.evaluate(urls => {
      window.blocked = [];
      document.addEventListener('securitypolicyviolation', event => window.blocked.push(event.effectiveDirective));
      const script = document.createElement('script');
      script.textContent = 'window.inlineRan = true';
      document.head.append(script);
      for (const url of urls) fetch(url).catch(() => {});
    }, blocked);
    await page.waitForFunction(count => window.blocked.length >= count, blocked.length + 1);
    assert.deepEqual(await page.evaluate(() => window.blocked.sort()),
      ['connect-src', 'connect-src', 'connect-src', 'script-src-elem']);
    assert.equal(await page.evaluate(() => !!window.inlineRan), false);

    async function checkLink(selector, destination) {
      await page.click('#credits summary');
      const [request] = await Promise.all([
        page.waitForRequest(destination),
        page.locator(selector).first().click()
      ]);
      await page.waitForURL(destination);
      assert.equal(request.headers().referer, undefined);
    }
    await page.fill('#query', 'SNABB');
    await page.click('#search');
    await checkLink('#wiki-links a', wiki);
    await page.goto(base);
    await checkLink('#credits li a', doi);

    const denied = page.waitForEvent('console', message => message.text().includes('frame-ancestors'));
    await page.goto(parent);
    await denied;
    assert.deepEqual(unexpected, []);
  } finally {
    await page.context().close();
  }
}
