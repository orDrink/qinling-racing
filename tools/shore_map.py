"""Plot the estimated stage and the mapped road fragments, north up."""
import matplotlib
matplotlib.use('Agg')
from matplotlib import pyplot as plt, patheffects as effects
from matplotlib.colors import LightSource, LinearSegmentedColormap
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter
from scipy.spatial import cKDTree
from courses import route
from reservoir import Reservoir
import numpy as np

plt.rcParams['font.sans-serif']=['Microsoft YaHei','SimHei','Noto Sans CJK SC']
dark='#111f28'
yellow='#ffca29'
ivory='#f6fbff'
teal='#54edcc'
ll,origin=route('xiane')
units=[92484.,-110921.]
water=Reservoir(origin,units,lambda p,_:p)
road=np.fromfile('src/data/xiane/road.bin','<f4').reshape(-1,6)
xy=road[:,[0,1]]*[1,-1]
_,(a,b)=cKDTree(xy).query((ll[[21,-16]]-origin)*[92484.,110921.])
length=(len(xy)-1)*2-48
print('Timing distances at map transitions:',a*2-24,b*2-24,length)
fig=plt.figure(figsize=(11.8,11.6),dpi=120,facecolor=dark)
ax=fig.add_axes([0,.102,1,.816])
x=np.linspace(-2100,2780,870)
y=np.linspace(-1940,2070,716)
xx,yy=np.meshgrid(x,y)
grid=np.asarray(Image.open('reference/N33E109.tif'))
v=map_coordinates(grid,[3600*(34-origin[1]-yy/110921.),3600*(origin[0]+xx/92484.-109)],order=1)
v=gaussian_filter(v,2)
color=LinearSegmentedColormap.from_list('slope',['#273d43','#334c49','#3a504f','#37434b'])
shade=LightSource(azdeg=314,altdeg=45).shade(v[::-1],cmap=color,vert_exag=.6,dx=5.6,dy=5.6,blend_mode='soft')
ax.imshow(shade,extent=(x[0],x[-1],y[0],y[-1]),origin='upper')
ax.contour(x,y,v,levels=np.arange(720,1240,25),linewidths=.48,colors='#e0eddd',alpha=.14)
for i,r in enumerate(water.border):
    ax.fill(r.vertices[:,0],-r.vertices[:,1],color='#27414c' if i else '#156f87',ec='#5ea0b0',lw=.9)
ax.set(xlim=(x[0],x[-1]),ylim=(y[0],y[-1]))
ax.axis('off')
def trace(path,col,width,z=3):
    ax.plot(*path.T,color=col,lw=width,solid_capstyle='round',solid_joinstyle='round',zorder=z)
def label(x,y,message,size=12,c=ivory,anchor='left'):
    ax.text(x,y,message,fontsize=size,ha=anchor,va='center',c=c,fontweight='bold',zorder=8,
            path_effects=[effects.withStroke(linewidth=3.7,foreground='#162732')])
old=(route('lake')[0]-origin)*[92484.,110921.]
trace(old,'#172632',4,2)
trace(old,'#a4b9c6',1.7,2)
trace(xy[12:-12],dark,7.8)
trace(xy[12:a+1],teal,4.1)
trace(xy[a:b+1],yellow,4.1)
trace(xy[b:-12],teal,4.1)
for i in (a,b,12,-13):
    ax.scatter(*xy[i],s=48 if i in (a,b) else 154,color=dark if i in (a,b) else teal,
               edgecolors=ivory,lw=1.8,zorder=6)
trace(np.array([[-1035,-1347],[-885,-1325]]),ivory,3.4)
label(-1110,-1360,'二龙山大坝',12,ivory,'right')
label(-680,-1660,'起点   水库坝底',15,teal)
label(1850,1605,'终点   黄沙岭底',15,teal)
label(1970,1200,'接黄沙岭旧路',11,'#c9d7dc')
label(-1265,565,'仙 娥 湖',16,'#b9eff6','center')
label(980,1640,'沿岸弯道',12,ivory,'center')
label(-665,0,'赛段最高点  823 m',12)
ax.scatter(*xy[np.argmax(road[:,2])],s=65,color=yellow,edgecolors=dark,marker='^',zorder=5)
label(-650,-1440,'上坝折返段',11)
trace(np.array([[1940,-1630],[1940,-1660],[2440,-1660],[2440,-1630]]),ivory,1.8)
label(2190,-1760,'500 m',11,ivory,'center')
ax.fill([-1860,-1920,-1860,-1800],[1820,1600,1650,1600],color=ivory)
label(-1860,1910,'N',12,ivory,'center')
fig.text(.042,.945,'仙娥湖  /  沿湖路',fontsize=25,weight='bold',color=ivory)
fig.text(.957,.945,f'{length/1000:.2f} KM    ·    双向计时赛',fontsize=16,ha='right',weight='bold',color=yellow)
for i,(caption,c) in enumerate([('公开路网有记录',teal),('影像及地形估绘',yellow),('原黄沙岭赛段','#a4b9c6')]):
    left=.045+i*.32
    fig.add_artist(plt.Line2D([left,left+.042],[.068,.068],c=c,lw=4,solid_capstyle='round'))
    fig.text(left+.057,.062,caption,color=ivory,fontsize=13)
fig.text(.042,.022,'游戏路线示意图，仅供赛道对照     /     © OpenStreetMap contributors    ·    Copernicus GLO-30    ·    Esri World Imagery',fontsize=10,color='#a7bec9')
fig.savefig('仙娥湖赛段.png')
