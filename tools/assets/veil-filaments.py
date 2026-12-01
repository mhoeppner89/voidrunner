"""Paint periodic field-aligned auroral folds and branching conductive filaments."""
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
from scipy.ndimage import map_coordinates, gaussian_filter
rng=np.random.default_rng(1347)
w,h=1024,256
v,u=np.mgrid[-1:1:256j,0:1:1024j]
def noise(fx,fy):
    return map_coordinates(rng.uniform(-1,1,(fy,fx)),[v*fy*.5,u*fx],order=3,mode='grid-wrap')
warp=noise(12,3)*.035+noise(37,6)*.010
y=v-.13*np.sin(2*np.pi*u*2)-.07*np.sin(2*np.pi*u*5)
s=u+warp+.055*y*y+.016*y*np.sin(u*2*np.pi*3)
def comb(f,phase=0): return .5+.5*np.cos(2*np.pi*f*s+phase)
envelope=np.exp(-np.abs(y+.03)**1.35/(.091+.13*comb(5)))
rays=.11+.53*comb(13)**4+.22*comb(39)**3+.14*comb(101)
r=envelope*rays*(.72+.28*noise(29,9)) + .11*envelope
g=envelope*comb(8,1.3)**2*(.55+.45*comb(25))
edges=Image.new('L',(w,h));draw=ImageDraw.Draw(edges)
for j in range(10):
    xx=np.arange(-15,w+20,4.)
    phase=rng.random()*6.28
    yy=h*.5+(h*.08)*np.sin(xx/w*np.pi*4)+h*.055*np.sin(xx/w*np.pi*10)+h*.055*np.sin(xx*.023+phase)
    yy+=gaussian_filter(rng.normal(0,7,len(xx)),1)*(j%3+.7)
    a=int(rng.integers(30,176));b=min(a+int(rng.integers(24,93)),len(xx))
    draw.line(list(zip(xx[a:b],yy[a:b])),fill=int(rng.integers(120,250)),width=2)
    for k in range(a+3,b,13):
        px,py=xx[k],yy[k]
        pts=[(px,py)]
        for t in range(int(rng.integers(4,11))):
            px+=rng.uniform(1,7);py+=rng.uniform(-5,1.5);pts.append((px,py))
        draw.line(pts,fill=160,width=1)
fine=np.asarray(edges)/255
glow=np.asarray(edges.filter(ImageFilter.GaussianBlur(2.5)))/255
img=np.dstack((r,g,np.maximum(fine,glow*.9)))
Image.fromarray(np.uint8(255*np.clip(img,0,1))).save(Path(__file__).resolve().parents[2]/'assets/textures/locations/veil-filaments.webp',lossless=True)
