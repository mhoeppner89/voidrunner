"""Build four alternate transit hulls. Pass a hull id after -- to build just that ship."""
import math
import sys
from pathlib import Path

from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import transit as t

BONE = ('#e9ecdf', '#e1e5dc', '#ecede3', '#e1e4da')
SMOKE = ('#687781', '#77848d', '#808c91', '#849098')
BLUE = ('#244c78', '#315c8b', '#3a6492', '#31587f')
NIGHT = ('#263e72', '#2e467c', '#334f86', '#2e4677')
MARINE = ('#167a89', '#1c8794', '#288e9a', '#228694')
LINER = ('#243c55', '#304c63', '#2c455d', '#2a4461')
CREAM = ('#f2e3be', '#e8d9b8', '#f3e7ca', '#eddfc0')
INK = '#233951'
RUST = '#d94f38'
GOLD = '#e3b466'
JADE = '#3daea8'
WINDOW = '#305e70'
QA = t.ROOT / 'output/civilian-polish/transit'


def shell(group, stations, tile, seam, paint=BONE, x=0, top=.72, base=.76):
    rings = t.wall(group, stations, t.FRAME, x, top, base)
    t.plating(group, rings, tile, seam, paint, False)
    return rings


def paint_shape(group, corners, outline, depth, tint, material=t.STEEL):
    """Lay shaped paint over the same two triangles as the compound-curved hull plate."""
    a,b,c,d = corners
    normal = (b-a).cross(d-a).normalized()
    if sum(u*nv-v*nu for (u,v),(nu,nv) in zip(outline,outline[1:]+outline[:1])) < 0:
        outline = outline[::-1]
    for side in (-1,1):
        clipped=[]
        for (u,v),(nu,nv) in zip(outline,outline[1:]+outline[:1]):
            near,far=side*(u-v),side*(nu-nv)
            if near>=0:
                clipped.append((u,v))
            if near*far<0:
                f=near/(near-far)
                clipped.append((u+f*(nu-u),v+f*(nv-v)))
        if len(clipped)>=3:
            points=[(a*(1-u)+b*(u-v)+c*v if side>0 else a*(1-v)+c*u+d*(v-u))
                    +normal*depth for u,v in clipped]
            t.face(group,points,tint,material)


def enamel(cabin_light, strength, *, glass_roughness=.25):
    hull=t.materials[t.STEEL].node_tree.nodes['Principled BSDF']
    hull.inputs['Metallic'].default_value=.25
    hull.inputs['Roughness'].default_value=.41
    glass=t.materials[t.GLASS].node_tree.nodes['Principled BSDF']
    glass.inputs['Metallic'].default_value=.26
    glass.inputs['Roughness'].default_value=glass_roughness
    lamp=t.materials[t.CABIN].node_tree.nodes['Principled BSDF']
    lamp.inputs['Emission Color'].default_value=t.lin(cabin_light)
    lamp.inputs['Emission Strength'].default_value=strength


def sill(group,rings,start,end,depth,color):
    """Chine lines at matching elevations on both sides."""
    for i,(a,b) in enumerate(zip(rings,rings[1:])):
        # Terminate the paint before the bow and transom so it never changes the flight-length datum.
        fore=.10 if i==0 else .001
        aft=.90 if i==len(rings)-2 else .999
        for j in (1,7):
            u,v=(start,end) if j==1 else (1-end,1-start)
            t.patch(group,t.quad(a,b,j),u,v,fore,aft,depth,color)


def docking_jets(group,q,depth,metal):
    """Two flush attitude jets in a replaceable plate, canted away from the berth."""
    t.patch(group,q,.16,.84,.15,.86,depth,metal,bevel=depth*3.3)
    t.patch(group,q,.22,.78,.19,.82,depth*1.15,INK,bevel=depth*2.3)
    for center in (.32,.69):
        rim=[(.32,center-.09),(.62,center-.09),(.70,center-.04),
             (.64,center+.10),(.34,center+.10),(.28,center+.05)]
        paint_shape(group,q,rim,depth*1.30,'#b9c4be')
        throat=[(.36,center-.046),(.62,center-.046),(.59,center+.060),(.34,center+.060)]
        paint_shape(group,q,throat,depth*1.45,'#2a363d')


def tail_feathers(group,q,sign,section):
    # One long silver feather crosses each break in the delta. Its darker quill and the
    # second shorter ivory feather taper separately into the shoulder cooler.
    leading=(.16,.04,.10,.28)
    trailing=(.83,.78,.65,.42)
    def petal(coords,color,z):
        uv=[(u if sign>0 else 1-u,v) for u,v in coords]
        paint_shape(group,q,uv,z,color)
    v0,v1=leading[section:section+2]
    w0,w1=trailing[section:section+2]
    petal([(0,v0),(1,v1),(1,v1+.13),(0,v0+.24)],'#b0cedc',.032)
    petal([(0,v0+.025),(1,v1+.018),(1,v1+.047),(0,v0+.072)],'#e4efea',.037)
    petal([(0,w0-.025),(1,w1-.03),(1,w1+.007),(0,w0+.031)],'#82a8ca',.032)
    if section==2:
        petal([(.15,.82),(.88,.63),(.43,.81),(.13,.89)],'#c6dce2',.036)


def band(group, rings, section, start, end, color, depth, surfaces=(0, 1, 2, 6, 7)):
    for j in surfaces:
        t.patch(group, t.quad(rings[section], rings[section + 1], j),
                .02, .98, start, end, depth, color)


def front_glass(group, ring, low, high, panels, color, mat, depth):
    x = (ring[0].x + ring[1].x) / 2
    width = (ring[2].x - x) * .9
    height = ring[0].z - ring[4].z
    z = ring[4].z
    y = ring[0].y
    face = tuple(Vector(p) for p in ((x-width,y,z+height*low),(x+width,y,z+height*low),
                                      (x+width,y,z+height*high),(x-width,y,z+height*high)))
    t.patch(group, face, 0, 1, 0, 1, depth, t.CHAR, bevel=width*.07)
    for i in range(panels):
        t.patch(group, face, (i+.07)/panels, (i+.93)/panels, .12, .87, depth*1.25,
                color, mat, bevel=width*.04)


def flight_windows(group, rings, sections):
    for i in sections:
        a, b = rings[i:i+2]
        for j in (0, 1, 2, 6, 7):
            panels = ((.025,.484),(.516,.975)) if j == 0 else ((.045,.955),)
            for start,end in panels:
                q=t.quad(a,b,j)
                t.patch(group,q,start,end,.035,.965,.024,'#243d50',bevel=.045)
                left,right=start+.016,end-.016
                glass=('#4e879b','#3d768c','#326278','#345970')[min(i,3)]
                t.patch(group,q,left,right,.069,.925,.030,glass,t.GLASS,bevel=.038)
                # A blue upper reflection separates windscreen, side lights and eyebrow.
                if j in (0,1,7):
                    height=.19 if i<2 else .13
                    paint_shape(group,q,[(left,.085),(right,.085),(right,.09+height*.46),
                                (left,.09+height)],.034,'#86abba',t.GLASS)


