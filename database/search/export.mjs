// Trusted ingestion inputs only. Emit one transactional psql script, never web assets.
import { createHash } from 'node:crypto';
import { strict as assert } from 'node:assert';
import { writeSync } from 'node:fs';
import { formulations, factKeys } from '../clues.js';
import { synonyms } from '../input/synlex.js';
import { definitions } from '../input/definitions.js';
import { wiktionary } from '../input/wiktionary.js';
import { facts } from '../input/facts.js';
import { phrases } from '../input/phrases.js';
import { longWords } from '../input/long-words.js';
import { normalizeClue } from '../../web/public/match.js';

const keys = new Set([phrases, synonyms, definitions, wiktionary].flatMap(Object.keys));
for (const [kind, table] of Object.entries(facts)) {
  for (const value of Object.keys(table)) {
    for (const template of formulations[kind]) keys.add(template.replace('{}', () => value));
  }
}

function sources(key) {
  if (!key.includes(' ')) return [['synlex', synonyms[key]]];
  if (Object.hasOwn(phrases,key)) return [['phrases', phrases[key]]];
  const found = factKeys(key).flatMap(([kind,value]) =>
    Object.hasOwn(facts[kind],value) ? [[kind,facts[kind][value]]] : []);
  if (found.length) return found;
  return [['synlex',synonyms[key]], ['definitions',definitions[key]], ['wiktionary',wiktionary[key]]];
}

const emit = line => writeSync(1,line+'\n');
emit('BEGIN;');
emit('CREATE TEMP TABLE clues (LIKE kryssklart.dictionary INCLUDING ALL) ON COMMIT DROP;');
emit('CREATE TEMP TABLE ranks (LIKE kryssklart.long_word INCLUDING ALL) ON COMMIT DROP;');
emit('COPY clues (digest, answer, source) FROM STDIN;');
let pairs = 0, rows = 0, words = 0;
for (const key of keys) {
  assert.equal(normalizeClue(key), key);
  const digest = createHash('sha256').update(key).digest('hex');
  const unique = new Set();
  for (const [source, list] of sources(key)) {
    if (typeof list !== 'string') continue;
    for (const word of new Set(list.split(' '))) {
      if (word === key.toUpperCase()) continue;
      assert.match(word,/^[A-ZÅÄÖ]{1,21}$/);
      assert.match(source,/^[a-z]+$/);
      emit([digest, word, source].join('\t'));
      unique.add(word);
      rows++;
    }
  }
  pairs += unique.size;
}
emit('\\.');
emit('COPY ranks (word, position) FROM STDIN;');
for (let length=11; length<=21; length++) {
  for (const [index, word] of longWords[length].entries()) {
    assert.equal(word.length,length);
    assert.match(word,/^[A-ZÅÄÖ]+$/);
    emit(word+'\t'+(index+1));
    words++;
  }
}
emit('\\.');
assert.equal(words,520194);
assert.equal(pairs,142630);
emit(`DO $$ BEGIN
  IF (SELECT count(*) FROM ranks) <> ${words}
    OR (SELECT count(*) FROM clues) <> ${rows}
    OR (SELECT count(distinct (digest,answer)) FROM clues) <> ${pairs}
  THEN RAISE EXCEPTION 'Dictionary verification failed'; END IF;
END $$;
LOCK TABLE kryssklart.dictionary, kryssklart.long_word IN SHARE ROW EXCLUSIVE MODE;
DELETE FROM kryssklart.dictionary;
DELETE FROM kryssklart.long_word;
INSERT INTO kryssklart.dictionary SELECT * FROM clues;
INSERT INTO kryssklart.long_word(word,position) SELECT word,position FROM ranks;
ANALYZE kryssklart.dictionary;
ANALYZE kryssklart.long_word;
COMMIT;`);
console.error({words, pairs, rows});
