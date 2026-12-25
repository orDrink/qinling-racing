"""Build scenery beyond both timing lines from the Shaanxi OSM way graph
and Skadi elevations. Run from the project root. Use the same inputs as
atlas.py, optionally with a trusted local scan.pkl via --scout-cache.
"""
from pathlib import Path
from collections import defaultdict
import gzip,json,sys,re,zlib
import numpy as np
from scipy.ndimage import gaussian_filter1d as smooth
from scipy.spatial import cKDTree

root=Path(sys.argv[1]) if len(sys.argv)>1 else Path('reference')
categories='trunk primary secondary tertiary unclassified residential motorway track service road living_street'.split()
def network():
    if '--scout-cache' in sys.argv:
        import pickle
        with (root/'scan.pkl').open('rb') as f:
            return pickle.load(f)[0]
    import osmium
    roads={}
    f=osmium.FileProcessor(str(root/'shaanxi.osm.pbf')).with_locations('flex_mem')
    for w in f.with_filter(osmium.filter.EntityFilter(osmium.osm.WAY)):
        if w.tags.get('highway') not in categories:continue
        pts=[(p.lon,p.lat) for p in w.nodes if p.location.valid()]
        if pts and 106.55<pts[0][0]<111.2 and 32.9<pts[0][1]<34.55:roads[w.id]=(dict(w.tags),pts)
    return roads

roads=network()
origin=json.loads(re.sub(r'(\w+):',r'"\1":',Path('src/selector.js').read_text(encoding='utf8').split('const origins=')[1].split('function locate')[0].strip()))
graph=defaultdict(list)
for i,(t,line) in roads.items():
    for a,b in zip(line,line[1:]):
        if a==b:continue
        graph[a].append((b,i))
        graph[b].append((a,i))
units=np.array([92484.,-110921.])
nodes=list(graph)
tree=cKDTree(np.asarray(nodes)*units)
def unit(x):
    return x/max(np.linalg.norm(x),.001)
def rank(i):
    t=roads[i][0]
    return categories.index(t['highway'])
def select(key,p,v):
    choices=[]
    for index in tree.query((org+p/units)*[92484,-110921],k=80)[1]:
        a=nodes[index]
        x=(a-org)*units
        for b,i in graph[a]:
            if rank(i)==6:continue
            u=(b-org)*units-x
            d=unit(u)
            y=x+u*np.clip(np.dot(p-x,u)/np.dot(u,u),0,1)
            dist=np.linalg.norm(y-p)
            forward=np.dot(v,d)
            if forward<-.12 or np.dot(x+u-p,v)<-8:continue
            error=dist+50*(1-forward)+rank(i)*1.9
            choices.append((error,dist,i,a,b,y))
    for _,dist,i,a,b,y in sorted(choices):
        if dist>78:continue
        seen={a}
        pts=[y];ids=[i];span=0
        while span<840 and b not in seen:
            seen.add(b)
            xy=(b-org)*units
            span+=np.linalg.norm(xy-pts[-1])
            if np.linalg.norm(xy-pts[-1])>.1:pts.append(xy)
            options=[]
            d=unit(pts[-1]-pts[-2]) if len(pts)>1 else v
            for c,j in graph[b]:
                if c in seen or rank(j)==6:continue
                heading=np.dot(d,unit((np.subtract(c,b))*units))
                if heading<-.49 and j!=i:continue
                same=j==i or (roads[i][0].get('ref') and roads[j][0].get('ref')==roads[i][0].get('ref'))
                options.append((heading+.82*bool(same)-.075*rank(j),j,c))
            if not options:break
            _,i,b=max(options)
            if ids[-1]!=i:ids.append(i)
        if span>165:return np.array(pts),ids,dist
    return None,[],0

tiles={}
def height(ll):
    h=[]
    for x,y in ll:
        i,j=int(x),int(y)
        if (i,j) not in tiles:
            with gzip.open(root/f'N{j}E{i}.hgt.gz') as f:
                tiles[i,j]=np.frombuffer(f.read(),'>i2').reshape(3601,3601)
        h.append(tiles[i,j][round((j+1-y)*3600),round((x-i)*3600)])
    return np.asarray(h,dtype=float)

out={}
for key,base in origin.items():
    org=np.array(base)
    units[0]=92336 if key=='qin' else 92484
    road=np.fromfile('src/data/'+key+'/road.bin','<f4').astype(float).reshape(-1,6)
    ends=out[key]=[]
    for direction in [-1,1]:
        p=road[::direction][-1]
        v=unit(p[:2]-road[::direction][-3,:2])
        if key in ['song','xiong'] and direction==1:
            ends.append(None);continue
        xy,ids,gap=select(key,p[:2],v)
        if not ids:
            print(key,direction,'no match')
            ends.append(None);continue
        s=np.r_[0,np.linalg.norm(np.diff(xy,axis=0),axis=1).cumsum()]
        d=np.arange(0,min(800,s[-1]),4.)
        a=np.stack([np.interp(d,s,col) for col in xy.T],axis=1)
        a=smooth(a,2.5,axis=0,mode='nearest')
        # Ease from the final race tangent onto the mapped way. Avoid a
        # discontinuity from survey offsets between the road and the DEM.
        u=np.clip(d/max(50,2*gap+18),0,1)[:,None]
        a+=((p[:2]+v*d[:,None])-a)*(1-u*u*(3-2*u))
        h=smooth(height(org+a/units),7)
        grade=(p[2]-road[::direction][-2,2])*.5
        t=np.clip(d/160,0,1)
        y=p[2]+(h-h[0])*t*t*(3-2*t)+grade*d*(1-t)**2
        y=np.r_[0,np.cumsum(np.diff(y).clip(-.46,.46))]
        points=np.rint(np.c_[a-p[:2],y]*10).astype(int)
        # Keep anchor coordinates relative to the race endpoint, delta coded.
        delta=np.diff(points,axis=0)
        print(key,direction,round(gap),len(points)*4,ids[:3],roads[ids[0]][0].get('name',''),round(np.min(np.linalg.norm(delta[:,:2],axis=1))/10,1))
        ends.append([ids,delta.ravel().tolist()])
# An extra strip of real terrain beyond the truncated +/-8 km survey grid.
out['hills']={}
for key in ['mang','ji','tian','dan']:
    org=np.array(origin[key])
    road=np.fromfile('src/data/'+key+'/road.bin','<f4').astype(float).reshape(-1,6)
    strips=out['hills'][key]=[]
    for p in road[[0,-1],:2]:
        k=int(np.argmax(abs(p)))
        s=int(np.sign(p[k]))
        q=round(p[1-k]/100)*100
        x,y=np.meshgrid(np.arange(7750,11251,100)*s,np.arange(q-3300,q+3301,110))
        xy=np.c_[x.ravel(),y.ravel()][:,::1 if k==0 else -1]
        z=np.rint((height(org+xy/units)-800)/4).astype(int)
        strips.append([k,s,q,np.diff(z,prepend=0).tolist()])
Path('src/data/continuations.bin').write_bytes(zlib.compress(json.dumps(out,separators=(',',':')).encode(),9))
