"""Check the baked Huajin Road profiles. Run from the repository root."""
import json
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree
from courses import route
from survey import units

def inspect(key):
    base=Path('src/data')/key
    origin=route(key)[1]
    road=np.fromfile(base/'road.bin','<f4').reshape(-1,6).astype(float)
    rows=json.loads((base/'streams.json').read_text())
    assert len(rows)==1, 'Broken river'
    stream=np.array(rows[0])
    stream[:,2]+=800
    dz=np.diff(stream[:,2])
    ds=np.linalg.norm(np.diff(stream[:,:2],axis=0),axis=1)
    assert np.all((dz>0)&(dz<.086*ds)&(ds<6)), 'River discontinuity'
    grade=np.max(np.abs(np.diff(road[:,2])))/2
    assert grade<.086, 'Road grade spike'
    distance,j=cKDTree(road[:,:2]).query(stream[:,:2])
    clearance=(road[j,2]-stream[:,2])[distance<40].min()
    assert clearance>4.8, 'High water'
    crossings=2*j[distance<8]
    bridges=json.loads((base/'spans.json').read_text())['bridge']
    assert all(any(a<=m<=b for a,b in bridges) for m in crossings)
    assert bool(len(crossings))==(key=='wen')
    print(key, 'grade %.2f%%, minimum road-to-water height %.2f m'%(grade*100,clearance))
    road[:,:2]+=origin*units
    stream[:,:2]+=origin*units
    return road,stream

a,x=inspect('luo')
b,y=inspect('wen')
# Shared runoff and two independent origins, rounded to centimetres on disk.
assert np.max(np.abs(a[-25:,:3]-b[:25,:3]))<.01
start=np.argmin(np.abs(x[:,2]-y[0,2]))
n=len(x)-start
assert n>25 and np.max(np.abs(x[start:]-y[:n]))<.02
print('Road and river join verified')
