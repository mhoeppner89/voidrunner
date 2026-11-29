"""Working apparatus and occupied districts for Nacre and the Acheron ports.

All coordinates use the original source frame (Z up). Moving hardware is parked in
a fixed pose so the flight collider and the visible equipment agree.
"""
import math
import numpy as np
from mathutils import Vector
import station_builder as B


def remove_family(*names):
    for part in list(B.parts):
        if part.name.startswith(names):
            B.parts.remove(part)
            B.bpy.data.objects.remove(part, do_unlink=True)


def finish(palette):
    for key, color in palette.items():
        B.COLORS[key] = color
        mat = B.M[key]
        mat.diffuse_color = (*color, 1)
        nodes = mat.node_tree.nodes
        if mix := nodes.get('Mix (Legacy)') or next((n for n in nodes if n.type == 'MIX_RGB'), None):
            mix.inputs[2].default_value = (*color, 1)
        else:
            nodes.get('Principled BSDF').inputs['Base Color'].default_value = (*color, 1)

    # At flight distance the original 6 m tiles become sub-pixel. Give the
    # large hull skins longer plates, with spaced lock panels and two dog bolts.
    for part in B.parts:
        if not part.get('station_panel_scale'):
            part['station_panel_scale'] = 4.8
    pixels = np.empty(1024 * 1024 * 4, dtype=np.float32)
    B.image.pixels.foreach_get(pixels)
    atlas = pixels.reshape(1024, 1024, 4)
    for row in range(8):
        for col in range(4):
            x, y = col * 256, row * 128
            cell = atlas[y:y+128, x:x+256, :3]
            # The two-value edge survives mip filtering. Keep quiet panels
            # between access hatches so distant hulls do not read as grilles.
            cell[:3] = .67
            cell[3:5] = .94
            cell[:, :3] = .67
            if (col + 2*row) % 3 == 0:
                cell[23:89, 30:107] = .74
                cell[26:86, 33:104] = .87
                cell[34:38, 38:43] = .58
                cell[73:77, 94:99] = .58
                cell[74:77, 40:60] = .69
    B.image.pixels.foreach_set(pixels)
    B.image.update()
    B.image.pack()


def shell(name, frame, profile, material, sides=16):
    """Revolve a closed radial section around an arbitrary shaft."""
    rings = [[frame(t, r*math.cos(i*math.tau/sides), r*math.sin(i*math.tau/sides))
              for i in range(sides)] for t, r in profile]
    faces = []
    for j in range(len(rings)):
        k = (j+1) % len(rings)
        for i in range(sides):
            n = (i+1) % sides
            faces.append((j*sides+i, j*sides+n, k*sides+n, k*sides+i))
    return B.mesh(name, [p for ring in rings for p in ring], faces, material)


def shaft_frame(pivot, direction):
    pivot, direction = Vector(pivot), Vector(direction).normalized()
    u = Vector((0, 0, 1)).cross(direction).normalized()
    v = direction.cross(u)
    def point(t, a=0, b=0):
        return pivot + t*direction + a*u + b*v
    return point, u


def collar(name, x, y, z, radius, width, height, mat, n=24):
    obj = B.ring(name, radius, width, z, height, mat, n)
    obj.location.x, obj.location.y = x, y
    return obj


