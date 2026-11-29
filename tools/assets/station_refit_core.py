"""Authored exterior and arrival architecture for the four major core ports."""
import json
import math

import station_builder as B


def paint(key, value):
    """Use the same linear paint for the editable material and packed glTF."""
    B.COLORS[key] = value
    material = B.M[key]
    material.diffuse_color = (*value, 1)
    nodes = material.node_tree.nodes
    nodes['Principled BSDF'].inputs['Base Color'].default_value = (*value, 1)
    mix = next((node for node in nodes if node.type == 'MIX_RGB'), None)
    if mix:
        mix.inputs[2].default_value = (*value, 1)


def folded(name, center, tangent, outline, depth, material):
    """Extrude a vertical shop/armor profile along its wall's thickness."""
    x, y, z = center
    tx, ty = tangent
    n = len(outline)
    verts = [(x + tx*u - ty*v, y + ty*u + tx*v, z+h)
             for v in (-depth/2, depth/2) for u, h in outline]
    faces = [tuple(range(n)), tuple(reversed(range(n, 2*n)))]
    faces += [(i, i+n, (i+1) % n+n, (i+1) % n) for i in range(n)]
    return B.mesh(name, verts, faces, material)


def wall_plate(name, center, tangent, width, height, depth, material, bevel):
    w, h = width/2, height/2
    c = min(bevel, w*.52, h*.48)
    return folded(name, center, tangent,
                  [(-w+c,-h),(w-c,-h),(w,-h+c),(w,h-c),(w-c,h),(-w+c,h),(-w,h-c),(-w,-h+c)],
                  depth, material)


def landing_sign(name, words, x, y, z, width, height, color='armor'):
    # Face the incoming ship. The raised opaque surround separates lettering
    # from its sill, even at the flight camera's normal depth precision.
    wall_plate(name+' registry fascia',(x,y,z),(1,0),width,height,.30,'dark',.28)
    B.text(name+' registry', words, (x,y-.17,z-height*.26),height*.76,color,extrude=0)


