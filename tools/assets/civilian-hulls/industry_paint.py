"""Paint the shared industrial yard swatches. Run with Python, Pillow and NumPy."""
from pathlib import Path
import random
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

TILE = 128
COLS = 6
PAINT = [
    (130,137,139), (166,169,164), (99,109,113), (144,138,122), (185,111,44), (144,76,39),
    (49,58,62), (27,33,37), (33,37,38), (39,53,58), (255,188,92), (218,242,244),
    (142,150,148), (92,100,101), (202,151,62), (200,151,61), (146,124,88), (112,99,81),
    (240,156,95), (217,218,201), (87,193,200), (91,99,103), (132,140,141), (126,134,134),
    (154,157,150), (149,154,148), (48,55,58), (132,137,137), (76,87,90), (87,68,50),
    (100,110,111), (170,145,92), (85,92,92), (110,120,126), (169,166,154), (74,79,81),
]
PANELS = {0,1,2,3,4,5,15,21,22,23,24,25,27,33,34}
GLASS = 9
# Laminated bridge glass. The faint upper reflection and lower instrument
# reflections keep the windows legible under the game’s directional space light.
BRIDGE_GLASS = {28: (142,193,203), 32: (190,167,122), 35: (121,179,199)}
LABELS = {22:'DV / 02',23:'KH / 05',24:'DA / 08',25:'AIRLOCK',27:'LIFT',33:'CAUTION'}
FONT_DIRS = [Path('/System/Library/Fonts/Supplemental/Arial Bold.ttf'),
             Path('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf')]

