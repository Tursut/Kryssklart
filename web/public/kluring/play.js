import { puzzles } from './puzzles.js';
const $ = (s) => document.querySelector(s),
  row = $('#row'),
  statusBox = $('#status'),
  hint = $('#hint'),
  check = $('#check'),
  answer = $('#answer'),
  sun = $('#mascot'),
  dialog = $('dialog');
let index, word, order, valid, cells, count, finished;
function start() {
  index = Math.max(
    0,
    puzzles.findIndex((p) => p[0] === new URLSearchParams(location.search).get('id')),
  );
  const [id, clue, a, o, v] = puzzles[index];
  word = a;
  order = o;
  valid = v;
  count = 0;
  finished = false;
  document.title = clue + ' · Krysskluringen · Kryssklart';
  $('h1').textContent = clue;
  $('#size').textContent = a.length + ' bokstäver';
  row.style.setProperty('--n', a.length);
  row.replaceChildren();
  row.className = '';
  sun.className = '';
  statusBox.textContent = 'Tryck i rutorna och skriv din gissning.';
  hint.hidden = answer.hidden = false;
  check.textContent = 'Kolla svaret';
  cells = Array.from(word, (_, i) => {
    const e = document.createElement('input');
    e.setAttribute('aria-label', 'Bokstav ' + (i + 1) + ' av ' + word.length);
    e.autocomplete = 'off';
    e.autocapitalize = 'characters';
    e.spellcheck = false;
    e.setAttribute('autocorrect', 'off');
    e.onfocus = () => e.select();
    e.onclick = () => e.select();
    e.onkeydown = (ev) => {
      if (finished) return;
      if (ev.key === 'Enter' && !ev.isComposing) {
        ev.preventDefault();
        guess();
        return;
      }
      if (
        (ev.key === 'Backspace' && !e.value) ||
        ev.key === 'ArrowLeft' ||
        ev.key === 'ArrowRight'
      ) {
        ev.preventDefault();
        let d = ev.key === 'ArrowRight' ? 1 : -1,
          k = i + d;
        while (cells[k]?.readOnly) k += d;
        if (cells[k]) {
          if (ev.key === 'Backspace') cells[k].value = '';
          cells[k].focus();
        }
      }
    };
    e.oninput = (ev) => {
      let text = (ev.data && ev.data.length === 1 ? ev.data : e.value)
        .toUpperCase()
        .replace(/[^A-ZÅÄÖ]/g, '');
      e.value = '';
      if (!text) {
        statusBox.textContent = 'Tryck i rutorna och skriv din gissning.';
        return;
      }
      let n = text.length === word.length ? 0 : i;
      for (let char of text) {
        if (text.length !== word.length) while (cells[n]?.readOnly) n++;
        if (!cells[n]) break;
        if (!cells[n].readOnly) cells[n].value = char;
        n++;
      }
      let next = cells.slice(n).find((x) => !x.readOnly && !x.value) || cells.find((x) => !x.value);
      if (next) next.focus();
      else e.select();
      statusBox.textContent = next
        ? 'Fortsätt gissa eller ta en bokstav till.'
        : 'Redo att kolla svaret?';
    };
    row.append(e);
    return e;
  });
}
function finish(a, won) {
  finished = true;
  document.activeElement.blur();
  row.className = 'done';
  sun.className = won ? 'win' : 'wink';
  cells.forEach((e, i) => {
    e.value = a[i];
    e.readOnly = true;
  });
  statusBox.textContent = (won ? 'Rätt! ' : 'Vi tänkte på ' + a + '. ') + valid[a];
  hint.hidden = true;
  check.textContent = 'Nästa kluring →';
  answer.textContent = 'Spela igen';
  $('#next').hidden = true;
}
function reset() {
  start();
  answer.textContent = 'Visa svaret';
  $('#next').hidden = false;
}
function next() {
  history.pushState(null, '', '?id=' + puzzles[(index + 1) % puzzles.length][0]);
  reset();
}
function guess() {
  if (finished) return next();
  let empty = cells.find((x) => !x.value);
  if (empty) {
    statusBox.textContent = 'Fyll i de tomma rutorna först.';
    empty.focus();
    return;
  }
  let a = cells.map((x) => x.value).join('');
  if (Object.hasOwn(valid, a)) return finish(a, true);
  statusBox.textContent = 'Vi tänkte på ett annat ord. Försök igen!';
  cells.filter((x) => !x.readOnly).forEach((x) => (x.value = ''));
  cells.find((x) => !x.readOnly).focus();
}
$('form').onsubmit = (e) => {
  e.preventDefault();
  guess();
};
sun.onclick = () => {
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
    sun.animate(
      [{ rotate: '0deg' }, { rotate: '-14deg', translate: '0 -10px' }, { rotate: '0deg' }],
      { duration: 420 },
    );
  if (!finished) sun.classList.toggle('wink');
};
hint.onclick = () => {
  const i = order[count++],
    e = cells[i];
  e.value = word[i];
  e.readOnly = true;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
    e.animate(
      [{ transform: 'scale(.8)' }, { transform: 'scale(1.09)' }, { transform: 'scale(1)' }],
      { duration: 300 },
    );
  if (count === word.length) return finish(word, false);
  statusBox.textContent = 'Bokstav ' + (i + 1) + ' är ' + word[i] + '. Vad tror du nu?';
  sun.onclick();
};
answer.onclick = () => (finished ? reset() : finish(word, false));
$('#next').onclick = next;
window.onpopstate = reset;
function modal(h, t) {
  $('dialog h2').textContent = h;
  $('dialog p').textContent = t;
  dialog.showModal();
}
$('#info').onclick = () =>
  modal(
    'Så spelar du',
    'Läs ledtråden och skriv ett ord i rutorna. Tryck på Kolla svaret för att gissa. Du får försöka hur många gånger du vill.\n\nVisa en bokstav fyller i en gul ruta som står kvar. Välj Visa svaret om du vill se hela ordet.\n\nFlera svar kan passa. Vi känner igen ett urval av svar.',
  );
$('#ok').onclick = () => dialog.close();
$('#share').onclick = async () => {
  const txt =
    'Kan du lösa Kryssklarts kluring? ☀️\n' +
    puzzles[index][1] +
    '\n' +
    '□ '.repeat(word.length).trim();
  // Only share public links, never an unlisted deployment path or tracking parameters.
  const live = location.origin === 'https://kryssklart.se' && location.pathname === '/kluring/';
  const url = live ? new URL('?id=' + puzzles[index][0], location.href).href : null;
  const payload = url ? { text: txt, url } : { text: txt };
  try {
    if (navigator.share) return await navigator.share(payload);
  } catch (e) {
    if (e.name === 'AbortError') return;
  }
  const copy = url ? txt + '\n' + url : txt;
  try {
    await navigator.clipboard.writeText(copy);
    modal(
      'Kluringen är kopierad',
      url
        ? 'Klistra in frågan och länken i ett meddelande.'
        : 'Frågan är kopierad utan den privata testlänken.',
    );
  } catch {
    modal('Kopiera kluringen', copy);
  }
};
reset();
