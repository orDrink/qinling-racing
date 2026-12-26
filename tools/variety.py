"""Bake Shangyang Avenue, the Ta'erping and Jiangjunmiao tracks and G4015.

From the project root run python tools/variety.py <source-folder>. The input
folder must contain shaanxi.osm.pbf and Skadi N33/34E108..110.hgt.gz tiles.
An optional --cache roads.json supplies the same OSM ways as [tags,coords]
for repeat runs. Use --trails to rebuild the two village stages alone.
Source data © OpenStreetMap contributors, ODbL.
"""
from pathlib import Path
import argparse
import functools
import gzip
import json

import numpy as np
from scipy.ndimage import gaussian_filter1d, map_coordinates
from scipy.spatial import cKDTree, Delaunay

OUT = Path('src/data')
SCALE = np.array([92484., -110921.])
WAYS = {
    'shang': [159520791],
    # Inclusive way-node ranges, in driving order. Joins must be actual
    # shared nodes, never closest-point snaps. Retain the complete original
    # unpaved way 1471906023 and dirt way 1030332042. Hanbu Road and its
    # concrete spur lead to another mapped dirt track, 1030192524.
    'taer': [
        (293139727,18,0), (1246134896,1,0), (1246134895,4,0),
        (1246134894,1,0), (1246134893,24,0), (293138711,39,0),
        (236715533,122,101), 293138707, 293138709,
        (293138708,0,4), 1471906023
    ],
    'jiang': [
        (292136918,22,12), 1030332042, (1030332044,2,1), (1030332047,3,0),
        (1032943004,29,5), (1028131612,7,0), 1030192524, (1030341126,6,0),
        (205255709,2,1), 407945787, (291707641,10,41), (84014098,0,2),
        (289851171,62,1)
    ],
    'danning': [
        377944774, 1233628908, 1233628911, 1233628907, 1233628906, 1233628903,
        1233628902, 1233628901, 1233628900, 1233628899, 1233628758, 1233628759,
        1233628869, 1233628867, 1233628866, 1233628871, 1233628864, 1233628862,
        1233628861, 1233628860, 1233628859, 1233628858, 1233628852, 1233628851,
        1233628850, 1233628849, 1233628844, 1233628842, 1233628843, 1233628836,
        1233628838, 1233628837, 1233628831, 1233628786, 1233628799, 1233628789,
        1233628798, 1233628797, 1233628796, 1233628795
    ]
}


def source(folder, cache):
    if cache:
        return {int(k): v for k, v in json.loads(cache.read_text(encoding='utf8')).items()}
    import osmium
    ways = {}
    data = osmium.FileProcessor(str(folder/'shaanxi.osm.pbf')).with_locations('flex_mem')
    for w in data.with_filter(osmium.filter.EntityFilter(osmium.osm.WAY)):
        if w.tags.get('highway') and w.nodes and w.nodes[0].location.valid():
            lon, lat = w.nodes[0].lon, w.nodes[0].lat
            if 108.4 < lon < 111.1 and 33 < lat < 34.7:
                ways[w.id] = (dict(w.tags), [[p.lon, p.lat] for p in w.nodes if p.location.valid()])
    return ways


@functools.lru_cache(maxsize=4)
def tile(folder, lon, lat):
    with gzip.open(folder/f'N{lat}E{lon}.hgt.gz') as f:
        return np.frombuffer(f.read(), dtype='>i2').reshape(3601, 3601)


def heights(folder, origin, xy):
    ll = xy/SCALE + origin
    base = np.floor(ll).astype(int)
    z = np.empty(len(ll))
    for x in range(base[:, 0].min(), base[:, 0].max()+1):
        for y in range(base[:, 1].min(), base[:, 1].max()+1):
            keep = (base[:, 0] == x) & (base[:, 1] == y)
            if keep.any():
                lon, lat = ll[keep].T
                z[keep] = map_coordinates(tile(folder, x, y), [(1+y-lat)*3600, (lon-x)*3600],
                                          order=1, mode='nearest', output=float)
    assert z.min() > 0, 'Skadi void in corridor'
    return z


