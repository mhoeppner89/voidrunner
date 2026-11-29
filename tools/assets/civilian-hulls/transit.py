"""Build the Hermod courier and Theia liner in Blender. Run with -- --review for render sheets."""
import json
import math
import struct
import random
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[3]
QA = ROOT / 'output/civilian-hulls/transit'
QA.mkdir(exist_ok=True, parents=True)
GRAY = ('#a5a8a5', '#a0a3a3', '#969c9d', '#b8b8ae', '#8e969a')
BONE, LIGHT, CHAR, FRAME, IRON = '#bdbdb1', '#cccac0', '#333b40', '#536066', '#737e80'
ORANGE, PALE, BLACK = '#bd7845', '#d7995e', '#272e34'
STEEL, GLASS, CABIN, DRIVE = range(4)
faces = {}
sockets = []
rng = random.Random(0)
name = ''
brush_scale = 1
materials = []


def lin(color):
    def channel(i):
        s = int(color[i:i + 2], 16) / 255
        return s / 12.92 if s <= .04045 else ((s + .055) / 1.055) ** 2.4
    return tuple(channel(i) for i in (1, 3, 5)) + (1,)


def init(model):
    global name, faces, sockets, brush_scale, materials
    name, faces, sockets = model, {}, []
    brush_scale = 2.2 if model == 'hermod' else 6
    rng.seed(103 if model == 'hermod' else 106)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    # A tile of baked, fine paint wear. Major panel divisions are modeled to follow the hull.
    seed = np.random.default_rng(73)
    size = 256
    coarse = seed.random((17,17))
    coarse[-1] = coarse[0]
    coarse[:,-1] = coarse[:,0]
    coords = np.arange(size) / 16
    across = np.array([np.interp(coords,np.arange(17),row) for row in coarse])
    worn = np.column_stack([np.interp(coords,np.arange(17),col) for col in across.T])
    texel = np.clip(.83+.12*worn+seed.normal(0,.025,(size,size)), .63, .98)
    for _ in range(470):
        x, y = seed.integers(0, size, size=2)
        span = seed.integers(2, 18)
        shade = seed.uniform(-.18, .075)
        for k in range(span):
            texel[(y + k // 7) % size, (x + k) % size] += shade * (1 - k / span)
    rgba = np.ones((size, size, 4), dtype=np.float32)
    rgba[:, :, :3] = np.clip(texel[:, :, None], 0, 1)
    img = bpy.data.images.new('Brushed ceramic coating', size, size)
    img.pixels.foreach_set(rgba.ravel())
    img.pack()
    materials = []
    for label, metal, rough, emission in [('Painted aerospace ceramic', .29, .55, 0),
                                           ('Smoked canopy laminate', .47, .16, 0),
                                           ('Habitation lights', .1, .38, .8),
                                           ('Drive throats and signal lamps', .28, .29, 1.3)]:
        mat = bpy.data.materials.new(label)
        mat.use_nodes = True
        mat.use_backface_culling = True
        nodes, links = mat.node_tree.nodes, mat.node_tree.links
        p = nodes.get('Principled BSDF')
        p.inputs['Roughness'].default_value = rough
        p.inputs['Metallic'].default_value = metal
        c = nodes.new('ShaderNodeVertexColor')
        c.layer_name = 'Paint'
        color = c.outputs['Color']
        if not materials:
            tex = nodes.new('ShaderNodeTexImage')
            tex.image = img
            mix = nodes.new('ShaderNodeMixRGB')
            mix.blend_type = 'MULTIPLY'
            mix.inputs[0].default_value = 1
            links.new(color, mix.inputs[1])
            links.new(tex.outputs['Color'], mix.inputs[2])
            color = mix.outputs[0]
        links.new(color, p.inputs['Base Color'])
        if emission:
            # Standard glTF emissiveFactor supplies nighttime readability independently of paint.
            p.inputs['Emission Color'].default_value = lin('#c38e55' if len(materials) == CABIN else '#87b4bd')
            p.inputs['Emission Strength'].default_value = emission
        materials.append(mat)


def face(group, points, tint, mat=STEEL):
    vs = list(map(Vector, points))
    if (vs[1] - vs[0]).cross(vs[-1] - vs[0]).length_squared < 1e-14:
        return
    faces.setdefault(group, []).append((vs, tint, mat))


def box(group, center, dims, tint, mat=STEEL):
    x, y, z = center
    a, b, c = (i / 2 for i in dims)
    v = [(x + i*a, y+j*b, z+k*c) for k in (-1, 1) for j in (-1, 1) for i in (-1, 1)]
    for idx in ((0,2,3,1),(4,5,7,6),(0,1,5,4),(1,3,7,5),(3,2,6,7),(2,0,4,6)):
        face(group, [v[n] for n in idx], tint, mat)


def prism(group, footprint, low, high, tint, lid=None):
    ring = [Vector((x, y, low)) for x,y in footprint]
    if sum(a.x*b.y - b.x*a.y for a,b in zip(ring,ring[1:]+ring[:1])) < 0:
        ring.reverse()
    upper = [Vector((p.x,p.y,high)) for p in ring]
    face(group, ring[::-1], tint)
    face(group, upper, lid or tint)
    for i in range(len(ring)):
        j = (i+1) % len(ring)
        face(group, (ring[i],ring[j],upper[j],upper[i]),tint)


def block(group, x,y,z, width,length,height, cut, tint, lid=None):
    a,b = width/2, length/2
    c = min(cut,a*.8,b*.8)
    corners = [(-a+c,-b),(a-c,-b),(a,-b+c),(a,b-c),(a-c,b),(-a+c,b),(-a,b-c),(-a,-b+c)]
    prism(group,[(x+i,y+j) for i,j in corners],z-height/2,z+height/2,tint,lid)


def rod(group, a,b, radius, tint, sides=8):
    a,b = Vector(a),Vector(b)
    n = (b-a).normalized()
    u = n.cross(Vector((0,0,1)) if abs(n.z)<.85 else Vector((0,1,0))).normalized()
    v = n.cross(u)
    rings = [[p+radius*(u*math.cos(i*2*math.pi/sides)+v*math.sin(i*2*math.pi/sides)) for i in range(sides)] for p in (a,b)]
    face(group,rings[0][::-1],tint)
    face(group,rings[1],tint)
    for i in range(sides):
        j=(i+1)%sides
        face(group,(rings[0][i],rings[0][j],rings[1][j],rings[1][i]),tint)


def ring(section, x=0, top=.66, base=.68):
    y, w, lo, hi = section
    h = hi-lo
    return [Vector((x+a*w, y, z)) for a,z in
            ((-top,hi),(top,hi),(1,hi-h*.25),(1,lo+h*.24),(base,lo),(-base,lo),(-1,lo+h*.24),(-1,hi-h*.25))]


def wall(g, stations, tint, x=0, top=.66, base=.68):
    rings = [ring(s,x,top,base) for s in stations]
    face(g,rings[0][::-1],tint)
    face(g,rings[-1],tint)
    for a,b in zip(rings,rings[1:]):
        for j in range(8):
            k=(j+1)%8
            face(g,(a[j],a[k],b[k]),tint)
            face(g,(a[j],b[k],b[j]),tint)
    return rings


def quad(a,b,j):
    k=(j+1)%8
    return a[j],a[k],b[k],b[j]


def patch(g, corners, u0,u1,v0,v1, depth, tint, mat=STEEL, bevel=0):
    a,b,c,d = corners
    n = (b-a).cross(d-a).normalized()
    def point(u,v):
        # Use the same two triangles as the pressure shell. Bilinear lifting over a twisted chine
        # can otherwise put a painted panel underneath the shell along one of its diagonals.
        if u>=v:
            return a*(1-u)+b*(u-v)+c*v+n*depth
        return a*(1-v)+c*u+d*(v-u)+n*depth
    uv=[(u0,v0),(u1,v0),(u1,v1),(u0,v1)]
    if bevel:
        du,dv=min(bevel/(b-a).length,(u1-u0)*.12),min(bevel/(d-a).length,(v1-v0)*.12)
        uv=[(u0+du,v0),(u1-du,v0),(u1,v0+dv),(u1,v1-dv),(u1-du,v1),(u0+du,v1),(u0,v1-dv),(u0,v0+dv)]
    polys=[uv]
    if abs((c-a).dot(n))>1e-5 and any(u>v for u,v in uv) and any(u<v for u,v in uv):
        polys=[]
        for side in (-1,1):
            clipped=[]
            for (u,v),(nu,nv) in zip(uv,uv[1:]+uv[:1]):
                sign0,sign1=side*(u-v),side*(nu-nv)
                if sign0>=0:
                    clipped.append((u,v))
                if sign0*sign1<0:
                    f=sign0/(sign0-sign1)
                    clipped.append((u+(nu-u)*f,v+(nv-v)*f))
            if len(clipped)>2:
                polys.append(clipped)
    for poly in polys:
        face(g,[point(u,v) for u,v in poly],tint,mat)


def plating(g, rings, tile, seam, palette=GRAY, split=True, surfaces=tuple(range(8))):
    for a,b in zip(rings,rings[1:]):
        distance=b[0].y-a[0].y
        rows=max(1,round(distance/tile))
        for j in surfaces:
            q=quad(a,b,j)
            cols=2 if split and j in (0,4) else 1
            for i in range(rows):
                for k in range(cols):
                    pad=min(.055,seam/max(.01,(q[1]-q[0]).length))
                    dv=min(.085,seam/distance)
                    patch(g,q,k/cols+pad,(k+1)/cols-pad,i/rows+dv,(i+1)/rows-dv,seam*.35,
                          rng.choice(palette),bevel=seam*1.8)
                    width=(q[1]-q[0]).length/cols
                    span=distance/rows
                    if j in (0,1,4,7) and width>seam*18 and span>seam*31:
                        # Selected plates have etched access seams, pairs of latch catches or a warning tab.
                        if rng.random()<.38:
                            u0,u1=(k+.15)/cols,(k+.82)/cols
                            v=(i+.81)/rows
                            patch(g,q,u0,u1,v,v+min(.017/rows,seam/span/rows),seam*.70,IRON)
                        if rng.random()<.23:
                            for f in (.19,.26):
                                u=(k+f)/cols
                                patch(g,q,u,u+.045/cols,(i+.14)/rows,(i+.17)/rows,seam*.82,FRAME)
                        if j!=4 and rng.random()<.072:
                            patch(g,q,(k+.72)/cols,(k+.91)/cols,(i+.12)/rows,(i+.17)/rows,
                                  seam*.84,ORANGE)


def socket(label, position, normal):
    sockets.append((label,position,Vector(normal)))


def engine_aperture(g, x,y,z, w,h, sign, glow, rotor=False):
    # Three concentric inset rings produce a visible throat at either end of the nacelle.
    k=.29
    outline=[(-1+k,1),(1-k,1),(1,1-k),(1,-1+k),(1-k,-1),(-1+k,-1),(-1,-1+k),(-1,1-k)]
    specs=[(1,0),(.86,.035),(.72,-.10),(.56,-.145)]
    rings=[[Vector((x+a*w*scale, y+sign*d*min(h,w), z+b*h*scale)) for a,b in outline] for scale,d in specs]
    skirt=[p+Vector((0,-sign*min(h,w)*.39,0)) for p in rings[0]]
    for j in range(8):
        k=(j+1)%8
        v=[skirt[j],skirt[k],rings[0][k],rings[0][j]]
        face(g,v if sign>0 else v[::-1],FRAME)
    for i,(a,b) in enumerate(zip(rings,rings[1:])):
        for j in range(8):
            l=(j+1)%8
            v=[a[j],b[j],b[l],a[l]]
            face(g,v if sign<0 else v[::-1],(IRON,CHAR,'#4e575b')[i])
    face(g,rings[-1][::-1] if sign<0 else rings[-1], '#638b95' if glow else BLACK, DRIVE if glow else STEEL)
    if rotor:
        # Nine stator vanes curl from the inlet wall to a compact capped fan bearing.
        center=Vector((x,y-sign*.074*min(w,h),z))
        outline=[]
        for i in range(9):
            a=i*math.tau/9
            blade=[]
            for da,r in ((.05,.19),(.04,.52),(.28,.50),(.55,.19)):
                blade.append(center+Vector((math.cos(a+da)*r*w,0,math.sin(a+da)*r*h)))
            face(g,blade[::-1] if sign>0 else blade,IRON)
            outline.append(center+Vector((math.cos(a)*.20*w,0,math.sin(a)*.20*h)))
        face(g,outline if sign<0 else outline[::-1],FRAME)
        return
    # Louver shadows sit in front of the recessed face.
    for i in (-.29,0,.29):
        box(g,(x,y-sign*.065*min(h,w),z+i*h),(w*.92,.045*min(w,h),h*.065),CHAR)


def fin(g, x, outline, half, tint, accents):
    left=[(x-half,y,z) for y,z in outline]
    right=[(x+half,y,z) for y,z in outline]
    # Ensure both broad fin faces point out.
    n=(Vector(right[1])-Vector(right[0])).cross(Vector(right[2])-Vector(right[0]))
    if n.x<0:
        right.reverse()
        left.reverse()
    face(g,right,tint)
    face(g,left[::-1],tint)
    for i in range(len(left)):
        j=(i+1)%len(left)
        face(g,[left[i],left[j],right[j],right[i]],FRAME)
    for side in (-1,1):
        for layer,(poly,col) in enumerate(accents):
            v=[(x+side*(half+.008+layer*.003),y,z) for y,z in poly]
            if (Vector(v[1])-Vector(v[0])).cross(Vector(v[2])-Vector(v[0])).x*side<0:
                v.reverse()
            face(g,v,col)


def top_panel(g,points,z,tint,mat=STEEL):
    p=[(x,y,z) for x,y in points]
    if sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(p,p[1:]+p[:1]))<0:
        p.reverse()
    face(g,p,tint,mat)


def stencil(group, text, origin, baseline, vertical, height, tint):
    # Filled vector type stays crisp in a close docking pass and costs one shared paint draw.
    curve=bpy.data.curves.new('Hull stencils','FONT')
    curve.body=text
    curve.align_x='CENTER'
    curve.align_y='CENTER'
    curve.size=height
    curve.resolution_u=2
    obj=bpy.data.objects.new('Stencil pattern',curve)
    bpy.context.collection.objects.link(obj)
    deps=bpy.context.evaluated_depsgraph_get()
    evaluated=obj.evaluated_get(deps)
    mesh=evaluated.to_mesh()
    mesh.calc_loop_triangles()
    base,u,v=map(Vector,(origin,baseline,vertical))
    for tri in mesh.loop_triangles:
        coords=[mesh.vertices[i].co for i in tri.vertices]
        face(group,[base+u*c.x+v*c.y for c in coords],tint)
    evaluated.to_mesh_clear()
    bpy.data.objects.remove(obj,do_unlink=True)
    bpy.data.curves.remove(curve)


def grille(g,x,y,z,w,l,n,tilt=0):
    block(g,x,y,z,w,l,.13*min(w,l),.11*min(w,l),CHAR)
    for k in range(n):
        off=l*(.075+.85*(k+.5)/n-.5)
        box(g,(x,y+off,z+.073*min(w,l)+tilt*off),(w*.82,l*.37/n,.062*min(w,l)),IRON)


def courier():
    hull=[(-7.95,.34,-.36,.04),(-7.1,.76,-.52,.4),(-5.2,1.04,-.69,.69),(-3,1.35,-.79,.90),
          (-.8,1.74,-.86,1.08),(1.6,1.84,-.89,1.08),(4.5,1.42,-.80,.99),(6.60,.87,-.52,.66),(7.28,.62,-.42,.48)]
    r=wall('01 | Pressure vessel',hull,FRAME)
    plating('02 | Hull plating',r,1.85,.020)
    for i in (3,4,5):
        for j in (1,7):
            patch('03 | Express flashes',quad(r[i],r[i+1],j),.48,.76,.025,.975,.022,ORANGE,bevel=.035)
    # Raised keel and low-mounted skids are practical close-coupling cues.
    keel=wall('04 | Baggage well',[(-5,.52,-.78,-.43),(-1.9,1.1,-1.24,-.58),(2,1.1,-1.24,-.63),(5.5,.56,-.72,-.38)],CHAR)
    plating('04 | Baggage well',keel,1.55,.024,(IRON,FRAME),False)
    block('05 | Belly parcel lift',0,.1,-1.27,1.69,2.7,.15,.16,BONE)
    block('05 | Belly parcel lift',0,.1,-1.358,1.40,2.39,.07,.13,FRAME)
    for yy in (-.88,-.43,.02,.47,.92):
        box('05 | Belly parcel lift',(0,yy,-1.4),(1.2,.035,.025),IRON)
    socket('socket_dock_1',(0,.1,-1.402),(0,0,-1))
    # The angled windscreen widens around both seats. Narrow chassis bands separate the panes.
    canopy=[(-6.98,.29,.14,.48),(-6.26,.53,.29,.90),(-4.76,.77,.49,1.38),
            (-3.38,.84,.64,1.52),(-2.65,.70,.76,1.49),(-2.33,.57,.85,1.18)]
    c=wall('06 | Flight deck canopy',canopy,FRAME,top=.64)
    for i,(a,b) in enumerate(zip(c,c[1:])):
        for j in (0,1,2,6,7):
            if i==4:
                patch('07 | Windscreen frame',quad(a,b,j),.03,.97,.035,.97,.02,BONE,bevel=.026)
            elif j==0:
                for u,v in ((.02,.486),(.514,.98)):
                    patch('07 | Windscreen glazing',quad(a,b,j),u,v,.025,.965,.023,
                          ('#526974','#425762','#374a56','#384c57')[i],GLASS,bevel=.04)
            else:
                patch('07 | Windscreen glazing',quad(a,b,j),.06,.94,.035,.965,.023,'#314752',GLASS,bevel=.035)
    # Each swept cranked wing passes through the engine bearer and broadens into a tip fairing.
    wing=[(1.08,-2.86),(2.45,-1.99),(4.73,-.39),(6.96,2.19),(7.62,4.32),(7.12,4.68),(5.04,3.76),(3.63,3.28),(1.16,4.68)]
    plate_sets=[
        ([(1.3,-2.58),(2.35,-1.88),(3.50,-1.04),(3.39,.16),(2.21,.03),(1.29,-.64)],BONE),
        ([(1.34,-.50),(2.20,.14),(3.34,.28),(3.63,2.87),(1.24,4.38)],GRAY[2]),
        ([(4.47,-.52),(4.96,.08),(6.66,2.20),(6.48,3.15),(5.05,2.64)],BONE),
        ([(5.05,2.77),(6.45,3.29),(7.10,4.47),(5.04,3.57)],GRAY[0]),
        ([(6.74,2.30),(7.00,2.71),(7.45,4.20),(7.15,4.42),(6.56,3.13)],GRAY[2]),
        ([(5.15,.64),(5.35,.92),(6.59,2.46),(6.48,2.67)],ORANGE)]
    for sign in (-1,1):
        mirror=lambda path:[(sign*x,y) for x,y in path]
        prism('08 | Cranked wing',mirror(wing),-.32,-.03,FRAME)
        for vertices,color in plate_sets:
            top_panel('09 | Wing skin',mirror(vertices),-.010 if color==ORANGE else -.020,color)
        for x1,y1,x2,y2 in ((1.3,-2.50,3.35,-1.00),(5.1,.40,6.86,2.5)):
            rod('09 | Wing edge',(sign*x1,y1,-.12),(sign*x2,y2,-.12),.045,BONE)
        # Cheek fairings carry the express parcels. Top access doors have positive closure bars.
        x=sign*1.72
        shoulder=wall('10 | Express lockers',[(-2.13,.26,.10,.51),(-1.45,.58,.04,1.01),(.25,.63,-.04,1.31),(2.82,.60,-.02,1.26),(4.18,.29,.03,.80)],FRAME,x)
        plating('10 | Express lockers',shoulder,1.15,.019,(BONE,GRAY[0],GRAY[1]),False)
        for sec in (1,2):
            for j in (1 if sign>0 else 7,):
                patch('10 | Express lockers',quad(shoulder[sec],shoulder[sec+1],j),.20,.75,.03,.965,.024,ORANGE)
        for yy in (.52,1.73,2.56):
            box('10 | Express lockers',(x,yy,1.307),(.54,.075,.052),FRAME)
        # The forward nacelle lips stand clear of the cowling ends.
        ex=sign*4.18
        pod=wall('11 | Twin powerplants',[(-2.25,.75,-.54,.65),(-1.86,.88,-.66,.83),(-.51,.93,-.70,.91),(2.04,.90,-.68,.90),(3.71,.72,-.55,.77),(4.46,.59,-.43,.60)],CHAR,ex)
        plating('12 | Removable engine cowls',pod,1.35,.020,(GRAY[0],GRAY[1],BONE,GRAY[2]),False)
        for j in (0,1,2,6,7):
            patch('12 | Removable engine cowls',quad(pod[1],pod[2],j),.025,.975,.03,.28,.029,ORANGE)
        # Extend beyond the base-cowling cap to physically recess the intake and exhaust.
        engine_aperture('13 | Compressor inlet',ex,-2.43,.055,.73,.56,-1,False,rotor=True)
        engine_aperture('14 | Drive nozzle',ex,4.62,.08,.54,.48,1,True)
        socket('socket_engine_1' if sign<0 else 'socket_engine_2',(ex,4.644,.08),(0,1,0))
        block('15 | Nacelle access',ex,.94,.936,.76,1.48,.07,.14,FRAME)
        for i in range(5):
            box('15 | Nacelle access',(ex,.50+i*.20,.986),(.57,.065,.055),IRON)
        # Hinged wing access panels and the leading wing registries flank the inlet housings.
        for k in range(4):
            top_panel('09 | Wing skin',mirror([(5.10+.15*k,2.93+.05*k),(5.19+.15*k,2.97+.05*k),
                       (5.34+.15*k,3.18+.05*k),(5.25+.15*k,3.15+.05*k)]),.003,FRAME)
        stencil('19 | Courier registries','H / 03',(sign*1.76,1.53,1.361),(0,1,0),(-1,0,0),.31,CHAR)
        for vertices,color in plate_sets[:5]:
            underside=mirror(vertices)
            pts=[(x,y,-.326) for x,y in underside]
            if sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(pts,pts[1:]+pts[:1]))>0:
                pts.reverse()
            face('09 | Wing skin',pts,IRON if color==BONE else GRAY[2])
        block('05 | Belly parcel lift',sign*.84,.1,-1.355,.124,1.70,.085,.045,FRAME)
        for yy in (-.62,.82):
            box('05 | Belly parcel lift',(sign*.84,yy,-1.404),(.09,.16,.024),PALE,CABIN)
        # Wingtip navigation lenses are embedded in short dielectric end caps.
        wx=sign*7.31
        pr=wall('16 | Navigation tip',[(3.48,.08,-.18,.08),(3.91,.20,-.24,.16),(4.62,.14,-.25,.15),(4.98,.07,-.17,.06)],IRON,wx)
        patch('16 | Navigation tip',quad(pr[1],pr[2],0),.06,.94,.2,.88,.01,PALE,CABIN)
    fin('17 | Single vertical stabilizer',0,[(3.73,.90),(4.71,1.51),(5.77,3.16),(6.32,3.31),(7.02,.64),(6.16,.66)],.115,GRAY[2],[
        ([(4.74,1.48),(5.85,3.03),(6.15,3.12),(6.41,2.01),(5.81,1.47)],GRAY[0]),
        ([(5.91,2.75),(6.16,3.09),(6.41,2.00),(6.20,1.75)],ORANGE),
        ([(5.95,1.23),(6.51,1.85),(6.77,.85),(6.25,.84)],IRON)])
    dorsal=wall('18 | Aft avionics spine',[(-2.54,.4,1.01,1.27),(-1.18,.49,1.0,1.52),(2.39,.45,1.0,1.56),(4.85,.31,.83,1.19),(6.96,.22,.57,.80)],CHAR)
    plating('18 | Aft avionics spine',dorsal,1,.017,(IRON,GRAY[1]),False)
    for i in range(8):
        box('18 | Aft avionics spine',(0,-.79+i*.31,1.555),(.44,.095,.075),FRAME)
    for sg in (-1,1):
        for k in range(3):
            q=quad(r[1],r[2],1 if sg>0 else 7)
            patch('19 | Courier registries',q,.22,.77,.11+k*.10,.16+k*.10,.033,FRAME)
        stencil('19 | Courier registries','03',(sg*.137,5.77,1.84),(0,sg,0),(0,0,1),.54,BONE)
    # Nose landing lights point forward and out, flush with each chine.
    for j in (1,7):
        patch('19 | Landing lamps',quad(r[0],r[1],j),.18,.86,.58,.92,.04,PALE,CABIN)


