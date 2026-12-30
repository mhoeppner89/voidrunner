"""Fit MPFB macro and detail targets plus a camera to a portrait's landmarks.
Run: fit.py rin mara, then paint.py, finish.py and pack.py. Landmarks are
pixels of the dialogue portraits, read off by hand.
"""
import sys,pickle
from mh import *
from scipy.optimize import least_squares
from scipy.spatial import cKDTree
from PIL import Image
HEAD=np.unique(F[base[F,1].min(1)>base[list(grp['joint-neck']),1].mean()-25])
tree=cKDTree(base[:13380])
def mir(i):
    return int(tree.query(base[i]*[-1,1,1])[1])
L=dict(outer=4854,inner=4870,up=0,low=4860,ala=5051,corner=423,peak=450)
C=dict(tip=5054,sub=343,ctop=455,seam=474,cbot=5337)
faces={
'rin':dict(R=dict(outer=(243,246),inner=(283,246),up=(262,234),low=(262,250),ala=(284,295),corner=(281,346),peak=(304,328)),
  L=dict(inner=(334,240),outer=(387,226),up=(361,217),low=(365,238),ala=(339,293),corner=(364,338),peak=(325,325)),
  C=dict(tip=(312,288),sub=(315,311),ctop=(315,330),seam=(316,343),cbot=(316,362)),
  ear=dict(top=(458,199),lobe=(440,290),outer=(468,225)),
  right=[(423,325),(410,348),(395,364),(375,380),(355,394),(340,400),(320,404)],
  left=[(300,400),(290,393),(268,372),(250,350),(240,325),(230,300),(222,270),(221,245)],
  macro={'african-female-young':.4,'caucasian-female-young':.35,'asian-female-young':.25}),
'mara':dict(R=dict(outer=(250,249),inner=(291,250),up=(270,239),low=(270,256),ala=(294,295),corner=(295,335),peak=(311,324)),
  L=dict(inner=(336,242),outer=(387,224),up=(361,222),low=(365,242),ala=(341,296),corner=(366,324),peak=(330,321)),
  C=dict(tip=(314,292),sub=(317,312),ctop=(320,326),seam=(322,335),cbot=(324,354)),
  ear=dict(top=(448,179),lobe=(436,268),outer=(460,205)),
  right=[(427,290),(420,312),(408,330),(390,347),(370,368),(352,382),(333,387)],
  left=[(318,383),(305,370),(285,345),(265,315),(252,290)],
  macro={'african-female-young':.45,'caucasian-female-young':.35,'asian-female-young':.2}),
}
pairs=[]
def pair(a,b,lim=1.):pairs.append((a,b,lim))
for k in ['cheek-bones','cheek-inner','cheek-volume']:pair('cheek/l-'+k+'-incr','cheek/l-'+k+'-decr')
pair('cheek/l-cheek-trans-up','cheek/l-cheek-trans-down')
for k in ['bones','height','prominent','width','prognathism','jaw-drop']:pair(f'chin/chin-{k}-incr',f'chin/chin-{k}-decr')
pair('chin/chin-triangle',None)
for k in ['height1','height2','height3','scale']:pair(f'eyes/l-eye-{k}-incr',f'eyes/l-eye-{k}-decr')
for k in ['corner1','corner2','trans','eyefold','eyefold-angle']:pair(f'eyes/l-eye-{k}-up',f'eyes/l-eye-{k}-down')
pair('eyes/l-eye-trans-out','eyes/l-eye-trans-in')
pair('eyes/l-eye-epicanthus-in','eyes/l-eye-epicanthus-out',.5)
for k in ['oval','round','square','diamond','triangular','invertedtriangular','rectangular']:pair('head/head-'+k,None)
for k in ['scale-horiz','scale-vert','scale-depth','fat']:pair(f'head/head-{k}-incr',f'head/head-{k}-decr')
for k in ['cupidsbow','cupidsbow-width','lowerlip-height','lowerlip-volume','lowerlip-width','scale-horiz','scale-vert','scale-depth','upperlip-height','upperlip-volume','upperlip-width','philtrum-volume']:
    pair(f'mouth/mouth-{k}-incr',f'mouth/mouth-{k}-decr')