def cassegrain(x, y, focal_length, aperture, direction):
    """Pier, altitude bearings, open baffle and segmented primary mirror."""
    pivot = Vector((x, y, 15+aperture*.75))
    point, u = shaft_frame(pivot, direction)
    B.lathe('Nacre instrument azimuth pedestal', [(7,3),(10,4.5),(11.5,4.5),(12.1,3.5)],
            'hull', 18, (x,y))
    collar('Nacre azimuth slewing gear',x,y,11.85,3.8,.8,.55,'ochre',18)
    for side in [-1,1]:
        bearing = point(0,side*aperture*.85,0)
        for offset in [-2.4,2.4]:
            base = Vector((x+offset, y, 11.3)) + side*2*u
            B.beam('Nacre altitude fork',base,bearing,1.25,'hull')
        B.tube('Nacre altitude trunnion',[point(0,side*aperture*.71),point(0,side*(aperture+1.1))],1.3,'ochre',12)
    L, R = focal_length, aperture
    # An optical cavity is visible behind the front lip. A full-length solid
    # cylinder would hide the mirror and obscure the instrument's purpose.
    shell('Nacre spectrograph white shroud',point,
          [(-.39*L,.65*R),(-.27*L,.84*R),(.08*L,.84*R),(.16*L,R),(.67*L,R),
           (.67*L,.88*R),(.15*L,.76*R),(-.33*L,.55*R)],'armor',24)
    shell('Nacre light trap',point,[(.22*L,.92*R),(.7*L,.955*R),(.7*L,.88*R),(.22*L,.79*R)],'dark',24)
    for t, r, width, mat in [(-.25*L,.853*R,1.2,'ochre'),(.035*L,.85*R,.8,'metal'),
                               (.18*L,1.01*R,.7,'ochre'),(.645*L,1.012*R,.85,'hull')]:
        shell('Nacre spectrograph baffle collar',point,[(t-width*.5,r),(t+width*.5,r),
              (t+width*.5,r-.22),(t-width*.5,r-.22)],mat,24)
    B.tube('Nacre primary mirror cell',[point(.22*L),point(.25*L)],R*.93,'metal',24)
    tile = R*.275
    for q in range(-2,3):
        for s in range(-2,3):
            if max(abs(q),abs(s),abs(q+s)) > 1:
                continue
            a, b = tile*1.52*q, tile*math.sqrt(3)*(s+.5*q)
            verts = [point(.248*L+depth,a+tile*.98*math.cos(i*math.tau/6),
                           b+tile*.98*math.sin(i*math.tau/6))
                     for depth in (0,.12) for i in range(6)]
            faces = [(5,4,3,2,1,0),(6,7,8,9,10,11)]
            faces += [(i,(i+1)%6,(i+1)%6+6,i+6) for i in range(6)]
            B.mesh('Nacre primary mirror segment',verts,faces,'copper')
    for i in range(3):
        a = (i+.2)*math.tau/3
        B.beam('Nacre secondary mirror spider',point(.62*L,.92*R*math.cos(a),.92*R*math.sin(a)),
               point(.58*L),.18,'metal')
    B.tube('Nacre secondary mirror',[point(.57*L),point(.6*L)],R*.17,'dark',12)
    B.tube('Nacre camera dewar',[point(-.48*L),point(-.31*L)],R*.66,'hull',16)


def nacre():
    remove_family('Sample mast foot','Sample analyser','Analyser glazed face')
    cassegrain(40,0,24,8.5,(.30,-.85,.58))
    cassegrain(-40,0,18.5,5.7,(-.22,-.70,.80))
    # Two service-colour bands mark each laboratory transfer tunnel and its
    # pressurised docking seal. The south-facing visitor terrace stays clear.
    for x,y in [(-40,0),(40,0),(0,40),(0,-40)]:
        for z in [-4.8,.9]:
            collar('Nacre pressure-lab seal',x,y,z,13.05,1.04,.52,'ochre',48)
    for i in range(10):
        a = i*math.tau/10
        radial_bay('Nacre observatory shoulder tile',a,.27,
                   [(17.65,8.1),(18.25,8.1),(13.15,13.5),(12.55,13.5)],'armor',4)
        radial_bay('Nacre observatory ventilation recess',a,.235,
                   [(17.87,5.8),(18.17,5.8),(18.17,7.15),(17.87,7.15)],'hull',4)
    for z in [-11.2,-3.2,4.85]:
        collar('Nacre central deck thermal seal',0,0,z,18.04,.38,.58,'ochre',48)
    for s in [-1,1]:
        for xx in [18,23,28]:
            B.box('Nacre tunnel expansion joint',(s*xx,0,.35),(.95,5.2,5.0),'copper',chamfer=.38)
    return ('Twin gimballed spectrographs with segmented primary mirrors crown the pearl-white '
            'pressure laboratories. Enclosed clean passages join the exposed sample-return terrace.')