def belt(g, rings, vwidth, style, omit=()):
    """Inset ribbons interrupted by structural piers, with individual windows on their own surface."""
    for i,(a,b) in enumerate(zip(rings,rings[1:])):
        distance=b[0].y-a[0].y
        for j in (2,6):
            if (i,j) in omit:
                continue
            q=quad(a,b,j)
            u0,u1=vwidth
            if j==6:
                u0,u1=1-u1,1-u0
            intervals=[(.016,.984)]
            if g=='12 | Upper deck galleries':
                # These panoramic rooms are grouped by the fire doors and vertical service trunks.
                intervals={0:[(.04,.94)],1:[(.04,.94)],2:[(.09,.86)],3:[(.10,.54)],
                           4:[(.19,.49)],5:[(.12,.52)],6:[]}[i]
            elif style=='cabin' and distance>13:
                intervals=[(.028,.46),(.54,.967)]
            for left,right in intervals:
                patch(g,q,u0-.04,u1+.04,left,right,.08,FRAME,bevel=.22)
                patch(g,q,u0,u1,left+.004,right-.004,.10,BLACK,bevel=.16)
                count=max(1,round((right-left)*distance/(2.18 if style=='cabin' else 3.52)))
                for k in range(count):
                    gap=(.52 if style=='cabin' else .25)/distance
                    v0,v1=left+k*(right-left)/count+gap,left+(k+1)*(right-left)/count-gap
                    if v1<=v0:
                        continue
                    pad=(u1-u0)*(.17 if style=='cabin' else .09)
                    color=rng.choice(('#a49a85','#b29772','#d8bb8f','#d9b477','#baa179','#75868b'))
                    patch(g,q,u0+pad,u1-pad,v0,v1,.13,color,CABIN if color!='#75868b' else GLASS,bevel=.10)


