import xml.etree.ElementTree as ET, numpy as np
tree=ET.parse("reference/area.osm")
nodes={n.get('id'):(float(n.get('lon')),float(n.get('lat'))) for n in tree.findall('node')}
ways={}
for w in tree.findall('way'):
 t={e.get('k'):e.get('v') for e in w.findall('tag')}
 if 'highway' not in t:continue
 pts=np.array([nodes[n.get('ref')] for n in w.findall('nd')])
 ways[w.get('id')]=t,pts
if __name__=='__main__':
 for k,(t,p) in ways.items():
  length=np.linalg.norm(np.diff(p,axis=0)*[92500,111000],axis=1).sum()
  if (length>500 and t['highway'] not in ('track','service','footway')) or '黄沙' in str(t) or '307' in str(t):
   print(k,t['highway'],t.get('ref',''),t.get('name',''),round(length),len(p),p[0].round(4),p[-1].round(4))
