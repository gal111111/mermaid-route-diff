import { checkRoute } from './compare.js';

/** IDs that every route used to visit, but at least one new route skips. */
export function lostRequirements(before, after, start, end) {
  const lost = [];
  // A deleted step can still be bypassed. Only the original graph supplies
  // candidates, and both checks must establish a reachable destination.
  for (const { id } of before.nodes) {
    if (id === start || id === end) continue;
    if (checkRoute(before, start, id, end).status === 'required' &&
        checkRoute(after, start, id, end).status === 'bypass') {
      lost.push(id);
    }
  }
  return lost.sort();
}
