import {readFileSync, writeFileSync} from 'node:fs';

const read = file => readFileSync(new URL('public/' + file, import.meta.url), 'utf8');
function asset(name, type) {
  const content = readFileSync(new URL('public/' + name, import.meta.url));
  return 'data:' + type + ';base64,' + content.toString('base64');
}
const css = read('style.css').replace('dmsans.woff2', asset('dmsans.woff2', 'font/woff2'));
const script = [read('match.js'), read('spelling.js'), read('cells.js'), read('search.js'), read('report.js'), read('links.js'), read('social.js'),
  read('app.js').replace('if (permitted())', 'if (false)').replace('const statistics = endpoint', 'const statistics = false')]
  .join('\n').replace(/^import .*;$/gm, '').replace(/^export /gm, '');
const html = read('index.html')
  .replaceAll('mark.svg', asset('mark.svg','image/svg+xml'))
  .replace('synlex-license.txt', asset('synlex-license.txt','text/plain;charset=utf-8'))
  .replace('dmsans.txt', asset('dmsans.txt','text/plain;charset=utf-8'))
  .replace('<link rel="stylesheet" href="style.css">', '<style>\n' + css + '</style>')
  .replace('<script type="module" src="app.js"></script>', '')
  .replace('</body>', () => '<script>\n(() => {\n' + script + '\n})();\n</script>\n</body>');
writeFileSync('Kryssklart.html', html);
