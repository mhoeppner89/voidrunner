"""Paint the opening view of Pale Rings and the title lettering. Run from repo root."""
from pathlib import Path
import math
import random

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

out = Path('art/sky')
W, H = 1280, 960
PAD = (H-720)//2  # Extend the sky vertically for tablets.
Y, X = np.mgrid[:H, :W].astype(np.float32)
Y -= PAD
R = random.Random(396)
rng = np.random.default_rng(42)


def noise(n, w=W, h=H, stretch=1):
    grid = rng.random((n, max(2, round(w*n/h/stretch))), dtype=np.float32)
    return np.array(Image.fromarray(grid).resize((w, h), Image.Resampling.BICUBIC))


def paint(color, level):
    return np.multiply.outer(level, np.array(color, np.float32))


def glow(x, y, r):
    return np.exp(-((X-x)**2+(Y-y)**2)/r**2)


def rgb(a):
    return Image.fromarray(np.clip(a, 0, 255).astype('uint8'))


def sky():
    # A broken vein of blue dust with a warm, backlit edge.
    field = sum(noise(4*2**i)*.42*.61**i for i in range(8))
    dust = sum(noise(8*2**i)*.34*.69**i for i in range(7))
    band = np.exp(-((X+.67*Y-676+170*(dust-.5))/192)**2)
    haze = (field-.33).clip(0)**1.5 * (1.1 + 2.4*band)
    a = paint((4, 9, 25), 1+field)
    a += paint((28, 54, 118), haze+glow(250, 345, 420)*.38)
    a += paint((69, 160, 186), haze*(dust-.31).clip(0)*2.1)
    a += paint((114, 55, 81), (haze+.16)*glow(614, 140, 212)*1.5)
    a += paint((40, 42, 105), glow(1010, 358, 352)*(.2+field))
    for _ in range(4600):
        x, y = R.randrange(9, W-9), R.randrange(9, H-9)
        v = R.random()**5
        col = np.array(R.choice([(255,219,179), (177,222,255), (166,192,255)]))
        a[y,x] += col*(.04+v)
        if v > .78:
            sy, sx = np.mgrid[-8:9,-8:9]
            halo = .26*np.exp(-(sx*sx+sy*sy)/11)
            if R.random() < .16:
                halo += .84*np.exp(-abs(sx*sy)*3-abs(sy)/2-abs(sx)/1.4)
            a[y-8:y+9,x-8:x+9] += paint(col, halo)
    return a


def giant(a):
    cx, cy, r = 312, 354, 174
    x, y = X-cx, Y-cy
    radius = np.hypot(x, y)
    z = np.sqrt((r*r-radius**2).clip(0))
    u, v = x*.974-y*.226, y*.974+x*.226
    lat = np.arcsin(np.clip((v-.191*z)/r, -1, 1))
    # Fine, turbulent bands follow the curvature of the illuminated crescent.
    fog = noise(10, stretch=2)*.48+noise(37, stretch=3)*.27+noise(83)*.16+noise(179)*.09
    jet = lat+.056*fog+.015*np.sin(.052*u+19*fog)
    stripes = np.sin(jet*41)+.5*np.sin(jet*72)+.32*np.sin(jet*180)
    sunlight = ((x*.46-y*.74-z*.53)/r).clip(0, 1)
    depth = (.32-y/r*.3+x/r*.16).clip(0)
    world = paint((4, 10, 28), 1+depth)
    world += paint((8, 41, 90), depth*(.45+fog*.8+stripes*.09))
    world += paint((27, 128, 224), sunlight**.67*(.74+.48*fog+stripes*.10))
    world += paint((143, 191, 224), ((fog-.45)*2+stripes*.21).clip(0)*sunlight)
    a = np.where((radius<=r)[...,None], world, a)
    limb = abs(radius-r)
    light = (.44-.56*y/r+.29*x/r).clip(.05, 1)
    a += paint((29,126,255), np.exp(-limb/24)*light**2)
    a += paint((101,229,255), np.exp(-limb/6.2)*light**1.5)
    a += paint((216,252,255), np.exp(-limb/1.7)*light*1.6)

    # Narrow gaps and dusty ringlets. Back half disappears behind the globe.
    dist = np.hypot(u, v/.191)
    fine = rng.random((H,W), dtype=np.float32)
    level = np.zeros_like(dist)
    for start, end, opacity in [(203,222,.26),(225,269,.85),(272,277,.64),
                                (292,306,.59),(307,383,.97),(386,422,.72),
                                (430,466,.54),(469,477,.41),(487,489,.22)]:
        level[(dist>start)&(dist<end)] = opacity
    level *= .95+.11*np.sin(dist*.52)+.074*np.cos(dist*1.91)+.26*(fine-.5)
    level = np.clip(level,0,1)*((v>0)|(radius>r))
    shadow = np.clip((abs(v/.191-.14*u)-126)/52, .14, 1)
    level *= np.where(u<0, shadow, 1)
    tint = ((dist-260)/230).clip(0,1)
    ring = paint((193,230,252), 1-.22*tint)+paint((1,48,90), tint)
    ring += paint((71,33,8), glow(500,234,167))
    a += paint((64,136,188), np.exp(-abs(dist-349)/100)*.29*((v>0)|(radius>r)))
    return a*(1-level[...,None]) + ring*level[...,None]