for a,b in [('trans-up','trans-down'),('trans-forward','trans-backward'),('angles-up','angles-down'),('lowerlip-ext-up','lowerlip-ext-down'),('upperlip-ext-up','upperlip-ext-down')]:pair('mouth/mouth-'+a,'mouth/mouth-'+b)
for k in ['flaring','greek','hump','nostrils-width','point-width','scale-depth','scale-horiz','scale-vert','septumangle','volume','width1','width2','width3']:pair(f'nose/nose-{k}-incr',f'nose/nose-{k}-decr')
for a,b in [('base-up','base-down'),('point-up','point-down'),('trans-up','trans-down'),('trans-forward','trans-backward'),('nostrils-angle-up','nostrils-angle-down')]:pair('nose/nose-'+a,'nose/nose-'+b)
for k in ['scale','scale-vert']:pair(f'ears/l-ear-{k}-incr',f'ears/l-ear-{k}-decr')
pair('ears/l-ear-trans-up','ears/l-ear-trans-down');pair('ears/l-ear-rot-backward','ears/l-ear-rot-forward');pair('ears/l-ear-wing-incr','ears/l-ear-wing-decr')
pair('forehead/forehead-scale-vert-incr','forehead/forehead-scale-vert-decr',.6)
def tgt(n):
    if n is None:return np.zeros_like(base)
    d=target(n)
    a,b=n.split('/')
    if b.startswith('l-'):d=d+target(a+'/r-'+b[2:])
    return d
P=[(tgt(a),tgt(b)) for a,b,_ in pairs]
def shape(macro,w):
    p=base+sum(target('macro/'+k)*s for k,s in macro.items())
    for (a,b),t in zip(P,w):p=p+(a*t if t>0 else -b*t)
    return p
def rot(r):
    y,x,z=r;cy,sy,cx,sx,cz,sz=np.cos(y),np.sin(y),np.cos(x),np.sin(x),np.cos(z),np.sin(z)
    return np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]])@np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]])@np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]])
DIST=1100.
def project(p,cam,o):
    q=(p-o)@rot(cam[:3]).T;s=cam[3]*DIST/(DIST-q[:,2])
    return np.stack([cam[4]+q[:,0]*s,cam[5]-q[:,1]*s],1),q[:,2]
