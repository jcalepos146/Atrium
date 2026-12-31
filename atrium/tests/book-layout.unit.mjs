import assert from 'node:assert/strict';
import test from 'node:test';
import { paginate, spreadFor } from '../dist/app/book-layout.js';

test('digital leaves retain all original paragraph indexes in order', () => {
  const paras = ['small', 'x'.repeat(2000), ...Array.from({length: 32}, () => 'words '.repeat(50))];
  const leaves = paginate(paras);
  assert.deepEqual(leaves.flat(), paras.map((_, i) => i));
  assert(leaves.every(l => l.length > 0 && l.length <= 8));
  assert.equal(leaves.find(l => l.includes(1)).length, 1);
  for (let i = 0; i < paras.length; i++) {
    const first = spreadFor(leaves, i);
    assert.equal(first % 2, 0);
    assert(leaves.slice(first, first + 2).flat().includes(i));
  }
  assert(leaves.slice(spreadFor(leaves, -1, true)).flat().includes(paras.length - 1));
});
test('empty and single-paragraph sections do not fabricate leaves', () => {
  assert.deepEqual(paginate([]), []);
  assert.deepEqual(paginate(['only paragraph']), [[0]]);
  assert.equal(spreadFor([[0]], -1), 0);
});
