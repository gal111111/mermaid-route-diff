import assert from 'node:assert/strict';
import test from 'node:test';
import { routeImpact, routePath } from '../src/impact.js';

function graph(ids, pairs = []) {
  return {
    nodes: ids.map(id => ({ id, label: id })),
    edges: pairs.map(([from, to]) => ({ from, to, label: '' })),
  };
}

test('one redirected edge changes downstream and upstream reachability', () => {
  const ids = ['ship', 'pack', 'order', 'hold', 'check'];
  const links = [['order', 'check'], ['pack', 'ship']];
  const before = graph(ids, [...links, ['check', 'hold']]);
  const after = graph(ids, [...links, ['check', 'pack']]);
  assert.deepEqual(routeImpact(before, after), {
    gained: [
      { from: 'check', to: 'pack' }, { from: 'check', to: 'ship' },
      { from: 'order', to: 'pack' }, { from: 'order', to: 'ship' },
    ],
    lost: [{ from: 'check', to: 'hold' }, { from: 'order', to: 'hold' }],
  });
  assert.deepEqual(routePath(after, 'order', 'ship'), ['order', 'check', 'pack', 'ship']);
  assert.deepEqual(routePath(after, 'order', 'hold'), []);
});

test('added and removed nodes participate only as intermediate steps', () => {
  const left = graph(['a', 'old', 'b'], [['a', 'old'], ['old', 'b']]);
  const right = graph(['a', 'new', 'b'], [['b', 'new'], ['new', 'a']]);
  assert.deepEqual(routeImpact(left, right), {
    gained: [{ from: 'b', to: 'a' }], lost: [{ from: 'a', to: 'b' }],
  });
  assert.deepEqual(routeImpact(left, graph([])), { gained: [], lost: [] });
  assert.deepEqual(routePath(left, 'a', 'new'), []);
  assert.deepEqual(routePath(right, 'old', 'a'), []);
});

test('renames, shortcuts and parallel links can leave reachability unchanged', () => {
  const before = graph(['a', 'via', 'b'], [['a', 'via'], ['via', 'b']]);
  const after = graph(['a', 'step', 'b'], [['a', 'step'], ['step', 'b'], ['a', 'b'], ['a', 'b']]);
  after.nodes[0].label = 'Renamed';
  after.nodes[1].label = 'via';
  assert.deepEqual(routeImpact(before, after), { gained: [], lost: [] });
  assert.deepEqual(routePath(after, 'a', 'b'), ['a', 'b']);
});

test('cycles, self-loops and parallel links preserve deterministic paths and input order', () => {
  const ids = ['__proto__', '审核', 'a', 'Z', 'done'];
  const links = [['a', 'a'], ['a', '审核'], ['a', 'Z'], ['a', 'Z'], ['Z', 'a'],
    ['审核', '__proto__'], ['Z', '__proto__'], ['__proto__', 'done']];
  const left = graph(ids, links);
  const right = graph(ids.toReversed(), links.toReversed());
  const original = structuredClone([left, right]);
  for (const g of [left, right]) {
    assert.deepEqual(routePath(g, 'a', 'done'), ['a', 'Z', '__proto__', 'done']);
    assert.deepEqual(routePath(g, 'a', 'a'), ['a']);
    assert.deepEqual(routePath(g, 'absent', 'absent'), []);
  }
  assert.deepEqual(routeImpact(left, right), { gained: [], lost: [] });
  assert.deepEqual([left, right], original);
});

test('the 100-node limit can produce 9,900 directed pairs with no self-pairs', () => {
  const ids = Array.from({ length: 100 }, (_, i) => String(i));
  const ring = ids.map((id, i) => [id, ids[(i + 1) % ids.length]]);
  const full = graph(ids, [...ring, ...ring]);
  const { gained, lost } = routeImpact(graph(ids), full);
  assert.equal(gained.length, 9900);
  assert.deepEqual(gained.slice(0, 2), [{ from: '0', to: '1' }, { from: '0', to: '10' }]);
  assert.ok(gained.every(({ from, to }) => from !== to));
  assert.deepEqual(lost, []);
  assert.deepEqual(routePath(full, '0', '99'), ids);
});

// Independent reference using Floyd–Warshall instead of breadth-first search.
function distances({ nodes, edges }) {
  const index = new Map(nodes.map(({ id }, i) => [id, i]));
  const d = nodes.map(() => nodes.map(() => Infinity));
  for (const { from, to } of edges) d[index.get(from)][index.get(to)] = 1;
  for (let i = 0; i < d.length; i++) d[i][i] = 0;
  for (let k = 0; k < d.length; k++) {
    for (let i = 0; i < d.length; i++) {
      for (let j = 0; j < d.length; j++) d[i][j] = Math.min(d[i][j], d[i][k] + d[k][j]);
    }
  }
  return (from, to) => d[index.get(from)][index.get(to)];
}

test('seeded graphs match independent reachability and shortest distances', () => {
  let state = 42;
  const random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  const ids = ['D', '新', 'C', 'a', '_', '0', 'Z'];
  function sample() {
    const nodes = ids.filter(() => random() < 0.85);
    return graph(nodes, nodes.flatMap(a => nodes.filter(() => random() < 0.25).map(b => [a, b])));
  }
  for (let trial = 0; trial < 120; trial++) {
    const a = sample(), b = sample();
    const d1 = distances(a), d2 = distances(b);
    const shared = a.nodes.map(n => n.id).filter(id => b.nodes.some(n => n.id === id)).sort();
    const expected = { gained: [], lost: [] };
    for (const from of shared) for (const to of shared) {
      const old = d1(from, to), next = d2(from, to);
      if (old === Infinity && next !== Infinity) expected.gained.push({ from, to });
      if (old !== Infinity && next === Infinity) expected.lost.push({ from, to });
      const path = routePath(b, from, to);
      if (next === Infinity) assert.deepEqual(path, []);
      else {
        assert.equal(path.length, next + 1);
        assert.equal(path[0], from);
        assert.equal(path.at(-1), to);
        for (let i = 1; i < path.length; i++) assert.equal(d2(path[i - 1], path[i]), 1);
      }
    }
    assert.deepEqual(routeImpact(a, b), expected);
  }
});