def wing(group, stations, sign, paint, accent, coolers=False):
    # Each airfoil section carries a rounded leading edge, cambered shoulder and sharp trailing edge.
    rings = []
    for x, fore, aft, z, thick in stations:
        chord = aft - fore
        rings.append([Vector((sign*x, fore+dy*chord, z+dz*thick)) for dy,dz in
                      ((0,0),(.17,.50),(.74,.30),(1,-.13),(.76,-.39),(.18,-.50))])
    for i,(a,b) in enumerate(zip(rings, rings[1:])):
        for j in range(6):
            k=(j+1)%6
            q=(a[j],b[j],b[k],a[k]) if sign>0 else (b[j],a[j],a[k],b[k])
            col = paint[(i+j)%len(paint)] if j<3 else '#485e7c'
            t.face(group,q,col)
            if j in (1,2,4):
                for u0,u1 in ((.018,.483),(.505,.981)):
                    t.patch(group,q,u0,u1,.02,.982,.012,paint[(j+i+1)%len(paint)],bevel=.036)
            if j==1 and i==len(rings)-2:
                u0,u1=(.03,.16) if sign>0 else (.84,.97)
                t.patch(group,q,u0,u1,.04,.96,.019,accent,bevel=.035)
            if coolers and i<3 and j==1:
                tail_feathers(group,q,sign,i)
            if coolers and i in (1,2) and j==1:
                # Flush cooling plates occupy the thick shoulder of each long-distance wing.
                u0,u1=(.13,.73) if sign>0 else (.27,.87)
                t.patch(group,q,u0,u1,.52,.71,.044,INK,bevel=.055)
                for k in range(7):
                    v=(k+.5)/7
                    u=u0+v*(u1-u0)
                    t.patch(group,q,u-.010,u+.010,.54,.69,.048,'#6f8ba7')
            if coolers and j==4 and i in (1,2):
                paint_shape(group,q,[(.03,.15),(.97,.22),(.97,.27),(.03,.31)],.025,'#879fae')
            if j==2 and i==0:
                # The two control surface hinges remain visible against the trailing strip.
                for u in (.12,.78):
                    t.patch(group,q,u,u+.075,.05,.81,.020,t.FRAME)
    t.face(group,rings[-1][::-1] if sign>0 else rings[-1],accent)


def belly_lift(x, y, z, w, l):
    g='Freight | Flush ventral lift'
    t.block(g,x,y,z,w,l,.16,.17,t.FRAME)
    t.block(g,x,y,z-.09,w*.86,l*.92,.12,.15,t.BONE)
    for i in range(6):
        t.box(g,(x,y+l*(i/7-.36),z-.16),(w*.67,.048,.027),t.IRON)
    for sg in (-1,1):
        t.box(g,(x+sg*w*.45,y,z-.11),(.10,l*.67,.12),RUST)
        for dy in (-.25,.25):
            t.box(g,(x+sg*w*.45,y+l*dy,z-.181),(.08,.14,.04),t.PALE,t.CABIN)
            t.box(g,(x+sg*w*.32,y+l*dy,z-.16),(.14,.26,.032),CREAM[0])
    t.socket('socket_dock_1',(x,y,z-.21),(0,0,-1))


