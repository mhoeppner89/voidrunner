"""Ship finishes for two capitals, three industrial ships and a dispatch courier.

Run from the repo root:
    python3 tools/assets/finish-fleet.py [--check] [models-root]

Juno: the armour sheets tiled every 64 m with four-metre plates, so an 1,800
unit carrier mipped down to blank slabs. Its hull now spans 256 m a tile, close
to the texel scale of Mars, and the two sheets carry a shared plan of armour
strakes, frame trenches, service hatches and louvres. The plan mirrors about
the keel line, so port and starboard match. Turret UVs keep their own scale.

Tacita: the underside was one flat clay colour without UVs. It gets a planar
unwrap and a small repeating keel sheet in the same draw.

Positions, normals, indices, nodes, material slots and draw counts are left
alone. Everything is seeded and repeat runs are byte-identical. The .ao header
is re-stamped because contact shadows depend on geometry only.
"""
from functools import partial
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import random
import struct
import sys

import numpy as np
from PIL import Image, ImageDraw

# Launch bay mouths on Juno: forward, main and aft, by model X.
BAYS = ((-.442, -.328), (-.099, .209), (.524, .69))
HAZARD = (176, 742, 144, 12)  # ivory sheet only: x, y, width, height
HULL_SCALE = .25  # Power of two, so rescaling float32 UVs loses nothing.


def read_glb(path):
    data = path.read_bytes()
    end = 20 + struct.unpack_from('<I', data, 12)[0]
    scene, binary = json.loads(data[20:end]), data[end+8:]
    return scene, [bytearray(binary[v.get('byteOffset', 0):v.get('byteOffset', 0)+v['byteLength']])
                   for v in scene['bufferViews']]


def glb_bytes(scene, parts):
    binary = bytearray()
    for view, data in zip(scene['bufferViews'], parts, strict=True):
        view.update(byteOffset=len(binary), byteLength=len(data))
        binary += data + bytes(-len(data) % 4)
    scene['buffers'][0]['byteLength'] = len(binary)
    meta = json.dumps(scene, separators=(',', ':'), ensure_ascii=False).encode()
    meta += b' ' * (-len(meta) % 4)
    return (struct.pack('<4sIIII', b'glTF', 2, 28+len(meta)+len(binary), len(meta), 0x4e4f534a)
            + meta + struct.pack('<I4s', len(binary), b'BIN\0') + binary)


def png(pixels):
    buffer = BytesIO()
    Image.fromarray(np.clip(np.rint(pixels), 0, 255).astype(np.uint8)).save(buffer, 'PNG', optimize=True)
    return bytearray(buffer.getvalue())


def floats(scene, parts, index, width):
    accessor = scene['accessors'][index]
    view = scene['bufferViews'][accessor['bufferView']]
    stride = view.get('byteStride', 4*width)
    return np.ndarray((accessor['count'], width), '<f4', parts[accessor['bufferView']],
                      accessor.get('byteOffset', 0), (stride, 4))


class Sheet:
    """Two paint colours and one height map drawn from the same plan."""

    def __init__(self, size, half):
        self.tone = np.zeros((half, size))       # steps on the paint ramp
        self.kind = np.zeros((half, size), int)  # 0 paint, 1 recess, 2 steel, 3 brass, 4 contrast
        self.high = np.zeros((half, size))       # height in texels
        self.soot = np.zeros((half, size))
        self.gloss = np.zeros((half, size))
        self.half, self.size = half, size

    def box(self, x, y, w, h, tone=None, kind=None, high=None):
        area = slice(max(y, 0), max(min(y+h, self.half), 0)), slice(max(x, 0), max(min(x+w, self.size), 0))
        for field, value in ((self.tone, tone), (self.kind, kind), (self.high, high)):
            if value is not None:
                field[area] = value

    def bevel(self, x, y, w, h, light=1.5, dark=-1.5):
        area = slice(y, y+h), slice(x, x+w)
        t = self.tone[area]
        t[:2] += light
        t[:, :2] += light
        t[-2:] += dark
        t[:, -2:] += dark

    def groove(self, x, y, w, h):
        """Inset outline of a flush hatch."""
        t = self.tone[y:y+h, x:x+w].copy()
        k = self.kind[y:y+h, x:x+w].copy()
        self.box(x, y, w, h, tone=-4, kind=0, high=-.8)
        self.tone[y+2:y+h-2, x+2:x+w-2] = t[2:-2, 2:-2] + .4
        self.kind[y+2:y+h-2, x+2:x+w-2] = k[2:-2, 2:-2]
        self.high[y+2:y+h-2, x+2:x+w-2] = 0
        self.tone[y+2:y+3, x+2:x+w-2] += 1.4


