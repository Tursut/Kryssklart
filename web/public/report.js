import { sendReport } from './search.js';

export function reportDialog(trigger, dialog) {
  // A cached page can still have the previous markup.
  if (!trigger || !dialog) return () => {};
  const title = dialog.querySelector('#reportTitle');
  const formTitle = title.textContent;
  const thanksTitle = dialog.querySelector('#reportThanksTitle');
  function labelDialog(sent) {
    // Older cached HTML has one shared heading.
    if (thanksTitle) dialog.setAttribute('aria-labelledby', sent ? thanksTitle.id : title.id);
    else title.textContent = sent ? 'Tack för hjälpen!' : formTitle;
  }
  const form = dialog.querySelector('form');
  const answer = form.querySelector('select');
  const note = form.querySelector('textarea');
  const send = form.querySelector('button');
  const error = form.querySelector('[role=alert]');
  const thanks = dialog.querySelector('#reportThanks');
  const close = dialog.querySelector('#reportClose');
  const context = dialog.querySelector('#reportContext');
  let active;

  close.onclick = () => dialog.close();
  dialog.onclose = () => {
    if (dialog.open) return;
    active?.abort();
    active = null;
    form.reset();
    answer.replaceChildren();
    context.textContent = '';
    form.onsubmit = null;
  };

  return (words, mode, term) => {
    trigger.hidden = !words.length;
    trigger.onclick = () => {
      active?.abort();
      active = null;
      note.value = '';
      const letters = mode === 'letters';
      context.textContent = (letters ? 'Bokstäver: ' : 'Ledtråd: ') + term;
      answer.replaceChildren(...words.map(word => new Option(word, word)));
      if (words.length > 1) {
        answer.prepend(new Option('Välj svar', ''));
        answer.value = '';
      }
      labelDialog(false);
      form.hidden = false;
      thanks.hidden = true;
      error.textContent = '';
      close.textContent = 'Avbryt';
      send.textContent = 'Skicka rapport';
      send.disabled = answer.disabled = note.disabled = false;
      dialog.showModal();
      form.onsubmit = async event => {
        event.preventDefault();
        if (active) return;
        const request = active = new AbortController();
        const timer = setTimeout(() => request.abort(), 10000);
        const report = {
          kind: mode, term, choice: answer.value, note: note.value.trim(),
          page_start: 12 * Math.floor(words.indexOf(answer.value) / 12)
        };
        send.disabled = answer.disabled = note.disabled = true;
        send.textContent = 'Skickar …';
        close.textContent = 'Stäng';
        error.textContent = '';
        try {
          await sendReport(report, request.signal);
          if (active !== request) return;
          form.hidden = true;
          labelDialog(true);
          thanks.hidden = false;
          close.focus();
        } catch (reason) {
          if (active !== request) return;
          error.textContent = reason.retrySeconds
            ? 'För många försök. Vänta ' + reason.retrySeconds + ' sekunder.'
            : 'Vi kunde inte bekräfta att rapporten kom fram. Försök igen.';
          send.disabled = answer.disabled = note.disabled = false;
          close.textContent = 'Avbryt';
          send.textContent = 'Försök igen';
          send.focus();
        } finally {
          clearTimeout(timer);
          if (active === request) active = null;
        }
      };
    };
  };
}
