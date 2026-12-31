import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { publish } from './web/release.mjs';

const cwd = fileURLToPath(new URL('.', import.meta.url));
const git = (...args) => execFileSync('git', args, {cwd, encoding: 'utf8'}).trim();
const test = () => execFileSync(process.execPath, ['--test'], {cwd, stdio: 'inherit'});
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildPages, checkPath } from './web/pages.mjs';

const key = process.env.KRYSSKLART_PREVIEW_PATH;
checkPath(key);

function build(site, root) {
  buildPages(root, key, git('ls-tree', '-r', site),
    hash => execFileSync('git', ['cat-file', 'blob', hash], {cwd, maxBuffer: 26 * 1024 * 1024}));
}

if (process.argv[2] === '--build') {
  mkdirSync(join(cwd, 'pages-build'), {recursive: true});
  const root = mkdtempSync(join(cwd, 'pages-build', 'upload-'));
  build(git('rev-parse', 'HEAD:web/public'), root);
  console.log('Upload this folder:', root);
} else {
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
}
