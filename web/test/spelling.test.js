import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeClue } from '../public/match.js';
import { spellingCandidate } from '../public/spelling.js';

test('Correct one typo while retaining every word of the normalized clue', () => {
  for (const [input, expected] of [
    ['  ”STOR   FÅGGEL?” ', 'stor fågel'], ['svensk förfatare', 'svensk författare'],
    ['förfatatre', 'författare'], ['mykcet fin', 'mycket fin'], ['mycket vackerer', 'mycket vacker'],
    ['snab', 'snabb'], ['snabbb', 'snabb'], ['forfattare', 'författare'],
    ['stor fagel', 'stor fågel'], ['fjälll', 'fjäll']
  ]) assert.equal(spellingCandidate(normalizeClue(input)), expected, input);
});

test('Leave unrelated words, ambiguous changes and unsafe input alone', () => {
  for (const key of ['', 'ö', 'prata mjölk', 'stallet', 'finns i stallet', 'fågeln',
    'författare', 'mycket fin', 'snabbb fåggel', 'snabbb 123', 'snabbb-fågel',
    'ab'.repeat(58) + ' snab', 'ab'.repeat(57) + 'a snab', '<snabbb>']) {
    assert.equal(spellingCandidate(key), null, key);
  }
});
