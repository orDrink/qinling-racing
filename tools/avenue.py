"""Bake Shangyang Avenue streets and footprints from a Shaanxi OSM extract.

Run after variety.py. Input: python tools/avenue.py shaanxi.osm.pbf
OpenStreetMap contributors, ODbL 1.0. No imagery or third-party textures.
"""
import json
from pathlib import Path
import sys
import numpy as np
from scipy.spatial import cKDTree


def extract(path):
    import osmium
    ways = {}
    for w in osmium.FileProcessor(path).with_locations('flex_mem').with_filter(
            osmium.filter.EntityFilter(osmium.osm.WAY)):
        if not w.nodes or not w.nodes[0].location.valid():
            continue
        x, y = w.nodes[0].lon, w.nodes[0].lat
        if 109.892 < x < 109.967 and 33.84 < y < 33.9:
            ways[str(w.id)] = [dict(w.tags), [(p.lon, p.lat) for p in w.nodes if p.location.valid()]]
    return ways


# Station, roadside, paved width, OSM ways (minus reverses order), caption.
# Merge the two ends of a median opening and omit short traffic islands.
links = [
    (84,-1,10,[957106027],''),
    (732,1,11,[402348813],''),
    (1085,1,8,[303133084],''),
    (1138,1,8,[-464203553],''),
    (1489,-1,12,[-1093992653,290528487],'民主路'),
    (1489,1,12,[1093992653],'民主路'),
    (2138,1,11,[-403859135],''),
    (2457,1,11,[1093721184],''),
    (3487,-1,8,[-303132516,-303132515],'南秦路'),
    (3528,1,8,[159520397],'南秦路'),
    (3629,1,8,[-159520401],'南秦路'),
    (3644,-1,8,[303132517,303132518],'南秦路'),
    (3810,-1,7,[-402347335],''),
    (3826,1,8,[957106033],'南秦路'),
    (3888,-1,8,[-159520621,-159520517],'南秦路'),
    (3977,1,8,[-957106032],'南秦路'),
    (4023,-1,8,[159520598,159520567],'南秦路'),
    (4416,-1,8,[-1311753701],''),
    (4910,1,9,[1094314240],'惠民一路'),
    (4910,-1,12,[-357448050],'惠民一路'),
    (5233,1,8,[402347342],''),
    (5490,1,14,[303132519],'龟山大道'),
]


def bake(data):
    ref = np.fromfile('src/data/shang/road.bin','<f4').reshape(-1,6)[:,:2].astype(float)
    direct = np.gradient(ref,axis=0)
    direct /= np.linalg.norm(direct,axis=1)[:,None]
    side = np.column_stack([-direct[:,1],direct[:,0]])
    tree = cKDTree(ref)

    def project(ll):
        return (np.asarray(ll)-[109.9261774,33.8713356])*[92484,-110921]

    def local(p):
        dist, i = tree.query(p)
        return np.stack((2*i+np.sum((p-ref[i])*direct[i],axis=-1),
                         np.sum((p-ref[i])*side[i],axis=-1)),axis=-1)

    roads = []
    for m,s,w,ids,title in links:
        controls = []
        for wid in ids:
            ll = data[str(abs(wid))][1]
            for a,u in local(project(ll[::int(np.sign(wid))])):
                if u*s <= (12 if s>0 else 28):
                    continue
                if not controls or np.linalg.norm([a-controls[-1][0],u-controls[-1][1]])>3:
                    controls.append([round(a,1),round(u,1)])
                if abs(u)>200: break
        ramp = 3450<m<4100 and bool(title)
        roads.append(dict(m=m,side=s,width=w,name=title,ramp=ramp,path=controls))

    # Fit a rotated box to the longest facade, ignoring irregular compounds.
    # Store centreline coordinates to follow the runtime spline exactly.
    lots = []
    for wid,(tags,ll) in data.items():
        if 'building' not in tags or len(ll)<4 or ll[0]!=ll[-1]:
            continue
        p=project(ll)
        if tree.query(p[0])[0]>245:
            continue
        b=np.diff(p,axis=0)
        L=np.linalg.norm(b,axis=1)
        if np.max(L)<4: continue
        d=b[L.argmax()]/np.max(L)
        basis=np.stack(([-d[1],d[0]],d))
        q=p@basis.T
        lo,hi=q.min(axis=0),q.max(axis=0)
        w,l=hi-lo
        if min(w,l)<6 or max(w,l)>132: continue
        xy=(lo+hi)*.5@basis
        m,u=local(xy)
        if m<30 or m>5500 or abs(u)>225 or abs(u)<17: continue
        i=round(m/2)
        angle=np.arctan2(d@side[i],d@direct[i])
        angle=(angle+np.pi/2)%np.pi-np.pi/2
        levels=tags.get('building:levels','')
        lots.append([round(m,1),round(u,1),round(w,1),round(l,1),round(angle,4),
                     int(levels) if levels.isdigit() else 0,int(wid)])
    result={'roads':roads,'footprints':sorted(lots)}
    Path('src/avenueData.json').write_text(json.dumps(result,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')


if __name__ == '__main__':
    bake(extract(sys.argv[1]))
