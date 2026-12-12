import mermaid from 'mermaid';

const MAX_SOURCE = 24_000;
const MAX_NODES = 100;
const MAX_EDGES = 200;
const edgeLimit = 'Use at most 200 directed arrows. A two-way link counts twice.';

mermaid.initialize({
  startOnLoad: false,
  securityLevel: 'strict',
  htmlLabels: false,
  dompurifyConfig: { ALLOWED_TAGS: [], ALLOWED_ATTR: [] },
  maxTextSize: MAX_SOURCE,
  maxEdges: MAX_EDGES,
});

// FlowDB returns escaped text, including private placeholders for Mermaid's
// #name; and #number; escapes. Decode text without creating HTML elements.
const htmlTag = /<\/?[a-z][\w:-]*(?:\s[^<>]*)?\/?>/i;
const entities = new Map([
  ['amp', '&'], ['lt', '<'], ['gt', '>'], ['quot', '"'], ['apos', "'"], ['nbsp', ' '],
]);
function plain(value) {
  if (typeof value !== 'string') throw new Error('Use plain text for all labels.');
  const text = value
    .replace(/ﬂ°°?(\w+)¶ß/g, (_, name) => {
      if (/^\d+$/.test(name)) {
        const code = Number(name);
        if (code >= 32 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff)) {
          return String.fromCodePoint(code);
        }
      }
      return entities.get(name) ?? '#' + name + ';';
    })
    .replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (_, name) => entities.get(name));
  if (htmlTag.test(text)) throw new Error('Use plain text labels without HTML.');
  return text;
}

// Keep both classic notation and common @{ shape: ... } declarations
// comparable. An implicit node and an explicit rectangle are the same shape.
const shapeAliases = new Map();
for (const [shape, ...aliases] of [
  ['rect', 'square', 'rectangle', 'process', 'proc'],
  ['diamond', 'decision', 'diam', 'question'],
  ['round', 'rounded', 'event'],
  ['stadium', 'terminal', 'pill'],
  ['cylinder', 'cyl', 'db', 'database'],
  ['circle', 'circ'],
  ['hexagon', 'hex', 'prepare'],
  ['doublecircle', 'double-circle', 'dbl-circ'],
  ['subroutine', 'subprocess', 'subproc', 'framed-rectangle', 'fr-rect'],
  ['lean_right', 'lean-right', 'lean-r', 'in-out'],
  ['lean_left', 'lean-left', 'lean-l', 'out-in'],
  ['trapezoid', 'priority', 'trapezoid-bottom', 'trap-b'],
  ['inv_trapezoid', 'manual', 'trapezoid-top', 'inv-trapezoid', 'trap-t'],
]) {
  for (const alias of aliases) shapeAliases.set(alias, shape);
}

const header = /^\s*(?:flowchart|graph)(?=\s|;|$)/;
const comments = /^[ \t]*%%.*$/gm;

