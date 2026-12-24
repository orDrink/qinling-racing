"""Map sources for each race. Coordinates are WGS84, x east and z south."""
from pathlib import Path
import xml.etree.ElementTree as ET
import numpy as np
import json
from survey import chains as previous
new_routes=('jin','ji','mang','dan')
chains={**previous,**{k:None for k in new_routes}}
def mapped(key):
    return json.loads(Path('tools/'+key+'.json').read_text())

def readways(area):
    root=ET.parse('reference/'+area+'.osm')
    coords={n.get('id'):(float(n.get('lon')),float(n.get('lat'))) for n in root.findall('node')}
    return {int(w.get('id')):np.array([coords[n.get('ref')] for n in w.findall('nd')])
            for w in root.findall('way') if w.find('tag[@k="highway"]') is not None}

def route(key):
    if key in chains:
        ll=np.array(mapped(key)['points'])
        return ll,(ll.max(0)+ll.min(0))/2
    if key=='song':
        # Estimated mountain lane. The forest hides portions near the saddle.
        return np.loadtxt('tools/song.csv',delimiter=','),[109.94,33.91]
    if key=='ma':
        return readways('ma')[300886161][::-1],[109.852,33.929]
    if key=='arrow':
        m=readways('arrowS')
        assert np.array_equal(m[279938281][0],m[223884482][0])
        return np.vstack((m[279938281][::-1],m[223884482][1:])),[110.578,33.94]
    if key=='xiane':
        m=readways('reservoir')
        # The dam approach and the Lingdi junction are mapped. Between them
        # use a hand-fit path, with interpolated bends under forest cover.
        mid=np.loadtxt('tools/xiane.csv',delimiter=',')
        assert np.linalg.norm((m[1093992649][-1]-m[470409754][17])*1e5)<1
        p=np.vstack((m[1093992649][-5:],m[470409754][16::-1],mid,
                     m[159520403],m[159520416][1:],m[159520498][1:]))
        assert np.array_equal(p[-1],m[1093721180][0])
        return p,[109.926,33.913]
    if key=='lake':
        m=readways('area')
        p=np.vstack((m[1093721179][::-1],m[159520341][-2::-1],m[159520348][-2::-1],m[1093721180][-2::-1],m[159520368][-2:-16:-1]))
        return p,[109.94,33.91]
    if key=='qin':
        m=readways('ridge')
        p=np.vstack((m[555625601][::-1],m[249998111][-2:81:-1]))
        return p,[109.686,34.044]
    if key!='ring':raise ValueError(key)
    m=readways('city')
    seq=[357428000+i for i in [863,867,868,869,870,872,871,873,874,875,876,877,878,879,880,865]]+[756753536,756753537]
    for first,second in zip(seq,seq[1:]):
        assert np.allclose(m[first][-1],m[second][0],atol=.000001,rtol=0)
    return np.vstack([m[seq[0]]]+[m[k][1:] for k in seq[1:]]),[109.938,33.876]