def dispatch():
    enamel('#dfb68d',.35)
    g='01 | Cab and frame sill'
    car=shell(g,[(-7.2,1.18,-.70,.17),(-6.74,1.72,-.96,.38),(-5.35,2.12,-1.10,.61),
                 (-3.55,2.18,-1.12,.68),(-1.87,2.08,-.98,.61),(-1.46,1.84,-.79,.49)],
              1.32,.020,BLUE,top=.82)
    sill('01 | Enamel coachline',car,.12,.37,.036,BONE[0])
    for j in (2,6):
        t.patch(g,t.quad(car[1],car[2],j),.32,.71,.18,.82,.031,RUST)
        t.patch(g,t.quad(car[0],car[1],j),.19,.51,.26,.82,.030,t.PALE,t.CABIN)
    cab=shell('02 | Wide two-seat driving cab',
              [(-6.76,1.36,.05,.69),(-5.72,1.76,.22,1.53),(-4.72,1.84,.34,1.89),
               (-3.76,1.80,.43,1.91),(-2.66,1.67,.37,1.81),(-2.05,1.53,.33,1.23)],
              1.24,.016,BONE,top=.71)
    flight_windows('03 | Cab windscreen and side quarters',cab,(0,1))
    for i in (2,3):
        for j in (1,2,6,7):
            t.patch('03 | Cab windscreen and side quarters',t.quad(cab[i],cab[i+1],j),
                    .06,.94,.10,.88,.030,WINDOW,t.GLASS,bevel=.09)
    t.grille('04 | Roof air intake',0,-3.30,1.905,1.25,.79,5)
    t.stencil('04 | Dispatch route board','P 17',(0,-4.30,1.943),(1,0,0),(0,1,0),.53,INK)
    for j in (2,6):
        q=t.quad(cab[3],cab[4],j)
        t.patch('04 | Cab door',q,.07,.93,.08,.94,.035,BLUE[2],bevel=.08)
        t.patch('04 | Cab door',q,.13,.88,.15,.82,.041,WINDOW,t.GLASS,bevel=.06)
        q=t.quad(car[3],car[4],j)
        t.patch('04 | Cab door',q,.12,.91,.20,.82,.033,BONE[1],bevel=.09)
        t.patch('04 | Cab door',q,.28,.40,.61,.76,.040,INK,bevel=.02)
    belly_lift(0,-4.17,-1.16,1.68,2.15)

    # The rear is an open rack with driven rollers. The near rear half-bay is deliberately vacant.
    rack='05 | Roller pallet and removable mail cassettes'
    t.block(rack,0,1.91,-.61,4.45,7.54,.47,.30,t.CHAR,t.IRON)
    for i,y in enumerate((-.47,1.86,4.14)):
        t.block('05 | Underfloor load frames',0,y,-.85,4.24,2.07,.16,.17,SMOKE[i % 2])
        for sg in (-1,1):
            t.rod('05 | Underfloor load frames',(sg*1.92,y-.90,-.95),
                  (0,y+.15,-.99),.085,t.IRON)
    for x in (-1.98,1.98):
        t.block('05 | Underfloor load frames',x,1.90,-.99,.20,7.41,.20,.07,t.FRAME)
    for y in (-.91,.10,1.10,2.10,3.12,4.15,5.10):
        t.rod(rack,(-2.24,y,-.32),(2.24,y,-.32),.16,t.IRON,10)
    for y in (-1.58,.70,3.02,5.40):
        t.block(rack,0,y,-.11,4.81,.22,.37,.05,t.CHAR,SMOKE[0])
    for sign in (-1,1):
        for i,y in enumerate((-.45,1.86,4.19)):
            if sign>0 and i==2:
                t.stencil(rack,'03',(1.15,4.06,-.35),(1,0,0),(0,1,0),.47,t.BONE)
                continue
            x=sign*1.06
            cart= shell(rack,[(y-.99,.74,-.31,.99),(y-.87,.92,-.32,1.22),
                               (y+.82,.92,-.32,1.22),(y+.99,.72,-.28,.99)],2.2,.014,
                        (BLUE if i==1 else BONE),x,.78,.85)
            for by in (-.62,.54):
                t.block(rack,x,y+by,1.242,1.49,.105,.08,.025,t.CHAR)
            # A common envelope seal identifies a parcel cassette regardless of which post depots use it.
            t.block(rack,x,y+.02,1.25,1.14,.74,.064,.08,RUST if i!=1 else BONE[0])
            mark=CREAM[0] if i!=1 else BLUE[0]
            shape=[(-.48,-.24),(0,.027),(.48,-.24),(.48,-.12),(0,.18),(-.48,-.12)]
            t.top_panel(rack,[(x+a,y+b+.02) for a,b in shape],1.291,mark)
            for j in (2,6):
                q=t.quad(cart[1],cart[2],j)
                t.patch(rack,q,.19,.75,.05,.94,.023,BLUE[0] if i!=1 else BONE[0])
                for at in (.13,.78):
                    t.patch(rack,q,.28,.65,at,at+.085,.030,'#dbbd83')
            for dx in (-.71,.71):
                t.box(rack,(x+dx,y-.62,1.293),(.14,.23,.07),'#d7b277')
        # External rails are backed by stand-off trunnions and raised gate posts at both ends.
        sx=sign*2.58
        for y in (-1.40,2.94,5.35):
            t.block('06 | Gate clamps',sx,y,.16,.51,.40,1.65,.08,t.FRAME)
            t.block('06 | Gate clamps',sx,y,1.0,.65,.53,.17,.09,GOLD)
        t.rod('06 | Gate clamps',(sx,-1.45,.77),(sx,5.43,.77),.092,t.IRON)
        # Forward sponson bumps and floating aft nacelles have no delta wing between them.
        sp=shell('07 | Landing sponsons',[(-5.76,.27,-1.09,-.31),(-5.10,.49,-1.29,-.02),
                 (-3.19,.53,-1.27,.07),(-1.18,.39,-1.14,-.14)],1.2,.02,BLUE,sign*2.20)
        band('07 | Landing sponsons',sp,1,.06,.32,RUST,.03)
        x=sign*2.96
        pod=shell('08 | Outboard dispatch drive',[(-2.25,.43,-.71,.20),(-1.59,.72,-1.05,.51),
                    (1.0,.79,-1.14,.55),(4.81,.84,-1.16,.65),(6.68,.70,-.97,.55)],
                  1.5,.021,BLUE,x)
        band('08 | Outboard dispatch drive',pod,0,.04,.94,BONE[0],.034)
        band('08 | Outboard dispatch drive',pod,1,.03,.13,RUST,.034)
        band('08 | Outboard dispatch drive',pod,2,.68,.88,BONE[0],.034)
        band('08 | Outboard dispatch drive',pod,2,.71,.75,RUST,.039)
        j=2 if sign>0 else 6
        q=t.quad(pod[2],pod[3],j)
        for shift in (0,.11,.22):
            paint_shape('08 | Winged-post pennant',q,[(.23,.09+shift),(.75,.16+shift),
                        (.75,.22+shift),(.23,.15+shift)],.047,BONE[0])
        for y in (-.65,.08):
            t.block('08 | Drive shoulder disconnects',x,y,.568,.70,.35,.14,.08,'#405369',BONE[0])
        t.engine_aperture('09 | Recessed drive mouths',x,-2.34,-.26,.42,.44,-1,False,rotor=True)
        t.engine_aperture('09 | Recessed drive mouths',x,6.86,-.19,.67,.73,1,True)
        t.socket('socket_engine_1' if sign<0 else 'socket_engine_2',(x,6.90,-.19),(0,1,0))
        t.grille('08 | Outboard dispatch drive',x,3.67,.65,.79,1.52,6)
        for yy in (-.95,4.46):
            t.block('10 | Outboard folding feet',x,yy,-1.24,.62,1.34,.22,.15,t.CHAR)
            t.block('10 | Outboard folding feet',x,yy,-1.341,.47,.96,.035,.11,'#a8b4b8')
        docking_jets('10 | Lateral docking jets',t.quad(pod[3],pod[4],3 if sign>0 else 5),
                     .030,'#aeb9c2')
    # A short stern bumper and parcel handling beams close the load bed, leaving the engine exits free.
    t.block('11 | Tail lift crosshead',0,5.67,.00,5.97,.69,1.02,.19,t.FRAME,SMOKE[0])
    t.block('11 | Tail lift crosshead',0,6.01,.14,3.84,.09,.51,.036,RUST)
    t.stencil('11 | Tail lift crosshead','TURNSTONE',(0,6.066,.15),(-1,0,0),(0,0,1),.31,t.BONE)


