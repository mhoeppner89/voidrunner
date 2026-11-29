"""Pack the industrial variant paint library and its PBR maps into one shared atlas."""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

from industry_paint import FONT_DIRS

ROOT = Path(__file__).resolve().parents[3]
STOCK = ROOT / 'authoring/models/dvergr/support/paint'
OUT = ROOT / 'authoring/models/dvergr-alpha/support/paint'
TILE = 96
NAMES = ('paint.jpg', 'orm.jpg', 'normal.png', 'light.png')
# Enamels use modest metallic response. Bare steel, contact surfaces, rubber,
# glass and lamp lenses have separate roughness, metalness and light responses.
FINISH = {
    36: ((158, 63, 42), 153, 25), 37: ((111, 47, 43), 163, 24),
    38: ((209, 103, 57), 149, 20), 39: ((208, 197, 160), 148, 23),
    40: ((231, 156, 38), 149, 17), 41: ((49, 60, 67), 163, 46),
    42: ((239, 194, 82), 139, 19), 43: ((213, 215, 201), 144, 21),
    44: ((36, 113, 120), 143, 24), 45: ((128, 174, 165), 149, 28),
    46: ((34, 77, 86), 157, 31), 47: ((195, 79, 44), 146, 22),
    54: ((167, 179, 183), 78, 199), 55: ((128, 115, 97), 112, 163),
    56: ((224, 170, 65), 158, 19), 57: ((61, 70, 70), 202, 14),
    58: ((111, 123, 125), 154, 135), 59: ((124, 91, 60), 147, 128),
    60: ((231, 59, 42), 78, 8), 61: ((93, 224, 179), 78, 8),
    62: ((67, 176, 186), 88, 36), 63: ((29, 60, 75), 164, 9),
}
REGISTRIES = ['17', '26', '43', '58', '31', '72']
LABEL_GROUND = [37,36,41,41,46,46]
Y, X = np.mgrid[:TILE, :TILE]


def metal_normal(height):
    dy, dx = np.gradient(height.astype(float))
    n = np.dstack((-dx*.031, dy*.031, np.ones((TILE,TILE))))
    n /= np.linalg.norm(n,axis=2,keepdims=True)
    return Image.fromarray(np.uint8(np.clip((n*.5+.5)*255,0,255)))


def new_tile(k):
    label = 48 <= k <= 53
    tile = LABEL_GROUND[k-48] if label else k
    base, rough, metal = FINISH[tile]
    base = np.array(base)
    rng = np.random.default_rng(162+k)
    cloud = Image.fromarray(rng.integers(0,255,(8,8),dtype='uint8')).resize((TILE,TILE),Image.Resampling.BICUBIC)
    noise = (np.asarray(cloud).astype(float)-127)*.044+rng.normal(0,1.45,(TILE,TILE))
    height = Image.new('L',(TILE,TILE),128)
    h = ImageDraw.Draw(height)
    light = np.zeros((TILE,TILE,3))
    tone = base + noise[:,:,None]
    if tile in (54,55,58,59):
        brush = rng.normal(0,2.4,TILE)[None,:,None]
        tone = tone + brush
    if tile == 63:
        # A cabin reads as one dark glazed band under directional space lighting.
        horizon = Y/TILE + .068*(X/TILE-.5)
        reflection = np.exp(-((horizon-.33)/.115)**2)
        tone = [14,32,42]+reflection[:,:,None]*[26,52,57]+(1-Y[:,:,None]/TILE)*[9,22,25]
        light = [7,15,20]+reflection[:,:,None]*[18,39,41]
    if tile in (60,61,62):
        spread = .78+.19*np.exp(-((Y/TILE-.36)/.21)**2)
        light = spread[:,:,None]*base
        tone = base*(.89+.11*spread[:,:,None])
    color = Image.fromarray(np.uint8(tone.clip(0,255)))
    c = ImageDraw.Draw(color)
    if 36<=tile<=47:
        def shade(f):
            return tuple(np.uint8((base*f).clip(0,255)))
        # A service perimeter is just visible in raking light. Small breaks in
        # the primer stay by the latches instead of stippling every flat face.
        seam=[(5,13),(12,6),(79,6),(90,16),(90,84),(84,90),(12,90),(5,82),(5,13)]
        c.line(seam,fill=shade(.70),width=1);h.line(seam,fill=101)
        for x,y in ((12,15),(83,15),(12,81),(83,81)):
            c.line((x-1,y,x+1,y),fill=shade(.49))
        for i in range(9):
            x=int(rng.integers(14,77)); y=int(rng.choice([7,89]))
            c.line((x,y,x+int(rng.integers(2,6)),y),fill=shade(1.16))
    if tile==56:
        for x in range(-120,180,40):
            c.polygon([(x,0),(x+16,0),(x-37,96),(x-53,96)],fill=(52,58,58))
    if tile==57:
        for y in range(-16,120,12):
            c.line([(0,y+7),(94,y-7)],width=2,fill=(40,47,46))
            h.line([(0,y+7),(94,y-7)],width=2,fill=97)
    if label:
        fontpath=next((str(p) for p in FONT_DIRS if p.exists()),None)
        font=ImageFont.truetype(fontpath,50) if fontpath else ImageFont.load_default(size=50)
        c.rectangle((9,20,14,67),fill=(218,211,171))
        c.text((51,44),REGISTRIES[k-48],font=font,fill=(232,229,205),anchor='mm',stroke_width=0)
        c.rectangle((20,68,73,70),fill=(194,182,148))
        for x in (22,28,34): c.rectangle((x,75,x+2,78),fill=(190,188,169))
    orm=np.stack((np.full_like(noise,255),rough+noise,metal+noise*.42),axis=2)
    return color, Image.fromarray(np.uint8(orm.clip(0,255))), metal_normal(np.asarray(height)), Image.fromarray(np.uint8(light.clip(0,255)))


def pack():
    OUT.mkdir(parents=True,exist_ok=True)
    sheets=[Image.new('RGB',(8*TILE,8*TILE)) for _ in NAMES]
    stock=[Image.open(STOCK/n).convert('RGB') for n in NAMES]
    for k in range(64):
        if k<36:
            tiles=[]
            for img in stock:
                u,v=k%6,k//6
                box=tuple(round(p*img.width/6) for p in (u,v,u+1,v+1))
                tiles.append(img.crop(box).resize((TILE,TILE),Image.Resampling.BICUBIC))
        else:
            tiles=new_tile(k)
        for sheet,tile in zip(sheets,tiles):
            sheet.paste(tile,(k%8*TILE,k//8*TILE))
    for sheet,name in zip(sheets,NAMES):
        if name.endswith('.jpg'): sheet.save(OUT/name,quality=85,subsampling=0,optimize=True)
        else: sheet.save(OUT/name,optimize=True)


if __name__ == '__main__':
    pack()
