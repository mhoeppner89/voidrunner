"""Shared UV vocabulary for the two interceptors. Rows 0–2 and 6–7 take paint."""
import random
from PIL import Image, ImageDraw, ImageColor

# 8 x 8 atlas. Each wing skin occupies two rows and two columns.
TILE = 96
BLUE, WHITE, GOLD = 0, 8, 16  # charcoal, scarlet, silver on the pirate build
BLACK, IRON, STEEL, EDGE, BRONZE, GUN, DARK, LIGHT = range(24, 32)
RIBS, LOUVRE, WIRE, GLASS, EXHAUST, LED, RED, CYAN = range(32, 40)
SUIT, VISOR, HELMET, HARNESS, RUBBER, BRASS, COPPER, DASH = range(40, 48)
FLAG, PORT, LOWER, TAIL = 48, 50, 52, 54
PALETTES = {
    'scrapper': ('#3b3c46', '#b33430', '#9c9290'),
    'concord': ('#213c63', '#c4d2d6', '#dca249'),
    'alliance': ('#29554c', '#ce682a', '#8a9b91'),
    'independents': ('#295560', '#ddd6c2', '#b06741'),
    'speedster': ('#263d55', '#dfd6bf', '#efa832'),
    'blade': ('#293e67', '#d2dce0', '#e3ac52'),
    'torsas': ('#d8d2c1', '#3b5168', '#eca52f'),
    'astra': ('#d4d8cb', '#1d5864', '#d09c4e'),
    'andromeda': ('#475569', '#d8d6c6', '#e8692e'),
    'legionary': ('#53615a', '#e8dabb', '#ec9a24'),
    'lancer': ('#343f4e', '#dcd5c3', '#c69956'),
}

# The 2x2 wing cells serve as larger sheets on the transports. V runs aft.
def yard_panel(pen,finish,key,secondary,accent):
    dark='#1a2331'
    if finish=='blade':
        if key==FLAG:
            pen.polygon([(0,12),(191,12),(191,34),(0,34)],secondary)
            pen.line((0,41,191,41),accent,3)
            pen.line((44,87,44,138),dark,2)
        elif key==LOWER:
            pen.polygon([(0,9),(191,9),(191,26),(0,26)],secondary)
            pen.line((0,34,191,34),accent,3)
            pen.line((114,65,161,96,161,166),dark,2)
        elif key==TAIL:
            pen.polygon([(23,26),(77,56),(114,139),(68,119)],secondary)
            pen.line([(107,0),(156,44),(167,189)],dark,2)
            for x in (132,145,158):
                pen.line((x,143,x+4,162),accent,5)
        elif key==PORT:
            pen.polygon([(12,7),(131,14),(161,31),(49,24)],secondary)
    elif finish=='lancer':
        # Ivory outer panels, with a deep, narrow slot on each inboard panel.
        pen.line([(9,174),(9,27),(24,13),(180,13),(180,174),(9,174)],'#948e82',2)
        if key==FLAG:
            pen.rectangle((68,2,86,151),dark)
            pen.line((88,3,88,151),'#7a807e',3)
            for y in range(12,150,10):
                pen.line((70,y,83,y+1),'#485467',2)
        elif key==PORT:
            pen.rectangle((82,61,89,109),dark)
            pen.line((25,143,166,143),'#a29d91',2)
    elif finish=='legionary':
        pen.polygon([(5,4),(77,4),(188,126),(185,166),(148,132)],secondary)
        pen.polygon([(109,4),(153,4),(191,50),(191,100)],accent)
    elif finish=='andromeda':
        pen.polygon([(10,25),(189,10),(189,54),(10,60)],secondary)
        pen.rectangle((8,71,185,83),accent)
    elif finish=='torsas':
        pen.rectangle((0,0,191,191),'#587180')
        for x in range(10,184,19):
            pen.rectangle((x,4,x+9,188),'#344855')
            pen.line((x+10,5,x+10,184),'#8c9fa1',3)
        pen.rectangle((13,13,57,38),'#21353c')
        for x in (20,27,34,41):
            pen.line((x,31,x+5,18),'#eac477',3)
        return
    elif finish=='astra':
        pen.polygon([(5,50),(146,9),(187,12),(187,98),(4,137)],secondary)
        pen.line((4,147,180,112),accent,6)
    # Inspection hatch, step seam, locks and the painted leading edge.
    for offset,color in [(2,'#acaaa0'),(0,dark)]:
        pen.line([(9,114+offset),(61,114+offset),(78,99+offset),(185,99+offset)],color,2)
    pen.rectangle((23,122,52,153),outline=dark,width=2)
    pen.rectangle((26,128,34,132),fill=accent)
    for x in (11,72,177):
        for y in (12,175):
            pen.rectangle((x,y,x+5,y+4),dark)
    if key==FLAG:
        for y in (144,151,158,165):
            pen.line((127,y,157,y),dark,3)


