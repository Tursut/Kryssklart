import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterEvent, shouldMeasure } from '../public/metrics.js';

test('Sökstatistiken innehåller aldrig söktext, svar, hänvisningar eller webbadresser', () => {
  const values = {
    word_length: 5, known_letter_count: 2, result_count: 28, response_time_ms: 87, is_example: false
  };
  const result = filterEvent({
    event: 'search_results_viewed',
    properties: {
      ...values, monster: 'A?G??', words: ['ARGON'], $current_url: 'https://test/?q=ABC',
      $referrer: 'https://test/', utm_source: 'ABC', email: 'test@example.org'
    }
  });
  assert.deepEqual(result.properties, values);
});

test('Automatiska och okända händelser släpps inte igenom', () => {
  for (const event of ['$mp_click', '$opt_in', 'unexpected', 'clue_filter_opened']) {
    assert.equal(filterEvent({event, properties:{}}), null);
  }
});

test('Bara den publicerade webbplatsen mäts och webbläsarens integritetssignaler respekteras', () => {
  const page = new URL('https://kryssklart.se/');
  assert.equal(shouldMeasure(page, {}), true);
  assert.equal(shouldMeasure(page, {globalPrivacyControl:true}), false);
  assert.equal(shouldMeasure(page, {doNotTrack:'1'}), false);
  assert.equal(shouldMeasure(new URL('http://127.0.0.1:3000/Kryssklart/'), {}), false);
  assert.equal(shouldMeasure(new URL('https://tursut.github.io/'), {}), false);
  for (const url of ['https://example.pages.dev/', 'https://kryssklart.se/unlisted/', 'https://example.user.workers.dev/', 'https://tursut.github.io/Kryssklart/']) {
    assert.equal(shouldMeasure(new URL(url), {}), false);
  }
});

test('Alla manuella händelser och deras talvärden bevaras', () => {
  for (const name of ['page_viewed', 'example_used', 'search_submitted', 'search_results_viewed',
    'more_results_viewed', 'search_failed', 'new_word_started']) {
    const event = {event:name, properties:{platform:'web'}};
    assert.deepEqual(filterEvent(event),event);
  }
  const empty = {event:'search_results_viewed',properties:{is_example:false, result_count:0}};
  assert.deepEqual(filterEvent(empty),empty);
});

test('Tab and search attribution only use allowlisted categories', () => {
  for (const event of ['search_mode_changed', 'search_submitted']) {
    const properties = {platform:'web', search_mode:'clue', search_source:'answer'};
    assert.deepEqual(filterEvent({event, properties}).properties, properties);
    assert.deepEqual(filterEvent({event, properties:{
      search_mode:'KABA', search_source:'B?K', answer:'BOK', clue:'Mekka', nyckel:'secret'
    }}).properties, {});
  }
});

test('Sharing allows only known sources and strips the search URL', () => {
  for (const event of ['share_clicked','share_link_copied','search_link_opened']) {
    for (const search_source of ['deeplink','shared_link']) {
      const properties = { search_mode: 'letters', search_source };
      const extra = { $current_url: 'https://kryssklart.se/#b=b_k', $referrer: 'private', term: 'B?K' };
      assert.deepEqual(filterEvent({event, properties: {...properties,...extra}}), {event, properties});
    }
  }
});
