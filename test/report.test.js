import test from 'node:test';
import assert from 'node:assert/strict';
import { compare, checkRoute } from '../src/compare.js';
import { report, changes, impactReport } from '../src/report.js';
import { routeImpact } from '../src/impact.js';

const node = (id, label, shape = 'rect') => ({ id, label, shape });
const edge = (from, to, label = '') => ({ from, to, label });
const before = {
  nodes: [node('A', 'Order'), node('B', 'Review'), node('C', 'Ship')],
  edges: [edge('A', 'B'), edge('B', 'C', 'Approved')],
};
const bypass = { ...before, edges: [...before.edges, edge('A', 'C', 'Express')] };
const disconnected = { ...before, edges: [] };

test('impact review preserves block numbers, source paths and language', () => {
  const impact = routeImpact(before,disconnected);
  const md = impactReport({before,after:disconnected,impact,blocks:[3,2],lang:'zh'});
  assert.match(md,/修改前 · 代码块 3 → 修改后 · 代码块 2/);
  assert.match(md,/不再可达 \(3\)/);
  assert.match(md,/Order \(A\) → Review \(B\) → Ship \(C\)/);
  assert.match(md,/新增可达 \(0\)/);
});

test('impact report escapes labels, caps paths and keeps full counts', () => {
  const nodes = Array.from({length:9},(_,i)=>node(String(i),'@team\n# headline'));
  const left = {nodes,edges:nodes.slice(1).map((n,i)=>edge(String(i),n.id))};
  const right = {nodes,edges:[]};
  const impact = routeImpact(left,right);
  const md = impactReport({before:left,after:right,impact});
  assert.equal(impact.lost.length,36);
  assert.match(md,/No longer reachable \(36\)/);
  assert.match(md,/Additional changes omitted · 16/);
  assert.doesNotMatch(md,/@team|\n# headline/);
  nodes[0].label='x'.repeat(20_000);
  const long = impactReport({before:left,after:right,impact});
  assert.ok(long.length < 60_000);
  assert.match(long,/Additional changes omitted · 35/);
});

test('impact distinguishes no common endpoints from no route changes', () => {
  const after = {nodes:[node('X','Other')],edges:[]};
  assert.match(impactReport({before,after,impact:routeImpact(before,after)}),/No comparable pairs/);
  assert.doesNotMatch(impactReport({before,after:before,impact:routeImpact(before,before)}),/No comparable pairs/);
});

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
