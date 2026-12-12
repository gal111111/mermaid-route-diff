function adjacency({ nodes, edges }) {
  const neighbors = new Map(nodes.map(({ id }) => [id, []]));
  for (const { from, to } of edges) {
    if (neighbors.has(to)) neighbors.get(from)?.push(to);
  }
  // Break ties by UTF-16 code unit order, independent of locale and declaration order.
  for (const ids of neighbors.values()) ids.sort();
  return neighbors;
}

// One breadth-first traversal gives both reachability and shortest paths.
function parents(neighbors, from) {
  const tree = new Map([[from, null]]);
  const queue = [from];
  for (const id of queue) {
    for (const next of neighbors.get(id)) {
      if (tree.has(next)) continue;
      tree.set(next, id);
      queue.push(next);
    }
  }
  return tree;
}

/** Compare directed reachability for distinct, shared endpoints. Either
 * revision can use its own intermediate nodes, even if their IDs changed. */
export function routeImpact(before, after) {
  const left = adjacency(before);
  const right = adjacency(after);
  const ids = [...left.keys()].filter(id => right.has(id)).sort();
  const gained = [], lost = [];
  for (const from of ids) {
    const oldPaths = parents(left, from);
    const newPaths = parents(right, from);
    for (const to of ids) {
      if (from === to || oldPaths.has(to) === newPaths.has(to)) continue;
      (newPaths.has(to) ? gained : lost).push({ from, to });
    }
  }
  return { gained, lost };
}

/** Return a shortest route including both endpoints, or [] when unavailable. */
export function routePath(graph, from, to) {
  const neighbors = adjacency(graph);
  if (!neighbors.has(from) || !neighbors.has(to)) return [];
  const tree = parents(neighbors, from);
  if (!tree.has(to)) return [];
  const path = [];
  for (let id = to; id !== null; id = tree.get(id)) path.push(id);
  return path.reverse();
}