def unit(x):
    return x/np.linalg.norm(x, axis=-1, keepdims=True)


def lengths(line):
    return np.r_[0., np.linalg.norm(np.diff(line, axis=0), axis=1).cumsum()]


def sample(line, at):
    d = lengths(line)
    return np.column_stack([np.interp(at, d, col) for col in line.T])


def smooth(x, sigma):
    return gaussian_filter1d(x, sigma, axis=0, mode='nearest')


def centreline(key, ways):
    ll, spans = [], []
    for segment in WAYS[key]:
        wid = segment if isinstance(segment, int) else segment[0]
        tags, pts = ways[wid]
        if isinstance(segment, tuple):
            _, a, b = segment
            pts = pts[min(a,b):max(a,b)+1][::1 if a < b else -1]
        if ll:
            assert ll[-1] == pts[0], wid
        ll.extend(pts[1:] if ll else pts)
        for label in ['bridge', 'tunnel']:
            if tags.get(label) == 'yes':
                spans.append((label, [pts[0], pts[-1]]))
    if key in ['taer', 'jiang']:
        assert len(set(map(tuple, ll))) == len(ll), 'repeated trail node'
    ll = np.array(ll)
    origin = np.round((ll.min(0)+ll.max(0))*.5, 7)
    line = (ll-origin)*SCALE
    # Extend the tangents before fairing. Otherwise the start and finish
    # recede as a function of the smoothing kernel at sparse OSM nodes.
    ext = 320
    road = np.vstack([line[0]+ext*unit(line[0]-line[1]), line,
                      line[-1]+ext*unit(line[-1]-line[-2])])
    s = np.arange(0, lengths(road)[-1], .5)
    sigma = {'shang': 23, 'taer': 12, 'jiang': 12, 'danning': 43}[key]
    xy = smooth(sample(road, s), sigma*2)
    d = lengths(xy)
    a, b = np.interp([ext, lengths(road)[-1]-ext], s, d)
    # Restore the two surveyed endpoints and both 24 m run-outs.
    dist = np.arange(-24., b-a+24.1, 1.)
    axis = sample(xy, a+dist)
    correction = line[[0, -1]]-sample(xy, [a, b])
    for side, delta in enumerate(correction):
        axis += delta*np.exp(-((dist-(b-a)*side)/90)**2)[:, None]
    if key in ['taer', 'jiang']:
        # Several rural junctions were encoded with 90–118 degree vertices.
        # Redistribute curvature into both approaches. Fairing the vertex
        # alone pinches the inside tyre path on each subsequent pass.
        axis = sample(axis, np.arange(0, lengths(axis)[-1], .5))
        for _ in range(52):
            curve = np.gradient(unit(np.gradient(axis, axis=0)), axis=0)*2
            severity = np.clip((np.linalg.norm(curve, axis=1)-.052)*13, 0, 1)
            impulse = smooth(curve*severity[:, None], 9)
            axis += impulse*14-smooth(impulse, 29)*38
            d = lengths(axis)[-1]
            axis = sample(axis, np.linspace(0, d, round(d*2)+1))
    # Keep the elevation filter bandwidth constant in real metres on tight bends.
    axis = sample(axis, np.arange(0, lengths(axis)[-1], 1.))
    return ll, origin, axis, spans


