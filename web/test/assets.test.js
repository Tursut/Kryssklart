import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';

test('Only reviewed application assets ship on Pages', () => {
  const root = new URL('../public/', import.meta.url);
  const files = readdirSync(root,{recursive:true}).filter(name => statSync(new URL(name,root)).isFile());
  assert.deepEqual(files.sort(), [
    '.nojekyll','app.js','cells.js','dmsans.txt','dmsans.woff2','index.html','kryss.svg','kryssklart.png','mark.svg',
    'match.js','metrics.js','observations.js','report.js','search.js','site-config.js','social.js','style.css','synlex-license.txt',
    'links.js','spelling.js',
    'kluring/index.html','kluring/style.css','kluring/play.js','kluring/puzzles.js',
    'vendor/mixpanel-LICENSE.txt','vendor/mixpanel.js'
  ].sort());
  for (const name of files.filter(f => /\.(js|html)$/.test(f) && !f.startsWith('vendor/'))) {
    const source = readFileSync(new URL(name,root),'utf8');
    assert.ok(source.length < 40000, name);
    assert.doesNotMatch(source,/database\/input|longWords|findClueIndex|synlex\.js/);
  }
});

test('Git history contains no dictionary files or editorial source tables', async () => {
  const { execFileSync } = await import('node:child_process');
  const paths = execFileSync('git', ['log','HEAD','--format=','--name-only'], {encoding:'utf8'});
  assert.doesNotMatch(paths, /^(?:.*\/)?(?:(?:long-words|words|reviewed|synlex|facts|definitions|phrases|wiktionary)\.js|komplement\.tsv|egna\.tsv|reciprocal\.txt)$/m);
  assert.doesNotMatch(paths, /^database\/input\//m);
});
