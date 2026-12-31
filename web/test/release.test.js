import test from 'node:test';
import assert from 'node:assert/strict';
import { publish } from '../release.mjs';

// Never run a real Git command in a release test.
function fixture(overrides = {}) {
  const calls = [];
  const repo = 'https://github.com/Tursut/Kryssklart.git';
  const outputs = {
    'remote get-url --all origin': repo,
    'remote get-url --push --all origin': repo,
    'status --porcelain': '',
    'rev-parse HEAD': 'tested',
    'fetch origin main': '',
    'rev-parse origin/main': 'tested',
    'rev-parse tested:web/public': 'website',
    'cat-file -e website:index.html': '',
    ...overrides
  };
  function git(...args) {
    const key = args.join(' ');
    calls.push(key);
    assert.ok(Object.hasOwn(outputs, key), 'Unexpected Git call: ' + key);
    const value = outputs[key];
    return Array.isArray(value) ? value.shift() : value;
  }
  return { calls, run: (test = () => calls.push('test')) => publish(git, test, (site, commit) => calls.push('upload ' + site + ' ' + commit)) };
}

test('Pages receives only the tested public tree', () => {
  const { calls, run } = fixture();
  run(); assert.equal(calls.at(-1), 'upload website tested');
  assert.ok(calls.includes('test'));
  assert.ok(calls.indexOf('test') < calls.indexOf('fetch origin main'));
});


test('An unexpected origin or dirty checkout stops the release before tests', () => {
  for (const [command, value] of [
    ['remote get-url --all origin', 'other'],
    ['remote get-url --push --all origin', 'other'],
    ['status --porcelain', 'M web/public/app.js']
  ]) {
    const { calls, run } = fixture({ [command]: value });
    assert.throws(() => run(), /Release requires/);
    assert.ok(!calls.includes('test'));
  }
});

test('Failed tests or a different commit prevent publication', () => {
  const failed = fixture();
  assert.throws(() => failed.run(() => { throw new Error('failed'); }), /failed/);
  const remote = fixture({ 'rev-parse origin/main': 'untested' });
  assert.throws(() => remote.run(), /match origin\/main/);
  for (const { calls } of [failed, remote]) {
    assert.ok(!calls.some(c => /^(commit-tree|push|upload) /.test(c)));
  }
});

test('Local changes during testing prevent publication', () => {
  for (const [command, values, error] of [
    ['rev-parse HEAD', ['tested', 'changed'], /HEAD changed/],
    ['status --porcelain', ['', 'M web/public/app.js'], /clean checkout/]
  ]) {
    const { calls, run } = fixture({ [command]: values });
    assert.throws(() => run(), error);
    assert.ok(calls.includes('test'));
    assert.ok(!calls.some(c => /^(commit-tree|push|upload) /.test(c)));
  }
});

import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildPages } from '../pages.mjs';

test('Direct Upload hides the app and preserves nested binary assets', t => {
  const root = mkdtempSync(join(tmpdir(), 'pages-test-'));
  t.after(() => rmSync(root, {recursive:true, force:true}));
  const key = 'x'.repeat(43);
  for (const invalid of [undefined, '', '../', 'a/'.repeat(21)+'b']) {
    assert.throws(() => buildPages(root, invalid), /PREVIEW_PATH/);
  }
  assert.deepEqual(readdirSync(root), []);
  const bytes = Buffer.from([255,0,10]);
  buildPages(root, key, '100644 blob a\tindex.html\n100644 blob b\tvendor/font.woff2',
    hash => hash === 'a' ? Buffer.from('<head>') : bytes);
  assert.deepEqual(readdirSync(root).sort(), ['404.html','_headers',key]);
  for (const file of ['404.html','_headers']) assert.ok(!readFileSync(join(root,file),'utf8').includes(key));
  assert.match(readFileSync(join(root,'_headers'),'utf8'), /noindex.*\n.*no-referrer/);
  assert.match(readFileSync(join(root,key,'index.html'),'utf8'), /noindex/);
  assert.deepEqual(readFileSync(join(root,key,'vendor/font.woff2')), bytes);
  assert.throws(() => buildPages(root, key, '120000 blob b\tlink'), /Unexpected/);
});
