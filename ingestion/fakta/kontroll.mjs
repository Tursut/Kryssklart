import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { facts } from '../../database/input/facts.js';
import { phrases } from '../../database/input/phrases.js';
import { definitions } from '../../database/input/definitions.js';
import { synonyms } from '../../database/input/synlex.js';
import { wiktionary } from '../../database/input/wiktionary.js';
import { formulations, findClueIndex } from '../../database/clues.js';
import { normalizeClue } from '../../web/public/match.js';

const approved = new Set(readFileSync(new URL('../words/reciprocal.txt', import.meta.url), 'utf8')
  .trim().split('\n'));
const generated = new Set();
const combinations = new Set();
const keys = new Set([...Object.keys(phrases), ...Object.keys(synonyms), ...Object.keys(definitions)]);
const prior = keys.size;
for (const key of Object.keys(wiktionary)) keys.add(key);
for (const [kind, data] of Object.entries(facts)) {
  for (const [value, words] of Object.entries(data)) {
    for (const word of words.split(' ')) combinations.add([kind, value, word].join('|'));
    for (const template of formulations[kind]) {
      const key = template.replace('{}', () => value);
      generated.add(key);
      keys.add(key);
    }
  }
}
const answers = new Set();
let count = 0, multi = 0;
for (const key of keys) {
  assert.equal(normalizeClue(key), key);
  assert.ok(key.length <= 120, key);
  const match = await findClueIndex(key);
  assert.ok(match?.index[key], key);
  const unique = new Set(match.index[key].split(' '));
  for (const word of unique) {
    assert.match(word, /^[A-ZÅÄÖ]{1,21}$/, key);
    if (word.length > 10) {
      assert.ok(approved.has(word.toLowerCase() + ' ' + key), key);
      assert.ok(synonyms[key]?.split(' ').includes(word), key);
    }
    answers.add(word);
  }
  count += unique.size;
  if (key.includes(' ')) multi++;
}
console.log({
  tidigare: prior, faktakopplingar: combinations.size, mallformuleringar: generated.size,
  wiktionary: Object.keys(wiktionary).length, totalt: keys.size, flerordiga: multi,
  unikaSvar: answers.size, ledtradSvar: count
});
