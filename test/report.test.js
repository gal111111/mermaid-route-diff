import test from 'node:test';
import assert from 'node:assert/strict';
import { compare, checkRoute } from '../src/compare.js';
import { report, changes } from '../src/report.js';

const node = (id, label, shape = 'rect') => ({ id, label, shape });
const edge = (from, to, label = '') => ({ from, to, label });
const before = {
  nodes: [node('A', 'Order'), node('B', 'Review'), node('C', 'Ship')],
  edges: [edge('A', 'B'), edge('B', 'C', 'Approved')],
};
const bypass = { ...before, edges: [...before.edges, edge('A', 'C', 'Express')] };
const disconnected = { ...before, edges: [] };

function review(a, b, lang = 'en', selection = ['A', 'B', 'C']) {
  return {
    before: a, after: b, diff: compare(a, b), lang, selection,
    checks: [a, b].map(graph => checkRoute(graph, ...selection)),
  };
}

test('report explains the previous requirement and the newly introduced bypass', () => {
  const md = report(review(before, bypass));
  assert.match(md, /New bypass/);
  assert.match(md, /Order \(A\) → Review \(B\) → Ship \(C\)/);
  assert.match(md, /Order \(A\) → Ship \(C\)/);
  assert.match(md, /Added.*Express/);
  assert.match(md, /Conditions and runtime behavior are not evaluated/);
});

test('distinguish an existing bypass, a restored requirement and a missing baseline', () => {
  const both = report(review(bypass, bypass));
  assert.match(both, /Pre-existing bypass/);
  assert.match(both, /No node or arrow changes/);
  assert.match(report(review(bypass, before)), /now requires/);
  assert.match(report(review(disconnected, bypass)), /original route was unavailable/);
  assert.doesNotMatch(report(review(disconnected, bypass)), /New bypass/);
});

test('missing required step, missing endpoint, disconnected and invalid route are distinct', () => {
  const noStep = { nodes: [before.nodes[0], before.nodes[2]], edges: [edge('A', 'C')] };
  const noStart = { nodes: before.nodes.slice(1), edges: [edge('B', 'C')] };
  assert.match(report(review(before, noStep)), /skips.*Missing IDs.*B/);
  assert.match(report(review(before, noStart)), /endpoint is missing.*Missing IDs.*A/);
  assert.match(report(review(before, disconnected)), /No directed route/);
  assert.match(report(review(before, before, 'en', ['A', 'A', 'C'])), /three distinct/);
});

test('plain-text changes include both names and shapes, endpoint IDs and label edits', () => {
  const after = {
    nodes: [before.nodes[0], node('B', 'Confirm', 'diamond'), before.nodes[2]],
    edges: [edge('B', 'A'), edge('B', 'C', 'Accepted')],
  };
  const rows = changes(review(before, after));
  assert.deepEqual(rows, [
    { kind: 'added', text: 'Arrow · Confirm (B) → Order (A)' },
    { kind: 'removed', text: 'Arrow · Order (A) → Review (B)' },
    { kind: 'changed', text: 'Node B · Review → Confirm · rect → diamond' },
    { kind: 'changed', text: 'Arrow · Confirm (B) → Ship (C) · Approved → Accepted' },
  ]);
  const md = report(review(before, after));
  assert.match(md, /Graph changes \(4\)/);
  assert.match(md, /Approved → Accepted/);
});

test('Chinese comments translate verdicts, headings, changes and limitations', () => {
  const md = report(review(before, bypass, 'zh'));
  for (const term of ['新增绕行路径', '必经步骤', '修改前', '修改后', '箭头', '不判断条件']) {
    assert.ok(md.includes(term));
  }
  assert.match(report(review(bypass, bypass, 'zh')), /原有绕行/);
});

test('special IDs, multiline labels and arbitrary backtick runs stay inside code spans', () => {
  const malicious = '```\r\n# New title\n@team [link](https://example.com)\u2028\u202e`';
  const graph = { nodes: [node(malicious, malicious)], edges: [] };
  const data = review(disconnected, graph, 'en', [malicious, 'B', 'C']);
  const md = report(data);
  assert.doesNotMatch(md, /@team|\r|\n# New title|\u2028|\u202e/);
  assert.ok(md.includes('```` ```  # New title ＠team [link](https://example.com)  ` ````'));
  assert.equal(md.split('\n').filter(line => line.startsWith('#')).length, 2);
  assert.ok(changes(data)[0].text.includes(malicious));
});

test('large repeated labels get an omission count without cutting markup', () => {
  const after = {
    nodes: [node('A', 'x'.repeat(2000)), ...before.nodes.slice(1)],
    edges: Array.from({ length: 100 }, () => edge('A', 'C')),
  };
  const md = report(review(before, after));
  assert.ok(md.length < 61_000);
  assert.match(md, /Additional changes omitted · \d+$/);
});