def night_courier():
    enamel('#91c9de',.41,glass_roughness=.21)
    h=shell('01 | Slender pressure hull',[(-10.8,.22,-.42,-.12),(-9.67,.67,-.63,.15),
              (-7.07,1.18,-.79,.55),(-4.85,1.36,-.85,.77),(-2.1,1.51,-.91,.81),
              (1.35,1.48,-.89,.73),(5.69,1.47,-.73,.72),(8.36,1.22,-.53,.66),
              (9.45,.87,-.35,.40)],1.90,.023,NIGHT)
    sill('02 | Post Office flashes',h,.26,.53,.035,'#bad2df')
    sill('02 | Post Office flashes',h,.61,.69,.037,'#75abc5')
    cab=shell('03 | Tandem overnight cab',[(-8.57,.37,-.02,.34),(-6.62,.65,.31,1.06),
               (-4.46,.84,.51,1.57),(-3.45,.82,.60,1.67),(-2.3,.71,.53,1.49),
               (-1.67,.62,.53,1.13)],1.47,.019,('#95acb6','#a3b8c0'),top=.62)
    flight_windows('04 | Tandem glazing',cab,(0,1,2,3))
    dorsal=shell('05 | Heat exchanger fairing',[(-2.19,.47,.63,1.46),(-1.15,.70,.56,1.63),
                   (3.62,.78,.52,1.61),(6.55,.65,.55,1.36),(8.20,.51,.41,.99)],
                 1.30,.021,NIGHT)
    for j in (1,7):
        q=t.quad(dorsal[1],dorsal[2],j)
        t.patch('05 | Vault serial',q,.28,.68,.04,.94,.034,'#7294ad')
    t.grille('05 | Heat exchanger fairing',0,.38,1.65,.88,1.85,8)
    t.grille('05 | Heat exchanger fairing',0,2.50,1.65,.89,1.69,7)
    # A deeper, insulated pressure vault runs from the occupied cabin to the aft machinery.
    vault=shell('06 | Sealed postal hold',[(-6.88,.52,-1.19,-.33),(-4.90,1.21,-1.67,-.38),
                (-2.8,1.37,-1.79,-.43),(3.32,1.36,-1.78,-.34),(6.87,.97,-1.33,-.20),
                (8.05,.62,-.88,-.18)],1.82,.023,('#4c6380','#586d85'))
    for j in (2,6):
        q=t.quad(vault[2],vault[3],j)
        t.patch('06 | Sealed postal hold',q,.25,.62,.05,.93,.033,'#abc4d2')
        for v in (.12,.71):
            t.patch('06 | Sealed postal hold',q,.37,.52,v,v+.13,.041,INK)
    for j in (3,5):
        docking_jets('06 | Vault trim jets',t.quad(vault[3],vault[4],j),.033,'#99aec4')
    belly_lift(0,-.29,-1.82,1.77,3.31)
    for sg in (-1,1):
        wing('07 | Forward trim canards',[(.85,-7.27,-4.34,-.13,.31),(2.12,-5.77,-4.10,-.06,.22),
             (3.24,-4.30,-3.73,.15,.13)],sg,NIGHT,'#c4dbe1')
        # A broad root gives the aft wing its lifting-body planform. The outer section turns up.
        wing('08 | Cranked delta',[(1.00,-3.69,8.79,.03,.71),(2.58,-1.65,8.05,.13,.59),
             (4.76,2.14,7.89,.22,.45),(7.22,6.39,8.37,.46,.24),
             (7.64,7.43,8.57,1.31,.135)],sg,NIGHT,'#c4dbe1',coolers=True)
        # Removable hardware on the thick wing roots serves the two independent drive circuits.
        shoulder=shell('08 | Drive feed blisters',[(1.08,.09,.25,.42),(1.83,.30,.23,.69),
                       (4.92,.29,.16,.63),(6.65,.10,.11,.36)],1.9,.014,
                       ('#617a9f','#7089a5'),sg*1.70,.50,.86)
        band('08 | Drive feed blisters',shoulder,1,.66,.78,BONE[1],.025)
        # Thin fixed tail surfaces stand at the wing break, clear of the central exhaust pair.
        t.fin('09 | Wing fences',sg*4.65,[(4.58,.38),(5.41,.61),(7.31,2.20),
                (7.88,2.26),(7.58,.34)],.088,NIGHT[0],[
                   ([(5.30,.61),(7.27,2.10),(7.62,2.13),(6.06,.70)],'#afc9d8'),
                   ([(6.50,.73),(7.57,1.60),(7.51,1.18),(6.80,.68)],'#8ba8c4')])
        t.stencil('10 | Airmail lettering','N  /  09',(sg*2.70,5.25,.387),(0,sg,0),(-sg,0,0),.52,'#e0e9dc')
    bay=shell('11 | Common drive fairing',[(4.81,.97,-.67,.52),(6.06,1.41,-.88,.76),
              (8.18,1.50,-.89,.92),(10.44,1.24,-.65,.78)],1.47,.020,NIGHT,top=.86)
    band('11 | Common drive fairing',bay,1,.53,.64,'#a8c7d5',.036)
    for i,sg in enumerate((-1,1),1):
        ex=sg*.62
        t.engine_aperture('12 | Paired drive nozzles',ex,10.76,.04,.55,.55,1,True)
        t.socket(f'socket_engine_{i}',(ex,10.79,.04),(0,1,0))
    for j in (1,7):
        t.patch('13 | Running lights',t.quad(h[0],h[1],j),.12,.85,.27,.79,.031,t.PALE,t.CABIN)


def passenger_gate(number, sign, x, y, z, paint):
    """A telescopic shore collar sits between a floor and roof, with the approach open on the beam."""
    group=f'Passenger gate | Platform {number:02d}'
    sx=sign*x
    for dz in (-2.03,2.04):
        t.block(group,sx,y,z+dz,3.92,9.58,.55,.79,t.FRAME,paint)
    for dy in (-4.17,4.17):
        t.block(group,sx,y+dy,z,2.92,.98,3.83,.31,t.FRAME)
        t.box(group,(sx+sign*1.47,y+dy,z),(.095,.31,3.16),paint)
    t.block(group,sx-sign*.76,y,z,1.64,7.99,3.62,.38,t.CHAR)
    lip=x+.04
    t.side_door(group,sign*lip,y,z,1.56,sign)
    t.socket(f'socket_dock_{number}',(sign*(lip+.60),y,z),(sign,0,0))
    for dy in (-2.37,2.37):
        t.box(group,(sign*(x+.11),y+dy,z+.87),(.12,.32,.29),t.PALE,t.CABIN)
    for k in range(5):
        t.box(group,(sx+sign*1.30,y-1.40+k*.69,z-1.735),(1.19,.16,.06),GOLD)
    t.stencil(group,f'{number:02d}',(sx,y,z+2.342),(0,-sign,0),(sign,0,0),1.75,INK)


def life_capsule(x,y,z,sign):
    group='Safety | Recessed escape capsules'
    for dy in (-1.43,1.43):
        t.block(group,x-sign*.56,y+dy,z-.69,2.12,.39,.40,.13,t.CHAR)
        t.rod(group,(x+sign*.82,y+dy,z-.78),(x+sign*1.03,y+dy,z-.02),.10,t.IRON)
    c=shell(group,[(y-2.51,.41,z-.37,z+.31),(y-1.79,.91,z-.68,z+.62),
              (y+1.67,.92,z-.67,z+.65),(y+2.45,.46,z-.33,z+.32)],4.9,.035,(GOLD,RUST),x)
    q=t.quad(c[1],c[2],0)
    t.patch(group,q,.19,.81,.12,.41,.055,t.BONE,bevel=.10)
    t.patch(group,q,.26,.74,.18,.31,.060,WINDOW,t.GLASS,bevel=.08)


def navigation_rig(x,y,z,size):
    g='Bridge | Communications and pilotage'
    t.block(g,x,y,z+.24*size,1.82*size,2.40*size,.48*size,.26*size,SMOKE[0])
    t.rod(g,(x,y,z+.40*size),(x,y+.09*size,z+2.17*size),.21*size,t.IRON)
    t.block(g,x,y+.09*size,z+2.23*size,3.88*size,.81*size,.49*size,.21*size,INK,t.BONE)
    t.rod(g,(x+.49*size,y,z+.37*size),(x+.49*size,y+.23*size,z+3.23*size),.067*size,t.IRON)


