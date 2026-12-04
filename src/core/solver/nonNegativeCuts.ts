import type { EquationSystem } from './equations';
import type { InvariantSum, RoadResult } from './result';

interface Edge {
  to: number;
  remaining: number;
  reverse: Edge;
}

function reachable(graph: Edge[][], start: number, stop?: number) {
  const queue = [start];
  const visited = new Set(queue);
  const parents = new Map<number, Edge>();
  for (let index = 0; index < queue.length && !visited.has(stop ?? -1); index++) {
    for (const edge of graph[queue[index]]) {
      if (!(edge.remaining > 0) || visited.has(edge.to)) continue;
      visited.add(edge.to);
      parents.set(edge.to, edge);
      queue.push(edge.to);
    }
  }
  return { visited, parents };
}

/**
 * Finds all-positive invariant sums via directed cuts, including cuts wider than the
 * display search. An inbound-only cut fixes the total entering it at minus its net
 * boundary inflow after subtracting known roads. The cut itself verifies each claim.
 */
export function nonNegativeCutEvidence(
  system: EquationSystem, results: Record<string, RoadResult>, tolerance: number,
) {
  const junctionCount = system.rowJunctionIds.length;
  const junctionIndex = new Map(system.rowJunctionIds.map((id, index) => [id, index]));
  const roads = system.network.roads.filter(road => results[road.id].status === 'unresolved').map(road => ({
    id: road.id, from: junctionIndex.get(road.sourceId)!, to: junctionIndex.get(road.targetId)!,
  }));
  const net = system.equations.map(({ terms, boundary }) => terms.reduce(
    (sum, term) => sum - term.coefficient * (results[term.roadId].value ?? 0), boundary,
  ));
  if (!net.every(Number.isFinite)) return null;
  // Keep residual routing within the finite numeric range, even if several
  // large supplies share a single unbounded road. Certificates use the raw net.
  const scale = net.reduce((max, value) => Math.max(max, Math.abs(value)), 1);
  const divisor = scale > Number.MAX_VALUE / Math.max(1, net.length) ? scale : 1;
  const source = junctionCount;
  const sink = source + 1;
  const graph: Edge[][] = Array.from({ length: junctionCount + 2 }, () => []);

  function addEdge(from: number, to: number, remaining: number) {
    const edge = { to, remaining } as Edge;
    const reverse = { to: from, remaining: 0, reverse: edge };
    edge.reverse = reverse;
    graph[from].push(edge);
    graph[to].push(reverse);
  }

  for (const { from, to } of roads) addEdge(from, to, Infinity);
  for (const [index, balance] of net.entries()) {
    if (balance > 0) addEdge(source, index, balance / divisor);
    else if (balance < 0) addEdge(index, sink, -balance / divisor);
  }

  // Shortest augmenting paths (Edmonds–Karp). Road bounds are deliberately excluded:
  // the witness graph is used to find exact non-negativity certificates.
  let search = reachable(graph, source, sink);
  while (search.visited.has(sink)) {
    const path: Edge[] = [];
    for (let vertex = sink; vertex !== source;) {
      const edge = search.parents.get(vertex)!;
      path.push(edge);
      vertex = edge.reverse.to;
    }
    const flow = path.reduce((remaining, edge) => Math.min(remaining, edge.remaining), Infinity);
    for (const edge of path) {
      edge.remaining -= flow;
      edge.reverse.remaining += flow;
    }
    search = reachable(graph, source, sink);
  }

  function invariantCut(inside: Set<number>): InvariantSum | undefined {
    if (roads.some(({ from, to }) => inside.has(from) && !inside.has(to))) return;
    const roadIds = roads.filter(({ from, to }) => !inside.has(from) && inside.has(to)).map(({ id }) => id);
    const sum = net.reduce((total, value, index) => inside.has(index) ? total - value : total, 0);
    if (roadIds.length && Number.isFinite(sum)) return { roadIds, sum };
  }

  const blockedSupply = invariantCut(search.visited);
  const negative = blockedSupply && blockedSupply.sum < -tolerance ? blockedSupply : undefined;
  const zero: InvariantSum[] = [];
  if (!negative) {
    // Remove auxiliary links. Any road whose target cannot reach its source joins
    // an inbound-only cut. Only a verified zero sum makes its roads forced zero.
    const residual = graph.slice(0, junctionCount).map(edges => edges.filter(edge => edge.to < junctionCount));
    const covered = new Set<string>();
    for (const { id, from, to } of roads) {
      if (covered.has(id)) continue;
      const { visited } = reachable(residual, to);
      if (visited.has(from)) continue;
      const cut = invariantCut(visited);
      if (cut && Math.abs(cut.sum) <= tolerance) {
        zero.push(cut);
        cut.roadIds.forEach(roadId => covered.add(roadId));
      }
    }
  }
  return { negative, zero };
}
