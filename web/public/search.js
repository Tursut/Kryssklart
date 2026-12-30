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

async function checkResponse(response) {
  if (response.status !== 429) return;
  const body = await response.json().catch(() => null);
  const seconds = Number(body?.details);
  const error = new Error('För många sökningar');
  error.retrySeconds = Number.isInteger(seconds) && seconds > 0 && seconds <= 86400 ? seconds : 60;
  throw error;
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
  await checkResponse(response);
  if (!response.ok) throw new Error('Sökning misslyckades');
  return validatePage(await response.json(), mask, offset);
}

// Only the lookup uses a digest. Observations and reports can send normalized text.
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
  await checkResponse(response);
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

// Leave headroom for explicit submits. The server enforces the shared quota.
export function previewDelay(calls, now) {
  return Math.max(450,
    calls.length >= 12 ? calls.at(-12) + 10000 - now : 0,
    calls.length >= 48 ? calls.at(-48) + 60000 - now : 0);
}

export async function sendReport(report, signal) {
  const response = await fetch(endpoint + '/rest/v1/rpc/kryssklart_report', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: publishableKey },
    body: JSON.stringify(report),
    signal,
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    cache: 'no-store'
  });
  await checkResponse(response);
  if (!response.ok || await response.json() !== true) throw new Error('Rapporten kunde inte skickas');
}

export function sendObservation(event) {
  return fetch(endpoint + '/rest/v1/rpc/observe_search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: publishableKey },
    body: JSON.stringify(event),
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    cache: 'no-store',
    keepalive: true
  });
}
