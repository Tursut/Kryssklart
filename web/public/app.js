import { parseCollection, withCollection } from './collection.js';
import { findClueIndex } from './clues.js';
import { parsePattern, maxLength, normalizeClue, clueMatches } from './match.js';
import { search, searchClue, endpoint } from './search.js';

const $ = selector => document.querySelector(selector);
const form = $('form');
const lengths = $('#lengths');
const extra = $('#extra');
extra.addEventListener('change', () => resize(Number(extra.value)));
let collection = null;
const letters = $('#letters');
const results = $('#results');
const examples = $('#examples');
const clue = $('#clue');
const erase = $('#erase');
const lettersOnly = $('#letters-only');
const alternatives = $('#alternatives');
let activeClue = null;
const notice = $('#notice');
const fields = [];
const defaultLength = 5;
let length = defaultLength;
let pending = null;

// Keep searches available even when a content blocker stops the analytics module.
const statistics = endpoint
  ? import('./metrics.js').then(module => module.setupStatistics()).catch(() => null)
  : null;

function track(event, properties) {
  if (collection) return;
  statistics?.then(send => send?.(event, properties)).catch(() => {});
}

track('page_viewed');
let isExample = false;

function pattern() {
  return fields.slice(0, length).map(field => field.value);
}

function edited() {
  isExample = false;
  stopSearch();
  notice.textContent = '';
  results.hidden = true;
  showAttribution([]);
  examples.hidden = pattern().some(Boolean) || !!clue.value;
  // Refresh only local suggestions on edits. No network or tracking per keystroke.
  if (activeClue) {
    const mask = pattern();
    const hints = clueMatches(activeClue.index, normalizeClue(clue.value), mask);
    if (hints.known) renderHints(hints, mask);
  }
}

function resize(n) {
  length = n;
  extra.value = n > 10 ? String(n) : '0';
  if (n <= 10) lengths.children[n-1].firstElementChild.checked = true;
  else {
    const checked = lengths.querySelector('input:checked');
    if (checked) checked.checked = false;
  }
  extra.classList.toggle('selected', n > 10);
  letters.classList.toggle('long', n > 10);
  letters.style.setProperty('--cols', Math.ceil(n / Math.ceil(n / 10)));
  $('#hint').textContent = n > 10 ? n + ' rutor · Fortsätt på nästa rad.' : 'Lämna okända rutor tomma.';
  letters.style.setProperty('--n', n);
  fields.forEach((field, index) => {
    const closed = index >= n;
    field.parentElement.classList.toggle('closed', closed);
    field.parentElement.inert = closed;
    field.disabled = closed;
    if (closed) field.value = '';
    else field.setAttribute('aria-label', 'Bokstav ' + (index + 1) + ' av ' + n);
  });
  edited();
}

function goTo(index) {
  const field = fields[Math.max(0, Math.min(index, length-1))];
  field.focus();
  field.select();
}

function enterText(index, text) {
  const chars = parsePattern(text);
  if (!chars || index + chars.length > maxLength) {
    notice.textContent = 'Använd A–Ö och ? för tomma rutor. Högst 21 rutor ryms.';
    return;
  }
  // Ett helt inklistrat mönster anger även ordlängden.
  if (index === 0 && chars.length > 1) resize(chars.length);
  else if (index + chars.length > length) resize(index + chars.length);
  chars.forEach((letter, offset) => fields[index + offset].value = letter);
  edited();
  goTo(index + chars.length);
}

