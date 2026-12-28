import { parseCollection, withCollection } from './collection.js';
import { findClueIndex } from './clues.js';
import { letterCells } from './cells.js';
import { normalizeClue, rankedAnswers, maxLength } from './match.js';
import { search, searchClue, endpoint } from './search.js';

const $ = (selector) => document.querySelector(selector);
const tabs = [...document.querySelectorAll('[role=tab]')];
const query = $('#query');
const notice = $('#notice');
const more = $('#showMore');
const defaultLength = 5;
const countLabel = (n) => n + (n === 1 ? ' bokstav' : ' bokstäver');
let collection = null;
let mode = 'clue';
let pending = null;
let previewTimer;
const results = { clue: null, letters: null };
// Keep searches available even when a content blocker stops the analytics module.
const statistics = endpoint
  ? import('./metrics.js').then((module) => module.setupStatistics()).catch(() => null)
  : null;

function track(event, properties) {
  if (collection) return;
  statistics?.then((send) => send?.(event, properties)).catch(() => {});
}

track('page_viewed');

const pattern = letterCells($('#pattern'), {
  flexible: true,
  onChange: editLetters,
  onInvalid: () => {
    notice.textContent = 'Använd A–Ö och ? för tomma rutor. Högst 21 rutor ryms.';
  },
  onSubmit: () => $('#letterForm').requestSubmit()
});
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const sun = $('.sun');
const gestures = ['blink', 'rays', 'tilt', 'smile'];
let sunTimer;
let lastGesture;
let lastPeek = -Infinity;
const tricks = ['spin', 'cool', 'sneeze', 'peekaboo', 'nova', 'melt'];
let remaining = [];
let taps = [];

function playSun() {
  if (document.hidden || reducedMotion.matches || sun.dataset.trick === 'sulk') return;
  const now = performance.now();
  taps = taps.filter(time => now - time <= 1500);
  taps.push(now);
  if (taps.length === 5) {
    taps = [];
    sun.dataset.trick = 'sulk';
  } else {
    if (sun.dataset.trick) return;
    if (!remaining.length) remaining = [...tricks];
    const index = Math.floor(Math.random() * remaining.length);
    sun.dataset.trick = remaining.splice(index, 1)[0];
  }

  delete sun.dataset.motion;
  sun.classList.remove('animate');
  const trick = sun.dataset.trick;
  const animations = sun.getAnimations({ subtree: true });
  Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
    if (sun.dataset.trick === trick) delete sun.dataset.trick;
  });
}
$('.sun-button').addEventListener('click', playSun);


function moveSun() {
  if (sun.dataset.trick) return;
  const rect = sun.getBoundingClientRect();
  if (rect.top < 0 || rect.bottom > innerHeight || performance.now() - lastPeek < 2000) return;
  const choices = gestures.filter(gesture => gesture !== lastGesture);
  lastGesture = choices[Math.floor(Math.random() * choices.length)];
  sun.dataset.motion = lastGesture;
}

function scheduleSun() {
  clearInterval(sunTimer);
  if (document.hidden || reducedMotion.matches) {
    taps = [];
    delete sun.dataset.trick;
    delete sun.dataset.motion;
    sun.classList.remove('animate');
    return;
  }
  sunTimer = setInterval(moveSun, 30_000);
}
document.addEventListener('visibilitychange', scheduleSun);
reducedMotion.addEventListener('change', scheduleSun);
scheduleSun();

function animateOnce(element) {
  if (reducedMotion.matches || document.hidden) return;
  if (element === sun) {
    if (sun.getAnimations({ subtree: true }).length) return;
    delete sun.dataset.motion;
    lastPeek = performance.now();
  }
  element.classList.add('animate');
}
for (const element of [sun, $('#shuffle svg')]) {
  const stop = (event) => {
    if (event.target === element) element.classList.remove('animate');
  };
  element.onanimationend = element.onanimationcancel = stop;
}

