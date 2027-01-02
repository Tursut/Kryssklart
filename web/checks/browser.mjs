import { checkSocial } from './social.mjs';
import { checkKluring } from './kluring.mjs';
import { checkSpelling } from './spelling.mjs';
import { checkDiscovery } from './discovery.mjs';
import { checkObservations } from './observations.mjs';
import { checkStatistics } from './statistics.mjs';
import { checkLinks } from './links.mjs';
import { checkReset } from './reset.mjs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { checkPolicy, pageAsset, watchPolicy } from './pages.mjs';
import { chromium } from 'playwright-core';

const base = 'http://127.0.0.1/Kryssklart/';
const html = await readFile('Kryssklart.html', 'utf8');
assert.ok(html.length < 180000);
assert.doesNotMatch(html, /longWords|findClueIndex|synlex\.js|const dictionaries/);
const browser = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }
);

async function checkClouds(page) {
  const clouds = page.locator('.cloud');
  assert.equal(await clouds.count(), 3);
  assert.ok(await clouds.evaluateAll(nodes => nodes.every(cloud => {
    const animation = cloud.getAnimations()[0];
    const sky = cloud.parentElement.getBoundingClientRect();
    const { delay, duration } = animation.effect.getTiming();
    // Sample just inside the loop boundaries to catch a visible jump on restart.
    animation.currentTime = duration + 1 + delay;
    const start = cloud.getBoundingClientRect().right;
    animation.currentTime = duration - 1 + delay;
    const end = cloud.getBoundingClientRect().left;
    animation.currentTime = duration * 1.5 + delay;
    return start <= sky.left + 1 && end >= sky.right - 1 &&
      getComputedStyle(cloud).pointerEvents === 'none';
  })));
  await page.locator('.sun-button').click({ trial: true });
}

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
  const button = page.getByRole('button', { name: 'Lek med solen' });
  assert.equal(await button.evaluate(el => getComputedStyle(el).webkitTapHighlightColor),
    'rgba(0, 0, 0, 0)');
  await button.press('Space');
  assert.ok(await button.evaluate(el => el.matches(':focus-visible') && getComputedStyle(el).outlineStyle !== 'none'));
  await button.click();
  assert.equal(await sun.getAttribute('data-trick'), null);
  await page.clock.fastForward(60_000);
  assert.deepEqual(await active(), []);
  assert.equal(await sun.getAttribute('data-motion'), null);

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const seen = new Set();
  for (let i = 0; i < 6; i++) {
    await page.clock.fastForward(2000);
    if (i === 0) await button.press('Enter');
    else await button.click();
    seen.add(await sun.getAttribute('data-trick'));
    assert.ok((await active()).length);
    await finish();
    await page.waitForSelector('.sun:not([data-trick])');
  }
  assert.equal(seen.size, 6);
  await page.clock.fastForward(2000);
  await button.click({ clickCount: 5 });
  assert.equal(await sun.getAttribute('data-trick'), 'sulk');
  await finish();
  await page.waitForSelector('.sun:not([data-trick])');
  assert.deepEqual(await active(), []);
}

