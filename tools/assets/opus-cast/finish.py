"""Complete the projected skins: clipped sides, ears, eyes and neutral faces."""
from paint import *
def load(n):
    d=np.load(WORK/f'atlas-{n}.npz');return d['C'].astype(float),d['w'].astype(float),d['m'],d['cpos'].astype(float)
def ss(a,b,x):t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
rng=np.random.default_rng(4)
Cr,wr,m,cp=load('rin');Cm,wm,_,_=load('mara')
th=np.abs(np.arctan2(cp[...,0],cp[...,2]+62))*180/np.pi;y=cp[...,1];x=cp[...,0]
xx,yy=np.meshgrid(np.arange(W),np.arange(H))
# Height of the hairline around the head, with a pointed sideburn.
def hairline(th,front=64,side=9):
    return np.interp(th,[0,40,50,62,74,79,83,90,100,112,125,180],[front,front-1,front-8,front-28,side+4,side-14,side-16,18,16,-28,-58,-66])
jag=3*np.interp(xx%17,[0,8,16],[0,1,0])+gaussian_filter(rng.normal(size=(H,W)),2)*9
def scalp(front,side,soft=3):
    return ss(-soft,soft,y-hairline(th,front,side)+jag-1.5)*m
def lowfreq(a,k,s=26):return np.stack([gaussian_filter(a[...,i]*k,s) for i in range(3)],-1)/np.maximum(gaussian_filter(k,s),1e-4)[...,None]
skinpix=lambda C:np.clip((lum(C)-.27)*8,0,1)
# Grazing pixels and the inked jaw line must not feed the fill.
def firm(C,w):
    w=np.clip((w-.45)/.4,0,1);jaw=ss(40,48,th)*(1-ss(76,80,th))*ss(8,0,y)
    jaw=ss(27,33,th)*(1-ss(76,80,th))*ss(8,0,y);dark=gaussian_filter((lum(C)<.30).astype(float),5)*jaw
    return w*(1-np.clip(dark*6,0,1))*(1-ss(66,70,th)*(1-ss(78,82,th))*ss(-8,-16,y))
wr=firm(Cr,wr);wm=firm(Cm,wm)
# ---- Mara borrows what her glasses hide
kr=wr*skinpix(Cr);km=wm*skinpix(Cm)
a=lowfreq(Cm,km*kr);b=lowfreq(Cr,km*kr)
borrow=np.clip(Cr*np.clip((a+.03)/(b+.03),.6,1.5),0,1)
eye=np.exp(-((np.abs(x)-32)/26)**4)*np.exp(-((y+3)/15)**4)
wm2=wm.copy();Cm2=Cm*wm2[...,None]+borrow*(1-wm2[...,None])*1
wm2=wm2+(1-wm2)*wr*(np.abs(x)<62)*(y<26)*(y>-52)
# ---- complete skins
def complete(C,w,base,scalpmask,hair,tile=None):
    f=fill(C*1.,np.clip(w,0,1));neck=ss(-96,-112,y)
    far=1-ss(0,.2,gaussian_filter(np.clip(w,0,1),14))
    f=f*(1-far[...,None])+base*far[...,None]
    out=C*np.clip(w,0,1)[...,None]+f*(1-np.clip(w,0,1))[...,None]
    s=(scalpmask*(1-np.clip(w,0,1)))[...,None]
    h=hair if tile is None else hair*tile[...,None]
    out=out*(1-s)+h*s
    k=ss(.35,1,neck)[...,None];out=out*(1-k)+base*k
    return out
