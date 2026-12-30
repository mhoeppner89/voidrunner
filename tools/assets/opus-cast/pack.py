"""Pack fitted heads, eyes and expressions for the opus cast."""
import pickle,struct,sys
from fit import *
from paint import UV,canon,co
MACRO=lambda **k:{n.replace('_','-'):w for n,w in k.items()}
def face(macro,details,lead=None):
    p=base+sum(target('macro/'+k)*s for k,s in macro.items())
    for k,s in details.items():
        d=target(k)
        a,b=k.split('/')
        if b.startswith('l-'):d=d+target(a+'/r-'+b[2:])
        p=p+d*s
    return p
CAST={
 'gage':({'african-male-young':1.0},{'head/head-square':.35,'chin/chin-width-incr':.35,'nose/nose-width2-incr':.35,'nose/nose-hump-incr':.25,'cheek/l-cheek-bones-incr':.5,'mouth/mouth-lowerlip-volume-incr':.3}),
 'suki':({'asian-female-young':.80,'caucasian-female-young':.20},{'head/head-diamond':.5,'cheek/l-cheek-bones-incr':.6,'chin/chin-triangle':.4,'nose/nose-scale-horiz-decr':.3,'eyes/l-eye-corner2-up':.35}),
 'pearl':({'caucasian-female-old':.45,'african-female-young':.55},{'head/head-oval':.4,'cheek/l-cheek-bones-incr':.8,'cheek/l-cheek-inner-decr':.35,'chin/chin-prominent-incr':.3,'nose/nose-hump-incr':.35}),
 'amos':({'african-male-old':.45,'caucasian-male-old':.25,'african-male-young':.30},{'head/head-rectangular':.4,'nose/nose-hump-incr':.5,'nose/nose-width1-incr':.4,'cheek/l-cheek-inner-decr':.4,'chin/chin-prominent-incr':.3}),
 'cass':({'african-female-young':.85,'caucasian-female-young':.15},{'head/head-diamond':.35,'head/head-scale-horiz-decr':.3,'cheek/l-cheek-bones-incr':.7,'chin/chin-height-incr':.25}),
 'man':({'asian-male-young':.45,'african-male-young':.35,'caucasian-male-young':.20},{'head/head-rectangular':.35,'chin/chin-width-incr':.3}),
 'woman':({'asian-female-young':.45,'caucasian-female-young':.30,'african-female-young':.25},{'head/head-oval':.4,'cheek/l-cheek-bones-incr':.4}),
}
E='expression/units/caucasian/'
def ex(n):return target(E+n)
ACT={
 'blinkL':ex('eye-left-closure'),'blinkR':ex('eye-right-closure'),
 'squint':ex('eye-left-slit')+ex('eye-right-slit'),
 'browL':ex('eyebrows-left-up'),'browR':ex('eyebrows-right-up'),
 'frown':ex('eyebrows-left-down')+ex('eyebrows-right-down'),
 'inner':ex('eyebrows-left-inner-up')+ex('eyebrows-right-inner-up'),
 'smile':ex('mouth-corner-puller'),'open':ex('mouth-open'),'press':ex('mouth-compression'),
}
heads={}
for n in ('rin','mara'):
    d=pickle.load(open(WORK/f'fit-{n}.pkl','rb'));heads[n]=d['p']-d['o']
for n,(m,k) in CAST.items():
    p=face(m,k);heads[n]=p-p[list(grp['joint-l-eye'])].mean(0)*[0,1,1]
# the lid margin: front skin within a millimetre of the untouched eyeball
eyeb=np.array(sorted(grp['helper-l-eye']));ec=base[eyeb].mean(0);er=np.linalg.norm(base[eyeb]-ec,axis=1).mean()
skin=np.array(sorted(grp['body']));dd=np.linalg.norm(base[skin]-ec,axis=1)
rim=skin[(abs(dd-er)<1.0)&(base[skin,2]>ec[2]+er*.45)]
print('eyeball',er.round(2),'rim',len(rim),dd[np.isin(skin,rim)].min().round(2))
ref=heads['rin']
q=F[(ref[F,1].min(1)>-232)&(abs(ref[F,0]).max(1)<112)]
ids=np.unique(q);lut=np.full(len(base),-1);lut[ids]=np.arange(len(ids));q=lut[q]
i494=lut[494]
out=[];W=out.append
def i16(a):W(np.round(np.asarray(a,float)).clip(-32767,32767).astype('<i2').ravel())
i16([len(ids),len(q),len(heads),len(ACT),i494])
i16(q)
uv=UV[ids];i16(uv*30000)
# quads that straddle the back seam: a corner bit asks for u+1
span=np.ptp(uv[q,0],axis=1)>.5
print('verts',len(ids),'quads',len(q),'seam',span.sum())
tmpl={}
for n,p in heads.items():
    s=np.array([1.028 if n not in('rin','mara') else 1.0,-67/p[494,1],1.]);h=p*s;h[:,2]+=96-h[494,2]
    eyes=[]
    for side in (1,-1):
        r=rim if side>0 else np.array([mir(i) for i in rim]);v=h[r]
        R=14.4;c=v.mean(0)-[0,0,10]
        from scipy.optimize import least_squares
        k=least_squares(lambda c:np.linalg.norm(v-c,axis=1)-(R+.35),c);c=k.x
        eyes.append(np.r_[c,R]);res=np.abs(k.fun).max()
    print(n,'offs',(np.linalg.norm(v-c,axis=1)-R).round(1)[::6],'yscale',s[1].round(3),'eye',eyes[0].round(1),'fit',res.round(2),'crown',h[ids,1].max().round(1),'width',h[ids][abs(h[ids,1])<8][:,0].max().round(1))
    i16(h[ids]*100);i16(np.array(eyes)*100);heads[n]=h
for n,d in ACT.items():
    d=d[ids];k=np.nonzero(np.abs(d).max(1)>.02)[0]
    i16([len(k)]);i16(np.concatenate([k[:,None],d[k]*100],1));print(n,len(k),np.abs(d).max(0).round(1))
b=np.concatenate(out);b.tofile(OUT/'heads.bin');print(b.nbytes)