def radial_bay(name, angle, half_angle, profile, material, segments=4):
    """Solid segment with a closed (radius, height) architectural section."""
    verts = []
    for i in range(segments+1):
        a = angle + half_angle*(2*i/segments-1)
        verts += [(r*math.cos(a),r*math.sin(a),z) for r,z in profile]
    span = len(profile)
    faces = [tuple(reversed(range(span))),tuple(range(segments*span,(segments+1)*span))]
    for i in range(segments):
        for j in range(span):
            k = (j+1) % span
            faces.append((i*span+j, i*span+k, (i+1)*span+k, (i+1)*span+j))
    # A counterclockwise radial section initially winds the outer walls
    # inwards because the second sweep axis follows increasing azimuth.
    area = sum(r0*z1-r1*z0 for (r0,z0),(r1,z1) in zip(profile,profile[1:]+profile[:1]))
    if area > 0:
        faces = [tuple(reversed(face)) for face in faces]
    return B.mesh(name,verts,faces,material)


def xy_at(r,a,z):
    return (r*math.cos(a),r*math.sin(a),z)


def haven():
    # A continuous public promenade opens into repeated, deep shopfronts. Each
    # wing has a copper roll-up valance, a ridge and its own landed canopy frame.
    step = math.radians(30)
    # The new storefronts seal against the exterior ring. Delete the building
    # windows permanently behind them before packing the shipping surface.
    for part in list(B.parts):
        if not part.name.startswith('Court occupied pressure rooms windows'):
            continue
        keep = []
        for face in part.data.polygons:
            x,y,z = face.center
            index = round(((math.atan2(y,x)-math.radians(-46))%math.tau)/step)%12
            axis = math.radians(-46)+index*step
            distance = abs(math.remainder(math.atan2(y,x)-axis,math.tau))
            if math.hypot(x,y) > 34 and index < 10 and distance < .33*step and -12.8 <= z <= 4:
                continue
            keep.append(tuple(face.vertices))
        if len(keep) != len(part.data.polygons):
            old = part.data
            mesh = B.bpy.data.meshes.new(old.name+' open arcades')
            mesh.from_pydata([v.co for v in old.vertices],[],keep)
            mesh.materials.append(old.materials[0])
            part.data = mesh
            B.bpy.data.meshes.remove(old)
    for i in range(10):
        a = math.radians(-46+i*30)
        # Keep the entire southern approach between the two arcade ends clear.
        lower = [(34,-8),(39,-7.7),(44,-4.3),(45,-3.8),(45,-2.9),(34,-2.9)]
        radial_bay('Haven arcade corbel and boardwalk',a,step*.495,lower,'armor')
        roof = [(32.8,10.2),(36.3,12.4),(40.1,11.8),(46.7,7.2),(46.7,6.6),
                (40.0,11.1),(36.4,11.6),(32.8,9.5)]
        radial_bay('Haven pleated market arcade roof',a,step*.49,roof,'ochre' if i%3 != 2 else 'armor')
        radial_bay('Haven arcade seamed valance',a,step*.486,[(46.45,7.15),(46.92,7.25),
                   (46.92,6.10),(46.45,6.10)],'hull')
        # Open counter and painted shutter sit back from the boardwalk.
        radial_bay('Haven recessed market frontage',a,step*.36,[(35,-3.1),(37.6,-3.1),
                   (37.6,4.3),(36.8,5.1),(35,5.1)],'hull',3)
        radial_bay('Haven window display',a,step*.30,[(37.55,-.4),(37.74,-.4),
                   (37.74,3),(37.55,3)],'glass',3)
        radial_bay('Haven display counter fascia',a,step*.34,[(37.6,-1.15),(38.0,-1.15),
                   (38.0,-.3),(37.6,-.3)],'copper',3)
        for side in [-1,1]:
            aa = a+side*step*.42
            B.beam('Haven arcade canopy upright',xy_at(43.4,aa,-3.1),xy_at(43.4,aa,9.2),.36,'metal')
            B.beam('Haven arcade fascia bracket',xy_at(43.4,aa,6.1),xy_at(46.5,aa,6.9),.32,'hull')
            B.beam('Haven arcade rafter',xy_at(36,aa,11.8),xy_at(46.6,aa,6.9),.24,'metal')
        for offset in [-.21,0,.21]:
            aa = a+offset*step
            B.beam('Haven shopfront mullion',xy_at(37.64,aa,-.4),xy_at(37.64,aa,3.0),.19,'ochre')
        # Freight shutters alternate with public shopfronts at the arcade's base.
        radial_bay('Haven merchants vault',a,step*.34,[(33,-12.8),(38.7,-12.8),(40.4,-10.5),
                   (40.4,-6.6),(38,-5.6),(33,-5.6)],'hull',3)
        for z in [-11.9,-10.7,-9.5,-8.3]:
            radial_bay('Haven bonded hold slats',a,step*.24,[(39.3,z),(40.5,z),
                       (40.5,z+.32),(39.3,z+.32)],'metal',2)
    # The tall original terrace blocks terminate in stepped lantern clerestories.
    for x,y,z,w,d in [(-23,13,28.5,12,19),(23,14,24.5,11,16),(0,31,22.5,21,10)]:
        B.pressure_building('Haven trade hall clerestory',[(z-.65,x,y,w,d),(z+.6,x,y,w,d),
              (z+2.8,x,y,w*.81,d*.8),(z+5.3,x,y,w*.81,d*.8)],'hull',1.2)
        B.box('Haven stepped lantern cap',(x,y,z+5.45),(w*.86,d*.85,.65),'ochre',chamfer=.95)
        # A raised, glazed barrel roof lets daylight into the trading hall.
        roof = [(-.37*w,z+5.72),(-.37*w,z+6.05),(-.25*w,z+7.8),
                (0,z+8.55),(.25*w,z+7.8),(.37*w,z+6.05),(.37*w,z+5.72)]
        vertices = [(x+dx,y+dy,h) for dy in [-.36*d,.36*d] for dx,h in roof]
        n = len(roof)
        faces = [tuple(reversed(range(n))),tuple(range(n,n*2))]
        faces += [(k,(k+1)%n,(k+1)%n+n,k+n) for k in range(n)]
        B.mesh('Haven glazed market clerestory',vertices,faces,'glass')
        for dy in [-.36*d,0,.36*d]:
            for (a,za),(b,zb) in zip(roof[1:-1],roof[2:-1]):
                B.beam('Haven clerestory glazing bar',(x+a,y+dy,za),(x+b,y+dy,zb),.22,'metal')
        for f in [-1,1]:
            n = (0,f,0)
            B.window_wall('Haven trade hall occupied clerestory',(x,y+f*d*.4,z+3.45),
                          (-f,0,0),n,5,2,pitch=1.4,row_pitch=.56,width=.55)
    return ('Ten covered merchant arcades wrap the blue and brass trading court. Each has a '
            'stepped boardwalk, glazed shopfront and bonded vault below the civic skybridge.')


