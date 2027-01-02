import test from 'node:test';
import assert from 'node:assert/strict';
import { puzzles } from '../public/kluring/puzzles.js';

test('Each challenge has a unique stable ID and reveals each cell once', () => {
  const ids = new Set();
  for (const [id, clue, word, order, answers] of puzzles) {
    assert.match(id, /^[a-z0-9-]+$/);
    assert.ok(!ids.has(id));
    ids.add(id);
    assert.equal(clue, clue.toUpperCase());
    assert.deepEqual([...order].sort((a,b) => a-b), [...word].map((_,i) => i));
    assert.ok(answers[word]);
    for (const [answer, explanation] of Object.entries(answers)) {
      assert.match(answer, /^[A-ZÅÄÖ]+$/);
      assert.equal(answer.length, word.length);
      assert.ok(explanation.trim());
    }
  }
  for (const id of ['krona','vagor','glad','blad','snabb','list']) assert.ok(ids.has(id));
});
