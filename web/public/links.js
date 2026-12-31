import { normalizeClue, parsePattern } from './match.js';

export function searchHash(mode, value) {
  const params = mode === 'letters'
    ? { b: value.map(c => c || '_').join('').toLowerCase() }
    : { q: value.trim().toLowerCase() };
  return '#' + new URLSearchParams(params);
}

export function readSearch(hash) {
  if (!hash.startsWith('#') || hash.length > 1600) return null;
  const params = new URLSearchParams(hash.slice(1));
  if (params.getAll('q').length + params.getAll('b').length !== 1) return null;
  const source = params.get('via') === 'share' ? 'shared_link' : 'deeplink';
  if (params.has('q')) {
    const value = params.get('q').trim().toLocaleUpperCase('sv-SE');
    if (!normalizeClue(value) || value.length > 120 || /[\u0000-\u001f\ufffd]/.test(value)) return null;
    return { mode: 'clue', value, source };
  }
  const cells = parsePattern(params.get('b'));
  if (!cells) return null;
  return { mode: 'letters', value: cells.map(c => c || '?').join(''), source };
}

// Keep the last confirmed result one Back away while edits replace a single draft.
export function searchHistory(restore) {
  const onlinePage = /^https?:$/.test(location.protocol);
  let hash = location.hash;
  let settle;
  function navigate() {
    if (hash === location.hash) return;
    clearTimeout(settle);
    hash = location.hash;
    restore(readSearch(hash), history.state?.mode);
  }
  if (onlinePage) {
    window.addEventListener('popstate', navigate);
    window.addEventListener('hashchange', navigate);
  }
  function write(next, mode, { draft = false, restore = false } = {}) {
    if (!onlinePage) return;
    const replace = restore || history.state?.draft || next === hash;
    if (next === hash && history.state?.draft === draft && history.state?.mode === mode) return;
    clearTimeout(settle);
    try {
      history[replace ? 'replaceState' : 'pushState']({ draft, mode }, '', location.pathname + location.search + next);
      hash = next;
    } catch { return; } // A browser history quota must not interrupt search.
    if (draft && next) settle = setTimeout(() => write(next, mode), 2000);
  }
  return { write, onlinePage };
}

export async function shareSearch(url, browser) {
  if (browser.share) {
    try {
      await browser.share({ title: 'Kryssklart', url });
      return 'shared';
    } catch (error) {
      if (error.name === 'AbortError') return 'cancelled';
    }
  }
  try {
    await browser.clipboard.writeText(url);
    return 'copied';
  } catch {
    return 'manual';
  }
}
