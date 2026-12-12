import dagre from '@dagrejs/dagre';

const ns = 'http://www.w3.org/2000/svg';
const colors = {
  stable: ['#6b7287', '#ffffff', '#292d41', '#b6bace'],
  added: ['#06845d', '#e3faef', '#066043', '#18a475'],
  removed: ['#c84a58', '#fff0f0', '#9f3040', '#dc6974'],
  changed: ['#96600d', '#fff3d4', '#704505', '#bd8329'],
};
const marks = {added: '+', removed: '−', changed: '~', stable: ''};

function element(tag, attrs, text) {
  const item = document.createElementNS(ns, tag);
  for (const [key, value] of Object.entries(attrs)) item.setAttribute(key, value);
  if (text !== undefined) item.textContent = text;
  return item;
}

function compact(s, length) {
  const chars = Array.from(s.replace(/\s+/g, ' '));
  return chars.length <= length ? chars.join('') : chars.slice(0, length - 1).join('') + '…';
}

function curved(points) {
  let d = 'M ' + points[0].x + ' ' + points[0].y;
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i], b = points[i + 1];
    d += ' Q ' + a.x + ' ' + a.y + ' ' + (a.x + b.x) / 2 + ' ' + (a.y + b.y) / 2;
  }
  return d + ' L ' + points.at(-1).x + ' ' + points.at(-1).y;
}