def cabin_windows(group,rings,style):
    """Each fire compartment has an uninterrupted frame and separately fitted cabin windows."""
    suites=style in ('sleeper','lower cabin')
    spans={'sleeper':3.0,'lower cabin':2.85,'observation':4.35,'commuter':3.75,'pilot':3.05}
    for a,b in zip(rings,rings[1:]):
        distance=b[0].y-a[0].y
        bays=max(1,round(distance/13))
        for j in (2,6):
            q=t.quad(a,b,j)
            for bay in range(bays):
                v0=(bay+.035)/bays
                v1=(bay+.965)/bays
                u0,u1=(.11,.59) if style=='lower cabin' else (.055,.92)
                if j==6:
                    u0,u1=1-u1,1-u0
                height=u1-u0
                t.patch(group,q,u0,u1,v0,v1,.112,INK,bevel=.17)
                n=max(1,round((v1-v0)*distance/spans[style]))
                for k in range(n):
                    margin=(v1-v0)*(.13 if suites else .065)/n
                    left=v0+(v1-v0)*k/n+margin
                    right=v0+(v1-v0)*(k+1)/n-margin
                    if style=='pilot':
                        color,mat='#568d9e',t.GLASS
                    elif style=='commuter':
                        color,mat=('#adc3ba',t.CABIN) if (k+bay)%4==1 else ('#72979e',t.GLASS)
                    else:
                        lit=(k+bay+(1 if j==2 else 0))%5
                        color,mat=('#dda86c',t.CABIN) if lit in (1,2) else (('#758680','#829c9a','#9ba5a1')[lit%3],t.GLASS)
                    t.patch(group,q,u0+.13*height,u1-.15*height,left,right,.137,color,mat,bevel=.14)
                    if suites and (k+bay)%3==1:
                        # A partly drawn blind leaves the lower part of an occupied picture window clear.
                        top=u0+.15*height if j==2 else u1-.41*height
                        t.patch(group,q,top,top+.23*height,left,right,.153,'#987d62')
                    # A clerestory rail runs across the panoramic saloons above seated eye level.
                    if not suites and distance>7:
                        low=.32 if j==2 else .64
                        t.patch(group,q,low,low+.045,left,right,.155,'#365965')


def transit_roundel(x,y,z,scale):
    """A tide running across a white roundel is the public ferry company's mark."""
    g='Livery | Crosssound tidal roundel'
    def disc(radius,height,tint):
        t.top_panel(g,[(x+scale*radius*math.cos(i*math.tau/32),
                        y+scale*radius*math.sin(i*math.tau/32)) for i in range(32)],z+height,tint)
    disc(1,0,BONE[0])
    disc(.77,.014,MARINE[0])
    for slope in (-.16,.16):
        path=[(-1.16,-.20),(-.35,-.20),(.06,.10),(1.16,.10),(1.16,.22),
              (-.03,.22),(-.41,-.08),(-1.16,-.08)]
        t.top_panel(g,[(x+scale*u,y+scale*(v+slope)) for u,v in path],z+.027,BONE[0])


def boarding_lobby(x,y,z,sg):
    # Shallow raised entrance on the sunny side of the saloon. The white canopy and a lamp
    # lead passengers from the numbered collar to each pair of sliding platform doors.
    g='Passenger gate | Vestibule and weather hood'
    t.block(g,x,y,z,1.05,4.16,2.63,.28,INK)
    outside=x+sg*.55
    for k in (-1,1):
        t.box(g,(outside,y+k*.79,z),(.065,1.46,2.23),'#879fa4')
        t.box(g,(outside+sg*.045,y+k*.79,z+.37),(.052,1.17,.83),WINDOW,t.GLASS)
    t.block(g,x+sg*.12,y,z+1.43,1.60,4.65,.25,.32,BONE[0],JADE)