function navigate(event, index) {
  if (event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return;
  switch (event.key) {
    case 'Home': goTo(0); break;
    case 'End': goTo(length-1); break;
    case 'ArrowLeft': goTo(index-1); break;
    case 'ArrowRight': goTo(index+1); break;
    case 'Backspace':
      if (event.target.value) {
        event.target.value = '';
        edited();
      } else goTo(index-1);
      break;
    case 'Delete':
      event.target.value = '';
      edited();
      break;
    case 'Enter': form.requestSubmit(); break;
    default: return;
  }
  event.preventDefault();
}

for (let index = 0; index < maxLength; index++) {
  const n = index + 1;
  const label = document.createElement('label');
  label.innerHTML = '<input type="radio" name="length" value="' + n + '"><span>' + n + '</span>';
  label.firstChild.addEventListener('change', () => resize(n));
  if (n <= 10) lengths.insertBefore(label, extra.parentElement);
  else extra.add(new Option(String(n), String(n)));

  const slot = document.createElement('div');
  slot.className = 'slot';
  const field = document.createElement('input');
  field.type = 'text';
  field.placeholder = ' ';
  field.autocapitalize = 'characters';
  field.autocomplete = 'off';
  field.setAttribute('autocorrect', 'off');
  field.setAttribute('enterkeyhint', 'search');
  field.spellcheck = false;
  slot.append(field);
  letters.append(slot);
  fields.push(field);
  field.addEventListener('focus', () => field.select());
  field.addEventListener('click', () => field.select());
  field.addEventListener('keydown', event => navigate(event, index));
  field.addEventListener('paste', event => {
    event.preventDefault();
    enterText(index, event.clipboardData.getData('text/plain').trim());
  });

  // Virtuella tangentbord skickar inte alltid keydown.
  let previous = '';
  field.addEventListener('beforeinput', event => {
    if (!event.isComposing) previous = field.value;
    if (event.inputType === 'deleteContentBackward' && !field.value) {
      event.preventDefault();
      goTo(index - 1);
    }
  });
  field.addEventListener('input', event => {
    if (event.isComposing) return;
    if (!field.value || event.inputType?.startsWith('delete')) {
      field.value = '';
      edited();
      return;
    }
    const value = event.data || field.value;
    field.value = previous;
    enterText(index, value);
  });
}
const title = $('#count');
const list = $('#results ul');
const more = $('#more');
const submit = $('.search');
const submitLabel = $('#search-label');

function stopSearch() {
  pending?.abort();
  pending = null;
  more.disabled = false;
  submit.disabled = false;
  more.textContent = 'Visa fler ord';
  submitLabel.textContent = 'Hitta svaret';
  results.removeAttribute('aria-busy');
}

function appendWord(word, mask) {
  const row = document.createElement('li');
  row.setAttribute('aria-label', word);
  for (const [i, char] of Array.from(word).entries()) {
    const part = document.createElement(mask[i] ? 'mark' : 'span');
    part.textContent = char;
    part.setAttribute('aria-hidden', 'true');
    row.append(part);
  }
  if (word.length > 10) row.classList.add('wide');
  const times = activeClue?.counts?.get(word);
  if (times) {
    const tag = document.createElement('small');
    tag.textContent = times.toLocaleString('sv-SE') + ' kryss';
    row.setAttribute('aria-description', tag.textContent);
    row.append(tag);
  }
  list.append(row);
}

function showLengths(sizes) {
  alternatives.replaceChildren();
  for (const size of sizes) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = size + (size === 1 ? ' ruta' : ' rutor');
    button.addEventListener('click', () => {
      resize(size);
      showResults();
    });
    alternatives.append(button);
  }
}

function showAttribution(words) {
  const box = $('#wiki-links');
  const source = new Set(activeClue?.wikiWords?.split(' '));
  const articles = words.filter(word => source.has(word));
  box.hidden = !articles.length;
  box.replaceChildren();
  if (!articles.length) return;
  box.append('Uppslag på Wiktionary ');
  for (const word of articles) {
    const link = document.createElement('a');
    link.textContent = word.toLowerCase();
    link.href = 'https://sv.wiktionary.org/wiki/' + encodeURIComponent(link.textContent);
    link.referrerPolicy = 'no-referrer';
    box.append(link, ' ');
  }
}