skin_r=np.median(Cr[(wr>.95)&(lum(Cr)>.36)],0);skin_m=np.median(Cm[(wm>.95)&(lum(Cm)>.33)],0)
print('skin',(skin_r*255).round(),(skin_m*255).round())
# Short hatching for the clipped sides.
hatch=gaussian_filter(rng.normal(size=(H,W)),(2.6,.7));hatch/=hatch.std()
ang=np.zeros_like(hatch);hh=gaussian_filter(rng.normal(size=(H,W)),(.7,2.2));hh/=hh.std()
tile=np.clip(1+.20*hatch+.12*hh,.5,1.6)
top=ss(30,75,y)[...,None]
R=complete(Cr,wr,skin_r,scalp(64,9),np.array([.19,.15,.135])*(1-top)+np.array([.075,.08,.10])*top,np.clip(1+.10*hatch,.6,1.4))
M=complete(Cm2,wm2,skin_m,scalp(66,12),np.array([.23,.165,.13])*(1-top*.55)+np.array([.10,.09,.10])*top*.55,tile)
soft=ss(38,46,th)*(1-ss(66,71,th))*ss(6,-4,y)*ss(-98,-84,y);soft=gaussian_filter(soft,5)[...,None]
M=M*(1-soft)+np.stack([gaussian_filter(M[...,i],13) for i in range(3)],-1)*soft
# Rin takes the cleaner ear of the second portrait, matched in tone.
ear=ss(70,74,th)*(1-ss(97,101,th))*ss(-62,-54,y)*(1-ss(16,24,y))
ear=ear[...,None];R=R*(1-ear)+np.clip(M*(skin_r/skin_m),0,1)*ear
# The scar only crosses the brow on the lit side.
def patch(a,cx,cy,rx,ry,dy):
    k=np.exp(-(((xx-cx)/rx)**4+((yy-cy)/ry)**4))[...,None];return a*(1-k)+np.roll(a,dy,0)*k
R=patch(R,393,351,24,13,34)
# ---- neutral skins, stored relative to the median complexion
def neutral(C,w,skin,male):
    s=(np.abs(x)<200)
    # symmetric paint from the clean side only
    C=C.copy();f=C[:,::-1];r=x<0;C[r]=f[r]
    # forget the clipped sides: they belong to the wearer
    sk=scalp(70,14,6)*ss(30,45,th);sk=np.maximum(sk,scalp(70,14,8))
    ww=(1-np.clip(sk*1.6,0,1))*np.clip(np.where(r,w[:,::-1],w),0,1)
    out=fill(C,ww);k=np.clip(ww*1.2-.2,0,1)[...,None];out=C*k+out*(1-k)
    # Everyone else gets a level brow and an unlined forehead.
    d=(5.5 if male else 4.0)*np.exp(-((np.abs(x)-15)/14)**2)*np.exp(-((y-24)/17)**2)
    from scipy.ndimage import map_coordinates
    out=np.stack([map_coordinates(out[...,i],[yy+d*H/236,xx],order=1,mode='nearest') for i in range(3)],-1)
    k=np.exp(-(x/10)**4)*np.exp(-((y-24)/19)**4);k=k[...,None]
    out=out*(1-k)+np.stack([gaussian_filter(np.where(np.abs(x)<13,out[...,i],np.nan_to_num(skin[i])),(9,16)) for i in range(3)],-1)*k
    rel=out/skin
    l=lum(out)/lum(skin);rel=rel*.55+l[...,None]*.45
    if not male:
        lip=np.exp(-(x/29)**6)*np.exp(-((y+64)/14)**6);rel=rel*(1-lip[...,None])+np.maximum(rel,.05)**.55*np.array([1.02,.86,.86])*lip[...,None]
    if male:
        lip=np.exp(-(x/27)**4)*np.exp(-((y+64)/12)**4)
        g=l[...,None]*np.array([1.0,.95,.93]);rel=rel*(1-.7*lip[...,None])+g*.7*lip[...,None]
        jaw=np.clip(ss(-44,-58,y-.22*np.abs(x))*ss(-122,-100,y)*(1-lip)+.8*np.exp(-(x/24)**4)*np.exp(-((y+50)/5)**4),0,1)
        rel*=1-(jaw*np.clip(.13+.03*hatch,0,.3))[...,None]*np.array([.9,1,1.05])
    return rel