def lift_girder(name,a,b,width,depth):
    # A box girder under each flange carries the diagonal web. This reads as a
    # fabrication bridge from above, and as a latticed lifting beam from below.
    a,b = Vector(a),Vector(b)
    vertical = Vector((0,0,depth))
    for pos in [a,b]:
        B.beam(name+' end post',pos,pos+vertical,width,'ochre')
    for dz in [0,depth]:
        B.beam(name+' flange',a+Vector((0,0,dz)),b+Vector((0,0,dz)),width,'ochre')
    for i in range(8):
        p,q = a.lerp(b,i/8),a.lerp(b,(i+1)/8)
        B.beam(name+' web diagonal',p+(vertical if i%2 else Vector()),
               q+(Vector() if i%2 else vertical),width*.47,'metal')


def league_yard():
    # Fixed lower hall and old crane bridge form the tie for each tall portal.
    # The heavy traveling cranes sit to one side of the cruiser when parked.
    remove_family('Crane inward arm','Crane work head','League crane traveling trolley')
    for y,apex,trolley in [(-30,43,17),(36,49,-18)]:
        for s in [-1,1]:
            B.pressure_building('Unity crane bogie and leg',[(11.8,s*31,y,8,10),
                (15.6,s*31,y,8,10),(17.2,s*31,y,5,8),
                (33,s*30,y,3.6,7),(apex,s*24,y,3.8,7)],'hull',.75)
            for yy in [y-2.8,y+2.8]:
                B.beam('Unity crane leg outside wear rail',(s*33,yy,15),(s*30.6,yy,33),.65,'armor')
                B.beam('Unity crane leg knee gusset',(s*30.6,yy,33),(s*24,yy,apex),.72,'ochre')
        for dy in [-2.6,2.6]:
            lift_girder('Unity traveling crane',(-24,y+dy,apex),(24,y+dy,apex),1.2,3.7)
        for x in [-23,-11,0,11,23]:
            B.beam('Unity bridge cross-tie',(x,y-3,apex+3.7),(x,y+3,apex+3.7),.8,'hull')
        B.box('Unity crane cable winch',(trolley,y,apex+2.5),(6.6,8.5,3.2),'ochre',chamfer=.8)
        B.box('Unity crane operator cab',(trolley,y-5.1,apex+.8),(4.8,3.2,4.5),'hull',chamfer=.55)
        B.box('Unity angled operator glass',(trolley,y-6.68,apex+1.2),(3.6,.28,2.05),'glass')
        for xx in [-1.9,1.9]:
            for yy in [-1.7,1.7]:
                B.beam('Unity reeved lifting cable',(trolley+xx,y+yy,apex+2),
                       (trolley+xx*.78,y+yy,19),.20,'dark')
        B.box('Unity lifting spreader',(trolley,y,18.8),(5.9,5,1.2),'ochre',chamfer=.3)
        B.box('Unity hoisted ship plate',(trolley,y,17.6),(7.2,7.4,1.3),'armor',chamfer=.8)
    # Working galleries interrupt the two previously unbroken 92-unit walls.
    for s in [-1,1]:
        x = s*37
        for y in [-32,-10,12,35]:
            B.pressure_building('Unity outboard machine shop',[(-11,x,y,9,16),(-8,x,y,13,19),
                 (-2,x,y,13,19),(2.5,x-s*1.4,y,10,17),(4.2,x-s*2.5,y,8,15)],'armor',1.7)
            B.box('Unity machine shop roller door',(x+s*6.52,y,-5),(.24,10.8,5.4),'dark')
            for z in [-6.8,-5.4,-4]:
                B.box('Unity stock door slats',(x+s*6.67,y,z),(.25,10.2,.46),'metal')
            for yy in [y-6.9,y+6.9]:
                B.beam('Unity machine shop lifting rib',(x+s*6.6,yy,-7.9),
                       (x+s*6.6,yy,-1.9),.85,'hull')
            B.box('Unity die cooling manifold',(s*31,y,14.85),(6.4,11.8,.85),'metal',chamfer=.5)
            for yy in [-3.7,-1.25,1.25,3.7]:
                B.box('Unity die thermal inset',(s*31,y+yy,15.28),(4.9,.85,.18),'dark')
        for y in [-52,-8,57]:
            B.beam('Unity inspection boom',(s*27,y,27.5),(s*22,y,25.2),.9,'metal')
            B.box('Unity welding manipulator',(s*22,y,24.9),(1.9,2.2,1.8),'ochre',chamfer=.3)
    B.box('Unity assembly hall sign surround',(0,-78.65,11.9),(24.8,.9,4.95),'hull',chamfer=.4)
    B.text('Unity assembly hall sign','U N I T Y',(0,-79.1,10.7),2.85,'armor',extrude=.03)
    return ('Twin high traveling gantries carry winches, plate spreaders and cabs above the '
            'occupied cruiser cradle. Outboard machine shops feed the covered factory hall.')


