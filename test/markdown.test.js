import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { JSDOM } from 'jsdom';

// The CLI also initializes Mermaid with a blank DOM, without a browser.
const dom = new JSDOM();
globalThis.window = dom.window;
globalThis.document = dom.window.document;
after(() => dom.window.close());
const { parseFlow, diagramText, listDiagrams } = await import('../src/parse.js');

const flow = 'flowchart LR\nA[Order] --> B{Review} --> C[Ship]';
const block = ['```mermaid', flow, '```'].join('\n');

test('raw source is preserved, even with a fence inside a node label', async () => {
  const source = '%% Example\r\ngraph TD\r\nA["Fences\n```mermaid\n```\ninside"] --> B';
  assert.deepEqual(listDiagrams(source), []);
  assert.equal(diagramText(source), source);
  assert.equal((await parseFlow(source)).nodes[0].label, 'Fences\n```mermaid\n```\ninside');
});

test('one Mermaid block matches the raw graph, with no document prose in the export', async () => {
  const expected = await parseFlow(flow);
  for (const doc of [
    block,
    'graph changes in the release\n' + block,
    '\uFEFF' + block.replaceAll('\n', '\r\n'),
    ['---', 'title: Notes', '---', '# Review', '   ~~~ MERMAID', flow, ' ~~~~  ', 'Other notes'].join('\n'),
    ['<details>', '<summary>Example</summary>', '````mermaid title="Order"', flow, '`````', '</details>'].join('\n'),
  ]) {
    assert.deepEqual(await parseFlow(doc), expected);
    assert.equal(diagramText(doc), flow);
  }
});

test('other fences shield nested examples until a valid matching close', async () => {
  const doc = [
    '````md', '```', '```` text', block, '````',
    '~~~sh', block, '~~~', '```mermaid-js', 'flowchart LR; A --> Z', '```',
    block, '```text', 'No changes', '```',
  ].join('\n');
  assert.equal(diagramText(doc), flow);
  assert.deepEqual(await parseFlow(doc), await parseFlow(flow));
});

test('multiple, missing, empty and mismatched blocks do not silently select a diagram', async () => {
  await assert.rejects(parseFlow(block + '\n' + block), /multiple Mermaid blocks/);
  await assert.rejects(parseFlow('````md\n' + block + '\n````'), /labeled mermaid/);
  await assert.rejects(parseFlow('```mermaid\n```'), /flowchart/);
  for (const close of ['~~~', '```', '```` text', '    ````', '']) {
    await assert.rejects(parseFlow('# Page\n````mermaid\n' + flow + '\n' + close), /fence opened on line 2/);
  }
  await assert.rejects(parseFlow(block + '\n~~~python'), /fence opened/);
});

test('only Mermaid fences are numbered, with the nearest ATX heading and first body line', () => {
  const doc = [
    '\uFEFF~~~mermaid', 'graph LR; X --> Y', '~~~',
    '   ##  发货 C#  ###  ', 'Paragraph', '````markdown', '# hidden', '```mermaid', '```', '````',
    '####### ignored', '#no space', '    # code', '~~~js', '# fake', '~~~',
    '~~~ MERMAID title="Order"', '%% Keep this', '# hidden too', 'graph LR; A --> B', '~~~~',
    '```mermaid', 'graph LR; B --> C', '```',
    '######\tReturns', '```mermaid', '```',
    '##', '```mermaid', 'graph LR; C --> D', '```',
  ].join('\r\n');
  assert.deepEqual(listDiagrams(doc), [
    { number: 1, line: 2, heading: '', source: 'graph LR; X --> Y' },
    { number: 2, line: 18, heading: '发货 C#', source: '%% Keep this\n# hidden too\ngraph LR; A --> B' },
    { number: 3, line: 23, heading: '发货 C#', source: 'graph LR; B --> C' },
    { number: 4, line: 27, heading: 'Returns', source: '' },
    { number: 5, line: 30, heading: '', source: 'graph LR; C --> D' },
  ]);
  for (const input of ['', '## no diagram', flow, '````md\n' + block + '\n````']) {
    assert.deepEqual(listDiagrams(input), []);
  }
});

test('parse only the selected diagram and export just its body', async () => {
  const bad = ['# Other', '```mermaid', '%% Note', 'flowchart LR', 'A -->', '```'].join('\n');
  const doc = [block, bad, '~~~mermaid', 'sequenceDiagram', '~~~', '## Final', block].join('\n');
  assert.throws(() => diagramText(doc), /multiple Mermaid blocks/);
  await assert.rejects(parseFlow(doc, 2), /near line 9\./);
  await assert.rejects(parseFlow(doc, 3), /flowchart/);
  assert.equal(diagramText(doc, 4), flow);
  assert.deepEqual(await parseFlow(doc, 4), await parseFlow(flow));
  const second = 'graph LR; D --> E';
  const pair = block + '\n```mermaid\n' + second + '\n```';
  const [left, right] = await Promise.all([parseFlow(pair, 1), parseFlow(pair, 2)]);
  assert.equal(left.nodes[0].id, 'A');
  assert.equal(right.nodes[0].id, 'D');
  assert.equal(diagramText(pair, 2), second);
});

test('diagram selection is strictly one-based, including raw and single inputs', async () => {
  for (const [input, outOfRange] of [[flow, 2], [block, 2], [block + '\n' + block, 3]]) {
    assert.equal(diagramText(input, 1), flow);
    assert.deepEqual(await parseFlow(input, 1), await parseFlow(flow));
    for (const number of [0, -1, 1.5, '1', null, NaN, Infinity, outOfRange]) {
      assert.throws(() => diagramText(input, number), /diagram number/);
      await assert.rejects(parseFlow(input, number), /diagram number/);
    }
  }
});