function choose(next, manual = true) {
  if (mode === next) return;
  stopSearch();
  mode = next;
  tabs.forEach((tab) => {
    const active = tab.dataset.mode === mode;
    tab.setAttribute('aria-selected', active);
    tab.tabIndex = active ? 0 : -1;
    document.getElementById(tab.getAttribute('aria-controls')).hidden = !active;
  });
  if (manual) {
    animateOnce(sun);
    track('search_mode_changed', { search_mode: mode });
    render();
    if (mode === 'letters' && !results.letters && pattern.values().some(Boolean)) schedulePreview();
  }
}
tabs.forEach((tab, i) => {
  tab.dataset.mode = i ? 'letters' : 'clue';
  tab.onclick = () => choose(tab.dataset.mode);
  tab.onkeydown = (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const target = tabs[e.key === 'Home' ? 0 : e.key === 'End' ? 1 : 1 - i];
    choose(target.dataset.mode);
    target.focus();
  };
});

function button(label, action) {
  const element = document.createElement('button');
  element.type = 'button';
  element.textContent = label;
  element.onclick = action;
  return element;
}

function initLengths() {
  for (let n = 1; n <= maxLength; n++) {
    const choice = button(n, () => {
      pattern.resize(n);
      editLetters();
      pattern.focus();
    });
    choice.setAttribute('aria-label', n + (n === 1 ? ' ruta' : ' rutor'));
    choice.dataset.length = n;
    $(n < 10 ? '#quick' : '#extra').append(choice);
  }
  const expand = button('', () => updateLengths($('#extra').hidden));
  expand.id = 'expand';
  expand.setAttribute('aria-controls', 'extra');
  $('#quick').append(expand);
}
function updateLengths(expanded = false) {
  const values = pattern.values(),
    n = values.length;
  $('#extra').hidden = !expanded;
  $('#clean').hidden = !values.some(Boolean);
  for (const choice of document.querySelectorAll('[data-length]')) {
    choice.setAttribute('aria-pressed', Number(choice.dataset.length) === n);
  }
  const expand = $('#expand');
  expand.setAttribute('aria-expanded', expanded);
  expand.setAttribute('aria-pressed', n > 9);
  expand.setAttribute('aria-label', (n > 9 ? n + ' rutor. ' : '') + 'Fler rutor, 10 till 21');
  expand.textContent = n > 9 ? n : '10+';
}

function schedulePreview() {
  // Only a settled pattern is sent. Previews never emit analytics.
  previewTimer = setTimeout(() => runSearch('preview'), 450);
}
function editLetters() {
  stopSearch();
  results.letters = null;
  updateLengths();
  render();
  if (pattern.values().some(Boolean)) schedulePreview();
}
$('#clean').onclick = () => {
  pattern.resize(pattern.values().length, true);
  editLetters();
  pattern.focus();
};
$('#letterForm').onsubmit = (e) => {
  e.preventDefault();
  document.activeElement.blur();
  runSearch('form');
};

function editClue() {
  stopSearch();
  results.clue = null;
  $('#clear').hidden = !query.value;
  render();
}
query.oninput = (e) => {
  if (!e.isComposing) {
    const value = query.value,
      upper = value.toLocaleUpperCase('sv-SE');
    if (value !== upper) {
      const offset = (i) => value.slice(0, i).toLocaleUpperCase('sv-SE').length;
      const start = offset(query.selectionStart),
        end = offset(query.selectionEnd);
      query.value = upper;
      query.setSelectionRange(start, end);
    }
  }
  editClue();
};
query.onkeydown = (e) => {
  if (e.key === 'Escape') $('#clear').click();
};
$('#clear').onclick = () => {
  query.value = '';
  editClue();
  query.focus();
};
function submitClue(value, source) {
  choose('clue', false);
  query.value = value.trim().toLocaleUpperCase('sv-SE');
  editClue();
  if (!normalizeClue(query.value)) {
    query.focus();
    return;
  }
  query.blur();
  window.scrollTo(0, 0);
  runSearch(source);
}
$('#clueForm').onsubmit = (e) => {
  e.preventDefault();
  submitClue(query.value, 'form');
};
$('#reset').onclick = () => {
  pattern.resize(defaultLength, true);
  results.letters = null;
  updateLengths();
  query.value = '';
  editClue();
  track('new_word_started');
  window.scrollTo(0, 0);
  if (mode === 'letters') pattern.focus();
  else query.focus();
};

const singleWords = ['SNABB', 'GLAD', 'VACKER', 'KLOK', 'LUGN', 'VILA'];
const phraseExamples = ['STÖRANDE LJUD', 'INTE RAK', 'BRIST PÅ ORDNING', 'GÖRA NARR AV',
  'BEGE SIG', 'NÅ MÅLET', 'PÅ MOMANGEN'];