def commuter():
    enamel('#a0cdc8',.39)
    # The two passengers hulls have their own machinery, berths and embarkation galleries.
    for sg in (-1,1):
        x=sg*15.15
        hull=shell('01 | Twin commuter hulls',[(-48,1.87,-1.88,.26),(-45.4,4.24,-3.8,1.35),
                   (-39.2,5.68,-5.22,2.18),(-27.0,6.62,-5.69,2.21),(1.0,6.96,-5.72,2.27),
                   (27.8,6.91,-5.66,2.21),(39.8,5.94,-4.82,2.04),(45,4.62,-4.03,1.83)],
                   5.66,.084,BLUE,x,.80,.66)
        sill('02 | Waterline flashes',hull,.49,.87,.094,'#8dd6cb')
        for j in (3,5):
            for section in (1,6):
                docking_jets('02 | Manoeuvring jet pairs',t.quad(hull[section],hull[section+1],j),
                             .11,'#a4c4c5')
            for a,b in zip(hull[2:5],hull[3:6]):
                t.patch('02 | Underside rubbing strip',t.quad(a,b,j),.44,.64,.005,.995,.101,'#739d9e')
        cabin_windows('03 | Lower passenger seating',hull[2:-1],'commuter')
        front_glass('03 | Forward observation seats',hull[0],.35,.84,3,WINDOW,t.GLASS,.091)
        deck=shell('04 | Boarding saloons',[(-43.3,2.17,1.17,3.49),(-39.8,3.97,1.64,5.58),
                   (-29,5.05,1.76,6.11),(-14.7,5.19,1.68,6.15),(16.8,5.19,1.69,6.15),
                   (32.2,5.02,1.68,6.10),(38.8,3.61,1.44,5.41),(40.8,2.79,1.38,4.08)],
                   5.80,.076,MARINE,x,.82,.84)
        sill('04 | Saloon rain gutter',deck,.24,.53,.088,BONE[0])
        cabin_windows('05 | Commuter saloon glazing',deck,'commuter')
        front_glass('05 | Commuter saloon glazing',deck[0],.30,.88,3,'#82b3bd',t.GLASS,.09)
        transit_roundel(x,-2.98,6.24,2.76)
        for yy in (-23.9,19.2):
            boarding_lobby(x+sg*4.65,yy,3.97,sg)
        # A tapered white sweep identifies the bow from above on a busy approach.
        for i,(start,end) in enumerate(((.40,.26),(.26,.14),(.14,.11))):
            q=t.quad(deck[i],deck[i+1],0)
            for side in (-1,1):
                outline=[(.50+side*start,0),(.50+side*end,1),
                         (.50+side*(end+.07),1),(.50+side*(start+.06),0)]
                paint_shape('04 | Harbour line bow flashes',q,outline,.106,BONE[0])
        for i, yy in enumerate((-23.9,19.2)):
            n=(1 if sg<0 else 3)+i
            passenger_gate(n,sg,22.57,yy,-.79,'#73ccc1')
        for yy in (-11.8,-5.8,.2,6.2):
            life_capsule(sg*22.02,yy,-3.08,sg)
        # Lower bow rubbing rails and articulated storm shutters identify the ferry's high-cycle route.
        for z in (-2.98,-3.68):
            t.rod('06 | Rubbing rails',(x+sg*4.83,-42.7,z+.7),(x+sg*6.05,-34.2,z),.20,t.CHAR)
            t.rod('06 | Rubbing rails',(x+sg*6.05,-34.2,z),(x+sg*6.60,-28,z),.20,t.CHAR)
        pod=shell('07 | Independent machinery spaces',[(31.8,3.83,-4.43,.66),
                   (37.2,4.59,-4.69,1.36),(43.9,4.21,-4.35,1.33),(47.46,3.52,-3.7,1.02)],
                   3.74,.080,BLUE,x,.81)
        band('07 | Independent machinery spaces',pod,1,.66,.80,BONE[0],.09)
        for j,dx in enumerate((-1.57,1.57)):
            i=(1 if sg<0 else 3)+j
            ex=x+dx
            t.engine_aperture('08 | Paired ferry drives',ex,47.87,-1.49,1.42,1.84,1,True)
            t.socket(f'socket_engine_{i}',(ex,47.96,-1.49),(0,1,0))
        t.grille('09 | Forward air plant',x,-32.28,6.11,3.40,6.06,8)
        t.grille('09 | After air plant',x,29.63,6.16,4.0,5.97,7)
        for yy in (-25.48,22.87):
            t.block('09 | Saloon skylights',x,yy,6.14,4.87,4.42,.26,.54,SMOKE[0],t.FRAME)
            for dx in (-1.12,1.12):
                for dy in (-.91,.91):
                    t.top_panel('09 | Saloon skylights',
                                [(x+dx+u,yy+dy+v) for u,v in
                                 ((-.89,-.73),(.74,-.73),(.89,-.55),(.89,.73),(-.89,.73))],
                                6.282,WINDOW,t.GLASS)
        # The fore and aft links stand above the hulls on deep structural knees. Their spacing
        # leaves a sizeable open court, visible from both above and below the ship.
        for yy in (-15.6,13.9):
            t.block('10 | Concourse foundations',x-sg*2.93,yy,5.60,7.30,9.44,4.30,1.61,t.FRAME,SMOKE[1])
            for dy in (-3.16,3.16):
                t.rod('10 | Concourse foundations',(x-sg*1.71,yy+dy,2.17),
                      (x-sg*8.72,yy+dy,6.45),.48,SMOKE[1])
    for y,l in ((-15.2,12.3),(13.9,10.9)):
        # A chamfered deep beam and its lower bulkheads enclose a full-height station concourse.
        cross=shell('11 | Transverse enclosed concourses',[(y-l*.51,12.66,5.05,7.56),
           (y-l*.40,14.59,4.93,8.45),(y+l*.37,14.61,5.05,8.60),
           (y+l*.51,12.39,5.03,7.48)],4.45,.067,BONE,top=.95,base=.91)
        front_glass('12 | Concourse glazing',cross[0],.23,.88,13,'#75a4a9',t.GLASS,.09)
        for sg in (-1,1):
            u0,u1=(.11,.15) if sg<0 else (.85,.89)
            t.patch('12 | Concourse service covers',t.quad(cross[1],cross[2],0),u0,u1,.04,.98,.13,MARINE[0])
        for x in (-9,-3,3,9):
            t.block('13 | Concourse floor beams',x,y,4.82,.57,l*.98,.48,.14,t.FRAME)
        if y>0:
            for x in (-8,-4,0,4,8):
                t.block('14 | Concourse rooflights',x,y,8.58,2.58,6.33,.44,.66,INK)
                t.top_panel('14 | Concourse rooflights',[(x-.85,y-2.52),(x+.85,y-2.52),
                      (x+.85,y+2.52),(x-.85,y+2.52)],8.82,WINDOW,t.GLASS)
                for dy in (-.9,.95):
                    t.box('14 | Concourse rooflights',(x,y+dy,8.85),(1.83,.16,.10),t.IRON)
    # An enclosed narrow access corridor runs down one edge of the court, leaving its centre open.
    corridor=shell('15 | Court access gallery',[(-10.32,1.04,5.41,8.01),
                   (-8.79,1.38,5.55,8.32),(8.81,1.38,5.55,8.32),(10.07,1.11,5.44,8.02)],
                   4.55,.057,SMOKE,8.42,.88,.88)
    cabin_windows('15 | Court access gallery',corridor[1:3],'commuter')
    bridge=shell('16 | Full-width forward wheelhouse',[(-20.50,5.60,7.24,9.76),
                  (-18.51,7.78,7.41,11.34),(-14.28,7.99,7.88,11.51),
                  (-11.68,6.05,7.68,10.59),(-10.63,4.55,7.71,9.40)],
                 4.43,.059,BLUE,top=.87)
    cabin_windows('17 | Ferry pilothouse glazing',bridge,'pilot')
    front_glass('17 | Ferry pilothouse glazing',bridge[0],.32,.88,7,'#6796a5',t.GLASS,.10)
    t.block('17 | Shaded pilothouse roof',0,-16.80,11.49,14.72,4.21,.32,.78,INK,BONE[0])
    navigation_rig(0,-14.61,11.49,1.0)
    for sg in (-1,1):
        t.stencil('18 | Passenger line markings','CROSSSOUND',(sg*15.16,5.25,6.23),
                  (0,sg,0),(-sg,0,0),1.47,BONE[0])