def habitat_wing(side, y, levels):
    # A bridged residential slab is built around the circular pressure wall.
    # Its upper stories step inwards, leaving the workshop court open to space.
    x = side*30
    B.pressure_building('Cinderfall hab block lower footing',
          [(-21,x-side*3,y,12,22),(-17,x,y,18,25),(-12,x,y,18,25),
           (-10,x-side*.5,y,17,25)],'hull',2.5)
    for j in range(levels):
        z = -10+j*6.4
        cx = x-side*(j*.65)
        width = 16-j*.55
        d = 23-j*.9
        B.pressure_building('Cinderfall terraced pressure apartments',[(z-.15,cx,y,width,d),
                    (z+1,cx,y,width,d),(z+1.5,cx,y,width-.8,d-.8),
                    (z+5.3,cx,y,width-.8,d-.8),(z+6.4,cx,y,width-1.3,d-.6)],
                    'copper' if j in [0,2] else 'hull',2.2)
        B.box('Cinderfall habitat radiation overhang',(cx,y,z+6.25),
              (width+1.1,d+.75,.8),'armor',chamfer=2.1)
        outer = cx+side*(width-.8)/2
        B.box('Cinderfall shaded apartment gallery',(outer,y,z+3.7),
              (.26,d-5,2.45),'dark',chamfer=.15)
        B.window_wall('Cinderfall workers apartments',(outer+side*.14,y,z+3.1),
                      (0,side,0),(side,0,0),8,2,pitch=1.55,row_pitch=.65,width=.48)
        for dy in [-.31,0,.31]:
            B.box('Cinderfall gallery divider',(outer,y+dy*d,z+3.6),
                  (.58,.44,4.1),'armor')
        # Blue-black inset at the end faces separates the three inhabited decks.
        for end in [-1,1]:
            yy = y+end*(d-.8)*.5
            B.box('Cinderfall apartment end glazing',(cx,yy,z+3.6),(width-5,.23,1.9),'glass')
            for dx in [-2.1,0,2.1]:
                B.box('Cinderfall end-gallery mullion',(cx+dx,yy,z+3.6),(.22,.4,2.2),'armor')
    top = -10+levels*6.4
    B.box('Cinderfall roof fan housing',(cx,y,top+.6),(7.6,13,1.6),'hull',chamfer=.9)
    for dy in [-3.1,3.1]:
        B.lathe('Cinderfall circular heat pump',[(top+1.35,2.55),(top+1.85,2.65)],
                'metal',16,(cx,y+dy))
        B.lathe('Cinderfall fan well',[(top+1.84,2.08),(top+1.87,2.08)],'dark',16,(cx,y+dy))
        for a in [0,math.pi/3,2*math.pi/3]:
            B.beam('Cinderfall fan guard',(cx-2.31*math.cos(a),y+dy-2.31*math.sin(a),top+1.88),
                   (cx+2.31*math.cos(a),y+dy+2.31*math.sin(a),top+1.88),.16,'metal')


