"""Build the offline relief and road overlay from the local AWS Skadi tiles
and Geofabrik extract. Run from the project root, with numpy, scipy, shapely
and pyosmium. A trusted local scout cache is optional during development.
"""
import gzip
import struct
import sys
import zlib
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter
from shapely import box, get_parts, line_merge, MultiLineString

root = Path(sys.argv[1]) if len(sys.argv) > 1 else Path('reference')
W, H = 1201, 793
west, south, east, north = 108.38, 33., 111.22, 34.56
levels = {'tertiary': 0, 'unclassified': 0, 'secondary': 1, 'primary': 2, 'trunk': 2, 'motorway': 3}


def roads():
    if '--scout-cache' in sys.argv:
        import pickle
        with (root / 'scan.pkl').open('rb') as f:
            features, _ = pickle.load(f)
        for tags, coords in features.values():
            if tags.get('highway') in levels:
                yield levels[tags['highway']], coords
            elif tags.get('waterway') == 'river':
                yield 4, coords
        return
    import osmium
    src = osmium.FileProcessor(str(root / 'shaanxi.osm.pbf')).with_locations('flex_mem')
    for w in src.with_filter(osmium.filter.EntityFilter(osmium.osm.WAY)):
        if w.tags.get('highway') in levels:
            yield levels[w.tags['highway']], [(p.lon, p.lat) for p in w.nodes if p.location.valid()]
        elif w.tags.get('waterway') == 'river':
            yield 4, [(p.lon, p.lat) for p in w.nodes if p.location.valid()]


def relief():
    x, y = np.linspace(west, east, W), np.linspace(north, south, H)
    data = np.zeros((H, W))
    for lat in (33, 34):
        for lon in range(108, 112):
            with gzip.open(root / f'N{lat}E{lon}.hgt.gz') as f:
                tile = np.frombuffer(f.read(), '>i2').reshape(3601, 3601)
            i, j = np.flatnonzero(y.astype(int) == lat), np.flatnonzero(x.astype(int) == lon)
            a, b = np.rint((lat + 1 - y[i]) * 3600).astype(int), np.rint((x[j] - lon) * 3600).astype(int)
            # Average a neighbourhood rather than aliasing 30 m peaks into 219 m cells.
            for u in range(-3, 4, 2):
                for v in range(-3, 4, 2):
                    data[np.ix_(i, j)] += tile[np.ix_((a+u).clip(0, 3600), (b+v).clip(0, 3600))] / 16
    assert data.min() > 0
    print('Elevation range', data.min(), data.max())
    height = np.rint(gaussian_filter(data, .43) / 14).clip(0, 255).astype('u1')
    return np.diff(height, axis=1, prepend=np.zeros((H, 1), 'u1')).tobytes()


def network():
    extent = box(west, south, east, north)
    layers = [[] for _ in range(5)]
    for rank, pts in roads():
        if len(pts) < 2 or not west-.18 < pts[0][0] < east+.18 or not south-.2 < pts[0][1] < north+.2:
            continue
        layers[rank].append(pts)
    buf = bytearray()
    for rank, lines in enumerate(layers):
        count = 0
        for line in get_parts(line_merge(MultiLineString(lines)).intersection(extent)):
            if line.geom_type != 'LineString' or line.length < (.015, .004, .0007, .0007, .005)[rank]:
                continue
            pts = np.asarray(line.simplify((.0011, .00072, .00055, .00055, .00062)[rank], preserve_topology=False).coords)
            xy = np.rint((pts-[west, north]) * [16384/(east-west), 16384/(south-north)]).astype('<i2')
            xy[1:] -= xy[:-1]
            assert len(xy) < 8192
            buf.extend(struct.pack('<H', rank*8192 + len(xy)))
            buf.extend(xy.tobytes())
            count += len(xy)
        print('Network class', rank, count)
    return buf


data = struct.pack('<HHffff', W, H, west, south, east, north) + relief() + network()
packed = zlib.compress(data, 9)
Path('src/data/atlas.bin').write_bytes(packed)
print(len(packed), 'bytes')