def glasshouse(x,y,z,rx,ry,rz):
    """An occupied garden below a glazed frame. The two side paths leave room for benches."""
    g='Gardens | Pressure glazing and meridional ribs'
    n=16
    rings=[]
    for fraction in (0,.35,.69,.90):
        latitude=fraction*math.pi/2
        row=[]
        for k in range(n):
            a=k*math.tau/n
            row.append(Vector((x+rx*math.cos(a)*math.cos(latitude),
                               y+ry*math.sin(a)*math.cos(latitude),z+rz*math.sin(latitude))))
        rings.append(row)
    poles=Vector((x,y,z+rz))
    floor='Gardens | Trees, settees and promenade'
    outline=[(p.x,p.y) for p in rings[0]]
    t.prism(floor,outline,z-.94,z-.74,'#443f3c','#b58362')
    for sg in (-1,1):
        for plant,(dy,height) in enumerate(((-.40,.48),(.02,.72),(.43,.51))):
            px=x+sg*rx*(.30 if plant==1 else .25)
            py=y+dy*ry+(sg*.06*ry)
            h=rz*height
            t.block(floor,px,py,z-.56,rx*.44,ry*.28,.36,.30,'#855f4c','#697552')
            t.rod(floor,(px,py,z-.47),(px,py+.13,z+h*.64),.13,'#8f6340',7)
            # A faceted crown has an irregular shoulder and lighter upper leaves.
            radii=(.83,.98,.88,1,.80,.94,.84)
            middle=[Vector((px+rx*.22*r*math.cos(i*math.tau/7),py+ry*.14*r*math.sin(i*math.tau/7),
                            z+h*(.59+.046*(i%3)))) for i,r in enumerate(radii)]
            for i,p in enumerate(middle):
                q=middle[(i+1)%len(middle)]
                t.face(floor,(p,q,(px+.18,py+.12,z+h)),('#819867','#799656','#9aa468')[i%3])
                t.face(floor,(q,p,(px,py,z+h*.30)),('#485f48','#63774a')[i%2])
        for off in (-.20,.22):
            px=x+sg*rx*.70
            py=y+off*ry
            t.block(floor,px,py,z-.47,.68,1.70,.46,.18,'#925e43',CREAM[0])
    for i,(a,b) in enumerate(zip(rings,rings[1:])):
        for k in range(n):
            h=(k+1)%n
            q=(a[k],a[h],b[h],b[k])
            pal=('#80bfbe','#94c8bd','#70aaa9','#7db4ad')
            t.patch(g,q,0,1,0,1,.012,pal[(i+k//4)%len(pal)],t.GLASS)
            if k%2==0:
                t.rod(g,a[k],b[k],.12 if i<2 else .083,'#bb9b6b',6)
        for k in range(n):
            t.rod(g,a[k],a[(k+1)%n],.11,'#b79a70',6)
    for k in range(n):
        t.face(g,(rings[-1][k],rings[-1][(k+1)%n],poles),'#d3b77b')
    for k in range(n):
        a,b=rings[0][k],rings[0][(k+1)%n]
        foot=Vector((0,0,-.95))
        q=(a+foot,b+foot,b,a)
        t.face('Gardens | Illuminated lower gallery',q,INK)
        t.patch('Gardens | Illuminated lower gallery',q,.10,.90,.25,.75,.05,
                '#bdab82',t.CABIN if k%4==1 else t.GLASS,bevel=.09)


def rising_sun(group,q):
    """The line's sun and five rays, painted on the broad face of each raked funnel."""
    center=(.50,.31)
    arc=[(center[0]+.22*math.cos(a*math.pi/12),center[1]+.17*math.sin(a*math.pi/12))
         for a in range(13)]
    paint_shape(group,q,arc,.047,CREAM[0])
    for i in range(5):
        angle=(i+1)*math.pi/6
        tip=(center[0]+.42*math.cos(angle),center[1]+.43*math.sin(angle))
        root1=(center[0]+.27*math.cos(angle-.13),center[1]+.22*math.sin(angle-.13))
        root2=(center[0]+.27*math.cos(angle+.13),center[1]+.22*math.sin(angle+.13))
        paint_shape(group,q,[root1,tip,root2],.047,GOLD)
    t.patch(group,q,.10,.90,.18,.23,.047,CREAM[0])


def ocean_liner():
    enamel('#e4b473',.58)
    glass=t.materials[t.GLASS]
    glass.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value=.38
    glass.surface_render_method='BLENDED'
    glass['voidGlassCanopy']=True
    hull=shell('01 | Long-distance pressure hull',[(-82,1.06,-3.05,-.84),(-78.5,3.60,-4.51,.51),
               (-69.6,6.40,-5.85,1.87),(-53.1,8.87,-7.40,2.85),(-25.5,11.03,-8.31,3.34),
               (1.50,12.13,-8.37,3.51),(28.9,13.16,-7.98,3.67),(56.8,12.79,-7.49,3.57),
               (72.5,10.50,-6.41,3.14),(79.3,7.93,-5.02,2.39)],6.84,.106,LINER,top=.83,base=.59)
    sill('02 | Sheer line',hull,.17,.48,.12,GOLD)
    sill('02 | Sheer line',hull,.67,.75,.12,CREAM[0])
    cabin_windows('03 | Outside cabins',hull[2:9],'lower cabin')
    keel=shell('04 | Deep service keel',[(-63.7,1.52,-6.2,-4.52),(-47.27,3.82,-8.55,-6.03),
               (-24.4,5.46,-10.36,-7.03),(27.5,5.73,-10.31,-6.94),(56.6,4.62,-9.04,-6.09),
               (69.1,2.59,-7.11,-4.83)],7.98,.089,SMOKE)
    for sg in (-1,1):
        for i in range(4):
            y=-22.4+i*11.8
            t.block('04 | Service keel rails',sg*2.27,y,-10.30,.38,9.20,.19,.11,'#9ca8a8')
    for j in (3,5):
        for section in (2,7):
            docking_jets('04 | Bow and stern trim jets',t.quad(hull[section],hull[section+1],j),
                         .12,'#a6997d')
        for a,b in zip(hull[3:7],hull[4:8]):
            q=t.quad(a,b,j)
            t.patch('04 | Keel rubbing strakes',q,.48,.62,.002,.998,.12,'#a18b6d')
    deck=shell('05 | Continuous promenade',[(-71.4,2.53,1.15,2.61),(-65.80,4.55,1.37,3.98),
               (-51,6.30,2.06,5.28),(-27.8,8.58,2.49,6.03),(-4.92,9.68,2.88,6.49),
               (15.8,10.25,2.96,6.70),(45.8,10.73,3.15,6.85),(64.9,9.41,2.91,6.25),
               (73.4,6.72,2.63,5.35)],6.71,.080,CREAM,top=.90)
    cabin_windows('06 | Lower promenade',deck,'observation')
    front_glass('06 | Lower promenade',deck[0],.30,.87,3,'#beac87',t.CABIN,.08)
    for a,b in zip(deck[:4],deck[1:5]):
        q=t.quad(a,b,0)
        t.patch('07 | Rosewood promenade',q,.07,.93,.001,.999,.107,'#ae7957')
        for i in range(9):
            u=.10+i*.10
            t.patch('07 | Rosewood promenade',q,u,u+.005,.001,.999,.115,'#d5aa7c')
        for u in (.052,.938):
            t.patch('07 | Rosewood promenade',q,u,u+.010,.001,.999,.115,GOLD)
    # Bow garden roofs punctuate the long, low forecastle. Each occupies a real deckhouse footing.
    for yy,rx,ry,rz,floor in ((-47.2,4.83,8.70,4.61,5.60),(-19.70,6.01,11.30,6.01,6.36)):
        t.block('07 | Conservatory foundation',0,yy,floor,rx*1.98,ry*1.91,.65,rx*.62,SMOKE[0])
        glasshouse(0,yy,floor+.98,rx,ry,rz)
    for sg in (-1,1):
        for yy in (-58.85,-34.71,-31.70,-4.92):
            t.block('08 | Foredeck furniture',sg*3.39,yy,5.00+(yy+59)*.029,.92,1.38,.47,.18,t.BONE)
    # The aft hotel climbs in separate terraces with accessible set-backs, not on a full-length stack.
    for i,(a,b,w,z) in enumerate(((-6.5,69.2,10.08,6.10),(7.1,66.1,8.73,9.65),
                                    (19.3,60.6,7.44,13.16))):
        h=3.83
        steps=shell(f'09 | After hotel tier {i+1}',[(a,w*.42,z-.40,z+1.52),
                   (a+2.93,w*.68,z-.31,z+2.75),(a+8.91,w*.94,z-.29,z+h),
                   (b-10.33,w,z-.28,z+h+.08),(b-3.18,w*.87,z-.33,z+3.34),
                   (b,w*.65,z-.37,z+2.36)],5.59,.071,CREAM if i!=1 else BONE,top=.90)
        cabin_windows('10 | Sleeper suites',steps[1:],'sleeper' if i<2 else 'observation')
        sill('09 | Brass deck nosings',steps,.09,.31,.112,GOLD)
        if i<2:
            q=t.quad(steps[2],steps[3],0)
            t.patch('09 | Sun terraces',q,.05,.95,.013,.986,.112,'#af7e5c',bevel=.3)
            for u in (.09,.14,.86,.91):
                t.patch('09 | Sun terraces',q,u,u+.009,.015,.986,.119,'#d0a37b')
        front_glass('11 | Terrace drawing rooms',steps[0],.27,.86,5,'#baa487',t.CABIN,.083)
        # Curved railings along the forward corners bound a short promenade at each setback.
        for sg in (-1,1):
            points=[(sg*w*.44,a-3.31,z+.36),(sg*w*.76,a-1.27,z+.41),(sg*w*.89,a+3.48,z+.49)]
            for p,q in zip(points,points[1:]):
                t.rod('12 | Terrace railings',p,q,.086,SMOKE[0])
            for x,y,zp in points:
                t.rod('12 | Terrace railings',(x,y,zp-.66),(x,y,zp+.02),.079,SMOKE[0])
    # A raised bridge roof sits forward of the tall paired heat-exchanger funnels.
    bridge=shell('13 | Overhanging bridge',[ (22.50,5.63,15.19,16.93),(25.15,8.78,15.58,19.01),
                 (32.16,9.15,16.19,19.63),(36.20,6.93,16.11,19.03),(38.01,5.16,15.89,17.79)],
                 4.11,.072,BLUE,top=.90)
    cabin_windows('14 | Bridge windows',bridge,'pilot')
    front_glass('14 | Bridge windows',bridge[0],.26,.88,7,'#77a0a5',t.GLASS,.095)
    t.block('15 | Pilotage roof visor',0,28.97,19.50,17.21,6.86,.41,.99,SMOKE[0],CREAM[0])
    navigation_rig(0,29.41,19.75,1.2)
    for y,z,h in ((41.8,16.99,7.45),(53.05,16.95,5.86)):
        # A raked, tapered heat exchanger with a recessed louvered cap evokes a liner funnel.
        g='16 | Raked heat exchangers'
        bottom=[(-2.20,-4.20),(2.20,-4.20),(3.1,-2.8),(3.1,2.42),
                (1.98,3.65),(-1.98,3.65),(-3.1,2.42),(-3.1,-2.8)]
        tiers=[(0,1,0),(h*.19,1.03,.40),(h*.81,.86,2.32),(h,.83,2.85)]
        rr=[[Vector((x*s,y+dy*s+shift,z+elevation)) for x,dy in bottom] for elevation,s,shift in tiers]
        for i,(a,b) in enumerate(zip(rr,rr[1:])):
            for k in range(8):
                n=(k+1)%8
                q=(a[k],a[n],b[n],b[k])
                t.face(g,q,(INK,'#b66a4e',LINER[1])[i])
                if i==1:
                    t.patch(g,q,0,1,.84,.97,.027,GOLD)
                    if k in (2,6):
                        rising_sun(g,q)
        t.face(g,rr[-1],t.CHAR)
        for i in range(5):
            t.box(g,(0,y+2.83+(i-2)*.73,z+h+.042),(3.62,.25,.16),t.IRON)
    for sg in (-1,1):
        # The transfer halls project at midships and retain clear athwartship approaches.
        t.block('17 | Passenger reception',sg*11.53,1.70,-.33,4.34,14.3,4.69,.98,SMOKE[0],BONE[0])
        passenger_gate(1 if sg<0 else 2,sg,13.69,1.70,-.05,CREAM[0])
        for yy in (14.2,20.1,26,31.9,37.8,43.7):
            life_capsule(sg*13.09,yy,-3.74,sg)
        for y in (-26,-12):
            t.rod('18 | Forecastle side service rails',(sg*10.91,y,-2.01),
                  (sg*11.53,y+9.41,-2.01),.12,GOLD)
        # Each broad aft cheek contains two folded-flow drives and a replaceable outboard cooler.
        ex=sg*8.90
        pod=shell('19 | After drive nacelles',[(52.61,2.44,-3.85,-.16),(57.24,3.65,-4.66,1.49),
                  (65.81,4.18,-4.68,2.03),(75.49,3.84,-4.22,2.23),(81.42,3.21,-3.67,1.83)],
                  4.64,.081,SMOKE,ex)
        band('19 | After drive nacelles',pod,2,.44,.55,GOLD,.10)
        t.grille('19 | After drive nacelles',ex,71.04,2.22,3.83,6.89,8)
        for j,dx in enumerate((-1.44,1.44)):
            i=(1 if sg<0 else 3)+j
            t.engine_aperture('20 | Interline drive nozzles',ex+dx,81.84,-.84,1.32,1.93,1,True)
            t.socket(f'socket_engine_{i}',(ex+dx,81.92,-.84),(0,1,0))
    t.stencil('21 | Foredeck registry','S O L S T I C E',(0,-33.86,6.04),(1,0,0),(0,1,0),1.42,CREAM[0])


MODELS = {
    # Vertical construction datums keep authored berths and drives aligned when skids,
    # gratings or rail caps change the extreme height by a few millimetres.
    'hermod-alpha': (14.4,.31308,dispatch),
    'hermod-beta': (21.6,.11950,night_courier),
    'theia-alpha': (96,4.469086,commuter),
    'theia-beta': (164,7.079886,ocean_liner),
}


if __name__=='__main__':
    QA.mkdir(exist_ok=True,parents=True)
    filters=[key for key in MODELS if key in sys.argv]
    for key in filters or MODELS:
        length,datum,geometry=MODELS[key]
        t.build(key,length,geometry,QA,z_datum=datum)
