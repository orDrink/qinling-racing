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

def luofu_valley(origin,road,terrain):
    # OSM 301473631, mouth to headwaters. One profile for both G242 maps.
    # Heights fitted to low valley samples, not the adjacent cliff tops.
    raw=(np.array(nearby('luo')['301473631'][1])[::-1]-origin)*units
    chain=sh.LineString(raw)
    s=np.arange(0,27601,4.)
    a=sh.get_coordinates(sh.line_interpolate_point(chain,s))
    a=gaussian_filter1d(a,2.2,axis=0,mode='nearest')
    xp=[0,1000,2400,3400,4300,5500,6600,7500,8500,9700,10800,12100,
        13300,14400,15500,17000,18300,19600,21500,23300,24900,26500,27600]
    fp=[367,393,429,501,558,648,711,774,846,892,948,983,
        1043,1072,1116,1155,1205,1234,1279,1328,1374,1429,1462]
    z=gaussian_filter1d(np.interp(s,xp,fp),38,mode='nearest')
    # Resolve only pinched inside banks. Leave the mapped bridge crossing intact.
    rt=cKDTree(road)
    for _ in range(3):
        d,j=rt.query(a)
        push=np.maximum(0,13.4-d)*np.clip((26020-s)/100,0,1)
        a+=gaussian_filter1d((a-road[j])*((push/np.maximum(d,1))[:,None]),2,axis=0)
    # Limit local grade over the actual arc including smoothed bends.
    ds=np.linalg.norm(np.diff(a,axis=0),axis=1)
    dz=np.minimum(np.diff(z),ds*.082)
    z=z[0]+np.r_[0,np.cumsum(dz)]
    d,i=cKDTree(a).query(road)
    # Smooth chainage through close bends to keep the road's vertical curves
    # independent of small changes in which river sample is nearest.
    t=gaussian_filter1d(s[i],66,mode='nearest')
    datum=np.interp(t,s,z)+6.8
    rise=gaussian_filter1d(np.clip(terrain-datum,-1.1,3.2),115)
    weight=np.clip((np.arange(len(road))-26700)/1250,0,1)
    profile=datum+rise
    height=profile+(terrain-profile)*weight**2*(3-2*weight)
    # Bound the grade locally without accumulating metres of height loss
    # downstream of every tight turn. Preserve freeboard at the inside bank.
    height=np.maximum(height,np.where(d<44,z[i]+5.4,-np.inf))
    offset=np.arange(len(height))*.084
    height=np.maximum(np.maximum.accumulate(height+offset)-offset,
                      np.maximum.accumulate((height-offset)[::-1])[::-1]+offset)
    height=gaussian_filter1d(height,18,mode='nearest')
    dist,j=rt.query(a)
    width=np.minimum(4.6+.55*np.sin(s*.007)+.4*np.cos(s*.027),np.maximum(2.5,(dist-5)*.55))
    width[s>26000]=3.65
    return height,(a,z,width)

def prepare(k,origin,p,h,tree,structures,sample,out,channel=None):
    rows=[];beds=[];anchors=[];settlements=[]
    line=sh.LineString(p).simplify(1)
    emitted=False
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
        if channel is not None:
            if emitted:continue
            emitted=True
            # One unbroken channel, including the shared 24 m of runoff.
            a,z,width=channel
            near=np.flatnonzero(tree.query(a)[0]<290)
            sl=slice(near[0],near[-1]+1)
            a,z,width=a[sl],z[sl],width[sl]
            normal=np.gradient(a,axis=0)[:,::-1]*[-1,1]
            normal/=np.maximum(np.linalg.norm(normal,axis=1)[:,None],.01)
            rows.append(np.c_[a,z-800,normal*width[:,None]])
            beds.append(np.c_[a,z,width])
            continue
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
    anchors.sort();settlements=sorted((a,b) for a,b in settlements if a<b)
    print(k,'houses',len(anchors),'villages',settlements[:12])
    placement=dict(anchors=anchors,villages=settlements)
    (out/'settlements.json').write_text(json.dumps(placement)+'\n')
    (out/'streams.json').write_text(json.dumps([r.round(2).tolist() for r in rows],separators=(',',':'))+'\n')
    if not beds:return None,[]
    beds=np.concatenate(beds)
    pts=[]
    for r in rows:
        offsets=(-1.9,-1.23,-.84,0,.84,1.23,1.9) if channel is not None else (-.84,0,.84)
        for s in offsets:pts.append(r[:,:2]+s*r[:,3:])
    return (cKDTree(beds[:,:2]),beds),pts
