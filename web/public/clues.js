// Map common Swedish clue formulations to one compact table per relationship.
// {} stands for a title, place or prize year, never a partial word.
export const formulations = {
  director: ['regisserade {}', 'regissör till {}', 'stod för regin i {}'],
  author: ['skrev {}', 'författare till {}', 'vem skrev {}'],
  album: ['gav ut albumet {}', 'artist bakom albumet {}'],
  river: ['flod vid {}', '{} ligger vid'],
  city: ['stad vid {}'],
  town: ['ort i {}', 'tätort i {}'],
  peace: ['fredspristagare {}', 'fick fredspriset {}', 'nobels fredspris {}'],
  literature: ['litteraturpristagare {}', 'nobelpriset i litteratur {}', 'fick litteraturpriset {}'],
  physics: ['fysikpristagare {}', 'nobelpriset i fysik {}', 'fick fysikpriset {}'],
  chemistry: ['kemipristagare {}', 'nobelpriset i kemi {}', 'fick kemipriset {}'],
  medicine: ['medicinpristagare {}', 'nobelpriset i medicin {}', 'fick medicinpriset {}'],
  economics: ['ekonomipristagare {}', 'ekonomipriset {}', 'fick ekonomipriset {}']
};

const patterns = Object.entries(formulations).flatMap(([kind, variants]) =>
  variants.map(template => [kind, ...template.split('{}')])
);

export function factKeys(key) {
  const keys = [];
  for (const [kind, start, end] of patterns) {
    if (!key.startsWith(start) || !key.endsWith(end)) continue;
    const value = key.slice(start.length, key.length - end.length)
      .replace(/[’]/g, "'").replace(/[–—]/g, '-').replace(/[”"“«»]/g, '').trim();
    if (value) keys.push([kind, value]);
  }
  return keys;
}

function readClue(index, key) {
  return index && Object.hasOwn(index, key) ? index[key] : '';
}

// Use fixed asset URLs only. No search terms, including titles, go into requests.
export async function findClueIndex(key) {
  const [base, snapshot] = await Promise.all([
    dictionaryLookup(key),
    import('./reviewed.js').catch(() => null)
  ]);
  return combineReviewed(key, base, snapshot?.reviewed.get(key));
}

export function combineReviewed(key, base, reviewedWords) {
  if (!reviewedWords) return base;
  const previous = readClue(base?.index, key);
  const words = new Set([reviewedWords, previous].filter(Boolean).join(' ').split(' '));
  return { ...base, index: { [key]: [...words].join(' ') } };
}

async function dictionaryLookup(key) {
  const multi = key.includes(' ');
  let incomplete = false;
  if (multi) {
    const keys = factKeys(key);
    const [local, tables] = await Promise.all([
      import('./phrases.js').catch(() => null),
      keys.length ? import('./facts.js').catch(() => null) : null
    ]);
    const direct = readClue(local?.phrases, key);
    if (direct) return { index: { [key]: direct } };
    const factsFound = keys.map(([kind, value]) => readClue(tables?.facts[kind], value)).filter(Boolean);
    if (factsFound.length) return { index: { [key]: factsFound.join(' ') } };
    incomplete = !local || (keys.length > 0 && !tables);
  }
  const [synlex, dictionary, wiki] = await Promise.all([
    import('./synlex.js').catch(() => null),
    multi ? import('./definitions.js').catch(() => null) : null,
    multi ? import('./wiktionary.js').catch(() => null) : null
  ]);
  const wikiWords = readClue(wiki?.wiktionary, key);
  const hits = [readClue(synlex?.synonyms, key), readClue(dictionary?.definitions, key), wikiWords].filter(Boolean);
  if (hits.length) return { index: { [key]: hits.join(' ') }, wikiWords };
  return !synlex || incomplete || (multi && (!dictionary || !wiki)) ? null : { index: {} };
}
