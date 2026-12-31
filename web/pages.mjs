import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export function checkPath(key) {
  if (!/^[a-zA-Z0-9_-]{43}$/.test(key ?? '')) {
    throw new Error('Set KRYSSKLART_PREVIEW_PATH as described in handbook/deployment.md');
  }
}

// The destination must be a fresh directory. Never include a previous link.
export function buildPages(root, key, tree, readBlob) {
  checkPath(key);
  writeFileSync(join(root, '404.html'), '<!doctype html><title>404</title>404');
  writeFileSync(join(root, '_headers'), `/*
  X-Robots-Tag: noindex, nofollow, noarchive
  Referrer-Policy: no-referrer
  Cache-Control: private, no-store
  X-Content-Type-Options: nosniff
`);
  for (const entry of tree.split('\n')) {
    const match = /^100644 blob ([a-f0-9]+)\t([a-zA-Z0-9._/-]+)$/.exec(entry);
    if (!match || match[2].split('/').some(part => !part || part === '..' || part === '.')) {
      throw new Error('Unexpected public tree entry');
    }
    const [, hash, name] = match;
    if (name === '.nojekyll') continue;
    const file = join(root, key, name);
    mkdirSync(dirname(file), {recursive: true});
    const bytes = readBlob(hash);
    writeFileSync(file, name === 'index.html'
      ? bytes.toString().replace('<head>', '<head><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer">')
      : bytes);
  }
}
