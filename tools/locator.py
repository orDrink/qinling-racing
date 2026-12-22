"""Optional rebuild of the small OSM locator inset from the Shaanxi extract."""
from pathlib import Path
import osmium as o, json, shapely as sh
file='.build/shaanxi.osm.pbf'
rels={}
class Read(o.SimpleHandler):
 def relation(self,r):
  if r.tags.get('name') in ['商洛市','山阳县','商州区','洛南县','丹凤县','镇安县','柞水县','商南县'] and r.tags.get('boundary')=='administrative':
   rels[r.tags.get('name')]={m.ref for m in r.members if m.type=='w' and m.role=='outer'}
Read().apply_file(file)
print([(k,len(v))for k,v in rels.items()],flush=True)
ids=set.union(*rels.values())
ways={}
class Ways(o.SimpleHandler):
 def way(self,w):
  if w.id in ids:ways[w.id]=[p.ref for p in w.nodes]
Ways().apply_file(file)
nids={n for l in ways.values() for n in l}
nodes={}
class Nodes(o.SimpleHandler):
 def node(self,n):
  if n.id in nids:nodes[n.id]=(n.location.lon,n.location.lat)
Nodes().apply_file(file)
out=[]
for k,v in rels.items():
 g=sh.line_merge(sh.MultiLineString([[nodes[n] for n in ways[i]]for i in v if i in ways]))
 for line in sh.get_parts(g):
  if line.length>.15:out.append([k,sh.get_coordinates(line.simplify(.011)).round(4).tolist()])
print([(k,len(v))for k,v in out])
Path('src/data/prefecture.json').write_text(json.dumps(out,separators=(',',':'))+'\n')
