"""Xian'e shore relief and water mask, using the OSM reservoir multipolygon."""
import xml.etree.ElementTree as ET
import numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter1d
from matplotlib.path import Path

LEVEL=759.35  # match the rendered stage of the water in the Huangsha course
CREST_Z=1336 # 33.90096 N, relative to the course origin (33.913 N)

class Reservoir:
    def __init__(self,origin,units,resample):
        doc=ET.parse('reference/reservoir.osm')
        nodes={n.get('id'):(float(n.get('lon')),float(n.get('lat'))) for n in doc.findall('node')}
        ways={w.get('id'):w for w in doc.findall('way')}
        parts={'outer':[],'inner':[]}
        for member in doc.find('relation[@id="2135422"]').findall('member'):
            ll=[nodes[n.get('ref')] for n in ways[member.get('ref')].findall('nd')]
            parts[member.get('role')].append((np.array(ll)-origin)*units)
        outer=parts['outer']
        for a,b in zip(outer,outer[1:]+outer[:1]):
            assert np.allclose(a[-1],b[0])
        rings=[np.vstack(outer),*parts['inner']]
        self.border=[Path(ring) for ring in rings]
        self.coast=np.vstack([resample(r,3) for r in rings])
        self.tree=cKDTree(self.coast)
        # Add vertices along both sides of the crest, with the downstream
        # plunge pool at a separate elevation from the impoundment.
        x,z=np.meshgrid(np.arange(-1050,-875,4),np.arange(-12,370,4))
        self.basin=np.c_[x.ravel(),(z+CREST_Z-.15*(x+960)).ravel()]

    def profile(self,pts,h):
        # A 30 m DEM mixes the face with the crest and includes tree canopy.
        # Fit the climb from the valley floor, then smooth the raised causeway.
        d=np.arange(len(pts))
        base=np.interp(d,[0,75,165,295,480,610,725,850,1050],[724,725,733,745,758,765,771.4,772,780])
        h+=(base-h)*np.clip((1050-d)/170,0,1)
        h-=np.clip((h-768)*.44,0,16)*np.clip((d-920)/290,0,1)*np.clip((len(pts)-d-200)/130,0,1)
        remaining=len(pts)-d
        crossing=np.interp(remaining,[0,230,410],[768,767,773])
        h+=(crossing-h)*np.clip((440-remaining)/165,0,1)
        return gaussian_filter1d(h,26,mode='nearest')

    def sculpt(self,x,y,d,k,lat,road,n):
        self.n=n
        wet=self.border[0].contains_points(x)
        for island in self.border[1:]:
            wet&=~island.contains_points(x)
        dist=self.tree.query(x)[0]
        # Bank extends down to the mapped waterline. Keep the road bench
        # intact even where the independent map layers overlap.
        bank=LEVEL+np.minimum(5,dist*.48)
        slope=np.minimum(y,LEVEL+dist*.86)
        land=np.maximum(slope,bank)
        bed=np.where(wet,LEVEL-np.minimum(7,.54*dist+.27),land)
        influence=np.clip((d-4.8)/5,0,1)*np.clip((145-dist)/45,0,1)
        a,b=x.T
        behind=b-CREST_Z+.15*(a+960)
        influence*=np.clip((3-behind)/5,0,1)
        y+=(bed-y)*np.where(wet,np.clip((d-4.8)/4,0,1),influence)
        # Last 165 m are a narrow crossing and approach embankment.
        to_end=(n-1-k)*2
        causeway=(to_end>45)&(to_end<210)&(d<53)
        y[causeway]=np.minimum(y[causeway],road[causeway]-np.maximum(0,d[causeway]-3.8)*1.36)
        wet|=causeway
        # Taper the plunge pool to the downstream channel instead of
        # exposing the straight edge of a water plane across the valley.
        radius=np.interp(behind,[0,82,180,260,345],[75,76,54,34,27])
        centre=np.interp(behind,[0,125,220,305],[-965,-964,-981,-997])
        extent=np.abs(a-centre)
        pool=np.clip((behind-3)/21,0,1)*np.clip((radius+9-extent)/19,0,1)*np.clip((d-5)/13,0,1)
        pool*=np.clip((360-behind)/20,0,1)
        y+=(np.minimum(y,718)-y)*pool
        self.downstream=(behind>0)&(behind<366)&(extent<radius+32)
        self.wet=wet & (behind<5)

    def save_water(self,out,x,tri,y):
        # Keep the water surface continuous through partially submerged
        # shoreline triangles without flooding the valley below the dam.
        visible=np.any((self.wet & (y<=LEVEL))[tri],axis=1)
        surface=x[tri[visible]]
        np.round(surface*4).astype('<i2').tofile(out/'water.bin')
        pool=np.any((self.downstream & (y<723.5))[tri],axis=1)
        np.round(x[tri[pool]]*4).astype('<i2').tofile(out/'pool.bin')

    def plant(self,g,height,k,lat,d):
        # Leave the dam, waterside windows and fields near the hamlets open.
        keep=(height>LEVEL+.65)|((g[:,1]>1379)&(height>722))
        keep&=~((lat<0)&(d<82)&((k<860)|(k>1780)))
        keep&=~((k<425)&(d<14))
        keep&=~((np.abs(g[:,0]+960)<79)&(np.abs(g[:,1]-1336)<27))
        keep&=~((k>self.n-115)&(d<42))
        keep&=~((k>865)&(k<1810)&(d<32))
        return keep
