import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildPages } from '../pages.mjs';

// Read the HTML as a crawler would, without loading the app or contacting a service.
export async function checkDiscovery(browser) {
  const root = mkdtempSync(join(tmpdir(), 'discovery-'));
  const page = await browser.newPage({ javaScriptEnabled: false, serviceWorkers: 'block' });
  try {
    buildPages(root, { publicSite: true }, '100644 blob a\tindex.html', () => readFileSync('web/public/index.html'));
    const errors = [];
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      const file = url.pathname.replace(/^\/(Kryssklart\/)?/, '');
      if (url.origin === 'https://landing.test' && !file) {
        return route.fulfill({ path: join(root, 'index.html') });
      }
      if (url.origin === 'https://landing.test' && ['style.css', 'dmsans.woff2', 'mark.svg'].includes(file)) {
        return route.fulfill({ path: join('web/public', file) });
      }
      errors.push(url.pathname);
      return route.abort();
    });
    for (const [path, width] of [['/', 320], ['/Kryssklart/', 360], ['/', 1280]]) {
      const base = 'https://landing.test' + path;
      await page.setViewportSize({ width, height: 800 });
      await page.goto(base + '?q=EXAMPLE');
      assert.equal(await page.locator('html').getAttribute('lang'), 'sv');
      assert.match(await page.title(), /Korsordshjälp.*ledtråd.*bokstäver.*Kryssklart/);
      const description = await page.locator('meta[name=description]').getAttribute('content');
      assert.match(description, /korsordsledtrådar.*ord med kända bokstäver/);
      assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'), 'https://kryssklart.se/');
      assert.equal(await page.locator('meta[property="og:url"]').getAttribute('content'), 'https://kryssklart.se/');
      assert.equal(await page.locator('meta[name=robots]').count(), 0);
      assert.match(await page.locator('h1').innerText(), /Kryssklart/);
      const tagline = page.locator('.tagline');
      assert.equal((await tagline.innerText()).replaceAll('\u00a0', ' '),
        'Korsordshjälp med 10 000-tals ledtrådar och 18 000 synonymer');
      assert.ok(await tagline.evaluate(el => el.scrollWidth <= el.clientWidth));
      const help = page.locator('.search-help');
      assert.deepEqual(await help.locator('h2').allTextContents(),
        ['Hitta svar på korsordsledtrådar', 'Korsordshjälp efter antal bokstäver']);
      assert.match(await help.innerText(), /Ledtråd.*fras.*grupperade efter längd.*Bokstäver.*BOK/s);
      assert.equal(await help.locator('button:visible').count(), 0);
      assert.equal(await page.locator('script[type=module]').evaluate(el => el.src), base + 'app.js');
      assert.equal(await page.locator('link[rel=icon]').evaluate(el => el.href), base + 'mark.svg');
      assert.equal(await page.locator('link[rel=stylesheet]').evaluate(el => el.sheet.href), base + 'style.css');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    assert.deepEqual(errors, []);
  } finally {
    rmSync(root, { recursive: true, force: true });
    await page.context().close();
  }
}
