import test from 'node:test';
import assert from 'node:assert/strict';
import { match, parsePattern, maxLength } from '../public/match.js';
import { words } from '../public/words.js';

test('Svenska bokstäver och olika Unicode-former', () => {
  assert.deepEqual(parsePattern('a\u030aäö'), ['Å', 'Ä', 'Ö']);
  assert.deepEqual(match(['å', 'ä', 'a', 'ö','O'], parsePattern('ö')), ['Ö']);
  assert.deepEqual(match(['år', 'ar', 'är'], parsePattern('å?')), ['ÅR']);
  assert.deepEqual(match(words, parsePattern('äp?le')), ['ÄPPLE']);
});
test('Okända positioner tillåter en bokstav var', () => {
  assert.deepEqual(parsePattern('a?g. _-'), ['A', '', 'G', '', '', '', '']);
  assert.deepEqual(match(['bob', 'bak', 'BOK', 'bänk','bk'], parsePattern('b?k')), ['BAK', 'BOK']);
  for (const [pattern, word] of [['A?G??','ARGON'], ['B?K','BOK'], ['O?T','OST']]) {
    const hits = match(words, parsePattern(pattern));
    assert.ok(hits.includes(word));
    assert.ok(hits.every(hit => new RegExp('^'+pattern.replaceAll('?', '.')+'$').test(hit)));
  }
});
test('Dubbletter tas bort och inga träffar hittas för omöjliga mönster', () => {
  assert.deepEqual(match(['ÄR','är','a\u0308r'], parsePattern('?r')), ['ÄR']);
  assert.deepEqual(match(words, parsePattern('ZZZZZ')), []);
});
test('Bara giltiga tecken och längder', () => {
  for (const invalid of ['', 'a3', '??!', '?'.repeat(maxLength+1)]) assert.equal(parsePattern(invalid), null);
  assert.ok(words.every(word => /^[a-zåäö]{1,10}$/.test(word)));
  assert.equal(new Set(words).size, words.length);
  for (let n=1; n<=maxLength; n++) {
    const hits = match(words, parsePattern('?'.repeat(n)));
    assert.ok(hits.length > 0 && hits.every(hit=> hit.length === n));
  }
});
