"""Build a small roadside layer from the same OSM extracts as bake.py.
Positions are local metres, with the game's 800 m vertical datum. Pier layout,
building height and bridge deck height absent in OSM are artistic estimates.
"""
import json
from pathlib import Path
import xml.etree.ElementTree as ET
import numpy as np
from scipy.spatial import cKDTree

data=Path('src/data')
ring=np.fromfile(data/'ring/road.bin','<f4').reshape(-1,6)
ring_tree=cKDTree(ring[:,:2])
units=np.array([92484.,-110921.])
layers={}
# Local origins and OSM way IDs. The two G312 decks also appear above the
# Huangsha approach, so sample their heights from the drivable ring course.
for course,area,origin,spans in [
    ('ring','city',[109.938,33.876],{}),
    ('lake','area',[109.94,33.91],{357428858:'ring',357428869:'ring',159520632:784,
      403567041:789,159520665:790,1093721183:776,159520645:791}),
    ('xiane','reservoir',[109.926,33.913],{159520665:790,1093721183:776})]:
    root=ET.parse('reference/'+area+'.osm')
    nodes={n.get('id'):(np.array([float(n.get('lon')),float(n.get('lat'))])-origin)*units for n in root.findall('node')}
    ways={int(w.get('id')):w for w in root.findall('way')}
    def coords(w):
        return np.array([nodes[n.get('ref')] for n in w.findall('nd')])
    decks=[]
    for key,level in spans.items():
        w=ways[key]
        p=coords(w)
        kind='rail' if w.find('tag[@k="railway"]') is not None else 'road'
        if level=='ring':
            _,idx=ring_tree.query(p+(np.array(origin)-[109.938,33.876])*units)
            level=ring[idx,2]
        decks.append([kind,np.round(np.c_[p,np.broadcast_to(level-800,len(p))],2).tolist()])
    layers[course]=decks
    if course!='ring': continue
    land=np.fromfile(data/'ring/land.bin','<i2').reshape(-1,4)
    terrain=cKDTree(land[:,:2]*.25)
    blocks=[]
    for w in ways.values():
        if w.find('tag[@k="building"]') is None: continue
        p=coords(w)
        if len(p)<4 or not np.array_equal(p[0],p[-1]): continue
        d,idx=ring_tree.query(p)
        if d.min()<18 or d.min()>150 or idx.max()>450: continue
        # Fit the main facade axis, preserving the setbacks and local street grid.
        edges=np.diff(p,axis=0)
        axis=edges[np.linalg.norm(edges,axis=1).argmax()]
        yaw=np.arctan2(axis[1],axis[0])
        M=np.array([[np.cos(yaw),np.sin(yaw)],[-np.sin(yaw),np.cos(yaw)]])
        plan=p@M.T
        size=np.ptp(plan,axis=0)
        if min(size)<4 or max(size)>65: continue
        center=(plan.min(axis=0)+size*.5)@M
        if ring_tree.query(center)[0]<np.linalg.norm(size)*.5+14: continue
        base=land[terrain.query(center)[1],2]*.05
        blocks.append([*center,base,*size,yaw])
    layers['blocks']=np.round(blocks,3).tolist()
    print(len(blocks),'street blocks')
(data/'structures.json').write_text(json.dumps(layers,separators=(',',':'))+'\n')
