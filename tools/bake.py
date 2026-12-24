"""Bake local S307, DEM, adaptive terrain and planting samples into portable buffers.
Run from project root after downloading reference inputs (see README).
"""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter1d,map_coordinates
from scipy.spatial import Delaunay,cKDTree
from scipy.interpolate import LinearNDInterpolator
from courses import route,chains,mapped,new_routes
import json,sys
key=sys.argv[1] if len(sys.argv)>1 else 'lake'
new=key in new_routes
out=Path('src/data')/key
out.mkdir(exist_ok=True)
rng=np.random.default_rng(307)
ll,origin=route(key)
ring=key=='ring'
xiane=key=='xiane'
(out/'centerline.json').write_text(json.dumps(ll.tolist()))
units=[92484. if key!='qin' else 92336.,-110921.]
if key in ('luo','wen'):
    # Bake both sides in a single pass so timing stations coincide on the
    # same banked surface, with 24 m runoff at each side of the split.
    first=route('luo')[0]
    second=route('wen')[0]
    assert np.array_equal(first[-1],second[0])
    joinxy=(first[-1]-origin)*units
    ll=np.vstack([first,second[1:]])
xy=(ll-origin)*units
west=int(origin[0])
survey=mapped(key) if key in chains else None
def dem(x,y):
    if new:
        import gzip
        path=Path('reference')/f'N{y}E{x}.hgt.gz'
        if not path.exists():path=Path('.build/route-scout')/path.name
        with gzip.open(path) as f:
            return np.frombuffer(f.read(),dtype='>i2').reshape(3601,3601)[:-1,:-1].astype(float)
    return np.asarray(Image.open(f'reference/N{y}E{x}.tif'))
west=int(min(ll[:,0])-.09) if survey else west
east=int(max(ll[:,0])+.09) if survey else west
grid=np.vstack([np.hstack([dem(j,i) for j in range(west,east+1)]) for i in ((33,) if new else (34,33))])
def sample(p):
    lon,lat=(p/units+origin).T
    return map_coordinates(grid,[((34 if new else 35)-lat)*3600,(lon-west)*3600],order=1,mode='nearest').astype(float)
def lengths(p):
    return np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]
s=lengths(xy)
if key=='lake':
    # Keep the exact bridge junction inside the playable interval.
    start=(xy[0]-xy[1])/np.linalg.norm(xy[0]-xy[1])
    xy=np.vstack([xy[0]+29*start,xy])
    s=lengths(xy)
if xiane:
    # Place the timing line at the S307 junction, with runoff behind it.
    tangent=xy[-1]-xy[-2]
    xy=np.vstack([xy,xy[-1]+29*tangent/np.linalg.norm(tangent)])
    s=lengths(xy)
# Smooth only the angularity from digitization, preserving the switchbacks.
raw=np.column_stack([np.interp(np.arange(s[-1]+1),s,v) for v in xy.T])
pts=gaussian_filter1d(raw,26 if ring else 12 if xiane else 5.5,axis=0,mode='nearest')
mountain=survey or key in ('qin','song','ma','arrow')
if mountain:
    # Blend a broad transition on long sparse chords with a tighter kernel
    # on switchbacks. Extend the tangent so the timing ends don't recede.
    def smooth(scale):
        span=128
        pad=np.arange(1,span+1)[:,None]
        extended=np.vstack((raw[0]+pad[::-1]*(raw[0]-raw[1]),raw,
                            raw[-1]+pad*(raw[-1]-raw[-2])))
        return gaussian_filter1d(extended,scale,axis=0)[span:-span]
    near=smooth(7 if key=="jin" else 8 if key in ('song','xiong') else 11)
    broad=smooth(16 if key=="jin" else 17 if key in ('song','xiong') else 29)
    delta=np.linalg.norm(broad-near,axis=1)
    from scipy.ndimage import maximum_filter1d
    limit=2.8 if key in ('song','xiong') else 5.0
    blend=gaussian_filter1d(1/(1+(maximum_filter1d(delta,57)/limit)**3),16)
    pts=near+blend[:,None]*(broad-near)
def resample(p,step):
    d=lengths(p)
    return np.column_stack([np.interp(np.arange(0,d[-1],step),d,v) for v in p.T])
