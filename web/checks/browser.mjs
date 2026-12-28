import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const base = 'http://127.0.0.1/Kryssklart/';
const html = await readFile('Kryssklart.html', 'utf8');
const browser = await chromium.launch(process.env.CHROME_PATH
  ? { executablePath: process.env.CHROME_PATH }
  : { channel: 'chrome' });

async function check(width, offline) {
  const page = await browser.newPage({
    viewport: { width, height: 800 },
    serviceWorkers: 'block',
    reducedMotion: 'reduce'
  });
  const errors = [];
  let lookups = 0;
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(5000);

  // Läs endast webbplatsens lokala filer. Inga anrop ska lämna testet.
  await page.route('**/*', async route => {
    const url = route.request().url();
    if (!offline && url.endsWith('/rest/v1/rpc/kryssklart_ledtrad')) {
      const body = route.request().postDataJSON();
      assert.deepEqual(Object.keys(body), ['nyckel']);
      assert.match(body.nyckel, /^[a-f0-9]{64}$/);
      lookups++;
      if (lookups === 1) return route.fulfill({ status: 503, body: '' });
      return route.fulfill({ json: [{answer:'MUSIK', puzzles:2}] });
    }
    if (!offline && url.startsWith(base)) {
      const file = url.slice(base.length) || 'index.html';
      if (/^[\w.-]+\.(html|css|js|svg)$/.test(file)) {
        return route.fulfill({ path: join('web', 'public', file) });
      }
    }
    errors.push('Oväntat nätverksanrop till ' + new URL(url).origin);
    return route.abort();
  });

  try {
    console.log(`Provar ${offline ? 'offlinefil' : 'webb'} vid ${width} px`);
    if (offline) {
      await page.context().setOffline(true);
      await page.setContent(html);
    } else {
      await page.goto(base);
    }

    await page.locator('#lengths label').nth(3).click();
    await page.locator('#clue').fill('Gås runt i Mekka');
    await page.getByRole('button', { name: 'Hitta svaret' }).click();
    await page.locator('#results li[aria-label="KABA"]').waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

    await page.getByRole('button', { name: 'Nytt ord' }).click();
    assert.equal(await page.locator('#clue').inputValue(), '');
    const slots = page.locator('#letters input:enabled');
    assert.deepEqual(await slots.evaluateAll(inputs => inputs.map(i => i.value)), Array(5).fill(''));
    assert.equal(await page.locator('#results').isHidden(), true);
    await page.locator('#extra').selectOption('21');
    await page.locator('.search').click();
    await page.locator('#results li').first().waitFor();
    assert.equal((await page.locator('#results li').first().textContent()).length, 21);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.locator('#reset').click();
    assert.equal(await page.locator('#extra').inputValue(), '0');
    if (offline) {
      await page.locator('#personal summary').click();
      await page.locator('#collection').setInputFiles({
        name: 'sample.jsonl', mimeType: 'text/plain', buffer: Buffer.from('["provord","MUSIK",2]')
      });
      await page.locator('#forget').waitFor();
    } else {
      assert.equal(await page.locator('#personal').isHidden(), true);
    }
    await page.locator('#clue').fill('Provord');
    await page.locator('.search').click();
    await page.locator('li[aria-label="MUSIK"] small').waitFor();
    assert.equal(await page.locator('li[aria-label="MUSIK"] small').textContent(), '2 kryss');
    await page.locator('#letters input').first().fill('X');
    assert.equal(await page.locator('#results li').count(), 0);
    assert.equal(lookups, offline ? 0 : 2);
    await page.locator(offline ? '#forget' : '#reset').click();
    assert.equal(await page.locator('#results').isHidden(), true);
    assert.deepEqual(errors, []);
  } finally {
    await page.context().close();
  }
}

try {
  for (const width of [360, 1280]) {
    await check(width, false);
    await check(width, true);
  }
} finally {
  await browser.close();
}
