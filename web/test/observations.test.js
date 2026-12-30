import test from 'node:test';
import assert from 'node:assert/strict';
import { observeSearches } from '../public/observations.js';

const preview = {kind:'letters', term:'B?K', matches:0, outcome:'ok', method:'preview', elapsed_ms:12};
function fixture() {
  let timer;
  const calls = [];
  const clock = {
    setTimeout(fn, duration) { assert.equal(duration, 2000); timer=fn; },
    clearTimeout() { timer=null; }
  };
  const observer = observeSearches(() => true, event => calls.push(event), clock);
  return { ...observer, calls, tick: () => timer?.() };
}
test('Only the settled preview counts, even with zero matches', () => {
  const f=fixture();
  f.complete({...preview,term:'B??'});
  f.cancel();
  f.complete(preview);
  assert.equal(f.calls.length,0);
  f.tick();
  f.commit('form');
  assert.equal(f.calls.length,1);
  assert.equal(f.calls[0].matches,0);
  assert.equal(f.calls[0].term,'B?K');
});
test('Confirm once, ignore pagination and count a new intentional repeat', () => {
  const f=fixture();
  f.complete(preview);
  f.commit('form');
  f.commit();
  f.tick();
  f.complete({...preview,method:'form'});
  assert.equal(f.calls.length,2);
  assert.equal(f.calls[0].method,'form');
  assert.notEqual(f.calls[0].event_id,f.calls[1].event_id);
});
test('Consent withdrawal cancels delivery and reporting errors are isolated', () => {
  let enabled=true, sent=0;
  const f=observeSearches(()=>enabled,()=>{sent++;throw Error('offline')});
  f.complete(preview);
  enabled=false;
  f.commit();
  assert.equal(sent,0);
  enabled=true;
  f.complete({...preview,method:'form'});
  assert.equal(sent,1);
});
