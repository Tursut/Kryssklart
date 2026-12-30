export { searchPrivacyContact } from './site-config.js';
export { sendObservation } from './search.js';

// One page-local pending result. The UUID identifies a delivery, never a visitor.
export function observeSearches(enabled, deliver, clock = globalThis) {
  let candidate, timer;
  function cancel() {
    clock.clearTimeout(timer);
    candidate = undefined;
  }
  function commit(method) {
    const event = candidate;
    cancel();
    if (!event || !enabled()) return;
    try {
      const delivery = deliver({ ...event, method: method || event.method, event_id: crypto.randomUUID() });
      Promise.resolve(delivery).catch(() => {});
    } catch { /* Optional reporting must never interrupt a search. */ }
  }
  function complete(event) {
    cancel();
    if (!enabled()) return;
    candidate = event;
    if (event.method === 'preview' && event.outcome === 'ok') {
      timer = clock.setTimeout(commit, 2000);
    } else commit();
  }
  return { cancel, commit, complete };
}
