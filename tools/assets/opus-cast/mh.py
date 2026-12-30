"""MPFB hm08 base mesh and shape targets (CC0), read from a pinned revision.
Missing files are fetched once into output/, a few kilobytes each.
"""
import gzip,functools
from pathlib import Path
from urllib.request import urlopen
import numpy as np
ROOT=Path(__file__).resolve().parents[3]
WORK=ROOT/'output/opus-cast';OUT=ROOT/'src/game/portCast/opus'
REV='33c2ef9af463d4e3c245026dfb5e27902584102c'
(WORK/'ref').mkdir(parents=True,exist_ok=True)
def source(path):
    f=WORK/'mpfb'/path
    if not f.exists():
        f.parent.mkdir(parents=True,exist_ok=True)
        with urlopen(f'https://raw.githubusercontent.com/makehumancommunity/mpfb2/{REV}/src/mpfb/data/{path}',timeout=20) as r:f.write_bytes(r.read())
    return f
MM=100.
v=[];vt=[];F=[];FT=[];grp={};body=[]
for line in source('3dobjs/base.obj').read_text().splitlines():
    p=line.split()
    if not p:continue
    if p[0]=='v':v.append([float(q) for q in p[1:4]])
    elif p[0]=='vt':vt.append([float(q) for q in p[1:3]])
    elif p[0]=='g':g=p[1];grp.setdefault(g,set())
    elif p[0]=='f':
        a=[q.split('/') for q in p[1:]]
        ids=[int(q[0])-1 for q in a];grp[g].update(ids)
        if g=='body':F.append(ids);FT.append([int(q[1])-1 for q in a])
base=np.array(v)*MM;vt=np.array(vt);F=np.array(F);FT=np.array(FT)
@functools.lru_cache(None)
def target(name):
    r=np.zeros_like(base)
    with gzip.open(source('targets/'+name.replace('macro/','macrodetails/')+'.target.gz')) as s:
        for line in s:
            q=line.split()
            if len(q)==4 and not line.startswith(b'#'):r[int(q[0])]=[float(k)*MM for k in q[1:]]
    return r
def tri(q):return np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]])
def normals(p,t):
    n=np.zeros_like(p);c=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]])
    for k in range(3):np.add.at(n,t[:,k],c)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)
def raster(xy,z,t,w,h):
    """triangle id + barycentrics, larger z wins."""
    zb=np.full((h,w),-1e9);tid=np.full((h,w),-1,int);bc=np.zeros((h,w,3))
    a,b,c=xy[t[:,0]],xy[t[:,1]],xy[t[:,2]]
    det=(b[:,0]-a[:,0])*(c[:,1]-a[:,1])-(c[:,0]-a[:,0])*(b[:,1]-a[:,1])
    lo=np.floor(np.minimum(np.minimum(a,b),c)).astype(int);hi=np.ceil(np.maximum(np.maximum(a,b),c)).astype(int)
    for i in np.nonzero(np.abs(det)>1e-9)[0]:
        x0,y0=max(lo[i,0],0),max(lo[i,1],0);x1,y1=min(hi[i,0]+1,w),min(hi[i,1]+1,h)
        if x0>=x1 or y0>=y1:continue
        X,Y=np.meshgrid(np.arange(x0,x1)+.5,np.arange(y0,y1)+.5)
        u=((X-a[i,0])*(c[i,1]-a[i,1])-(Y-a[i,1])*(c[i,0]-a[i,0]))/det[i]
        s=((Y-a[i,1])*(b[i,0]-a[i,0])-(X-a[i,0])*(b[i,1]-a[i,1]))/det[i]
        k=(u>=-1e-6)&(s>=-1e-6)&(u+s<=1+1e-6)
        if not k.any():continue
        d=z[t[i,0]]*(1-u-s)+z[t[i,1]]*u+z[t[i,2]]*s
        sub=zb[y0:y1,x0:x1];k&=d>sub
        sub[k]=d[k];tid[y0:y1,x0:x1][k]=i;bc[y0:y1,x0:x1][k]=np.stack([1-u-s,u,s],-1)[k]
    return tid,bc,zb
