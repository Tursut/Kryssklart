import { showSocial } from './social.js';
import { readSearch, searchHash, searchHistory, shareSearch } from './links.js';
import { reportDialog } from './report.js';
import { letterCells } from './cells.js';
import { normalizeClue, maxLength } from './match.js';
import { spellingCandidate } from './spelling.js';
import { search, searchClue, endpoint, previewDelay } from './search.js';


const $ = (selector) => document.querySelector(selector);
const tabs = [...document.querySelectorAll('[role=tab]')];
const query = $('#query');
const notice = $('#notice');
const more = $('#showMore');
const defaultLength = 5;
const countLabel = (n) => n + (n === 1 ? ' bokstav' : ' bokstäver');

let mode = 'clue';
let pending = null;
let previewTimer;
const results = { clue: null, letters: null };
// Keep searches available even when a content blocker stops the analytics module.
const statistics = endpoint
  ? import('./metrics.js').then((module) => module.setupStatistics()).catch(() => null)
  : null;

function track(event, properties) {
  statistics?.then((send) => send?.(event, properties)).catch(() => {});
}

track('page_viewed');

const permitted = () => location.origin === 'https://kryssklart.se'
  && location.pathname === '/' && !navigator.globalPrivacyControl
  && !['1', 'yes'].includes(navigator.doNotTrack) && window.doNotTrack !== '1';
let observations, observationReady;
if (permitted()) {
  observationReady = import('./observations.js').then(({ observeSearches, sendObservation }) => {
    observations = observeSearches(permitted, sendObservation);
  }).catch(() => {});
  window.addEventListener('pagehide', () => observations?.cancel());
}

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
  observations?.cancel();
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
    links.write(results[mode]?.hash || '', mode, { draft: !results[mode] });
    render();
    suggestClue();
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

const recentCalls = [];
function recordLookup() {
  recentCalls.push(performance.now());
  if (recentCalls.length > 48) recentCalls.shift();
}
function schedulePreview() {
  // Previews skip Mixpanel. A displayed result can still settle in observations.js.
  clearTimeout(previewTimer);
  previewTimer = setTimeout(() => runSearch('preview'), previewDelay(recentCalls, performance.now()));
}
function editLetters() {
  observations?.cancel();
  stopSearch();
  results.letters = null;
  links.write('', mode, { draft: true });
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
  if (pending) {
    pending.explicit = true;
    pending.focusTotal = true;
    return;
  }
  if (results.letters) {
    confirmResult('form');
    $('#total').focus();
    return;
  }
  runSearch('form');
};