const letterExamples = ['B?K', '?ÅT', 'ÄP?LE', 'S?L', '?OK', 'M?T', '?ÖK', 'B?T',
  'D?G', '?US', 'B?L', 'L?S', '?ST', 'R?S', 'T?K'];

function examples(shuffle = false) {
  const letters = mode === 'letters';
  const samples = $('.samples');
  const current = [...samples.children].map((item) => item.textContent);
  function draw(pool, count) {
    if (!shuffle) return pool.slice(0, count);
    const available = pool.filter((word) => !current.includes(word));
    return Array.from({ length: count }, () => {
      const index = Math.floor(Math.random() * available.length);
      return available.splice(index, 1)[0];
    });
  }
  const choices = letters ? draw(letterExamples, 3) : [...draw(singleWords, 1), ...draw(phraseExamples, 2)];
  $('#intro p').textContent = letters ? 'Prova ett mönster' : 'Prova en ledtråd';
  samples.replaceChildren();
  for (const value of choices) {
    samples.append(
      button(value, () => {
        track('example_used');
        if (!letters) return submitClue(value, 'example');
        pattern.set(value);
        updateLengths();
        runSearch('example');
      })
    );
  }
}
$('#shuffle').onclick = () => {
  examples(true);
  animateOnce($('#shuffle svg'));
};

function showGroups(items, animate) {
  const groups = $('#groups');
  groups.replaceChildren();
  let length = 0,
    row;
  for (const word of items) {
    if (length !== word.length) {
      length = word.length;
      const section = document.createElement('section');
      section.className = 'set';
      const title = document.createElement(mode === 'letters' ? 'h3' : 'h2');
      title.textContent = countLabel(length);
      row = document.createElement('div');
      row.className = 'items';
      section.append(title, row);
      groups.append(section);
    }
    const answer = button(word, () => submitClue(word, 'answer'));
    answer.className = 'word';
    if (animate) {
      answer.classList.add('rise');
      answer.style.setProperty('--delay', Math.min(8, row.childElementCount) * 24 + 'ms');
    }
    answer.setAttribute('aria-label', word + ' – sök som ledtråd');
    row.append(answer);
  }
}

