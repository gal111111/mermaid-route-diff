import { diagramText, parseFlow } from '../src/parse.js';

// Browser integration checks for the exact bundled Mermaid and DOM parser.
export async function checkParser() {
  let checks = 0;
  function check(ok, message) {
    if (!ok) throw new Error('Flow parser check failed: ' + message);
    checks++;
  }
  async function rejects(source, expected) {
    try {
      await parseFlow(source);
    } catch (error) {
      check(expected.test(error.message), 'expected ' + expected + ', received ' + error.message);
      return;
    }
    throw new Error('Expected the flow parser to reject ' + expected);
  }

  const graph = '%% sample\r\nflowchart LR\r\nA["收件"] -->|ready| B{Review}\r\nB --> C([Done])';
  const [first, second] = await Promise.all([parseFlow(graph), parseFlow('graph TD; X --> Y')]);
  check(first.nodes.length === 3 && first.nodes[0].label === '收件', 'Chinese label and comments');
  check(first.nodes.map(n => n.shape).join() === 'rect,diamond,stadium', 'node shapes');
  check(first.edges[0].label === 'ready' && first.edges[1].to === 'C', 'edge labels');
  check(second.nodes.length === 2 && second.nodes[0].id === 'X', 'separate graph snapshots');
  check(second.nodes[1].shape === 'rect' && second.nodes[1].label === 'Y', 'implicit rectangle');
  const doc = ['# Order', '````md', '```mermaid', 'graph LR; C --> D', '```', '````',
    '~~~mermaid', graph, '~~~', 'Draft notes'].join('\n');
  check(JSON.stringify(await parseFlow(doc)) === JSON.stringify(first), 'Markdown graph');
  check(diagramText(doc) === graph.replaceAll('\r\n', '\n'), 'omit Markdown prose on export');
  await rejects(doc + '\n' + doc, /multiple Mermaid/);
  const pair = doc + '\n~~~mermaid\ngraph TD; X --> Y\n~~~';
  check(JSON.stringify(await parseFlow(pair, 2)) === JSON.stringify(second), 'choose the second diagram');
  check(diagramText(pair, 2) === 'graph TD; X --> Y', 'selected source only');
  await rejects('````mermaid\n' + graph + '\n```', /fence opened/);
  const multi = await parseFlow('graph TB; A --> B & C; A --> B; C <--> D; D -.-> A; A ==> A');
  check(multi.edges.length === 7, 'parallel, self, dotted, thick and two-way arrows');
  check(multi.edges.some(e => e.from === 'D' && e.to === 'C'), 'reverse arrow');
  const labels = await parseFlow('flowchart LR\nA["Research & Development"] --> B["X<br/>Y"]');
  check(labels.nodes[0].label === 'Research & Development', 'literal ampersand');
  check(labels.nodes[1].label === 'X Y', 'plain text line breaks');
  const explicit = await parseFlow('graph TD; A@{ shape: rect, label: "Scan" } --> B');
  check(explicit.nodes[0].label === 'Scan' && explicit.nodes[0].shape === 'rect', 'shape metadata');
  const hundred = Array.from({ length: 100 }, (_, i) => 'N' + i).join('; ');
  check((await parseFlow('graph TD; ' + hundred)).nodes.length === 100, '100 nodes');
  check((await parseFlow('flowchart TD; ' + 'A <--> B;'.repeat(100))).edges.length === 200, '200 arrows');
  const grouped = ['flowchart LR', 'subgraph Work [Orders]', 'direction TB', 'A["收件"]',
    'subgraph Checks', 'B{Review}', 'end', 'end', 'A -->|ready| B', 'B --> C([Done])'].join('\n');
  check(JSON.stringify(await parseFlow(grouped)) === JSON.stringify(first), 'nested grouping keeps cross-group links');
  check((await parseFlow('graph TD\nsubgraph Team\nA\nB\nend')).edges.length === 0, 'grouping adds no links');

  await rejects(' ', /Paste/);
  await rejects('sequenceDiagram\nA->>B: test', /flowchart/);
  await rejects('flowchart LR\nA -->', /syntax/);
  await rejects('flowchart LR; A --- B', /directed/);
  await rejects('flowchart LR; A ~~~ B', /directed/);
  await rejects('flowchart LR; A --x B', /directed/);
  await rejects('flowchart LR; A --o B', /directed/);
  await rejects('flowchart LR; A --> B; click B callback', /click/);
  await rejects(grouped + '\nWork --> C', /subgraph ID/);
  await rejects(grouped + '\nA --> Checks', /subgraph ID/);
  await rejects(grouped + '\nChecks[Label]', /distinct IDs/);
  await rejects('flowchart LR\nsubgraph Work\nA --> B', /syntax/);
  await rejects('%%{init: {}}%%\ngraph TD; A --> B', /directives/);
  await rejects('---\ntitle: test\n---\ngraph LR; A --> B', /front matter/);
  await rejects('graph LR; A["<b>Bold</b>"]', /plain text/);
  await rejects('graph TD; ' + hundred + '; N100', /100 nodes/);
  await rejects('flowchart LR; ' + 'A --> B;'.repeat(201), /200 directed/);
  await rejects('flowchart LR; ' + 'A <--> B;'.repeat(101), /200 directed/);
  await rejects('graph TD; ' + 'A'.repeat(24_000), /24,000/);
  check(JSON.stringify(await parseFlow(graph)) === JSON.stringify(first), 'repeat after errors');
  return checks;
}
