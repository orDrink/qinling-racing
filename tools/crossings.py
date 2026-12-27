"""Bake nearby OSM roads. Usage: python tools/crossings.py shaanxi.osm.pbf
Input is the Shaanxi OSM extract also used for the atlas. The table records
reviewed way IDs and approximate branch stations. No imagery is distributed.
"""
import json, re, sys
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree
from scipy.interpolate import CubicSpline

# Paired motorway ways, then road crossings under the elevated North Ring.
spans = {
    'dan': [(377943032,377943034),(377943006,377943004),(377942983,377942971),(348699869,348699865)],
    'nan': [(284977963,284978011),(284977973,284978020)],
    'tian': [(300884308,243766425),(299674768,299674751),(299674774,299674770),(299674744,299674746)],
    'ring': [(1093992666,),(1093992649,),(1093721179,),(463855379,),(1311753681,),(756753535,)]
}
# Signed station selects the side of the surveyed road. The ring's two
# carriageways share one geographic centre, independent of race direction.
arms = {
    'ring': {88:1593715496,-88:1593715496,2845:1093721174,2966:1311753694,-2966:1311753693,3903:1311753691},
    'lake': {1380:1093721175,1818:1093721177,9858:159520405,-10441:159520498},
    'ji': {-11807:1436966476,12898:1436966494,-14434:1436966495,16217:746608102,-17723:1436966496},
    'mang': {10137:551371250,-14859:1427496837,15144:1192177493,18955:601999050},
    'dan': {349:502660029,-2534:812718341,-9609:502660032,-9777:502660031,-10203:502660033,-13587:1122898802,-15865:551187812},
    'xiane': {287:470409754},
    'mu': {-5061:1342388651,5154:1342388652,-6241:1434596433,-6664:532104985},
    'man': {-3225:550923092,-10004:550923075,11096:550923059,12529:550923078,14123:550923088,-15772:550788388},
    'tian': {-704:1102900255,3483:550790882,-4150:797131050,-5313:797131059,5421:797131053,5517:797131052,
             -9581:399109087,-12807:1395015172,15932:1388549890,-16623:1395463340,18082:1395012416},
    'nan': {4357:284977934},
    'wen': {11067:503677887,17226:503503394,-18168:1447292861}
}
# The same street may be split at a bridge abutment or a T-junction.
through = {1311753681:[1311753686],812718341:[812718342,812718343],
           1192177493:[1192177492,596012138],550923059:[550923066]}
wanted = {i for pairs in spans.values() for pair in pairs for i in pair}
wanted.update(i for roads in arms.values() for i in roads.values())
wanted.update(i for links in through.values() for i in links)
def source(path):
    import osmium
    ways = {}
    data = osmium.FileProcessor(path).with_locations('flex_mem')
    for w in data.with_filter(osmium.filter.EntityFilter(osmium.osm.WAY)):
        if w.id in wanted or w.tags.get('highway')=='motorway':
            ways[w.id] = (dict(w.tags),[(p.lon,p.lat) for p in w.nodes])
    return ways

