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