function renderHints(hints, mask) {
  showAttribution(hints.words);
  const count = hints.words.length;
  title.textContent = count === 0 ? 'Inget förslag passar rutorna'
    : count === 1 ? 'Ett förslag' : 'Möjliga svar';
  $('#source').textContent = count
    ? 'Passar ledtråden och ' + (mask.some(Boolean) ? 'dina bokstäver.' : 'ordlängden.')
    : hints.lengths.length ? 'Prova en annan ordlängd.' : 'Kontrollera bokstäverna.';
  showLengths(count ? [] : hints.lengths);
  list.classList.add('picks');
  list.replaceChildren();
  for (const word of hints.words) appendWord(word, mask);
  more.hidden = true;
  lettersOnly.hidden = false;
  $('#more-error').textContent = '';
  results.hidden = false;
  examples.hidden = true;
}

function revealResults() {
  title.focus({preventScroll:true});
  const visibleArea = window.visualViewport?.height || window.innerHeight;
  if (results.getBoundingClientRect().bottom > visibleArea - 16) {
    (list.classList.contains('picks') ? clue : submit).scrollIntoView({block:'start'});
  }
}

async function searchLong(mask, offset) {
  const { longWords } = await import('./long-words.js');
  const words = longWords[mask.length].filter(word => mask.every((c,i) => !c || word[i] === c));
  return { total: words.length, words: words.slice(offset, offset + 12) };
}

async function showResults(offset = 0, onlyLetters = false) {
  const mask = pattern();
  stopSearch();
  notice.textContent = '';
  const request = new AbortController();
  pending = request;
  const context = {
    word_length: mask.length,
    known_letter_count: mask.filter(Boolean).length,
    is_example: isExample
  };
  if (!offset) track('search_submitted', context);
  const started = performance.now();
  const elapsed = () => Math.round(performance.now() - started);
  const timeout = setTimeout(() => request.abort(), 12000);
  results.setAttribute('aria-busy', 'true');
  more.disabled = true;
  submit.disabled = true;
  if (offset) more.textContent = 'Hämtar fler ord…';
  else submitLabel.textContent = 'Söker…';
  try {
    const key = normalizeClue(clue.value);
    let explanation = '';
    if (!offset) {
      activeClue = null;
      if (key && !onlyLetters) {
        const [base, counts] = await Promise.all([
          findClueIndex(key),
          endpoint ? searchClue(key, request.signal).catch(() => null) : null
        ]);
        const found = withCollection(key, base, counts?.size ? new Map([[key, counts]]) : collection);
        if (pending !== request) return;
        if (request.signal.aborted) throw new Error('timeout');
        if (endpoint && !counts) {
          notice.textContent = 'Korsordssvaren kunde inte hämtas. Sökningen fortsätter i lexikonet.';
        }
        if (found) {
          activeClue = found;
          const hints = clueMatches(activeClue.index, key, mask);
          if (hints.known) {
            renderHints(hints, mask);
            track('search_results_viewed', {
              ...context, result_count: hints.words.length, response_time_ms: elapsed()
            });
            revealResults();
            return;
          }
          explanation = 'Ledtråden saknas i lexikonet.';
        } else explanation = 'Det gick inte att läsa alla ledtrådar.';
      }
    }
    const page = mask.length > 10
      ? await searchLong(mask, offset)
      : await search(mask, offset, request.signal);
    if (pending !== request) return;
    if (!offset) {
      showAttribution([]);
      list.replaceChildren();
      list.classList.remove('picks');
      lettersOnly.hidden = true;
      showLengths([]);
      title.textContent = page.total === 0 ? 'Ingen träff' : page.total === 1 ? '1 möjligt ord'
        : page.total.toLocaleString('sv-SE') + ' möjliga ord';
      const source = $('#source');
      if (key) {
        source.textContent = [explanation, page.total ? 'Visar enbart träffar på rutorna.'
          : 'Kontrollera bokstäverna eller längden.'].filter(Boolean).join(' ');
      } else {
        source.textContent = !endpoint && mask.length <= 10 ? 'Sökning i den begränsade testordlistan.'
          : !page.total ? 'Kontrollera bokstäverna eller lämna fler rutor tomma.'
          : page.total > 100 ? 'Fyll i fler bokstäver för att få färre träffar.'
          : 'Grundformer visas först, sedan böjningar.';
      }
    }
    for (const word of page.words) appendWord(word, mask);
    examples.hidden = true;
    results.hidden = false;
    more.hidden = list.children.length >= page.total;
    $('#more-error').textContent = '';
    const counts = { ...context, result_count: page.total, response_time_ms: elapsed() };
    if (offset) {
      track('more_results_viewed', { ...counts, page_number: 1 + offset / 12 });
      const first = list.children[offset];
      if (first) {
        first.tabIndex = -1;
        first.focus({preventScroll:true});
        first.scrollIntoView({block:'nearest'});
      }
    } else {
      track('search_results_viewed', counts);
      revealResults();
    }
  } catch {
    if (pending !== request) return;
    track('search_failed', {
      ...context,
      error_type: request.signal.aborted ? 'timeout' : 'request_failed',
      page_number: 1 + offset / 12,
      response_time_ms: elapsed()
    });
    const message = request.signal.aborted
      ? 'Sökningen tog för lång tid. Försök igen.'
      : 'Det gick inte att hämta ord just nu. Försök igen.';
    (offset ? $('#more-error') : notice).textContent = message;
  } finally {
    clearTimeout(timeout);
    if (pending === request) stopSearch();
  }
}

