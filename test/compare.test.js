import assert from 'node:assert/strict';
import test from 'node:test';
import { checkRoute, compare } from '../src/compare.js';

const node = (id, label = id, shape = 'rect') => ({ id, label, shape });
const edge = (from, to, label = '') => ({ from, to, label });
const graph = (ids, edges) => ({ nodes: ids.map(id => node(id)), edges });
const unchanged = { added: [], removed: [], changed: [] };

test('node label and shape edits preserve both versions, even for prototype-like IDs', () => {
  const before = {
    nodes: [node('constructor'), node('__proto__'), node('gone')], edges: [],
  };
  const after = {
    nodes: [node('constructor', '审核'), node('__proto__', '__proto__', 'diamond'), node('new')],
    edges: [],
  };
  assert.deepEqual(compare(before, after), {
    nodes: {
      added: [node('new')],
      removed: [node('gone')],
      changed: [
        { before: before.nodes[1], after: after.nodes[1] },
        { before: before.nodes[0], after: after.nodes[0] },
      ],
    },
    edges: unchanged,
  });
});

test('reordering declarations and duplicate edges has no effect and does not mutate input', () => {
  const a = graph(['a', 'b'], [edge('a', 'b', 'z'), edge('a', 'b'), edge('a', 'b')]);
  const b = { nodes: a.nodes.toReversed(), edges: a.edges.toReversed() };
  const original = structuredClone([a, b]);
  assert.deepEqual(compare(a, b), { nodes: unchanged, edges: unchanged });
  assert.deepEqual([a, b], original);
});

test('parallel arrows cancel exact labels first and retain duplicate counts', () => {
  const arrows = labels => graph(['a', 'b'], labels.map(label => edge('a', 'b', label)));
  const a = arrows(['stay', 'stay', 'old', 'first']);
  const b = arrows(['stay', 'new', 'last']);
  assert.deepEqual(compare(a, b).edges, {
    added: [],
    removed: [edge('a', 'b', 'stay')],
    changed: [
      { before: edge('a', 'b', 'first'), after: edge('a', 'b', 'last') },
      { before: edge('a', 'b', 'old'), after: edge('a', 'b', 'new') },
    ],
  });
  assert.deepEqual(compare(b, a).edges.added, [edge('a', 'b', 'stay')]);
});

test('reversals are removals and additions, endpoint separators cannot collide', () => {
  const ids = ['a', 'b->c', 'a->b', 'c'];
  const a = graph(ids, [edge('a', 'b->c'), edge('a', 'c')]);
  const b = graph(ids, [edge('a->b', 'c'), edge('c', 'a')]);
  assert.deepEqual(compare(a, b).edges, { added: b.edges, removed: a.edges, changed: [] });
});

test('cycles, self-loops and repeated arrows terminate with the shortest required route', () => {
  const g = graph(['start', 'constructor', 'extra', '__proto__'], [
    edge('start', 'extra'), edge('extra', 'constructor'), edge('constructor', 'start'),
    edge('constructor', 'constructor'), edge('constructor', '__proto__'),
    edge('start', 'constructor'), edge('start', 'constructor'),
  ]);
  assert.deepEqual(checkRoute(g, 'start', 'constructor', '__proto__'), {
    status: 'required', path: ['start', 'constructor', '__proto__'], missing: [],
  });
});

test('the shortest bypass is returned even when a shorter route includes the step', () => {
  const g = graph(['a', 'b', 'c', 'x', 'y', 'z', 'q'], [
    edge('a', 'b'), edge('b', 'c'), edge('a', 'z'), edge('z', 'x'),
    edge('a', 'y'), edge('y', 'x'), edge('x', 'c'), edge('x', 'y'),
    edge('a', 'q'), edge('q', 'z'),
  ]);
  const expected = { status: 'bypass', path: ['a', 'y', 'x', 'c'], missing: [] };
  assert.deepEqual(checkRoute(g, 'a', 'b', 'c'), expected);
  assert.deepEqual(checkRoute({ ...g, edges: g.edges.toReversed() }, 'a', 'b', 'c'), expected);
});

test('a removed step is a bypass only if the destination can still be reached', () => {
  const g = graph(['a', 'c'], [edge('a', 'c')]);
  assert.deepEqual(checkRoute(g, 'a', 'b', 'c'), {
    status: 'bypass', path: ['a', 'c'], missing: ['b'],
  });
  assert.deepEqual(checkRoute(g, 'c', 'b', 'a'), {
    status: 'unreachable', path: [], missing: ['b'],
  });
});

test('a disconnected destination is unreachable, even if dangling edges reference it', () => {
  const g = graph(['a', 'b', 'c'], [edge('a', 'b'), edge('b', 'ghost'), edge('ghost', 'c')]);
  assert.deepEqual(checkRoute(g, 'a', 'b', 'c'), { status: 'unreachable', path: [], missing: [] });
});

test('missing endpoints take precedence and missing IDs are reported in route order', () => {
  assert.deepEqual(checkRoute(graph(['b'], []), 'a', 'b', 'c'), {
    status: 'missing', path: [], missing: ['a', 'c'],
  });
  assert.deepEqual(checkRoute(graph(['a'], []), 'a', 'b', 'c'), {
    status: 'missing', path: [], missing: ['b', 'c'],
  });
});

test('blank or repeated selectors are invalid', () => {
  for (const ids of [['a', ' ', 'c'], ['', 'b', 'c'], ['a', 'b', null],
    ['a', 'a', 'c'], ['a', 'b', 'a'], ['a', 'b', 'b']]) {
    assert.deepEqual(checkRoute(graph([], []), ...ids), { status: 'invalid', path: [], missing: [] });
  }
});
