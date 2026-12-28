import { checkStatistics } from './statistics.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const base = 'http://127.0.0.1/Kryssklart/';
const html = await readFile('Kryssklart.html', 'utf8');
const browser = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }
);

async function checkSun(page) {
  const sun = page.locator('.sun');
  const active = () => sun.evaluate(el => el.getAnimations({ subtree: true }).map(a => a.animationName));
  const finish = () => sun.evaluate(el => el.getAnimations({ subtree: true }).forEach(a => a.finish()));
  await page.click('#reset');
  await page.clock.install();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await page.clock.fastForward(29_000);
  await page.fill('#query', 'HAV');
  assert.deepEqual(await active(), []);

  // Reuse the same draw twice to verify that consecutive gestures differ.
  const bounds = await page.locator('#query').boundingBox();
  for (const [draw, name, elapsed] of [
    [0, 'soft-blink', 1_000], [0, 'stretch-rays', 30_000],
    [0.4, 'tilt', 30_000], [0.9, 'smile', 30_000]
  ]) {
    await page.evaluate(value => { Math.random = () => value; }, draw);
    await page.clock.fastForward(elapsed);
    assert.ok((await active()).includes(name), name);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'query');
    assert.deepEqual(await page.locator('#query').boundingBox(), bounds);
    await finish();
  }
  await page.clock.fastForward(29_000);
  await page.press('#t0', 'ArrowRight');
  assert.ok((await active()).includes('peek'));
  await page.clock.fastForward(1_000);
  assert.equal(await sun.getAttribute('data-motion'), null);
  await finish();
  await page.clock.fastForward(30_000);
  assert.ok((await active()).includes('tilt'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForSelector('.sun:not([data-motion])');
  await page.clock.fastForward(60_000);
  assert.deepEqual(await active(), []);
  assert.equal(await sun.getAttribute('data-motion'), null);
}

async function check(width, offline) {
  const page = await browser.newPage({
    viewport: { width, height: 800 },
    serviceWorkers: 'block',
    reducedMotion: 'reduce'
  });
  const errors = [];
  let lookups = 0;
  page.on('pageerror', (error) => errors.push(error.message));
  page.setDefaultTimeout(5000);

  // Läs endast webbplatsens lokala filer. Inga anrop ska lämna testet.
  await page.route('**/*', async (route) => {
    const url = route.request().url();
    if (!offline && url.endsWith('/rest/v1/rpc/kryssklart_ledtrad')) {
      const body = route.request().postDataJSON();
      assert.deepEqual(Object.keys(body), ['nyckel']);
      assert.match(body.nyckel, /^[a-f0-9]{64}$/);
      lookups++;
      if (lookups === 1) return route.fulfill({ status: 503, body: '' });
      return route.fulfill({
        json:
          lookups === 2
            ? [
                { answer: 'MUSIK', puzzles: 2 },
                { answer: 'NOT', puzzles: 1 },
                { answer: 'TON', puzzles: 4 }
              ]
            : []
      });
    }
    if (!offline && url.endsWith('/rest/v1/rpc/kryssklart_sok')) {
      const { monster } = route.request().postDataJSON();
      if (monster === 'B?K') return route.fulfill({ json: { total: 1, words: ['BOK'] } });
      if (monster === 'ZZZZZ') return route.fulfill({ json: { total: 0, words: [] } });
      return route.fulfill({ status: 503, body: '' });
    }
    if (!offline && url.startsWith(base)) {
      const file = url.slice(base.length) || 'index.html';
      if (/^[\w.-]+\.(html|css|js|svg|woff2)$/.test(file)) {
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
      await page.setContent(html, { timeout: 15_000 });
    } else {
      await page.goto(base);
    }

    const checkWidth = async () =>
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    const query = page.locator('#query');
    const words = page.locator('#groups button');
    const cells = page.locator('#pattern input');
    const chooseLength = (n) => page.click('[data-length="' + n + '"]');
    const filterLength = (n) => page.click('#options button[aria-label="' + n + ' bokstäver"]');
    const center = async (selector) => {
      const delta = await page
        .locator(selector)
        .first()
        .evaluate((row) => {
          const first = row.firstElementChild.getBoundingClientRect();
          const last = row.lastElementChild.getBoundingClientRect();
          return Math.abs(first.left + last.right - innerWidth);
        });
      assert.ok(delta < 2, selector + ' off center by ' + delta / 2);
    };
    assert.equal(await page.locator('#t0').getAttribute('aria-selected'), 'true');
    const checkShuffle = async () => {
      const samples = page.locator('.samples button');
      const before = await samples.allTextContents();
      await page.locator('#shuffle').press('Enter');
      const after = await samples.allTextContents();
      assert.equal(new Set(after).size, 3);
      assert.ok(after.every(word => !before.includes(word)));
      assert.equal(await page.evaluate(() => document.activeElement.id), 'shuffle');
      assert.equal(await page.isHidden('#answers'), true);
    };
    await checkShuffle();
    await page.locator('#t0').press('ArrowRight');
    assert.equal(await page.locator('#t1').getAttribute('aria-selected'), 'true');
    assert.equal(await page.evaluate(() => document.activeElement.id), 't1');
    await checkShuffle();
    assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    assert.ok(await page.evaluate(() => {
      document.querySelector('#t0').click();
      return document.querySelector('.sun').getAnimations().some(a => a.animationName === 'peek');
    }));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const checkFooter = async () => {
      const footer = await page.locator('footer').boundingBox();
      const main = await page.locator('main').boundingBox();
      assert.ok(footer.y >= main.y + main.height - 1);
    };
    assert.ok((await page.locator('footer').boundingBox()).y >= 800);
    assert.equal(await page.locator('footer summary:visible').count(), offline ? 2 : 1);
    const credits = page.locator('#credits summary');
    await credits.focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    assert.equal(await page.locator('#credits a').first().evaluate(a => a === document.activeElement), true);
    await checkWidth();
    await credits.press('Enter');
    await page.locator('.back-to-search').click();
    await query.fill('Gås runt i Mekka');
    assert.equal(await query.inputValue(), 'GÅS RUNT I MEKKA');
    await page.click('#search');
    await words.filter({ hasText: 'KABA' }).waitFor();
    if (!offline) assert.match(await page.textContent('#notice'), /lexikonet/);
    await checkFooter();
    await center('.items');
    await checkWidth();
    await page.click('#reset');
    assert.equal(await query.inputValue(), '');
    assert.equal(await page.isHidden('#answers'), true);

    if (offline) {
      await page.locator('#personal summary').click();
      await page.locator('#collection').setInputFiles({
        name: 'sample.jsonl',
        mimeType: 'text/plain',
        buffer: Buffer.from(
          ['MUSIK', 'NOT', 'TON'].map((w, i) => JSON.stringify(['provord', w, [2, 1, 4][i]])).join('\n')
        )
      });
      await page.locator('#forget').waitFor();
    } else assert.equal(await page.locator('#personal').isHidden(), true);

    await query.fill('Provord');
    await query.press('Enter');
    await words.first().waitFor();
    assert.deepEqual(await words.allTextContents(), ['TON', 'NOT', 'MUSIK']);
    assert.doesNotMatch(await page.innerText('#answers'), /kryss/i);
    await page.click('#filter');
    await filterLength(3);
    await page.keyboard.type('X');
    assert.equal(await words.count(), 0);
    await page.keyboard.press('Home');
    await page.keyboard.type('N');
    assert.deepEqual(await words.allTextContents(), ['NOT']);
    assert.equal(lookups, offline ? 0 : 2);

    await page.click('#t1');
    assert.equal(await cells.count(), 5);
    await chooseLength(3);
    assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    assert.ok(
      await page.evaluate(() => {
        document.querySelector('[data-length="8"]').click();
        return document.querySelector('#pattern').getAnimations({ subtree: true }).length;
      })
    );
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await cells.last().fill('X');
    await chooseLength(3);
    await chooseLength(8);
    assert.equal(await cells.last().inputValue(), '');
    await cells.first().fill('B?K');
    await words.filter({ hasText: 'BOK' }).waitFor();
    await center('#pattern');
    await page.click('#t0');
    assert.deepEqual(await words.allTextContents(), ['NOT']);
    await page.click('#t1');
    await words.filter({ hasText: 'BOK' }).click();
    assert.equal(await query.inputValue(), 'BOK');
    await words.filter({ hasText: 'SKRIFT' }).waitFor();
    assert.equal(await page.isHidden('#filters'), true);
    await page.click('#reset');
    await page.click('#t1');
    assert.deepEqual(await cells.evaluateAll((inputs) => inputs.map((i) => i.value)), Array(5).fill(''));
    await cells.first().fill('ZZZZZ');
    await page.click('#findWords');
    await page.locator('.empty').waitFor();
    if (!offline) {
      await cells.first().fill('XXX');
      await page.click('#findWords');
      await page.locator('#notice').filter({ hasText: 'Det gick inte' }).waitFor();
      assert.equal(await page.isHidden('#answers'), true);
    }
    await page.click('#clean');
    await page.click('#expand');
    await chooseLength(10);
    await page.keyboard.type('KANELBULLE');
    await checkWidth();
    await page.click('#clean');
    await page.click('#expand');
    await chooseLength(21);
    await page.click('#findWords');
    await words.first().waitFor();
    assert.equal((await words.first().textContent()).length, 21);
    await checkWidth();
    await page.click('#showMore');
    await words.nth(12).waitFor();
    await checkFooter();
    await page.click('#reset');
    await page.click('#t0');
    await query.fill('Snabb');
    await page.click('#search');
    await words.filter({ hasText: 'FORT' }).click();
    await page.getByRole('button', { name: 'SNABB – sök som ledtråd' }).waitFor();
    assert.equal(await query.inputValue(), 'FORT');
    await page.locator(offline ? '#forget' : '#reset').click();
    assert.equal(await page.isHidden('#answers'), true);
    await checkSun(page);
    assert.deepEqual(errors, []);
  } finally {
    await page.context().close();
  }
}

try {
  await checkStatistics(browser);
  for (const width of [360, 1280]) {
    await check(width, false);
    await check(width, true);
  }
} finally {
  await browser.close();
}
