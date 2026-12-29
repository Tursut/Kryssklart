import { match } from './match.js';

// Endast en publicerbar klientnyckel får användas på GitHub Pages.
export const endpoint = 'https://rzsodspihzluwkgaiywb.supabase.co';
const publishableKey = 'sb_publishable_dc96uq9kBsaY1gffwhaTOQ_crDke9xI';
const pageSize = 12;

export function validatePage(data, mask, offset) {
  const count = data?.total;
  const rows = data?.words;
  if (!Number.isSafeInteger(count) || count < 0 ||
      !Array.isArray(rows) || rows.length !== Math.max(0, Math.min(pageSize, count - offset)) ||
      rows.some(word => typeof word !== 'string' || !/^[A-ZÅÄÖ]{1,21}$/.test(word)) ||
      match(rows, mask).length !== rows.length) {
    throw new Error('Oväntat söksvar');
  }
  return data;
}

export async function search(mask, offset, signal) {
  const response = await fetch(endpoint + '/rest/v1/rpc/kryssklart_sok', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: publishableKey },
    body: JSON.stringify({ monster: mask.map(c => c || '?').join(''), start_rad: offset }),
    signal,
    credentials: 'omit',
    referrerPolicy: 'no-referrer'
  });
  if (!response.ok) throw new Error('Sökning misslyckades');
  return validatePage(await response.json(), mask, offset);
}

// A repeatable lookup key keeps raw clue text out of HTTP requests.
// This is not a secret. The same clue always gives the same digest.
export async function searchClue(key, signal, offset = 0) {
  const bytes = new TextEncoder().encode(key);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const nyckel = Array.from(digest, c => c.toString(16).padStart(2, '0')).join('');
  const response = await fetch(endpoint + '/rest/v1/rpc/kryssklart_answers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: publishableKey },
    body: JSON.stringify({ nyckel, start_rad: offset }),
    signal: AbortSignal.any && AbortSignal.timeout
      ? AbortSignal.any([signal, AbortSignal.timeout(4500)]) : signal,
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    cache: 'no-store'
  });
  if (!response.ok) throw new Error('Ledtrådssökningen misslyckades');
  const data = await response.json();
  const { words, total, wiki } = data;
  if (!Number.isSafeInteger(total) || total < 0 || !Array.isArray(words) ||
      words.length !== Math.max(0, Math.min(pageSize, total - offset)) ||
      new Set(words).size !== words.length ||
      words.some(word => typeof word !== 'string' || !/^[A-ZÅÄÖ]{1,21}$/.test(word)) ||
      !Array.isArray(wiki) || wiki.some(word => !words.includes(word))) {
    throw new Error('Ogiltigt söksvar');
  }
  return { words, total, wikiWords: wiki.join(' ') };
}
