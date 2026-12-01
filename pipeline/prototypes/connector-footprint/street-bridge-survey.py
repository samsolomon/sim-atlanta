"""Bake the simple street bridges over the Connector corridor from OSM and USGS lidar.

The five Connector spans read the corridor OSM API snapshot. Jackson Street over
Freedom Parkway reads the pinned north-corner Overpass source (--source, --only)
and replaces only its own entry, leaving the others as baked."""
import argparse
import json
import math
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / "scripts"))
from king_memorial_corridor import K, LAT0, LON0, R, ept_points

# A synthetic outline id (Fulton Street, no mapped outline): its corners, east south, west south,
# west north, east north, on the outer side of the mapped sidewalks.
FULTON = -1135695874
FULTON_OUTLINE = [(100.07, 1320.8), (-189.0, 1318.0), (-189.62, 1343.6), (99.51, 1346.4)]
# Its bridge sidewalks as one way per side, through the mapped nodes (OSM splits them at every
# crossing, mid-way along each other).
FULTON_WALKS = {
    FULTON - 1: [(100.07, 1322.33), (67.18, 1322.1), (61.72, 1321.51), (58.38, 1320.11), (41.73, 1320.11), (33.99, 1320.1),
                 (32.75, 1321.18), (-48.06, 1321.18), (-50.12, 1320.37), (-58.07, 1320.14), (-72.3, 1319.71), (-74.89, 1320.51), (-189.0, 1319.45)],
    FULTON - 2: [(99.51, 1344.89), (59.65, 1344.45), (57.68, 1345.22), (40.73, 1345.09), (30.07, 1345.02), (-189.62, 1342.09)],
}
# The mapped sidewalks' tails, where each turns off the bridge to a crossing: City matches a sidewalk
# way to the deck only if all of it lies on the deck's walk lines; one left out drew as a sidewalk
# deck of its own beside the street deck (Sam, row 1, 2026-11-30).
FULTON_WALK_TAILS = [
    [[(58.38, 1320.11), (56.0, 1319.11)], [(34.41, 1318.85), (33.99, 1320.1)],
     [(-50.12, 1320.37), (-51.18, 1318.45)], [(-71.23, 1318.38), (-72.3, 1319.71)]],
    [[(57.68, 1345.22), (53.2, 1346.97)], [(31.0, 1347.08), (30.07, 1345.02)]],
]

# Outline, opposing outer edges (in travel order), road ways, sidewalk ways,
# and approximate curb-to-parapet widths measured independently on each side.
SPANS = [
    (863050887, [2,3,4,5], [0,11,10,9,8,7], [38945249], [[1388408192,1388408193],[1388420285]], [3.4,3.0]),
    (1278959968, [11,0], [6,5,4], [38945251,755543581], [[1278959974],[800880536]], [2.4,3.1]),
    (1450884819, [13,14,15,16,0], [9,8,7,6,5,4,3], [38974973], [[635796672],[635796675]], [3.4,3.5]),
    (1450884817, [0,9], [4,5], [38976112], [[637321699],[635570944]], [2.6,2.6]),
    (1451206619, [4,5], [0,9], [181272928,1451206620], [[853927445],[853927450]], [3.4,2.9]),
    # Jackson Street NE over Freedom Parkway (NBI 000000012104290): one 18.9 m deck,
    # a 13.4 m roadway and 2.4 m raised sidewalks with ~0.35 m parapets each side.
    (1451196894, [9,0], [5,4], [43520078], [[637636159],[1389424703]], [2.75,2.75]),
    # Fulton Street SW over the I-20/Connector ramps (row 1, south-band-plan.md R4): OSM maps no
    # outline, so FULTON_OUTLINE is drawn from its mapped bridge sidewalks (south z ~1320, north
    # ~1345). Travel runs west, as both road ways do.
    (FULTON, [0,1], [3,2], [28688727,1135695874], [[FULTON - 1],[FULTON - 2]], [3.0,3.0]),
    # Hill Street SE and Cherokee Avenue SE over I-20 (row 1): mapped outlines, which the 2019 lidar
    # deck matches (x 1123-1147 and 1673-1697). Sidewalk widths estimated from the mapped sidewalk
    # centrelines (1.7 and 2.0 m inside the outline).
    (861150755, [0,9], [4,5], [38944615], [[861150758],[861150757]], [3.4,3.4]),
    (861150754, [0,1,2], [8,7,6], [38944624], [[741276183],[741276187]], [4.0,4.0]),
]


# Decks whose lanes are painted, from their road ways' OSM lane tags (Capitol Avenue: 3 each way).
LANES = {1451206619}