def forward_lounge(g,r, color):
    # Panoramic windows continue from the sides across the raked front cap.
    a=r[0]
    lo=a[4].z+(a[0].z-a[4].z)*.36
    hi=a[4].z+(a[0].z-a[4].z)*.73
    w=max(p.x for p in a)*.91
    y=a[0].y
    corners=[Vector(p) for p in ((-w,y,lo),(w,y,lo),(w,y,hi),(-w,y,hi))]
    patch(g,corners,.01,.99,.01,.99,.08,CHAR,bevel=.32)
    for k in range(4):
        patch(g,corners,k/4+.017,(k+1)/4-.017,.15,.83,.12,color,CABIN,bevel=.17)


def side_door(g,x,y,z,rad,sign):
    # An octagonal mating ring bolts to a short, fixed pressure tunnel.
    ang=[(math.cos((i+.5)*math.pi/4),math.sin((i+.5)*math.pi/4)) for i in range(8)]
    rings=[[Vector((x+sign*forward,y+c*rad*scale,z+s*rad*scale)) for c,s in ang]
           for forward,scale in ((0,1.14),(.39,1.14),(.57,.94),(.57,.80),(.36,.73))]
    for i,(a,b) in enumerate(zip(rings,rings[1:])):
        for j in range(8):
            k=(j+1)%8
            v=[a[j],a[k],b[k],b[j]]
            face(g,v if sign>0 else v[::-1],(FRAME,IRON,BONE,CHAR)[i],CABIN if i==2 and j in (0,3,4,7) else STEEL)
    face(g,rings[-1] if sign>0 else rings[-1][::-1],GRAY[2])
    box(g,(x+sign*.397,y,z),(.06,.07,1.94*rad*.73),CHAR)


