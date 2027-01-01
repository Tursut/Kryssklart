import test from 'node:test';
import assert from 'node:assert/strict';
import { readSearch, searchHash, shareSearch } from '../public/links.js';

test('Round-trip Swedish clues, URL delimiters and letter positions', () => {
  for (const value of ['GÅS RUNT I MEKKA', 'Ö & Ä + #1?', 'Å'.repeat(120)]) {
    const hash = searchHash('clue', value);
    assert.deepEqual(readSearch(hash), { mode: 'clue', value, source: 'deeplink' });
    assert.equal(readSearch(hash + '&via=share').source, 'shared_link');
  }
  assert.equal(searchHash('clue', 'STORT DJUR'), '#q=stort+djur');
  assert.equal(searchHash('letters', ['S','','','','L']), '#b=s___l');
  for (const value of ['ÄP?LE', '?ÅT', '?'.repeat(21), 'Ö']) {
    const hash = searchHash('letters', [...value].map(c => c === '?' ? '' : c));
    assert.deepEqual(readSearch(hash), { mode: 'letters', value, source: 'deeplink' });
  }
});

test('Reject empty, oversized and ambiguous searches', () => {
  for (const hash of ['', '#start', '#b=', '#q=%20', '#b=123', '#q=a&b=x', '#q=a&q=b',
    '#q=%FF', '#q=ord%00', '#b=' + '_'.repeat(22), '#q=' + 'a'.repeat(121)]) {
    assert.equal(readSearch(hash), null, hash);
  }
  assert.equal(readSearch('#q=sol&via=other').source, 'deeplink');
});

test('Do not copy on native cancellation. Offer manual copy on clipboard failure', async () => {
  const copied = [];
  const clipboard = { writeText: text => copied.push(text) };
  const cancel = async () => { throw new DOMException('Cancel', 'AbortError'); };
  assert.equal(await shareSearch('link', {share: cancel, clipboard}), 'cancelled');
  assert.deepEqual(copied, []);
  const denied = async () => { throw Error('denied'); };
  assert.equal(await shareSearch('link', {share: denied, clipboard}), 'copied');
  assert.deepEqual(copied, ['link']);
  assert.equal(await shareSearch('link', {clipboard: { writeText: denied }}), 'manual');
});
