import { lostRequirements } from './required.js';
import { routePath } from './impact.js';

const copy = {
  en: {
    title: 'Mermaid route review', before: 'Before', after: 'After',
    lost: 'Newly skippable steps between these endpoints',
    start: 'Start', via: 'Required step', end: 'Destination', absent: 'Missing IDs',
    required: 'Every route passes through the selected step.',
    bypass: 'A route skips the selected step.',
    unreachable: 'No directed route reaches the destination.',
    missing: 'A route endpoint is missing.',
    invalid: 'Select three distinct nodes to check the route.',
    newBypass: 'New bypass. The proposed route can skip a previously required step.',
    existing: 'Pre-existing bypass. Both diagrams allow the step to be skipped.',
    restored: 'The proposed diagram now requires the step on every route.',
    noBaseline: 'The proposed diagram allows a bypass. The original route was unavailable.',
    changes: 'Graph changes', none: 'No node or arrow changes.',
    added: 'Added', removed: 'Removed', changed: 'Changed',
    node: 'Node', arrow: 'Arrow', blank: '(unlabeled)', more: 'Additional changes omitted',
    note: 'Structural check only. Arrow labels are shown as text. Conditions and runtime behavior are not evaluated.',
  },
  zh: {
    title: 'Mermaid 流程审查', before: '修改前', after: '修改后',
    lost: '这两个端点之间现在可以跳过的原必经步骤',
    start: '起点', via: '必经步骤', end: '终点', absent: '缺失的 ID',
    required: '所有路径都经过所选步骤。',
    bypass: '存在跳过所选步骤的路径。',
    unreachable: '没有通往终点的有向路径。',
    missing: '缺少起点或终点。',
    invalid: '请选择三个不同的节点来检查路径。',
    newBypass: '新增绕行路径。修改后可以跳过原本必经的步骤。',
    existing: '原有绕行路径。两个版本都可以跳过所选步骤。',
    restored: '修改后所有路径都必须经过所选步骤。',
    noBaseline: '修改后存在绕行路径。原图中没有可供比较的完整路径。',
    changes: '流程图变更', none: '节点和箭头均无变化。',
    added: '新增', removed: '删除', changed: '修改',
    node: '节点', arrow: '箭头', blank: '（无标签）', more: '其余未列出的变更数',
    note: '只检查流程图结构。箭头标签仅作展示，不判断条件是否成立或实际运行结果。',
  },
};

function names(graph) {
  const labels = new Map(graph.nodes.map(({ id, label }) => [id, label]));
  return id => {
    const label = labels.get(id);
    return label && label !== id ? `${label} (${id})` : id;
  };
}

/** Plain text for UI textContent. Compare keeps the orders and counts stable. */
export function changes({ before, after, diff, lang }) {
  const t = copy[lang] ?? copy.en;
  const oldName = names(before);
  const newName = names(after);
  const rows = [];
  const link = (edge, name) => `${name(edge.from)} → ${name(edge.to)}`;
  const edit = (a, b) => `${a || t.blank} → ${b || t.blank}`;
  for (const kind of ['added', 'removed']) {
    const name = kind === 'added' ? newName : oldName;
    for (const node of diff.nodes[kind]) {
      rows.push({ kind, text: `${t.node} · ${name(node.id)} · ${node.shape}` });
    }
    for (const edge of diff.edges[kind]) {
      const label = edge.label ? ` · ${edge.label}` : '';
      rows.push({ kind, text: `${t.arrow} · ${link(edge, name)}${label}` });
    }
  }
  for (const { before: a, after: b } of diff.nodes.changed) {
    const fields = [`${t.node} ${a.id}`];
    if (a.label !== b.label) fields.push(edit(a.label, b.label));
    if (a.shape !== b.shape) fields.push(edit(a.shape, b.shape));
    rows.push({ kind: 'changed', text: fields.join(' · ') });
  }
  for (const { before: a, after: b } of diff.edges.changed) {
    rows.push({ kind: 'changed', text: `${t.arrow} · ${link(b, newName)} · ${edit(a.label, b.label)}` });
  }
  return rows;
}