const ruler = document.createElement('span');
ruler.style.cssText = 'position:fixed;visibility:hidden;white-space:pre;left:0;top:0';
document.body.append(ruler);
function fitClue() {
  const width = query.offsetWidth;
  if (!width) return;
  const style = getComputedStyle(query);
  ruler.style.font = style.fontWeight + ' 20px ' + style.fontFamily;
  ruler.style.letterSpacing = style.letterSpacing;
  ruler.textContent = query.value || '';
  const fits = pad => ruler.getBoundingClientRect().width <= width - pad - 3;
  const pad = fits(30) ? 30 : 0;
  let size = 20;
  while (!fits(pad) && size > 16) ruler.style.fontSize = --size + 'px';
  query.style.paddingLeft = pad + 'px';
  query.style.fontSize = size + 'px';
  query.style.height = fits(pad) ? '24px' : '48px';
  ruler.textContent = '';
}
new ResizeObserver(fitClue).observe($('.field'));
document.fonts.ready.then(fitClue);
function suggestClue() {
  if (mode === 'clue' && !results.clue && normalizeClue(query.value).length >= 2) schedulePreview();
}
function editClue() {
  observations?.cancel();
  stopSearch();
  results.clue = null;
  links.write('', mode, { draft: true });
  $('#clear').hidden = !query.value;
  fitClue();
  render();
}
query.oninput = (e) => {
  if (!e.isComposing) {
    const value = query.value.replace(/[\r\n]+/g, ' '),
      upper = value.toLocaleUpperCase('sv-SE');
    if (query.value !== upper) {
      const offset = (i) => value.slice(0, i).toLocaleUpperCase('sv-SE').length;
      const start = offset(query.selectionStart),
        end = offset(query.selectionEnd);
      query.value = upper;
      query.setSelectionRange(start, end);
    }
  }
  if (!e.isComposing && normalizeClue(query.value) &&
      (pending?.key === normalizeClue(query.value) || results.clue?.key === normalizeClue(query.value))) {
    fitClue();
    return;
  }
  editClue();
  if (!e.isComposing) suggestClue();
};
query.onkeydown = (e) => {
  if (e.isComposing) return;
  if (e.key === 'Enter') {
    e.preventDefault();
    submitClue(query.value, 'form');
  }
  if (e.key === 'Escape') $('#clear').click();
};
$('#clear').onclick = () => {
  query.value = '';
  editClue();
  query.focus();
};
function confirmResult(method) {
  observations?.commit(method);
  if (results[mode]) links.write(results[mode].hash, mode);
}
function submitClue(value, source) {
  if (source === 'answer') confirmResult();
  const switching = mode !== 'clue';
  choose('clue', false);
  const key = normalizeClue(value);
  if (!switching && key && (pending?.key === key || results.clue?.key === key)) {
    if (pending) pending.explicit = true;
    confirmResult('form');
    pending?.finish?.();
    return;
  }
  startClueSearch(value, source);
}
function startClueSearch(value, source, verifiedPage) {
  query.value = value.trim().toLocaleUpperCase('sv-SE');
  editClue();
  if (!normalizeClue(query.value)) {
    query.focus();
    return;
  }
  query.blur();
  window.scrollTo(0, 0);
  runSearch(source, 0, verifiedPage);
}
$('#clueForm').onsubmit = (e) => {
  e.preventDefault();
  submitClue(query.value, 'form');
};
function resetSearch(nextMode) {
  confirmResult();
  choose(nextMode, false);
  pattern.resize(defaultLength, true);
  results.letters = null;
  updateLengths();
  query.value = '';
  editClue();
}
$('#home')?.addEventListener('click', event => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  resetSearch('clue');
  window.scrollTo(0, 0);
});
$('#reset').onclick = (event) => {
  resetSearch(mode);
  track('new_word_started');
  // WebKit can report a tap as a mouse click. Keyboard clicks have detail 0.
  const tapped = event.pointerType === 'touch' ||
    (event.detail > 0 && matchMedia('(pointer: coarse)').matches);
  if (tapped) event.currentTarget.focus({ preventScroll: true });
  else if (mode === 'letters') pattern.focus();
  else query.focus();
};

const placeholderExamples = ['går utan ben', 'kan vara sur', 'har tänder', 'kan man slå', 'kan vara blå'];
const singleWords = ['PIPPI', 'SKUM', 'BÄR', 'VIND'];
const phraseExamples = ['HAR BLAD', 'SLÅ DANK', 'PRATA STRUNT', 'GÅR PÅ VATTEN', 'SLÅ TILL'];
const letterExamples = ['B?K', '?ÅT', 'ÄP?LE', 'S?L', '?OK', 'M?T', '?ÖK', 'B?T',
  'D?G', '?US', 'B?L', 'L?S', '?ST', 'R?S', 'T?K'];

function draw(pool, count, previous) {
  const available = pool.filter((word) => !previous.includes(word));
  return Array.from({ length: count }, () => {
    const index = Math.floor(Math.random() * available.length);
    return available.splice(index, 1)[0];
  });
}

let clueButtons = [];
let placeholder;
function shuffleClues() {
  [placeholder] = draw(placeholderExamples, 1, [placeholder]);
  query.placeholder = 'T.ex. ' + placeholder;
  clueButtons = [...draw(singleWords, 1, clueButtons), ...draw(phraseExamples, 2, clueButtons)];
}
shuffleClues();

function examples(shuffle = false) {
  const letters = mode === 'letters';
  const samples = $('#intro .samples');
  if (shuffle && !letters) shuffleClues();
  let choices = clueButtons;
  if (letters) {
    const current = [...samples.children].map((item) => item.textContent);
    choices = shuffle ? draw(letterExamples, 3, current) : letterExamples.slice(0, 3);
  }
  $('#intro p').textContent = letters ? 'Prova ett mönster' : 'Prova en ledtråd';
  samples.replaceChildren();
  for (const value of choices) {
    samples.append(button(value, () => useExample(mode, value)));
  }
}