Mb=M.copy()
wn=neutral(M,np.ones_like(wm),skin_m,False)
# men: Rin's heavier brow without the scar
from scipy.ndimage import median_filter
Rb=R.copy();bw=np.exp(-((np.abs(x)-40)/17)**6)*np.exp(-((y-25)/13)**6)
dark=np.stack([gaussian_filter(np.where(lum(Rb)<.24,1.,0.),5)]*3,-1)
scar=(bw>.3)&(x>0)&(np.abs(x-41)<9)
col=np.where(dark>.42,np.array([.10,.09,.09]),Rb)
Rb=np.where(scar[...,None],np.where(dark>.42,col,np.minimum(1,Rb*1.)),Rb)
for c in (636,388):Rb=patch(Rb,c,352,30,13,34)
mn=neutral(Rb,np.ones_like(wr),skin_r,True)
# ---- eyes painted once, in the strip under the unwrap
def eyes(iris1,iris2,white):
    n=150;S=4;N=n*S;g=(np.arange(N)+.5)/N*2-1;X,Y=np.meshgrid(g,-g);r=np.hypot(X,Y);a=np.arctan2(Y,X)
    k=np.random.default_rng(8);out=np.ones((N,N,3))*np.array(white)
    out*=(1-.30*ss(.45,1.,r))[...,None]
    R0=.475;fib=np.interp(a,np.linspace(-np.pi,np.pi,97),k.uniform(.75,1.3,97))
    ir=np.array(iris1)*(1-ss(-.8,.6,(Y-X*.15)/R0))[...,None]+np.array(iris2)*ss(-.8,.6,(Y-X*.15)/R0)[...,None]
    ir=np.array(iris2)*.55+np.array(iris1)*(.75*ss(.15,-.9,Y/R0)+.12)[...,None]*fib[...,None]
    e=.012
    def put(o,c,mask):return o*(1-mask[...,None])+np.array(c)*mask[...,None]
    out=put(out,[.07,.035,.02],ss(R0+e,R0-e,r));out=out*(1-ss(R0*.90+e,R0*.90-e,r))[...,None]+ir*ss(R0*.90+e,R0*.90-e,r)[...,None]
    out=put(out,[.025,.015,.015],ss(R0*.46+e,R0*.46-e,r))
    # lid shadow and one catchlight, as inked in the portraits
    out*=(1-.72*ss(.02,.42,Y-.10*X*X*0))[...,None]
    out=put(out,[1,.97,.9],ss(.085+e,.085-e,np.hypot(X-.12,Y-.17)))
    return np.asarray(Image.fromarray((out.clip(0,1)*255).astype(np.uint8)).resize((n,n),Image.LANCZOS))/255.
E1=eyes([.62,.31,.10],[.30,.13,.05],[.86,.74,.62]);E2=eyes([.42,.52,.58],[.17,.22,.27],[.86,.79,.70]);E3=eyes([.40,.21,.10],[.17,.08,.05],[.86,.75,.64])
def pack(head,name,scale=1.):
    from scipy.ndimage import distance_transform_edt as edt
    j=edt(~m,return_distances=False,return_indices=True);head=head[np.clip(2*j[0]-yy,0,H-1),np.clip(2*j[1]-xx,0,W-1)]
    hh=int(H*.84);im=np.zeros((H,W,3));A=np.asarray(Image.fromarray((np.clip(head*scale,0,1)*255+.5).astype(np.uint8)).resize((W,hh),Image.LANCZOS))/255.
    im[:hh]=A
    for i,e in enumerate((E1,E2,E3)):im[H-154:H-4,4+158*i:154+158*i]=e
    Image.fromarray((im*255+.5).astype(np.uint8)).save(OUT/f'{name}.webp',quality=88,method=6)
    return im
OUT.mkdir(exist_ok=True)
ims=[pack(R,'rin'),pack(M,'mara'),pack(wn,'woman',.62),pack(mn,'man',.62)]
save(np.concatenate([np.concatenate(ims[:2],1),np.concatenate(ims[2:],1)],0)[::2,::2],WORK/'ref/tex.png')