export function diagram({before, after, diff, checks, selection, lang, trace}, mode, vertical) {
  const zh = lang === 'zh';
  const left = mode === 'before';
  const base = left ? before : after;
  const check = checks[left ? 0 : 1];
  const all = mode === 'diff';
  const status = new Map();
  for (const key of ['nodes', 'edges']) {
    for (const item of diff[key].added) status.set(item, 'added');
    for (const item of diff[key].removed) status.set(item, 'removed');
    for (const pair of diff[key].changed) status.set(left ? pair.before : pair.after, 'changed');
  }
  const nodes = all ? [...after.nodes, ...diff.nodes.removed] : base.nodes;
  const edges = all ? [...after.edges, ...diff.edges.removed] : base.edges;
  // Use internal numeric keys for layout, never user-supplied DOM IDs.
  const ids = new Map(nodes.map((n, i) => [n.id, 'n' + i]));
  const names = new Map(nodes.map(n => [n.id, n.label]));
  const ctx = document.createElement('canvas').getContext('2d');
  const graph = new dagre.graphlib.Graph({multigraph: true})
    .setGraph({rankdir: vertical ? 'TB' : 'LR', nodesep: vertical ? 26 : 42,
               ranksep: vertical ? 37 : 46, edgesep: 23, marginx: 24, marginy: 24})
    .setDefaultEdgeLabel(() => ({}));
  const title = {diff: zh ? '合并对比' : 'Combined changes', before: zh ? '修改前' : 'Before',
                 after: zh ? '修改后' : 'After'}[mode];
  const routePairs = new Set();
  const path = trace ? (all || mode === trace.version ? trace.path : [])
    : check.status === 'bypass' ? check.path : [];
  if (path.length) {
    for (let i = 1; i < path.length; i++) {
      const e = edges.find(e => e.from === path[i - 1] && e.to === path[i]);
      if (e) routePairs.add(e);
    }
  }
  ctx.font = '600 15px system-ui';
  for (const node of nodes) {
    const text = compact(node.label || node.id, 22);
    const diamond = node.shape === 'diamond';
    const width = Math.max(80, Math.ceil(ctx.measureText(text).width) + (diamond ? 62 : 36));
    graph.setNode(ids.get(node.id), {width, height: diamond ? 75 : 46, node, text});
  }
  ctx.font = '500 12px system-ui';
  const ordered = [...edges].sort((a,b) => Number(status.get(a) === 'removed') - Number(status.get(b) === 'removed'));
  ordered.forEach((edge, i) => {
    const text = compact(edge.label, 20);
    graph.setEdge(ids.get(edge.from), ids.get(edge.to), {
      edge, text, width: text ? Math.ceil(ctx.measureText(text).width) + 14 : 0,
      height: text ? 22 : 0, labelpos: 'c',
    }, 'e' + i);
  });
  dagre.layout(graph);
  // Dagre clips at a rectangular boundary. Extend the connection to
  // the actual diamond border so the arrow touches the decision node.
  function clip(point, box) {
    if (box.node.shape !== 'diamond') return;
    const dx = point.x - box.x, dy = point.y - box.y;
    const length = Math.abs(dx) / (box.width / 2) + Math.abs(dy) / (box.height / 2);
    if (length) { point.x = box.x + dx / length; point.y = box.y + dy / length; }
  }
  for (const edge of graph.edges()) {
    const {points} = graph.edge(edge);
    clip(points[0], graph.node(edge.v));
    clip(points.at(-1), graph.node(edge.w));
  }
  const {width, height} = graph.graph();
  const svg = element('svg', {
    xmlns: ns, viewBox: '0 0 ' + width + ' ' + height, width, height,
    'font-family': 'system-ui, sans-serif', role: 'img', 'aria-label': title,
  });
  svg.append(element('title', {}, title));
  const description = trace && path.length
    ? (trace.version === 'before' ? (zh ? '修改前' : 'Before') : (zh ? '修改后' : 'After')) + ' · ' + path.map(id => names.get(id)).join(' → ') + '. '
    : '';
  svg.append(element('desc', {}, description + edges.map(e => names.get(e.from) + ' → ' + names.get(e.to) +
    (e.label ? ' (' + e.label + ')' : '')).join('; ')));
  const defs = element('defs', {});
  svg.append(defs);
  for (const [kind, palette] of Object.entries(colors)) {
    const marker = element('marker', {id: 'head-' + kind, viewBox: '0 0 10 10',
      refX: 9, refY: 5, markerWidth: 9, markerHeight: 9, markerUnits: 'userSpaceOnUse', orient: 'auto'});
    marker.append(element('path', {d: 'M0 0 L10 5 L0 10 Z', fill: palette[0]}));
    defs.append(marker);
  }
  const labels = [];
  for (const key of graph.edges()) {
    const {edge, points, text, x, y, width: w} = graph.edge(key);
    const kind = status.get(edge) ?? 'stable';
    const [stroke] = colors[kind];
    const d = curved(points);
    const attrs = {d, fill: 'none', 'stroke-linecap': 'round'};
    if (routePairs.has(edge)) {
      svg.append(element('path', {...attrs, stroke: '#b8a6ff', opacity: '.43', 'stroke-width': 9}));
    }
    const line = element('path', {...attrs, stroke, 'stroke-width': kind === 'stable' ? 1.75 : 2.3,
      'stroke-dasharray': kind === 'removed' ? '5 5' : 'none', 'marker-end': 'url(#head-' + kind + ')'});
    line.append(element('title', {}, edge.from + ' → ' + edge.to + ' ' + edge.label));
    svg.append(line);
    if (text) {
      labels.push(element('rect', {x: x-w/2, y:y-10, width:w, height:20, rx:5, fill:'#fff'}));
      labels.push(element('text', {x, y:y+4, fill:kind === 'stable' ? '#52576b' : stroke,
        'text-anchor':'middle', 'font-size':12, 'font-weight':500}, text));
    }
  }
  svg.append(...labels);
  for (const key of graph.nodes()) {
    const {node, text, x, y, width:w, height:h} = graph.node(key);
    const kind = status.get(node) ?? 'stable';
    const required = trace ? node.id === path[0] || node.id === path.at(-1) : node.id === selection[1];
    const [accent, fill, ink, stroke] = colors[kind];
    const group = element('g', {transform:'translate(' + x + ' ' + y + ')'});
    group.append(element('title', {}, node.id + ' · ' + node.label + ' · ' + node.shape));
    const highlight = required && kind === 'stable';
    const attrs = {stroke: highlight ? '#7650e8' : stroke, 'stroke-width':highlight ? 2 : 1.55,
      fill: highlight ? '#f1ecff' : fill, 'stroke-linejoin':'round'};
    if (node.shape === 'diamond') {
      group.append(element('polygon', {...attrs, points: [[-w/2,0],[0,-h/2],[w/2,0],[0,h/2]].join(' ')}));
    } else {
      group.append(element('rect', {...attrs, x:-w/2, y:-h/2, width:w, height:h,
        rx: ['stadium','circle','doublecircle'].includes(node.shape) ? h/2 : 10}));
    }
    group.append(element('text', {'text-anchor':'middle', y:5, fill:highlight?'#5428b8':ink,
      'font-size':15, 'font-weight':600}, text));
    if (marks[kind]) {
      const dx = node.shape === 'diamond' ? w/4 : w/2 - 4;
      const dy = node.shape === 'diamond' ? -h/4 : -h/2 + 2;
      group.append(element('circle', {cx:dx, cy:dy, r:9, fill:accent, stroke:'#fff', 'stroke-width':1.5}));
      group.append(element('text', {x:dx, y:dy+4.6, fill:'#fff', 'font-weight':700, 'font-size':14,
        'text-anchor':'middle'}, marks[kind]));
    }
    svg.append(group);
  }
  return svg;
}
