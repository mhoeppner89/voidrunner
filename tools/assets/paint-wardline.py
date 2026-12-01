"""Equirectangular paint for Wardline's spherical mine casing."""
import random
from pathlib import Path
from PIL import Image,ImageDraw,ImageFilter,ImageFont

rng=random.Random(938)
noise=Image.frombytes("L",(64,32),rng.randbytes(64*32)).resize((512,256),Image.Resampling.BICUBIC)
image=Image.new("RGB",noise.size)
image.putdata([(int(85+n*.25),int(91+n*.24),int(65+n*.20)) for n in noise.getdata()])
d=ImageDraw.Draw(image)
for x in range(0,512,64):
    d.line((x,24,x,228),fill="#4b5041",width=2)
    d.line((x+2,29,x+2,226),fill="#8d9179")
for y in (70,172):
    d.line((0,y,511,y),fill="#484c41",width=3)
    d.line((0,y+3,511,y+3),fill="#a3a18a")
try: font=ImageFont.truetype("DejaVuSansMono-Bold.ttf",20)
except OSError: font=ImageFont.load_default(size=20)
for x in (4,260):
    d.text((x,77),"W-09",font=font,fill="#d7c6a0")
    for j in range(3):
        d.polygon([(x+25*j,150),(x+8+25*j,135),(x+16+25*j,150)],fill="#d3a462")
for _ in range(1800):
    x,y=rng.randrange(512),rng.randrange(256)
    col=rng.choice(("#575546","#9a8b6a","#725e48","#a5a08c"))
    if abs(y-128)<9 or x%64<8:
        d.line((x,y,x+rng.randrange(2,12),y+1),fill=col,width=2)
    else:d.point((x,y),fill=col)
# The merged fittings use vertex paint and sample this neutral corner.
d.rectangle((496,0,511,15),fill="white")
image.save(Path(__file__).resolve().parents[2]/"assets/textures/locations/wardline-casing.webp",quality=94)
