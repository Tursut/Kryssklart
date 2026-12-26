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
      rows.some(word => typeof word !== 'string' || !/^[A-ZÅÄÖ]{1,10}$/.test(word)) ||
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
