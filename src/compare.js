// Use code unit order so a browser's locale and the source declaration order
// cannot change which equally short route or parallel label pair is shown.
function order(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function edgeGroups(edges) {
  const groups = new Map();
  for (const edge of edges) {
    const key = JSON.stringify([edge.from, edge.to]);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(edge);
  }
  return groups;
}

function compareEdges(before, after) {
  const left = edgeGroups(before);
  const right = edgeGroups(after);
  const result = { added: [], removed: [], changed: [] };
  const pairs = new Set([...left.keys(), ...right.keys()]);
  const byLabel = (a, b) => order(a.label, b.label);
  for (const key of [...pairs].sort()) {
    // Cancel identical arrows one at a time before interpreting the remaining
    // labels as edits. Parallel arrows have no other identity in this model.
    const a = (left.get(key) ?? []).sort(byLabel);
    const b = (right.get(key) ?? []).sort(byLabel);
    const oldLabels = [];
    const newLabels = [];
    let i = 0;
    let j = 0;
    while (i < a.length && j < b.length) {
      const diff = byLabel(a[i], b[j]);
      if (diff < 0) oldLabels.push(a[i++]);
      else if (diff > 0) newLabels.push(b[j++]);
      else {
        i++;
        j++;
      }
    }
    while (i < a.length) oldLabels.push(a[i++]);
    while (j < b.length) newLabels.push(b[j++]);
    const edits = Math.min(oldLabels.length, newLabels.length);
    for (let k = 0; k < edits; k++) {
      result.changed.push({ before: oldLabels[k], after: newLabels[k] });
    }
    result.removed.push(...oldLabels.slice(edits));
    result.added.push(...newLabels.slice(edits));
  }
  return result;
}

/** Compare node identities and the multiset of directed, labeled arrows. */
export function compare(before, after) {
  const left = new Map(before.nodes.map(node => [node.id, node]));
  const right = new Map(after.nodes.map(node => [node.id, node]));
  const nodes = { added: [], removed: [], changed: [] };
  const ids = new Set([...left.keys(), ...right.keys()]);
  for (const id of [...ids].sort()) {
    const a = left.get(id);
    const b = right.get(id);
    if (!a) nodes.added.push(b);
    else if (!b) nodes.removed.push(a);
    else if (a.label !== b.label || a.shape !== b.shape) {
      nodes.changed.push({ before: a, after: b });
    }
  }
  return { nodes, edges: compareEdges(before.edges, after.edges) };
}

function shortestPath(neighbors, start, end, excluded) {
  const parent = new Map([[start, null]]);
  const queue = [start];
  for (let i = 0; i < queue.length; i++) {
    const current = queue[i];
    if (current === end) {
      const path = [];
      for (let node = end; node !== null; node = parent.get(node)) path.push(node);
      return path.reverse();
    }
    for (const next of neighbors.get(current)) {
      if (next === excluded || parent.has(next)) continue;
      parent.set(next, current);
      queue.push(next);
    }
  }
  return [];
}

/** Test structural reachability only. Arrow labels do not constrain traversal. */
export function checkRoute(graph, start, via, end) {
  const selected = [start, via, end];
  if (selected.some(id => typeof id !== 'string' || !id.trim()) ||
      new Set(selected).size !== selected.length) {
    return { status: 'invalid', path: [], missing: [] };
  }

  const neighbors = new Map(graph.nodes.map(node => [node.id, []]));
  const missing = selected.filter(id => !neighbors.has(id));
  if (!neighbors.has(start) || !neighbors.has(end)) {
    return { status: 'missing', path: [], missing };
  }
  for (const { from, to } of graph.edges) {
    if (neighbors.has(from) && neighbors.has(to)) neighbors.get(from).push(to);
  }
  for (const targets of neighbors.values()) targets.sort();

  // Even a longer alternative route disproves the required-step guarantee.
  const bypass = shortestPath(neighbors, start, end, via);
  if (bypass.length) return { status: 'bypass', path: bypass, missing };
  const path = shortestPath(neighbors, start, end);
  return { status: path.length ? 'required' : 'unreachable', path, missing };
}
