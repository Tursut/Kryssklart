import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { publish } from './web/release.mjs';

const cwd = fileURLToPath(new URL('.', import.meta.url));
const git = (...args) => execFileSync('git', args, {cwd, encoding: 'utf8'}).trim();
const test = () => execFileSync(process.execPath, ['--test'], {cwd, stdio: 'inherit'});
const result = publish(git, test);
console.log(result.published ? 'Sent website to GitHub Pages.' : 'Pages is already up to date.', result);
