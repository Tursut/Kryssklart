import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { publish } from './web/release.mjs';
import { buildPages, checkPath, cloudflareTarget } from './web/pages.mjs';

const cwd = fileURLToPath(new URL('.', import.meta.url));
const git = (...args) => execFileSync('git', args, {cwd, encoding: 'utf8'}).trim();
const test = () => execFileSync(process.execPath, ['--test'], {cwd, stdio: 'inherit'});
const unlisted = { key: process.env.KRYSSKLART_PREVIEW_PATH };
if (process.argv[2] !== '--cloudflare') checkPath(unlisted.key);

function build(site, root, target = unlisted, revision) {
  buildPages(root, target, git('ls-tree', '-r', site),
    hash => execFileSync('git', ['cat-file', 'blob', hash], {cwd, maxBuffer: 26 * 1024 * 1024}), revision);
}

if (process.argv[2] === '--cloudflare') {
  const head = git('rev-parse', 'HEAD');
  const target = cloudflareTarget(process.env, head);
  test();
  const root = join(cwd, 'dist');
  mkdirSync(root); // Refuse to mix output with a previous build.
  build(git('rev-parse', head + ':web/public'), root, target, head);
  console.log(target.publicSite ? 'Built public site.' : 'Built unlisted site.');
} else if (process.argv[2] === '--build') {
  mkdirSync(join(cwd, 'pages-build'), {recursive: true});
  const root = mkdtempSync(join(cwd, 'pages-build', 'upload-'));
  build(git('rev-parse', 'HEAD:web/public'), root);
  console.log('Upload this folder:', root);
} else if (process.argv.length === 2) {
  const project = process.env.CLOUDFLARE_PAGES_PROJECT;
  if (!/^[a-z0-9][a-z0-9-]*$/.test(project ?? '') || !process.env.CLOUDFLARE_ACCOUNT_ID) {
    throw new Error('Set CLOUDFLARE_PAGES_PROJECT and CLOUDFLARE_ACCOUNT_ID');
  }
  publish(git, test, (site, tested) => {
    const root = mkdtempSync(join(tmpdir(), 'kryssklart-'));
    try {
      build(site, root);
      execFileSync(process.execPath, [
        join(cwd, 'node_modules/wrangler/bin/wrangler.js'), 'pages', 'deploy', root,
        '--project-name', project, '--branch', 'main', '--commit-hash', tested
      ], {cwd: root, stdio: 'inherit'});
    } finally {
      rmSync(root, {recursive: true, force: true});
    }
  });
} else {
  throw new Error('Unknown build command');
}
