import {readFileSync, writeFileSync} from 'node:fs';

const read = file => readFileSync(new URL('public/' + file, import.meta.url), 'utf8');
function asset(name, type) {
  const content = readFileSync(new URL('public/' + name, import.meta.url));
  return 'data:' + type + ';base64,' + content.toString('base64');
}
const css = read('style.css').replace('dmsans.woff2', asset('dmsans.woff2', 'font/woff2'));
const offlineSearch = `
const endpoint = '';
async function search(mask, offset) {
  const hits = match(words, mask);
  return { total: hits.length, words: hits.slice(offset, offset + 12) };
}
`;
const dictionaries = {synlex:'synonyms', phrases:'phrases', definitions:'definitions', facts:'facts', wiktionary:'wiktionary'};
let lookup = read('clues.js');
for (const [file, name] of Object.entries(dictionaries)) {
  lookup = lookup.replace("import('./" + file + ".js')", 'Promise.resolve({' + name + '})');
}
const script = [read('words.js'), read('match.js'), ...Object.keys(dictionaries).map(file => read(file + '.js')),
  lookup, read('cells.js'), read('collection.js'), read('long-words.js').replace('const longWords =', 'const offlineWords ='), offlineSearch,
  read('app.js').replace("import('./long-words.js')", 'Promise.resolve({longWords: offlineWords})')]
  .join('\n').replace(/^import .*;$/gm, '').replace(/^export /gm, '');
const html = read('index.html')
  .replaceAll('mark.svg', asset('mark.svg','image/svg+xml'))
  .replace('dmsans.txt', asset('dmsans.txt','text/plain;charset=utf-8'))
  .replace('<link rel="stylesheet" href="style.css">', '<style>\n' + css + '</style>')
  .replace('<script type="module" src="app.js"></script>', '')
  .replace('</body>', () => '<script>\n(() => {\n' + script + '\n})();\n</script>\n</body>');
writeFileSync('Kryssklart.html', html);