sun_x, sun_y = 545, 201


def sunrise(a):
    dx, dy = X-sun_x, Y-sun_y
    d = np.hypot(dx, dy)
    phi = np.arctan2(dx, dy)
    rays = (.5+.5*np.cos(phi*26))**7+.38*(.5+.5*np.cos(61*phi))**5
    a += paint((255,118,69), .56*glow(sun_x,sun_y,70)+.51*np.exp(-d/75))
    a += paint((255,203,104), 1.17*np.exp(-d/25)+.33*rays*np.exp(-d/42))
    a += paint((255,247,205), 1.7*glow(sun_x,sun_y,22)+(d<14))
    a += paint((255,182,134), np.exp(-abs(dy)/1.4-abs(dx)/95)*1.1)
    return a


def asteroid(a, x, y, radius):
    # Height map in a tight local patch. Light only the sunward ridges.
    y += PAD
    half = math.ceil(radius*1.45)
    size = 2*half+1
    j, i = np.mgrid[-half:half+1,-half:half+1].astype(np.float32)/radius
    angle = R.random()*6.28
    u = i*math.cos(angle)+j*math.sin(angle)
    v = (j*math.cos(angle)-i*math.sin(angle))*R.uniform(1,1.66)
    bumps = sum((noise(4*2**k,size,size)-.5)*.8*.48**k for k in range(5))
    if 452 < x < 640 and 463 < y-PAD < 570:
        return  # Keep both silhouettes clear.
    height = 1-u*u-v*v+bumps
    mask = height>0
    z = np.sqrt(height.clip(0))+.39*bumps
    dy, dx = np.gradient(z*radius)
    norm = np.sqrt(1+dx**2+dy**2)
    phi = math.atan2(y-sun_y,x-sun_x)
    light = ((dx*math.cos(phi)+dy*math.sin(phi)-.36)/norm).clip(0)
    occlusion = (.62+bumps*.9).clip(.17,1)
    rim = np.exp(-abs(height)*6)
    ice = np.clip((x-140)/380,0,1)
    key = np.array([137,212,255])*(1-ice)+np.array([255,191,145])*ice
    c = paint((11,18,36), .7+occlusion*.8+dy.clip(-.4,.4))
    c += paint((43,76,108), (rim*.5+abs(dx/norm)*.6)*occlusion)
    c += paint(key, (light*.72+rim*.98)*light**.5*(occlusion+.35))
    dst = a[max(0,y-half):y+half+1,max(0,x-half):x+half+1]
    sub = np.s_[max(0,half-y):min(size,H-y+half),max(0,half-x):min(size,W-x+half)]
    dst[mask[sub]] = c[sub][mask[sub]]


def belt(a):
    for _ in range(1720):
        x = R.randrange(W)
        y = PAD + int(537-.235*x+R.gauss(0, 18+.024*x))
        if 0 <= y < H:
            a[y,x] *= R.uniform(.14,.81)
    for _ in range(178):
        x = R.randrange(W)
        asteroid(a, x, int(541-.25*x+R.gauss(0, 32+.035*x)), 1.1+R.random()**4*11)
    for x,y,r in [(31,498,20),(166,517,32),(225,480,21),(359,466,16),
                  (483,418,34),(621,386,27),(731,347,15),(776,318,27),
                  (56,584,49),(9,683,115),(281,639,14),(734,566,24),
                  (1276,501,113),(1132,569,24),(1206,597,13)]:
        asteroid(a, x, y, r)


