"""Small, deterministic pixel landscapes for the Arena charts. No game runtime dependencies."""
from pathlib import Path
import math, random, json, subprocess
import numpy as np
from PIL import Image,ImageDraw

out=Path('art/dock/arenas')
out.mkdir(exist_ok=True)
sites=json.loads(subprocess.check_output(['node','--input-type=module','-e',
 "import{ARENA_SITES as S}from'./src/game/arenaSites.js';console.log(JSON.stringify(S))"]))
W,H=384,192
Y,X=np.mgrid[0:H,0:W].astype(float)
def noise(n):
    field=rng.random((n,2*n),dtype=np.float32)
    return np.array(Image.fromarray(field).resize((W,H),Image.Resampling.BICUBIC))
def paint(c,k):
    return np.array(c)*k[...,None]
def glow(x,y,r):
    return np.exp(-((X-x)**2+(Y-y)**2)/r**2)
def rgb(a):
    return Image.fromarray(np.clip(a,0,255).astype('uint8'))
def rock(x,y,r,light):
    coords=[]
    for i in range(10):
        f=R.uniform(.69,1.19)*r
        coords.append((int(x+math.cos(i*.628)*f),int(y+math.sin(i*.628)*f*.8)))
    D.polygon(coords,(14,19,33))
    tip=(x-r*.26,y-r*.27)
    for i,(p,q) in enumerate(zip(coords,coords[1:]+coords[:1])):
        k=(.9 if 4<=i<=7 else .24)*R.uniform(.22,1.)
        D.polygon([p,q,tip],tuple(int(8+v*k) for v in light))
        if 4<=i<=7:D.line([p,q],light)
    for i in range(int(r*1.6)):
        u=x+R.uniform(-.58,.58)*r; v=y+R.uniform(-.46,.46)*r
        D.line((u,v,u+R.random()*r/6,v-1),(18,21,32))
def frame(x,y,w,h):
    D.rectangle((x,y,x+w,y+h),(17,26,38),outline=(87,102,121))
    for j in range(1,h-2,7):
        a=R.randrange(30,75)
        D.rectangle((x+1,y+j,x+w-1,y+j+4),(a,a+6,a+16))
        D.line((x+1,y+j,x+w*.52,y+j),(141,140,132))
        if R.random()>.49:D.line((x+3,y+j+2,x+6,y+j+2),(255,191,96))
