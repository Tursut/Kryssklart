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