def solve(name):
    f=faces[name];ids=[];xy=[];wt=[]
    W=dict(outer=1,inner=1.4,up=1.2,low=1.2,ala=1.2,corner=1.5,peak=1,tip=1.2,sub=1,ctop=1,seam=1.3,cbot=1)
    for k,i in L.items():
        a,b=sorted([i,mir(i)],key=lambda j:base[j,0])
        ids+=[a,b];xy+=[f['R'][k],f['L'][k]];wt+=[W[k]*.8,W[k]]
    for k,i in C.items():ids.append(i);xy.append(f['C'][k]);wt.append(W[k])
    xy=np.array(xy,float);wt=np.array(wt)
    base0=shape(f['macro'],[0]*len(P));o=base0[list(grp['joint-l-eye'])].mean(0)*[0,1,1]
    rel=base0-o;isear=np.isin(np.arange(len(base)),HEAD)&(abs(rel[:,0])>72)&(rel[:,1]<14)&(rel[:,1]>-64)&(rel[:,2]<-18);earL=np.nonzero(isear&(rel[:,0]>0))[0]
    tt=tri(F[np.isin(F,HEAD).all(1)])
    prof=[5054,343,455,474,5337,724,733,5162,5211,5171,234,244,5243,983,294,297]+[i for i in HEAD if abs(rel[i,0])<.5 and rel[i,2]>25 and -110<rel[i,1]<70]
    cheeks=[i for i in HEAD if 14<abs(rel[i,0])<50 and rel[i,2]>5 and -95<rel[i,1]<55][::6]
    deep=np.array(sorted(set(prof+cheeks)))
    hh=np.array([i for i in HEAD if rel[i,1]>-105 and not isear[i]]);some=hh[::12]
    skull=np.array([i for i in hh if rel[i,1]>48 or rel[i,2]<-60][::7])
    con=np.array(f['right']+f['left'],float);side=np.array([1]*len(f['right'])+[-1]*len(f['left']))
    jaw=np.array([i for i in HEAD if not isear[i] and base0[i,1]-o[1]<35 and base0[i,1]-o[1]>-125 and base0[i,2]-o[2]>-75])
    sil=None
    def res(x):
        p=shape(f['macro'],x[6:]);q,z=project(p,x[:6],o)
        r=[((q[ids]-xy)*wt[:,None]).ravel()]
        if sil is not None:r.append(((q[sil[0]]*sil[2][:,None]+q[sil[1]]*(1-sil[2][:,None])-con)*sil[3]).sum(1)*.8)
        e=q[earL];r.append(.5*np.array([e[:,1].min()-f['ear']['top'][1],e[:,1].max()-f['ear']['lobe'][1],e[:,0].max()-f['ear']['outer'][0]]))
        dz=(p[deep]-base0[deep])[:,2];r.append((dz-dz.mean())*.75);r.append([(x[3]-1.52)*60])
        lim=np.array([l for *_,l in pairs]);t=x[6:]
        r.append(t/lim*3.2);r.append(((p[some]-base0[some])*[.10,.10,.13]).ravel());r.append(((p[skull]-base0[skull])*.4).ravel());r.append([(x[1]-.06)*90]);r.append(np.maximum(0,abs(t)/lim-1)*30)
        one=np.array([b is None for _,b,_ in pairs]);r.append(np.minimum(0,t[one])*30)
        r.append([x[2]*2])
        return np.concatenate(r)
    x=np.zeros(6+len(P));x[:6]=[-.1,0,.13,1.5,313,238]
    # pose first
    r=least_squares(lambda c:res(np.concatenate([c,x[6:]])),x[:6],x_scale=[.1,.1,.1,.1,10,10]);x[:6]=r.x
    print(name,'pose rms',np.sqrt((r.fun[:len(ids)*2]**2).mean()),r.x.round(3))
    for it in range(3):
        p=shape(f['macro'],x[6:]);q,z=project(p,x[:6],o);n=normals(p,tt)
        view=np.array([0,0,DIST])-(p-o)@rot(x[:3]).T;nv=((n@rot(x[:3]).T)*view).sum(1)/np.linalg.norm(view,axis=1)
        nr=n@rot(x[:3]).T
        j0=[];j1=[];u=[];nn=[]
        # outline: extreme vertices along each contour normal
        cen=np.array([330.,290.])
        for c,s in zip(con,side):
            d=(c-cen)/np.linalg.norm(c-cen)
            cand=jaw[(nv[jaw]<.45)&((q[jaw]-cen)@d>0)]
            ang=(q[cand]-cen)/np.linalg.norm(q[cand]-cen,axis=1,keepdims=True)@d
            k=cand[ang>.996]
            if len(k)<1:k=cand[np.argsort(-ang)[:3]]
            i=k[np.argmax((q[k]-cen)@d)]
            j0.append(i);j1.append(i);u.append(1.);nn.append(d)
        sil=(np.array(j0),np.array(j1),np.array(u),np.array(nn))
        r=least_squares(res,x,x_scale=np.r_[.1,.1,.1,.1,10,10,np.ones(len(P))],max_nfev=12);x=r.x
        print(it,'rms',np.sqrt((r.fun[:len(ids)*2]**2).mean()).round(2),'outline',np.sqrt((r.fun[len(ids)*2:len(ids)*2+len(con)]**2).mean()).round(2))
    print(x[:6].round(3));print({a.split('/')[1][:-5] if b else a:round(t,2) for (a,b,_),t in zip(pairs,x[6:]) if abs(t)>.25})
    p=shape(f['macro'],x[6:]);q,_=project(p,x[:6],o)
    # Remaining landmark error, mirrored and spread smoothly over the skin.
    R=rot(x[:3]);n=len(ids);err=np.zeros((n,3))
    zc=((p-o)@R.T)[:,2]
    def lift(e,i):
        k=x[3]*DIST/(DIST-zc[i]);return np.array([e[0]/k,-e[1]/k,0])@R
    pts=[];dl=[];sg=[]
    cp=list(sil[0])
    allid=ids+cp;E=[lift(xy[j]-q[i],i) for j,i in enumerate(ids)]
    for c,i,nn in zip(con,sil[0],sil[3]):E.append(lift(((c-q[i])@nn)*nn,i))
    for i,e in zip(allid,E):
        for m in (1,-1):pts.append((p[i]-o)*[m,1,1]);dl.append(e*[m,1,.0]);sg.append(1)
    pts=np.array(pts);dl=np.array(dl);r0=17.
    K=np.exp(-((pts[:,None]-pts[None])**2).sum(-1)/r0**2)
    co=np.linalg.solve(K+np.eye(len(K))*.6,dl)
    G=np.exp(-(((p[HEAD]-o)[:,None]-pts[None])**2).sum(-1)/r0**2)
    p[HEAD]+=G@co
    q,_=project(p,x[:6],o);print('after warp',np.sqrt(((q[ids]-xy)**2).sum(1).mean()).round(2),'max move',np.abs(G@co).max().round(1))
    pickle.dump(dict(x=x,p=p,o=o,xy=q,ids=ids,want=xy,sil=sil,con=con),open(WORK/f'fit-{name}.pkl','wb'))
if __name__=='__main__':
    for n in sys.argv[1:] or faces:solve(n)