def liner():
    hull=[(-66,4.05,-3.4,.70),(-62.2,8.40,-5.07,1.88),(-54,11.45,-6.63,2.42),
          (-40,13.72,-7.16,2.56),(-12,14.25,-7.35,2.56),(12,13.71,-7.11,2.52),
          (34,12.73,-6.24,2.56),(52,11.49,-5.83,2.30),(62.9,8.20,-4.40,1.66),(65,6.90,-3.35,1.15)]
    r=wall('01 | Displacement hull',hull,FRAME,top=.79,base=.65)
    plating('02 | Shell plates',r,7.6,.105,(GRAY[0],GRAY[1],GRAY[2],IRON,BONE))
    # Lower accommodations sit inside the pressure hull. Forward observation galleries get a wider view.
    belt('03 | Lower cabin lights',r[:4],(.17,.70),'lounge')
    belt('03 | Lower cabin lights',r[3:8],(.17,.51),'cabin',omit=((2,6),(2,2)))
    forward_lounge('04 | Bow observation saloon',r,'#ceae7d')
    for i in range(1,8):
        for j in (1,7):
            patch('05 | Waist stripe',quad(r[i],r[i+1],j),.73,.89,.008,.992,.095,ORANGE)
    # The low rounded forecastle, stepped promenade and high aft bridge rise in separate tiers.
    deck=[(-59.6,2.76,1.21,3.64),(-56.5,6.49,1.30,5.06),(-47.6,9.23,1.59,6.22),
          (-32,10.82,1.99,6.57),(-10,11.18,2.05,6.57),(13,10.98,2.02,6.79),
          (36,10.37,1.94,6.77),(50,9.33,1.68,6.43),(58.4,6.12,1.36,5.25),(60.7,4.85,1.19,3.91)]
    d=wall('06 | Promenade deck',deck,CHAR,top=.86,base=.85)
    plating('07 | Promenade plating',d,8.7,.092,(BONE,GRAY[3],GRAY[0],GRAY[1]),False)
    belt('08 | Promenade galleries',d[:4],(.10,.90),'lounge')
    belt('08 | Promenade cabin row',d[3:8],(.19,.82),'cabin')
    forward_lounge('09 | Promenade bow glazing',d,'#d4b581')
    deck2=[(-45.4,2.0,5.78,7.38),(-41.8,4.48,5.81,9.22),(-31.1,7.06,5.94,10.23),
           (-10,7.86,6.11,10.36),(12,8.04,6.20,10.55),(34,7.62,6.12,10.38),
           (49,6.26,5.92,9.95),(55.3,3.45,5.59,8.28)]
    u=wall('10 | Upper accommodation deck',deck2,FRAME,top=.81,base=.84)
    plating('11 | Weather deck plates',u,7.8,.091,(BONE,GRAY[3],GRAY[0],GRAY[1]))
    belt('12 | Upper deck galleries',u,(.10,.87),'lounge')
    forward_lounge('12 | Upper deck galleries',u,'#d4b581')
    # A long skylight over the central stair and atrium is broken by substantial transverse glazing bars.
    sky=wall('13 | Promenade skylight',[(-30.8,1.5,10.13,10.53),(-29.2,2.03,10.14,10.78),
             (-6.2,2.03,10.24,10.90),(-4.8,1.43,10.26,10.48)],FRAME,top=.75)
    for k in range(12):
        q=quad(sky[1],sky[2],0)
        for u0,u1 in ((.04,.47),(.53,.96)):
            patch('13 | Promenade skylight',q,u0,u1,k/12+.006,(k+1)/12-.006,.044,'#66818a',GLASS,bevel=.07)
    for sg in (-1,1):
        for k in range(4):
            y=-24.8+k*5.6
            box('14 | Promenade paving',(sg*3.51,y,10.35+(y+32)*.006),(.53,4.8,.10),GRAY[2])
    # Transverse circulation plant interrupts the long roof. Two sunken intake banks sit between
    # high blast shields; their horizontal fins run out to the removable mechanical coaming.
    hvac=wall('30 | Atrium air exchangers',[(-4.1,2.29,10.27,10.67),(-2.71,3.27,10.26,11.30),
              (6.2,3.27,10.32,11.33),(7.47,2.5,10.35,10.72)],CHAR,top=.89)
    for sg in (-1,1):
        grille('30 | Atrium air exchangers',sg*1.35,1.82,11.38,2.16,6.56,9)
        box('30 | Atrium air exchangers',(sg*2.80,1.80,11.34),(.39,8.5,.29),GRAY[1])
    # Sheltered foredeck sensor/ranging platform has a two-leg base attached directly to the plating.
    block('31 | Foredeck antenna',0,-37.25,9.7,2.34,4.10,.77,.46,IRON)
    for xx in (-.61,.61):
        rod('31 | Foredeck antenna',(xx,-37.15,9.98),(xx,-37.26,11.20),.18,FRAME)
    block('31 | Foredeck antenna',0,-37.23,11.24,2.54,.98,.33,.22,BONE)
    rod('31 | Foredeck antenna',(0,-37.23,11.33),(0,-37.28,13.41),.085,IRON)
    bridge=[(13.3,2.7,10.22,11.06),(15.9,5.0,10.05,12.55),(20.1,6.08,10.20,13.91),
            (30.8,6.30,10.1,14.14),(36.7,5.77,10.04,13.70),(40.8,3.59,9.97,11.57)]
    b=wall('15 | Bridge and observation club',bridge,FRAME,top=.76,base=.84)
    plating('15 | Bridge and observation club',b,5.8,.091,(BONE,GRAY[3],GRAY[0]),False)
    belt('16 | Bridge glazing',b,(.12,.89),'lounge')
    forward_lounge('16 | Bridge glazing',b,'#d5b478')
    # A modest bridge roof has civilian communication scanners and two signal aerials.
    block('17 | Communications platform',0,27.4,14.30,6.10,8.79,.69,.8,GRAY[2],GRAY[0])
    block('17 | Communications platform',0,28.35,15.11,2.13,2.39,1.35,.39,FRAME)
    block('17 | Communications platform',0,28.35,16.01,7.55,2.08,.71,.56,IRON,BONE)
    rod('17 | Communications platform',(-1.65,30,14.27),(-1.65,30.23,18.35),.14,FRAME)
    rod('17 | Communications platform',(1.52,29.1,14.26),(1.52,29.22,17.22),.10,IRON)
    for sg in (-1,1):
        grille('32 | Aft heat rejection',sg*2.65,45.44,10.23,2.69,6.05,7)
    # Upright lifeboats nest in cantilevered saddles below the midship windows.
    for sg in (-1,1):
        # The express cabins overhang the lifeboat deck. Deep fairings and two ochre hoop frames
        # separate this accommodation from the continuous pressure-hull rows behind it.
        case=wall('33 | Midship cabin casings',[(-37.2,.52,-2.4,-.28),(-33.7,1.62,-2.91,1.03),
                  (-25.6,1.86,-3.02,1.23),(-8.3,1.86,-3.02,1.23),(.5,1.72,-2.90,1.12),
                  (5.6,1.17,-2.45,.61),(7.6,.58,-1.93,-.30)],FRAME,sg*14.29,top=.69,base=.75)
        plating('33 | Midship cabin casings',case,6.7,.07,(GRAY[0],GRAY[1],BONE,GRAY[2]),False)
        outer=2 if sg>0 else 6
        for i in (1,2,3):
            a,b=case[i],case[i+1]
            sight=quad(a,b,outer)
            patch('33 | Midship cabin casings',sight,.11,.91,.04,.965,.075,CHAR,bevel=.17)
            count=round((b[0].y-a[0].y)/1.94)
            for k in range(count):
                patch('33 | Midship cabin casings',sight,.23,.81,.07+.88*k/count,.07+.88*(k+.75)/count,
                      .10,rng.choice(('#ba9c75','#d0b38b','#c5b39e')),CABIN,bevel=.08)
        for i in (1,3):
            for j in (0,1,2,6,7):
                patch('33 | Midship cabin casings',quad(case[i],case[i+1],j),.014,.986,.036,.17,.125,ORANGE)
        for i in range(6):
            y=-31+i*6.04
            x=sg*(13.68+.32*math.sin((i+1)*math.pi/7))
            for dy in (-1.25,1.25):
                block('18 | Lifeboat launch cradles',x,y+dy,-4.88,3.22,.46,.53,.14,CHAR)
            bx=x+sg*1.63
            boat=wall('19 | Twelve lifeboats',[(y-2.36,.44,-4.46,-3.69),(y-1.76,.98,-4.78,-3.13),
                         (y+1.74,.98,-4.78,-3.13),(y+2.36,.50,-4.45,-3.68)],CHAR,bx,top=.7)
            plating('19 | Twelve lifeboats',boat,5.1,.037,(ORANGE,PALE),False)
            patch('19 | Twelve lifeboats',quad(boat[1],boat[2],0),.29,.71,.12,.37,.06,GRAY[3],bevel=.08)
            # The release arms loop under the capsules and leave the roofs visible.
            for dy in (-1.20,1.20):
                rod('18 | Lifeboat launch cradles',(x+sg*2.12,y+dy,-4.90),(x+sg*2.27,y+dy,-3.79),.13,FRAME)
    # One recessed passenger arrival berth. The collar is inside a lighted, open-sided canopy.
    for sg in (-1,1):
        x=sg*15.02
        pr=[(12.4,10.8),(15.7,10.8),(17.7,13.4),(17.7,29.4),(15.4,32.8),(12.3,32.8)]
        prism('20 | Transfer gallery',[(sg*a,z) for a,z in pr],-4.55,-3.68,FRAME,IRON)
        prism('20 | Transfer gallery',[(sg*a,z) for a,z in pr],1.00,1.94,GRAY[2],BONE)
        for y in (12.5,31.1):
            block('20 | Transfer gallery',x,y,-1.36,4.85,2.71,5.17,.72,FRAME)
            box('20 | Transfer gallery',(sg*17.47,y,-1.36),(.15,.60,3.37),ORANGE)
        box('21 | Embarkation airlock',(sg*13.83,21.9,-1.39),(1.35,16.6,4.6),CHAR)
        side_door('21 | Embarkation airlock',sg*14.51,21.9,-1.29,1.61,sg)
        for y in (15.8,17.4,26.4,28.0):
            box('21 | Embarkation airlock',(sg*14.62,y,.11),(.20,.76,.20),PALE,CABIN)
        for off in (-1.08,1.08):
            box('21 | Embarkation airlock',(sg*15.11,21.9+off,-.24),(.12,.24,.24),PALE,CABIN)
        for i in range(7):
            box('22 | Tender guides',(sg*16.38,15.27+i*2.19,-3.64),(1.85,.14,.055),PALE)
        # On the roof the berth marking reads from the approaching tender's nose.
        stencil('22 | Tender guides','PORT  01' if sg<0 else 'PORT  02',
                (sg*15.30,21.78,1.973),(0,-sg,0),(sg,0,0),1.40,CHAR)
        stencil('22 | Tender guides','01' if sg<0 else '02',(sg*17.52,12.49,-1.16),(0,sg,0),(0,0,1),1.43,BONE)
        # The molded docking gasket meets the approaching tender at its outermost flat lip.
        socket('socket_dock_1' if sg<0 else 'socket_dock_2',(sg*15.08,21.9,-1.29),(sg,0,0))
    # Outboard engine rooms form short, canted-looking rear cheeks, separated by a visible waist.
    for sg in (-1,1):
        x=sg*12.4
        base=wall('23 | Casement pylons',[(32.4,1.0,-.07,1.1),(36,2.32,-2.46,2.61),
                  (52.1,3.03,-2.18,2.56),(57.7,1.82,-1.42,1.96)],CHAR,x)
        plating('23 | Casement pylons',base,6,.09,(IRON,GRAY[2]),False)
        x=sg*15.49
        pod=wall('24 | Outboard drives',[(33.3,2.14,-1.84,2.68),(36.22,2.48,-2.48,3.40),
                 (41.0,3.18,-3.14,4.15),(53.2,3.04,-3.06,4.04),(60.9,2.58,-2.73,3.58),(63.5,2.26,-2.26,3.04)],CHAR,x)
        plating('24 | Outboard drives',pod,4.4,.082,(GRAY[0],GRAY[1],BONE),False)
        for j in (0,1,2,6,7):
            patch('24 | Outboard drives',quad(pod[2],pod[3],j),.025,.975,.18,.35,.085,ORANGE)
        engine_aperture('25 | Heat exchanger scoops',x,33.04,.42,2.12,2.19,-1,False)
        engine_aperture('25 | Outboard drive throats',x,64.11,.39,2.21,2.49,1,True)
        socket('socket_engine_1' if sg<0 else 'socket_engine_2',(x,64.195,.39),(0,1,0))
        for j in (0,1,7):
            patch('24 | Outboard drives',quad(pod[3],pod[4],j),.14,.86,.18,.72,.089,FRAME,bevel=.21)
            for k in range(5):
                patch('24 | Outboard drives',quad(pod[3],pod[4],j),.19,.81,.21+k*.095,.25+k*.095,.121,IRON)
        # Compact lower fins break up the stern silhouette and shield the drive umbilicals.
        fin('26 | Drive guard skegs',x,[(47,-2.79),(53,-4.12),(58.8,-7.20),(61.1,-7.20),(58.6,-2.44)],.36,GRAY[2],[
            ([(53.6,-4.17),(54.6,-4.51),(59.37,-6.82),(58.60,-6.82)],ORANGE)])
    # Main-engine bells project from the transom, independent of the outboard drives.
    for sg in (-1,1):
        x=sg*3.86
        p=wall('27 | Main drive housings',[(58,2.30,-3.21,1.69),(62.3,2.83,-3.91,1.98),(65.54,2.46,-3.51,1.62)],CHAR,x)
        plating('27 | Main drive housings',p,2.8,.068,(IRON,GRAY[2]),False)
        engine_aperture('28 | Main drive throats',x,65.914,-.95,2.34,2.36,1,True)
        socket('socket_engine_3' if sg<0 else 'socket_engine_4',(x,65.997,-.95),(0,1,0))
    # Lower keel has access plates, long service rails and flush side thruster gratings.
    belly=wall('29 | Keel machinery',[(-48,2.72,-7.26,-5.80),(-32,5.75,-8.62,-6.30),
                (15,5.55,-8.80,-6.44),(40,4.55,-7.78,-5.49),(52,2.73,-6.71,-4.88)],CHAR)
    plating('29 | Keel machinery',belly,6,.10,(IRON,GRAY[2],GRAY[0]))
    for yy in (-26,-13,0,13):
        block('29 | Keel machinery',0,yy,-8.75,2.20,5.46,.37,.43,FRAME)
    for sg in (-1,1):
        for i in range(2):
            x=sg*(2.4+i*.91)
            rod('29 | Keel machinery',(x,-30,-8.49),(x,13,-8.70),.13,IRON)


