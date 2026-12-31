export const maxLength = 21;

export function parsePattern(text) {
  const clean = text.normalize('NFC');
  if (!/^[a-zA-ZåäöÅÄÖ?. _-]{1,21}$/.test(clean)) return null;
  return Array.from(clean.toLocaleUpperCase('sv-SE'), char => /[?. _-]/.test(char) ? '' : char);
}

function isAnswer(word) {
  return /^[A-ZÅÄÖ]{1,21}$/.test(word);
}

export function match(words, pattern) {
  const hits = new Set();
  for (const word of words) {
    const normalized = word.normalize('NFC').toLocaleUpperCase('sv-SE');
    if (normalized.length !== pattern.length || !isAnswer(normalized)) continue;
    if (pattern.every((letter, i) => !letter || letter === normalized[i])) hits.add(normalized);
  }
  return [...hits];
}

export function normalizeClue(text) {
  return text.normalize('NFC').toLowerCase()
    .replace(/^[\s”"“«»]+|[\s”"“«»?!.,]+$/g, '').replace(/\s+/g, ' ');
}

// Only offer known forms. Stripping -en or -et blindly would turn "vatten" into "vatt".
const baseForms = new Map([
  ['stallet', 'stall'], ['havet', 'hav'], ['skogen', 'skog'], ['sjön', 'sjö'],
  ['vattnet', 'vatten'], ['luften', 'luft'], ['huset', 'hus'], ['köket', 'kök'],
  ['staden', 'stad'], ['vägen', 'väg'], ['himlen', 'himmel'], ['marken', 'mark']
]);
const clueFillers = new Set(`att av de den det där eller en ett för från har i med och om på
  som till ur vid är blir brukar finns gör ha kan kallas man mycket ses ska vara var även
  ofta ibland någon något några sig sin sitt sina sådan sådant när hur vad vem`.split(/\s+/));

export function clueSuggestions(text) {
  const key = normalizeClue(text);
  const words = key.split(' ');
  if (words.some(word => !/^[a-zåäö]+$/.test(word) ||
      ['inte', 'ej', 'aldrig', 'utan', 'ingen', 'inget', 'inga'].includes(word))) return [];

  const last = words.at(-1);
  if (last.length < 3 || last.length > maxLength || clueFillers.has(last)) return [];
  // Prefer a shorter phrase that still keeps the final word in context.
  const start = words.findIndex(word => !clueFillers.has(word));
  const phrase = words.slice(start).join(' ');
  const suggestions = new Set();
  if (start > 0 && phrase.length <= 30) suggestions.add(phrase);
  if (last !== key) suggestions.add(last);
  if (baseForms.has(last)) suggestions.add(baseForms.get(last));
  return [...suggestions].slice(0, 2).map(value => value.toLocaleUpperCase('sv-SE'));
}

function answersFor(index, key) {
  if (!index || !Object.hasOwn(index, key)) return [];
  const clue = key.toUpperCase();
  return [...new Set(index[key].split(' ').filter(word => isAnswer(word) && word !== clue))];
}

export function clueMatches(index, key, mask) {
  const candidates = answersFor(index, key);
  const words = match(candidates, mask);
  const lengths = new Set();
  for (const word of candidates) {
    // Don't suggest shortening the pattern if that would discard a known letter.
    if (word.length !== mask.length && mask.every((c, i) => !c || word[i] === c)) {
      lengths.add(word.length);
    }
  }
  return { words, known: candidates.length > 0, lengths: [...lengths].sort((a,b) => a-b) };
}

// Counts are internal. Tie-break in Swedish alphabetical order within each length.
export function rankedAnswers(found, key) {
  const count = word => found?.counts?.get(word) || 0;
  const compare = new Intl.Collator('sv').compare;
  return answersFor(found?.index, key)
    .sort((a,b) => a.length - b.length || count(b) - count(a) || compare(a,b));
}