def flight(a):
    # A twin-drive scout and its wingman, banking towards the ring gap.
    im = rgb(a)
    draw = ImageDraw.Draw(im)
    lights = np.zeros_like(a)

    def scout(x, y, scale):
        def point(u,v):
            return round(x+scale*(u*.96-v*.27)), PAD+round(y+scale*(u*.27+v*.96))

        def plate(color, *pairs):
            draw.polygon([point(*p) for p in pairs], color)

        for sign in (-1, 1):
            def wing(color, *pairs):
                plate(color, *((u*sign,v) for u,v in pairs))

            wing('#0b1226',(0,-6),(23,1),(57,21),(56,25),(11,19),(0,12))
            wing('#8f9eae',(5,-8),(23,-1),(57,21),(28,12),(6,7))
            wing('#d4c5a4',(6,-7),(23,-1),(57,21),(23,2))
            wing('#283549',(4,1),(57,21),(56,23),(24,17),(5,13))
            wing('#af4530',(36,9),(43,13),(43,19),(37,18))
            wing('#eee7c6',(36,8),(44,13),(43,14),(36,10))
            wing('#151a2a',(16,-3),(22,-3),(28,13),(26,21),(11,20),(9,14))
            wing('#657784',(12,5),(21,-12),(23,-12),(25,12),(19,18))
            wing('#f6d5aa',(12,5),(21,-12),(23,-12),(17,4))
            wing('#303442',(18,7),(23,-10),(24,12))
            wing('#bb5940',(17,-5),(21,-12),(23,-12),(23,-8))
            wing('#060f21',(9,10),(24,12),(23,21),(12,22),(8,19))
            wing('#7e848d',(11,10),(24,11),(24,13),(10,12))
            wing('#ff843e',(12,15),(21,15),(21,19),(12,19))
            wing('#fff4ab',(13,16),(20,16),(20,18),(13,18))
            tx, ty = point(sign*16,17)
            # Diverge slightly behind each nozzle. Decay the trails before the frame edge.
            ty -= PAD
            dy = (Y-ty)/scale
            dx = (X-tx)/scale+dy*(.44-sign*.048)
            fade = np.exp(-dy.clip(0)/48)*(dy>=0)
            tail = np.exp(-abs(dx)/(2.9+dy.clip(0)*.021))*fade
            lights[:] += paint((255,102,43),tail*1.6+glow(tx,ty,scale*11)*.65)
            lights[:] += paint((255,221,146),tail**3*1.75+glow(tx,ty,scale*4)*1.3)
            lx, ly = point(55*sign,21)
            lights[:] += paint((216,242,255),glow(lx,ly-PAD,scale*1.45))
        plate('#10182a',(0,-20),(13,-3),(10,16),(0,22),(-11,16),(-13,-3))
        plate('#e8d5b6',(0,-21),(12,-4),(8,6),(0,0),(-8,6),(-12,-4))
        plate('#516679',(0,-21),(4,-11),(0,1),(-7,10),(-11,-3))
        plate('#111928',(0,-17),(6,-6),(3,-1),(-5,0),(-5,-10))
        plate('#7fc5e1',(0,-16),(5,-7),(3,-8),(-3,-10))
        plate('#883625',(-6,3),(6,3),(4,16),(-5,16))
        plate('#646d74',(-5,4),(5,4),(3,13),(-4,13))
        plate('#22283a',(-4,7),(4,7),(2,12),(-3,12))

    scout(615, 486, .29)
    scout(520, 525, 1.01)
    return np.asarray(im)+lights


def vista():
    a = giant(sky())
    a *= 1-glow(sun_x,sun_y-67,152)[...,None]*.32
    a = sunrise(a)
    belt(a)
    a = flight(a)
    shade = (1-.65*np.clip((X-621)/224,0,1))*(1-.36*((Y+PAD)/H)**5)
    rgb(a*shade[...,None]).save(out/'pale-rings.webp', quality=92, method=6)