def cinderfall():
    habitat_wing(-1,0,4)
    habitat_wing(1,-1,3)
    # Stagger the exhaust stacks. Their wide service staging and downtakes link
    # into the refinery bridge and reservoirs already visible from the court.
    for s,height in [(-1,36),(1,28)]:
        x, y = s*18,16
        B.lathe('Cinderfall jacketed exhaust stack',[(11.5,3.5),(14,4.1),(18,4.1),
              (19.5,3.15),(height-3,2.7),(height-1.8,3.25),(height,3.25)],'copper',20,(x,y))
        B.lathe('Cinderfall refractory flue mouth',[(height-.02,2.7),(height+.06,2.7)],'dark',20,(x,y))
        for z,r in [(15,4.18),(19.0,3.65),(height-3.7,2.84)]:
            collar('Cinderfall stack jacket clamp',x,y,z,r,.55,.7,'metal',20)
        collar('Cinderfall furnace service staging',x,y,9.8,5.9,2.6,.5,'armor',24)
        for angle in [0,math.pi/2,math.pi,3*math.pi/2]:
            B.beam('Cinderfall staging knee brace',(x+5.2*math.cos(angle),y+5.2*math.sin(angle),6.5),
                   (x+6.5*math.cos(angle),y+6.5*math.sin(angle),9.7),.43,'metal')
        B.tube('Cinderfall furnace dust return',[(x,y,15.3),(x,23,15.3),
               (x,25,13),(x,25,-9),(x,21,-12)],1.25,'metal',12)
        for z in [-6,1,8]:
            collar('Cinderfall dust return pressure flange',x,25,z,1.32,.35,.58,'copper',12)
    # External apartments and rolling stock share the same heavy underframe.
    for side in [-1,1]:
        for yy in [-7,5]:
            B.beam('Cinderfall residential load leg',(side*35,yy,-15),
                   (side*13,yy*.55,-35.5),2,'metal')
        B.tube('Cinderfall district heat main',[(side*26,5,-16),(side*26,5,-20),
               (side*13,5,-29),(side*7,5,-30)],.9,'copper',12)
    # Cast heat-recovery units seat against the sloped pressure bowl. Their
    # plated shutters lead the eye from the galleries to the paired downpipes.
    for i in range(6):
        a = (i+.5)*math.tau/6
        radial_bay('Cinderfall undercroft heat exchanger',a,.23,
                   [(23.5,-25),(27.4,-25),(23.3,-31.1),(15.6,-37.1),
                    (14.7,-36.6),(19.6,-30.1)],'hull')
        for j in range(3):
            z = -26.7-j*1.5
            radius = 27.4 - (-25-z)*4.1/6.1
            radial_bay('Cinderfall finned exchanger shutter',a,.194,
                       [(radius-.3,z+.33),(radius+.55,z+.33),
                        (radius+.32,z-.18),(radius-.5,z-.18)],'metal',3)
    return ('Stepped workers’ apartment blocks flank the inhabited industrial court. Boiler '
            'flues, jacketed dust returns and staggered stacks rise behind its overhead conveyor.')


REFITS = {
    'nacre': (nacre, {'hull': (.19,.29,.34), 'armor': (.77,.78,.70),
                       'ochre': (.11,.42,.43), 'copper': (.24,.56,.59)}),
    'haven': (haven, {'hull': (.068,.15,.235), 'armor': (.65,.615,.48),
                       'ochre': (.70,.395,.105), 'copper': (.35,.17,.07)}),
    'league-yard': (league_yard, {'hull': (.105,.17,.22), 'armor': (.44,.51,.50),
                                  'ochre': (.88,.41,.045), 'copper': (.36,.185,.09)}),
    'cinderfall': (cinderfall, {'hull': (.17,.205,.215), 'armor': (.55,.47,.32),
                                'ochre': (.64,.35,.055), 'copper': (.435,.119,.050)}),
}


def apply(station_id, metadata, description):
    if station_id not in REFITS:
        return description
    build, palette = REFITS[station_id]
    start = len(B.parts)
    description = build()
    finish(palette)
    metadata['architecture']['exteriorRefitParts'] = len(B.parts)-start
    metadata['architecture']['exteriorRefit'] = description
    return description
