import { readFileSync } from "node:fs";
import { longWords } from "../../database/input/long-words.js";
import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeClue, clueMatches, parsePattern } from '../public/match.js';
import { synonyms } from '../../database/input/synlex.js';

const find = (text, pattern) => clueMatches(synonyms, normalizeClue(text), parsePattern(pattern));

test('Korsordsexemplen respekterar både längd och alla ifyllda positioner', () => {
  assert.deepEqual(find(' Lek! ', 'S???').words, ['SPEL','SKOJ']);
  assert.deepEqual(find('lek', 'SP??').words, ['SPEL']);
  assert.deepEqual(find('stup', '?R??T').words, ['BRANT']);
  assert.deepEqual(find('Kika', 'T??T?').words, ['TITTA']);
  assert.deepEqual(find('kika', 'G????A').words, ['GLUTTA']);
  assert.deepEqual(find('A\u0308DELGAS', 'A?G??').words, ['ARGON']);
});

test('Synlex fungerar även med flerordiga ledtrådar och radbrytningar', () => {
  assert.deepEqual(find('människans  bästa\nvän?', '????').words, ['HUND']);
  assert.deepEqual(find('SNABB', 'K????').words, ['KVICK']);
  assert.deepEqual(find('glad', 'M?????').words, ['MUNTER']);
});

test('Föreslagna längder bevarar kända bokstäver', () => {
  assert.deepEqual(find('stup', '????').lengths, [5,7,8]);
  assert.deepEqual(find('stup', 'B???').lengths, [5,8]);
  assert.deepEqual(find('stup', '??????D?').lengths, [7]);
  assert.deepEqual(find('stup', '?????X').lengths, []);
  assert.deepEqual(find('lek', 'ZZZZ'), {known:true, words:[], lengths:[]});
});

test('Okänd ledtråd är skild från en känd ledtråd utan träff', () => {
  for (const clue of ['xyzzy123','__proto__','constructor','  ']) {
    assert.deepEqual(find(clue, '?????'), {known:false, words:[], lengths:[]});
  }
});

test('Alla ledtrådar har unika svar i giltigt format', () => {
  for (const [key, values] of Object.entries(synonyms)) {
    assert.equal(key, normalizeClue(key));
    assert.match(values, /^[A-ZÅÄÖ]{1,21}( [A-ZÅÄÖ]{1,21})*$/);
    const words = values.split(' ');
    assert.equal(words.length, new Set(words).size);
  }
});

test('Reviewed synonyms work both ways and long answers belong to the word list', () => {
  const pairs = readFileSync(new URL('../../ingestion/words/reciprocal.txt', import.meta.url), 'utf8');
  for (const pair of pairs.trim().split('\n')) {
    const [a, b] = pair.split(' ');
    for (const [key, answer] of [[a, b], [b, a]]) {
      const word = answer.toUpperCase();
      assert.ok(find(key, '?'.repeat(word.length)).words.includes(word), pair);
      if (word.length > 10) assert.ok(longWords[word.length].includes(word), word);
    }
  }
});

test('Categories, phrases and indirect links stay directional', () => {
  assert.ok(!find('argon', '???????').words.includes('ÄDELGAS'));
  assert.ok(!synonyms.hund?.includes('MÄNNISKANS'));
  assert.deepEqual(find('människans bästa vän', '????').words, ['HUND']);
  assert.ok(!synonyms.eftertryck?.includes('ACCENTUERING'));
});

test('Reverse direct synonyms without turning examples or different word forms into synonyms', () => {
  for (const [a, b] of [['mjölksocker', 'laktos'], ['naturligtvis', 'givetvis'], ['stup', 'bråddjup']]) {
    assert.ok(find(a, '?'.repeat(b.length)).words.includes(b.toUpperCase()));
    assert.ok(find(b, '?'.repeat(a.length)).words.includes(a.toUpperCase()));
  }
  for (const [clue, answer] of [['motorfordon', 'bil'], ['fulländning', 'perfekt'], ['lek', 'kortlek']]) {
    assert.ok(find(clue, '?'.repeat(answer.length)).words.includes(answer.toUpperCase()));
    assert.ok(!find(answer, '?'.repeat(clue.length)).words.includes(clue.toUpperCase()));
  }
});