# Slab serifs, chamfered corners and counters on a 32-unit cap height.
letters = {
    'W': (41, [(0,0),(13,0),(13,5),(10,5),(13,22),(17,4),(24,4),(28,22),
               (31,5),(28,5),(28,0),(41,0),(41,5),(39,5),(33,32),(24,32),
               (20.5,19),(17,32),(8,32),(2,5),(0,5)]),
    'I': (14, [(0,0),(14,0),(14,5),(11,5),(11,27),(14,27),(14,32),
               (0,32),(0,27),(3,27),(3,5),(0,5)]),
    'L': (23, [(0,0),(14,0),(14,5),(11,5),(11,26),(17,26),(18,20),
               (23,20),(23,32),(0,32),(0,27),(3,27),(3,5),(0,5)]),
    'D': (27, [(0,0),(21,0),(27,6),(27,26),(21,32),(0,32),(0,27),
               (3,27),(3,5),(0,5)], [(11,6),(17,6),(19,8),(19,24),(17,26),(11,26)]),
    'S': (26, [(5,0),(26,0),(26,10),(19,10),(18,6),(10,6),(8,8),(8,11),
               (22,14),(26,18),(26,27),(21,32),(0,32),(0,22),(7,22),
               (8,26),(17,26),(18,25),(18,21),(4,18),(0,14),(0,5)]),
    'P': (26, [(0,0),(21,0),(26,5),(26,16),(21,21),(11,21),(11,27),(14,27),
               (14,32),(0,32),(0,27),(3,27),(3,5),(0,5)], [(11,6),(17,6),(18,7),(18,14),(17,15),(11,15)]),
    'A': (30, [(0,27),(2,27),(9,0),(21,0),(28,27),(30,27),(30,32),(17,32),
               (17,27),(20,27),(19,23),(11,23),(10,27),(13,27),(13,32),(0,32)],
              [(12.5,17),(15,7),(17.5,17)]),
    'C': (25, [(5,0),(25,0),(25,11),(18,11),(17,6),(10,6),(8,8),(8,24),(10,26),
               (17,26),(18,21),(25,21),(25,27),(20,32),(5,32),(0,27),(0,5)]),
    'E': (25, [(0,0),(25,0),(25,10),(19,10),(18,6),(11,6),(11,13),(20,13),(20,19),
               (11,19),(11,26),(18,26),(19,22),(25,22),(25,32),(0,32),(0,27),
               (3,27),(3,5),(0,5)]),
}


def wordmark():
    w, h = 620, 280
    im = Image.new('RGBA',(w,h))
    top = Image.new('L',im.size)
    base = Image.new('L',im.size)
    star = Image.new('L',im.size)

    def word(mask, text, x, y, scale):
        draw = ImageDraw.Draw(mask)
        for letter in text:
            width, *loops = letters[letter]
            for i, loop in enumerate(loops):
                draw.polygon([(round(x+u*scale),round(y+v*scale)) for u,v in loop], 255 if not i else 0)
            x += (width+2.25)*scale

    word(top, 'WILD', 27, 24, 2.2)
    word(top, 'WILD', 347, 24, 2.2)
    word(base, 'SPACE', 28, 107, 4)
    d = ImageDraw.Draw(star)
    d.polygon([(310,10),(317,45),(339,36),(327,55),(345,60),(327,65),
               (339,84),(317,75),(310,106),(303,75),(281,84),(293,65),
               (275,60),(293,55),(281,36),(303,45)],255)
    d.polygon([(310,43),(318,60),(310,77),(302,60)],0)
    # A thin, stepped pinstripe under the title.
    for sign in (-1,1):
        for j in range(3):
            u = 245-j*43
            d.polygon([(310+sign*x,254+6*j+y) for x,y in
                       [(25-j*6,0),(u,0),(u-10,3),(20-j*6,3)]],255)
    d.polygon([(310,248),(322,259),(310,271),(298,259)],255)
    yy, xx = np.mgrid[:h,:w]
    grit = rng.random((h,w))
    for mask,y,height,palette in [
            (top,24,70,[(255,255,248),(255,241,199),(241,225,182),(222,171,103)]),
            (base,107,128,[(255,246,170),(255,203,85),(246,156,48),(202,74,25)]),
            (star,15,85,[(255,252,174),(255,219,92),(255,175,47),(241,137,47)])]:
        outline = mask.filter(ImageFilter.MaxFilter(9))
        bevel = mask.filter(ImageFilter.MaxFilter(5))
        im.paste('#03091a', (0,9,w,h+9), outline)
        for j in range(7,-1,-1):
            im.paste('#190e1c',(0,j,w,h+j),outline)
            im.paste('#743222' if j else '#4c2016',(0,j,w,h+j),bevel)
        t = ((yy-y)/height+.028*(grit-.5)).clip(0,1)
        fill = np.stack([np.interp(t,[0,.47,.49,1],p) for p in zip(*palette)],axis=2)
        m = np.asarray(mask,dtype=float)/255
        edge = np.roll(m,3,0)-np.roll(m,-3,0)+.55*(np.roll(m,2,1)-np.roll(m,-2,1))
        fill -= paint((62,65,56),edge)
        fill += paint((9,10,12), (grit-.5)+(grit<.013)*-5)
        im.paste(rgb(fill), (0,0), mask)
    im.save(out/'wild-wild-space.webp', quality=95, exact=True, method=6)


if __name__ == '__main__':
    vista()
    wordmark()