def atlas(finish):
    rng = random.Random(38271)
    main, second, accent = PALETTES[finish]
    paint = (main, second, accent)
    base = Image.new("RGB", (8*TILE, 8*TILE))
    emit = Image.new("RGB", base.size)
    machinery = [
        '#141b26', '#4f5056', '#867e79', '#baafa3', '#78544a', '#363844', '#242734', '#d8d1c5',
        '#251f20', '#191f2a', '#1d222b', '#193655', '#fdf6cf', '#ffbe50', '#f84c29', '#6cdcfe',
        '#363237', '#112039', '#d8cfc0', '#986b39', '#171924', '#a1815d', '#af7042', '#20344a'
    ]
    for key in [*range(48), FLAG, PORT, LOWER, TAIL]:
        wing = key >= FLAG
        w = TILE * (2 if wing else 1)
        ox, oy = key % 8 * TILE, key // 8 * TILE
        c = main if wing else paint[key//8] if key < 24 else machinery[key-24]
        if wing and finish=='lancer':
            c=second
        tile = Image.new('RGB', (w,w), c)
        pen = ImageDraw.Draw(tile)
        def shade(factor, bias=0):
            return tuple(min(255, int(v*factor+bias)) for v in ImageColor.getrgb(c))
        if key < 24 or wing or key in (IRON, STEEL, GUN, BRONZE):
            if wing:
                # U goes outboard. V runs from the leading to the trailing edge.
                if finish in ('blade','legionary','andromeda','astra','torsas','lancer'):
                    yard_panel(pen,finish,key,second,accent)
                elif finish == 'speedster':
                    pen.polygon([(0,0),(w,0),(w,20),(0,39)], second)
                    pen.polygon([(0,146),(w,179),(w,w),(0,w)], second)
                    pen.polygon([(110,0),(151,0),(w,130),(w,w),(177,w)],accent)
                elif key == FLAG:
                    pen.polygon([(0,0),(w,0),(w,9),(70,10),(0,76)],second)
                    pen.polygon([(0,105),(57,w),(0,w)],second)
                elif key in (PORT, LOWER):
                    pen.polygon([(0,0),(w,0),(w,37),(50,w),(0,w)],second)
                    pen.polygon([(0,0),(42,0),(0,60)],main)
                else:
                    pen.polygon([(0,10),(w,w-30),(w,w),(0,w)],second)
                pen.line([(9,w-14),(55,w-14),(72,w-25),(w-6,w-25)],'#22222a',1)
                if key == FLAG and finish == 'scrapper':
                    # Bone stencil, registered inside the custom paint decal mask.
                    bone = '#ddc8a4'
                    for y1,y2 in [(63,130),(130,63)]:
                        pen.line((75,y1,141,y2), bone,5)
                        for x,y in [(75,y1),(141,y2)]:
                            pen.ellipse((x-5,y-4,x+5,y+4),bone)
                    pen.ellipse((83,69,133,114),bone)
                    pen.rectangle((95,107,121,119),bone)
                    for x in (93,114):
                        pen.polygon([(x,88),(x+11,91),(x+9,100),(x,99)],main)
                    pen.polygon([(108,97),(104,105),(112,105)],main)
                    for x in (100,106,112,118):
                        pen.line((x,112,x,119),main,2)
            elif key < 24 and key % 8 in (2,3,4,5):
                x = [28,61,72,37][key%8-2]
                pen.line([(x,3),(x,39),(x-9,48),(x-9,w-4)],shade(.43),2)
                pen.line([(x+1,3),(x+1,39),(x-8,48),(x-8,w-4)],shade(1.13,15))
                if key%8 in (2,4):
                    pen.rectangle((7,13,16,25),outline=shade(.45))
                    pen.rectangle((9,15,14,16),fill=shade(1.25,10))
                if key%8 == 3:
                    for y in range(64,84,5):
                        pen.rectangle((69,y,84,y+2),'#141927')
                    pen.line((70,58,80,58),accent,2)
            if wing or key%8 not in (0,7):
                pen.rectangle((2,2,w-3,w-3),outline=shade(.35),width=2)
                pen.line([(4,w-5),(4,4),(w-5,4)],fill=shade(1.15,27),width=1)
                for x in (9,w-10):
                    for y in (9,w-10):
                        pen.rectangle((x,y,x+2,y+2),shade(.32))
                        pen.point((x,y+2),shade(1.15,24))
            # Deliberately sparse scuffs so the coating still reads at 60 pixels.
            scuffs = (130 if wing else 29) * (2 if finish=='scrapper' else 1)
            for _ in range(scuffs//3 if finish=='lancer' else scuffs):
                x,y = rng.randrange(3,w-4),rng.randrange(3,w-4)
                if rng.random()<.36: y=rng.choice((4,5,w-6,w-5))
                length = rng.randrange(1,6)
                pen.line((x,y,x+length,y-1),fill=shade(.46))
                if rng.random()<.45: pen.line((x,y+1,x+length-1,y),fill='#b4a799')
        elif key in (LOUVRE, RIBS, WIRE):
            for y in range(0,w,8 if key!=WIRE else 16):
                pen.rectangle((0,y+1,w,y+4),'#454450' if key==LOUVRE else '#63554e')
                pen.line((0,y+1,w,y+1),'#aa9b8e' if key!=WIRE else '#f7a460')
                pen.line((0,y+6,w,y+6),'#0c101c',2)
        elif key == GLASS:
            for y in range(w):
                pen.line((0,y,w,y),shade(.31+1.10*(1-y/w)**3))
            pen.polygon([(0,7),(w,15),(w,20),(0,9)],'#476989')
            pen.line((0,5,w,13),'#80bedf')
        elif key == DASH:
            for x in range(6,89,12):
                pen.rectangle((x,14,x+6,21),'#5aa6b8')
                pen.rectangle((x,38,x+3,rng.randrange(49,83)),'#d4954d')
        if key in (HELMET, HARNESS):
            emit.paste('#877961' if key==HELMET else '#80542c',(ox,oy,ox+w,oy+w))
        if key in (EXHAUST, LED, RED, CYAN):
            emit.paste(tile,(ox,oy))
        base.paste(tile,(ox,oy))
    return base,emit
