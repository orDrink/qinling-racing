import {Batch} from './geometry.js'

// A single strip atlas runs along the road. Keep the origin opaque white
// for the other items in this batch, including signs and tunnel fittings.
// Columns 40..128 are rolled steel, 160..288 are cast barriers and
// 320..496 are column formwork. The long axis wraps at a surveyed metre.
export class Fittings extends Batch{
  quad(a,b,c,d,tint){
    super.quad(a,b,c,d,tint,0,0,0,0)
  }
  skin(a,b,c,d,tint,x,X,y,Y){
    super.quad(a,b,c,d,tint,x/512,y,X/512,Y)
  }
}

export function fittingsMap(c,w,h){
  c.fillStyle='#fff';c.fillRect(0,0,w,h)
  let seed=405
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const line=(x,y,b,d,t)=>{c.fillStyle=t;c.fillRect(x,y,b,d)}
  const shade=(x,b,stops)=>{
    const g=c.createLinearGradient(x,0,x+b,0)
    for(const [pos,tint] of stops)g.addColorStop(pos,tint)
    line(x,0,b,h,g)
  }
  // Occlusion in the two pressed valleys and a rolled highlight at each
  // crest. Galvanizing, surface streaks and fastener shadows are baked.
  for(const x of [40,84])shade(x,44,[[0,'#9d9b94'],[.13,'#d9dbda'],[.47,'#f7f9fa'],
    [.51,'#fff'],[.59,'#e4e8eb'],[.89,'#c9cecf'],[1,'#a6a7a8']])
  for(let k=0;k<2300;k++)
    line(40+87*rnd(),h*rnd(),.4+rnd()*1.1,1+rnd()*31,k%3?'#51575519':'#ffffff59')
  // Zinc spangles and thin rolled edges. Reuse the atlas and mipmaps
  // rather than layering another normal or specular texture.
  for(let i=0;i<3700;i++){
    const x=41+rnd()*84,y=rnd()*h
    line(x,y,.65+rnd()*1.75,1+rnd()*5,i%3?'#37546224':'#ffffff78')
  }
  for(const x of [61,105])line(x,0,2,h,'#fcffffd4')
  line(40,470,88,6,'#2b322f93')
  line(40,476,88,3,'#ffffffc4')
  for(const x of [53,76,92,115])for(const y of [491,534]){
    for(const [dx,r,color] of [[-1.5,5,'#57514a'],[0,4,'#8a9393'],[1,3,'#ecf1f1']]){
      c.fillStyle=color;c.beginPath();c.arc(x+dx,y,r,0,2*Math.PI);c.fill()
    }
  }
  // Concrete formwork seams and tie recesses. Runoff stains flow down
  // the wall; all high-frequency detail is filtered by normal mipmaps.
  shade(160,128,[[0,'#736c61'],[.23,'#a09b91'],[.34,'#ccc8be'],[.72,'#edede9'],[.96,'#fcfcf8'],[1,'#abaea8']])
  line(320,0,176,h,'#f0eee9')
  for(let i=0;i<4;i++){
    const y=128+i*256
    line(160,y,128,2,'#706961');line(160,y+2,128,1,'#ffffffac')
    for(const k of [199,258])for(const t of [y-28,y+28]){
      line(k-2,t-2,4,4,'#777065');line(k-3,t-2,1,4,'#f9f9f1')
    }
  }
  for(const x of [348,468]){
    line(x,0,1.5,h,'#716e6388')
    for(let y=72;y<h;y+=128)line(x+5,y,4,5,'#827770')
  }
  for(const y of [255,767]){
    line(320,y,176,4,'#9d968a');line(320,y+4,176,2,'#ffffff')
  }
  // Pores, rust traces below form ties and damp aggregate are part of
  // the existing concrete strip shared by piers and tunnel linings.
  for(let i=0;i<3800;i++){
    line(321+172*rnd(),h*rnd(),.6+1.4*rnd(),.8+3*rnd(),i%4?'#30291f19':'#ffffffff')
  }
  for(let j=0;j<8;j++)for(const x of [352,472]){
    const y=72+j*128
    line(x,y,5,5,'#928d83')
    for(let i=0;i<7;i++)line(x-1+7*rnd(),y+3,.8+rnd(),6+43*rnd(),'#6e543b0c')
  }
  for(let i=0;i<6200;i++){
    const x=i%2?160+rnd()*126:320+rnd()*174
    line(x,rnd()*h,1+rnd()*3,1+rnd()*5,i%3?'#594c3917':'#fff6')
  }
  for(let i=0;i<100;i++){
    const x=161+115*rnd(),y=rnd()*h
    line(x,y,9,1+rnd()*3,'#8f735526')
    line(x-17,y,26,1,'#573d2625')
  }
}

// Bake drainage outlets and their slate-coloured runs into the retaining
// wall. A staggered course gives each eight-metre module different joints.
export function wallDrains(c,w,h,rnd){
  for(let i=0;i<4;i++){
    const x=w*(i+.5)/4,y=126+(i%2)*28
    for(let j=0;j<24;j++){
      const u=x-11+22*rnd(),v=(h-y)*(.32+.68*rnd())
      c.fillStyle=j%3?'#483c2d13':'#3b44232f'
      c.fillRect(u,y,1+rnd()*4,v)
    }
    for(const [d,r,t] of [[0,8,'#b8af98'],[1,6,'#756d5d'],[0,5,'#312f2b']]){
      c.fillStyle=t;c.beginPath();c.arc(x,y+d,r,0,Math.PI*2);c.fill()
    }
  }
  const joint=round=>{c.fillStyle=round?'#615749':'#fffbdf66';c.fillRect(w/2+round*2,0,2,h)}
  joint(0);joint(1)
}
