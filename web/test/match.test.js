import test from 'node:test';
import assert from 'node:assert/strict';
import { clueSuggestions, match, parsePattern, maxLength, rankedAnswers } from '../public/match.js';
const words = ['äpple', 'argon', 'bok', 'ost', ...Array.from({ length: 10 }, (_, i) => 'x'.repeat(i + 1))];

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
  for (let n=1; n<=10; n++) {
    const hits = match(words, parsePattern('?'.repeat(n)));
    assert.ok(hits.length > 0 && hits.every(hit=> hit.length === n));
  }
});

test('Suggest shorter clues and known base forms without guessing suffixes', () => {
  assert.deepEqual(clueSuggestions('  ”FINNS   I STALLET?” '), ['STALLET', 'STALL']);
  assert.deepEqual(clueSuggestions('Kan ses i röda havet'), ['RÖDA HAVET', 'HAVET']);
  assert.deepEqual(clueSuggestions('Sjo\u0308n'), ['SJÖ']);
  assert.deepEqual(clueSuggestions('Kallt vatten'), ['VATTEN']);
  assert.deepEqual(clueSuggestions('En snabb häst'), ['SNABB HÄST', 'HÄST']);
});

test('Skip the original clue, filler words, negations and unreliable fragments', () => {
  for (const clue of ['', 'Ö', 'vatten', 'Är en', 'Kan man', 'Gör någon', 'Inte glad', 'utan färg',
    'finns i 123', 'på A-B', 'i ' + 'x'.repeat(22)]) {
    assert.deepEqual(clueSuggestions(clue), [], clue);
  }
});

test('Rank each length by distinct puzzle count without exposing counts', () => {
  const found = {
    index:{prov:'ÄLG BOK MUS KATT GET BOK HUND ÖL'},
    counts:new Map([['HUND',9],['KATT',3],['GET',5],['ÄLG',7]])
  };
  assert.deepEqual(rankedAnswers(found,'prov'),['ÖL','ÄLG','GET','BOK','MUS','HUND','KATT']);
  assert.deepEqual(rankedAnswers(found,'constructor'),[]);
  assert.deepEqual(rankedAnswers(null,'okänd'),[]);
});

test('Skip the clue itself, duplicate answers and invalid tokens', () => {
  assert.deepEqual(rankedAnswers({ index: { snabb: 'SNABB RASK RASK A-B A\tB' } }, 'snabb'), ['RASK']);
  assert.deepEqual(match(['A B', 'A-B', 'BOK'], parsePattern('???')), ['BOK']);
});