def bake(ways):
    origins = Path('src/selector.js').read_text(encoding='utf8').split('const origins=')[1].split('const settings')[0]
    origins = json.loads(re.sub(r'(\w+):', r'"\1":', origins.strip()))
    # Follow the same carriageway past the OSM bridge tag. The render
    # surface continues into the next cut, not just to the last bridge pier.
    ends = {}
    for wid,(tags,ll) in ways.items():
        if tags.get('highway')!='motorway' or len(ll)<2: continue
        for index in (0,-1): ends.setdefault(tuple(ll[index]),[]).append(wid)
    joined = set()
    # The default 1.1 km approach ends over exposed road on G70 and
    # G40. Follow both mapped directions into the next hillside.
    # Distances are measured from the last bridge tag, in way order.
    approaches_m = {299674768: (2550,1100), 299674751: (1100,2550),
                    377943032: (2300,1100), 377943034: (1100,2300)}
    def approaches(wid):
        ll = list(ways[wid][1])
        for reach in reversed(approaches_m.get(wid,(1100,1100))):
            seen = {wid}
            dist = 0
            while dist<reach:
                candidates = [n for n in ends.get(tuple(ll[-1]),[]) if n not in seen]
                if len(candidates)!=1: break
                n = candidates[0]
                if n in wanted:
                    joined.add(n)
                    dist=0
                seen.add(n)
                way = ways[n][1]
                if ll[-1]!=way[0]: way = way[::-1]
                part = np.array(way)
                lengths = np.r_[0,np.linalg.norm(np.diff(part,axis=0)*[92484,110921],axis=1).cumsum()]
                take = lengths[-1] if n in wanted else min(reach-dist,lengths[-1])
                if take<1: break
                ll.extend(p for p,d in zip(way[1:],lengths[1:]) if d<take)
                if take<lengths[-1]:
                    ll.append([np.interp(take,lengths,f) for f in part.T])
                    break
                ll.append(way[-1])
                if n not in wanted: dist += take
            ll.reverse()
        return ll
    out = {}
    for key, branches in arms.items():
        ref = np.fromfile('src/data/'+key+'/road.bin','<f4').reshape(-1,6)[:,:2]
        road = cKDTree(ref)
        layer = out[key] = {'decks':[], 'arms':[]}
        def centreline(i):
            tags, ll = ways[i]
            if tags['highway']=='motorway': ll = approaches(i)
            for link in through.get(i,[]):
                next_line = ways[link][1]
                if ll[0] in (next_line[0],next_line[-1]): ll=ll[::-1]
                if next_line[0]!=ll[-1]: next_line=next_line[::-1]
                assert next_line[0]==ll[-1]
                ll=ll+next_line[1:]
            line = (np.array(ll)-origins[key])*[92484,-110921]
            dist = np.r_[0,np.linalg.norm(np.diff(line,axis=0),axis=1).cumsum()]
            keep = np.r_[True,np.diff(dist)>.1]
            return tags, CubicSpline(dist[keep],line[keep],bc_type='natural'), dist[-1]
        for pair in spans.get(key,[]):
            if set(pair)<=joined: continue
            assert not set(pair)&joined
            for i in pair:
                tags, curve, length = centreline(i)
                bridge = key!='ring'
                if bridge:
                    assert tags.get('bridge')=='yes'
                stations = np.linspace(0,length,1+int(np.ceil(length/(28 if bridge else 13))))
                near = road.query(curve(stations))[0] < (550 if bridge else 270)
                ids = np.flatnonzero(near)
                if not len(ids): raise ValueError(i)
                width = 5.65 if bridge else 5.25 if tags['highway'] in ('trunk','primary') else 3.1
                layer['decks'].append([i,width,np.round(curve(stations[ids[0]:ids[-1]+1]),1).tolist()])
        for signed, i in branches.items():
            tags, curve, length = centreline(i)
            m, s = abs(signed)//2, np.sign(signed)
            sample = np.linspace(0,length,max(2,int(length/2)))
            start = sample[np.argmin(np.linalg.norm(curve(sample)-ref[m],axis=1))]
            dx,dz = (ref[m+1]-ref[m-1])/4
            axis = np.array([[-dz*s,dx],[dx*s,dz]])
            def local(track): return (curve(np.clip(track,0,length))-ref[m])@axis
            sign = max((-1,1),key=lambda k:local(start+25*k)[0])
            extent = min(start if sign<0 else length-start,240 if key=='ring' else 148)
            line = local(start+sign*np.linspace(0,extent,max(3,int(extent/11)+1)))
            line = line[line[:,0]>8]
            if len(line)<1: raise ValueError((key,i))
            major = tags['highway'] in ('primary','trunk','secondary','tertiary')
            layer['arms'].append([i,signed,3.35 if major else 2.55,np.round(line,1).tolist()])
    Path('src/data/crossings.json').write_text(json.dumps(out,separators=(',',':'))+'\n')
if __name__=='__main__':
    bake(source(sys.argv[1]))
