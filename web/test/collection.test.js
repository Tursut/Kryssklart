import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCollection, withCollection } from '../public/collection.js';
import { longWords } from '../public/long-words.js';
import { parsePattern, clueMatches, maxLength } from '../public/match.js';

test('Local answers rank by count, deduplicate and preserve masks', () => {
  const local = parseCollection('["Test?", "DJUR", 1]\n["test", "HUND", 3]\n["test", "HUND", 1]');
  const base = { index: {test: 'DJUR KATT'} };
  const hints = withCollection('test', base, local);
  assert.equal(hints.index.test, 'HUND DJUR KATT');
  assert.equal(hints.counts.get('HUND'), 3);
  assert.deepEqual(clueMatches(hints.index, 'test', parsePattern('?J??')).words, ['DJUR']);
  assert.equal(withCollection('test', base, null), base);
  assert.equal(withCollection('test', null, local).index.test, 'HUND DJUR');
});

test('Reject empty files, malformed rows, invalid counts and invalid answers', () => {
  for (const bad of ['', 'null', '[]', '["","JA",1]', '["x","JA",0]', '["x","<A>",3]', '["x","TVÅ ORD",1]']) {
    assert.throws(() => parseCollection(bad));
  }
});

test('The local word list covers every length above the server limit', () => {
  assert.equal(maxLength, 21);
  let count = 0;
  for (let n = 11; n <= maxLength; n++) {
    assert.equal(parsePattern('?'.repeat(n)).length, n);
    assert.ok(longWords[n].length > 0);
    assert.equal(new Set(longWords[n]).size, longWords[n].length);
    assert.ok(longWords[n].every(word => word.length === n && /^[A-ZÅÄÖ]+$/.test(word)));
    count += longWords[n].length;
  }
  assert.equal(count, 520194);
});