function render(animate = false) {
  const result = results[mode];
  const letters = mode === 'letters';
  notice.textContent = result?.warning || '';
  $('#pageError').textContent = '';
  $('#answers').hidden = !result;
  $('#intro').hidden = !!result || !!pending || (!letters && !!query.value);
  if (!$('#intro').hidden) examples();
  const words = result?.words ?? [];
  showAttribution(words);
  $('#clueStatus').textContent = !letters && result ? words.length.toLocaleString('sv-SE') + ' svar' : '';
  if (!result) {
    $('#groups').replaceChildren();
    return;
  }
  $('#total').hidden = !letters;
  if (letters) $('#total').textContent = result.total.toLocaleString('sv-SE') + ' ord';
  more.hidden = !letters || words.length >= result.total;
  showGroups(words, animate);
  if (!words.length) {
    const empty = document.createElement('p');
    empty.className = 'empty';
    empty.tabIndex = -1;
    empty.textContent = letters
      ? 'Inget ord passar. Prova att lämna fler rutor tomma.'
      : 'Ingen träff på ledtråden. Prova en annan formulering eller sök på bokstäver.';
    $('#groups').append(empty);
  }
}
function showAttribution(words) {
  const box = $('#wiki-links');
  const source = new Set(results[mode]?.wikiWords?.split(' '));
  const articles = words.filter((word) => source.has(word));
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
async function searchLong(mask, offset) {
  const { longWords } = await import('./long-words.js');
  const words = longWords[mask.length].filter((word) => mask.every((c, i) => !c || word[i] === c));
  return { total: words.length, words: words.slice(offset, offset + 12) };
}

async function lookupClue(key, signal) {
  const [base, counts] = await Promise.all([
    findClueIndex(key).catch(() => null),
    endpoint ? searchClue(key, signal).catch(() => null) : null
  ]);
  if (!base && !counts?.size && !collection?.has(key)) throw new Error('Lookup unavailable');
  const data = withCollection(key, base, counts?.size ? new Map([[key, counts]]) : collection);
  const words = rankedAnswers(data, key);
  const warning =
    endpoint && !counts
      ? 'Korsordssvaren kunde inte hämtas. Visar bara träffar i lexikonet.'
      : !base
        ? 'Alla lexikon kunde inte läsas. Visar tillgängliga svar.'
        : '';
  return { words, total: words.length, warning, wikiWords: data?.wikiWords };
}

function stopSearch() {
  clearTimeout(previewTimer);
  pending?.abort();
  pending = null;
  more.disabled = false;
  more.textContent = 'Visa fler ord';
  $('#answers').removeAttribute('aria-busy');
}

async function runSearch(source, offset = 0) {
  stopSearch();
  const request = new AbortController();
  pending = request;
  const letters = mode === 'letters';
  const cells = letters ? pattern.values() : [];
  const previous = results[mode];
  const context = {
    search_mode: mode,
    search_source: source,
    word_length: cells.length,
    known_letter_count: cells.filter(Boolean).length,
    is_example: source === 'example'
  };
  const measure = (event, props = {}) => {
    if (source !== 'preview' || offset) track(event, { ...context, ...props });
  };
  if (!offset) {
    measure('search_submitted');
    results[mode] = null;
    render();
    notice.textContent = 'Söker…';
  } else {
    $('#pageError').textContent = '';
    more.disabled = true;
    more.textContent = 'Hämtar fler ord…';
  }
  $('#answers').setAttribute('aria-busy', 'true');
  const started = performance.now();
  const elapsed = () => Math.round(performance.now() - started);
  let timeout;
  try {
    const task = !letters
      ? lookupClue(normalizeClue(query.value), request.signal)
      : cells.length > 10
        ? searchLong(cells, offset)
        : search(cells, offset, request.signal);
    const page = await Promise.race([
      task,
      new Promise((_, reject) => {
        timeout = setTimeout(() => {
          request.abort();
          reject(new Error('timeout'));
        }, 12000);
      })
    ]);
    if (pending !== request) return;
    if (offset) page.words = previous.words.concat(page.words);
    if (letters && !endpoint && cells.length <= 10) page.warning = 'Sökning i den begränsade testordlistan.';
    results[mode] = { ...page, source };
    render(!offset && source !== 'preview');
    const stats = { result_count: page.total, response_time_ms: elapsed() };
    if (offset) {
      measure('more_results_viewed', { ...stats, page_number: 1 + offset / 12 });
      const first = $('#groups').querySelectorAll('button')[offset];
      first?.focus({ preventScroll: true });
      first?.scrollIntoView({ block: 'nearest' });
    } else {
      measure('search_results_viewed', stats);
      if (source !== 'preview') {
        const target = letters ? $('#total') : $('#groups .word, #groups .empty');
        target.focus({ preventScroll: true });
        if (target.getBoundingClientRect().bottom > innerHeight - 65)
          target.scrollIntoView({ block: 'center' });
      }
    }
  } catch {
    if (pending !== request) return;
    measure('search_failed', {
      page_number: 1 + offset / 12,
      response_time_ms: elapsed(),
      error_type: request.signal.aborted ? 'timeout' : 'request_failed'
    });
    (offset ? $('#pageError') : notice).textContent = request.signal.aborted
      ? 'Sökningen tog för lång tid. Försök igen.'
      : 'Det gick inte att hämta svar just nu. Försök igen.';
  } finally {
    clearTimeout(timeout);
    if (pending === request) stopSearch();
  }
}
more.onclick = () => runSearch(results.letters.source, results.letters.words.length);
$('#personal').hidden = Boolean(endpoint);
const fileInput = $('#collection');
function setCollection(next) {
  collection = next;
  $('#forget').hidden = !next;
  $('#file-status').textContent = next
    ? next.size.toLocaleString('sv-SE') + ' ledtrådar i den här fliken.'
    : '';
  fileInput.value = '';
  editClue();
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
    $('#file-status').textContent =
      'Välj en giltig .jsonl-fil på högst 8 MB.' +
      (collection ? ' Den tidigare filen används fortfarande.' : '');
  } finally {
    fileInput.disabled = false;
    $('#forget').disabled = false;
  }
});

initLengths();
pattern.resize(defaultLength);
updateLengths();
render();
