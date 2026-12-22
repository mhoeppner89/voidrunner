"""Seamless spherical terrain textures, baked offline; no runtime noise cost.

Names on the command line limit the bake, for example: azure meridian-prime clouds
"""
from pathlib import Path
import sys
import numpy as np
from PIL import Image
out=Path('assets/textures/worlds');out.mkdir(parents=True,exist_ok=True)
w,h=1024,512
u,v=np.meshgrid(np.linspace(0,2*np.pi,w),np.linspace(0,np.pi,h))
x=np.sin(v)*np.cos(u);y=np.cos(v);z=np.sin(v)*np.sin(u)
def noise(x,y,z):
 ix=np.floor(x);iy=np.floor(y);iz=np.floor(z);fx=x-ix;fy=y-iy;fz=z-iz
 fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);fz=fz*fz*(3-2*fz);a=0
 for dx in [0,1]:
  for dy in [0,1]:
   for dz in [0,1]:
    q=np.sin((ix+dx)*127.1+(iy+dy)*311.7+(iz+dz)*74.7)*43758.5453;q=q-np.floor(q)
    a+=q*(fx if dx else 1-fx)*(fy if dy else 1-fy)*(fz if dz else 1-fz)
 return a

def fbm(scale,seed,octaves=6):
 a=np.zeros_like(x);weight=1;total=0
 for i in range(octaves):
  a+=weight*noise(x*scale+seed,y*scale+seed*.71,z*scale-seed*.3);total+=weight;weight*=.5;scale*=2.07
 return a/total

def mix(a,b,t):return np.array(a)*(1-t[...,None])+np.array(b)*t[...,None]
def save(id,name,a):
 if a.ndim==2:a=np.repeat(a[...,None],3,axis=2)
 im=Image.fromarray(np.uint8(np.clip(a,0,1)*255))
 if name=='roughness' and id in ['vesper','boreal','blackglass']:im=im.resize((1,1))
 im.save(out/f'{id}-{name}.webp',lossless=True)
def ramp(a,lo,hi):
 t=np.clip((a-lo)/(hi-lo),0,1);return t*t*(3-2*t)

def landform(id,terrain,fine,seed,land):
 """Prelight small slopes in the world's fixed sunlight. SphereGeometry
 maps colatitude down the image and starts longitude at negative X."""
 sun=np.array([620,110,690] if id=='meridian-prime' else [-360,144,800])
 sun=sun/np.linalg.norm(sun)
 east=sun[0]*np.sin(u)+sun[2]*np.cos(u)
 north=sun[0]*y*np.cos(u)+sun[1]*np.sin(v)-sun[2]*y*np.sin(u)
 # Ridgelines run down through high country into weathered foothills.
 ridges=1-np.abs(fbm(18,seed+125,5)-.5)*3
 mountains=ramp(terrain,.52,.65)
 if land is None:
  height=terrain+.065*ridges**2+.035*fine
 else:
  height=(terrain+.10*ridges**2+.05*fine)*(.3+.70*mountains)
  height+=.015*fbm(88,seed+307,2)
 south,dx=np.gradient(height)
 dx/=np.maximum(.17,np.sin(v))
 slope=np.sqrt(dx**2+south**2)
 # Signed illumination and a little occlusion between high ridges. Mips
 # average the light rather than differentiating a coarse, distant height.
 shade=.5+.38*np.tanh(45*(south*north-dx*east))-.10*ramp(slope,.01,.056)
 shade+=.16*(ridges-.62)
 if land is not None:
  shade=.5+(shade-.5)*land*(.5+.5*mountains)+.13*land*mountains
 shade=.5+(shade-.5)*ramp(np.sin(v),.04,.26)
 im=Image.fromarray(np.uint8(np.clip(shade,0,1)*255)).convert('RGB')
 im.save(out/f'{id}-height.webp',quality=84,method=6)

