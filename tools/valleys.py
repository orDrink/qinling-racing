"""Bake mapped watercourses, farm polygons and village locations for the expansion."""
import json
from pathlib import Path
import numpy as np
import shapely as sh
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter1d
from survey import units
def nearby(k):
    return json.loads(Path('tools/'+k+'-banks.json').read_text())
# Low points along the Manchuan valley, in metres above sea level.
# The DEM contains treetops and very steep spurs under the mapped road.
def valley_level(station):
    return np.interp(station,[0,800,2300,3200,4250,5400,7400,8300,10000,11580,12500,15100,15900],
                     [439,428,409,399,390,379,354,344,321,308,305,299,298])

def river_profile(a,station,ident):
    # Solve on stream chainage. Nearby hairpins must never reverse flow.
    s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(a,axis=0),axis=1))]
    if ident=='159458085':return 308.5-s*.0029
    if ident=='243766431':return 299.3-s*.00165
    if ident in ('550788407','550923136','550923143'):
        return valley_level(station[-1])+.013*(s[-1]-s)
    # Keep the two sides level and the downstream gradient below 1.8%.
    x=np.linspace(0,1,len(a))
    t=valley_level(station)
    h=gaussian_filter1d(t,25,mode='nearest')
    h+=(1-x)*(t[0]-h[0])+x*(t[-1]-h[-1])
    delta=np.clip(-np.diff(h),np.diff(s)*.001,np.diff(s)*.017)
    for _ in range(5):
        delta=np.clip(delta+(t[0]-t[-1]-delta.sum())*np.diff(s)/s[-1],np.diff(s)*.001,np.diff(s)*.018)
    return t[0]-np.r_[0,np.cumsum(delta)]

def prepare(k,origin,p,h,tree,structures,sample,out):
    rows=[];beds=[];anchors=[];settlements=[]
    line=sh.LineString(p).simplify(1)
    for ident,(tag,raw) in nearby(k).items():
        xy=(np.array(raw)-origin)*units
        if tag=='building':
            xy=xy.mean(axis=0)
            d,i=tree.query(xy)
            if not 8<d<46 or i<35 or i>=len(p)-35:continue
            n=p[i+1]-p[i-1]
            side=np.sign((xy-p[i])@(n[::-1]*[-1,1]))
            anchors.append([int(i)*2,int(side*np.clip(d,14,19))])
        if tag=='residential':
            d,i=tree.query(xy)
            m=2*i[d<85]
            if len(m):settlements.append([max(74,int(m.min())-45),min(len(p)*2-64,int(m.max())+45)])
        if tag not in ('river','stream'):continue
        path=sh.LineString(xy).intersection(line.buffer(185))
        for part in sh.get_parts(path):
            if part.length<35:continue
            a=sh.get_coordinates(sh.line_interpolate_point(part,np.arange(0,part.length,5)))
            a=gaussian_filter1d(a,1.55,axis=0)
            d,i=tree.query(a)
            w=(3.4 if tag=='stream' else {'man':16,'tian':9,'nan':6,'xiong':3,'luo':5}.get(k,4))
            width=np.minimum(w,np.maximum(1.2,d-9))
            under=np.zeros(len(a),bool)
            for x,y in structures['bridge']:
                under|=(i*2>x+5)&(i*2<y-5)
            width[under]=w
            valid=(d>10.5)|under
            if k=='nan':valid&=i>1950
            if k=='xiong':valid&=i<630
            # Blend the mapped stream bed with a clearance below the nearest road.
            z=gaussian_filter1d(np.minimum(h[i]-5,sample(a)-1.2),7)
            z=np.minimum(z,h[i]-3.65)
            if k=='man':
                z=river_profile(a,i*2,ident)
                if tag=='stream':
                    width=np.minimum(width,np.maximum(1.2,d-9))
            normal=np.gradient(a,axis=0)[:,::-1]*[-1,1]
            normal/=np.maximum(np.linalg.norm(normal,axis=1)[:,None],.01)
            for idx in np.split(np.flatnonzero(valid),np.flatnonzero(np.diff(np.flatnonzero(valid))>1)+1):
                if len(idx)<5:continue
                rows.append(np.c_[a[idx],z[idx]-800,normal[idx]*width[idx,None]])
                beds.append(np.c_[a[idx],z[idx],width[idx]])
    anchors.sort();settlements.sort()
    print(k,'houses',len(anchors),'villages',settlements[:12])
    placement=dict(anchors=anchors,villages=settlements)
    (out/'settlements.json').write_text(json.dumps(placement)+'\n')
    (out/'streams.json').write_text(json.dumps([r.round(2).tolist() for r in rows],separators=(',',':'))+'\n')
    if not beds:return None,[]
    beds=np.concatenate(beds)
    pts=[]
    for r in rows:
        for s in (-1,0,1):pts.append(r[:,:2]+s*r[:,3:]*.84)
    return (cKDTree(beds[:,:2]),beds),pts
def carve(beds,x,y,d,key):
    if beds is None:return
    tree,data=beds
    dist,i=tree.query(x)
    _,_,z,w=data[i].T
    if key=='man':
        # Ease the bank into a floodplain, with a wider blend under steep spurs.
        toe=np.maximum(0,dist-w)
        blend=np.clip((104-toe)/65,0,1)*np.clip((d-5)/10,0,1)
        shelf=z+1.4+.27*toe+.0027*toe**2
        y+=blend*(np.clip(y,z-1.8,shelf)-y)
    cut=np.clip((w+5-dist)/6,0,1)*np.clip((d-5.5)/4,0,1)
    y+=cut*(z-1.85-y)
def onbank(beds,g):
    if not beds:return False
    tree,data=beds
    dist,i=tree.query(g)
    return dist<data[i,3]+2
