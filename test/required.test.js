import assert from 'node:assert/strict';
import test from 'node:test';
import { lostRequirements } from '../src/required.js';

function graph(...routes) {
  const nodes = [...new Set(routes.flat())].map(id => ({ id, label: id }));
  const edges = routes.flatMap(route =>
    route.slice(1).map((to, i) => ({ from: route[i], to, label: '' })));
  return { nodes, edges };
}

test('only newly optional steps are reported even when a longer detour is needed', () => {
  const first = ['order', 'review', 'pack', 'ship'];
  const alternate = ['order', 'team', 'review', 'pack'];
  const before = graph(first, alternate);
  const after = graph(first, alternate, ['order', 'fast', 'confirm', 'pack']);
  assert.deepEqual(lostRequirements(before, after, 'order', 'ship'), ['review']);
  assert.deepEqual(lostRequirements(after, before, 'order', 'ship'), []);
  assert.deepEqual(lostRequirements(after, after, 'order', 'ship'), []);
});

test('separate bypasses are combined and sorted by ID, even with cycles and repeated arrows', () => {
  const route = ['s', 'z', 'a', 't'];
  const loop = ['a', 'z', 'z', 'a'];
  const before = graph(route, loop);
  const after = graph(route, loop, ['s', 'a'], ['z', 't']);
  assert.deepEqual(lostRequirements(before, after, 's', 't'), ['a', 'z']);
});

test('removed steps are lost when a route survives, including a direct edge', () => {
  const before = graph(['s', '__proto__', '审核', 't']);
  const after = graph(['s', 't']);
  assert.deepEqual(lostRequirements(before, after, 's', 't'), ['__proto__', '审核']);
});

test('missing or disconnected endpoints in either revision produce no lost steps', () => {
  const connected = graph(['s', 'via', 't']);
  for (const other of [graph(['s']), graph(['t']), graph(['t', 's']), graph(['s'], ['t'])]) {
    assert.deepEqual(lostRequirements(connected, other, 's', 't'), []);
    assert.deepEqual(lostRequirements(other, connected, 's', 't'), []);
  }
});

test('invalid or identical endpoints produce no lost steps', () => {
  const before = graph(['s', 'via', 't', 's']);
  const after = graph(['s', 't', 's']);
  for (const [start, end] of [['s', 's'], ['', 't'], ['s', undefined]]) {
    assert.deepEqual(lostRequirements(before, after, start, end), []);
  }
});