def louvre(s, x, y, w, h, soot=None):
    s.box(x, y, w, h, kind=1, tone=-1, high=-1.5)
    # Exhaust soot trails aft, breaking up as it thins.
    if soot:
        for i in range(8, h-8, 4):
            run = soot.randrange(24, 88)
            for n in range(0, run, 4):
                cx, cy = x+w+16+n, y+i
                if cx < s.size-8 and n < run*(.35+.65*soot.random()):
                    s.soot[cy:cy+4, cx:cx+4] = -1.6*(1-n/run)-.4
    for row in range(y+4, y+h-5, 8):
        s.box(x+4, row, w-8, 4, kind=2, tone=0, high=-.4)
        s.box(x+4, row, w-8, 1, kind=2, tone=2)


def carrier_plan():
    """1024 texels are 256 m. Rows count outward from the keel line."""
    size, half = 1024, 512
    rng, wear, s = random.Random(718), random.Random(29), Sheet(size, half)
    edges = [0, 48, 120, 208, 304, 392, 464, 512]
    for row, (top, bottom) in enumerate(zip(edges, edges[1:])):
        x, height, bay = 0, bottom-top, None
        while x < size:
            frame = (x//512+1)*512  # plates never cross a frame trench
            if bay != frame:
                # One paint batch per strake and frame keeps big areas together.
                bay, batch = frame, rng.choice((-1.5, -.6, 0, .6, 1.4))
            w = rng.choice((96, 128, 160, 192, 256))
            if frame-x-w < 80:
                w = frame-x
            arrow = row == 4 and x == 512
            tone = batch+rng.choice((-.6, 0, 0, .5))
            s.box(x, top, w, height, tone=tone)
            s.gloss[top:bottom, x:x+w] = rng.choice((-6, 0, 0, 5))
            roll = 1 if arrow else rng.random()
            service = roll < .11 and w <= 160
            if service:
                s.box(x, top, w, height, kind=2, tone=0)
            s.bevel(x+1, top+1, w-3, height-3)
            for area in ((x, top, w, 1), (x, bottom-2, w, 2), (x, top, 1, height), (x+w-2, top, 2, height)):
                s.box(*area, tone=-5, kind=0, high=-1.2)
            for bx in (x+7, x+w-9):
                for by in (top+7, bottom-9):
                    s.box(bx, by, 2, 2, tone=-4)
            if height >= 64:
                if service:
                    louvre(s, x+14, top+16, w-28, height-32, wear)
                elif roll < .30:
                    s.groove(x+14, top+14, min(w-28, 68), height-28)
                    s.box(x+22, bottom-24, 12, 4, kind=1, tone=0, high=-1)
                elif roll < .52:  # stepped sub-plates
                    cut, step = w//2 & ~7, height//2
                    lift = rng.choice((-1.1, .9))
                    for i in range(1, step):
                        edge = x+cut+max(0, i-step+18)  # clipped corner
                        s.tone[top+i, edge+2:x+w-3] += lift
                        s.box(edge, top+i, 2, 1, tone=-4, high=-.8)
                    s.box(x+cut+18, top+step, w-cut-20, 2, tone=-4, high=-.8)
                elif roll < .62:
                    for bar in range(3):
                        s.box(x+18, top+20+bar*8, 26, 4, kind=1, tone=0, high=-1)
                elif roll < .67:
                    for bar in range(3):
                        s.box(x+w-42, bottom-34+bar*8, 24, 4, kind=3, tone=0)
                elif roll < .75:
                    s.box(x+w-34, top+14, 20, 4, kind=4, tone=0)
                    s.box(x+w-34, top+22, 20, 4, kind=4, tone=0)
                elif arrow:  # Points at the bow, which lies at low U on either beam.
                    for n in range(3):
                        for i in range(24):
                            s.box(x+24+n*18+abs(i-12), top+24+i, 8, 1, kind=3, tone=0)
            # Older plates have flaked at the corners and along the lower lip.
            for _ in range(wear.choice((0, 3, 5, 9))):
                cx = wear.choice((x+3, x+w-12, wear.randrange(x+4, x+w-12)))
                cy = wear.choice((top+2, bottom-6))
                for _ in range(wear.randrange(2, 7)):
                    dx, dy = wear.randrange(0, 10, 2), wear.randrange(0, 6, 2)
                    s.tone[min(cy+dy, bottom-4):cy+dy+2, cx+dx:cx+dx+2] += wear.choice((-2.2, -1.6, 1.4))
            # Paint is thinnest on the plate edges, in short runs.
            for _ in range(2):
                cx, long = rng.randrange(x+6, x+w-16), rng.randrange(4, 14)
                cy = rng.choice((top+1, bottom-4))
                s.box(cx, cy, long, 2, kind=2, tone=2)
            x += w
    # Service trenches run the length of the hull. Frame trenches cross them.
    for d in (120, 392):
        s.box(0, d-6, size, 12, kind=1, tone=0, high=-2)
        s.box(0, d-1, size, 3, kind=2, tone=-2, high=-1)
        for x in range(16, size, 64):
            s.box(x, d-6, 8, 12, kind=2, tone=-1, high=-.6)
        s.box(0, d-8, size, 2, tone=2.5, kind=0)
        s.box(0, d+6, size, 2, tone=2.5, kind=0)
    s.tone += np.where(s.kind == 0, s.soot, 0)
    for x in (0, 512):
        for a, w in ((x, 5), ((x-5) % size, 5)):
            s.box(a, 0, w, half, kind=1, tone=0, high=-2)
    return s


def mirrored(field):
    # The keel line is V = .25. Reflect there and again half a tile away.
    return np.roll(np.concatenate((field[::-1], field)), 256-512, axis=0)


def ramp(base, tone, contrast):
    return np.asarray(base)[None, None] * (1 + contrast*tone[..., None])


def colour(tone, kind, paint, contrast, opposite, steel):
    result = ramp(paint, tone, contrast)
    for index, base, step in ((1, (15, 21, 31), .08), (2, steel, .055),
                              (3, (190, 139, 53), .05), (4, opposite, .04)):
        result = np.where((kind == index)[..., None], ramp(base, tone, step), result)
    return result


def normals(high, strength):
    # Wrap at the edges, matching the sampler. glTF green points up the image.
    dx = (np.roll(high, -1, 1)-np.roll(high, 1, 1))*strength
    dy = (np.roll(high, -1, 0)-np.roll(high, 1, 0))*strength
    n = np.stack((-dx, dy, np.ones_like(dx)), -1)
    return 128+127*n/np.linalg.norm(n, axis=-1, keepdims=True)*(1, 1, 1)


def image_named(scene, name):
    return next(i for i in scene['images'] if i['name'] == name)


def mark_bays(p, uv):
    """Wrap the hazard strip around the sills and lintels of the launch bays."""
    x0, y0, w, h = HAZARD
    for near, far in BAYS:
        bay = ((p[:, 0] > near-.002) & (p[:, 0] < far+.002) & (np.abs(p[:, 2]) > .2)
               & (p[:, 1] < -.01) & (p[:, 1] > -.21))
        middle = (p[bay, 1].min()+p[bay, 1].max())/2
        for side in (p[:, 2] < 0, p[:, 2] > 0):
            for beam in (p[:, 1] < middle, p[:, 1] > middle):
                lip = bay & side & beam
                q = p[lip]
                wrap = np.abs(q[:, 2])+q[:, 1]
                wrap = (wrap-wrap.min())/np.ptp(wrap)
                uv[lip, 0] = (x0+2+(q[:, 0]-near)*450)/1024
                uv[lip, 1] = (y0+2+wrap*(h-4))/1024


def finish_carrier(scene, parts):
    s = carrier_plan()
    tone, kind, high, gloss = map(mirrored, (s.tone, s.kind, s.high, s.gloss))
    rough = np.select([kind == 1, kind == 2, kind == 3], [205, 112, 150], 148+gloss)
    metal = np.select([kind == 1, kind == 2], [60, 190], 100)
    block = lambda a: a.reshape(256, 4, 256, 4).mean((1, 3))
    orm = np.stack((np.full((256, 256), 255), block(rough), block(metal)), -1)
    maps = {
        'carrier-scale-ivory-color-1024': colour(tone, kind, (170, 179, 182), .045, (27, 49, 88), (104, 115, 126)),
        'carrier-scale-navy-color-1024': colour(tone, kind, (23, 45, 78), .14, (158, 168, 173), (56, 71, 94)),
        'carrier-scale-normal-1024': normals(high, .28),
        'carrier-scale-orm-256': orm,
    }
    x, y, w, h = HAZARD
    rows, columns = np.mgrid[:h, :w]
    maps['carrier-scale-ivory-color-1024'][y:y+h, x:x+w] = np.where(
        ((rows+columns) % 16 < 8)[..., None], (196, 143, 52), (15, 21, 31))
    for name, pixels in maps.items():
        parts[image_named(scene, name)['bufferView']] = png(pixels)
    extras = scene['asset'].setdefault('extras', {})
    factor = HULL_SCALE/extras.get('hullUvScale', 1)
    extras['hullUvScale'] = HULL_SCALE
    armour = {i for i, m in enumerate(scene['materials']) if m['name'].startswith('Carrier scale')}
    hull = next(m for m in scene['meshes'] if m['name'].startswith('Continuous carrier pressure shell'))
    for primitive in hull['primitives']:
        if primitive['material'] in armour:
            uv = floats(scene, parts, primitive['attributes']['TEXCOORD_0'], 2)
            uv *= np.float32(factor)
            if 'ivory' in scene['materials'][primitive['material']]['name']:
                mark_bays(floats(scene, parts, primitive['attributes']['POSITION'], 3), uv)


def keel_plan():
    size, half = 256, 128
    rng, s = random.Random(41), Sheet(size, half)
    for top, bottom in ((0, 20), (20, 72), (72, 128)):
        x, height = 0, bottom-top
        while x < size:
            w = rng.choice((48, 64, 80))
            if size-x-w < 40:
                w = size-x
            s.box(x, top, w, height, tone=rng.choice((-1.5, -.7, 0, 0, .8, 1.5)))
            s.bevel(x+1, top+1, w-2, height-2)
            s.box(x, top, w, 1, tone=-5)
            s.box(x, top, 1, height, tone=-5)
            for bx in (x+5, x+w-6):
                for by in (top+5, bottom-6):
                    s.box(bx, by, 1, 1, tone=4)
            roll = rng.random()
            if height > 30 and roll < .34:
                s.groove(x+10, top+11, w-20, height-22)
            elif height > 30 and roll < .56:
                louvre(s, x+10, top+12, w-20, height-24)
            elif height > 30 and roll < .8:
                for bar in range(3):
                    s.box(x+w-20, bottom-20+bar*4, 11, 2, kind=3, tone=0)
            x += w
    return s


def finish_picket(scene, parts):
    material = next(i for i, m in enumerate(scene['materials']) if m['name'] == 'Lower hull clay')
    s = keel_plan()
    field = lambda f: np.concatenate((f[::-1], f))
    pixels = png(colour(field(s.tone), field(s.kind), (22, 42, 82), .09, (150, 160, 168), (58, 69, 87)))
    name = 'picket-keel-256'
    known = next((i for i in scene['images'] if i['name'] == name), None)
    if known:
        parts[known['bufferView']] = pixels
        return
    scene['images'].append({'bufferView': len(parts), 'mimeType': 'image/png', 'name': name})
    scene['bufferViews'].append({'buffer': 0, 'byteLength': len(pixels)})
    parts.append(pixels)
    scene['textures'].append({'sampler': 0, 'source': len(scene['images'])-1})
    pbr = scene['materials'][material]['pbrMetallicRoughness']
    pbr['baseColorFactor'] = [1, 1, 1, 1]
    pbr['baseColorTexture'] = {'index': len(scene['textures'])-1}
    for mesh in scene['meshes']:
        for primitive in mesh['primitives']:
            if primitive['material'] != material:
                continue
            a = primitive['attributes']
            p, n = floats(scene, parts, a['POSITION'], 3), floats(scene, parts, a['NORMAL'], 3)
            # A single projection from below keeps the plates continuous over
            # the chine. Steep sides add height so they do not smear.
            girth = np.abs(p[:, 0]) + np.maximum(0, p[:, 1]-p[:, 1].min())*.8
            uv = np.stack((p[:, 2]/22, .5+np.where(p[:, 0] < 0, -1, 1)*girth/22), -1).astype('<f4')
            a['TEXCOORD_0'] = len(scene['accessors'])
            scene['accessors'].append({'bufferView': len(parts), 'componentType': 5126, 'count': len(uv), 'type': 'VEC2'})
            scene['bufferViews'].append({'buffer': 0, 'byteLength': uv.nbytes, 'target': 34962})
            parts.append(bytearray(uv.tobytes()))


# Three workboats use one 6 x 6 paint sheet. Reserve the unused swatches
# for a repair crew's blue, the tug's petrol coat and the miner's oxide.
PETROL, OXIDE, BLUE, IVORY = 9, 25, 33, 34


def yard_paint(scene, parts):
    image = next(im for im in scene['images'] if im['name'] == 'paint')
    view = image['bufferView']
    plate = Image.open(BytesIO(parts[view])).convert('RGB')
    if plate.size != (512, 512):
        raise ValueError('Unexpected industrial atlas dimensions')
    for tile, hue in [(PETROL, (36, 98, 102)), (OXIDE, (187, 63, 26)),
                      (BLUE, (41, 79, 136)), (IVORY, (213, 209, 181))]:
        size = plate.width / 6
        x, y = round(tile%6*size), round(tile//6*size)
        # Match the pressed seam of the standard yard plates and leave a lip
        # of solid paint around the outside to protect smaller mip levels.
        swatch = np.asarray(plate.crop((0, 0, 85, 85)), dtype=float)
        finish = np.array(hue) * (.24 + .76*swatch/np.array([130,137,139]))
        t = Image.fromarray(np.uint8(np.clip(finish, 0, 255)))
        d = ImageDraw.Draw(t)
        shadow = tuple(int(c*.39) for c in hue)
        d.line([(6,55),(16,55),(21,60),(21,80)], fill=shadow)
        d.rectangle((10,11,24,16), outline=shadow)
        d.line((11,12,22,12), fill=(201,179,128))
        for i in range(3):
            d.line((63,62+i*4,74,62+i*4), fill=shadow, width=2)
        plate.paste(t,(x,y))
    parts[view] = png(plate)
    image['mimeType'] = 'image/png'


def face_centres(scene, parts, primitive, positions):
    # The yard unwrap splits the vertices of each flat face at its border.
    # Treat a whole panel as one piece, including both halves of a diagonal.
    idx = scene['accessors'][primitive['indices']]
    tris = np.frombuffer(parts[idx['bufferView']], {5123:'<u2',5125:'<u4'}[idx['componentType']],
                         idx['count'], idx.get('byteOffset', 0)).reshape(-1, 3)
    roots = np.arange(len(positions))
    while True:
        old = roots.copy()
        np.minimum.at(roots, tris, roots[tris].min(1)[:,None])
        roots = roots[roots]
        if np.array_equal(old, roots):
            break
    _, groups = np.unique(roots, return_inverse=True)
    return np.array([np.bincount(groups, x) / np.bincount(groups) for x in positions.T]).T[groups]


def finish_yard(scene, parts, hull):
    if scene['asset'].get('extras', {}).get('yardCoat'):
        return
    prim = scene['meshes'][0]['primitives'][0]
    pos = floats(scene, parts, prim['attributes']['POSITION'], 3)
    uv = floats(scene, parts, prim['attributes']['TEXCOORD_0'], 2)
    cell = np.floor(uv*6).astype(int)
    tile = cell[:,0] + cell[:,1]*6
    if np.isin(tile, [PETROL, OXIDE, BLUE, IVORY]).any():
        raise ValueError('The yard finish needs four unused tiles')
    next_tile = tile.copy()
    x, y, z = face_centres(scene, parts, prim, pos).T
    x = abs(x)
    if hull == 'dvergr':
        # Oxide on the borer girder, replaceable ivory guards around the
        # refinery and high-visibility yellow on the moving cutter forks.
        next_tile[tile==0] = np.where(z[tile==0]<7, OXIDE, IVORY)
        next_tile[(tile==2)&(x>5)&(z<2)] = OXIDE
        next_tile[(tile==21)&(z<-10)] = 15
        next_tile[(tile==4)&(z<-8)] = 15
        next_tile[(tile==5)&(z<-14)] = 4
        next_tile[(tile==1)|(tile==15)] = IVORY
        next_tile[(tile==4)&(z>3)] = OXIDE
    if hull == 'khepri':
        # The recovery arms read as one mechanism. Leave the steel teeth,
        # winch, hydraulic pistons and black rubber shoes unpainted.
        next_tile[tile==0] = PETROL
        next_tile[(tile==2)&(z>-6)] = PETROL
        next_tile[(tile==0)&(z>-6)&(z<1)&(y>1)] = IVORY
        arm = (z<-6)&(x>5)
        next_tile[arm & np.isin(tile,[0,2,21])] = 15
        next_tile[arm & (z<-16) & (tile==0)] = 14
        next_tile[(tile==4)&(z>0)] = 15
        next_tile[(tile==3)|(tile==15)] = IVORY
    if hull == 'daedalus':
        # Service blue and ceramic shoulder plates bracket the two open
        # workshops. Orange covers identify hatches and lifting points.
        next_tile[tile==0] = BLUE
        next_tile[(tile==0)&(z<-21)&(x<5)] = 4
        next_tile[(tile==0)&(z>-12)&(z<7)] = IVORY
        next_tile[(tile==2)&(x>6)&(y>-.5)] = BLUE
        next_tile[(tile==1)|(tile==15)] = IVORY
        next_tile[(tile==3)&(y<0)] = 4
    next_cell = np.column_stack((next_tile%6, next_tile//6))
    uv[:] += (next_cell-cell)/6
    yard_paint(scene, parts)
    scene['asset'].setdefault('extras',{})['yardCoat'] = 1


def finish_courier(scene, parts):
    if scene['asset'].get('extras', {}).get('dispatchCoat'):
        return
    # Hermod has a single ceramic grain texture, with paint stored as
    # linear vertex colours. Only the enamel mesh needs a new livery.
    prim = next(m for m in scene['meshes'] if 'Painted aerospace ceramic' in m['name'])['primitives'][0]
    acc = scene['accessors'][prim['attributes']['COLOR_0']]
    paint = np.frombuffer(parts[acc['bufferView']], 'uint8').reshape(-1,4)
    pos = floats(scene, parts, prim['attributes']['POSITION'], 3)
    x,y,z = face_centres(scene, parts, prim, pos).T
    x = abs(x)
    r,g,_ = paint[:,:3].T.copy()
    body = (r>=69)&(g>=78)
    ivory, signal, midnight = (195,183,148), (207,43,9), (7,27,51)
    paint[body,:3] = ivory
    paint[body & (y<-.95),:3] = (47,59,68)
    paint[body & (x>2.65),:3] = midnight
    paint[body & (x>2.7)&(x<5.2)&(z>-.5)&(z<3.8),:3] = (10,57,79)
    paint[body & (x>5.3),:3] = signal
    paint[body & (x>6.8),:3] = ivory
    paint[body & (z>4.7)&(y>.45),:3] = midnight
    paint[body & (z>5.8)&(y>1.3),:3] = signal
    paint[(r==130)&(g==48),:3] = (237,53,8)
    paint[(r==22)&(z<-2.35)&(x<1)&(y>-.68),:3] = (111,51,13)
    scene['asset'].setdefault('extras',{})['dispatchCoat'] = 1


FINISHES = {'capital/concord-carrier': finish_carrier, 'capital/picket': finish_picket,
            'ships/hermod': finish_courier,
            **{'ships/'+name: partial(finish_yard, hull=name) for name in ('dvergr', 'khepri', 'daedalus')}}



def main():
    arguments = [a for a in sys.argv[1:] if a != '--check']
    root = Path(arguments[0] if arguments else 'assets/models')
    stale = False
    for name, finish in FINISHES.items():
        path = root/(name+'.glb')
        shadow = path.with_suffix('.ao')
        before = path.read_bytes()
        bake = shadow.read_bytes()
        if bake[:32] != sha256(before).digest():
            raise ValueError(f'Stale contact shadows for {name}. Bake them before finishing the paint.')
        scene, parts = read_glb(path)
        finish(scene, parts)
        after = glb_bytes(scene, parts)
        if '--check' in sys.argv:
            stale |= after != before
        elif after != before:
            path.write_bytes(after)
            shadow.write_bytes(sha256(after).digest()+bake[32:])
        print(name, len(before), '->', len(after), sha256(after).hexdigest())
    return stale


if __name__ == '__main__':
    sys.exit(main())
