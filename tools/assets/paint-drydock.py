"""Bake the Twinlift yard sheet using the shipped Concord frigate paint as the base."""
import io
import json
import random
import struct
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parents[2]
model = (root / 'assets/models/capital/concord-frigate.glb').read_bytes()
length, = struct.unpack_from('<I', model, 12)
doc = json.loads(model[20:20+length])
image = next(i for i in doc['images'] if 'albedo' in i['name'])
view = doc['bufferViews'][image['bufferView']]
start = 28 + length + view.get('byteOffset', 0)
naval = Image.open(io.BytesIO(model[start:start+view['byteLength']])).convert('RGB')
atlas = Image.new('RGB', (1024, 1024))
rng = random.Random(47)
def font(size):
    for name in ['DejaVuSansMono-Bold.ttf', '/System/Library/Fonts/Supplemental/Arial Bold.ttf']:
        try: return ImageFont.truetype(name,size)
        except OSError: pass
    return ImageFont.load_default(size=size)
def stencil(d,xy,s,size,color):
    d.text(xy,s,font=font(size),fill=color,anchor='lt',stroke_width=0)
def stock(row,col):
    w,h=naval.size
    return naval.crop((col*w//8,row*h//8,(col+1)*w//8,(row+1)*h//8)).resize((256,256),Image.Resampling.BICUBIC)
# Maps include baked seams and edge wear. The small labels are only used on
# close inspection; broad paint divisions identify the hardware at flight speed.
for idx,(row,col) in enumerate([(6,0),(4,6),(5,4),(3,3),(7,0),(3,1),(3,5),(2,1),(6,2),(4,4),(0,1),(2,4),(4,7),(4,6),(7,1),(6,4)]):
    tile=stock(row,col)
    if idx in [4,5,11]:
        light=tile.convert('L').point(lambda n:min(255,n*2+18))
        from PIL import ImageOps
        tile=ImageOps.colorize(light,{4:'#152330',5:'#341e20',11:'#4c371d'}[idx],
                                     {4:'#9fa9a9',5:'#c46548',11:'#e0a044'}[idx])
    d=ImageDraw.Draw(tile)
    if idx in [1,3,5,8,11,12,13]:
        # A clipped corner, lifted lip and the rivet's bright edge read beyond the stencil distance.
        outline=[(10,23),(24,9),(224,9),(246,28),(246,228),(230,246),(22,246),(10,233)]
        d.line(outline+[outline[0]],fill='#1d282c',width=4)
        d.line(outline[:4],fill='#a5adb0' if idx!=5 else '#ba8065',width=2)
        for x in [22,233]:
            for y in [28,126,226]:
                d.ellipse((x-5,y-5,x+5,y+5),fill='#242c32')
                d.polygon([(x-3,y),(x-2,y-3),(x+2,y-3),(x+3,y),(x+2,y+2),(x-2,y+2)],fill='#949c9a')
                d.line([(x-1,y),(x+2,y)],fill='#40494c')
    if idx==0:
        d.rectangle((15,18,140,23),fill='#c68a3a');stencil(d,(19,188),'CNS',20,'#a8b7b9')
    if idx==1: stencil(d,(33,201),'NAVAL YARD  /  K',10,'#233348')
    if idx==2:
        for i in range(-256,300,70):d.polygon([(i,0),(i+38,0),(i+198,256),(i+160,256)],fill='#c08634')
        for y in [14,242]:d.line([(0,y),(256,y)],fill='#d4af64',width=3)
    if idx==3:
        for j in [42,178]:
            d.rounded_rectangle((j,40,j+32,77),6,fill='#202c35',outline='#929da4',width=3)
            d.line((j+7,49,j+25,49),fill='#bd9158',width=4)
        d.line([(47,99),(184,99),(205,120),(205,188)],fill='#adacab',width=3)
        stencil(d,(36,145),'A7',40,'#b1aa8d');stencil(d,(36,203),'BERTH  /  ARMOUR',11,'#abb8bd')
    if idx==4:
        d.rectangle((33,27,222,228),outline='#a2aab0',width=3)
        d.rectangle((39,33,216,222),outline='#283948',width=5)
    if idx==5:
        d.line((28,177,223,177),fill='#492f2a',width=4)
        stencil(d,(36,191),'FR  /  04',15,'#c7ab8e')
    if idx==6:
        for y in range(8,249,13):
            d.line((8,y,249,y),fill='#15212b',width=7);d.line((8,y+4,249,y+4),fill='#728084',width=2)
        d.line((22,3,22,253),fill='#aa813f',width=6)
    if idx==7:
        for y in range(30,232,18):
            d.line((34,y,224,y),fill='#111f2a',width=10);d.line((34,y+5,224,y+5),fill='#819096',width=3)
    if idx==8:
        d.rectangle((0,35,255,86),fill='#ac792c');d.rectangle((0,88,255,94),fill='#e8cc90')
        stencil(d,(24,153),'TWINLIFT',30,'#d7dfdc')
    if idx==9:
        d.rectangle((0,0,255,255),fill='#b9c3c4');d.rectangle((0,0,255,41),fill='#192f45')
        d.rectangle((0,41,255,53),fill='#cc8c35')
        stencil(d,(24,72),'47',132,'#25384b');stencil(d,(23,210),'CONCORD   /   BB',15,'#23374a')
        for y in [120,160]:d.line((18,y,219,y),fill='#b9c3c4',width=3)
    if idx==10:
        for x in range(0,256,51):d.rectangle((x,0,x+5,256),fill='#182e42')
    if idx==11:
        d.polygon([(0,38),(46,38),(104,116),(55,116)],fill='#ddd8bd')
        stencil(d,(30,173),'YARD  /  09',14,'#323939')
    if idx==12:
        for y in [47,192]:d.rectangle((0,y,255,y+11),fill='#384854')
        stencil(d,(62,90),'LIFT',30,'#273b4d')
        stencil(d,(68,135),'MAX  80T',12,'#273b4d')
    if idx==13:
        d.rectangle((8,32,248,200),fill='#223449');stencil(d,(22,53),'TWINLIFT',40,'#e3cf9b')
        stencil(d,(27,116),'KEELWORKS',22,'#acbac1');d.rectangle((22,168,174,177),fill='#edac4c')
    if idx==14:
        for x in range(12,245,24):
            d.line((x,12,x,242),fill='#415766',width=8);d.line((x+3,18,x+3,236),fill='#9a9d92',width=2)
    if idx==15:
        d.polygon([(14,61),(107,61),(197,127),(107,194),(14,194),(107,128)],fill='#d29c46')
        d.line((8,221,248,221),fill='#b9bdad',width=3)
    # Scuffed paint and tool marks, concentrated along exposed edges.
    for i in range(420):
        x,y=rng.randrange(256),rng.randrange(256)
        if min(x,y,255-x,255-y)>17 and i%7:continue
        color=tile.getpixel((x,y));change=rng.choice([-24,26,38])
        d.line((x,y,min(255,x+rng.randrange(1,10)),max(0,y-rng.randrange(3))),fill=tuple(max(0,min(255,c+change)) for c in color))
    atlas.paste(tile,(idx%4*256,idx//4*256))
atlas.save(root/'assets/textures/locations/twinlift-yard.webp',quality=92,method=6)