def read_ways(path):
    root = ET.parse(path).getroot()
    scale = math.pi/180 * R
    nodes = {n.get("id"): (round((float(n.get("lon"))-LON0)*scale*K, 2),
                           round((LAT0-float(n.get("lat")))*scale, 2)) for n in root.findall("node")}
    return {int(w.get("id")): ([nodes[n.get("ref")] for n in w.findall("nd")],
                               {t.get("k"): t.get("v") for t in w.findall("tag")}) for w in root.findall("way")}


def read_overpass(path):
    import gzip
    elements = json.load(gzip.open(path))["elements"]
    scale = math.pi/180 * R
    nodes = {e["id"]: (round((e["lon"]-LON0)*scale*K, 2), round((LAT0-e["lat"])*scale, 2))
             for e in elements if e["type"] == "node"}
    return {e["id"]: ([nodes[n] for n in e["nodes"]], e.get("tags", {}))
            for e in elements if e["type"] == "way" and all(n in nodes for n in e["nodes"])}


def lengths(points):
    return np.r_[0, np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))]


def sample(points, stations, s):
    return np.array([np.interp(s, stations, points[:,i]) for i in range(2)])


def normal(delta):
    return np.array([-delta[1],delta[0]]) / np.linalg.norm(delta)


def nearest_station(points, stations, xy):
    delta = np.diff(points,axis=0)
    t = np.clip(np.sum((xy-points[:-1])*delta,axis=1)/np.sum(delta*delta,axis=1),0,1)
    index = np.argmin(np.linalg.norm(points[:-1]+t[:,None]*delta-xy,axis=1))
    return stations[index]+t[index]*(stations[index+1]-stations[index])


def road_fraction(a, delta, road):
    cross = lambda u,v: u[0]*v[1]-u[1]*v[0]
    for p,q in zip(road,road[1:]):
        direction = q-p
        det = cross(delta,direction)
        if abs(det) < .00001:
            continue
        t = cross(p-a,direction)/det
        s = cross(p-a,delta)/det
        if 0 <= t <= 1 and -.01 <= s <= 1.01:
            return t
    return .5


def height_sampler(ring):
    x,z = np.array(ring).T
    lon = lambda v: LON0+math.degrees(v/(R*K))
    lat = lambda v: LAT0-math.degrees(v/R)
    px,pz,h,cls,_ = ept_points((lon(min(x)-8),lat(max(z)+8),lon(max(x)+8),lat(min(z)-8)))

    def height(xy):
        distance2 = (px-xy[0])**2+(pz-xy[1])**2
        for category,radius in ((17,2.2),(17,3.5),(2,2.4)):
            returns = h[(distance2 <= radius**2) & (cls == category)]
            if len(returns) >= 4:
                return round(float(np.median(returns)),2)
        raise ValueError(f"No supported pavement height at {xy}")
    return height


def cross_sections(ring, edges, road, widths):
    traces = [np.array([ring[i] for i in indices]) for indices in edges]
    fractions = [lengths(trace)/lengths(trace)[-1] for trace in traces]
    def at(side,t):
        return sample(traces[side],fractions[side],t)
    height = height_sampler(ring)
    rows = []
    for t in sorted(set([*fractions[0],*fractions[1],*np.linspace(0,1,13)])):
        a,b = at(0,t),at(1,t)
        delta = b-a
        forward = sum(at(i,min(1,t+.005))-at(i,max(0,t-.005)) for i in (0,1))
        width = abs(np.dot(normal(forward),delta))
        # Sample inside the two curbs, clear of parapets. Extrapolate the crossfall to the edges.
        ha,hb = height(.82*a+.18*b),height(.18*a+.82*b)
        rise = (hb-ha)/.64
        row = [*a,ha-.18*rise,*b,hb+.18*rise,widths[0]/width,road_fraction(a,delta,road),1-widths[1]/width]
        rows.append([round(float(v),2 if i<6 else 4) for i,v in enumerate(row)])
    return rows


def outward(ways, ids, near, walking):
    chain = list(ways[ids[0]][0])
    for identifier in ids[1:]:
        q = ways[identifier][0]
        if chain[-1] == q[0]: chain.extend(q[1:])
        elif chain[-1] == q[-1]: chain.extend(q[-2::-1])
        elif chain[0] == q[-1]: chain = q[:-1]+chain
        elif chain[0] == q[0]: chain = q[:0:-1]+chain
        else: raise ValueError(f"Disconnected source way {identifier}")
    if math.dist(chain[0],near) < math.dist(chain[-1],near):
        chain.reverse()
    options = []
    for identifier,(q,tags) in ways.items():
        if identifier in ids or chain[-1] not in (q[0],q[-1]):
            continue
        if walking and tags.get("footway") != "sidewalk": continue
        if not walking and tags.get("highway") != ways[ids[0]][1]["highway"]: continue
        options.append(q if q[0]==chain[-1] else q[::-1])
    if walking and not options:
        # Cherokee's south-east sidewalk goes on only as a mapped crossing, which first runs beside
        # the street: the landing follows it (the bridge way alone gave a zero-length landing).
        options = [q if q[0]==chain[-1] else q[::-1] for q,tags in ways.values()
                   if tags.get("footway") == "crossing" and chain[-1] in (q[0],q[-1])]
    if walking and not options:
        # A sidewalk that ends at the abutment: its landing is the bridge way alone.
        return np.array(chain)
    continuation = max(options,key=len)
    return np.array(chain+continuation[1:] if walking else continuation)


