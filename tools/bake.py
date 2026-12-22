"""Bake local S307, DEM, adaptive terrain and planting samples into portable buffers.
Run from project root after downloading reference inputs (see README).
"""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter1d,map_coordinates
from scipy.spatial import Delaunay,cKDTree
from scipy.interpolate import LinearNDInterpolator
from courses import route
import json,sys
key=sys.argv[1] if len(sys.argv)>1 else 'lake'
out=Path('src/data')/key
out.mkdir(exist_ok=True)
rng=np.random.default_rng(307)
ll,origin=route(key)
ring=key=='ring'
xiane=key=='xiane'
(out/'centerline.json').write_text(json.dumps(ll.tolist()))
units=[92484. if key!='qin' else 92336.,-110921.]
xy=(ll-origin)*units
west=int(origin[0])
grid=np.vstack([np.array(Image.open(f'reference/N{i}E{west}.tif')) for i in (34,33)])
def sample(p):
    lon,lat=(p/units+origin).T
    return map_coordinates(grid,[(35-lat)*3600,(lon-west)*3600],order=1,mode='nearest').astype(float)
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
mountain=key in ('qin','song','ma','arrow')
if mountain:
    # Blend a broad transition on long sparse chords with a tighter kernel
    # on switchbacks. Extend the tangent so the timing ends don't recede.
    def smooth(scale):
        span=128
        pad=np.arange(1,span+1)[:,None]
        extended=np.vstack((raw[0]+pad[::-1]*(raw[0]-raw[1]),raw,
                            raw[-1]+pad*(raw[-1]-raw[-2])))
        return gaussian_filter1d(extended,scale,axis=0)[span:-span]
    near=smooth(8 if key=='song' else 11)
    broad=smooth(17 if key=='song' else 29)
    delta=np.linalg.norm(broad-near,axis=1)
    from scipy.ndimage import maximum_filter1d
    limit=2.8 if key=='song' else 5.0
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
if xiane or mountain:
    # Two digitized switchbacks at the dam need space for the rear axle
    # and the inside barrier. Only fair the immediate apex, in metre steps.
    for _ in range(10):
        curve=np.linalg.norm(np.gradient(np.gradient(pts,axis=0),axis=0),axis=1)
        mask=np.clip((maximum_filter1d(curve,29)-.09)/.025,0,1)
        if not mask.any():break
        pts+=gaussian_filter1d(mask,7)[:,None]*(gaussian_filter1d(pts,5,axis=0)-pts)
        pts=resample(pts,1)
height=gaussian_filter1d(sample(pts),54 if key=='song' else 82,mode='nearest')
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
pts3=resample(np.c_[pts,height],2)
p=pts3[:,:2]
h=pts3[:,2]
right=np.gradient(p,axis=0)[:,::-1]*[-1,1]
right/=np.linalg.norm(right,axis=1)[:,None]
bend=(np.gradient(right,axis=0)*right[:,::-1]*[-1,1]).sum(axis=1)/2
# Mild crossfall into turns. Positive curvature is a right turn in x,z axes.
bank=np.clip(-gaussian_filter1d(bend,5)*1.1,-.039,.039)
side=(sample(p+right*19)-sample(p-right*19))/38
side=gaussian_filter1d(side,7)
print('metres',2*(len(p)-1),'pass',h.argmax()*2,'heights',h[0],h.max(),h[-1],'minimum radius',1/max(abs(bend)))
np.c_[p,h,bank,bend,side].astype('<f4').tofile(out/'road.bin')
# Use offset rings near the pavement, with progressively sparser triangles away.
x=[p[::3]]
for width,stride in [(4.25,2),(5.5,3),(8,3),(13,4),(21,6),(32,9),(47,12)]:
    for sign in (-1,1):
        x.append((p+right*width*sign)[::stride])
tree=cKDTree(p)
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
    g=corridor(step,far)
    g+=rng.uniform(-.32,.32,g.shape)*step
    d,k=tree.query(g)
    x.append(g[(d>=near)&(d<far)&(np.abs(g).max(axis=1)<8030)])
if key=='song':
    gx,gz=np.meshgrid(np.arange(-75,76,3),np.arange(-75,76,3))
    x.append(p[-1]+np.c_[gx.ravel(),gz.ravel()])
if ring:
    # Sample the urban shoulder often enough to blend retaining walls into
    # the natural ground without a long triangle covering a side street.
    u=np.arange(16,222,7)
    x.append((p[::3,None,:]+right[::3,None,:]*u[None,:,None]).reshape(-1,2))
x=np.unique(np.round(np.vstack(x)*5,0),axis=0)/5
def distance(x):
    d,k=tree.query(x)
    delta=x-p[k]
    lateral=(delta*right[k]).sum(axis=1)
    d=np.where((k>0)&(k<len(h)-1),np.abs(lateral),d)
    return d,k,lateral
d,k,lat=distance(x)
ground=sample(x)
edge=14.3 if ring else 5.1 if xiane or key=='song' else 6.1
w=np.clip((d-edge)/30,0,1)**.76
cut=np.minimum(3.3,np.maximum(0,d-edge-.1)*.74)*np.tanh(side[k]*np.sign(lat)*4)
road=h[k]+bank[k]*np.clip(lat,-4,4)-.19
y=road+(ground-road)*w+cut*(1-w)
y+=rng.normal(0,.34,len(y))*np.clip((d-edge)/4,0,1)*np.clip((d-10)*-.012+1,.15,1)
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
tri=Delaunay(x)
if xiane:
    reservoir.save_water(out,x,tri.simplices,y)
interp=LinearNDInterpolator(tri,y)
print('mesh',len(x),len(tri.simplices))
assert np.max(np.abs(x))<8191
np.round(np.c_[x*4,(y-800)*20,np.minimum(d*10,32000)]).astype('<i2').tofile(out/'land.bin')
tri.simplices.astype('<u4' if len(x)>=65536 else '<u2').tofile(out/'tri.bin')
# Pre-project forest roots onto exactly the triangulated surface.
trees=[]
for step,near,far in [(4.1,16 if ring else 6.8,42),(6.4,42,134),(10.8,134,340),(20,340,740)]:
    g=corridor(step,far)
    g+=rng.uniform(-.48,.48,g.shape)*step
    d,k,lat=distance(g)
    keep=(d>near)&(d<=far)
    g,d,k,lat=g[keep],d[keep],k[keep],lat[keep]
    height=interp(g)
    openValley=height<790 if key in ('lake','xiane') else height<(770 if ring else 950)
    r=rng.random(len(k))
    keep=(r>.10+openValley*.42)&~((lat*side[k]<0)&(d<19)&(r<.83))
    if key=='lake':keep&=~(((height<760.2)&(g[:,1]<-1400))|((k>len(p)-400)&(lat<0)&(d<80))|((k<210)&(d<28)))
    if ring:keep&=~((lat>0)&(d<315))
    if xiane:keep&=reservoir.plant(g,height,k,lat,d)
    trees.append(np.c_[g[keep],height[keep]-800,d[keep]])
trees=np.vstack(trees)
print('trees',len(trees))
np.round(trees*[4,4,20,10]).astype('<i2').tofile(out/'trees.bin')

