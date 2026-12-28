import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePattern } from '../public/match.js';
import { createHash } from 'node:crypto';
import { search, searchClue, validatePage } from '../public/search.js';

test('Sökning skickar rätt mönster och startposition till Supabase', async t => {
  const page = {total:13, words:['ARGON']};
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    assert.ok(url.endsWith('/rest/v1/rpc/kryssklart_sok'));
    assert.equal(opts.method, 'POST');
    assert.match(opts.headers.apikey, /^sb_publishable_/);
    assert.deepEqual(JSON.parse(opts.body), {monster:'A?G??', start_rad:12});
    return Response.json(page);
  });
  assert.deepEqual(await search(parsePattern('a?g??'),12),page);
});
test('Felaktiga eller upprepade ord avvisas', () => {
  for (const words of [['ABC'],['BOK','BOK'],['BÅK','BOKS'],['BO%'],[null]]) {
    assert.throws(() => validatePage({words, total:words.length},parsePattern('B?K'),0));
  }
  assert.doesNotThrow(() => validatePage({words:['BÅK','BÖK'],total:2},parsePattern('B?K'),0));
  assert.doesNotThrow(() => validatePage({words:[],total:0},parsePattern('ZZZ'),0));
});
test('Ett avbrott i tjänsten räknas inte som noll träffar', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response(null,{status:503}));
  await assert.rejects(search(parsePattern('Å??'),0));
});

test('Exact lookup sends only the UTF-8 digest and receives distinct answer counts', async t => {
  const key = 'syntetisk fråga åäö';
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    assert.ok(url.endsWith('/rest/v1/rpc/kryssklart_ledtrad'));
    assert.equal(opts.method, 'POST');
    assert.deepEqual(JSON.parse(opts.body), {nyckel: createHash('sha256').update(key).digest('hex')});
    return Response.json([{answer:'ÅRA',puzzles:3},{answer:'Ö',puzzles:1}]);
  });
  assert.deepEqual([...await searchClue(key, new AbortController().signal)], [['ÅRA',3],['Ö',1]]);
});
test('Reject malformed counts, duplicate answers and incomplete readings', async t => {
  let rows;
  t.mock.method(globalThis, 'fetch', async () => Response.json(rows));
  for (rows of [[{answer:'TVÅ ORD',puzzles:1}], [{answer:'A',puzzles:0}], [{answer:'Ö?',puzzles:1}],
    Array(2).fill({answer:'A',puzzles:1}), null]) {
    await assert.rejects(searchClue('prov',new AbortController().signal));
  }
});