// Only index top-level fences. Headings and examples inside another code
// block are literal content. Mermaid runs later, on the chosen body alone.
export function listDiagrams(input) {
  if (typeof input !== 'string') throw new Error('Paste a Mermaid flowchart.');
  if (input.length > MAX_SOURCE) throw new Error('Use at most 24,000 characters per input including Markdown.');
  const text = input.replace(/^\uFEFF/, '');
  // In a raw flowchart a fence can be part of a multiline node label.
  // A sentence starting with "graph changes" is still Markdown prose.
  const first = text.replace(comments, '').trimStart().split(/[\r\n;]/, 1)[0].trimEnd();
  if (/^(?:flowchart|graph)(?:[ \t]+(?:TD|TB|LR|BT|RL)\b.*)?$/.test(first)) {
    return [];
  }
  const lines = text.split(/\r\n?|\n/);
  const diagrams = [];
  let open, heading = '';
  for (const [i, line] of lines.entries()) {
    if (!open) {
      const title = /^ {0,3}#{1,6}(?=[ \t]|$)/.exec(line);
      if (title) {
        heading = line.slice(title[0].length).trimEnd().replace(/[ \t]#+$/, '').trim();
        continue;
      }
    }
    const match = /^ {0,3}(`{3,}|~{3,})/.exec(line);
    if (!match) continue;
    const marker = match[1];
    const info = line.slice(match[0].length);
    if (open) {
      if (!marker.startsWith(open.marker) || !/^[ \t]*$/.test(info)) continue;
      if (open.mermaid) {
        diagrams.push({
          number: diagrams.length + 1,
          line: open.start + 1,
          heading,
          source: lines.slice(open.start, i).join('\n'),
        });
      }
      open = null;
    } else {
      if (marker[0] === '`' && info.includes('`')) continue;
      const mermaid = /^[ \t]*mermaid(?:[ \t]|$)/i.test(info);
      open = { marker, mermaid, start: i + 1 };
    }
  }
  if (open) throw new Error('Close the Markdown code fence opened on line ' + open.start + '.');
  return diagrams;
}

function diagramSource(input, number) {
  const diagrams = listDiagrams(input);
  if (!input.trim()) throw new Error('Paste a Mermaid flowchart.');
  if (number === undefined && diagrams.length > 1) {
    throw new Error('Found multiple Mermaid blocks. Choose a diagram number.');
  }
  const count = diagrams.length || 1;
  if (number !== undefined && (!Number.isInteger(number) || number < 1 || number > count)) {
    throw new Error('Choose a diagram number from 1 to ' + count + '.');
  }
  return diagrams[(number ?? 1) - 1] ?? { source: input, line: 1 };
}

// ZIP exports use the same extraction as the parser to omit surrounding prose.
export function diagramText(input, number) {
  return diagramSource(input, number).source;
}

async function readFlow(text, number) {
  const { source, line: firstLine } = diagramSource(text, number);
  if (/%%\s*\{/.test(source) || /^\s*---/.test(source)) {
    throw new Error('Remove Mermaid directives and front matter before comparing.');
  }
  // Ignore ordinary comment lines while retaining line breaks for syntax errors.
  const code = source.replace(/\r\n?/g, '\n').replace(comments, '');
  if (!header.test(code)) {
    throw new Error('Start with “flowchart LR” or “graph TD”, or paste a Markdown block labeled mermaid.');
  }
  if (/(?:^|;)\s*click\b/im.test(code)) throw new Error('Remove click actions before comparing.');
  const input = code.replace(/<br\s*\/?>/gi, ' ');
  if (htmlTag.test(input)) throw new Error('Use plain text labels without HTML.');

  let db;
  try {
    // Only read the parsed data. Never render supplied markup or bind actions.
    ({ db } = await mermaid.mermaidAPI.getDiagramFromText(input));
  } catch (error) {
    if (error.message?.startsWith('Edge limit exceeded')) throw new Error(edgeLimit);
    const line = error.hash?.loc?.first_line;
    // Mermaid trims away leading blank lines, including stripped comments.
    const leading = code.match(/^\s*/)[0].split('\n').length - 1;
    const at = Number.isInteger(line) && line > 0 ? ' near line ' + (firstLine - 1 + leading + line) : '';
    throw new Error('Invalid Mermaid syntax' + at + '. Check brackets, quotes and arrows.');
  }
  const vertices = db.getVertices();
  const links = db.getEdges();
  // FlowDB already lists the real nodes and links at every nesting depth.
  // Group membership adds no route, and a link to a group has no single
  // destination. Check links first because they also create implicit nodes.
  const groups = new Set();
  for (const { id, title } of db.getSubGraphs()) {
    plain(title);
    groups.add(id);
  }
  for (const { start, end } of links) {
    if (groups.has(start) || groups.has(end)) {
      throw new Error('Arrows cannot connect to a subgraph ID. Connect specific nodes inside the group.');
    }
  }
  for (const id of groups) {
    if (vertices.has(id)) {
      throw new Error('Use distinct IDs for nodes and subgraphs. Remove group styles or metadata that create a node with the same ID.');
    }
  }
  if (!vertices.size) throw new Error('Add at least one node to the flowchart.');
  if (vertices.size > MAX_NODES) throw new Error('Use at most 100 nodes per diagram.');

  const nodes = Array.from(vertices.values(), vertex => {
    if (vertex.haveCallback || vertex.link != null || vertex.icon || vertex.img) {
      throw new Error('Use plain nodes without click actions, icons or images.');
    }
    return {
      id: vertex.id,
      label: plain(vertex.text ?? vertex.id),
      shape: shapeAliases.get(vertex.type) ?? vertex.type ?? 'rect',
    };
  });
  const edges = [];
  for (const edge of links) {
    const twoWay = edge.type === 'double_arrow_point';
    if (edge.stroke === 'invisible' || (!twoWay && edge.type !== 'arrow_point')) {
      throw new Error('Use directed arrows such as -->. Undirected, invisible, circle and cross links are unsupported.');
    }
    const { start: from, end: to } = edge;
    if (!vertices.has(from) || !vertices.has(to)) {
      throw new Error('Every arrow must connect two existing nodes. Check for conflicting IDs.');
    }
    const label = plain(edge.text);
    edges.push({ from, to, label });
    if (twoWay) edges.push({ from: to, to: from, label });
    if (edges.length > MAX_EDGES) throw new Error(edgeLimit);
  }
  return { nodes, edges };
}

// Mermaid's parser owns shared state. Snapshot each graph before allowing a
// subsequent parse and keep the queue usable after a syntax error.
let pending = Promise.resolve();
export async function parseFlow(source, number) {
  const next = pending.then(() => readFlow(source, number));
  pending = next.catch(() => {});
  return next;
}