def panel_atlas(station_id):
    # The right-middle portion of Helix's atlas is unused by its planted parks,
    # roof cells and city facades. All other ports use the whole sheet.
    helix = station_id == 'helix'
    px = B.np.array(B.image.pixels[:],dtype=B.np.float32).reshape(1024,1024,4)
    if not helix:
        px[:,:,:3] = .91
    edge = 128 if helix else 256
    cells = []
    for i in range(12):
        x = (512 if helix else 0) + i%4*edge
        y = (512 if helix else 0) + i//4*edge
        tile = px[y:y+edge,x:x+edge,:3]
        tone = [.94,.90,.95,.88,.91,.96,.90,.94,.94,.90,.92,.95][i]
        tile[:] = tone
        def rect(x0,y0,x1,y1,color):
            tile[y0*edge//128:y1*edge//128,x0*edge//128:x1*edge//128] = color
        # Two-pixel gutters prevent the neighboring cell appearing in mipmaps.
        rect(2,2,126,4,.59);rect(2,124,126,126,.62)
        rect(2,4,4,124,.64);rect(124,4,126,124,.66)
        rect(5,5,122,6,.98)
        if i in (1,3,5,7):
            rect(12,83,116,85,.67);rect(37,85,39,122,.69)
        if i in (2,6):
            rect(18,18,111,99,.72);rect(20,20,109,97,.89)
            for j in range(5):
                rect(31,35+j*6,96,38+j*6,.40 if i==6 else .61)
        if i in (4,5,7):
            rect(12,12,34,16,(.95,.72,.36));rect(37,12,44,16,.55)
        if i in (8,9):
            # Separate fabricated bays across the broad inspection roofs.
            rect(12,32,117,34,.70);rect(75,34,77,120,.63)
            rect(15,90,43,92,.69);rect(15,85,28,87,.69)
        if i in (10,11):
            for u in (14,112):
                for v in (14,110):
                    rect(u,v,u+3,v+2,.55)
        cells.append([(x+4)/1024,(y+4)/1024,(x+edge-4)/1024,(y+edge-4)/1024])
    B.image.pixels.foreach_set(px.ravel())
    B.image.pack()
    for obj in B.parts:
        if helix and (obj.get('station_city_facade') or obj.get('station_atlas_cells') and
                      not obj.name.startswith(('Pressure deck shell','Ceramic pressure shield','Upper services cone',
                          'Command crown','Helix port sealed freight hold','Helix starboard sealed freight hold',
                          'Entrance shoulder','Landing hall entrance lintel','Shared landing hall roof'))):
            continue
        old = obj.name.lower()
        if 'roof' in old or 'crown' in old:
            variants=[8,9,4,8]
        elif any(word in old for word in ('panel','plating','slab','applique','faceplate','cladding','cuirass')):
            variants=[0,3,8,4,7,11]
        elif 'housing' in old or 'machine' in old:
            variants=[4,6,1,0]
        else:
            variants=[10,11,0,11,1]
        obj['station_atlas_cells']=json.dumps([cells[i] for i in variants])


def helix():
    paint('hull',(.085,.171,.197))
    paint('armor',(.68,.64,.50))
    paint('metal',(.19,.24,.25))
    paint('copper',(.47,.182,.065))
    paint('ochre',(.80,.395,.092))
    # Distinct inhabited drum, refinery mezzanine and thermal deck. Keep a
    # complete arc clear at the mouth of the atrium.
    for z,r in [(-24,27),(-5,39),(17,31)]:
        for i in range(8):
            a=i*math.tau/8
            if i==6 and z==-5:
                continue
            B.ring('Helix stepped drum cladding',r+.14,.66,z+.85,2.25,'copper' if i%4==1 else 'armor',
                   3,a+.069,a+math.tau/8-.069)
            B.ring('Helix belt lower reveal',r+.21,.50,z-.56,.43,'dark',
                   3,a+.067,a+math.tau/8-.067)
    for side in (-1,1):
        x=side*49
        for z in (18,40):
            B.box('Helix thermal manifold end casing',(x,13,z),(2.3,16.0,1.4),'copper',chamfer=.5)
        for y in (6.5,19.5):
            B.beam('Helix radiator diagonal tie',(x,y,19),(x-side*3,y,29),.52,'ochre')
            B.beam('Helix radiator diagonal tie',(x-side*3,y,29),(x,y,39),.52,'ochre')
        wall_plate('Helix commercial portal pilaster',(side*9.5,-43.56,-6.1),(1,0),4.0,13.0,
                   .5,'armor',.75)
        B.box('Helix door status trough',(side*9.5,-43.85,-5.5),(2.3,.24,.55),'dark')
        B.box('Helix door status bar',(side*9.5,-43.99,-5.5),(1.7,.12,.21),'cool')
    for i in range(8):
        a=i*math.tau/8
        c,sn=math.cos(a),math.sin(a)
        for adjust in (-.55,.55):
            # Cover actual longitudinal services between the crown and tower.
            B.beam('Helix crown service raceway',(15.7*c-adjust*sn,15.7*sn+adjust*c,37.1),
                   (11.0*c-adjust*sn,11.0*sn+adjust*c,41.0),.42,'copper')
    landing_sign('Helix arrival','HELIX',0,-43.57,-1.4,12,2.6)
    for obj in B.parts:
        if obj.name.startswith('Ceramic pressure shield'):
            # A broken course of ochre caps marks the service connection on
            # each drum. Most of the pressure street retains its ivory roof.
            suffix=obj.name.split('.')[-1]
            if suffix.isdigit() and int(suffix)%6==2:
                obj.data.materials[0]=B.M['ochre']
        if obj.name.startswith('Command deck band'):
            obj.data.materials[0]=B.M['copper']
        if obj.name.startswith('Elevator machinery'):
            obj.data.materials[0]=B.M['ochre']


def rook():
    for side in (-1,1):
        x=side*20
        # The guard PDC has its own exposed band at -4. The ramparts above it
        # angle back toward the command deck and carry a pale Concord face.
        for z,w,h in [(5.2,19.4,8.0),(15.1,20.3,10.6),(23.4,16.9,5.0)]:
            wall_plate('Rook bastion sloped cuirass',(x,-39.05,z),(1,0),w,h,1.8,'metal',1.6)
            wall_plate('Rook bastion ivory faceplate',(x,-40.04,z+.25),(1,0),w-1.6,h-1.35,.40,'armor',1.3)
        wall_plate('Rook forward casemate glazing',(x,-40.33,16),(1,0),12.7,2.0,.38,'dark',.46)
        for dx in [-5,-2.5,0,2.5,5]:
            B.box('Rook armored gallery dim viewport',(x+dx,-40.54,16),(1.55,.14,.65),'glass')
        for dx in [-5.4,5.4]:
            B.box('Rook bastion brass recognition stripe',(x+dx,-40.31,5.2),(1.24,.25,4.2),'ochre')
        for y in [-26,-9,8]:
            wall_plate('Rook lateral sloped cuirass',(side*32.2,y,10),(0,side),15.6,24,2.5,'metal',2.8)
            wall_plate('Rook lateral upper faceplate',(side*33.6,y,14.5),(0,side),14.1,11.0,.60,'armor',1.9)
            wall_plate('Rook lateral lower faceplate',(side*33.6,y,4.85),(0,side),12.8,6.6,.60,'hull',1.2)
            for dy in (-3.6,0,3.6):
                B.box('Rook cheek vent cell',(side*33.99,y+dy,14.0),(.33,1.8,1.0),'dark')
        # The outboard magazines carry faceted endcaps either side of the
        # head-on pressure door; they leave the flank battery's upper deck.
        wall_plate('Rook gun magazine forward shield',(side*38,-9.52,-9.2),(1,0),17.6,15.0,1.3,'metal',2.3)
        wall_plate('Rook gun magazine ceramic cheek',(side*38,-10.16,-8.4),(1,0),15.8,10.5,.55,'armor',2.2)
        for dx in (-4.5,0,4.5):
            B.box('Rook magazine thermal exhaust',(side*38+dx,-10.50,-8.6),(2.4,.5,1.3),'dark')
        for y in (24,31):
            B.box('Rook aft technical deck coaming',(side*16,y,-2.75),(11,3.9,.8),'metal',chamfer=.75)
        for z in (-7,2,11):
            wall_plate('Rook blast jamb actuator',(side*6.4,-43.56,z),(1,0),4.15,6.7,1.25,'metal',.75)
            B.box('Rook blast jamb piston',(side*6.4,-44.14,z),(2.7,.65,3.45),'hull',chamfer=.35)
        B.box('Rook guidance armature',(side*3.22,-43.54,4.0),(.83,.55,28.5),'ochre')
    # A compact operations cab sits between the two longitudinal batteries.
    B.pressure_building('Rook command watch citadel',[(35.7,0,-1,15,15),(38,0,-1,13,13),
                        (41,0,-1,9.5,9.5),(42,0,-1,9.5,9.5)],'hull',1.65)
    B.pressure_building('Rook sheltered watch glazing',[(41.75,0,-1,12,12),(42.25,0,-1,14,14),
                        (43.8,0,-1,14,14),(44.4,0,-1,12,12)],'dark',2.8)
    B.pressure_building('Rook watch cab armored cap',[(43.6,0,-1,14.5,14.5),(44.5,0,-1,14.5,14.5),
                        (45.4,0,-1,11.7,11.7)],'armor',2.9)
    for x in (-3.8,-1.3,1.3,3.8):
        B.box('Rook command cab glazed station',(x,-8.06,42.93),(1.7,.19,.66),'warm')
    landing_sign('Rook control','ROOK',0,-34.08,30.55,13.8,2.9,'ochre')
    for side in (-1,1):
        x=side*20
        # Spaced armor courses follow the slope of the bastion itself. Their
        # top edge terminates before the ring of the forward roof battery.
        for xoff in (-3.4,3.4):
            profile=[(-39.2,26.0),(-36.65,29.0),(-33.4,32.75),(-30.9,34.0)]
            vs=[(x+xoff+dx,y+offset,z) for offset in (-.32,.36)
                for y,z in profile for dx in (-1.35,1.35)]
            count=len(profile)
            faces=[]
            for i in range(count-1):
                k=2*i;back=2*count
                faces.extend([(k,k+1,k+3,k+2),(back+k+2,back+k+3,back+k+1,back+k),
                    (k+2,back+k+2,back+k,k),(k+1,back+k+1,back+k+3,k+3)])
            faces.extend([(0,back,back+1,1),(k+2,k+3,back+k+3,back+k+2)])
            B.mesh('Rook forward glacis strake',vs,faces,'armor')
        wall_plate('Rook lower bastion armored plug',(x,-38.85,-12.8),(1,0),17.5,6.5,1.1,'metal',1.2)
        for dx in (-5.3,-2.65,0,2.65,5.3):
            B.box('Rook heat exchanger vanes',(x+dx,-39.51,-12.9),(1.4,.40,3.20),'hull',chamfer=.12)
        for angle in (math.pi*.26,math.pi*.72):
            a=side*angle
            c,sn=math.cos(a),math.sin(a)
            B.beam('Rook reactor coolant armored riser',(6.8*c,6.8*sn,-45.5),(16.5*c,16.5*sn,-32.2),1.05,'metal')
            B.beam('Rook reactor coolant armored riser',(16.5*c,16.5*sn,-32.2),(18.1*c,18.1*sn,-25.6),1.05,'metal')


def argent():
    paint('hull',(.088,.14,.203));paint('armor',(.63,.63,.55))
    paint('metal',(.20,.25,.27));paint('ochre',(.86,.46,.052))
    # Ceramic segment caps and access covers follow the torus in both axes.
    # Leave the arrival module's front sector clear.
    for i in range(16):
        a=i*math.tau/16
        if i==12:
            continue
        step=math.tau/16
        B.ring('Argent ring upper spliced plating',60.0,10.4,11.83,1.35,'armor',4,a-step*.43,a+step*.43)
        B.ring('Argent outboard tool tunnel',64.18,3.0,5.9,6.25,'metal',4,a-step*.42,a+step*.42)
        B.ring('Argent workshop facade plating',65.29,1.15,5.7,4.70,'hull' if i%4 else 'ochre',4,a-step*.36,a+step*.36)
        B.ring('Argent lower supply bus',63.75,1.8,.9,.95,'ochre',4,a-step*.45,a+step*.45)
        x,y=61.4*math.cos(a),61.4*math.sin(a)
        B.box('Argent dorsal tool hatch',(x,y,12.54),(4.6,8.2,.66),'metal',yaw=a,chamfer=.65)
    # The original bridge cabin is the upper control gallery. Two parallel
    # lattice girders with bolted bogies carry it and the movable tool hoist.
    for y in (22.9,31.1):
        for z in (27.6,36.8):
            B.beam('Argent travelling crane ochre chord',(-32,y,z),(32,y,z),1.1,'ochre')
        for i in range(8):
            x=-32+8*i
            B.beam('Argent crane triangulated web',(x,y,27.6 if i%2==0 else 36.8),
                   (x+8,y,36.8 if i%2==0 else 27.6),.78,'ochre')
        for x in (-32,-16,0,16,32):
            B.beam('Argent crane frame post',(x,y,27.4),(x,y,36.9),.62,'metal')
    for x in (-32,-16,0,16,32):
        B.beam('Argent crane cross frame',(x,22.65,36.8),(x,31.35,36.8),.80,'metal')
    for side in (-1,1):
        B.pressure_building('Argent traversing gantry bogie',[(25,side*31.5,27,5,11),
                (27,side*31.5,27,7,12),(30,side*31.5,27,7,12)],'ochre',1.15)
        B.beam('Argent crane electrical chase',(side*51.6,27,6),(side*32,27,28.4),.95,'ochre')
        for y in (-37,-12,13,38):
            x=side*32.4
            tip=(x-side*5,y+1.7,22.6)
            B.beam('Argent service arm shoulder',(x,y,20.7),(x+side*2.85,y,26.7),1.35,'ochre')
            B.beam('Argent service arm plated forearm',(x+side*2.85,y,26.7),tip,1.74,'metal')
            B.box('Argent clamping tool head',tip,(2.15,2.6,2.35),'ochre',chamfer=.5)
            for shift in (-.86,.86):
                B.beam('Argent clamping tool tine',(tip[0],tip[1]+shift,22.1),(tip[0]-side*.8,tip[1]+shift,20.4),.35,'dark')
        for z in (13.0,18.1):
            B.box('Argent service workshop side cassette',(side*63.2,0,z),(2.0,20,3.15),'hull',chamfer=.55)
        B.box('Argent foundry terrace loadshoe',(side*10.1,-58.6,3.0),(3.0,20.5,6.7),'metal',chamfer=.75)
        for y in (-66,-58,-50):
            B.box('Argent terrace yellow bumper',(side*11.5,y,2.9),(1.1,3.2,6.0),'ochre',chamfer=.4)
    landing_sign('Argent berth','ARGENT',0,-70.12,12,14.8,3.2)
    B.pressure_building('Argent yardmaster bridge',[(33.1,0,54,22,11),(34.5,0,54,24,12),
                        (36.6,0,54,24,12),(37.7,0,54,19,9)],'dark',2.1)
    B.box('Argent yardmaster bridge roof',(0,54,37.5),(21,10,.80),'armor',chamfer=1.6)
    for x in (-8,-4,0,4,8):
        B.box('Argent gantry control sun visor',(x,47.93,35.7),(3.2,.45,.90),'glass')


def gatehouse():
    paint('hull',(.091,.177,.195));paint('armor',(.60,.66,.62))
    paint('metal',(.16,.21,.23));paint('ochre',(.84,.42,.073))
    # The bonded magazine wings are sealed, heavily framed cassettes.
    # Transfer to the inspection floor runs inside the older warehouses.
    for side in (-1,1):
        x=side*25
        for y in (-6,6,18):
            B.pressure_building('Gatehouse bonded vault compartment',[
                (-13.4,x,y,11.5,10.9),(-10.6,x,y,18.0,11.3),(1.4,x,y,18.0,11.3),
                (6.0,x,y,12.2,10.5),(6.75,x,y,10.4,9.6)],'hull',1.4)
            B.pressure_building('Gatehouse armored vault saddle',[
                (2.6,x,y,16.8,9.2),(6.5,x,y,12.6,9.2),(7.2,x,y,11.5,8.6)],'armor',.85)
            B.box('Gatehouse vault thermal service plate',(x,y,7.28),(6.3,5.5,.42),'metal',chamfer=.4)
            wall_plate('Gatehouse lateral transfer cassette',(side*34.05,y,-4.5),(0,side),9.0,8.5,
                       .8,'metal',1.0)
            wall_plate('Gatehouse sealed bonded shutter',(side*34.46,y,-4.5),(0,side),7.3,6.25,
                       .36,'dark',.65)
            for z in (-6.4,-4.5,-2.6):
                B.box('Gatehouse shutter reinforcement',(side*34.69,y,z),(.32,6.7,.37),'armor')
            B.box('Gatehouse transfer station status',(side*34.45,y,-.62),(.32,3,.38),'ochre')
        # These solid cheek housings carry the front examination gantry.
        B.pressure_building('Gatehouse forward examination buttress',[
            (-14.4,side*18.0,-25.5,8.5,16.0),(-11.6,side*18.0,-26.6,9.5,18.0),
            (-1.3,side*18.0,-26.6,9.5,18.0),(3.1,side*18,-25.8,7.5,16.8)],'hull',1.5)
        wall_plate('Gatehouse inspection portal cladding',(side*18,-35.3,-6.1),(1,0),7.4,12.4,.9,'armor',1.1)
        wall_plate('Gatehouse inspection beacon housing',(side*18,-35.86,-6.1),(1,0),4.5,6.8,.60,'metal',.65)
        for z in (-7.8,-6.2,-4.6):
            B.box('Gatehouse amber inspection signal',(side*18,-36.19,z),(2.9,.19,.62),'ochre')
        for y in (-30,-20):
            B.beam('Gatehouse front vault haunch',(side*20,y,-6),(side*14,y,5.45),1.4,'metal')
    B.pressure_building('Gatehouse customs bridge lower barbette',[(13.6,0,15,22,16),
                (17.5,0,15,25,18),(21.2,0,15,17.4,13),(23.1,0,15,17.4,13)],'hull',2.4)
    B.pressure_building('Gatehouse customs control room',[(22.6,0,15,18,12.7),(24.4,0,15,27.6,17.6),
                (27.3,0,15,27.6,17.6),(28.2,0,15,25.5,16.4)],'glass',2.8)
    B.pressure_building('Gatehouse control bridge upper plating',[(27.25,0,15,28.8,18.5),
                (28.0,0,15,28.8,18.5),(30.1,0,15,23,14)],'armor',2.7)
    for x in (-10,-6,-2,2,6,10):
        B.box('Gatehouse bridge glazing divider',(x,6.10,25.7),(.40,.39,3),'metal')
        B.box('Gatehouse bridge occupancy lamp',(x+.68,6.10,24.6),(.70,.25,.35),'warm')
    for x in (-9,9):
        B.box('Gatehouse stepped customs roof',(x,-22.0,6.1),(9.6,20,.88),'armor',chamfer=1.35)
        B.box('Gatehouse roof access panel',(x,-21.6,6.73),(5.7,11.7,.55),'metal',chamfer=.8)
        for dy in (-3,0,3):
            B.box('Gatehouse roof vent channels',(x,-21.6+dy,7.05),(4.6,1.15,.34),'dark')
    B.pressure_building('Gatehouse bonded control gantry',[(-.15,0,-34.75,32.7,5.1),(2.3,0,-35.3,35,5.2),
                (4.4,0,-34.7,31,4.6),(5.3,0,-34.4,28,4.4)],'ochre',1.0)
    landing_sign('Gatehouse inspection','CUSTOMS   12',0,-37.96,2.30,19.0,2.6)
    for x in (-13.8,13.8):
        B.box('Gatehouse gate guidance lamp',(x,-37.94,2.2),(3,.3,.63),'cool')
    # Mount the original traffic dish on the new roof so its reflector remains
    # exposed. Its column still intersects the administration at its foot.
    for obj in B.parts:
        if obj.name.startswith('Traffic control antenna'):
            obj.location.z+=12.0
        elif obj.name.startswith('Antenna mounting column'):
            for v in obj.data.vertices:
                if v.co.z>19: v.co.z+=12.0


DESIGNS = {
    'helix': (helix,'Segmented refinery drums, copper heat manifolds and a signed commercial atrium.'),
    'rook': (rook,'Layered Concord bastion cuirasses, flank magazine shields and an elevated watch bridge.'),
    'argent': (argent,'Segmented assembly torus, triangulated traveling crane and articulated service tools.'),
    'gatehouse-twelve': (gatehouse,'Stepped control tower, shielded bonded vaults and an illuminated inspection gantry.'),
}


def apply(station_id, metadata):
    build, description = DESIGNS[station_id]
    start=len(B.parts)
    build()
    panel_atlas(station_id)
    architecture=metadata['architecture']
    architecture.update(revision='core-ports-refit-v1',refit=description,refitParts=len(B.parts)-start)
