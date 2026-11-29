"""Extend the merchant-yard atlas with fleet enamel, tank insulation and freight stencils.

Run with Pillow and NumPy before building freight_variants.py. All six GLBs share
these four maps. Keep the original yard textures and their source scenes separate.
"""
from pathlib import Path
import json
import random

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[3]
BASE = ROOT / 'authoring/models/aegir/yard'
OUT = ROOT / 'authoring/models/aegir-alpha/yard'
WIDTH, HEIGHT = 1024, 1472
NAVAL, TEAL, OXIDE, BONE = (68, 91, 113), (72, 112, 110), (129, 80, 63), (183, 181, 163)
INK, STRAW = (41, 52, 56), (221, 179, 83)
OPERATORS = (
    ('STRADDLE', '47', 'BULK LIFT', NAVAL), ('SPINDLE', '29', 'CABLE WORKS', NAVAL),
    ('CROSSDOCK', '18', 'CROSS-FEED', TEAL), ('SWITCHYARD', '62', 'PALLET TRANSIT', TEAL),
    ('ESTUARY', '08', 'GAS TRANSFER', OXIDE), ('FRACTIONATOR', '32', 'SEPARATION', OXIDE),
)


def font(size):
    for name in ('/System/Library/Fonts/Supplemental/DIN Condensed Bold.ttf',
                 '/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf'):
        if Path(name).exists():
            return ImageFont.truetype(name, size)
    return ImageFont.load_default(size=size)


def shift(rgb, value):
    return tuple(min(255, max(0, c + value)) for c in rgb)