more.addEventListener('click', () => showResults(list.children.length));
lettersOnly.addEventListener('click', () => showResults(0, true));
$('#credits').hidden = false;
if (!endpoint) {
  $('#personal').hidden = false;
  $('#credits summary').textContent = 'Om ordlistan';
  for (const paragraph of document.querySelectorAll('.online')) paragraph.hidden = true;
}

function updateClue() {
  activeClue = null;
  $('#measure').textContent = clue.value + '\u200b';
  erase.hidden = !clue.value;
  edited();
}

clue.addEventListener('input', updateClue);
clue.addEventListener('keydown', event => {
  if (event.isComposing) return;
  if (event.key === 'Escape') erase.click();
  if (event.key === 'Enter') {
    event.preventDefault();
    form.requestSubmit();
  }
});
clue.addEventListener('beforeinput', event => {
  if (!event.isComposing && event.inputType === 'insertLineBreak') {
    event.preventDefault();
    form.requestSubmit();
  }
});
erase.addEventListener('click', () => {
  clue.value = '';
  updateClue();
  clue.focus();
});
updateClue();
resize(length);

form.addEventListener('submit', event => {
  event.preventDefault();
  notice.textContent = '';
  showResults();
});
$('#reset').addEventListener('click', () => {
  fields.forEach(field => field.value = '');
  clue.value = '';
  updateClue();
  resize(defaultLength);
  track('new_word_started');
  window.scrollTo(0, 0);
});
const fileInput = $('#collection');
function setCollection(next) {
  collection = next;
  $('#forget').hidden = !next;
  $('#file-status').textContent = next
    ? next.size.toLocaleString('sv-SE') + ' ledtrådar i den här fliken.' : '';
  fileInput.value = '';
  updateClue();
  list.replaceChildren();
}
$('#forget').addEventListener('click', () => setCollection(null));
fileInput.addEventListener('change', async () => {
  const file = fileInput.files[0];
  if (!file) return;
  fileInput.disabled = true;
  $('#forget').disabled = true;
  try {
    if (file.size > 8000000) throw new Error('För stor fil');
    setCollection(parseCollection(await file.text()));
  } catch {
    fileInput.value = '';
    $('#file-status').textContent = 'Välj en giltig .jsonl-fil på högst 8 MB.' +
      (collection ? ' Den tidigare filen används fortfarande.' : '');
  } finally {
    fileInput.disabled = false;
    $('#forget').disabled = false;
  }
});

const examplePatterns = { lek: 'S???', stup: '?R??T', kika: 'T??T?' };
for (const button of examples.querySelectorAll('[data-clue]')) {
  button.addEventListener('click', () => {
    clue.value = button.dataset.clue;
    updateClue();
    enterText(0, examplePatterns[clue.value]);
    isExample = true;
    track('example_used');
    showResults();
  });
}
