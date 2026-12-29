import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';

test('Only reviewed application assets ship on Pages', () => {
  const root = new URL('../public/', import.meta.url);
  const files = readdirSync(root,{recursive:true}).filter(name => statSync(new URL(name,root)).isFile());
  assert.deepEqual(files.sort(), [
    '.nojekyll','app.js','cells.js','dmsans.txt','dmsans.woff2','index.html','kryss.svg','mark.svg',
    'match.js','metrics.js','search.js','site-config.js','style.css','synlex-license.txt',
    'vendor/mixpanel-LICENSE.txt','vendor/mixpanel.js'
  ].sort());
  for (const name of files.filter(f => /\.(js|html)$/.test(f) && !f.startsWith('vendor/'))) {
    const source = readFileSync(new URL(name,root),'utf8');
    assert.ok(source.length < 40000, name);
    assert.doesNotMatch(source,/database\/input|longWords|findClueIndex|synlex\.js/);
  }
});