async function check(width, offline) {
  const page = await browser.newPage({
    viewport: { width, height: 800 },
    serviceWorkers: 'block',
    reducedMotion: 'reduce'
  });
  const errors = [];
  const answers = new Map(Object.entries({
    stall: ['HÄST'], mjölk: ['DRYCK'],
    'gås runt i mekka': ['KABA'], provord: ['TON','LÅT','NOT','MUSIK'], 'ljus tid': ['DAG'],
    bok: ['SKRIFT'], snabb: ['FORT', ...Array.from('ABCDEFGHIJKL', c => 'TEST'+c)], fort: ['SNABB'], accentuering: ['BETONING'], betoning: ['ACCENTUERING']
  }).map(([key, words]) => [createHash('sha256').update(key).digest('hex'), words]));
  const reports = [];
  let lookups = 0;
  let letterCalls = 0;
  let throttle = false;
  page.on('pageerror', (error) => errors.push(error.message));
  await watchPolicy(page, errors);
  page.setDefaultTimeout(5000);

  // Läs endast webbplatsens lokala filer. Inga anrop ska lämna testet.
  await page.route('**/*', async (route) => {
    const url = route.request().url();
    if (!offline && url.endsWith('/rest/v1/rpc/kryssklart_report')) {
      reports.push(route.request().postDataJSON());
      if (reports.length === 1) return route.fulfill({ status: 503, body: '' });
      return route.fulfill({ json: true });
    }
    if (!offline && url.endsWith('/rest/v1/rpc/kryssklart_answers')) {
      const body = route.request().postDataJSON();
      assert.deepEqual(Object.keys(body), ['nyckel', 'start_rad']);
      assert.match(body.nyckel, /^[a-f0-9]{64}$/);
      lookups++;
      if (throttle) return route.fulfill({ status: 429, json: { details: '1' } });
      const all = answers.get(body.nyckel) || [];
      const words = all.slice(body.start_rad,body.start_rad+12);
      return route.fulfill({ json: { words, total: all.length, wiki: [] } });
    }
    if (!offline && url.endsWith('/rest/v1/rpc/kryssklart_sok')) {
      letterCalls++;
      const { monster, start_rad } = route.request().postDataJSON();
      if (monster === '?'.repeat(21)) {
        const words = Array.from('ABCDEFGHIJKLM', c => c + 'A'.repeat(20));
        return route.fulfill({ json: { total: 13, words: words.slice(start_rad, start_rad + 12) } });
      }
      if (monster === 'B?K') return route.fulfill({ json: { total: 1, words: ['BOK'] } });
      if (monster === 'ZZZZZ') return route.fulfill({ json: { total: 0, words: [] } });
      return route.fulfill({ status: 503, body: '' });
    }
    if (!offline && url.startsWith(base)) {
      const file = url.slice(base.length) || 'index.html';
      if (/^[\w.-]+\.(html|css|js|svg|woff2)$/.test(file)) {
        return route.fulfill(pageAsset(file));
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

    await checkSocial(page, 'Gillar du korsord?');
    const checkWidth = async () =>
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    const query = page.locator('#query');
    const words = page.locator('#groups .word');
    const answerHint = page.getByText('Tryck på ett ord för att söka vidare.', { exact: true });
    assert.ok(await answerHint.isHidden());
    const cells = page.locator('#pattern input');
    const tryLetters = page.locator('.search-help [data-example=letters]');
    const tryClue = page.locator('.search-help [data-example=clue]');
    const chooseLength = (n) => page.click('[data-length="' + n + '"]');
    const checkLengthLabels = async () => {
      const labels = page.locator('#groups .set :is(h2, h3)');
      assert.ok(await labels.count());
      assert.ok(await labels.evaluateAll(elements => elements.every(label => {
        const style = getComputedStyle(label);
        const word = label.nextElementSibling.querySelector('.word');
        return style.textAlign === 'center' &&
          Number(style.fontWeight) < Number(getComputedStyle(word).fontWeight) &&
          ['::before', '::after'].every(side => getComputedStyle(label, side).content === 'none');
      })));
    };
    const checkClueResults = async (focused = 0, total) => {
      const count = await words.count();
      assert.equal(await answerHint.isVisible(), count > 0);
      assert.equal(await page.locator('#filter, #filters, #mask, #options').count(), 0);
      assert.equal(await page.isHidden('#total'), true);
      assert.doesNotMatch(await page.innerText('#answers'), /Filtrera|\d+ svar|kryss/i);
      assert.equal(await page.getByRole('status').filter({ hasText: /svar$/ }).textContent(), (total ?? count) + ' svar');
      const target = count ? words.nth(focused) : page.locator('.empty');
      assert.ok(await target.evaluate(el => el === document.activeElement));
      await checkWidth();
    };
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
    assert.equal(await page.locator(".panel").evaluate(el => getComputedStyle(el).backgroundColor), "rgb(220, 242, 255)");
    assert.equal(await page.locator('#t0').getAttribute('aria-selected'), 'true');
    const samples = page.locator('#intro .samples button');
    const checkClues = async () => {
      const placeholder = await query.getAttribute('placeholder');
      const buttons = await samples.allTextContents();
      assert.match(placeholder, /^T\.ex\. (går utan ben|kan vara sur|har tänder|kan man slå|kan vara blå)$/);
      assert.equal(buttons.length, 3);
      assert.match(buttons[0], /^(PIPPI|SKUM|BÄR|VIND)$/);
      for (const phrase of buttons.slice(1)) {
        assert.match(phrase, /^(HAR BLAD|SLÅ DANK|PRATA STRUNT|GÅR PÅ VATTEN|SLÅ TILL)$/);
      }
      assert.equal(new Set([placeholder.slice(6).toUpperCase(), ...buttons]).size, 4);
      assert.equal(await query.inputValue(), '');
      assert.equal(lookups, 0);
      return { placeholder, buttons };
    };
    const checkShuffle = async (phraseCount) => {
      const before = await samples.allTextContents();
      await page.locator('#shuffle').press('Enter');
      const after = await samples.allTextContents();
      assert.equal(new Set(after).size, 3);
      assert.equal(after.filter(word => word.includes(' ')).length, phraseCount);
      assert.ok(after.every(word => !before.includes(word)));
      assert.equal(await page.evaluate(() => document.activeElement.id), 'shuffle');
      assert.equal(await page.isHidden('#answers'), true);
    };
    const initial = await checkClues();
    await checkShuffle(2);
    const shuffled = await checkClues();
    assert.notEqual(shuffled.placeholder, initial.placeholder);
    await page.locator('#t0').press('ArrowRight');
    assert.equal(await page.locator('#t1').getAttribute('aria-selected'), 'true');
    assert.equal(await page.evaluate(() => document.activeElement.id), 't1');
    assert.deepEqual(await samples.allTextContents(), ['B?K', '?ÅT', 'ÄP?LE']);
    await checkShuffle(0);
    assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await checkClouds(page);
    assert.ok(await page.evaluate(() => {
      document.querySelector('#t0').click();
      return document.querySelector('.sun').getAnimations().some(a => a.animationName === 'peek');
    }));
    assert.deepEqual(await checkClues(), shuffled);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const checkFooter = async () => {
      const footer = await page.locator('footer').boundingBox();
      const main = await page.locator('main').boundingBox();
      assert.ok(footer.y >= main.y + main.height - 1);
    };
    assert.ok((await page.locator('footer').boundingBox()).y >= 800);
    assert.deepEqual(await page.locator('footer h2').allTextContents(), ['Användningsvillkor']);
    assert.equal(await page.locator('footer .back-to-search').getAttribute('href'), '#start');
    assert.equal(await page.locator('footer summary:visible').count(), 1);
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
    if (offline) {
      await page.locator('#notice').filter({ hasText: 'Anslut till internet' }).waitFor();
      await tryLetters.click();
      assert.equal(await page.locator('#t1').getAttribute('aria-selected'), 'true');
      await page.locator('#notice').filter({ hasText: 'Anslut till internet' }).waitFor();
      await checkWidth();
      assert.equal(await words.count(), 0);
      await page.locator('#home').press('Enter');
      assert.equal(await query.inputValue(), '');
      assert.equal(await page.innerText('#notice'), '');
      assert.ok(await page.isVisible('#intro'));
      assert.deepEqual(errors, []);
      return;
    }
    await words.filter({ hasText: 'KABA' }).waitFor();
    const output = await page.locator('.output').boundingBox();
    const social = await page.locator('.social').boundingBox();
    assert.ok(output.y + output.height <= social.y);
    await page.click('#report');
    assert.equal(await page.innerText('#reportContext'), 'Ledtråd: gås runt i mekka');
    assert.equal(await page.inputValue('#reportAnswer'), 'KABA');
    await page.fill('#reportNote', 'Testförslag');
    await checkWidth();
    await page.click('#reportSend');
    await page.locator('#reportError').filter({ hasText: 'Försök igen' }).waitFor();
    const formTitle = 'Hjälp oss förbättra Kryssklart';
    assert.equal(await page.innerText('#reportTitle'), formTitle);
    assert.equal(await page.inputValue('#reportNote'), 'Testförslag');
    await page.click('#reportSend');
    await page.locator('#reportThanks').waitFor();
    assert.equal(await page.innerText('#reportTitle'), 'Tack för hjälpen!');
    assert.equal(await page.innerText('#reportThanks'), 'Vi har tagit emot din rapport.');
    assert.deepEqual(reports[0], { kind: 'clue', term: 'gås runt i mekka', choice: 'KABA', note: 'Testförslag', page_start: 0 });
    assert.deepEqual(reports[0], reports[1]);
    await page.click('#reportClose');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'report');
    assert.equal(await query.inputValue(), 'GÅS RUNT I MEKKA');
    assert.deepEqual(await words.allTextContents(), ['KABA']);

    await checkFooter();
    await center('.items');
    await checkWidth();
    await page.click('#reset');
    assert.equal(await query.inputValue(), '');
    assert.equal(await page.isHidden('#answers'), true);

    await query.fill('Provord');
    await query.press('Enter');
    await words.first().waitFor();
    assert.deepEqual(await words.allTextContents(), ['TON', 'LÅT', 'NOT', 'MUSIK']);
    await checkClueResults();
    await checkLengthLabels();
    assert.deepEqual(await page.locator('.set h2').allTextContents(), ['3 bokstäver', '5 bokstäver']);
    await page.keyboard.press('Tab');
    assert.ok(await words.nth(1).evaluate(el => el === document.activeElement));
    assert.equal(lookups, 2);

    await query.fill('Ljus tid');
    await page.click('#search');
    await words.first().waitFor();
    assert.deepEqual(await words.allTextContents(), ['DAG']);
    await checkClueResults();
    await center('.items');
    const panel = await page.locator('.panel').boundingBox();
    const top = await page.locator('#groups').boundingBox();
    assert.ok(top.y - panel.y - panel.height < 30);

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
    await cells.last().click();
    assert.match(await cells.last().evaluate(el => getComputedStyle(el).boxShadow),
      /rgb\(0, 121, 176\)/);
    await cells.last().fill('X');
    await chooseLength(3);
    await chooseLength(8);
    assert.equal(await cells.last().inputValue(), '');
    await cells.first().fill('B?K');
    await words.filter({ hasText: 'BOK' }).waitFor();
    assert.ok(await answerHint.isVisible());
    await page.click('#report');
    assert.equal(await page.innerText('#reportContext'), 'Bokstäver: B?K');
    assert.equal(await page.inputValue('#reportNote'), '');
    await page.keyboard.press('Escape');
    await page.locator('#reportDialog').waitFor({ state: 'hidden' });
    assert.equal(reports.length, 2);
    await page.click('#report');
    await page.click('#reportSend');
    await page.locator('#reportThanks').waitFor();
    assert.deepEqual(reports[2], { kind: 'letters', term: 'B?K', choice: 'BOK', note: '', page_start: 0 });
    await page.click('#reportClose');
    const beforeEnter = letterCalls;
    await cells.last().press('Enter');
    await page.waitForTimeout(500);
    assert.equal(letterCalls, beforeEnter);
    await center('#pattern');
    await checkLengthLabels();
    assert.match(await page.innerText('#total'), /\d+ ord/);
    assert.equal(await page.textContent('#clueStatus'), '');
    await page.click('#t0');
    assert.deepEqual(await words.allTextContents(), ['DAG']);
    await page.click('#t1');
    await words.filter({ hasText: 'BOK' }).press('Enter');
    assert.equal(await query.inputValue(), 'BOK');
    await words.filter({ hasText: 'SKRIFT' }).waitFor();
    await checkClueResults();
    await query.fill('Ö');
    await query.press('Enter');
    await page.locator('.empty').waitFor();
    await checkClueResults();
    assert.ok(await page.isHidden('#report'));
    assert.match(await page.innerText('.empty'), /Ingen träff på ledtråden/);
    assert.equal(await page.locator('.empty button').count(), 1);
    assert.ok(await page.getByRole('button', { name: 'Sök med bokstäver' }).isVisible());
    await page.click('#reset');
    await page.click('#t1');
    assert.deepEqual(await cells.evaluateAll((inputs) => inputs.map((i) => i.value)), Array(5).fill(''));
    await cells.first().fill('ZZZZZ');
    await page.click('#findWords');
    await page.locator('.empty').waitFor();
    assert.match(await page.innerText('.empty'), /Kontrollera antalet rutor/);
    assert.equal(await cells.evaluateAll(inputs => inputs.map(i => i.value).join('')), 'ZZZZZ');
    assert.ok(await answerHint.isHidden());
    {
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
    assert.ok(await answerHint.isVisible());
    await checkFooter();
    await page.click('#reset');
    await page.click('#t0');
    await query.fill('Snabb');
    await page.locator('#answers').waitFor();
    assert.equal(await query.evaluate(el => el === document.activeElement), true);
    await words.first().waitFor();
    const beforeSubmit = lookups;
    await query.press('Enter');
    throttle = true;
    await page.click('#showMore');
    await page.locator('#pageError').filter({ hasText: '1 sekund' }).waitFor();
    assert.equal(await words.count(), 12);
    await page.click('#showMore');
    assert.equal(lookups, beforeSubmit + 1);
    throttle = false;
    await page.locator('#pageError').filter({ hasText: 'Nu kan du söka igen' }).waitFor();
    await page.click('#showMore');
    await words.nth(12).waitFor();
    await checkClueResults(12);
    await page.click('#report');
    assert.equal(await page.innerText('#reportTitle'), formTitle);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'reportTitle');
    assert.equal(await page.inputValue('#reportAnswer'), '');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'reportAnswer');
    assert.equal(await page.locator('#reportAnswer').evaluate(el => getComputedStyle(el).outlineColor),
      'rgb(0, 127, 144)');
    await page.selectOption('#reportAnswer', 'TESTL');
    await page.click('#reportSend');
    await page.locator('#reportThanks').waitFor();
    assert.deepEqual(reports[3], { kind: 'clue', term: 'snabb', choice: 'TESTL', note: '', page_start: 12 });
    await page.click('#reportClose');
    assert.equal(await words.count(), 13);
    await words.filter({ hasText: 'FORT' }).click();
    await page.getByRole('button', { name: 'SNABB – sök som ledtråd' }).waitFor();
    assert.equal(await query.inputValue(), 'FORT');
    await page.goBack();
    await words.filter({ hasText: 'FORT' }).waitFor();
    assert.ok(await answerHint.isVisible());
    await page.locator('#reset').click();
    assert.equal(await page.isHidden('#answers'), true);
    await query.fill('Accentuering');
    await page.click('#search');
    await words.filter({ hasText: /^BETONING$/ }).click();
    await words.filter({ hasText: /^ACCENTUERING$/ }).click();
    await words.filter({ hasText: /^BETONING$/ }).waitFor();
    assert.equal(await query.inputValue(), 'ACCENTUERING');

    const beforeLetters = letterCalls;
    await tryLetters.click();
    await words.filter({ hasText: /^BOK$/ }).waitFor();
    assert.equal(await page.locator('#t1').getAttribute('aria-selected'), 'true');
    assert.deepEqual(await cells.evaluateAll(inputs => inputs.map(input => input.value)), ['B', '', 'K']);
    assert.equal(letterCalls, beforeLetters + 1);
    await checkWidth();

    const beforeClue = lookups;
    await tryClue.press('Enter');
    await words.filter({ hasText: /^FORT$/ }).waitFor();
    assert.equal(await page.locator('#t0').getAttribute('aria-selected'), 'true');
    assert.equal(await query.inputValue(), 'SNABB');
    assert.equal(lookups, beforeClue + 1);
    assert.equal(await words.count(), 12);
    await checkClueResults(0, 13);
    // Returning to the same clue must replace the visible letter matches.
    await page.click('#t1');
    await words.filter({ hasText: /^BOK$/ }).waitFor();
    await tryClue.click();
    await words.filter({ hasText: /^FORT$/ }).waitFor();
    assert.equal(await words.count(), 12);
    await checkClueResults(0, 13);
    await page.click('#reset');

    const empty = page.locator('.empty');
    const switchMode = empty.getByRole('button', { name: 'Sök med bokstäver' });
    for (const clue of ['Stallet', 'Prata mjölk']) {
      const before = lookups;
      await query.fill(clue);
      await query.press('Enter');
      await empty.waitFor();
      await checkClueResults();
      assert.equal(await query.inputValue(), clue.toUpperCase());
      assert.equal(await empty.evaluate(el => getComputedStyle(el).outlineStyle), 'none');
      assert.equal(await empty.evaluate(el => el.firstChild.textContent), 'Ingen träff på ledtråden.');
      assert.deepEqual(await empty.locator('button').allTextContents(), ['Sök med bokstäver']);
      assert.equal(lookups, before + 1);
    }
    await page.keyboard.press('Tab');
    assert.ok(await switchMode.evaluate(el => el === document.activeElement));
    assert.equal(await switchMode.evaluate(el => getComputedStyle(el).outline),
      'rgb(0, 121, 176) solid 3px');
    await page.keyboard.press('Enter');
    assert.equal(await page.getAttribute('#t1', 'aria-selected'), 'true');
    assert.equal(await page.evaluate(() => document.activeElement.id), 't1');
    await page.click('#t0');
    assert.equal(await query.inputValue(), 'PRATA MJÖLK');
    assert.ok(await switchMode.isVisible());
    await checkSun(page);
    assert.deepEqual(errors, []);
  } finally {
    await page.context().close();
  }
}

try {
  await checkPolicy(browser);
  await checkStatistics(browser);
  await checkKluring(browser);
  await checkObservations(browser);
  await checkDiscovery(browser);
  for (const width of [360, 1280]) {
    await checkReset(browser, { viewport: { width, height: 800 }, isMobile: width === 360, hasTouch: width === 360 });
    await checkLinks(browser, width);
    await checkSpelling(browser, width);
    await check(width, false);
    await check(width, true);
  }
} finally {
  await browser.close();
}