def make_paint():
    OUT.mkdir(parents=True, exist_ok=True)
    rects = json.loads((BASE / 'regions.json').read_text())
    rnd = np.random.default_rng(4439)
    rng = random.Random(682)
    atlas = Image.new('RGB', (WIDTH, HEIGHT), INK)
    normal = Image.new('RGB', (WIDTH//2, HEIGHT//2), (128, 128, 255))
    lamp = Image.new('RGB', (WIDTH//4, HEIGHT//4))
    finish = Image.new('RGB', lamp.size, (255, 185, 52))
    for image, filename in [(atlas, 'yard.jpg'), (normal, 'relief.png'), (lamp, 'lamp.png'), (finish, 'finish.png')]:
        image.paste(Image.open(BASE / filename).convert('RGB'), (0, 0))

    def tile(name, xy, size, color, markings, metal=42):
        w, h = size
        base = np.asarray(Image.fromarray(rnd.integers(0, 255, (12, 16), dtype=np.uint8)).resize(size, Image.Resampling.BICUBIC))
        variation = (base.astype(float)-128)*.055 + rnd.normal(0, 1.8, (h, w))
        if name in ('naval','terminal','oxide','porcelain','crane','slider'):
            # Use the same rolled edges, dents and panel joins as the stock Njord plate.
            x,y,sw,sh = rects['ivory' if name in ('naval','oxide','crane') else 'cream']
            plate = atlas.crop((x,y,x+sw,y+sh)).convert('L').resize(size,Image.Resampling.LANCZOS)
            grain = np.asarray(plate).astype(float)
            variation += (grain-np.median(grain))*.81
        im = Image.fromarray(np.uint8(np.clip(np.array(color) + variation[..., None], 0, 255)))
        draw = ImageDraw.Draw(im)
        relief = Image.new('L', size, 128)
        markings(draw, ImageDraw.Draw(relief), w, h, color)
        for _ in range(w*h//480):
            xx = rng.randrange(3,w-2)
            yy = rng.choice((rng.randrange(2,6), rng.randrange(h-7,h-2)))
            draw.line((xx,yy,xx+rng.randrange(1,5),yy), fill=shift(color, rng.choice((-35, 26))))
        atlas.paste(im, xy)
        gy, gx = np.gradient(np.asarray(relief, dtype=float))
        if name in ('naval','terminal','oxide','porcelain','crane','slider'):
            sy,sx=np.gradient(grain)
            gx += sx*.36; gy += sy*.36
        normals = np.stack((-gx*.08, gy*.08, np.ones_like(gx)), axis=2)
        normals /= np.linalg.norm(normals, axis=2, keepdims=True)
        nmap = Image.fromarray(np.uint8((normals*.5+.5)*255)).resize((w//2,h//2), Image.Resampling.LANCZOS)
        normal.paste(nmap, (xy[0]//2, xy[1]//2))
        finish.paste((255, 165, metal), (xy[0]//4, xy[1]//4, (xy[0]+w)//4, (xy[1]+h)//4))
        rects[name] = [xy[0]+3,xy[1]+3,w-6,h-6]

    def enamel(d, height, w, h, c):
        # An edge return, two groups of flush fasteners and a clipped inspection seam.
        for y in (6,h-7):
            d.line((7,y,w-8,y), fill=shift(c,-25))
            d.line((7,y+1,w-8,y+1), fill=shift(c,13))
        seam = [(int(w*.68),6),(int(w*.68),int(h*.27)),(int(w*.73),int(h*.39)),(w-7,int(h*.39))]
        d.line(seam,fill=shift(c,-26)); height.line(seam, fill=116, width=2)
        for x in (10,22,w-24,w-12):
            for y in (12,h-13):
                d.ellipse((x-1,y-1,x+1,y+1),fill=shift(c,-36))
                d.point((x,y+1),fill=shift(c,20))

    for i,(name, rgb) in enumerate((('naval',NAVAL),('terminal',TEAL),('oxide',OXIDE),('porcelain',BONE))):
        tile(name, (i*256,928), (256,112), rgb, enamel)

    def tank(d, height, w, h, c):
        for station,p in enumerate((.10,.23,.39,.55,.71,.86)):
            x = round(w*p)
            if station in (1,2,4):
                end=x+int(w*(.156 if station==1 else .014))
                d.rectangle((x,0,end,h), fill=BONE if c == OXIDE else (105,84,68))
                d.line((end+2,0,end+2,h),fill=shift(c,-35),width=2)
            d.line((x,0,x,h),fill=shift(c,-34),width=2)
            height.line((x,0,x,h),fill=117,width=3)
            right = round(w*(.23,.39,.55,.71,.86,1)[station])
            for y in range(-20+(station%2)*17,h,37):
                d.line((x+2,y,right-2,y),fill=shift(c,-17))
                d.line((x+2,y+1,right-2,y+1),fill=shift(c,11))
        # Stencil index and flow arrow repeat around the barrel so either access side can read them.
        for y in (17,86,155):
            x=int(w*.43)
            d.polygon([(x,y),(x+18,y),(x+23,y+4),(x+18,y+8),(x,y+8)], fill=BONE if c==OXIDE else INK)
            d.text((x+29,y-6),'P  //  60',font=font(15),fill=BONE if c==OXIDE else INK)
        for _ in range(155):
            x=rng.randrange(w);y=rng.randrange(h)
            d.line((x,y,x+rng.randrange(1,7),y),fill=shift(c,rng.choice((-15,14))))

    tile('process', (0,1040), (512,208), OXIDE, tank, 68)
    tile('insulation', (512,1040), (512,208), (173,182,170), tank, 58)

    def machinery(mark):
        def paint(d, height, w, h, c):
            enamel(d,height,w,h,c)
            if mark=='crane':
                for x in (20,207):
                    d.polygon([(x+14,9),(x+30,9),(x+5,h-10),(x-11,h-10)],fill=BONE)
                d.line((69,h//2,157,h//2),fill=shift(c,29),width=2)
            elif mark=='slider':
                for x in (35,63,154,182):
                    d.line([(x,19),(x+23,h//2),(x,h-19)],fill=BONE,width=9)
            elif mark=='warning':
                for x in range(-18,w,49):
                    d.polygon([(x,5),(x+21,5),(x-10,h-5),(x-31,h-5)],fill=INK)
            else:
                for y in range(8,h-5,9):
                    d.line((4,y,w-5,y),fill=shift(c,-33),width=3)
                    d.line((4,y+2,w-5,y+2),fill=shift(c,24))
        return paint
    for i,(name,rgb) in enumerate((('crane',NAVAL),('slider',TEAL),('warning',STRAW),('exchanger',(66,83,94)))):
        tile(name,(256*i,1248),(256,96),rgb,machinery(name))

    for i,(name,serial,role,rgb) in enumerate(OPERATORS):
        def registration(d,height,w,h,c):
            d.rectangle((3,3,32,h-4),fill=rgb)
            d.polygon([(8,h-11),(21,10),(27,10),(14,h-11)],fill=BONE)
            d.text((39,4),name,font=font(25 if len(name)<10 else 22),fill=BONE)
            d.line((39,36,w-8,36),fill=rgb,width=3)
            d.text((39,41),role+'  '+serial,font=font(11),fill=BONE)
        def code(d,height,w,h,c):
            d.polygon([(5,6),(24,6),(10,h-7),(1,h-7)],fill=BONE)
            d.text((32,-1),serial,font=font(56),fill=BONE)
            d.rectangle((91,14,w-12,19),fill=BONE)
            d.rectangle((91,26,w-32,29),fill=BONE)
        tile('reg'+str(i),(i*168,1344),(168,64),INK,registration)
        tile('code'+str(i),(i*168,1408),(168,64),rgb,code)

    # The livery of the detachable pack is independent of the carrier that has it today.
    for i,rgb in enumerate(((137,89,67),(152,147,123),(83,109,124),(169,159,136),(91,117,110),(117,91,75))):
        for stem in ('bin','lid','door'):
            x,y,w,h=rects[stem+str(i)]
            xx,yy=x-2,y-2; size=(w+4,h+4)
            im=atlas.crop((xx,yy,xx+size[0],yy+size[1]))
            grey=np.asarray(im.convert('L')).astype(float)
            im=Image.fromarray(np.uint8(np.clip(np.array(rgb)+(grey-np.median(grey))[...,None]*.83,0,255)))
            d=ImageDraw.Draw(im)
            if stem=='lid':
                d.rectangle((8,8,15,h-5),fill=INK if i in (1,3) else BONE)
                d.text((int(w*.68),10),str((73,56,42,31,18,62)[i]),font=font(18),fill=INK if i in (1,3) else BONE)
            atlas.paste(im,(xx,yy))
    # A continuous cyan reflection reads across the windscreen, behind the modeled mullions.
    for j in range(16):
        t=j/15
        glint=np.exp(-((t-.35)/.18)**2)
        c=np.array((46,84,94))+t*np.array((14,17,12))+glint*np.array((47,63,66))
        ImageDraw.Draw(atlas).line((512,752+j,767,752+j),fill=tuple(map(int,c)))
    ImageDraw.Draw(lamp).rectangle((128,188,191,191),fill=(12,46,55))
    for y,name,rgb,metal in ((1344,'woundCopper',(152,102,75),156),(1408,'wireJacket',(62,78,85),40)):
        atlas.paste(rgb,(1008,y,1024,y+64))
        finish.paste((255,146,metal),(252,y//4,256,(y+64)//4))
        rects[name]=[1012,y+6,8,52]
    atlas.save(OUT/'yard.jpg',quality=91,subsampling=0,optimize=True)
    for im,name in ((normal,'relief'),(lamp,'lamp'),(finish,'finish')):
        im.save(OUT/(name+'.png'),optimize=True)
    (OUT/'regions.json').write_text(json.dumps(rects,separators=(',',':'))+'\n')


if __name__ == '__main__':
    make_paint()