pts=resample(pts,1)
# Round the three tightest vertices with a small outward shift, avoiding
# a pinched inside shoulder at the road's real-world width.
tangent=np.gradient(pts,axis=0)
turn=np.gradient(tangent,axis=0)
weight=np.linalg.norm(turn,axis=1)
from scipy.ndimage import maximum_filter1d
shift=np.clip((weight-.075)*44,0,6)
shift=gaussian_filter1d(maximum_filter1d(shift,41),10)
direction=gaussian_filter1d(turn,8,axis=0)
sign=np.sign((direction*tangent[:,::-1]*[-1,1]).sum(axis=1))
pts-=tangent[:,::-1]*[-1,1]*gaussian_filter1d(shift*sign,6)[:,None]
pts=resample(gaussian_filter1d(pts,2,axis=0,mode='nearest'),1)
if key=='jin':
    # Correct the apex while opening the two approach legs. Smoothing the
    # apex alone repeatedly shortens each turn and pinches the inside rail.
    for _ in range(18):
        turn=np.gradient(np.gradient(pts,axis=0),axis=0)
        severity=np.clip((np.linalg.norm(turn,axis=1)-.071)*12,0,1)
        impulse=gaussian_filter1d(turn*severity[:,None],5,axis=0)
        pts=resample(pts+impulse*17-gaussian_filter1d(impulse,14,axis=0)*47,1)
    # Separate two shelf roads near km 1.5. Use the distance between
    # independent legs rather than their distance along the centreline.
    for _ in range(8):
        pair=cKDTree(pts).query_pairs(18,output_type='ndarray')
        pair=pair[np.abs(pair[:,0]-pair[:,1])>50]
        if not len(pair):break
        a,b=pair.T
        v=pts[a]-pts[b]
        d=np.linalg.norm(v,axis=1)
        f=v*((18-d)/np.maximum(d,1))[:,None]
        force=np.zeros_like(pts)
        np.add.at(force,a,f)
        np.add.at(force,b,-f)
        pts=resample(pts+gaussian_filter1d(force,16,axis=0)*.02,1)
elif xiane or mountain:
    # Two digitized switchbacks at the dam need space for the rear axle
    # and the inside barrier. Only fair the immediate apex, in metre steps.
    for _ in range(10):
        curve=np.linalg.norm(np.gradient(np.gradient(pts,axis=0),axis=0),axis=1)
        mask=np.clip((maximum_filter1d(curve,29)-.09)/.025,0,1)
        if not mask.any():break
        pts+=gaussian_filter1d(mask,7)[:,None]*(gaussian_filter1d(pts,5,axis=0)-pts)
        pts=resample(pts,1)
height=gaussian_filter1d(sample(pts),54 if key in ('song','xiong') else 82,mode='nearest')
channel=None
if key in ('luo','wen'):
    from valleys import luofu_valley
    height,channel=luofu_valley(origin,pts,height)
if key in ('dan','mang'):
    from valleys import valley_route
    height,channel=valley_route(key,origin,pts,height)
if survey:
    if key=='man':
        from valleys import valley_level
        base=valley_level(np.arange(len(height)))+6.5
        height=base+gaussian_filter1d(np.clip(height-base,-1.8,3.5),94)
    spans=survey['spans']
    for kind,u,v in spans:
        a,b=cKDTree(pts).query((np.array([u,v])-origin)*units)[1]
        if kind=='tunnel':
            # Use the valley floor at the mouths, not the top of the spur.
            height[max(a-38,0):b+38]=np.linspace(height[max(a-38,0)],height[b+38],b+38-max(a-38,0),endpoint=False)
    height=gaussian_filter1d(height,18,mode='nearest')
if xiane:
    from reservoir import Reservoir
    reservoir=Reservoir(origin,units,resample)
    height=reservoir.profile(pts,height)
if ring:
    # Bridges span the valley; a tunnel follows the portal profile.
    for start,end in [(350,1070),(2050,2420),(2510,2720),(3370,3580),(4050,5070),(5070,5570),(6680,7000)]:
        end=min(end,len(pts)-1)
        height[start:end]=np.linspace(height[start],height[end],end-start,endpoint=False)
    height=gaussian_filter1d(height,75,mode='nearest')
