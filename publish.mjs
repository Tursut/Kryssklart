import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('.', import.meta.url));
const git = (...args) => execFileSync('git', args, {cwd, encoding: 'utf8'}).trim();
const target = 'https://github.com/Tursut/Kryssklart.git';

// Hämta endast versioner som redan finns på det personliga kontot.
if (git('remote', 'get-url', 'origin') !== target ||
    git('remote', 'get-url', '--push', '--all', 'origin') !== target) {
  throw new Error('Publicering kräver att origin pekar på ' + target);
}
git('fetch', 'origin', 'main', 'gh-pages');
const main = git('rev-parse', 'origin/main');
const previous = git('rev-parse', 'origin/gh-pages');
const site = git('rev-parse', main + ':docs');
if (git('rev-parse', previous + '^{tree}') === site) {
  console.log('Samma webbplats finns redan på gh-pages.');
} else {
  git('cat-file', '-e', site + ':index.html');
  const commit = git('commit-tree', site, '-p', previous, '-m', 'Publicera Kryssklart från ' + main.slice(0, 8));
  git('push', 'origin', commit + ':refs/heads/gh-pages');
  console.log('Webbplatsen har skickats till GitHub Pages.');
}