def profile(key, axis, dem, spans, origin):
    surface = dem(axis)
    if key == 'danning':
        # Ground elevations above a bore and on the floor of the river
        # cannot define the road profile. Fit a grade-constrained spline
        # through portal and abutment estimates in the valley instead.
        from scipy.interpolate import PchipInterpolator
        anchors = np.array([[0,419],[480,426],[1426,446],[2070,460],[2800,476],
                            [3570,478],[4384,463],[4850,456],[6166,456],[7036,464],
                            [8150,477],[9581,488],[10359,496],[11113,511],[11903,518],
                            [13311,536],[13939,536],[15289,542],[15886,544],[17036,544]])
        h = PchipInterpolator(anchors[:, 0]+24, anchors[:, 1])(np.arange(len(axis)))
        h = smooth(h, 46)
    else:
        city = key == 'shang'
        h = smooth(surface, 153 if city else 44)
        # Keep the net climb on the rural tracks while taking local spikes
        # from the 30 m elevation raster out of the driving surface.
        grade = np.diff(h)
        limit = .029 if city else .143
        lo, hi = -.5, .5
        for _ in range(24):
            mean = (lo+hi)*.5
            if np.clip(grade+mean, -limit, limit).sum() < h[-1]-h[0]:
                lo = mean
            else:
                hi = mean
        h = h[0]+np.r_[0., smooth(np.clip(grade+mean, -limit, limit), 9).cumsum()]
    # Reparameterise in 3D so 2 m in the simulation means 2 m on a grade.
    xyz = np.column_stack([axis, h])
    pts = sample(xyz, np.arange(0., lengths(xyz)[-1]+.01, 2.))
    p, h = pts[:, :2], pts[:, 2]
    right = unit(np.gradient(p, axis=0)[:, ::-1]*[-1,1])
    bend = (np.gradient(right, axis=0)*right[:, ::-1]*[-1,1]).sum(1)*.5
    bank = np.clip(-smooth(bend, 6)*1.1, -.023, .023)
    side = smooth((dem(p+right*18)-dem(p-right*18))/36, 8)
    if key == 'shang':
        side[:] = bank[:] = 0
    if key == 'danning':
        side[:] = 0
    tree = cKDTree(p)
    structures = dict(bridge=[], tunnel=[])
    for label, ends in spans:
        start, end = (2*tree.query((np.array(ends)-origin)*SCALE)[1]).tolist()
        intervals = structures[label]
        if intervals and intervals[-1][1] == start:
            intervals[-1][1] = end
        else:
            intervals.append([start, end])
    return np.c_[p, h, bank, bend, side], right, tree, structures


def dump(file, data):
    file.write_text(json.dumps(data, separators=(',', ':'))+'\n', encoding='utf8')


# Left bank and far bank sampled across the avenue from the Danjiang
# corridor (OSM ways 402338477 and 470409748). The surface is built by
# the scene, only the channel floor is part of the height field.
RIVER = np.array([
    [0,150,244],[160,123,247],[300,70,155],[430,57,115],[620,59,112],
    [910,74,127],[1395,66,135],[1704,83,147],[1996,87,158],[2331,105,163],
    [2538,86,154],[2672,63,134],[2827,58,130],[3352,59,126],[3602,60,124],
    [3752,115,185],[3985,218,296],[4464,267,347],[4857,275,322],
    [5194,237,297],[5550,229,293]
])


def blend(t):
    f = np.clip(t, 0, 1)
    return f*f*(3-2*f)


def encode(x, wide):
    if wide:
        # Quarter metres near the road, four metres beyond +/-7750 m.
        x = np.where(abs(x)>7750, np.sign(x)*(7750+(abs(x)-7750)/16), x)
    return np.rint(x*4)