grade=np.gradient(height)
correction=gaussian_filter1d(np.cumsum(grade-np.clip(grade,-.091,.091)),240)
height=np.cumsum(np.clip(grade,-.091,.091))+height[0]+correction
if key=='xiong':
    # The last 24 m are runoff on the far side of the parking area.
    t=np.clip((np.arange(len(height))-len(height)+122)/72,0,1)
    height+=(height[-40]-height)*t*t*(3-2*t)
pts3=resample(np.c_[pts,height],2)
if key in ('luo','wen'):
    split=np.linalg.norm(pts3[:,:2]-joinxy,axis=1).argmin()
    pts3=pts3[:split+13] if key=='luo' else pts3[split-12:]
p=pts3[:,:2]
h=pts3[:,2]
if key=='song':
    # Both summit stages share the exact first leg of the Huangsha alignment.
    # Keep the signed junction and the TV tower in Huangsha's coordinate frame.
    trunk=np.fromfile('src/data/lake/road.bin','<f4').reshape(-1,6)
    fork=5540
    start=trunk[fork//2,:2].astype(float)
    forward=trunk[fork//2+1,:2]-trunk[fork//2-1,:2]
    forward/=np.linalg.norm(forward)
    normal=forward[::-1]*[1,-1]
    radius=12.8
    turn=np.linspace(0,2.48,120)
    arc=start+radius*(np.outer(np.sin(turn),forward)+np.outer(1-np.cos(turn),normal))
    # Tangent join to the first exposed section beyond the tree line.
    join=82
    v=arc[-1]-arc[-2];v/=np.linalg.norm(v)
    w=p[join+1]-p[join-1];w/=np.linalg.norm(w)
    a=np.linspace(0,1,200)[:,None]
    connector=(1-a)**3*arc[-1]+3*a*(1-a)**2*(arc[-1]+v*27)+3*a*a*(1-a)*(p[join]-w*29)+a**3*p[join]
    branch=np.vstack((arc[:-1],connector[:-1],p[join:]))
    s=lengths(branch)
    along=np.arange(0,s[-1],1.)
    branch=np.column_stack([np.interp(along,s,col) for col in branch.T])
    # The old, separately filtered DEM profiles differed by about nine metres.
    # Start on the trunk's slope, then blend back into the village climb.
    natural=np.interp(along-s[len(arc)+len(connector)-2]+join*2,np.arange(len(h))*2,h)
    grade0=trunk[fork//2,2]-trunk[fork//2-1,2]
    base=trunk[fork//2,2]+grade0*.5*np.minimum(along,10)+.085*np.maximum(along-10,0)
    t=np.clip((along-110)/400,0,1)
    elev=gaussian_filter1d(base+(natural-base)*t*t*(3-2*t),9,mode='nearest')
    elev[:5]=trunk[fork//2,2]+grade0*.5*along[:5]
    climb=resample(np.c_[branch,elev],2)
    pts3=np.vstack((trunk[:fork//2,:3],climb))
    p,h=pts3[:,:2],pts3[:,2]
    (out/'centerline.json').write_text(json.dumps((p[::4]/units+origin).round(7).tolist()))
    (out/'junction.json').write_text(json.dumps(dict(fork=fork,summit=int(trunk[:,2].argmax()*2)))+'\n')
right=np.gradient(p,axis=0)[:,::-1]*[-1,1]
right/=np.linalg.norm(right,axis=1)[:,None]
bend=(np.gradient(right,axis=0)*right[:,::-1]*[-1,1]).sum(axis=1)/2
# Mild crossfall into turns. Positive curvature is a right turn in x,z axes.
bank=np.clip(-gaussian_filter1d(bend,5)*1.1,-.039,.039)
side=(sample(p+right*19)-sample(p-right*19))/38
side=gaussian_filter1d(side,7)
if channel is not None:
    # Retaining walls belong on the uphill side, not on the river edge.
    river=channel[0]
    dd,ii=cKDTree(river).query(p)
    upstream=gaussian_filter1d(np.sign(((river[ii]-p)*right).sum(1)),12)
    f=np.clip((58-dd)/32,0,1)
    side+=f*(-upstream*np.clip(np.abs(side)+.12,.22,.65)-side)
if key=='song':
    bank[:fork//2]=trunk[:fork//2,3]
    bend[:fork//2]=trunk[:fork//2,4]
    side[:fork//2]=trunk[:fork//2,5]
    bank[fork//2:fork//2+12]*=np.linspace(0,1,12)
    print('maximum climb grade',np.max(np.abs(np.gradient(h)))/2)
print('metres',2*(len(p)-1),'pass',h.argmax()*2,'heights',h[0],h.max(),h[-1],'minimum radius',1/max(abs(bend)))
np.c_[p,h,bank,bend,side].astype('<f4').tofile(out/'road.bin')
# Use offset rings near the pavement, with progressively sparser triangles away.
x=[p[::3]]
for width,stride in [(4.25,2),(5.5,3),(8,3),(13,4),(21,6),(32,9),(47,12)]:
    for sign in (-1,1):
        x.append((p+right*width*sign)[::stride])
tree=cKDTree(p)
if survey:
    structures={'bridge':[],'tunnel':[]}
    for kind,u,v in spans:
        a,b=2*tree.query((np.array([u,v])-origin)*units)[1]
        assert b>a
        structures[kind].append([int(a),int(b)])
    if key=='nan':
        import shapely as sh
        coast=sh.Polygon((np.array(survey['shore'])-origin)*units).buffer(0)
        # Round sparse digitised corners, then introduce small coves between
        # survey nodes. Preserve the engineered intake and road embankments.
        coast=coast.buffer(21).buffer(-36).buffer(15).simplify(2.1)
        for distance in [-8,0,6,18,36]:
            x.append(sh.get_coordinates(sh.segmentize(coast.buffer(distance,quad_segs=3),8)))
    import valleys
    beds,rings=valleys.prepare(key,origin,p,h,tree,structures,sample,out,channel)
    x.extend(rings)
    (out/'spans.json').write_text(json.dumps(structures)+'\n')
if xiane:
    x.extend([reservoir.coast[::3],reservoir.basin])
def corridor(step,far):
    # Emit one grid per tile intersecting the route, including valley sides.
    size=max(4,int(230/step))
    tile=size*step
    ix,iz=np.meshgrid(np.arange(size),np.arange(size))
    cells=np.c_[ix.ravel(),iz.ravel()]*step
    a=np.arange(-np.ceil(8000/tile),np.ceil(8000/tile))*tile
    x0,z0=np.meshgrid(a,a)
    origins=np.c_[x0.ravel(),z0.ravel()]
    origins=origins[tree.query(origins+tile/2)[0]<far+tile*.8]
    return (origins[:,None,:]+cells).reshape(-1,2)
for step,near,far in [(24,44,370),(48,370,1500),(83,1500,3400),(151,3400,13000)]:
    # Keep 16-bit indices by spending more samples near the road than on the skyline.
    if (key=='arrow' or survey) and near==3400:step=222
    if new:
        step={44:31,370:69,1500:118,3400:250}[near]
        far=min(far,5400)
    g=corridor(step,far)
    g+=rng.uniform(-.32,.32,g.shape)*step
    d,k=tree.query(g)
    x.append(g[(d>=near)&(d<far)&(np.abs(g).max(axis=1)<(13300 if new else 8030))])
if key=='arrow':
    # Short terraces, stream banks and the village lane at the double hairpin.
    gx,gz=np.meshgrid(np.arange(3300,3405,2.6),np.arange(1740,1895,2.6))
    x.append(np.c_[gx.ravel(),gz.ravel()])
    gx,gz=np.meshgrid(np.arange(3330,3357,2),np.arange(1560,1740,2))
    x.append(np.c_[gx.ravel(),gz.ravel()])
if key=='xiong':
    gx,gz=np.meshgrid(np.arange(-87,88,4),np.arange(-87,88,4))
    x.append(p[-13]+np.c_[gx.ravel(),gz.ravel()])
if key=='song':
    gx,gz=np.meshgrid(np.arange(start[0]-62,start[0]+72,3),np.arange(start[1]-64,start[1]+62,3))
    x.append(np.c_[gx.ravel(),gz.ravel()])
    gx,gz=np.meshgrid(np.arange(-75,76,3),np.arange(-75,76,3))
    x.append(p[-1]+np.c_[gx.ravel(),gz.ravel()])
if ring:
    # Sample the urban shoulder often enough to blend retaining walls into
    # the natural ground without a long triangle covering a side street.
    u=np.arange(16,222,7)
    x.append((p[::3,None,:]+right[::3,None,:]*u[None,:,None]).reshape(-1,2))
# The last 440 metres of the int16 range use 4 m steps to carry the
# skyline beyond both ends of long stages. Quantize before triangulation.
def pack_axis(x):
    return np.where(np.abs(x)>7750,np.sign(x)*(7750+(np.abs(x)-7750)/16),x)
def unpack_axis(x):
    return np.where(np.abs(x)>7750,np.sign(x)*(7750+(np.abs(x)-7750)*16),x)
if new:
    x=unpack_axis(np.unique(np.round(pack_axis(np.vstack(x))*4),axis=0)/4)
else:x=np.unique(np.round(np.vstack(x)*5,0),axis=0)/5
def distance(x):
    d,k=tree.query(x)
    delta=x-p[k]
    lateral=(delta*right[k]).sum(axis=1)
    d=np.where((k>0)&(k<len(h)-1),np.abs(lateral),d)
    return d,k,lateral
d,k,lat=distance(x)
ground=sample(x)
edge=14.3 if ring else 5.1 if xiane or key=='song' else 6.1
if key=='song':edge=np.where(2*k<fork,6.1,5.1)
w=np.clip((d-edge)/30,0,1)**.76
cut=np.minimum(3.3,np.maximum(0,d-edge-.1)*.74)*np.tanh(side[k]*np.sign(lat)*4)
road=h[k]+bank[k]*np.clip(lat,-4,4)-.19
y=road+(ground-road)*w+cut*(1-w)
y+=rng.normal(0,.34,len(y))*np.clip((d-edge)/4,0,1)*np.clip((d-10)*-.012+1,.15,1)
if survey:
    if new:
        # Avoid nearest-station cliffs on the bisector between stacked bends.
        reach=np.clip((d-6.1)/22,0,1)
        y=road+np.clip(y-road,-1.05*(d.clip(min=6.1)-6.1),1.18*(d.clip(min=6.1)-6.1))
        y+=reach**2*(3-2*reach)*(ground-y)
    if key=='man':
        verge=np.maximum(d-6,0)
        natural=np.clip(y,road-7-verge*.23,road+verge*.51)
        y+=(natural-y)*np.clip((155-d)/70,0,1)
    if channel is not None:
        rise=np.maximum(0,d-5.4)
        fit=np.clip(y,road-1.0-.82*rise,road+1.06*rise)
        y+=(fit-y)*np.clip((140-d)/87,0,1)
    valleys.carve(beds,x,y,d,key)
    for a,b in structures['bridge']:
        mask=np.clip(np.minimum(k*2-a,b-k*2)/8,0,1)*np.clip((45-d)/25,0,1)
        if channel is not None:
            # Cut the river bed fully under the deck, including the centreline.
            under,idx=cKDTree(channel[0]).query(x)
            depth=channel[1][idx]-1.7
            crossing=np.clip((channel[2][idx]+3-under)/2,0,1)*(d<10)
            y+=crossing*(np.minimum(y,depth)-y)
        y+=mask*(np.minimum(y,road-4.8)-y)
    if key=='nan':
        inside=sh.contains_xy(coast,x[:,0],x[:,1])
        level=float(np.floor(h[:1100].min())-5)
        print('lake level',level)
        # Anchor both banks to one level. Bury the water perimeter under
        # dry land so the silhouette follows the relief at every azimuth.
        near=np.flatnonzero((x[:,0]>80)&(x[:,0]<2270)&(x[:,1]<-4900)&(x[:,1]>-6500))
        separation=sh.distance(coast.boundary,sh.points(x[near]))
        signed=separation*np.where(inside[near],-1,1)
        east,south=x[near].T
        shore_noise=(2.4*np.sin(east*.075+south*.035)+1.55*np.cos(south*.19-east*.025)
                     +.85*np.cos(east*.26+south*.23))
        signed+=shore_noise*np.clip((2030-east)/90,0,1)
        bench=level+np.clip(signed*.32,-4,11)
        blend=np.clip((36-separation)/29,0,1)*np.clip((d[near]-6)/5,0,1)
        y[near]+=(bench-y[near])*blend
        submerged=near[(signed<-1)&(d[near]>8)]
        y[submerged]=np.minimum(y[submerged],level-.45)
        rim=near[(signed>4)&(signed<29)&(d[near]>8)]
        y[rim]=np.maximum(y[rim],level+1.1)
        holes=sh.LineString(p[:2300]).buffer(6.8)
        patch=sh.constrained_delaunay_triangles(coast.buffer(13,quad_segs=3).difference(holes))
        verts=np.array([sh.get_coordinates(t)[:3] for t in sh.get_parts(patch)])
        (out/'lake.json').write_text(json.dumps(dict(level=level-800,verts=verts.round(2).reshape(-1,2).tolist())))
if key=='lake':
    lake=(ground<759.6)&(x[:,1]<-1400)&(x[:,0]<525)&(d>8)
    y[lake]=np.minimum(y[lake],757.5)
    shore=(2*k>2*len(p)-677)&(lat<-5)&(d<94)
    y[shore]=np.minimum(y[shore],np.maximum(756,road[shore]-(d[shore]-5)*.68))
if xiane:
    reservoir.sculpt(x,y,d,k,lat,road,len(p))
if ring:
    for start,end in [(365,1045),(2060,2395),(2520,2696),(3385,3554),(4060,4435),(5070,5540),(6700,6985)]:
        span=np.clip(np.minimum(2*k-start,end-2*k)/28,0,1)*np.clip((65-d)/36,0,1)
        y+=span*(np.minimum(ground,road-7)-y)
if key=='arrow':
    X,Z=x.T
    # Match the road-facing yards to the access lane, then carve the stream.
    # Coordinates are in metres, not elevations from a surveyed village plan.
    yard=np.maximum.reduce([3313-X,X-3392,1778-Z,Z-1870])
    level=973.20+np.clip(Z-1778,0,100)*.019
    y+=np.clip(1-yard/12,0,1)*(level-y)
    y=np.where((d<5.8)&(k>4650)&(k<4800),np.minimum(y,road),y)
    bank=np.abs(X-3345-2*np.sin((Z-1773)*.056))
    bed=970.55+(Z-1773)*.016
    weight=np.clip(1-(bank-3.7)/4,0,1)*np.clip(np.minimum(Z-1562,1893-Z)/15,0,1)
    y+=(bed-y)*weight
tri=Delaunay(x)
if xiane:
    reservoir.save_water(out,x,tri.simplices,y)
interp=LinearNDInterpolator(tri,y)
print('mesh',len(x),len(tri.simplices))
encoded=pack_axis(x) if new else x
assert np.max(np.abs(encoded))<8191
if survey:y=np.clip(y,-800,2436)
np.round(np.c_[encoded*4,(y-800)*20,np.minimum(d*10,32000)]).astype('<i2').tofile(out/'land.bin')
tri.simplices.astype('<u4' if len(x)>=65536 else '<u2').tofile(out/'tri.bin')
# Pre-project forest roots onto exactly the triangulated surface.
trees=[]
for step,near,far in [(4.1,16 if ring else 6.8,42),(6.4,42,134),(10.8,134,340),(20,340,740)]:
    if new:step*=1.21 if near<42 else 1.35
    g=corridor(step,far)
    g+=rng.uniform(-.48,.48,g.shape)*step
    d,k,lat=distance(g)
    keep=(d>near)&(d<=far)
    g,d,k,lat=g[keep],d[keep],k[keep],lat[keep]
    height=interp(g)
    openValley=height<790 if key in ('lake','xiane') else height<(770 if ring else 950)
    r=rng.random(len(k))
    keep=(r>.10+openValley*.42)&~((lat*side[k]<0)&(d<19)&(r<.83))
    if key=='nan':keep&=~sh.contains_xy(coast,g[:,0],g[:,1])
    if survey and beds:keep&=~valleys.onbank(beds,g)
    if survey:keep&=np.isfinite(height)&(np.abs(g).max(axis=1)<8190)&(height<2437)
    if key=='lake':keep&=~(((height<760.2)&(g[:,1]<-1400))|((k>len(p)-400)&(lat<0)&(d<80))|((k<210)&(d<28)))
    if key=='song':keep&=~((k<210)&(d<28))
    if ring:keep&=~((lat>0)&(d<315))
    if xiane:keep&=reservoir.plant(g,height,k,lat,d)
    trees.append(np.c_[g[keep],height[keep]-800,d[keep]])
trees=np.vstack(trees)
print('trees',len(trees))
np.round(trees*[4,4,20,10]).astype('<i2').tofile(out/'trees.bin')