def make_mesh(label, data, y_scale, center, finish=None):
    verts, indexes, tints, slots = [], [], [], []
    cache = {}
    for poly,color,mat in data:
        indices=[]
        for p in poly:
            v=(p.x,p.y*y_scale-center.y,p.z-center.z)
            key=tuple(round(i,6) for i in v)
            if key not in cache:
                cache[key]=len(verts)
                verts.append(v)
            indices.append(cache[key])
        if len(set(indices))<3:
            continue
        indexes.append(indices)
        tints.append(lin(color))
        slots.append(mat)
    mesh=bpy.data.meshes.new(label)
    mesh.from_pydata(verts,[],indexes)
    mesh.update()
    obj=bpy.data.objects.new(label,mesh)
    bpy.context.collection.objects.link(obj)
    for mat in materials if finish is None else [materials[finish]]:
        mesh.materials.append(mat)
    paint=mesh.color_attributes.new(name='Paint',type='BYTE_COLOR',domain='CORNER')
    uv=mesh.uv_layers.new(name='Brush direction')
    for poly,tint,slot in zip(mesh.polygons,tints,slots):
        poly.material_index=slot if finish is None else 0
        dominant=max(range(3), key=lambda i:abs(poly.normal[i]))
        axes=((1,2),(0,2),(0,1))[dominant]
        for loop in poly.loop_indices:
            paint.data[loop].color=tint
            p=mesh.vertices[mesh.loops[loop].vertex_index].co
            uv.data[loop].uv=(p[axes[0]]/brush_scale,p[axes[1]]/brush_scale)
    return obj


