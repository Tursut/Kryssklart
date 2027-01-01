import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildPages, cloudflareTarget } from '../pages.mjs';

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

test('Direct Upload hides the app and preserves nested binary assets', t => {
  const root = mkdtempSync(join(tmpdir(), 'pages-test-'));
  t.after(() => rmSync(root, {recursive:true, force:true}));
  const key = 'x'.repeat(43);
  for (const invalid of [undefined, '', '../', 'a/'.repeat(21)+'b']) {
    assert.throws(() => buildPages(root, {key: invalid}), /PREVIEW_PATH/);
  }
  assert.deepEqual(readdirSync(root), []);
  const bytes = Buffer.from([255,0,10]);
  buildPages(root, {key}, '100644 blob a\tindex.html\n100644 blob b\tvendor/font.woff2',
    hash => hash === 'a' ? Buffer.from('<head>') : bytes, 'a'.repeat(40));
  assert.match(readFileSync(join(root,'_headers'),'utf8'), /X-Kryssklart-Revision: a{40}/);
  assert.throws(() => buildPages(root, {key}, '', null, 'bad\nheader'), /revision/);
  assert.deepEqual(readdirSync(root).sort(), ['404.html','_headers',key]);
  for (const file of ['404.html','_headers']) assert.ok(!readFileSync(join(root,file),'utf8').includes(key));
  assert.match(readFileSync(join(root,'_headers'),'utf8'), /no-referrer[\s\S]*noindex/);
  assert.match(readFileSync(join(root,key,'index.html'),'utf8'), /noindex/);
  assert.deepEqual(readFileSync(join(root,key,'vendor/font.woff2')), bytes);
  assert.throws(() => buildPages(root, {key}, '120000 blob b\tlink'), /Unexpected/);
});

