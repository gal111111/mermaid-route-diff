import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { JSDOM } from 'jsdom';

// The CLI also initializes Mermaid with a blank DOM, without a browser.
const dom = new JSDOM();
globalThis.window = dom.window;
globalThis.document = dom.window.document;
after(() => dom.window.close());
const { parseFlow, diagramText } = await import('../src/parse.js');

const flow = 'flowchart LR\nA[Order] --> B{Review} --> C[Ship]';
const block = ['```mermaid', flow, '```'].join('\n');

test('raw source is preserved, even with a fence inside a node label', async () => {
  const source = '%% Example\r\ngraph TD\r\nA["Fences\n```mermaid\n```\ninside"] --> B';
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

test('syntax locations refer to the document, and failures do not affect the next input', async () => {
  const bad = ['# Page', '```mermaid', '', '%% Note', 'flowchart LR', 'A -->', '```'].join('\n');
  await assert.rejects(parseFlow(bad), /near line 6\./);
  assert.equal((await parseFlow(block)).nodes.length, 3);
});

test('the input limit counts the whole document and the extracted graph keeps parser restrictions', async () => {
  const max = 'x'.repeat(24_000 - block.length - 1) + '\n' + block;
  assert.equal((await parseFlow(max)).edges.length, 2);
  await assert.rejects(parseFlow('x' + max), /24,000/);
  for (const [code, expected] of [
    ['%%{init: {}}%%\n' + flow, /directives/],
    ['---\ntitle: test\n---\n' + flow, /front matter/],
    [flow + '\nclick A myCallback', /click/],
    ['flowchart LR\nsubgraph Group\n A --> B\nend', /Subgraphs/],
    ['sequenceDiagram\nA->>B: Hi', /flowchart/],
    ['flowchart LR\nA --- B', /directed/],
    ['flowchart LR\nA["<b>A</b>"] --> B', /plain text/],
  ]) {
    await assert.rejects(parseFlow(['```mermaid', code, '```'].join('\n')), expected);
  }
});
