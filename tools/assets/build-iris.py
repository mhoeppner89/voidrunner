"""Iris survey interceptor. Author in flight coordinates (nose -Z), two draw calls.
Run from repo root with Python, Pillow and numpy. Re-bake contact shadows,
the paint masks, colliders, HUD profile and sortie portrait after geometry edits.
"""
from pathlib import Path
import io
import json
import math
import random
import struct
import numpy as np
from PIL import Image, ImageDraw

out = Path('assets/models/ships/iris.glb')
rng = random.Random(1729)
# Each row contains eight 128 px panels. Only the first three are coated.
ivory, red, blue, alloy, carbon, grille, flame, glass = range(8)
colors = ['#d7c8ac','#c4492e','#566781','#8c9aaa','#303849','#263143','#ffe19d','#2b6489']
atlas = Image.new('RGB',(1024,1024))
light = Image.new('RGB',atlas.size)
for row, color in enumerate(colors):
    for col in range(8):
        tile = Image.new('RGB',(128,128),color)
        pen = ImageDraw.Draw(tile)
        if row == flame:
            # Warm exhaust, small navigation lights and cockpit instruments.
            tint = ['#ffc576','#fff7cd','#ff4926','#6ed2ff'][col%4]
            pen.rectangle((0,0,127,127),tint)
            light.paste(tint,(col*128,row*128,col*128+128,row*128+128))
        elif row == glass:
            for j in range(128):
                i = int(95*(1-j/128)**2+15)
                pen.line((0,j,127,j),(i//2,i,35+int(i*1.35)))
            pen.polygon([(0,14),(103,22),(77,26),(0,21)],'#5d9bb9')
            pen.line((3,8,121,13),'#8ed0e2',2)
        elif row == grille:
            for j in range(5,124,10):
                pen.rectangle((6,j,121,j+6),'#0c1422')
                pen.line((8,j+7,120,j+7),'#87909a')
        else:
            d = tuple(int(c*.36) for c in tile.getpixel((0,0)))
            hi = tuple(min(255,int(c*1.12)+12) for c in tile.getpixel((0,0)))
            pen.rectangle((2,2,125,125),outline=d,width=5)
            pen.line((8,119,8,8,119,8),hi,2)
            for x in (9,118):
                for y in (9,118):
                    pen.rectangle((x,y,x+1,y+1),d)
            if col%4!=0:
                x = [0,34,81,62][col%4]
                pen.line((x,3,x,53,x+12,65,x+12,125),d,4)
                pen.line((x+1,4,x+1,52,x+13,64,x+13,124),hi)
                pen.rectangle((11,72,24,85),outline=d,width=2)
                pen.rectangle((15,76,20,78),d)
            if col in (3,6):
                for j in range(5):
                    pen.rectangle((83,20+j*4,111,21+j*4),'#262c39')
                pen.rectangle((92,44,111,46),'#e79844')
            if col in (1,5,7):
                for j in range(4):
                    pen.rectangle((17,102+j*3,17+rng.randint(9,24),102+j*3),d)
            for _ in range(53):
                x,y = rng.randrange(3,124),rng.randrange(3,124)
                pen.line((x,y,x+rng.randrange(1,5),y),rng.choice((d,hi,hi)))
            if row == ivory and col == 0:
                # The inboard wing has a darker walkway, a removable panel and
                # a row of thermal vents. U runs aft, V runs towards the tip.
                pen.polygon([(6,6),(123,6),(123,36),(83,36),(68,22),(6,22)],'#ae9e89')
                pen.line((6,22,68,22,83,36,123,36),'#493e3a',3)
                for x in range(84,118,6):
                    pen.line((x,13,x+3,28),'#263143',4)
                pen.rectangle((39,50,73,92),fill='#bbaa94',outline='#5e5654',width=3)
                pen.rectangle((44,57,51,70),'#343848')
                pen.rectangle((44,73,51,85),'#ba492b')
                pen.line((96,37,96,79,106,89,106,124),d,3)
                for y in range(101,114,5):
                    pen.line((14,y,28,y),d,3)
            if row == ivory and col == 4:
                pen.polygon([(12,124),(25,124),(25,45),(12,26)],'#495261')
                pen.line((93,6,93,78,106,91,106,123),d,4)
        atlas.paste(tile,(col*128,row*128))
# The full hull is one indexed primitive, with separate glazed pressure canopy.
parts = [([],[],[],[]) for _ in range(2)]


def face(points, row, normal_hint, tile=None):
    p = np.array(points,float)
    n = np.cross(p[1]-p[0],p[2]-p[0])
    n /= np.linalg.norm(n)
    flip = np.dot(n,normal_hint)<0
    if flip:
        n = -n
    pos,norm,uv,idx = parts[int(row==glass)]
    base = len(pos)
    pos.extend(p)
    norm.extend([n]*len(p))
    if tile is None:
        tile = rng.randrange(8)
    for u,v in [(0,0),(1,0),(1,1),(0,1)][:len(p)]:
        uv.append(((tile*128+3+122*u)/1024,(row*128+3+122*v)/1024))
    for k in range(1,len(p)-1):
        idx.extend((base,base+k+1,base+k) if flip else (base,base+k,base+k+1))


def loft(sections, coats, ends=None, tiles=None):
    """Connect convex cross sections, retaining the hard chine at each corner."""
    a = np.array(sections)
    centers = a.mean(axis=1)
    for j,(left,right) in enumerate(zip(a,a[1:])):
        coat = coats[j] if isinstance(coats,list) else coats
        for i in range(len(left)):
            k = (i+1)%len(left)
            hint = (left[i]+left[k])*.5-centers[j]
            face([left[i],left[k],right[k],right[i]],coat[i] if isinstance(coat,tuple) else coat,hint,
                 0 if coat==glass else tiles.get((j,i)) if tiles else None)
    if ends:
        for i,k,paint in [(0,1,ends[0]),(-1,-2,ends[1])]:
            for j in range(len(a[i])):
                face([centers[i],a[i,j],a[i,(j+1)%len(a[i])]],paint,centers[i]-centers[k],0)


def spine(x,rows,paints,caps=(carbon,carbon)):
    # z, height of centre, half beam, half height
    loop = [(-.62,1),(.62,1),(1,.48),(1,-.53),(.60,-1),(-.60,-1),(-1,-.53),(-1,.48)]
    loft([[(x+dx*w,y+dy*h,z) for dx,dy in loop] for z,y,w,h in rows],paints,caps)


def block(x,y,z,w,h,d,row,cap=None):
    loft([[(x+a*w,y+b*h,z+c*d) for a,b in [(-1,1),(1,1),(1,-1),(-1,-1)]] for c in [-1,1]],
         row,(row,cap if cap is not None else row))


def plate(x,y,z,w,h,row,tile=0):
    face([(x-w,y-h,z),(x+w,y-h,z),(x+w,y+h,z),(x-w,y+h,z)],row,(0,0,1),tile)


# Raised spine, chin launch tube and the Mercury pressure capsule.
shell = (ivory,ivory,blue,alloy,carbon,alloy,blue,ivory)
spine(0,[(-5.4,-.14,.11,.11),(-4.65,-.12,.34,.25),(-3.1,-.04,.68,.44),
         (-1.6,.02,.94,.64),(-.45,0,1.15,.73),(1.6,0,1.21,.68),
         (3.15,-.02,.93,.59),(4.85,-.06,.58,.41)],
      [carbon,ivory,shell,shell,shell,blue,red])
spine(0,[(-3.28,-.48,.21,.17),(-2.6,-.49,.31,.24),(.22,-.46,.32,.27)],alloy)
spine(0,[(-3.21,.29,.26,.12),(-2,.57,.60,.36),(-.83,.64,.65,.48),(-.25,.68,.58,.32)],
      [glass,glass,glass])
for z,y,w,h in [(-2,.57,.625,.375),(-.84,.64,.675,.49)]:
    spine(0,[(z-.045,y,w,h),(z+.045,y,w,h)],carbon,None)
spine(0,[(-.27,.68,.60,.36),(.49,.57,.66,.37),(2.2,.43,.54,.27),(3.8,.29,.38,.19)],
      [ivory,red,blue])
block(0,.74,1.48,.236,.043,.66,grille)
for j in range(3):
    block(0,.635-j*.035,2.38+j*.25,.31,.046,.065,alloy)
plate(0,-.055,4.858,.26,.135,grille)

# The outer panels start at the engine fairings. Keep the planform and
# measure the 20-degree anhedral at the wing centreline, on either side.
def wing_height(span):
    return -.14 - (span - 2.34) * math.tan(math.radians(20))


for side in [-1,1]:
    def wing(x,front,back,y,h):
        return [(side*x,y+a*h,b) for a,b in [(0,front),(1,front+.16),(.72,back-.08),(-.5,back),(-1,front+.19)]]

    # Long delta panels, rusty victory bands, dark trailing flaps and pin lights.
    panels = [(2.34,-.9,3.95,.25),(3.91,1.05,4.32,.17),(4.73,2.07,4.51,.135),
              (5.91,3.55,4.79,.1),(6.13,3.86,4.82,.08)]
    loft([wing(.74,-2.14,3.8,-.04,.42)] + [wing(x,f,b,wing_height(x),h) for x,f,b,h in panels],
         [(alloy,ivory,carbon,blue,carbon),(alloy,ivory,carbon,ivory,blue),
          (ivory,red,carbon,red,blue),(alloy,ivory,carbon,blue,carbon),blue],(blue,carbon),
         tiles={(1,1):0, (2,1):4, (3,1):4})
    loft([wing(2.43,3.35,4.17,wing_height(2.43)+.096,.12),
          wing(3.85,3.91,4.54,wing_height(3.85)+.066,.085)],blue,(carbon,carbon))
    block(side*6.11,wing_height(6.11)+.01,4.37,.065,.09,.16,flame)
    # Forward induction fairings and boxed twin exhausts.
    x=side*1.76
    spine(x,[(-1.04,-.075,.46,.39),(-.54,-.045,.62,.52),(.53,.04,.68,.63),
             (1.7,.04,.69,.65),(3.39,.03,.69,.60),(4.2,-.01,.61,.52)],
          [blue,ivory,blue,ivory,carbon],(grille,carbon))
    spine(x,[(4.12,-.01,.57,.49),(4.62,-.01,.63,.50),(5.09,0,.54,.414)],
          [alloy,carbon],(carbon,carbon))
    plate(x,0,5.095,.395,.224,red)
    plate(x,0,5.102,.356,.165,flame)
    plate(x,0,5.108,.28,.083,flame,1)
    for dz in [4.42,4.65,4.84]:
        w=.665-(dz-4.42)*.22
        spine(x,[(dz,0,w,w*.79),(dz+.082,0,w,w*.79)],blue,None)
    block(x,.69,.96,.29,.029,.44,grille)
    # Cant the stabilisers outboard. Red caps are visible from aft.
    def fin(y,x,z1,z2,w):
        return [(side*(x+k*w),y,z) for k,z in [(-1,z1),(1,z1),(1,z2),(-1,z2)]]
    loft([fin(.38,1.8,1.03,4.26,.19),fin(1.7,2.16,2.7,4.32,.095),
          fin(2.16,2.28,3.3,4.36,.062)],[(ivory,blue,carbon,ivory),red],(carbon,red))
    # Paired slim rail guns with dark bores.
    x=side*2.7
    spine(x,[(-1.08,-.29,.145,.16),(-.18,-.265,.23,.25),(1.7,-.23,.20,.19)],blue)
    for z1,z2,r,c in [(-2.36,-1.03,.095,carbon),(-2.4,-2.17,.13,alloy),(-1.47,-1.14,.14,red)]:
        spine(x,[(z1,-.29,r,r),(z2,-.29,r,r)],c)
    block(side*.83,.51,.45,.105,.055,.51,blue)
    block(side*.83,.58,.37,.056,.02,.14,flame)
    block(side*.86,.52,1.66,.125,.043,.40,grille)

# Two PBR materials share the same atlas. A black emission map masks all metal.
binary=bytearray()
views=[]
accessors=[]


def view(data):
    while len(binary)%4:
        binary.append(0)
    views.append(dict(buffer=0,byteOffset=len(binary),byteLength=len(data)))
    binary.extend(data)
    return len(views)-1


def accessor(values,kind):
    index=kind=='SCALAR'
    a=np.asarray(values,dtype='<u2' if index else '<f4')
    assert np.isfinite(a).all()
    meta=dict(bufferView=view(a.tobytes()),componentType=5123 if index else 5126,count=len(a),type=kind)
    if kind=='VEC3':
        meta.update(min=a.min(axis=0).tolist(),max=a.max(axis=0).tolist())
    accessors.append(meta)
    return len(accessors)-1


prims=[]
for m,(pos,norm,uv,idx) in enumerate(parts):
    attrs=dict(POSITION=accessor(pos,'VEC3'),NORMAL=accessor(norm,'VEC3'),TEXCOORD_0=accessor(uv,'VEC2'))
    prims.append(dict(attributes=attrs,indices=accessor(idx,'SCALAR'),material=m))
images=[]
for im in [atlas,light]:
    stream=io.BytesIO()
    im.save(stream,format='PNG',optimize=True)
    images.append(dict(bufferView=view(stream.getvalue()),mimeType='image/png'))
materials=[
    dict(name='Iris survey plates',pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),
         metallicFactor=.26,roughnessFactor=.62),emissiveTexture=dict(index=1),emissiveFactor=[1,.72,.44]),
    dict(name='Iris canopy glass',pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),
         metallicFactor=.49,roughnessFactor=.18))]
while len(binary)%4:
    binary.append(0)
doc=dict(asset=dict(version='2.0',generator='Iris shipworks'),scene=0,scenes=[dict(nodes=[0])],
         nodes=[dict(name='Iris',mesh=0)],meshes=[dict(primitives=prims)],buffers=[dict(byteLength=len(binary))],
         bufferViews=views,accessors=accessors,images=images,textures=[dict(source=i) for i in range(2)],materials=materials)
meta=json.dumps(doc,separators=(',',':')).encode()
meta+=b' '*(-len(meta)%4)
out.write_bytes(struct.pack('<4sIIII',b'glTF',2,28+len(meta)+len(binary),len(meta),0x4e4f534a)+meta+
                struct.pack('<II',len(binary),0x004e4942)+binary)
print(out, out.stat().st_size, 'bytes', sum(len(p[3])//3 for p in parts), 'triangles')
