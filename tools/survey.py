"""Extract signed OSM way chains from a Geofabrik Shaanxi snapshot.
Input .build/shaanxi.osm.pbf (2026-12-21). Reuse the checked-in survey
for subsequent bakes. The coordinates are WGS84, never GCJ-02.
"""
from pathlib import Path
import json
import numpy as np
chains={
 'niu':[145082703,145082650,203344504,145082646,145082563,293375940,293375939],
 'mu':[-1342388649,-421890584,-1342388656,-1342388657,-1342388658,-1342388659,-421890585,1342388667,1342388666,1342388663,1342388662,1342388665,1342388664,1342388674,421887961],
 'man':[-300883285,-300883286,-300883283,-300883284,-550923038,-303050009,-1093988819],
 'tian':[303050012,-303126113,-257063680],
 'nan':[-159520364,-159520353,-159520357,-299251147,-308574977,-308574976,-1094301388,-308574981,-308574980,-308574979,-308574978,-159469690],
 'luo':[1094369718,279938299],
 'wen':[279938299,1067760748,279938286],
 'xiong':[541457954]
}
units=np.array([92484.,-110921.])
def climb():
    # Approximate village lane through the southern terraces to the last
    # clearly visible bends. The wooded spur near the ridge is uncertain.
    lower=[[721,1432],[703,1369],[683,1311],[683,1265],[667,1219],[644,1175],[631,1146],[608,1126],[615,1119]]
    middle=[[124,475],[143,492],[157,498],[152,480],[165,465],[168,452],[152,450],[142,451],[140,426],[123,418],[115,390],[132,369],[147,366],[183,373],[212,378],[205,413],[225,419],[233,393],[274,361],[294,313],[333,295],[375,276],[397,280],[389,266],[409,243],[434,266],[442,262],[418,225],[398,208],[375,190],[354,174],[343,153],[327,143],[314,151],[291,137],[261,107],[249,101],[236,106],[219,106],[203,99],[199,83],[220,85],[269,106],[305,119],[347,125],[354,116]]
    lower=lower[:7]+[[615,1131],[608,1125],[635,1110],[642,1099],[640,1088],[607,1083],[604,1074],[612,1058],[617,1045],[613,1032],[598,1032]]
    middle=middle[7:26]
    bends=[[842,845],[840,819],[824,779],[805,761],[789,745],[779,738],[767,729],[748,723],[739,715],[747,708],[756,706],[769,709],[781,700],[788,680],[800,669],[796,664],[775,666],[755,654],[755,646],[765,645],[779,650],[808,652],[836,645],[845,643],[842,638],[829,639],[807,646],[791,645],[772,635],[770,630],[778,628],[799,639],[816,635],[837,627],[849,628],[861,638],[864,633],[850,621],[828,620],[798,626],[785,623],[764,620]]
    def ll(p,o,m):return (np.array(p)*m[0]+m[1])/units+o
    # At the upper switchback stay on the pale concrete lane heading SE.
    # The NW road goes to another hamlet. The rocky footpath past the
    # clearing is outside the timed stage.
    approach=np.vstack([ll(lower,[109.786,33.919],[4750/1450,-2375]),
        ll(middle,[109.7865,33.914],[1680/620,-840]),
        ll(bends,[109.786,33.919],[4750/1450,-2375])])[:70]
    ridge=[[28,207],[61,205],[80,213],[113,236],[146,249],[189,268],
           [229,288],[255,308],[287,324],[306,335]]
    return np.vstack([approach,ll(ridge,[109.792839,33.9214035],[625/575,-312.5])]).round(7)
def make(ways):
    for k,seq in chains.items():
        a=[];spans=[]
        for w in seq:
            tags,points=ways[abs(w)]
            pts=points[::1 if w>0 else -1]
            if a:assert a[-1]==pts[0],(k,w,a[-1],pts[0])
            if 'bridge' in tags or 'tunnel' in tags:
                spans.append(['bridge' if 'bridge' in tags else 'tunnel',pts[0],pts[-1]])
            a.extend(pts[1 if a else 0:])
        if k=='luo':a=a[:21+302]
        if k=='wen':a=a[302:371+1+234]
        if k=='tian':a=[v for v in a if v[1]>=33.248][:];a=a[:-3]
        if k=='nan':a=a[54:226]
        if k=='xiong':a=climb().tolist()
        if k=='mu':a=a[:-26]
        if k=='niu':a=a[:-12]
        d=np.linalg.norm(np.diff(a,axis=0)*units,axis=1)
        print(k,len(a),np.round(np.ptp(a,axis=0)*units),int(sum(d)),a[0],a[-1])
        data=dict(ways=seq,points=a,spans=spans)
        if k=='nan':data['shore']=ways[159520627][1]
        Path('tools/'+k+'.json').write_text(json.dumps(data,separators=(',',':'))+'\n')
if __name__=='__main__':
    import osmium
    wanted={abs(i) for seq in chains.values() for i in seq}|{159520627}
    ways={}
    for w in osmium.FileProcessor('.build/shaanxi.osm.pbf').with_locations('sparse_mem_array').with_filter(osmium.filter.EntityFilter(osmium.osm.WAY)).with_filter(osmium.filter.IdFilter(list(wanted))):
        ways[w.id]=(dict(w.tags),[(n.lon,n.lat) for n in w.nodes])
    make(ways)
