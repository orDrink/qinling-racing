"""Clip OSM farmland to the actual terrain faces after tools/bake.py.
Requires Shapely >=2.1. All coordinates here are local metres.
"""
from pathlib import Path
import json, xml.etree.ElementTree as ET
import numpy as np
import shapely as sh
from courses import route,chains
from valleys import nearby

def build(key,area):
    base=Path('src/data')/key
    origin=route(key)[1]
    units=[92336 if key=='qin' else 92484,-110921]
    road=np.fromfile(base/'road.bin','<f4').reshape(-1,6)
    land=np.fromfile(base/'land.bin','<i2').reshape(-1,4)
    points=land[:,:2]*.25
    if key in ("jin","ji","mang","dan"):
        points=np.where(abs(points)>7750,np.sign(points)*(7750+(abs(points)-7750)*16),points)
    tri=np.fromfile(base/'tri.bin','<u4' if len(land)>=65536 else '<u2').reshape(-1,3)
    line=sh.LineString(road[:,:2]).simplify(.55)
    verge=line.buffer(9 if key!='ring' else 24)
    corridor=line.buffer(123).difference(verge)
    def polygons():
        if key in chains:
            for ident,(tag,pts) in nearby(key).items():yield int(ident),tag,pts
            return
        root=ET.parse('reference/'+area+'.osm')
        ll={n.get('id'):(float(n.get('lon')),float(n.get('lat'))) for n in root.findall('node')}
        for way in root.findall('way'):
            tags={t.get('k'):t.get('v') for t in way.findall('tag')}
            kind='solar' if tags.get('plant:source')=='solar' else tags.get('landuse')
            if kind:yield int(way.get('id')),kind,[ll[n.get('ref')] for n in way.findall('nd')]
    selected=[]
    for ident,kind,pts in polygons():
        if kind not in ['allotments','farmland','plant_nursery','solar','farmyard','orchard']:continue
        p=(np.array(pts)-origin)*units
        if len(p)<4 or not np.array_equal(p[0],p[-1]):continue
        field=sh.Polygon(p).buffer(0).intersection(corridor)
        if field.area<90:continue
        selected.append((ident,kind,field))
    if key in ['xiong','tian']:
        # Hand-traced cultivation zones. Keep a setback around stream beds,
        # mapped agricultural polygons and the full route, including hairpins.
        water=[]
        for row in json.loads((base/'streams.json').read_text()):
            r=np.array(row)
            if len(r)>1:water.append(sh.LineString(r[:,:2]).buffer(np.linalg.norm(r[:,3:],axis=1).max()*1.8+4))
        free=corridor.difference(sh.union_all(water+[p for _,_,p in selected]))
        sites=[(1340,-1,21),(1510,-1,35),(2260,1,29),(2180,-1,27)] if key=='xiong' else [(11944,-1,65),(12099,-1,62),(12600,1,21)]
        for j,(m,s,dist) in enumerate(sites):
            i=m//2
            f=(road[i+1,:2]-road[i-1,:2])*.25
            u=f[::-1]*[-s,s]
            for k in range(3):
                pts=[road[i,:2]+f*(d+k*6)+u*(dist+v+k*21) for d,v in
                    [(-72,6),(-35,0),(41,1),(68,7),(52,20),(-21,18),(-61,22)]]
                field=sh.Polygon(pts).intersection(free)
                if field.area>100:
                    selected.append((900+j*3+k,'allotments',field))
                    free=free.difference(field.buffer(1.4))
    if key=='arrow':
        # Approximate narrow garden strips by the lane, west of the bend.
        selected.append((0,'allotments',sh.Polygon([(3298,1784),(3313,1788),(3314,1856),(3282,1848)])))
    faces=np.flatnonzero((land[tri,3].min(1)<1300)&(land[tri,3].max(1)>74))
    polys=sh.polygons(points[tri[faces]])
    tree=sh.STRtree(polys)
    records=[];data=[]
    for ident,kind,field in selected:
        start=len(records)
        if kind=='solar':
            # Four independently anchored feet. Elevation is resolved in game after grading.
            x0,z0,x1,z1=field.bounds
            for z in np.arange(z0,z1,5.8):
                for x in np.arange(x0,x1,6.2):
                    if not field.contains(sh.box(x-2.9,z-1.4,x+2.9,z+1.4)):continue
                    pts=sh.points([(x-2.9,z-1.4),(x+2.9,z-1.4),(x+2.9,z+1.4),(x-2.9,z+1.4)])
                    ids,idx=tree.query(pts,predicate='intersects')
                    if len(set(ids))!=4:continue
                    coords=sh.get_coordinates(pts)
                    for j in range(4):
                        i=faces[idx[np.argmax(ids==j)]]
                        a,b,c=points[tri[i]]
                        v=np.linalg.solve(np.stack((b-a,c-a)).T,coords[j]-a)
                        records.append([i,*np.round(v*32767).astype(int),0,0,0,0])
        else:
            for j in sorted(tree.query(field,predicate='intersects')):
                i=faces[j]
                a,b,c=points[tri[i]]
                mat=np.stack((b-a,c-a))
                if abs(np.linalg.det(mat))<.01:continue
                for poly in sh.get_parts(field.intersection(polys[j])):
                    if poly.area<.05:continue
                    for face in sh.get_parts(sh.constrained_delaunay_triangles(poly)):
                        uv=(sh.get_coordinates(face)[:3]-a)@np.linalg.inv(mat)
                        records.append([i,*np.round(uv*32767).astype(int).ravel()])
        if len(records)>start:data.append([ident,kind,start,len(records)])
    # 16 bytes per triangle. First two shorts encode the face's full 32-bit id.
    out=np.array(records,dtype=np.int64).reshape(-1,7)
    np.c_[out[:,0]%65536,out[:,0]//65536,out[:,1:]].astype('<u2').tofile(base/'fields.bin')
    print(key,len(data),'parcels',len(records),'samples')
    return data
if __name__=='__main__':
    data={k:build(k,a) for k,a in zip(('lake','qin','ring','xiane','song','ma','arrow'),
                                      ('area','ridge','city','reservoir','area','ma','arrowS'))}
    data.update({k:build(k,None) for k in chains})
    Path('src/data/parcels.json').write_text(json.dumps(data,indent=1)+'\n')
