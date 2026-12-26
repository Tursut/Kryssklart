import { parsePattern, match, maxLength } from './match.js';
import { words } from './words.js';

const $ = selector => document.querySelector(selector);
const form = $('form');
const lengths = $('#lengths');
const letters = $('#letters');
const results = $('#results');
const example = $('#example');
const notice = $('#notice');
const fields = [];
const defaultLength = 5;
let length = defaultLength;

function pattern() {
  return fields.slice(0, length).map(field => field.value);
}

function edited() {
  notice.textContent = '';
  results.hidden = true;
  example.hidden = pattern().some(Boolean);
}

function resize(n) {
  length = n;
  lengths.children[n-1].firstElementChild.checked = true;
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
    notice.textContent = 'Använd A–Ö och ? för tomma rutor. Högst tio rutor ryms.';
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
  lengths.append(label);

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
resize(length);

function showResults() {
  const mask = pattern();
  const hits = match(words, mask);
  const title = $('#count');
  const list = $('ul');
  const more = $('#more');
  title.textContent = hits.length === 0 ? 'Ingen träff' : hits.length === 1 ? '1 möjligt ord' : hits.length + ' möjliga ord';
  $('#source').textContent = hits.length
    ? 'Träffar i den begränsade testordlistan.'
    : 'Kontrollera bokstäverna eller lämna fler rutor tomma. Ordet kan också saknas i testordlistan.';
  list.replaceChildren();
  let shown = 0;
  function showNext() {
    const next = hits.slice(shown, shown + 12);
    for (const word of next) {
      const row = document.createElement('li');
      row.setAttribute('aria-label', word);
      for (const [i, char] of Array.from(word).entries()) {
        const part = document.createElement(mask[i] ? 'mark' : 'span');
        part.textContent = char;
        part.setAttribute('aria-hidden', 'true');
        row.append(part);
      }
      list.append(row);
    }
    shown += next.length;
    more.hidden = shown === hits.length;
  }
  showNext();
  more.onclick = () => {
    const start = shown;
    showNext();
    const first = list.children[start];
    first.tabIndex = -1;
    first.focus({preventScroll:true});
    first.scrollIntoView({block:'nearest'});
  };
  example.hidden = true;
  results.hidden = false;
  title.focus({preventScroll:true});
  const visibleArea = window.visualViewport?.height || window.innerHeight;
  if (results.getBoundingClientRect().bottom > visibleArea - 16) {
    $('.search').scrollIntoView({block: 'start'});
  }
}

form.addEventListener('submit', event => {
  event.preventDefault();
  notice.textContent = '';
  showResults();
});
$('#reset').addEventListener('click', () => {
  fields.forEach(field => field.value = '');
  resize(defaultLength);
  window.scrollTo(0, 0);
});
example.addEventListener('click', () => {
  enterText(0, 'A?G??');
  showResults();
});
