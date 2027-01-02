import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { pageAsset } from './pages.mjs';

export async function checkSocial(browser, width) {
  const page = await browser.newPage({ viewport: { width, height: 800 }, timezoneId: 'America/New_York' });
  const base = 'https://preview.test/Kryssklart/';
  const profile = 'https://www.facebook.com/example/';
  const post = profile + 'posts/123';
  let config;
  try {
    await page.clock.install({ time: new Date('2026-06-03T21:59:30Z') });
    await page.route('**/*', route => {
      const url = route.request().url();
      if (!url.startsWith(base)) return route.abort();
      const file = url.slice(base.length) || 'index.html';
      if (file === 'app.js') {
        const app = readFileSync('web/public/app.js', 'utf8');
        return route.fulfill({ contentType: 'text/javascript',
          body: app.replace('showSocial();', `showSocial(${JSON.stringify(config)});`) });
      }
      return route.fulfill(pageAsset(file));
    });
    const daily = page.locator('#facebookDaily');
    const follow = page.locator('#facebookFollow a');
    for (const date of ['', '2026-06-02', '2026-06-03']) {
      config = { page: profile, date, post: date ? post : '' };
      await page.goto(base);
      assert.equal(await follow.getAttribute('href'), profile);
      assert.ok(await follow.isVisible());
      assert.equal(await page.locator('.social a').nth(1).getAttribute('href'), 'https://www.instagram.com/kryssklart.se/');
      assert.equal(await daily.isVisible(), date === '2026-06-03');
    }
    assert.equal(await daily.getAttribute('href'), post);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await follow.focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    assert.ok(await daily.evaluate(a => a.matches(':focus-visible') && getComputedStyle(a).outlineStyle !== 'none'));
    await page.clock.fastForward(31000);
    assert.ok(await daily.isHidden());
    assert.ok(await follow.isVisible());
  } finally {
    await page.context().close();
  }
}