def terrain(out, key, road, tree, dem, right, spans):
    # Dedicated deterministic stream per map so that a change in one
    # corridor cannot shuffle another map's forest placements.
    rand = np.random.default_rng(sum(key.encode()))
    p, h, bank = road[:, :2], road[:, 2], road[:, 3]
    wide, city = key == 'danning', key == 'shang'
    centre = p-right*7 if wide else p
    # Extra road samples near the bends keep the two-metre embankments
    # smooth. Far from the route progressively coarsen into the skyline.
    if wide:
        rings = [(0,9),(13,7),(20,7),(31,9),(52,12),(86,17)]
    elif city:
        rings = [(0,8),(14,8),(32,9),(48,12),(78,15)]
    else:
        rings = [(0,4),(4.5,3),(7.5,4),(13,6),(23,8),(41,12)]
    xy = []
    for radius, step in rings:
        for side in ([-1,1] if radius else [0]):
            xy.append((centre+right*(side*radius))[::step])
    if not (wide or city):
        # At run-outs extend the graded platform beyond the last Delaunay
        # strip. Inside switchbacks two decks can be only ~14 m apart yet
        # differ in elevation by 9 m. Pin both shoulders independently so
        # the hillside between them cannot cut across the lower road.
        sharp = np.abs(road[:, 4]) > .031
        for side in [-1, 1]:
            for u in [3.8, 5.45]:
                xy.append(centre[sharp]+right[sharp]*(side*u))
        for j, sign in [(0, -1), (-1, 1)]:
            forward = right[j, ::-1]*[1,-1]
            for along in [0,3,6,11,18]:
                xy.append(centre[j]+sign*forward*along+np.arange(-9,10,3)[:,None]*right[j])
    if wide:
        for j, sign in [(0, -1), (-1, 1)]:
            forward = right[j, ::-1]*[1,-1]
            for along in range(0, 49, 8):
                xy.append(centre[j]+sign*forward*along+np.arange(-30,31,10)[:, None]*right[j])
    if city:
        for col in [1,2]:
            offset = np.interp(np.arange(len(p))*2, RIVER[:, 0], RIVER[:, col])
            for buffer in [-20,-8,8,20]:
                xy.append((p-right*(offset[:, None]+buffer))[::6])
    for kind in ['bridge','tunnel']:
        for left, right_end in spans[kind]:
            for m in [left, right_end]:
                region = slice(m//2-15, m//2+16, 3)
                for u in [-23,-13,0,13,23]:
                    xy.append(centre[region]+right[region]*u)
    bound = 13500 if wide else 8050

    def belt(step, lo, hi):
        # Sample only grid cells within a tile's radius of the polyline.
        size = max(4, int(210/step))
        length = step*size
        x, z = np.meshgrid(np.arange(size), np.arange(size))
        cells = np.c_[x.ravel(), z.ravel()]*step
        base = np.arange(-np.ceil(bound/length), np.ceil(bound/length))*length
        x, z = np.meshgrid(base, base)
        origins = np.c_[x.ravel(), z.ravel()]
        origins = origins[tree.query(origins+length/2)[0] < hi+length]
        g = (origins[:, None, :]+cells).reshape(-1, 2)
        g += rand.uniform(-.38,.38,g.shape)*step
        d = tree.query(g)[0]
        return g[(d>=lo) & (d<hi) & (abs(g).max(axis=1)<bound)]

    belts = ([(36,72 if wide else 44,320),(82,320,1240),(133,1240,2980),(248,2980,4550)]
             if wide or city else [(44,48,280),(96,280,1100),(164,1100,2750),(290,2750,4550)])
    for step, lo, hi in belts:
        xy.append(belt(step, lo, hi))
    encoded = np.unique(encode(np.vstack(xy), wide), axis=0)
    assert np.max(abs(encoded)) < 32767
    x = encoded/4
    if wide:
        x = np.where(abs(x)>7750, np.sign(x)*(7750+(abs(x)-7750)*16), x)
    d, i = tree.query(x)
    delta = x-p[i]
    lateral = (delta*right[i]).sum(1)
    along = (delta*right[i, ::-1]*[1,-1]).sum(1)
    surface = h[i]+np.gradient(h)[i]*np.clip(along, -65,65)*.5
    station = i*2+along
    # Banked, continuous grading under the deck, including the oncoming
    # lanes on divided roads. The original DEM is untouched at distance.
    natural = dem(x)
    if wide:
        exposed = np.maximum(abs(lateral+7)-21, abs(along)-170)
        deck = surface + np.minimum(0, bank[i]*lateral)-1.15
        floor = np.minimum(natural, deck-10)
        margin = np.full(len(x), -np.inf)
        for a, b in spans['bridge']:
            margin = np.maximum(margin, np.minimum(station-a, b-station))
        deck += (floor-deck)*blend(margin/16)
        # Keep valley sidewalls out of the sight line. Extend the valley
        # floor laterally instead of squeezing a river between vertical cuts.
        rise = np.maximum(exposed, 0.)
        bank_profile = np.clip(natural, deck-.82*rise, deck+.67*rise)
        y = bank_profile + (natural-bank_profile)*blend((exposed-15)/73)
    elif city:
        verge = np.maximum(abs(lateral+7)-49, abs(along)-100)
        y = surface-.76+(natural-surface+.76)*blend(verge/108)
        near, far = [np.interp(station, RIVER[:, 0], RIVER[:, j]) for j in [1,2]]
        distance = np.maximum.reduce([lateral+near, -far-lateral, abs(along)-110])
        y += (np.minimum(y, surface-7.6)-y)*blend((20-distance)/12)
    else:
        reach = np.maximum(0, d-5.8)
        deck = surface+np.clip(lateral,-4,4)*bank[i]-.39
        bank_profile = np.clip(natural, deck-.65*reach, deck+.57*reach)
        y = bank_profile + (natural-bank_profile)*blend((reach-9)/31)
        if key == 'jiang':
            # In the three close switchbacks, blend the upper and lower
            # terraces across the free ground between shoulders. Selecting
            # just the nearest segment gives a vertical seam at the bisector.
            q = np.where((d>3.8) & (d<24) & (station>8310) & (station<8750))[0]
            distances, neighbours = tree.query(x[q], k=44)
            across = np.where(abs(neighbours-i[q, None])>32, distances, np.inf)
            other = neighbours[np.arange(len(q)), across.argmin(1)]
            far = across.min(1)
            ratio = (d[q]-3.8) / np.maximum(.1, d[q]+far-7.6)
            target = deck[q]+(h[other]-.39-deck[q])*ratio
            strength = blend((32-far)/10)*blend((abs(h[other]-deck[q])-3)/3)
            y[q] += strength*(target-y[q])
        for a, b in spans['bridge']:
            depth = min((b-a)*.23, 5.)
            margin = np.minimum(station-a, b-station)
            y -= depth*blend(margin/(depth*1.4))*blend((28-d)/14)
    relief = np.rint((y-800)*20)
    assert abs(relief).max() < 32767
    np.c_[encoded, relief, np.minimum(np.rint(d*10),32000)].astype('<i2').tofile(out/'land.bin')
    tri = Delaunay(x)
    tri.simplices.astype('<u2' if len(x)<65536 else '<u4').tofile(out/'tri.bin')

    # Plant against the same quantised triangle planes used for rendering.
    # Runtime queries correct the handful of roots at manually graded sites.
    vegetation = []
    start = 94 if city else 29 if wide else 8.4
    forest = ([(7 if not wide else 10,start,86),(13, max(86,start),240),(24,240,590)]
              if wide or city else [(7,start,54),(13,54,160),(25,160,460)])
    for step, lo, hi in forest:
        if hi <= lo:
            continue
        points = np.rint(belt(step, lo, hi)*4)/4
        d, i = tree.query(points)
        probability = .88 if not (city or wide) else .62 if wide else .33
        if city:
            # Keep the river and compact urban neighbourhoods open.
            across = ((points-p[i])*right[i]).sum(1)
            water = (-across > np.interp(i*2, RIVER[:,0], RIVER[:,1])-14) & (
                     -across < np.interp(i*2, RIVER[:,0], RIVER[:,2])+14)
            probability = np.where(water, 0., probability*blend((d-125)/140))
        keep = (rand.random(len(d))<probability) & (abs(points).max(1)<8180)
        points, d = points[keep], d[keep]
        index = tri.find_simplex(points)
        assert (index>=0).all()
        T = tri.transform[index]
        uv = np.einsum('nij,nj->ni', T[:, :2], points-T[:, 2])
        level = (np.c_[uv, 1-uv.sum(1)]*relief[tri.simplices[index]]).sum(1)
        vegetation.append(np.c_[points*4,level,d*10])
    trees = np.vstack(vegetation)
    np.rint(trees).astype('<i2').tofile(out/'trees.bin')
    print(key, len(x), 'terrain vertices,', len(trees), 'trees')


def dirt_ends(key, ways, road, origin, dem):
    # Join the residential roads outside the timed interval. At the end
    # of an OSM way let the scenery curl out of sight behind the hill.
    # The Ta'erping climb has no further surveyed geometry at its top.
    links = {'taer': [(293139727, 18, 1), None],
             'jiang': [(292136918, 22, 1), (289851171, 1, -1)]}
    result = []
    for side, direction in enumerate([-1,1]):
        last = road[::direction]
        base = last[-1,:2]
        tangent = unit(base-last[-3,:2])
        link = links[key][side]
        if link:
            wid, first, step = link
            line = ways[wid][1]
            path = (np.array(line[first::step])-origin)*SCALE
            d = lengths(path)
            t = np.arange(0, min(640., d[-1]-24), 1.)
            a = smooth(sample(path, t+24), 7)
            a += (base+t[:,None]*tangent-a)*(1-blend(t/52)[:,None])
        else:
            a = base+np.arange(14)[:,None]*tangent
        # The extension is visual only. Use a gradually varying radius
        # past sparse endpoints to hide the end of the rendered section.
        if len(a)<290:
            v = unit(a[-1]-a[-8])
            s = np.arange(1,270)
            turn = direction*(1.85*blend(s/124)-.75*blend((s-130)/120))
            tail = np.outer(np.cos(turn),v)+np.outer(np.sin(turn),v[::-1]*[-1,1])
            a = np.vstack([a, a[-1]+np.cumsum(tail,axis=0)])
        distance = np.arange(0,lengths(a)[-1],4.)
        line = sample(a,distance)
        terrain_y = smooth(dem(line),7)
        grade = (last[-1,2]-last[-2,2])*.5
        w = blend(distance/85)
        height = (terrain_y-last[-1,2])*w+grade*distance*(1-w)
        level = np.r_[0., np.clip(np.diff(height),-.48,.48).cumsum()]
        coords = np.rint(np.c_[line-base,level]*10).astype(int)
        result.append([[link[0]] if link else [],np.diff(coords,axis=0).ravel().tolist()])
    return result


def bake(folder, key, ways):
    ll, origin, axis, spans = centreline(key, ways)
    dem = functools.partial(heights, folder, origin)
    road, right, tree, structures = profile(key, axis, dem, spans, origin)
    print(key, origin.tolist(), 'timed', len(road)*2-50, 'max grade', np.max(abs(np.diff(road[:, 2])))*.5,
          'altitude', road[12, 2], road[-13, 2], 'min radius', 1/max(abs(road[:, 4])))
    out = OUT/key
    out.mkdir(exist_ok=True)
    dump(out/'centerline.json', ll.tolist())
    dump(out/'spans.json', structures)
    # Illustrative clusters along mapped residential ways, away from
    # junctions, bridge approaches and the high-gradient switchbacks.
    settlements = {
        'taer': [[1110,1350],[2370,2590],[3470,3630],[8530,8630]],
        'jiang': [[2440,2630],[2740,3100],[3550,3840],[3960,4060],
                  [5830,5880],[6200,6430],[6710,6800],[7920,8080],[9250,9450]]
    }
    dump(out/'settlements.json', dict(villages=settlements.get(key, []), anchors=[]))
    dump(out/'streams.json', [])
    road.astype('<f4').tofile(out/'road.bin')
    (out/'fields.bin').write_bytes(b'')
    terrain(out, key, road, tree, dem, right, structures)
    return road, tree, dem, right, origin, structures


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=Path)
    parser.add_argument('--cache', type=Path)
    parser.add_argument('--trails', action='store_true')
    args = parser.parse_args()
    ways = source(args.folder, args.cache)
    ends = {}
    for key in (['taer', 'jiang'] if args.trails else WAYS):
        road, _, dem, _, origin, _ = bake(args.folder, key, ways)
        if key in ['taer', 'jiang']:
            ends[key] = dirt_ends(key, ways, road, origin, dem)
    dump(OUT/'dirtEnds.json', ends)
