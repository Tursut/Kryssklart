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

// One public address for the launch gate, search engines and link previews.
// Never derive it from a request, preview URL or search input.
const publicBase = new URL('https://kryssklart.se/');

function publicHeadTags() {
  return `
    <link rel="canonical" href="${publicBase.href}">
    <meta name="msvalidate.01" content="D4641CD08F1AFF3D9B8D73BA5702F52E" />
    <meta property="og:url" content="${publicBase.href}">
    <meta property="og:locale" content="sv_SE">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="Kryssklart">
    <meta property="og:title" content="Kryssklart – hjälp med svenska korsord">
    <meta property="og:description" content="Sök på en ledtråd eller fyll i de bokstäver du redan har.">
    <meta property="og:image" content="${new URL('kryssklart.png', publicBase).href}">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="Kryssklart – korsordshjälp med ledtrådar och kända bokstäver. En sol tittar fram över rutorna S, O och L.">
    <meta name="twitter:card" content="summary_large_image">`;
}

// Native Git integration provides the selected branch and exact revision.
export function cloudflareTarget(env, head) {
  if (env.CF_PAGES !== '1' || env.CF_PAGES_BRANCH !== 'main' ||
      !head || env.CF_PAGES_COMMIT_SHA !== head) {
    throw new Error('Expected the Cloudflare Pages main checkout');
  }
  if (env.KRYSSKLART_SITE === publicBase.hostname && !env.KRYSSKLART_PREVIEW_PATH) {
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
  if (live) {
    // Separate bulk collection from search and user-requested visits.
    writeFileSync(join(root, 'robots.txt'), `User-agent: GPTBot
User-agent: CCBot
Disallow: /

User-agent: *
Allow: /

Sitemap: ${new URL('sitemap.xml', publicBase).href}
`);
    writeFileSync(join(root, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${publicBase.href}</loc></url>
</urlset>
`);
  }
  const tags = live
    ? publicHeadTags()
    : '<meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer">';
  for (const entry of tree.split('\n')) {
    const match = /^100644 blob ([a-f0-9]+)\t([a-zA-Z0-9._/-]+)$/.exec(entry);
    if (!match || match[2].split('/').some(part => !part || part === '..' || part === '.')) {
      throw new Error('Unexpected public tree entry');
    }
    const [, hash, name] = match;
    if (name === '.nojekyll' || (!live && name === 'kryssklart.png')) continue;
    const file = join(base, name);
    mkdirSync(dirname(file), {recursive: true});
    const bytes = readBlob(hash);
    writeFileSync(file, name === 'index.html'
      ? bytes.toString().replace(/<head>(?:\s*<meta charset="utf-8" \/>)?/, start => start + tags)
      : bytes);
  }
}