def gen(out):
    out=Path(out)
    out.mkdir(parents=True, exist_ok=True)
    size=(TILE*COLS,TILE*COLS)
    sheets=[Image.new('RGB',size) for _ in range(4)]
    rng=np.random.default_rng(57803)
    fonts=next((str(p) for p in FONT_DIRS if p.exists()),None)
    for k,base in enumerate(PAINT):
        rnd=random.Random(2353+k)
        y,x=np.mgrid[:TILE,:TILE]
        cloud=np.asarray(Image.fromarray(rng.integers(0,255,(12,12),dtype='uint8')).resize((TILE,TILE),Image.Resampling.BICUBIC)).astype(float)
        grain=(rng.normal(0,1.8,(TILE,TILE))+(cloud-128)*.073)
        if k==GLASS: grain=grain*.35+np.exp(-((x*.35+y-79)/12)**2)*25+(TILE-y)*.13
        v=np.asarray(base)+grain[:,:,None]
        emit_glass=None
        if k in BRIDGE_GLASS:
            tint=np.array(BRIDGE_GLASS[k])
            t=y/TILE
            # One broad reflection across the glass, with a quieter second
            # line inside it. The lower half remains dark enough to read as glass.
            horizon=t+.105*(x/TILE-.5)
            glint=np.exp(-((horizon-.275)/.115)**2)*.43+np.exp(-((horizon-.32)/.017)**2)*.12
            field=(1-t)*.19+glint
            v=np.array([20,32,40])+field[:,:,None]*tint+grain[:,:,None]*.17
            emit_glass=np.array([13,21,27])+field[:,:,None]*tint*.81
        im=Image.fromarray(np.clip(v,0,255).astype('uint8'))
        h=Image.new('L',(TILE,TILE),128)
        color=ImageDraw.Draw(im)
        hd=ImageDraw.Draw(h)
        def edge(line,a,b):
            color.line(line,fill=a,width=1)
            hd.line(line,fill=b,width=1)
        grime=lambda f:tuple(int(c*f) for c in base)
        if k in PANELS:
            # Pressed edges, small rivets and a few repairs in matching paint.
            pts=[(5,10),(10,5),(117,5),(122,10),(122,116),(116,122),(10,122),(5,117),(5,10)]
            edge(pts,grime(.50),93)
            for sx,sy in [(11,13),(116,13),(11,114),(116,114)]:
                color.ellipse((sx-1,sy-1,sx+1,sy+1),fill=grime(.58))
                hd.point((sx,sy),fill=99)
            for j in range(16):
                xx,yy=rnd.randrange(7,120),rnd.choice([5,6,121,122])
                color.line((xx,yy,xx+rnd.randrange(1,5),yy),fill=grime(1.08))
            # Primer peeks out under rubbed edges and the captive fasteners.
            for _ in range(7):
                yy=rnd.choice([7,8,118,119]);xx=rnd.randrange(13,106)
                color.line((xx,yy,xx+rnd.randrange(2,9),yy),fill=grime(rnd.uniform(.67,.88)))
            if k in (0,2,21,34):
                edge([(79,5),(79,18),(72,24),(72,32)],grime(.67),102)
                color.rectangle((17,104,32,105),fill=grime(.75))
                color.rectangle((17,108,26,108),fill=grime(.75))
        if k==8:
            for yy in range(5,127,12):
                color.line((0,yy,127,yy-17),fill=(19,23,23),width=3)
                hd.line((0,yy,127,yy-17),fill=89,width=3)
        if k==14:
            for xx in range(-144,240,30):
                color.polygon([(xx,0),(xx+13,0),(xx-47,127),(xx-60,127)],fill=(55,56,52))
        if k==26:
            for yy in range(5,125,10):
                color.rectangle((4,yy,123,yy+4),fill=(29,34,36))
                color.line((5,yy+5,122,yy+5),fill=(94,100,99),width=2)
                hd.rectangle((5,yy,122,yy+4),fill=80)
        if k in LABELS:
            word=LABELS[k]
            sz=21 if len(word)<7 else 18
            font=ImageFont.truetype(fonts,sz) if fonts else ImageFont.load_default(size=sz)
            color.text((64,64),word,font=font,anchor='mm',fill=(218,218,196))
            color.rectangle((27,87,58,89),fill=(205,154,76))
            for xx in range(62,100,6):
                color.rectangle((xx,87,xx+2,89),fill=(80,86,82))
        if k not in BRIDGE_GLASS and k not in (10,11,18,20,19):
            for j in range(41):
                xx,yy=rnd.randrange(125),rnd.randrange(125)
                edge((xx,yy,xx+rnd.randrange(1,5),yy+rnd.choice((-1,0,1))),grime(rnd.uniform(.82,1.1)),rnd.choice([118,128]))
        gradient_y,gradient_x=np.gradient(np.asarray(h,dtype=float))
        n=np.dstack((-gradient_x*.026,gradient_y*.026,np.ones((TILE,TILE))))
        n/=np.linalg.norm(n,axis=2,keepdims=True)
        normal=Image.fromarray(np.uint8(np.clip((n*.5+.5)*255,0,255)))
        rough=170 if k in PANELS else 155
        metallic=100 if k in PANELS else 183
        if k in (7,8,26): rough,metallic=195,87
        if k in (10,11,18,20): rough,metallic=75,35
        if k==GLASS: rough,metallic=106,18
        if k in BRIDGE_GLASS: rough,metallic=67,27
        orm=np.stack([np.full_like(grain,255),rough+grain,metallic+grain],axis=2)
        emit=(np.array(base)*(.76 if k in [10,11,18,20] else .04 if k==GLASS else 0)).astype(int)
        tiles=[im,normal,Image.fromarray(np.uint8(np.clip(orm,0,255))),Image.fromarray(np.uint8(emit_glass)) if emit_glass is not None else Image.new('RGB',(TILE,TILE),tuple(emit))]
        for s,t in zip(sheets,tiles): s.paste(t,(k%COLS*TILE,k//COLS*TILE))
    for img,name in zip(sheets,['paint','normal','orm','light']):
        img=img.resize((512,512), Image.Resampling.LANCZOS)
        if name in ('paint','orm'):
            img.save(out/(name+'.jpg'),quality=83,subsampling=0,optimize=True)
        else:
            img.save(out/(name+'.png'),optimize=True)

if __name__=='__main__':
    gen(sys.argv[1])