def pack_paint(path):
    # Blender writes linear vertex colours as uint16 even though our authored colours start at
    # eight bits. Core glTF's normalized RGBA8 keeps paint within half a linear colour step.
    data=path.read_bytes()
    json_length=struct.unpack_from('<I',data,12)[0]
    doc=json.loads(data[20:20+json_length])
    buffer=data[28+json_length:]
    packed=bytearray()
    paint={}
    for mesh in doc['meshes']:
        for prim in mesh['primitives']:
            acc=doc['accessors'][prim['attributes']['COLOR_0']]
            if acc['componentType']==5123:
                paint[acc['bufferView']]=acc
    for idx,view in enumerate(doc['bufferViews']):
        offset=view.get('byteOffset',0)
        part=buffer[offset:offset+view['byteLength']]
        if idx in paint:
            acc=paint[idx]
            assert acc['type']=='VEC4' and not acc.get('byteOffset') and 'byteStride' not in view
            part=np.rint(np.frombuffer(part,dtype='<u2')/257.).astype('u1').tobytes()
            acc['componentType']=5121
        view.update(byteOffset=len(packed),byteLength=len(part))
        packed.extend(part)
        packed.extend(bytes((-len(packed))%4))
    doc['buffers'][0]['byteLength']=len(packed)
    desc=json.dumps(doc,separators=(',',':')).encode()
    desc+=b' '*((-len(desc))%4)
    path.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(desc)+len(packed),len(desc),b'JSON')+
                     desc+struct.pack('<I4s',len(packed),b'BIN\0')+packed)