test('Only public builds advertise the homepage and its sharing image', t => {
  const homepage = 'https://kryssklart.se/';
  const key = 'x'.repeat(43);
  const files = ['index.html', 'kryssklart.png'];
  const tree = files.map((name, i) => `100644 blob ${i}\t${name}`).join('\n');
  for (const publicSite of [false, true]) {
    const root = mkdtempSync(join(tmpdir(), 'discovery-test-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    buildPages(root, publicSite ? { publicSite } : { key }, tree,
      i => readFileSync(new URL('../public/' + files[i], import.meta.url)));
    const html = readFileSync(join(root, publicSite ? '' : key, 'index.html'), 'utf8');
    assert.doesNotMatch(html, new RegExp(key));
    if (!publicSite) {
      assert.match(html, /name="robots" content="noindex,nofollow"/);
      assert.doesNotMatch(html, /canonical|og:|twitter:|sitemap|msvalidate/);
      assert.deepEqual(readdirSync(root).sort(), ['404.html', '_headers', key]);
      assert.deepEqual(readdirSync(join(root, key)), ['index.html']);
      continue;
    }
    assert.doesNotMatch(html, /noindex|nofollow/);
    assert.ok(html.includes(`<link rel="canonical" href="${homepage}">`));
    assert.equal(html.match(/name="msvalidate\.01"/g)?.length, 1);
    assert.match(html.split('</head>')[0], /<meta name="msvalidate\.01" content="[A-F0-9]{32}" \/>/);
    assert.ok(html.includes(`property="og:url" content="${homepage}"`));
    assert.ok(html.includes(`property="og:image" content="${homepage}kryssklart.png"`));
    const image = readFileSync(join(root, 'kryssklart.png'));
    assert.equal(image.readUInt32BE(16), 1200);
    assert.equal(image.readUInt32BE(20), 630);
    const robots = readFileSync(join(root, 'robots.txt'), 'utf8');
    assert.deepEqual(robots.trimEnd().split('\n'), [
      'User-agent: GPTBot', 'User-agent: CCBot', 'Disallow: /', '',
      'User-agent: *', 'Allow: /', '', `Sitemap: ${homepage}sitemap.xml`
    ]);
    const xml = readFileSync(join(root, 'sitemap.xml'), 'utf8');
    assert.match(xml, /<urlset xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9">/);
    assert.deepEqual(xml.match(/<loc>.*?<\/loc>/g), [`<loc>${homepage}</loc>`]);
  }
});

test('Automatic builds require the designated main revision and an unambiguous mode', () => {
  const main = {CF_PAGES:'1', CF_PAGES_BRANCH:'main', CF_PAGES_COMMIT_SHA:'abc'};
  const key = 'z'.repeat(43);
  const privateBuild = {...main, KRYSSKLART_PREVIEW_PATH: key};
  assert.deepEqual(cloudflareTarget(privateBuild, 'abc'), {publicSite:false, key});
  for (const env of [
    main, {...main, KRYSSKLART_SITE:'typo'}, {...privateBuild, KRYSSKLART_SITE:'kryssklart.se'},
    {...privateBuild, CF_PAGES_BRANCH:'test'}, {...privateBuild, CF_PAGES:'0'},
    {...main, KRYSSKLART_SITE:'kryssklart.se', CF_PAGES_BRANCH:'pr-12'}
  ]) assert.throws(() => cloudflareTarget(env, 'abc'));
  assert.throws(() => cloudflareTarget(privateBuild, 'stale'));
});

test('The explicit launch build serves the website at the domain root', t => {
  const root = mkdtempSync(join(tmpdir(), 'public-test-'));
  t.after(() => rmSync(root, {recursive:true, force:true}));
  const target = cloudflareTarget({
    CF_PAGES:'1', CF_PAGES_BRANCH:'main', CF_PAGES_COMMIT_SHA:'abc', KRYSSKLART_SITE:'kryssklart.se'
  }, 'abc');
  buildPages(root, target, '100644 blob a\tindex.html\n100644 blob b\t.nojekyll', () => Buffer.from('<head>'));
  assert.deepEqual(readdirSync(root).sort(), ['404.html','_headers','index.html','robots.txt','sitemap.xml']);
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  assert.ok(html.includes('https://kryssklart.se/'));
  assert.doesNotMatch(html + readFileSync(join(root, '_headers'), 'utf8'), /noindex/);
});

test('Pages enforces browser policies and only permits analytics in public builds', t => {
  for (const publicSite of [false, true]) {
    const root = mkdtempSync(join(tmpdir(), 'policy-test-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    buildPages(root, publicSite ? { publicSite } : { key: 'x'.repeat(43) },
      '100644 blob a\tindex.html', () => Buffer.from('<head>'));
    const [rule, ...lines] = readFileSync(join(root, '_headers'), 'utf8').trimEnd().split('\n');
    assert.equal(rule, '/*');
    assert.ok(lines.every(line => line.startsWith('  ') && line.length <= 2000));
    assert.ok(lines.includes('  X-Frame-Options: DENY'));
    assert.ok(lines.includes('  X-Content-Type-Options: nosniff'));
    assert.ok(lines.includes('  Referrer-Policy: no-referrer'));
    const prefix = '  Content-Security-Policy: ';
    const policies = lines.filter(line => line.startsWith(prefix));
    assert.equal(policies.length, 1);
    const directives = policies[0].slice(prefix.length).split('; ');
    for (const name of ['default-src', 'base-uri', 'frame-ancestors', 'form-action', 'worker-src']) {
      assert.ok(directives.includes(name + " 'none'"), name);
    }
    for (const name of ['script-src', 'style-src', 'img-src', 'font-src']) {
      assert.ok(directives.includes(name + " 'self'"), name);
    }
    const rpc = 'https://rzsodspihzluwkgaiywb.supabase.co/rest/v1/rpc/';
    const allowed = [rpc + 'kryssklart_answers', rpc + 'kryssklart_sok', rpc + 'kryssklart_report'];
    if (publicSite) allowed.push(rpc + 'observe_search', 'https://api-eu.mixpanel.com/track/');
    assert.ok(directives.includes('connect-src ' + allowed.join(' ')));
    assert.equal(directives.length, 10);
  }
});
