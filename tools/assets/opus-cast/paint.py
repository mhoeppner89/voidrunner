"""Bake portrait paint into the shared head unwrap."""
import pickle,sys
from fit import *
from PIL import ImageDraw,ImageFilter
from scipy.ndimage import gaussian_filter,distance_transform_edt,map_coordinates
W,H=1024,1024
PORTRAIT=dict(rin='rin-vek-hd-v1.webp',mara='mara-vek-hd-v2.webp')
canon=shape({'african-female-young':.4,'caucasian-female-young':.4,'asian-female-young':.2},[0]*len(P))
co=canon[list(grp['joint-l-eye'])].mean(0)*[0,1,1]
def unwrap(p):
    q=p-co;th=np.arctan2(q[:,0],q[:,2]+62)
    a=np.abs(th)/np.pi
    u=.5+.5*np.sign(th)*a**.8
    y=q[:,1];v=(y+128)/236           # -128..108 mm
    return np.stack([u,np.clip(v,0,1)],1)
UV=unwrap(canon)
T=tri(F[np.isin(F,HEAD).all(1)]);T=T[canon[T,1].min(1)-co[1]>-150]
def poly(pts,size,blur=0,s=1):
    im=Image.new('L',(size[0],size[1]));ImageDraw.Draw(im).polygon([(x*s,y*s) for x,y in pts],fill=255)
    if blur:im=im.filter(ImageFilter.GaussianBlur(blur))
    return np.array(im)/255.
def fill(img,w,levels=9):
    """Push-pull fill of weighted colour."""
    c=img*w[...,None];acc=c.copy();ww=w.copy();out=np.zeros_like(img);have=np.zeros_like(w)
    for s in [0,2,4,8,16,32,64,128]:
        a=np.stack([gaussian_filter(c[...,k],s) for k in range(3)],-1) if s else c;b=gaussian_filter(w,s) if s else w
        k=np.clip(b*(1 if s==0 else 6),0,1)*(1-have);out+=k[...,None]*a/np.maximum(b,1e-6)[...,None];have+=k
    return out/np.maximum(have,1e-6)[...,None]
def atlas(name):
    d=pickle.load(open(WORK/f'fit-{name}.pkl','rb'));p,o,x=d['p'],d['o'],d['x']
    ids=d['ids'];R=rot(x[:3])
    # texel -> triangle in the unwrap; outermost layer wins (ears)
    uv=UV*[W,H];uv[:,1]=H-uv[:,1];rad=np.hypot(canon[:,0]-co[0],canon[:,2]-co[2]+62)
    ok=np.ptp(UV[T,0],axis=1)<.5;t=T[ok]
    tid,bc,_=raster(uv,rad,t,W,H);m=tid>=0
    pos=np.zeros((H,W,3));nor=np.zeros((H,W,3));n=normals(p,T)
    tt=t[tid[m]];b=bc[m][...,None];pos[m]=(p[tt]*b).sum(1);nor[m]=(n[tt]*b).sum(1);nor[m]/=np.linalg.norm(nor[m],axis=1,keepdims=True)
    cpos=np.zeros((H,W,3));cpos[m]=(canon[tt]*b).sum(1)-co
    # residual image-space warp
    q,z=project(p,x[:6],o);src=q[ids];dl=d['want']-src
    keep=np.ones(len(ids),bool)
    K=np.exp(-((src[:,None]-src[None])**2).sum(-1)/22**2);cf=np.linalg.solve(K+np.eye(len(K))*.02,dl)
    def view(P3,N3):
        s,zz=project(P3,x[:6],o);s=s+np.exp(-((s[:,None]-src[None])**2).sum(-1)/22**2)@cf
        V=np.array([0,0,DIST])-(P3-o)@R.T;V/=np.linalg.norm(V,axis=1,keepdims=True)
        return s,zz,((N3@R.T)*V).sum(1)
    S=2;im=Image.open(ROOT/'art/portraits/simplified'/PORTRAIT[name]).convert('RGB');w0,h0=im.size
    _,_,zb=raster((q)*S,z,T,w0*S,h0*S)
    arr=np.array(im).astype(float)/255
    def sample(P3,N3,mask):
        s,zz,nv=view(P3,N3)
        c=np.stack([map_coordinates(arr[...,k],[s[:,1]-.5,s[:,0]-.5],order=3,mode='nearest') for k in range(3)],-1).clip(0,1)
        sx=np.clip((project(P3,x[:6],o)[0]*S).astype(int),0,[w0*S-1,h0*S-1]);vis=(zb[sx[:,1],sx[:,0]]-zz<2.2)
        k=map_coordinates(mask,[s[:,1]-.5,s[:,0]-.5],order=1,mode='constant')
        return c,k*np.clip((nv-.18)/.25,0,1)*vis,s
    return dict(m=m,pos=pos,nor=nor,cpos=cpos,sample=sample,o=o,size=(w0,h0),tid=tid)