def build(model, length, geometry=None, review_dir=None, z_datum=None):
    family = model.split('-')[0]
    init(family)
    (geometry or (courier if family == 'hermod' else liner))()
    points=[v for polys in faces.values() for vs,_,_ in polys for v in vs]
    mins=Vector([min(p[k] for p in points) for k in range(3)])
    maxs=Vector([max(p[k] for p in points) for k in range(3)])
    scale=length/(maxs.y-mins.y)
    center=(mins+maxs)*.5
    if z_datum is not None:
        center.z=z_datum
    center.y*=scale
    pieces=[make_mesh(label,polys,scale,center) for label,polys in faces.items()]
    for label,position,normal in sockets:
        p=Vector(position)
        p.y=p.y*scale-center.y
        p.z-=center.z
        obj=bpy.data.objects.new(label,None)
        bpy.context.collection.objects.link(obj)
        obj.location=p
        obj.rotation_mode='QUATERNION'
        obj.rotation_quaternion=normal.to_track_quat('-Z','Y')
        obj.empty_display_type='ARROWS'
        obj.empty_display_size=length*.014
    scene=bpy.context.scene
    scene.unit_settings.system='METRIC'
    bpy.context.preferences.filepaths.save_version=0
    author=ROOT / 'authoring/models' / model
    author.mkdir(exist_ok=True,parents=True)
    # Store a clean multi-part editable asset. The only destructive join happens in the export copy.
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.wm.save_as_mainfile(filepath=str(author / f'{model}.blend'),compress=True)
    for obj in pieces:
        bpy.data.objects.remove(obj,do_unlink=True)
    # Keep one mesh per finish. Current Blender exporters can replace other materials' vertex
    # colours with white when separate shader graphs share one mesh.
    for finish,mat in enumerate(materials):
        mesh_faces=[f for group in faces.values() for f in group if f[2]==finish]
        make_mesh(f'{model.title()} - {mat.name}',mesh_faces,scale,center,finish)
    from mathutils import Matrix
    turn=Matrix.Rotation(math.pi,4,'Z')
    for obj in bpy.context.scene.objects:
        if obj.type=='MESH':
            obj.data.transform(turn)
    for label,_,normal in sockets:
        obj=bpy.data.objects[label]
        obj.location=turn @ obj.location
        # Blender +Y maps to glTF -Z in the socket's local frame after basis conversion.
        obj.rotation_quaternion=(turn.to_3x3() @ normal).to_track_quat('Y','Z')
    out=ROOT/'assets/models/ships'/f'{model}.glb'
    bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',export_texcoords=True,
                              export_normals=True,export_tangents=False,export_vertex_color='ACTIVE',
                              export_all_vertex_colors=False,export_animations=False,export_yup=True,
                              export_extras=bool(materials[GLASS].get('voidGlassCanopy')),
                              export_cameras=False,export_lights=False)
    pack_paint(out)
    if '--review' in sys.argv:
        render_views(out,model,length,review_dir)