function useExample(next, value) {
  if (Date.now() < retryAt) {
    window.scrollTo(0, 0);
    return showPause(notice);
  }
  track('example_used');
  choose(next, false);
  if (next === 'clue') return startClueSearch(value, 'example');
  window.scrollTo(0, 0);
  pattern.set(value);
  updateLengths();
  runSearch('example');
}

for (const example of document.querySelectorAll('.search-help button')) {
  example.onclick = () => useExample(example.dataset.example, example.value);
  example.hidden = false;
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

const updateReport = reportDialog($('#report'), $('#reportDialog'));

const links = searchHistory(restoreSearch);
$('.back-to-search').onclick = event => {
  event.preventDefault();
  tabs[mode === 'letters' ? 1 : 0].focus({ preventScroll: true });
  window.scrollTo(0, 0);
};
const share = $('#share');
let statusTimer;
function clearShareStatus() {
  clearTimeout(statusTimer);
  $('#shareStatus').textContent = '';
  $('#shareLink').hidden = true;
  $('#shareLink').value = '';
}
if (share && links.onlinePage) {
  share.hidden = false;
  share.onclick = async () => {
    const result = results[mode];
    if (!result) return;
    clearShareStatus();
    const props = { search_mode: mode };
    const url = location.origin + location.pathname + result.hash + '&via=share';
    track('share_clicked', props);
    const outcome = await shareSearch(url, navigator);
    if (outcome === 'copied') track('share_link_copied', props);
    if (result !== results[mode]) return;
    if (outcome === 'copied') {
      $('#shareStatus').textContent = 'Länken har kopierats';
      statusTimer = setTimeout(clearShareStatus, 3000);
    } else if (outcome === 'manual') {
      const field = $('#shareLink');
      field.hidden = false;
      field.value = url;
      field.select();
      $('#shareStatus').textContent = 'Kopiera länken här';
    }
  };
}

function restoreSearch(link, historyMode) {
  observations?.cancel();
  stopSearch();
  choose(link?.mode || (historyMode === 'letters' ? 'letters' : 'clue'), false);
  results[mode] = null;
  if (mode === 'letters') {
    if (link) pattern.set(link.value);
    else pattern.resize(defaultLength, true);
    updateLengths();
  } else {
    query.value = link?.value || '';
    $('#clear').hidden = !query.value;
    fitClue();
  }
  render();
  if (link) runSearch(historyMode ? 'history' : link.source);
}

let spellingCheck;
async function offerSpelling(result, slot) {
  const key = spellingCandidate(result.key);
  if (!key) return;
  if (result.correction === null) return;
  if (!result.correction) {
    // Leave room for deliberate searches. Verification never records a search event.
    if (Date.now() < retryAt || previewDelay(recentCalls, performance.now()) > 450) return;
    const check = new AbortController();
    spellingCheck = check;
    try {
      recordLookup();
      const page = await searchClue(key, check.signal);
      if (check.signal.aborted || !slot.isConnected) return;
      result.correction = page.total ? page : null;
    } catch (error) {
      if (!check.signal.aborted && error.retrySeconds) retryAt = Date.now() + error.retrySeconds * 1000;
      return;
    } finally {
      if (spellingCheck === check) spellingCheck = null;
    }
  }
  if (!result.correction) return;
  const choice = button('Menade du ', () => {
    confirmResult();
    startClueSearch(key, 'form', result.correction);
  });
  const spelling = document.createElement('strong');
  spelling.textContent = key.toLocaleUpperCase('sv-SE');
  choice.append(spelling, '?');
  slot.append(choice);
}

function showNoMatches(letters) {
  const empty = document.createElement('div');
  empty.className = 'empty';
  empty.tabIndex = -1;
  $('#groups').append(empty);
  if (letters) {
    empty.textContent = pattern.values().some(Boolean)
      ? 'Inget ord passar. Kontrollera antalet rutor eller prova att ändra en bokstav.'
      : 'Inget ord passar. Kontrollera antalet rutor.';
    return;
  }

  empty.textContent = 'Ingen träff på ledtråden.';
  const slot = document.createElement('div');
  slot.className = 'spelling';
  slot.setAttribute('aria-live', 'polite');
  empty.append(slot);
  offerSpelling(results.clue, slot);
  const switchMode = button('Sök med bokstäver', () => {
    confirmResult();
    choose('letters');
    $('#t1').focus();
  });
  switchMode.className = 'switchMode';
  empty.append(switchMode);
}

function render(animate = false) {
  if (share) clearShareStatus();
  const result = results[mode];
  const letters = mode === 'letters';
  notice.textContent = result?.warning || '';
  $('#pageError').textContent = '';
  $('#answers').hidden = !result;
  const intro = $('#intro');
  const hide = !!result || !!pending || (!letters && !!query.value);
  if (!hide) {
    intro.hidden = false;
    examples();
    void intro.offsetHeight;
  }
  intro.inert = hide;
  if (hide && !intro.hidden) {
    Promise.allSettled(intro.getAnimations().map(a => a.finished)).then(() => {
      if (intro.inert) intro.hidden = true;
    });
  }
  const words = result?.words ?? [];
  $('#answerHint')?.toggleAttribute('hidden', !words.length);
  updateReport(words, mode, letters ? pattern.values().map(c => c || '?').join('') : result?.key);
  showAttribution(words);
  $('#clueStatus').textContent = !letters && result ? result.total.toLocaleString('sv-SE') + ' svar' : '';
  if (!result) {
    $('#groups').replaceChildren();
    return;
  }
  $('#total').hidden = !letters;
  if (letters) $('#total').textContent = result.total.toLocaleString('sv-SE') + ' ord';
  const limit = letters && !pattern.values().some(Boolean) ? 24 : 120;
  more.hidden = words.length >= Math.min(result.total, limit);
  if (words.length >= limit && result.total > limit) {
    $('#pageError').textContent = letters
      ? 'Det finns fler ord. Fyll i ytterligare en bokstav för att begränsa sökningen.'
      : 'Det finns fler svar. Prova en mer specifik ledtråd.';
  }
  showGroups(words, animate);
  if (!words.length) showNoMatches(letters);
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
function stopSearch() {
  spellingCheck?.abort();
  spellingCheck = null;
  finishSearch();
}
function finishSearch() {
  clearTimeout(previewTimer);
  clearTimeout(pending?.loading);
  pending?.finish?.();
  pending?.abort();
  pending = null;
  more.disabled = false;
  more.textContent = 'Visa fler ord';
  $('#answers').removeAttribute('aria-busy');
}

let retryAt = 0;
function showPause(target) {
  const seconds = Math.ceil((retryAt - Date.now()) / 1000);
  const wait = seconds >= 120 ? Math.ceil(seconds / 60) + ' minuter'
    : seconds === 1 ? '1 sekund' : seconds + ' sekunder';
  target.textContent = 'Många sökningar från samma nätverk. Försök igen om ' + wait + '.';
}

async function runSearch(source, offset = 0, verifiedPage) {
  if (offset) confirmResult();
  else observations?.cancel();
  if (Date.now() < retryAt) {
    showPause(offset ? $('#pageError') : notice);
    return;
  }
  stopSearch();
  const fromLink = source === 'deeplink' || source === 'shared_link';
  const request = new AbortController();
  pending = request;
  const letters = mode === 'letters';
  if (!letters) request.key = normalizeClue(query.value);
  const cells = letters ? pattern.values() : [];
  const previous = results[mode];
  const hash = searchHash(mode, letters ? cells : query.value);
  const context = {
    search_mode: mode,
    search_source: source,
    word_length: cells.length,
    known_letter_count: cells.filter(Boolean).length,
    is_example: source === 'example'
  };
  const measure = (event, props = {}) => {
    if (source !== 'history' && (source !== 'preview' || offset)) track(event, { ...context, ...props });
  };
  if (!offset) {
    if (fromLink) track('search_link_opened', context);
    else measure('search_submitted');
    results[mode] = null;
    render();
    request.loading = setTimeout(() => {
      if (pending === request) notice.textContent = 'Söker…';
    }, 600);
  } else {
    $('#pageError').textContent = '';
    more.disabled = true;
    more.textContent = 'Hämtar fler ord…';
  }
  $('#answers').setAttribute('aria-busy', 'true');
  const started = performance.now();
  const elapsed = () => Math.round(performance.now() - started);
  const eligible = !offset && source !== 'history' && permitted();
  const observe = (outcome, total, ms) => {
    if (!eligible) return;
    const event = {
      kind: context.search_mode,
      term: outcome === 'ok' ? (letters ? cells.map(c => c || '?').join('') : request.key) : null,
      method: !fromLink && request.explicit ? 'form' : source,
      outcome, matches: total, elapsed_ms: ms
    };
    // A link can resolve before the optional statistics module has loaded.
    if (fromLink && !observations) {
      observationReady?.then(() => observations?.complete(event));
    } else observations?.complete(event);
  };
  let timeout;
  try {
    if (!navigator.onLine) throw new Error('offline');
    if (!verifiedPage) recordLookup();
    const task = verifiedPage ?? (letters
      ? search(cells, offset, request.signal)
      : searchClue(request.key, request.signal, offset));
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
    const responseMs = elapsed();
    if (offset) {
      page.words = previous.words.concat(page.words);
      if (!letters) page.wikiWords = [previous.wikiWords, page.wikiWords].join(' ');
    }
    clearTimeout(request.loading);
    if (!letters && !offset && !page.total && source === 'preview') {
      notice.textContent = '';
      await new Promise(resolve => {
        const id = setTimeout(resolve, 450);
        request.finish = () => { clearTimeout(id); resolve(); };
      });
      if (pending !== request) return;
    }
    results[mode] = { ...page, source, key: request.key, hash };
    if (!offset) links.write(hash, mode, {
      draft: source === 'preview' && !request.explicit,
      restore: fromLink || source === 'history'
    });
    $('#answers').classList.toggle('fresh', !offset);
    render();
    observe('ok', page.total, responseMs);
    const stats = { result_count: page.total, response_time_ms: elapsed() };
    if (offset) {
      measure('more_results_viewed', { ...stats, page_number: 1 + offset / 12 });
      const first = $('#groups').querySelectorAll('button')[offset];
      first?.focus({ preventScroll: true });
      first?.scrollIntoView({ block: 'nearest' });
    } else {
      if (!fromLink) measure('search_results_viewed', stats);
      if (source !== 'preview' || request.focusTotal) {
        const target = letters ? $('#total') : $('#groups .word, #groups .empty');
        target.focus({ preventScroll: true });
        if (target.getBoundingClientRect().bottom > innerHeight - 65)
          target.scrollIntoView({ block: 'center' });
      }
    }
  } catch (error) {
    if (pending !== request) return;
    observe(error.retrySeconds ? 'limited' : request.signal.aborted ? 'timeout' : 'error', null, elapsed());
    if (error.retrySeconds) {
      retryAt = Date.now() + error.retrySeconds * 1000;
      const target = offset ? $('#pageError') : notice;
      showPause(target);
      setTimeout(() => {
        if (Date.now() >= retryAt && target.textContent.startsWith('Många sökningar')) {
          target.textContent = 'Nu kan du söka igen.';
        }
      }, error.retrySeconds * 1000);
      return;
    }
    measure('search_failed', {
      page_number: 1 + offset / 12,
      response_time_ms: elapsed(),
      error_type: request.signal.aborted ? 'timeout' : 'request_failed'
    });
    (offset ? $('#pageError') : notice).textContent = request.signal.aborted
      ? 'Sökningen tog för lång tid. Försök igen.'
      : !navigator.onLine ? 'Du är offline. Anslut till internet för att söka.'
      : 'Det gick inte att hämta svar just nu. Försök igen.';
  } finally {
    clearTimeout(request.loading);
    clearTimeout(timeout);
    if (pending === request) finishSearch();
  }
}
more.onclick = () => runSearch(results[mode].source, results[mode].words.length);

initLengths();
pattern.resize(defaultLength);
updateLengths();
const initialLink = links.onlinePage && readSearch(location.hash);
if (initialLink) restoreSearch(initialLink, history.state?.mode);
else render();

showSocial();