def clouds():
 """One channel of cloud depth for every settled ocean world.

 The surface shader thresholds, drifts and shades it, so keep the soft
 falloff between clear sky and the thick cores."""
 global x,y,z
 ball=(x,y,z);p=np.stack(ball,-1);lat=np.arcsin(np.clip(y,-1,1))
 # Shear the sampling point around each low. The noise then winds into arms,
 # anticlockwise in the north and clockwise in the south once mapped (this
 # sphere is the mirror image of the one in flight).
 rng=np.random.default_rng(23);lows=np.zeros_like(x);eyes=np.zeros_like(x)
 for i in range(10):
  north=1 if i%2 else -1;force=1 if i in (0,5,8) else rng.uniform(.35,.8)
  at=north*np.radians(rng.uniform(11,20) if i<3 else rng.uniform(34,60));lon=2*np.pi*((i*.618034+rng.uniform(-.09,.09))%1)
  c=np.array([np.cos(at)*np.cos(lon),np.sin(at),np.cos(at)*np.sin(lon)]);size=rng.uniform(.08,.12) if i<3 else rng.uniform(.17,.38)
  east=np.cross([0,1,0],c);east/=np.linalg.norm(east);up=np.cross(c,east)
  d=np.arccos(np.clip(ball[0]*c[0]+ball[1]*c[1]+ball[2]*c[2],-1,1));q=d/size
  bearing=np.arctan2(ball[0]*up[0]+ball[1]*up[1]+ball[2]*up[2],ball[0]*east[0]+ball[1]*east[1]+ball[2]*east[2])
  turn=north*3.6*force*np.exp(-q*1.25)
  cs,sn=np.cos(turn)[...,None],np.sin(turn)[...,None]
  p=p*cs+np.cross(np.broadcast_to(c,p.shape),p)*sn+c*(p@c)[...,None]*(1-cs)
  arm=.5+.5*np.cos(bearing*(2 if i<3 else 1)-north*3.1*np.log(q+.12)+i)
  reach=np.exp(-(q/.95)**2)
  lows=np.maximum(lows,force*reach*(.32+.68*arm**1.6))
  if i<3:eyes+=np.exp(-(q/.10)**2)
 # Domain warp gives the fronts their hooked, wind-drawn edges.
 x,y,z=p[...,0],p[...,1],p[...,2]
 w=[fbm(2.6,s,4)-.5 for s in (211,223,239)]
 x,y,z=[a+b*.62 for a,b in zip((x,y,z),w)]
 fronts=1-np.abs(fbm(2.3,251,5)-.5)*6.2           # long connected ridges
 sheets=fbm(3.4,263,6);cells=fbm(15,277,5);fine=fbm(38,283,3)
 x,y,z=ball
 # Rain belt, dry subtropics, stormy middle latitudes, thin polar haze.
 deg=np.degrees(np.abs(lat+.06*(fbm(1.6,293,3)-.5)*4))
 belt=np.exp(-(deg/9)**2);storms=np.exp(-((deg-47)/15)**2);dry=np.exp(-((deg-24)/9)**2)
 moist=ramp(fbm(1.9,307,3),.40,.62);track=ramp(fbm(1.5,331,3),.34,.60)
 cloud=(.25*moist-.01)*belt+(.19*track+.02)*storms-.06*dry+.56*(sheets-.5)+.16*np.clip(fronts,0,1)*(.35+storms)
 cloud+=lows*.44-eyes*.6
 # Broken cumulus where the air is moist, finer texture on every edge.
 cloud+=(cells-.5)*(.34+.42*belt+.12*dry)+(fine-.5)*.17
 return ramp(cloud,-.02,.60)*(1-.55*ramp(deg,70,86))

only=sys.argv[1:]
for id,seed in [('azure',12),('meridian-prime',37),('vesper',53),('boreal',81),('blackglass',107)]:
 if only and id not in only:continue
 terrain=fbm(3.1,seed);fine=fbm(29,seed+6,4);height=terrain.copy();rough=np.full_like(x,.94)
 if id in ['azure','meridian-prime']:
  land=np.clip((terrain-(.50 if id=='azure' else .46))*45,0,1)
  dryness=fbm(5,seed+40);ice=np.clip((np.abs(y)-.91+(fine-.5)*.08)*23,0,1)
  vegetation=mix([.10,.23,.12],[.47,.40,.23],np.clip((dryness-.39)*3,0,1))
  high=np.clip((terrain-.61)*9,0,1);vegetation=vegetation*(1-high[...,None])+mix([.39,.38,.32],[.55,.53,.46],high)*high[...,None]
  ocean=mix([.025,.09,.19],[.07,.32,.39],np.clip((terrain-.40)*8,0,1))
  color=ocean*(1-land[...,None])+vegetation*land[...,None];color=color*(1-ice[...,None])+np.array([.85,.90,.92])*ice[...,None]
  # Weather is a separate drifting mask, so the ground stays clean here.
  rough=.28+.59*land;height=np.maximum(terrain-.5,0)*.4
 else:
  if id=='vesper':
   bands=np.sin((terrain*7+fine*.3)*25);color=mix([.22,.105,.065],[.65,.35,.17],np.clip(terrain*1.25+(fine-.5)*.25,0,1));color*=1+bands[...,None]*.07
  elif id=='boreal':
   cracks=np.clip((.022-np.abs(fbm(7,seed+10)-.5))*40,0,1)
   color=mix([.47,.61,.68],[.87,.91,.91],terrain);color*=1-cracks[...,None]*.42;height=terrain-cracks*.08
  else:color=mix([.095,.11,.13],[.32,.34,.35],terrain)
  # Crater bowls and raised rims measured on the sphere, seamless at the meridian.
  rng=np.random.default_rng(seed)
  for i in range(95 if id=='blackglass' else 35):
   c=rng.normal(size=3);c/=np.linalg.norm(c);r=rng.uniform(.018,.16)
   dist=np.sqrt(np.maximum(0,2*(1-(x*c[0]+y*c[1]+z*c[2]))))/r
   bowl=np.clip(1-dist*dist,0,1);rim=np.exp(-((dist-1)/.12)**2)
   height+=(-bowl*.055+rim*.03)*min(1,r*18)
   shade=1-bowl*.22+rim*.14;color*=shade[...,None]
  color*=.86+fine[...,None]*.28
 if id in ['azure','meridian-prime','vesper']:
  landform(id,height if id=='vesper' else terrain,fine,seed,None if id=='vesper' else land)
  if '--relief-only' in only:continue
 save(id,'color',color);save(id,'roughness',rough)
 if id in ['azure','meridian-prime','vesper']:continue
 # Restrained low-frequency relief avoids distance-dependent derivative sparkle.
 im=Image.fromarray(np.uint8(np.clip(height,0,1)*255)).resize((256,128),Image.Resampling.LANCZOS)
 im.save(out/f'{id}-height.webp',lossless=True)
 print(id)
if not only or 'clouds' in only:
 Image.fromarray(np.uint8(clouds()*255)).convert('RGB').save(out/'clouds.webp',quality=82,method=6)
 print('clouds')
