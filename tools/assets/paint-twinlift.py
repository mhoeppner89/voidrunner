"""One diffuse sheet for the dock's steelwork, crane, floodlamps and armour."""
from pathlib import Path
import random
from PIL import Image, ImageDraw, ImageFont

rng = random.Random(8462)
atlas = Image.new("RGB",(1024,1024))
d = ImageDraw.Draw(atlas)
def stencil(x,y,text,size,ink):
    try:
        font=ImageFont.truetype("DejaVuSansMono-Bold.ttf",size)
    except OSError:
        font=ImageFont.load_default(size=size)
    d.text((x,y),text,font=font,fill=ink,anchor="lt")

# The armour courses overlap. A narrow bright edge picks out the bevel.
d.rectangle((0,0,1023,511), fill="#1e303f")
for row in range(3):
    left=-96 if row==1 else 0
    for x in range(left,1024,256):
        y=row*168+6
        tone=rng.randrange(9)
        face=(49+tone,70+tone,90+tone)
        ring=[(x+3,y+14),(x+18,y),(x+240,y),(x+250,y+12),(x+250,y+150),(x+238,y+159),(x+3,y+159)]
        d.polygon(ring,fill=face)
        d.line(ring[:4],fill="#82929b",width=3)
        for bx in (x+17,x+233):
            for by in (y+19,y+139):
                d.ellipse((bx-3,by-3,bx+3,by+3),fill="#1b2b35",outline="#8c9596")
        if (row,x)==(1,416):
            stencil(x+22,y+72,"CNS  /  47",26,"#bac4ba")
            d.rectangle((x+22,y+113,x+151,y+117),fill="#d49947")
        if row==2 and x in (256,768):
            for i in range(6):
                d.line((x+150,y+92+i*7,x+220,y+92+i*7),fill="#1b2832",width=4)

# Long rolled steel webs with splice plates, flanges and paired fasteners.
d.rectangle((0,512,1023,703),fill="#576a70")
for y,tone,width in [(516,"#a3b0ae",8),(532,"#23333e",13),(551,"#768684",6),
                     (663,"#2a3840",11),(687,"#92a19b",8)]:
    d.line((0,y,1024,y),fill=tone,width=width)
for x in (50,495,936):
    d.rectangle((x,540,x+38,679),fill="#41515a",outline="#939a92",width=3)
    for y in (555,590,628,663):
        d.ellipse((x+13,y-5,x+23,y+5),fill="#263943",outline="#adae9c")

# The crane carries a continuous band of diagonal warnings along the girder.
d.rectangle((0,704,1023,895),fill="#cc9444")
for x in range(-160,1024,102):
    d.polygon([(x,717),(x+46,717),(x+131,873),(x+85,873)],fill="#31383b")
for y in (709,885):
    d.line((0,y,1024,y),fill="#f7cf80",width=6)
d.rectangle((397,750,640,838),fill="#30383b",outline="#f3c370",width=4)
stencil(425,764,"TWINLIFT",36,"#f1deb2")
d.rectangle((0,896,1023,1023),fill="#dda957")
for x in range(16,1023,32):
    d.rectangle((x,906,x+23,1013),fill="#ffdfae",outline="#876d50",width=2)

for _ in range(6500):
    x,y=rng.randrange(1024),rng.randrange(1024)
    col=atlas.getpixel((x,y));delta=rng.choice((-17,18,29))
    d.line((x,y,x+rng.randrange(1,9),y-1),fill=tuple(max(0,min(255,n+delta)) for n in col))
atlas.save(Path(__file__).resolve().parents[2]/"assets/textures/locations/twinlift-steel.webp",quality=92)
