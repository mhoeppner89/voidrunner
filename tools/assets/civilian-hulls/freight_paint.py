"""Create one packed merchant-yard paint atlas using the game's own Njord plate finish.

Run with a Python interpreter that has Pillow and numpy. freight.py calls this once
before hull construction. All page rectangles use top-left image coordinates.
"""
from pathlib import Path
import io
import json
import math
import random
import struct
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / 'authoring/models/aegir/yard'
OUT.mkdir(parents=True, exist_ok=True)
old = (ROOT/'assets/models/capital/drover.glb').read_bytes()
length = struct.unpack_from('<I',old,12)[0]
g = json.loads(old[20:20+length])
binary = memoryview(old)[28+length:]
def original(name):
    image = next(i for i in g['images'] if i['name']==name)
    v = g['bufferViews'][image['bufferView']]
    return Image.open(io.BytesIO(binary[v['byteOffset']:v['byteOffset']+v['byteLength']])).convert('RGB')
original_hull = original('hull-albedo-512')
atlas = Image.new('RGB',(1024,1024),(67,69,69))
normal = Image.new('RGB',atlas.size,(128,128,255))
emit = Image.new('RGB',atlas.size)
orm = Image.new('RGB',atlas.size,(255,170,73))
atlas.paste(original_hull,(0,0))
normal.paste(original('hull-normal-512'),(0,0))
emit.paste(original('hull-emission-128').resize((512,512)),(0,0))
orm.paste(original('hull-orm-128').resize((512,512)),(0,0))
rng = np.random.default_rng(44127)
rand = random.Random(1761)
regions = dict(ivory=[2,2,224,186], cream=[230,2,136,116], patch=[370,2,140,116], teal=[230,122,140,66],
    grey=[374,122,136,66], reg=[2,192,224,48], soot=[230,192,160,88], grill=[394,192,116,42],
    guide=[394,238,116,42], hatch=[2,244,62,78], glass=[68,244,158,38], gun=[68,286,102,68],
    iron=[174,286,102,68], copper=[280,286,80,68], bronze=[364,286,71,68], patina=[439,286,71,68],
    heat=[2,358,150,52], black=[156,358,86,52], throat=[246,358,66,52], red=[316,358,36,52],
    green=[356,358,36,52], white=[396,358,36,52], gold=[436,358,74,52], cast=[2,414,48,46],
    deck=[54,414,170,96], badge=[230,456,121,51], crew=[228,414,122,37], socket=[353,456,60,53],
    docklock=[2,326,62,28], injector=[418,414,92,96], liner=[356,415,56,36])
def font(sz):
    candidates=['/System/Library/Fonts/Supplemental/DIN Condensed Bold.ttf','/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf']
    for path in candidates:
        if Path(path).exists():return ImageFont.truetype(path,sz)
    return ImageFont.load_default(size=sz)