def approach(ways, row, roads, walks):
    a,b = np.array(row[:2]),np.array(row[3:5])
    delta = b-a
    ca,centre,cb = [a+delta*f for f in row[6:9]]
    pts = outward(ways,roads,centre,False)
    dist = lengths(pts)
    end = min(16,dist[-1])
    mid = sample(pts,dist,end)
    n = normal(mid-sample(pts,dist,end-1))
    if np.dot(n,delta)<0: n=-n
    half = 4.5 if ways[roads[0]][1]["highway"]=="tertiary" else 5.5
    rounded = lambda pts: np.round(pts,2).tolist()
    result = dict(pavement=rounded([ca,cb,mid+half*n,mid-half*n]),centre=rounded([centre,mid]),walks=[])
    for ids,edge,inner in zip(walks,(a,b),(ca,cb)):
        pts = outward(ways,ids,(edge+inner)*.5,True)
        dist = lengths(pts)
        start = nearest_station(pts,dist,(edge+inner)*.5)
        end = min(start+13,dist[-1])
        outer,curb = edge,inner
        for s in sorted({end,*[d for d in dist if start+.15<d<end-.15]}):
            mid = sample(pts,dist,s)
            n = normal(sample(pts,dist,min(s+.3,dist[-1]))-sample(pts,dist,s-.3))
            if np.dot(n,inner-edge)<0: n=-n
            width = 1+(1-min(1,(s-start)/7))*(np.linalg.norm(inner-edge)/2-1)
            next_outer,next_curb = mid-n*width,mid+n*width
            result["walks"].append(rounded([outer,curb,next_curb,next_outer]))
            outer,curb = next_outer,next_curb
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("osm",type=Path,nargs="?",help="The XML map used by extract-ways.py")
    parser.add_argument("--source",type=Path,action="append",help="Pinned Overpass JSONs (square-board/source/*.json.gz), merged")
    parser.add_argument("--only",type=int,action="append",help="Re-bake only these outlines in place")
    args = parser.parse_args()
    ways = {}
    if args.source:
        # A bridge across a board seam (Capitol Avenue) needs both boards' sources.
        for src in args.source: ways.update(read_overpass(src))
    else:
        ways = read_ways(args.osm)
    ways.setdefault(FULTON, (list(FULTON_OUTLINE), {}))
    for k, pts in FULTON_WALKS.items(): ways.setdefault(k, (list(pts), {"highway": "footway", "footway": "sidewalk"}))
    output = HERE/"street-bridges.json"
    spans = json.loads(output.read_text()) if args.only else []
    for outline,edge_a,edge_b,roads,walks,widths in SPANS:
        if args.only and outline not in args.only:
            continue
        road = [ways[i][0] for i in roads]
        rows = cross_sections(ways[outline][0],(edge_a,edge_b),np.array(sum(road,[])),widths)
        # The south abutment of Capitol Avenue lies in row 1: with its source too, both ends.
        ends = [rows[0]] if outline == 1451206619 and not any(z > 1150 for _, z in ways[outline][0]) else [rows[0],rows[-1]]
        entry = dict(name=ways[roads[0]][1]["name"],outline=outline,sideWidthsM=widths,roads=road,
                     walks=[[ways[i][0] for i in side]+([[list(p) for p in t] for t in FULTON_WALK_TAILS[k]] if outline == FULTON else [])
                            for k,side in enumerate(walks)],rows=rows,
                     approaches=[approach(ways,row,roads,walks) for row in ends])
        if outline in LANES:
            tags = next(t for t in (ways[i][1] for i in roads) if "lanes:forward" in t)
            entry["lanes"] = [int(tags["lanes:forward"]),int(tags["lanes:backward"])]
        # A re-baked deck keeps its place in the file.
        at = next((i for i,d in enumerate(spans) if d["outline"] == outline),len(spans))
        spans[at:at+1] = [entry]
    output.write_text("[\n"+",\n".join("  "+json.dumps(d,separators=(",",":")) for d in spans)+"\n]\n")


if __name__ == "__main__":
    main()
