"""Draw the reusable inventory shelves and inspection bench. Run with Pillow."""
from pathlib import Path
from random import Random
from math import hypot
from PIL import Image, ImageDraw

out = Path(__file__).resolve().parents[2] / 'art/dock'
rng = Random(859)
steel = ['#050914','#0d1729','#1d2c43','#364961','#61778c','#9baab0']
def panel(x,y,w,h,shade=2):
    x2,y2=x+w-1,y+h-1
    rect((x,y,x2,y2),steel[0])
    rect((x+1,y+1,x2-1,y2-1),steel[shade])
    line((x+1,y2-1,x+1,y+1,x2-1,y+1),steel[shade+1])
    line((x+2,y2-1,x2-1,y2-1,x2-1,y+2),steel[shade-1])
def vent(x,y,w,h):
    panel(x,y,w,h)
    for row in range(y+3,y+h-2,3):
        line((x+3,row,x+w-4,row),steel[0],2)
        line((x+3,row+1,x+w-4,row+1),steel[3])
def lamp(x,y,w,col):
    rect((x-2,y-2,x+w+1,y+2),steel[0])
    rect((x-1,y-1,x+w,y+1),col)
    line((x,y,x+w-1,y),'#fff7dd')
    lights.append((x+w/2,y,w*1.6+7,(241,135,49) if col==amber else (79,179,255)))
def stripes(x,y,n):
    for i in range(n):
        xx=x+7*i
        poly(((xx,y),(xx+4,y),(xx+1,y+4),(xx-3,y+4)),'#bc7f38')
def finish(name):
    pixels=im.load()
    for y in range(H):
        for x in range(W):
            base=pixels[x,y]
            edge=min(1,(x+8)/(W*.16),(W-x+8)/(W*.16))
            light=.73+.24*edge+.09*(1-y/H)
            scratch=rng.choice([-3,-1,0,1,2,2,3])
            if rng.randrange(120)==0 and base[2]>45: scratch+=rng.randrange(8,38)
            value=[v*light+scratch for v in base]
            for a,b,r,c in lights:
                k=max(0,1-hypot(x-a,y-b)/r)**3
                if k:
                    for i in range(3): value[i]+=c[i]*k*.56
            pixels[x,y]=tuple(max(0,min(255,round(v))) for v in value)
    im.save(out/name,quality=94,method=6)
amber='#f69839'
ice='#76cefd'
for bench in (False,True):
    W,H=(448,240) if bench else (152,96)
    im=Image.new('RGB',(W,H),steel[0])
    brush=ImageDraw.Draw(im)
    rect,line,poly=brush.rectangle,brush.line,brush.polygon
    lights=[]
    lip=H*3//4
    # Deep ribbed metal recess. All highlights are baked, including the LEDs.
    for x in range(0,W,16):
        panel(x,-2,16,lip+2,1)
        rect((x+4,0,x+6,lip),steel[0])
    for y in range(0,lip,32):
        line((0,y,W,y),steel[0],2)
    for x in range(0,W,6):
        end=W//2+(x-W//2)*2
        poly([(W//2+(x-W//2)*.7,lip),(W//2+(x-W//2+6)*.7,lip),(end+12,H),(end,H)],steel[2+x%5//4])
        line((W//2+(x-W//2)*.7,lip,end,H),steel[0])
    if not bench:
        for x in (0,W-10):
            panel(x,1,10,89,3)
            for y in range(9,72,8): rect((x+4,y,x+6,y+3),steel[0])
        panel(0,-2,W,9,3)
        panel(0,85,W,12,3)
        vent(9,85,32,12)
        stripes(W-37,88,4)
        lamp(58,5,36,ice)
        for x in (12,W-20):lamp(x,80,7,amber)
        finish('locker.webp')
        continue
    for side in (-1,1):
        def at(d):return W//2+side*d
        for d in (116,156,194):
            x=at(d)-17
            panel(x,0,34,lip)
            vent(x+3,19,28,44)
            panel(x+4,64,26,70,1)
            for i in range(7):
                xx=x+6+3*i
                line((xx,67,xx,128),rng.choice([steel[2],steel[3],'#75513b']))
            vent(x+3,136,28,43)
        for d in (128,184,207):
            x=at(d)
            for dx,c in [(-2,steel[0]),(0,steel[4]),(2,steel[2])]:
                line((x+dx,34,x+dx,103,x+side*13+dx,116,x+side*13+dx,lip),c,3)
        for i in range(3):
            x=at(171)-20
            panel(x,62+i*24,40,22,3)
            vent(x+1,64+i*24,24,17)
            lamp(x+28,73+i*24,7,amber if i!=1 else ice)
        for i in range(2):
            x=at(211)-9
            panel(x,48+i*44,18,44)
            rect((x+6,54+i*44,x+11,84+i*44),ice)
            rect((x+7,54+i*44,x+9,84+i*44),'#edffff')
        for d in (74,123,160):
            x=at(d)
            line((x,0,x,14,at(d+28),42,at(d+28),56),steel[0],12)
            line((x,0,x,14,at(d+28),42,at(d+28),56),steel[3],7)
        lamp(at(172)-14,165,28,amber)
    panel(-1,-1,W+2,16,3)
    for x in (6,W-100):vent(x,0,95,14)
    for x in (122,188,254):lamp(x,14,56,ice)
    # Elliptical recessed work stand with a segmented brass rim.
    for y,col in ((210,steel[0]),(207,steel[3]),(204,steel[5]),(202,steel[1]),(199,steel[3])):
        brush.ellipse((48,y-23,W-48,y+23),col)
    for i in range(0,360,30):
        brush.arc((56,178,W-56,220),i,i+21,'#ffb953',2)
    brush.ellipse((71,181,W-71,217),steel[0],steel[5])
    brush.ellipse((81,184,W-81,213),steel[2],steel[3])
    for x in (2,W-60):
        panel(x,225,58,15,3)
        stripes(x+9,230,6)
    finish('workbench.webp')