def lum(c):return c@np.array([.3,.6,.1])
def paint(name,valid,left,ear,skin,cut=()):
    A=atlas(name);m=A['m'];P3,N3=A['pos'][m],A['nor'][m];o=A['o'];size=A['size']
    face=poly(valid,size,1.2);l=poly(left,size,3);e=poly(ear,size,.7)
    for k in cut:face=face*(1-poly(k,size,1.0))
    c,w,s=A['sample'](P3,N3,np.maximum(face,e))
    cp=A['cpos'][m];side=cp[:,0]
    wl=map_coordinates(l,[s[:,1]-.5,s[:,0]-.5],order=1)
    # The portrait's far side only contributes brow, eye, nose and mouth.
    far=1/(1+np.exp((side+1.0)/1.6))
    direct=w*(1-far*(1-wl))
    M=np.array([-1,1,1]);cm,wm,_=A['sample']((P3-o)*M+o,N3*M,np.maximum(face,e))
    D=np.zeros((H,W,3));Dw=np.zeros((H,W));Mc=np.zeros((H,W,3));Mw=np.zeros((H,W))
    D[m]=c;Dw[m]=direct;Mc[m]=cm;Mw[m]=wm*np.clip((far-.02)*1.02,0,1)
    # Match the shaded side to the lit side at low frequency.
    sg=20
    def low(a,k):return np.stack([gaussian_filter(a[...,i]*k,sg) for i in range(3)],-1)/np.maximum(gaussian_filter(k,sg),1e-3)[...,None]
    both=np.zeros((H,W));both[m]=np.minimum(w,wm)*far*np.clip((np.minimum(lum(c),lum(cm))-.2)*8,0,1)
    ratio=(low(Mc,both)+.06)/(low(D,both)+.06);conf=np.clip(gaussian_filter(both,sg)*4,0,1)[...,None]
    F1=np.zeros((H,W));F1[m]=far
    D=D*(1+(np.clip(ratio,.7,1.7)-1)*conf*F1[...,None])
    # Direct paint first, mirrored paint behind it.
    tw=Dw+(1-Dw)*Mw;C=(D*Dw[...,None]+Mc*((1-Dw)*Mw)[...,None])/np.maximum(tw,1e-4)[...,None]
    return A,C.clip(0,1),tw,m
def save(a,n):Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)).save(n)
if __name__=='__main__':
    rin=dict(valid=[(224,204),(250,202),(276,205),(276,168),(290,140),(300,134),(340,123),(372,124),(388,116),(420,118),(442,140),(443,185),(430,205),(428,240),(413,250),(412,300),(408,335),(392,356),(372,374),(350,390),(320,396),(300,390),(276,360),(255,325),(244,295),(236,262),(224,228)],
      left=[(222,203),(250,198),(300,196),(330,196),(330,395),(300,392),(290,372),(284,350),(276,338),(270,318),(262,300),(242,280),(232,255)],
      ear=[(430,222),(438,206),(450,198),(462,199),(468,215),(467,240),(458,266),(447,287),(437,290),(431,280),(429,255)],skin=None)
    lens=[(230,252),(300,243),(336,237),(396,224),(406,232),(404,262),(398,274),(340,285),(326,276),(316,264),(305,264),(300,276),(293,292),(248,296),(232,284)]
    mara=dict(valid=[(284,212),(292,175),(300,150),(340,132),(368,128),(385,112),(410,100),(436,125),(440,172),(425,195),(424,215),(406,250),(404,288),(391,320),(377,338),(360,357),(346,371),(328,376),(316,374),(300,356),(290,335),(276,310),(266,292),(250,262),(248,230),(256,214)],
      left=[(300,150),(330,150),(330,380),(312,370),(296,345),(286,325),(284,300),(292,262),(304,236)],
      ear=[(428,215),(432,195),(447,180),(458,190),(460,212),(452,240),(446,262),(436,268),(429,258)],skin=None,
      cut=[lens,[(394,236),(400,226),(424,196),(430,190),(436,196),(430,204),(404,238)]])
    out={}
    for n,k in (('rin',rin),('mara',mara)):
        A,C,w,m=paint(n,**k);save(np.concatenate([C*w[...,None],np.repeat(w[...,None],3,2)],1),WORK/f'ref/atlas-{n}.png');np.savez_compressed(WORK/f'atlas-{n}.npz',C=C.astype(np.float32),w=w.astype(np.float32),m=m,cpos=A['cpos'].astype(np.float32))
