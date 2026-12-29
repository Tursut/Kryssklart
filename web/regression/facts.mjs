import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeClue, clueMatches, parsePattern } from '../public/match.js';
import { formulations, factKeys, findClueIndex } from '../../database/clues.js';
import { facts } from '../../database/input/facts.js';

async function hits(text, mask) {
  const key = normalizeClue(text);
  const { index } = await findClueIndex(key);
  return clueMatches(index, key, parsePattern(mask)).words;
}

test('Titlar, citattecken och svenska namn', async () => {
  for (const text of ['Skrev Röda rummet', 'Författare till ”Röda rummet”', 'VEM SKREV RÖDA RUMMET?']) {
    assert.deepEqual(await hits(text, 'S????????G'), ['STRINDBERG']);
  }
  assert.deepEqual(await hits('skrev Aniara', '?????????'), ['MARTINSON']);
  assert.deepEqual(await hits('regisserade Fanny och Alexander', '?E?????'), ['BERGMAN']);
  assert.ok((await hits('regisserade Titanic', 'C??????')).includes('CAMERON'));
  assert.ok((await hits('artist bakom albumet Waterloo', '????')).includes('ABBA'));
  assert.deepEqual(await hits('skrev Röda rummet', 'A????????G'), []);
});

test('Vattendrag, tätorter och prisår', async () => {
  assert.ok((await hits('flod vid Berlin', 'S????')).includes('SPREE'));
  assert.ok((await hits('stad vid Seine', 'P????')).includes('PARIS'));
  assert.ok((await hits('ort i Härjedalens kommun', 'S???')).includes('SVEG'));
  assert.deepEqual(await hits('fick litteraturpriset 1909', '????????'), ['LAGERLÖF']);
  assert.deepEqual(await hits('Nobelpriset i fysik 1921', '????????'), ['EINSTEIN']);
});

test('Korta förklaringar och tidigare ledtrådar fungerar ihop', async () => {
  const data = await findClueIndex('hål i is');
  assert.ok(data.wikiWords.split(' ').includes('VAK'));
  assert.ok((await hits('hål i is', '???')).includes('VAK'));
  assert.deepEqual(await hits('gås runt i Mekka', 'K?B?'), ['KABA']);
  assert.deepEqual(await hits('lek', 'S???'), ['SPEL','SKOJ']);
  assert.deepEqual(await hits('regisserade __proto__', '?????'), []);
  assert.deepEqual(await hits('constructor', '?????'), []);
});

test('Alla mallar går att slå upp och alla svar har giltigt format', () => {
  assert.deepEqual(Object.keys(facts).sort(), Object.keys(formulations).sort());
  for (const [kind, data] of Object.entries(facts)) {
    for (const [value, words] of Object.entries(data)) {
      assert.match(words, /^[A-ZÅÄÖ]{2,10}( [A-ZÅÄÖ]{2,10})*$/);
      for (const template of formulations[kind]) {
        const key = normalizeClue(template.replace('{}', () => value));
        assert.ok(factKeys(key).some(([type, term]) => type === kind && value === term), key);
      }
    }
  }
});
