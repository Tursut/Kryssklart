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
    'fetch origin main gh-pages': '',
    'rev-parse origin/main': 'tested',
    'rev-parse tested:web/public': 'website',
    'rev-parse origin/gh-pages': 'previous',
    'rev-parse previous^{tree}': 'older-site',
    'cat-file -e website:index.html': '',
    'commit-tree website -p previous -m Publish Kryssklart from tested': 'release',
    'push origin release:refs/heads/gh-pages': '',
    ...overrides
  };
  function git(...args) {
    const key = args.join(' ');
    calls.push(key);
    assert.ok(Object.hasOwn(outputs, key), 'Unexpected Git call: ' + key);
    const value = outputs[key];
    return Array.isArray(value) ? value.shift() : value;
  }
  return { calls, run: (test = () => calls.push('test')) => publish(git, test) };
}

test('Pages receives only the tested public tree, with the old release as parent', () => {
  const { calls, run } = fixture();
  assert.equal(run().published, true);
  assert.ok(calls.includes('test'));
  assert.ok(calls.indexOf('test') < calls.indexOf('fetch origin main gh-pages'));
  assert.equal(calls.at(-1), 'push origin release:refs/heads/gh-pages');
});

test('No commit is created if the published files are unchanged', () => {
  const { calls, run } = fixture({ 'rev-parse previous^{tree}': 'website' });
  assert.equal(run().published, false);
  assert.ok(!calls.some(c => /^(commit-tree|push) /.test(c)));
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
    assert.ok(!calls.some(c => /^(commit-tree|push) /.test(c)));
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
    assert.ok(!calls.some(c => /^(commit-tree|push) /.test(c)));
  }
});
