import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../src/cli.js', import.meta.url));
const route = ['--from', 'A', '--via', 'B', '--to', 'C'];
const required = 'flowchart LR\nA["收件"] --> B{Review}\nB -->|OK| C[Ship]';
const bypass = required + '\nA -->|Express| C';
const flag = '--fail-on-regression';

function invoke(...args) {
  const result = spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });
  assert.ifError(result.error);
  return result;
}

function reviewFiles(t, before, after, ...options) {
  const dir = mkdtempSync(join(tmpdir(), 'mermaid-route-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const left = join(dir, 'input before.mmd');
  const right = join(dir, 'input after.mmd');
  writeFileSync(left, before);
  writeFileSync(right, after);
  return invoke(left, right, ...options);
}

function review(t, before, after, ...options) {
  return reviewFiles(t, before, after, ...route, ...options);
}

test('CLI prints Markdown with a concrete witness, and defaults to report-only', t => {
  const result = review(t, required, bypass);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /^## Mermaid route review/);
  assert.match(result.stdout, /New bypass/);
  assert.match(result.stdout, /收件 \(A\) → Ship \(C\)/);
  assert.match(result.stdout, /Added.*Express/);
});

test('CLI can reject a new bypass and still emit a Chinese Markdown report', t => {
  const result = review(t, required, bypass, flag, '--lang', 'zh');
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stdout, /新增绕行路径/);
  assert.match(result.stdout, /修改前.*Review.*Ship/);
});

test('CLI fails when a previously required route disconnects or loses its endpoint', t => {
  const disconnected = review(t, required, 'graph LR; A --> B; C', flag);
  assert.equal(disconnected.status, 1, disconnected.stderr);
  assert.match(disconnected.stdout, /No directed route/);
  const missing = review(t, required, 'graph TD; A --> B', flag);
  assert.equal(missing.status, 1, missing.stderr);
  assert.match(missing.stdout, /endpoint is missing/);
});

test('CLI permits pre-existing bypasses and accepts restored requirements', t => {
  const unchanged = review(t, bypass, bypass, flag);
  assert.equal(unchanged.status, 0, unchanged.stderr);
  assert.match(unchanged.stdout, /Pre-existing bypass/);
  const restored = review(t, bypass, required, flag);
  assert.equal(restored.status, 0, restored.stderr);
  assert.match(restored.stdout, /now requires/);
});

test('one new arrow can bypass multiple steps in Markdown, while the gate tracks only the selected ID', t => {
  const source = 'flowchart LR\nA --> B --> X --> Y --> C';
  const doc = s => ['# Internal draft', '```mermaid', s, '```', 'Private notes'].join('\n');
  const result = review(t, doc(source), doc(source+'\nB --> C'), flag);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Newly skippable steps.*\(2\).* X .* Y /);
  assert.doesNotMatch(result.stdout, /Internal draft|Private notes/);
});

const block = source => ['```mermaid', source, '```'].join('\n');
const pair = [block(required), block(bypass)].join('\n');

test('impact detects indirect losses even when an intermediate node disappears', t => {
  const before = 'graph LR; A --> X --> B --> C';
  const after = 'graph LR; A; B --> C';
  for (const [extra, expected] of [[[], 0], [[flag], 1]]) {
    const result = reviewFiles(t, before, after, '--impact', ...extra);
    assert.equal(result.status, expected, result.stderr);
    assert.match(result.stdout, /No longer reachable \(2\)/);
    assert.match(result.stdout, /Newly reachable \(0\)/);
    assert.match(result.stdout, /A.*B/);
    assert.match(result.stdout, /A.*C/);
  }
  const gained = reviewFiles(t, after, before, '--impact', flag, '--lang=zh');
  assert.equal(gained.status, 0, gained.stderr);
  assert.match(gained.stdout, /新增可达 \(2\)/);
  assert.match(gained.stdout, /不再可达 \(0\)/);
});

test('impact ignores a new bypass when all pairs remain reachable', t => {
  const result = reviewFiles(t, required, bypass, '--impact', flag);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /No longer reachable \(0\)/);
  assert.match(result.stdout, /Newly reachable \(0\)/);
});

