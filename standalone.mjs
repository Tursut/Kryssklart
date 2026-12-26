import {readFileSync, writeFileSync} from 'node:fs';

const read = file => readFileSync(new URL('docs/' + file, import.meta.url), 'utf8');
const svg = name => 'data:image/svg+xml;base64,' + Buffer.from(read(name)).toString('base64');
const script = ['words.js', 'match.js', 'app.js']
  .map(read).join('\n').replace(/^import .*;$/gm, '').replace(/^export /gm, '');
const html = read('index.html')
  .replaceAll('mark.svg', svg('mark.svg'))
  .replace('kryss.svg', svg('kryss.svg'))
  .replace('<link rel="stylesheet" href="style.css">', '<style>\n' + read('style.css') + '</style>')
  .replace('<script type="module" src="app.js"></script>', '')
  .replace('</body>', () => '<script>\n(() => {\n' + script + '\n})();\n</script>\n</body>');
writeFileSync('Kryssklart.html', html);