// Pad a CommonMark code span with spaces and use a delimiter longer than
// every run in the content. Neutralize mentions even in plain-text previews.
function code(value) {
  const text = String(value || '—')
    .replace(/[\x00-\x1f\x7f-\x9f\u2028-\u202e\u2066-\u2069]/g, ' ')
    .replaceAll('@', '＠');
  let width = 1;
  for (const match of text.matchAll(/`+/g)) width = Math.max(width, match[0].length + 1);
  const fence = '`'.repeat(width);
  return fence + ' ' + text + ' ' + fence;
}

function verdict(previous, next, t) {
  if (next === 'bypass') {
    if (previous === 'bypass') return t.existing;
    if (previous === 'required') return t.newBypass;
    return t.noBaseline;
  }
  if (previous === 'bypass' && next === 'required') return t.restored;
  return t[next];
}

function routeSummary(graph, check, t) {
  const name = names(graph);
  const pieces = [t[check.status]];
  if (check.path.length) pieces.push(code(check.path.map(name).join(' → ')));
  if (check.missing.length) pieces.push(t.absent + ' ' + code(check.missing.join(', ')));
  return pieces.join(' ');
}

function blockIds(blocks, lang, t) {
  // Identify the chosen pair without exporting filenames or section titles.
  return blocks.map((n, i) => Number.isInteger(n)
    ? (i ? t.after : t.before) + (lang === 'zh' ? ' · 代码块 ' : ' · Mermaid block ') + n
    : '').filter(Boolean).join(' → ');
}

/** Bound the display, never the number of endpoint pairs checked. */
export function impactReport({ before, after, impact, blocks = [], lang = 'en' }) {
  const t = copy[lang] ?? copy.en;
  const zh = lang === 'zh';
  const pair = blockIds(blocks, lang, t);
  const lines = [
    zh ? '## Mermaid 全图可达性' : '## Mermaid route impact', '',
    ...(pair ? [pair, ''] : []),
    zh ? '仅比较两个版本共有的不同起终点。每项展示一条最短路线。'
       : 'Only distinct endpoints shared by both versions are compared. Each entry shows one shortest path.', '',
  ];
  const ids = new Set(before.nodes.map(n=>n.id));
  if (after.nodes.filter(n=>ids.has(n.id)).length < 2) {
    lines.push(zh ? '**共有节点不足两个，无法比较。**' : '**No comparable pairs. Fewer than two shared nodes.**', '');
  }
  for (const [pairs, graph, heading, version] of [
    [impact.lost, before, zh ? '不再可达' : 'No longer reachable', t.before],
    [impact.gained, after, zh ? '新增可达' : 'Newly reachable', t.after],
  ]) {
    lines.push('### ' + heading + ' (' + pairs.length + ')', '');
    const name = names(graph);
    let shown = 0, budget = 28_000;
    for (const { from, to } of pairs.slice(0, 20)) {
      const path = routePath(graph, from, to).map(name).join(' → ');
      const endpoints = '- ' + code(from) + ' → ' + code(to);
      const detail = ' · ' + version + ' ' + code(path);
      if (endpoints.length + detail.length > budget) break;
      lines.push(endpoints + detail);
      budget -= endpoints.length + detail.length + 1;
      shown++;
    }
    if (pairs.length > shown) lines.push('- ' + t.more + ' · ' + (pairs.length - shown));
    if (pairs.length) lines.push('');
  }
  return [...lines, '> ' + t.note].join('\n');
}

/** A standalone PR comment. Use only fixed strings outside of code spans. */
export function report({ before, after, diff, selection, checks, blocks = [], lang = 'en' }) {
  const t = copy[lang] ?? copy.en;
  const [start, via, end] = selection;
  const [previous, next] = checks;
  const lost = lostRequirements(before, after, start, end);
  const rows = changes({ before, after, diff, lang });
  const pair = blockIds(blocks, lang, t);
  const lines = [
    '## ' + t.title, '',
    '**' + verdict(previous.status, next.status, t) + '**', '',
    ...(pair ? [pair, ''] : []),
    `${t.start} ${code(start)} · ${t.via} ${code(via)} · ${t.end} ${code(end)}`, '',
    `- **${t.before}** ${routeSummary(before, previous, t)}`,
    `- **${t.after}** ${routeSummary(after, next, t)}`, '',
    ...(lost.length ? [`**${t.lost} (${lost.length})** ` + lost.map(code).join(', '), ''] : []),
    '> ' + t.note, '',
    `### ${t.changes} (${rows.length})`, '',
  ];
  if (!rows.length) lines.push(t.none);
  // One long node label may be repeated across many changed arrows. Leave
  // room for the reviewer's own remarks and never split a Markdown delimiter.
  let length = lines.join('\n').length;
  for (const [i, { kind, text }] of rows.entries()) {
    const line = `- **${t[kind]}** ${code(text)}`;
    length += line.length + 1;
    if (length > 60_000) {
      lines.push(`- ${t.more} · ${rows.length - i}`);
      break;
    }
    lines.push(line);
  }
  return lines.join('\n');
}
