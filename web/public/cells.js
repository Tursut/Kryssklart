import { maxLength, parsePattern } from './match.js';

// Read actual positions before a resize, including any interrupted animation.
// Animate from those positions to the final, centered flex layout.
export function letterCells(container, { onChange, onSubmit, onInvalid, flexible = false }) {
  const inputs = [];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const motion = { duration: 400, easing: 'cubic-bezier(.2,.75,.22,1)' };

  function focus(index = 0) {
    const field = inputs[Math.max(0, Math.min(index, inputs.length - 1))];
    field?.focus();
    field?.select();
  }

  function resize(n, clear = false) {
    const slide = n && n !== inputs.length && inputs.length && container.offsetWidth && !reduced.matches;
    const before = slide ? inputs.map((field) => field.getBoundingClientRect()) : [];
    while (inputs.length > n) inputs.pop().remove();
    while (inputs.length < n) {
      const field = document.createElement('input');
      field.type = 'text';
      field.placeholder = ' ';
      field.autocapitalize = 'characters';
      field.autocomplete = 'off';
      field.setAttribute('autocorrect', 'off');
      field.setAttribute('enterkeyhint', 'search');
      field.spellcheck = false;
      field.onfocus = field.onclick = () => field.select();
      inputs.push(field);
      container.append(field);
    }
    container.style.setProperty('--cols', n ? Math.ceil(n / Math.ceil(n / 10)) : 1);
    container.classList.toggle('wide', n >= 8);
    inputs.forEach((field, i) => {
      if (clear) field.value = '';
      field.setAttribute('aria-label', 'Bokstav ' + (i + 1) + ' av ' + n);
      if (slide || reduced.matches) field.getAnimations().forEach((animation) => animation.cancel());
    });
    if (!slide) return;
    const after = inputs.map((field) => field.getBoundingClientRect());
    inputs.forEach((field, i) => {
      const old = before[i],
        next = after[i];
      const dx = old ? old.left + old.width / 2 - next.left - next.width / 2 : -next.width / 2;
      const dy = old ? old.top - next.top : 0;
      const scale = old ? old.width / next.width : 0;
      field.animate(
        [
          { transform: 'translate(' + dx + 'px,' + dy + 'px) scaleX(' + scale + ')', opacity: old ? 1 : 0 },
          { transform: 'none', opacity: 1 }
        ],
        motion
      );
    });
  }

  function enter(index, text) {
    const chars = parsePattern(text);
    const end = index + (chars?.length || 0);
    if (!chars || end > (flexible ? maxLength : inputs.length)) {
      onInvalid();
      focus(index);
      return;
    }
    if (flexible && ((index === 0 && chars.length > 1) || end > inputs.length)) resize(end);
    chars.forEach((value, i) => {
      inputs[index + i].value = value;
    });
    onChange();
    focus(end);
  }

  container.onpaste = (event) => {
    event.preventDefault();
    enter(inputs.indexOf(event.target), event.clipboardData.getData('text/plain').trim());
  };
  let previous = '';
  container.onbeforeinput = (event) => {
    if (!event.isComposing) previous = event.target.value;
    if (event.inputType === 'deleteContentBackward' && !event.target.value) {
      event.preventDefault();
      focus(inputs.indexOf(event.target) - 1);
    }
  };
  container.oninput = (event) => {
    if (event.isComposing) return;
    const field = event.target;
    if (!field.value || event.inputType?.startsWith('delete')) {
      field.value = '';
      onChange();
      return;
    }
    const value = event.data || field.value;
    field.value = previous;
    enter(inputs.indexOf(field), value);
  };
  container.onkeydown = (event) => {
    if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
    const index = inputs.indexOf(event.target);
    switch (event.key) {
      case 'ArrowLeft':
        focus(index - 1);
        break;
      case 'ArrowRight':
        focus(index + 1);
        break;
      case 'Home':
        focus(0);
        break;
      case 'End':
        focus(inputs.length - 1);
        break;
      case 'Backspace':
        if (!event.target.value) {
          focus(index - 1);
          break;
        }
      // Fall through to clear the current position.
      case 'Delete':
        event.target.value = '';
        onChange();
        break;
      case 'Enter':
        onSubmit();
        break;
      default:
        return;
    }
    event.preventDefault();
  };
  return {
    resize,
    focus,
    values: () => inputs.map((input) => input.value),
    set(text) {
      resize(text.length, true);
      [...text].forEach((letter, i) => {
        inputs[i].value = letter === '?' ? '' : letter;
      });
    }
  };
}