for key,site in sites.items():
    stage=site['stage']
    seed=sum(i*ord(c) for i,c in enumerate(key))
    R=random.Random(seed);rng=np.random.default_rng(seed)
    warm=stage in ('open','horizon','rim','shell','wreck','mine','kiln','strait','yard','mines','bay')
    c=(246,120,54) if warm else (46,172,226)
    light=(236,175,119) if warm else (146,212,240)
    nebula=noise(4)*.5+noise(10)*.28+noise(23)*.14+noise(52)*.08
    fine=noise(145)
    dust=(nebula-.39).clip(0)**1.5*2.7
    a=paint((10,16,37),1+nebula*.5)+paint(c,dust*.67)+paint((72,70,126),glow(271,70,111)*.66)
    for _ in range(465):
        x=R.randrange(W);y=R.randrange(H);v=R.random()**3
        a[y,x]+=np.array([192,192,181])*v
        if v>.96:a+=paint((100,168,218),glow(x,y,2)*.6)
    if stage=='horizon':
        x,y=X-204,Y-89+.11*(X-204)
        r=np.hypot(x,y)
        d=abs(y)-np.maximum(0,(50**2-x*x)).clip(0)**.5
        a+=paint(c,np.exp(-abs(d)/11)*1.3+np.exp(-abs(d)/2)*2)
        a+=paint((255,211,148),np.exp(-abs(r-50)/3)*3.2)
        a[r<48]=[7,5,16]
        a+=paint((255,146,69),np.exp(-abs(y-8)/4)*(fine*.85+1))
    elif stage in ('storm','veil'):
        mist=np.sin(nebula*19+Y/22)
        a+=paint((25,158,135) if stage=='veil' else (143,78,221),(mist*.42+.5)**2)
        if stage=='storm':
            for x in [80,222,308]:
                for y in range(146):
                    x+=R.choice([-3,-1,0,0,2,2])
                    a[y,x-3:x+4]+=[[43,32,52],[72,53,95],[129,112,182],[234,222,255],[123,112,177],[62,50,82],[34,20,45]]
    else:
        cx,cy,r=R.randrange(88,303),R.randrange(57,112),R.randrange(44,88)
        if stage in ('open','dawn','basin','kiln','fork'):cx,cy,r=(285,337,301) if stage=='dawn' else (104,253,218)
        if stage=='comet':cx,cy,r=119,113,28
        x,y=(X-cx)/r,(Y-cy)/r
        radius=np.hypot(x,y)
        z=np.sqrt((1-radius**2).clip(0))
        lambert=(-.2*x-.93*y+.14*z).clip(0)
        rim=np.exp(-abs(radius-1)*r/3)
        ocean=(17,96,164) if not warm else (180,73,43)
        cloud=(nebula+.11*fine+.05*np.sin(y*24+noise(7)*6)-.54).clip(0)
        world=paint(ocean,.18+lambert)+paint(light,(cloud*3+fine*.08)*lambert)+paint((12,18,38),1-lambert*.8)
        a=np.where((radius<=1)[...,None],world,a)
        a+=paint(light,(rim*1.32+np.exp(-abs(radius-1)*r/19)*.36)*(.18+lambert))
        if stage in ('sheet','strait','mine','shell'):
            dy=Y-cy+(X-cx)*.21
            dist=np.hypot(X-cx,dy*4.8)
            ring=((dist>r*1.37)&(dist<r*3.4)&((dy>0)|(radius>1))&(abs(dist-r*2.1)>3))
            a+=paint(light,ring*(.62+np.sin(.76*dist)*.22+fine*.4))
        if stage=='comet':
            a+=paint(light,np.exp(-abs(Y-cy+(X-cx)*.26)/(14+abs(X-cx)*.08))*(X>cx)*(.62+nebula))
        sx,sy=(cx-32 if cx>236 else cx+86),max(11,cy-int(r*.91))
        a+=paint((255,168,83),glow(sx,sy,49)*.63+glow(sx,sy,11)*1.6+glow(sx,sy,4)*2+np.exp(-abs(Y-sy))*glow(sx,sy,78))
    im=rgb(a);D=ImageDraw.Draw(im)
    if stage in ('rim','tunnel','mouth','shell','lane','mine','fork','comet','sheet','strait','basin','kiln','pocket','storm'):
        for i in range(100):
            x=R.randrange(W);y=R.randrange(H)
            if stage in ('sheet','strait'):y=int(120-.19*(x-180)+R.gauss(0,12))
            if stage in ('basin','kiln','storm','fork'):y+=72
            rock(x,y,R.random()**5*12+1,light)
        if stage in ('basin','kiln','storm','fork'):
            for j in range(3):
                pts=[(x,130+25*j+R.randint(-23,9)) for x in range(-5,W+14,11)]
                D.polygon(pts+[(W,H),(0,H)],[(86,80,94),(49,47,63),(20,21,34)][j])
                D.line(pts,light if j==0 else (196,65,21) if stage=='kiln' else (113,124,138))
        if stage in ('tunnel','mouth','rim','lane','fork','mine'):
            for x in [-12,398]:
                for y in range(0,H+42,42):rock(x,y,R.randrange(44,108),light)
        if stage=='tunnel':
            for x in range(0,W,30):rock(x,R.choice([-16,203]),R.randrange(38,68),light)
        if stage=='comet':rock(cx,cy,r,light)
    if stage in ('drydock','yard','wreck','bay','wheel','array','pocket','mines'):
        for i in range(60):
            x,y=R.randrange(W),R.randrange(H)
            D.line((x,y,x+R.randrange(1,6),y+R.randrange(-2,3)),light)
        if stage=='wheel':
            for i in range(3):
                r=78+i*10
                D.arc((196-r,95-r,196+r,95+r),37,336,(113,128,147),8)
                D.arc((196-r,95-r,196+r,95+r),37,336,(225,184,111),1)
            for i in range(8):
                x,y=math.cos(i*.785),math.sin(i*.785)
                D.line((196+31*x,95+31*y,196+81*x,95+81*y),(37,46,57),6)
        elif stage=='mines':
            for x,y,r in [(164,119,14),(299,54,23),(73,69,7),(351,152,8)]:
                for i in range(6):
                    D.line((x,y,x+1.6*r*math.cos(1.047*i),y+1.6*r*math.sin(1.047*i)),(114,116,110),3)
                D.ellipse((x-r,y-r,x+r,y+r),(28,35,43),outline=light)
                D.ellipse((x-3,y-3,x+3,y+3),'#ff3e25',outline='#ffa750')
        elif stage=='array':
            for x in range(20,380,42):
                for y in range(16,190,37):
                    if R.random()<.28 or (150<x<230):continue
                    D.rectangle((x,y,x+39,y+34),'#263e85',outline='#c7a86c')
                    for j in range(5,39,6):D.line((x+j,y+1,x+j,y+33),'#5181b8')
        else:
            for i in range(27):
                x=R.randrange(W);y=R.randrange(55,107)
                if stage in ('drydock','bay'):y=R.choice([1,142])
                if stage=='pocket':x=R.choice([R.randrange(70),R.randrange(300,380)])
                frame(x,y,R.randint(12,60),R.randint(9,53))
            if stage in ('drydock','bay','yard'):
                for x in (24,56,307,328):frame(x,17,12,164)
            if stage=='wreck':im=im.rotate(-14,resample=Image.Resampling.NEAREST,fillcolor='#0a0d1e')
    im.save(out/(key+'.webp'),quality=83)
