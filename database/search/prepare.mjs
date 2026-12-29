// Bootstrap the previously published baseline for regression tests and the first import.
// Never replace regenerated inputs. Keep the historical snapshot out of web builds.
import { execFileSync } from 'node:child_process';
import { mkdirSync, existsSync, writeFileSync } from 'node:fs';
const base = '643eeb756f8fc432ba122dbb01250b41e69eb442';
const dir = new URL('../input/', import.meta.url);
mkdirSync(dir, { recursive: true, mode: 0o700 });
for (const name of ['definitions','facts','long-words','phrases','reviewed','synlex','wiktionary','words']) {
  const target = new URL(name + '.js', dir);
  if (existsSync(target)) continue;
  const bytes = execFileSync('git',['show',base + ':web/public/' + name + '.js'], {maxBuffer: 16*1024*1024});
  writeFileSync(target, bytes, {flag:'wx', mode:0o600});
}