def paint(name,pos,size,col,metal,kind,index=0):
    w,h=size
    noise=rng.normal(0,2.0,(h,w))
    base=Image.fromarray(np.uint8(rng.integers(0,256,(14,24)))).resize((w,h),Image.Resampling.BICUBIC)
    var=(np.asarray(base).astype(float)-128)*.080 + noise
    v=np.uint8(np.clip(np.array(col)+var[:,:,None],0,255))
    im=Image.fromarray(v); d=ImageDraw.Draw(im)
    bump=Image.new('L',(w,h),128); relief=ImageDraw.Draw(bump)
    glow=Image.new('RGB',(w,h)); gd=ImageDraw.Draw(glow)
    def c(v):return tuple(int(np.clip(k+v,0,255)) for k in col)
    if kind=='cargo':
        # Corrugation presses and twistlock end posts, with one unpressed placard bay.
        for x in range(12,w-8,13):
            d.polygon([(x,11),(x+5,11),(x+6,h-11),(x+1,h-11)], fill=c(-15))
            d.line((x+6,12,x+6,h-11),c(11),1)
            relief.rectangle((x+1,12,x+5,h-12),fill=116)
        for y in (5,h-6):
            d.line((3,y,w-4,y),fill=c(-41),width=2)
            for x in range(6,w-3,13):d.line((x,y+2,x+1,y+2),fill=c(25))
        for _ in range(85):
            x=rand.randrange(4,w-7); y=rand.choice([rand.randrange(2,14),rand.randrange(h-17,h-2)])
            d.line((x,y,x+rand.randrange(2,8),y),fill=c(rand.choice([-35,-26,22])))
        d.rectangle((13,19,77,53),fill=c(-3))
        d.text((17,17),'T' + ('27','38','49','56','63','74')[index],font=font(23),fill=c(72))
        d.text((18,38),'INTERMODAL',font=font(10),fill=c(60))
        for j in range(3): d.polygon([(w-62+j*8,19),(w-57+j*8,19),(w-65+j*8,31),(w-70+j*8,31)],fill=c(48))
        for i in range(6):
            d.rectangle((w-53+i*5,h-27,w-52+i*5+(i%2),h-18),fill=c(80))
    elif kind=='tank':
        # Four clocked welded sheet courses from left (bow) to right (stern).
        for i,x in enumerate((9,127,251,376,501)):
            d.line((x,0,x,h),fill=c(-34),width=2);d.line((x+2,0,x+2,h),fill=c(17))
            for yy in range((i%2)*28, h,58):
                d.line((x+3,yy,x+118,yy),fill=c(-23));d.line((x+3,yy+1,x+118,yy+1),fill=c(12))
        for x in (52,417):
            d.rectangle((x,0,x+8,h),fill=(154,99,63));d.line((x+10,0,x+10,h),fill=c(-25))
        for _ in range(200):
            x=rand.randrange(w);y=rand.randrange(h);d.line((x,y,x+rand.randrange(2,8),y-1),fill=c(rand.choice([-27,19])))
    elif kind=='lid':
        # Pressed top with a recessed ID panel. The locks are separate geometry.
        def panel(box):
            x0,y0,x1,y1=box;v=[(x0+5,y0),(x1-5,y0),(x1,y0+5),(x1,y1-5),
                                 (x1-5,y1),(x0+5,y1),(x0,y1-5),(x0,y0+5),(x0+5,y0)]
            d.line(v,fill=c(-45),width=2);relief.line(v,fill=108,width=2)
            d.line((x0+5,y0+2,x1-5,y0+2),fill=c(20))
        panel((4,4,w-5,h-5))
        for f in range(4):
            xx=int(w*.09)+f*int(w*.145)
            d.polygon([(xx,h*.22),(xx+6,h*.18),(xx+7,h*.70),(xx+1,h*.75)],fill=c(-12))
        panel((int(w*.72),int(h*.20),int(w*.90),int(h*.75)))
        d.rectangle((int(w*.77),int(h*.60),int(w*.84),int(h*.65)),fill=c(-45))
        for xx in (9,w-11):
            for yy in (9,h-12):d.rectangle((xx,yy,xx+2,yy+2),fill=c(-47))
    elif kind=='door':
        for xx in (3,w//2,w-4):
            d.line((xx,2,xx,h-3),c(-66),3)
            d.line((xx+2,2,xx+2,h-3),c(27))
        for yy in (3,h-4):d.line((3,yy,w-4,yy),c(-44),2)
        for xx in (w*.24,w*.76):
            for yy in (h*.18,h*.82):
                d.rectangle((xx-5,yy-2,xx+4,yy+2),fill=c(-48))
            d.line((xx,h*.08,xx,h*.90),fill=c(-50),width=4)
            d.line((xx+1,h*.09,xx+1,h*.91),fill=c(27),width=2)
            d.line((xx,h*.65,xx+10,h*.70),c(-51),width=3)
        d.text((w*.55,h*.29),'T'+str(27+index*9),font=font(13),fill=c(54))
    elif kind=='gauge':
        d.rectangle((0,0,w,h),fill=(54,63,65));pad=7
        d.ellipse((pad,pad,w-pad,h-pad),fill=(169,169,140),outline=(88,95,87),width=3)
        for i in range(11):
            a=math.radians(132+i*27);r=w*.36
            d.line((w/2+math.cos(a)*r*.82,h/2+math.sin(a)*r*.82,w/2+math.cos(a)*r,h/2+math.sin(a)*r),
                   fill=(152,65,46) if i>8 else (44,51,53),width=2)
        d.line((w/2,h/2,.68*w,.28*h),fill=(137,58,43),width=3)
        d.ellipse((w*.46,h*.46,w*.54,h*.54),fill=(50,54,54))
    elif kind=='registration':
        d.line((3,h-10,w-5,h-10),c(-35),2)
        for j in range(3):d.polygon([(11+j*12,12),(18+j*12,12),(12+j*12,31),(5+j*12,31)],fill=(228,149,69))
        d.text((52,4),('AEGIR','PORTUNUS','RÁN')[index],font=font(38),fill=(224,221,192))
        d.text((54,43),('BULK CARRIER  //  HC-071','MODULAR TRANSPORT  //  MT-34','GAS HARVESTER  //  GT-07')[index],font=font(11),fill=(199,196,170))
    elif kind=='radiator':
        for i in range(4,h,8):
            d.rectangle((2,i,w-3,i+2),fill=c(-39));d.line((2,i+3,w-3,i+3),fill=c(20))
        for x in (3,w//2,w-4):d.line((x,0,x,h),fill=(130,99,69),width=3)
    elif kind=='glass':
        for y in range(h):
            t=y/(h-1);glint=math.exp(-((t-.32)/.095)**2)
            d.line((0,y,w,y),fill=(int(94+36*t+60*glint),int(77+23*t+39*glint),int(54+15*t+22*glint)))
            gd.line((0,y,w,y),fill=(int(84+30*t),int(53+16*t),int(23+9*t)))
    elif kind=='lamps':
        d.rectangle((0,0,w,h),fill=(44,40,35))
        for i in range(0,w,20):
            d.rectangle((i+2,6,i+15,h-7),fill=(205,170,103))
            d.line((i+3,8,i+14,8),fill=(239,211,147),width=2)
            gd.rectangle((i+3,7,i+14,h-8),fill=(178,106,40))
    elif kind=='drive':
        d.rectangle((0,0,w,h),fill=(43,41,40))
        for i in range(0,w,16):
            d.rectangle((i+2,5,i+11,h-5),fill=(239,168,86))
            gd.rectangle((i+2,5,i+11,h-5),fill=(251,155,62))
    elif kind=='orange':
        for i in (5,h-6):
            d.line((3,i,w-3,i),c(-36),2)
        for x in range(8,w,16):
            for y in (9,h-9):d.ellipse((x,y,x+1,y+1),fill=c(-37))
        for _ in range(120):
            x=rand.randrange(w);y=rand.choice([rand.randrange(0,10),rand.randrange(h-10,h)])
            d.line((x,y,x+rand.randrange(1,7),y),fill=rand.choice([c(-27),(141,143,127)]))
    elif kind=='service':
        # Wide machinery insert for recesses, fin stacks and connector doors.
        for x in range(7,w-4,13):
            d.rectangle((x,10,x+6,h-9),fill=c(-29));d.line((x+7,9,x+7,h-8),c(25),2)
        for y in (4,h-5):d.line((0,y,w,y),c(31),2)
    atlas.paste(im,pos);emit.paste(glow,pos)
    height=np.asarray(bump,dtype=float)+((np.asarray(im.convert('L')).astype(float)-100)*.10)
    gy,gx=np.gradient(height)
    direction=np.stack((-gx*.10,gy*.10,np.ones_like(gx)),axis=2)
    direction/=np.linalg.norm(direction,axis=2,keepdims=True)
    normal.paste(Image.fromarray(np.uint8(np.clip((direction*.5+.5)*255,0,255))),pos)
    ImageDraw.Draw(orm).rectangle((*pos,pos[0]+w-1,pos[1]+h-1),fill=(255,157 if metal>110 else 184,metal))
    regions[name]=[pos[0]+2,pos[1]+2,w-4,h-4]
for i,col in enumerate([(157,109,78),(145,137,103),(112,136,137),(161,145,119),(139,151,127),(135,101,84)]):
    paint('bin'+str(i),(512+(i%2)*256,(i//2)*128),(256,128),col,65,'cargo',i)
paint('yardorange',(512,384),(256,128),(166,105,59),80,'orange')
paint('radiator',(768,384),(256,128),(102,81,66),136,'radiator')
paint('vessel',(0,512),(512,256),(157,159,154),131,'tank')
for i in range(3):
    paint('name'+str(i),(512,512+i*80),(256,80),(78,89,91),55,'registration',i)
paint('bridgeglass',(512,752),(256,16),(125,105,68),105,'glass')
paint('windows',(768,512),(256,64),(113,104,84),91,'lamps')
paint('engineLight',(768,576),(256,64),(242,169,100),55,'drive')
paint('machine',(768,640),(256,128),(75,82,80),135,'service')
# Unused texels below the used region would waste atlas bandwidth. 1024x768
# also leaves enough empty colour around the packed rectangles for mip levels.
for i,col in enumerate([(153,110,82),(144,133,106),(110,132,133),(153,140,118),(134,148,125),(130,98,81)]):
    paint('lid'+str(i),((i%4)*128,768+(i//4)*80),(128,80),col,68,'lid',i)
for i,col in enumerate([(135,98,70),(127,119,94),(94,114,118),(136,123,98),(118,131,106),(119,88,73)]):
    paint('door'+str(i),(608+(i%3)*128,768+(i//3)*80),(128,80),col,76,'door',i)
paint('gauge',(512,768),(96,96),(135,134,104),64,'gauge')
for key,im in [('yard',atlas),('relief',normal),('lamp',emit),('finish',orm)]:
    im=im.crop((0,0,1024,928))
    if key=='yard':im.save(OUT/'yard.jpg',quality=91,subsampling=0,optimize=True)
    elif key=='relief':im.resize((512,464),Image.Resampling.LANCZOS).save(OUT/'relief.png',optimize=True)
    else:im.resize((256,232),Image.Resampling.LANCZOS).save(OUT/(key+'.png'),optimize=True)
(OUT/'regions.json').write_text(json.dumps(regions,separators=(',',':')))
