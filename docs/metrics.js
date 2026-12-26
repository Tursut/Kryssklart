import { mixpanelConfig as config } from './site-config.js';

const events = new Set([
  'page_viewed', 'example_used', 'search_submitted', 'search_results_viewed',
  'more_results_viewed', 'search_failed', 'new_word_started'
]);
const allowed = new Set([
  'token', 'distinct_id', '$device_id', '$insert_id', 'time', 'mp_lib', '$lib_version',
  'platform', 'is_example', 'word_length',
  'known_letter_count', 'result_count', 'response_time_ms', 'page_number', 'error_type'
]);

// Discard SDK defaults such as URLs, referrers and search parameters.
export function filterEvent(data) {
  if (!events.has(data.event)) return null;
  const properties = Object.fromEntries(
    Object.entries(data.properties).filter(([key]) => allowed.has(key))
  );
  return { event: data.event, properties };
}

const options = {
  api_host: config.apiHost,
  disable_persistence: true,
  cross_subdomain_cookie: false,
  batch_requests: false,
  ip: false,
  autocapture: false,
  track_pageview: false,
  record_sessions_percent: 0,
  remote_settings_mode: 'disabled',
  track_marketing: false,
  skip_first_touch_marketing: true,
  store_google: false,
  save_referrer: false,
  hooks: { before_send_events: filterEvent }
};

export function shouldMeasure(url, browser) {
  return url.origin === config.origin && url.pathname.startsWith(config.path)
    && !browser.globalPrivacyControl && !['1', 'yes'].includes(browser.doNotTrack);
}

export async function setupStatistics() {
  if (!shouldMeasure(location, navigator) || window.doNotTrack === '1') return;
  const {default: sdk} = await import('./vendor/mixpanel.js');
  sdk.init(config.token, options);
  return (event, properties = {}) => sdk.track(event, {platform: 'web', ...properties});
}
