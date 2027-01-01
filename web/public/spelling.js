// Common clue words, written for the UI. No answers or imported search data.
// These spellings only nominate a candidate. The whole clue still needs a hit.
const spellings = new Set(`
  svensk svenskt svenska norsk norska dansk danska finsk finska tysk tyska fransk franska
  engelsk engelska amerikansk italiensk spansk grekisk rysk nordisk europeisk
  författare poet artist sångare sångerska skådespelare regissör musiker kompositör
  konstnär målare författarinna politiker president kung drottning kejsare gudinna
  vetenskapsman uppfinnare forskare läkare lärare soldat riddare person kvinna flicka
  huvudstad stad land landskap världsdel ögrupp flod sjö vatten berg öken vulkan skog
  europa asien afrika sverige norge danmark finland island stockholm göteborg malmö mekka
  fågel sjöfågel rovfågel däggdjur husdjur rovdjur insekt fisk växt blomma frukt grönsak
  träd häst hund katt orm ko fiskar fåglar djur mjölk kaffe dryck maträtt bröd ost
  fordon farkost fartyg redskap verktyg instrument klädesplagg byggnad möbel metall
  grundämne kroppsdel sjukdom sport valuta bokstav siffra symbol tecken färg språk
  mycket väldigt ganska riktigt ytterst särskilt ofta ibland alltid aldrig också
  snabb snabbt långsam vacker vackert vackra liten litet stor stort stora större störst gammal
  gamla äldre äldst yngre yngst lång långt kort bred smal tunn tjock tung lätt
  trött glad ledsen arg lycklig lyckas duktig rolig trevlig konstig märklig stark
  modig farlig klok smart skicklig dålig bättre bäst fin god hög lågt vanlig ovanlig
  känd okänd berömd viktig sällsynt liknande annan första sista nära framför bakom
  under mellan genom efter innan utan över tillsammans börjar slutar kallas betyder
  finns brukar göras heter håller ligger sitter kommer springer flyger lever växer
  skriver talar pratar prata säger spelar används vara blad tänder vägen strunt
  skynda arbeta arbete pengar väder himmel stjärna sommar vinter månad vecka morgon
  pippi skum vind söt sur kall varm varmast blå grön gul svart vit mörk ljus
`.trim().split(/\s+/));

function likelyTypo(word, target) {
  // A repeated ending, as in "vackerer".
  if (target.length >= 6 && word === target + target.slice(-2)) return true;
  if (Math.abs(word.length - target.length) > 1) return false;
  let i = 0;
  while (i < word.length && word[i] === target[i]) i++;
  if (word.length === target.length) {
    // Swapped letters, missing diacritics or one interior typo in a long word.
    if (word[i] === target[i + 1] && word[i + 1] === target[i] &&
        word.slice(i + 2) === target.slice(i + 2)) return true;
    return word.slice(i + 1) === target.slice(i + 1) &&
      (['aå', 'aä', 'oö'].includes(word[i] + target[i]) ||
       (word.length >= 7 && i > 0 && i < word.length - 1));
  }
  const [long, short] = word.length > target.length ? [word, target] : [target, word];
  if (long.slice(i + 1) !== short.slice(i)) return false;
  // Avoid changing ordinary endings, plurals and short words.
  return long[i] === long[i - 1] || (short.length >= 5 && i > 0 && i < short.length);
}

export function spellingCandidate(key) {
  if (!/^[a-zåäö]+(?: [a-zåäö]+)*$/.test(key) || key.length > 120) return null;
  const words = key.split(' ');
  let candidate = null;
  for (const [index, word] of words.entries()) {
    if (word.length < 4 || spellings.has(word)) continue;
    const options = new Set();
    // Triple key presses are useful even outside the common spellings above.
    for (const match of word.matchAll(/([a-zåäö])\1\1/g)) {
      options.add(word.slice(0, match.index) + word.slice(match.index + 1));
    }
    for (const target of spellings) {
      if (likelyTypo(word, target)) options.add(target);
    }
    if (!options.size) continue;
    if (candidate || options.size > 1) return null;
    words[index] = [...options][0];
    candidate = words.join(' ');
  }
  return candidate && candidate.length <= 120 ? candidate : null;
}