def render_views(path,model,length,review_dir=None):
    # Review the shipped GLB with fresh material and geometry imports.
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path))
    sc=bpy.context.scene
    sc.render.engine='CYCLES'
    sc.cycles.samples=12
    sc.cycles.use_denoising=True
    sc.render.resolution_x=920
    sc.render.resolution_y=660
    sc.render.resolution_percentage=100
    sc.world=bpy.data.worlds.new('Review background')
    sc.world.use_nodes=True
    bg=sc.world.node_tree.nodes.get('Background')
    bg.inputs[0].default_value=(.12,.16,.20,1)
    bg.inputs[1].default_value=.28
    sc.view_settings.view_transform='AgX'
    sc.view_settings.look='AgX - Medium High Contrast'
    def light(position,radius,energy,color):
        data=bpy.data.lights.new('Softbox','AREA')
        data.energy=energy*length**2
        data.shape='DISK'
        data.size=radius*length
        data.color=color
        obj=bpy.data.objects.new('Softbox',data)
        sc.collection.objects.link(obj)
        obj.location=Vector(position)*length
        obj.rotation_euler=(-obj.location).to_track_quat('-Z','Y').to_euler()
    light((-.55,.68,1.21),.51,9,(1,.92,.84))
    light((.6,-.30,.65),.47,5,(.83,.91,1))
    light((.56,.68,-.06),.65,1.75,(.78,.85,1))
    cam=bpy.data.cameras.new('Review camera')
    obj=bpy.data.objects.new('Review camera',cam)
    sc.collection.objects.link(obj)
    sc.camera=obj
    cam.type='ORTHO'
    cam.clip_end=length*5
    for label,direction in [('bow',(-.91,1.0,.70)),('stern',(-.86,-1.14,.51)),('belly',(.91,-.68,-.63))]:
        obj.location=Vector(direction).normalized()*length*2.15
        obj.rotation_euler=(-obj.location).to_track_quat('-Z','Y').to_euler()
        cam.ortho_scale=length*(1.18 if model.startswith('hermod') or model=='theia-alpha' else .96)
        sc.render.filepath=str((review_dir or QA)/f'{model}-{label}.png')
        bpy.ops.render.render(write_still=True)


if __name__=='__main__':
    requested=[key for key in ('hermod','theia') if key in sys.argv]
    for ship in requested or ['hermod','theia']:
        build(ship,16 if ship=='hermod' else 132)
