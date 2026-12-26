export const maxLength = 10;

export function parsePattern(text) {
  const clean = text.normalize('NFC');
  if (!/^[a-zA-ZåäöÅÄÖ?. _-]{1,10}$/.test(clean)) return null;
  return Array.from(clean.toLocaleUpperCase('sv-SE'), char => /[?. _-]/.test(char) ? '' : char);
}

export function match(words, pattern) {
  const hits = new Set();
  for (const word of words) {
    const normalized = word.normalize('NFC').toLocaleUpperCase('sv-SE');
    if (normalized.length !== pattern.length) continue;
    if (pattern.every((letter, i) => !letter || letter === normalized[i])) hits.add(normalized);
  }
  return [...hits];
}

export function normalizeClue(text) {
  return text.normalize('NFC').toLowerCase()
    .replace(/^[\s”"“«»]+|[\s”"“«»?!.,]+$/g, '').replace(/\s+/g, ' ');
}

export function clueMatches(index, key, mask) {
  const candidates = Object.hasOwn(index, key) ? index[key].split(' ') : [];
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
