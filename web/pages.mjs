import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { endpoint } from './public/search.js';
import { mixpanelConfig } from './public/site-config.js';

function contentSecurityPolicy(live) {
  const rpc = endpoint + '/rest/v1/rpc/';
  const connections = [rpc + 'kryssklart_answers', rpc + 'kryssklart_sok', rpc + 'kryssklart_report'];
  if (live) connections.push(rpc + 'observe_search', mixpanelConfig.apiHost + '/track/');
  return [
    "default-src 'none'", "base-uri 'none'", "frame-ancestors 'none'", "form-action 'none'",
    "script-src 'self'", "worker-src 'none'", "style-src 'self'", "font-src 'self'",
    "img-src 'self'", 'connect-src ' + connections.join(' ')
  ].join('; ');
}

export function checkPath(key) {
  if (!/^[a-zA-Z0-9_-]{43}$/.test(key ?? '')) {
    throw new Error('Set KRYSSKLART_PREVIEW_PATH as described in handbook/deployment.md');
  }
}

// Native Git integration provides the selected branch and exact revision.
export function cloudflareTarget(env, head) {
  if (env.CF_PAGES !== '1' || env.CF_PAGES_BRANCH !== 'main' ||
      !head || env.CF_PAGES_COMMIT_SHA !== head) {
    throw new Error('Expected the Cloudflare Pages main checkout');
  }
  if (env.KRYSSKLART_SITE === 'kryssklart.se' && !env.KRYSSKLART_PREVIEW_PATH) {
    return { publicSite: true };
  }
  if (env.KRYSSKLART_SITE) throw new Error('Invalid or conflicting site settings');
  checkPath(env.KRYSSKLART_PREVIEW_PATH);
  return { publicSite: false, key: env.KRYSSKLART_PREVIEW_PATH };
}

// The destination must be a fresh directory. Never include a previous link.
export function buildPages(root, target, tree, readBlob, revision) {
  if (revision !== undefined && !/^[0-9a-f]{40}$/.test(revision)) {
    throw new Error('Invalid release revision');
  }
  const live = target?.publicSite === true;
  if (!live) checkPath(target?.key);
  const base = live ? root : join(root, target.key);
  writeFileSync(join(root, '404.html'), '<!doctype html><title>404</title>404');
  writeFileSync(join(root, '_headers'), `/*
  Content-Security-Policy: ${contentSecurityPolicy(live)}
  X-Frame-Options: DENY
  Referrer-Policy: no-referrer
  ${live ? 'Cache-Control: no-cache' : 'Cache-Control: private, no-store\n  X-Robots-Tag: noindex, nofollow, noarchive'}
  X-Content-Type-Options: nosniff${revision ? '\n  X-Kryssklart-Revision: ' + revision : ''}
`);
  const tags = live
    ? '<link rel="canonical" href="https://kryssklart.se/">'
    : '<meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer">';
  for (const entry of tree.split('\n')) {
    const match = /^100644 blob ([a-f0-9]+)\t([a-zA-Z0-9._/-]+)$/.exec(entry);
    if (!match || match[2].split('/').some(part => !part || part === '..' || part === '.')) {
      throw new Error('Unexpected public tree entry');
    }
    const [, hash, name] = match;
    if (name === '.nojekyll') continue;
    const file = join(base, name);
    mkdirSync(dirname(file), {recursive: true});
    const bytes = readBlob(hash);
    writeFileSync(file, name === 'index.html'
      ? bytes.toString().replace('<head>', '<head>' + tags)
      : bytes);
  }
}
