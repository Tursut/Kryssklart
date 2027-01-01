import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePattern } from '../public/match.js';
import { createHash } from 'node:crypto';
import { search, searchClue, validatePage, previewDelay } from '../public/search.js';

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

test('Exact lookup sends only the UTF-8 digest and receives ranked words and attribution', async t => {
  const key = 'syntetisk fråga åäö';
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    assert.ok(url.endsWith('/rest/v1/rpc/kryssklart_answers'));
    assert.equal(opts.method, 'POST');
    assert.deepEqual(JSON.parse(opts.body), {nyckel: createHash('sha256').update(key).digest('hex'), start_rad:0});
    return Response.json({words:['Ö','ÅRA'],total:2,wiki:['ÅRA']});
  });
  assert.deepEqual(await searchClue(key, new AbortController().signal), {words:['Ö','ÅRA'],total:2,wikiWords:'ÅRA'});
});
test('Reject malformed pages, duplicates and invalid attribution', async t => {
  let page;
  t.mock.method(globalThis, 'fetch', async () => Response.json(page));
  for (page of [{words:['A','A'],total:2,wiki:[]}, {words:['Ö?'],total:1,wiki:[]},
    {words:[],total:1,wiki:[]}, {words:[],total:0,wiki:['A']}, null]) {
    await assert.rejects(searchClue('prov',new AbortController().signal));
  }
});

test('Paus efter varje tecken lämnar utrymme för Enter', () => {
  const calls = [];
  for (let t = 0; t < 60000; t += 500) {
    const delay = previewDelay(calls, t);
    if (calls.length < 12) assert.equal(delay, 450);
    if (delay < 500) calls.push(t + delay);
    assert.ok(calls.filter(at => at > t + 450 - 10000).length <= 12);
  }
  assert.equal(calls.length, 48);
  assert.equal(previewDelay(calls, 60000), 450);
});