test('impact respects Markdown selections and excludes unrelated content', t => {
  const other = block('sequenceDiagram\nA->>B: Private text');
  const left = ['# Private notes', other, block('graph LR; A --> B')].join('\n');
  const right = [block('graph LR; B --> A'), other].join('\n');
  const result = reviewFiles(t, left, right, '--impact', '--before-block=2', '--after-block=1', flag);
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stdout, /No longer reachable \(1\)/);
  assert.match(result.stdout, /Newly reachable \(1\)/);
  assert.match(result.stdout, /Before · Mermaid block 2 → After · Mermaid block 1/);
  assert.match(result.stdout, /A → B/);
  assert.match(result.stdout, /B → A/);
  assert.doesNotMatch(result.stdout, /Private|sequenceDiagram/);
  const ambiguous = reviewFiles(t, left, right, '--impact');
  assert.equal(ambiguous.status, 2);
  assert.match(ambiguous.stderr, /Before: .*--before-block/);
  assert.equal(ambiguous.stdout, '');
});

test('CLI requires either --impact alone or all three node IDs', () => {
  const help = invoke('--help');
  assert.equal(help.status, 0);
  assert.match(help.stdout, /--impact/);
  for (const options of [
    [], ['--from=A', '--to=C'], ['--impact', ...route], ['--impact', '--via=B'],
    ['--impact', '--to='], ['--impact', '--from= '], ['--impact=false'],
  ]) {
    const result = invoke('a', 'b', ...options);
    assert.equal(result.status, 2);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /Usage: .*--impact/);
  }
});

test('each revision can select a different Mermaid block', t => {
  const unrelated = block('sequenceDiagram\nA->>B: Private text');
  const left = [unrelated, block(required)].join('\n');
  const right = [block(bypass), unrelated].join('\n');
  const result = review(t, left, right, '--before-block', '2', '--after-block=1', flag);
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stdout, /New bypass/);
  assert.match(result.stdout, /Before · Mermaid block 2 → After · Mermaid block 1/);
  assert.doesNotMatch(result.stdout, /Private text|sequenceDiagram/);
  const oneSide = review(t, required, pair, '--after-block=2', flag);
  assert.equal(oneSide.status, 1, oneSide.stderr);
  assert.match(oneSide.stdout, /New bypass/);
  assert.match(oneSide.stdout, /^After · Mermaid block 2$/m);
});

test('missing and out-of-range block selections fail on the correct side without a report', t => {
  for (const [options, diagnostic] of [
    [[], /Before: .*--before-block/],
    [['--before-block=1'], /After: .*--after-block/],
    [['--before-block=3'], /Before: .*1 to 2/],
    [['--before-block=1', '--after-block=3'], /After: .*1 to 2/],
  ]) {
    const result = review(t, pair, pair, ...options);
    assert.equal(result.status, 2, result.stderr);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, diagnostic);
  }
});

test('block flags require one positive integer with no whitespace or extra characters', () => {
  for (const value of ['', '0', '-1', '1.5', '1e2', '+1', ' 1', '1 ', ' ', '01', '2a', '9007199254740992']) {
    const result = invoke('a', 'b', ...route, '--before-block=' + value);
    assert.equal(result.status, 2);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /--before-block.*positive integer/);
  }
  const repeated = invoke('a', 'b', ...route, '--after-block=1', '--after-block=2');
  assert.equal(repeated.status, 2);
  assert.match(repeated.stderr, /--after-block.*positive integer/);
});

test('usage and read errors exit 2 without a misleading report', () => {
  assert.equal(invoke('--help').status, 0);
  for (const args of [
    [], ['a', 'b', ...route, '--lang', 'xx'], ['a', 'b', ...route, '--oops'],
    ['a', 'b', '--from', 'A', '--via', 'A', '--to', 'C'],
    ['not-a-real-file.mmd', cli, ...route],
  ]) {
    const result = invoke(...args);
    assert.equal(result.status, 2);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /Usage:|Before: provide a readable local file/);
  }
});

test('input diagnostics identify the affected diagram and leave stdout empty', t => {
  const syntax = review(t, required, 'flowchart LR; A -->', flag);
  assert.equal(syntax.status, 2, syntax.stderr);
  assert.match(syntax.stderr, /After: Invalid Mermaid syntax/);
  assert.equal(syntax.stdout, '');
  const invalid = review(t, Buffer.from([0xff]), required);
  assert.equal(invalid.status, 2);
  assert.match(invalid.stderr, /Before: expected a UTF-8/);
  assert.equal(invalid.stdout, '');
});
