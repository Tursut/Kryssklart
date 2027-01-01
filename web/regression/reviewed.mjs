import test from 'node:test';
import assert from 'node:assert/strict';
import { combineReviewed } from '../../database/clues.js';
import { clueMatches, parsePattern, normalizeClue } from '../public/match.js';
import { reviewed } from '../../database/input/reviewed.js';

test('Observed answers rank first, respect cell masks and preserve attribution', () => {
  const base = { index: { husdjur: 'KATT HUND MUS' }, wikiWords: 'MUS' };
  const hit = combineReviewed('husdjur', base, 'HUND KATT HÄST');
  assert.equal(hit.index.husdjur, 'HUND KATT HÄST MUS');
  assert.equal(hit.wikiWords, 'MUS');
  const hints = clueMatches(hit.index, 'husdjur', parsePattern('H???'));
  assert.deepEqual(hints.words, ['HUND', 'HÄST']);
  assert.deepEqual(hints.lengths, []);
  assert.equal(base.index.husdjur, 'KATT HUND MUS');
});

test('Either source works independently and unknown clues retain their fallback', () => {
  const base = { index: { djur: 'RÄV' } };
  assert.equal(combineReviewed('djur', base, undefined), base);
  assert.equal(combineReviewed('djur', null, undefined), null);
  const hit = combineReviewed('rött djur', null, 'RÄV');
  assert.deepEqual(clueMatches(hit.index, 'rött djur', parsePattern('????')).lengths, [3]);
});

test('The approved snapshot only contains normalized keys and distinct valid words', () => {
  for (const [key, answers] of reviewed) {
    assert.ok(key);
    assert.equal(key, normalizeClue(key));
    assert.match(answers, /^[A-ZÅÄÖ]{1,10}( [A-ZÅÄÖ]{1,10})*$/);
    const words = answers.split(' ');
    assert.equal(new Set(words).size, words.length);
  }
});
