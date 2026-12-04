#!/usr/bin/env python3
"""Builds the curated Bengaluru CBD analytical network from an OpenStreetMap Overpass export.

Topology comes only from shared OSM vertices (never from segment crossings). Ways that share an
OSM node carry bit-identical vertex coordinates; a bridge or flyover crossing another road has no
vertex at the crossing, so it connects only where OSM says it does. Paths respect oneway tags.
Traffic values are NOT derived from OSM; the output carries geometry and provenance only.

Usage: python3 scripts/build-bengaluru-network.py /tmp/osm/cbd.json > fixtures/geo/bengaluru-cbd.json
Overpass query: way["highway"~"^(primary|secondary|tertiary|trunk)$"](12.962,77.588,12.985,77.625);out geom tags;
"""
import heapq, json, math, sys

data = json.load(open(sys.argv[1]))
ways = [w for w in data['elements'] if w['type'] == 'way']
coord, edges, names = {}, {}, {}
for way in ways:
    tags = way['tags']
    way['nodes'] = [(round(p['lon'], 7), round(p['lat'], 7)) for p in way['geometry']]
    for node, point in zip(way['nodes'], way['geometry']):
        coord[node] = (point['lon'], point['lat'])
        names.setdefault(node, set()).add(tags.get('name', ''))
    oneway = tags.get('oneway', 'no')
    pairs = list(zip(way['nodes'], way['nodes'][1:]))
    forward = oneway != '-1'
    for a, b in pairs:
        if forward: edges.setdefault(a, []).append((b, way['id']))
        if oneway in ('no', '-1'): edges.setdefault(b, []).append((a, way['id']))

def metres(a, b):
    (x1, y1), (x2, y2) = coord[a], coord[b]
    kx = 111320 * math.cos(math.radians((y1 + y2) / 2))
    return math.hypot((x2 - x1) * kx, (y2 - y1) * 110540)

def junction(first, second):
    """All OSM vertices shared by ways with both names. Dual carriageways meet at several
    vertices, so one analytical junction is that cluster; the first vertex anchors the label."""
    hits = sorted(n for n, s in names.items() if first in s and second in s)
    if not hits: raise SystemExit(f'No shared OSM vertex for {first} / {second}')
    cluster = [n for n in hits if metres(n, hits[0]) < 80]
    return cluster

used = set()
def path(starts, goals):
    """Multi-source directed Dijkstra; reused segments cost 3x so corridors stay distinct."""
    dist, prev, queue = {s: 0 for s in starts}, {}, [(0, s) for s in starts]
    goal = None
    while queue:
        d, node = heapq.heappop(queue)
        if node in goals: goal = node; break
        if d > dist[node]: continue
        for nxt, way_id in edges.get(node, []):
            cost = metres(node, nxt) * (3 if (min(node, nxt), max(node, nxt)) in used else 1)
            if d + cost < dist.get(nxt, math.inf):
                dist[nxt], prev[nxt] = d + cost, (node, way_id)
                heapq.heappush(queue, (d + cost, nxt))
    if goal is None: raise SystemExit('No directed path between junction clusters')
    nodes, way_ids, node = [goal], [], goal
    while node not in starts:
        node, way_id = prev[node]
        nodes.append(node); way_ids.append(way_id)
    nodes.reverse()
    shared = sum(metres(a, b) for a, b in zip(nodes, nodes[1:]) if (min(a, b), max(a, b)) in used)
    for a, b in zip(nodes, nodes[1:]): used.add((min(a, b), max(a, b)))
    return nodes, sorted(set(way_ids)), shared

# Chosen by exhaustive search over named CBD intersections for legal (oneway-respecting),
# near-disjoint corridors. North, central and south are ordered by midpoint latitude.
junction_spec = {
    'A': ('Cubbon Road · Kamaraj Road', 'Cubbon Road', 'Kamaraj Road'),
    'N': ("Cubbon Road · Queen's Road", 'Cubbon Road', "Queen's Road"),
    'C': ('MG Road · Dickenson Road', 'Mahatma Gandhi Road', 'Dickenson Road'),
    'S': ('Residency Road · Brigade Road', 'Residency Road', 'Brigade Road'),
    'B': ('MG Road · Residency Road', 'Mahatma Gandhi Road', 'Residency Road'),
}
junctions, junction_nodes = {}, {}
for jid, (label, first, second) in junction_spec.items():
    node = junction(first, second)
    junction_nodes[jid] = node
    junctions[jid] = {'id': jid, 'label': label, 'lngLat': list(coord[node[0]])}

road_spec = [('c1', 'A', 'C'), ('c2', 'C', 'B'), ('s1', 'A', 'S'), ('s2', 'S', 'B'), ('n1', 'A', 'N'), ('n2', 'N', 'B')]
roads = []
for rid, source, target in road_spec:
    nodes, way_ids, shared = path(junction_nodes[source], set(junction_nodes[target]))
    length = sum(metres(a, b) for a, b in zip(nodes, nodes[1:]))
    way_names = sorted({w['tags'].get('name', 'unnamed') for w in ways if w['id'] in way_ids})
    roads.append({'id': rid, 'sourceId': source, 'targetId': target, 'osmWayIds': way_ids, 'streetNames': way_names,
                  'lengthMetres': round(length), 'sharedMetres': round(shared), 'path': [[round(c, 7) for c in coord[n]] for n in nodes]})

json.dump({
    'id': 'bengaluru-cbd', 'city': 'Bengaluru', 'area': 'Central Business District (MG Road)',
    'source': {'data': 'OpenStreetMap contributors', 'licence': 'ODbL 1.0', 'url': 'https://www.openstreetmap.org/copyright',
               'osmBaseTimestamp': data['osm3s']['timestamp_osm_base'],
               'method': 'Overpass export; topology from shared OSM vertices; directed shortest paths respecting oneway tags.'},
    'trafficValues': 'none — OpenStreetMap contains geometry only. All flows in FLUX scenarios are synthetic.',
    'junctions': list(junctions.values()), 'roads': roads,
}, sys.stdout, indent=1)
