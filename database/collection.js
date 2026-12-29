import { normalizeClue } from '../web/public/match.js';
import { combineReviewed } from './clues.js';

// The optional personal collection exists only in this page's memory.
export function parseCollection(text) {
  const groups = new Map();
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    const row = JSON.parse(line);
    if (!Array.isArray(row) || row.length !== 3) throw new Error('Ogiltig rad');
    const [clue, word, count] = row;
    if (typeof clue !== 'string' || clue.length > 120 || !normalizeClue(clue) ||
        typeof word !== 'string' || !/^[A-ZÅÄÖ]{1,21}$/.test(word) ||
        !Number.isSafeInteger(count) || count < 1) throw new Error('Ogiltig ledtråd');
    const key = normalizeClue(clue);
    if (!groups.has(key)) groups.set(key, new Map());
    const answers = groups.get(key);
    answers.set(word, Math.max(count, answers.get(word) ?? 0));
  }
  if (!groups.size) throw new Error('Tom fil');
  return groups;
}

export function withCollection(key, base, collection) {
  const counts = collection?.get(key);
  if (!counts) return base;
  const ranked = [...counts.keys()].sort((a,b) => counts.get(b) - counts.get(a));
  return { ...combineReviewed(key, base, ranked.join(' ')), counts };
}