test('the whole document must fit and all fences must close even after the selection', async () => {
  for (const [input, expected] of [
    [block + '\n' + 'x'.repeat(24_000), /24,000/],
    [block + '\n~~~mermaid\n' + flow, /fence opened on line 5/],
  ]) {
    assert.throws(() => listDiagrams(input), expected);
    assert.throws(() => diagramText(input, 1), expected);
    await assert.rejects(parseFlow(input, 1), expected);
  }
});

test('syntax locations refer to the document, and failures do not affect the next input', async () => {
  const bad = ['# Page', '```mermaid', '', '%% Note', 'flowchart LR', 'A -->', '```'].join('\n');
  await assert.rejects(parseFlow(bad), /near line 6\./);
  assert.equal((await parseFlow(block)).nodes.length, 3);
});

test('nested grouping preserves real nodes, labels, shapes and directed links across groups', async () => {
  const nested = [
    'flowchart LR', 'subgraph shop ["订单处理"]', '  direction TB', '  A[Order]',
    '  subgraph checks [Screening]', '    B{Review}', '  end', 'end',
    'subgraph Warehouse team', '  C([Ship])', '  D[Hold]', 'end',
    'A --> B', 'B -->|OK| C', 'B -->|OK| C', 'B <--> D', 'class shop blue', 'style B fill:#eee',
  ].join('\n');
  const flat = [
    'graph TD', 'A[Order]', 'B{Review}', 'C([Ship])', 'D[Hold]',
    'A --> B', 'B -->|OK| C', 'B -->|OK| C', 'B <--> D',
  ].join('\n');
  const expected = await parseFlow(flat);
  assert.deepEqual(await parseFlow(nested), expected);
  const doc = [block, '## Checkout', '~~~mermaid', nested, '~~~'].join('\n');
  assert.deepEqual(await parseFlow(doc, 2), expected);
  assert.equal(diagramText(doc, 2), nested);
});

test('group membership creates no links and only real nodes count toward the limit', async () => {
  const ids = Array.from({ length: 100 }, (_, i) => 'N' + i).join('; ');
  const source = 'flowchart LR\nsubgraph Outer\nsubgraph Inner\n' + ids + '\nend\nend';
  assert.deepEqual(await parseFlow(source), await parseFlow('graph LR; ' + ids));
  await assert.rejects(parseFlow(source + '\nExtra'), /100 nodes/);
  await assert.rejects(parseFlow('flowchart LR\nsubgraph Empty\nend'), /at least one node/);
});

test('group endpoints and node ID collisions are rejected regardless of declaration order', async () => {
  const group = 'subgraph Outer\nsubgraph Review [Checks]\nA --> B\nend\nend';
  for (const arrow of ['Outer --> C', 'B --> Review', 'C <--> Review', 'X --> C & Outer', 'Review --> Outer']) {
    for (const lines of [[group, arrow], [arrow, group]]) {
      await assert.rejects(parseFlow(['flowchart LR', ...lines].join('\n')), /subgraph ID/);
    }
  }
  for (const lines of [
    [group, 'Review[Node]'], ['Outer', group], [group.replace('A --> B', 'Review{Step}')],
    [group, 'style Review fill:#eee'], [group, 'Outer@{ shape: rect }'],
  ]) {
    await assert.rejects(parseFlow(['flowchart LR', ...lines].join('\n')), /distinct IDs/);
  }
  const standalone = 'graph LR; Outer --> Review';
  assert.equal((await parseFlow(standalone)).edges.length, 1);
});

test('invalid or unsupported content still fails inside nested subgraphs', async () => {
  const wrap = body => ['flowchart TB', 'subgraph Outer', 'subgraph Inner', body, 'end', 'end'].join('\n');
  for (const [body, error] of [
    ['A --- B', /directed/], ['A --> B\nclick A callback', /click/],
    ['A["<b>Review</b>"]', /plain text/], ['%%{init: {}}%%\nA --> B', /directives/],
    ['A -->', /syntax/], ['A <--> B;'.repeat(101), /200 directed/],
  ]) {
    await assert.rejects(parseFlow(wrap(body)), error);
  }
  await assert.rejects(parseFlow(wrap('A').replace('Outer', 'Outer [#60;b#62;]')), /plain text/);
  await assert.rejects(parseFlow(wrap('A').slice(0, -4)), /syntax/);
});

test('the input limit counts the whole document and the extracted graph keeps parser restrictions', async () => {
  const max = 'x'.repeat(24_000 - block.length - 1) + '\n' + block;
  assert.equal((await parseFlow(max)).edges.length, 2);
  await assert.rejects(parseFlow('x' + max), /24,000/);
  for (const [code, expected] of [
    ['%%{init: {}}%%\n' + flow, /directives/],
    ['---\ntitle: test\n---\n' + flow, /front matter/],
    [flow + '\nclick A myCallback', /click/],
    ['flowchart LR\nsubgraph Group\n A --> B\nend\nGroup --> C', /subgraph ID/],
    ['sequenceDiagram\nA->>B: Hi', /flowchart/],
    ['flowchart LR\nA --- B', /directed/],
    ['flowchart LR\nA["<b>A</b>"] --> B', /plain text/],
  ]) {
    await assert.rejects(parseFlow(['```mermaid', code, '```'].join('\n')), expected);
  }
});
