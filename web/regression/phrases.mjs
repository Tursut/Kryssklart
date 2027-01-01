import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeClue, clueMatches, parsePattern } from '../public/match.js';
import { phrases } from '../../database/input/phrases.js';
import { definitions } from '../../database/input/definitions.js';

const lookup = (index, text, mask) => clueMatches(index, normalizeClue(text), parsePattern(mask));

test('Korsordssvar kan vara namn och får inte motsäga rutorna', () => {
  for (const clue of ['Gås runt i Mekka', '”GÅS   RUNT i\nMecka?”', 'rundas i Mekka']) {
    assert.deepEqual(lookup(phrases, clue, 'K?B?').words, ['KABA']);
    assert.deepEqual(lookup(phrases, clue, '?X??').words, []);
    assert.deepEqual(lookup(phrases, clue, '?????').lengths, [4]);
    assert.deepEqual(lookup(phrases, clue, '????R').lengths, []);
  }
});

test('Samma fråga kan ha flera svar', () => {
  assert.deepEqual(lookup(phrases, 'har tänder men bits inte', '???').words, ['KAM','SÅG']);
  assert.deepEqual(lookup(phrases, 'har tänder men bits inte', '?Å?').words, ['SÅG']);
});

test('Ordförklaringar, huvudstäder och grundämnen', () => {
  assert.deepEqual(lookup(definitions, 'gå med långa steg', '?????').words, ['STEGA']);
  assert.deepEqual(lookup(definitions, 'se med halvslutna ögon', '?I??').words, ['KISA']);
  assert.deepEqual(lookup(phrases, 'huvudstad i Norge', '????').words, ['OSLO']);
  assert.deepEqual(lookup(phrases, 'Italiens huvudstad', '???').words, ['ROM']);
  assert.deepEqual(lookup(phrases, 'kemiskt tecken för silver', '??').words, ['AG']);
  assert.deepEqual(lookup(phrases, 'har atomnummer 79', '????').words, ['GULD']);
});

test('Alla inlästa fraser är sökbara och svaren ryms i rutorna', () => {
  for (const index of [phrases, definitions]) {
    for (const [key, values] of Object.entries(index)) {
      assert.equal(normalizeClue(key), key);
      assert.ok(key.includes(' ') && key.length <= 120, key);
      assert.match(values, /^[A-ZÅÄÖ]{1,10}( [A-ZÅÄÖ]{1,10})*$/);
      assert.equal(new Set(values.split(' ')).size, values.split(' ').length);
    }
  }
});