def carve(beds,x,y,d,key):
    if beds is None:return
    tree,data=beds
    dist,i=tree.query(x)
    _,_,z,w=data[i].T
    if key in ('luo','wen','dan','mang'):
        # Interpolate on the nearest segment rather than stepping from point
        # to point. Grade the bench into the river and the opposite rock face.
        for step in (-1,1):
            other=data[np.clip(i+step,0,len(data)-1)]
            delta=other[:,:2]-data[i,:2]
            t=np.clip(((x-data[i,:2])*delta).sum(1)/np.maximum((delta**2).sum(1),.01),0,1)
            separation=np.linalg.norm(x-data[i,:2]-delta*t[:,None],axis=1)
            mask=separation<=dist
            z=np.where(mask,data[i,2]+(other[:,2]-data[i,2])*t,z)
            dist=np.minimum(dist,separation)
        toe=dist-w
        bank=z+np.clip(.62*toe-.64,-1.7,1.55)+np.maximum(0,toe-3)*.24
        reach=np.maximum(0,toe-2)
        target=np.clip(y,bank,bank+.48*reach+.002*reach**2)
        target=np.where(toe<.9,z-.91+.92*toe,target)
        target=np.maximum(z-1.75,target)
        blend=np.clip((100-toe)/60,0,1)*np.clip((d-4.85)/3,0,1)
        y+=blend*(target-y)
        return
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

def valley_route(key,origin,road,height):
    """Keep the river under its bridges and fit a continuous downhill bed."""
    data=nearby(key)
    ids=[86869956] if key=='dan' else [551371261,551371263,551307245,551371260,551371266,551371259,551371258,551371256,601999979,601999980]
    nodes=[]
    for ident in ids:
        points=data[str(ident)][1]
        if nodes:points=points[points.index(nodes[-1])+1:]
        nodes.extend(points)
    line=sh.LineString((np.array(nodes)-origin)*units)
    s=np.arange(0,line.length,7.)
    a=gaussian_filter1d(sh.get_coordinates(sh.line_interpolate_point(line,s)),1.75,axis=0)
    rt=cKDTree(road)
    spans=[rt.query((np.array([u,v])-origin)*units)[1] for kind,u,v in json.loads(Path('tools/'+key+'.json').read_text())['spans'] if kind=='bridge']
    for _ in range(4):
        d,j=rt.query(a)
        push=np.clip(((24 if key=='dan' else 14)-d),0,15)
        for u,v in spans:push*=np.clip(np.maximum(u-j,j-v)/20,0,1)
        a+=gaussian_filter1d((a-road[j])*(push/np.maximum(d,1))[:,None],1.35,axis=0)
    d,j=rt.query(a)
    width=np.minimum((22 if key=='dan' else 5.1)*(1+.12*np.sin(.012*s)),np.maximum(2,(d-5)*.6))
    for u,v in spans:
        width=np.maximum(width,4.6*np.clip(np.minimum(j-u+7,v-j+7)/7,0,1))
    if key=='dan':
        z=np.interp(s,[0,s[-1]],[402,369])
    else:
        smoothed=gaussian_filter1d(height[j],32)
        z=gaussian_filter1d(np.minimum.accumulate(smoothed-7),21)
    dist,i=cKDTree(a).query(road)
    datum=gaussian_filter1d(z[i],92)+7
    fitted=datum+gaussian_filter1d(np.clip(height-datum,-1,4.8),85)
    blend=np.clip((270-dist)/115,0,1)
    height+=(fitted-height)*blend
    return height,(a,z,width)
