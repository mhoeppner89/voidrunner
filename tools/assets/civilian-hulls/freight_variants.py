"""Blender sources for six merchant-fleet variants. All six share one merchant-yard atlas.

python3 tools/assets/civilian-hulls/freight_variant_paint.py
blender -b --python-exit-code 1 -P tools/assets/civilian-hulls/freight_variants.py -- aegir-alpha --render
"""
from pathlib import Path
import json
import math
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import freight as yard
from freight import (
    AXIAL, UP, beam, body, cargo, cowl, cross, drive, exterior_dock, heavy_door,
    label, loft, pad, pipe, rail, sideplate, socket, surface, turning,
)
from mathutils import Matrix, Vector


SIDES = (-1, 1)
ATHWART = (1, 0, 0)
OUTPUT = yard.ROOT / 'output/civilian-polish/freight'
ENAMEL = 'naval'
FLEET_NO = 0


def plate(section, facet):
    if facet in (0, 1, 7):
        return 'gun'
    if facet in (2, 6):
        return ENAMEL
    if facet == 4:
        return 'ivory'
    return 'porcelain' if section == 0 else 'cream'


def house(x,y,z,w,l,h,number):
    yard.house(x,y,z,w,l,h,number,ENAMEL,'reg'+str(FLEET_NO))
    code='code'+str(FLEET_NO)
    marking=pad('Roof identification enamel',x,y-l*.196,z+h*.507,w*.46,l*.15,.16,code,'gun',.045)
    # In the yard frame +Y runs aft. Lettering read from the bow has port on the reader's right.
    tx,_,tw,_=yard.RECT[code]
    roof_uv=marking.data.uv_layers.active.data
    for loop in marking.data.polygons[-1].loop_indices:
        roof_uv[loop].uv.x=(2*tx+tw)/1024-roof_uv[loop].uv.x
    for side in SIDES:
        # The navigation lights sit below the visor and clear the forward windscreens.
        pad('Navigation lamp housing',x+side*w*.424,y-l*.126,z+h*.343,
            w*.069,l*.19,.32,'gun')
        pad('Running lamp',x+side*w*.427,y-l*.135,z+h*.343+.20,
            w*.043,l*.089,.16,'red' if side<0 else 'green','iron',.035)
        pad('Bridge heat extractor',x+side*w*.201,y+l*.262,z+h*.55,
            w*.177,l*.15,.29,'exchanger','gun',.055)


def fin(name,x,y,z,side,span,length,rise):
    yard.fin(name,x,y,z,side,span,length,rise,'exchanger','heat')
    # The fluid manifolds feed the broad faces from the root. Separate ribs also read at a grazing angle.
    for t in (.27,.55,.78):
        start=Vector((x+side*span*.05,y+length*t,z+rise*.05))
        end=Vector((x+side*span*.79,y+length*(.13+.83*t),z+rise*.84))
        lip=Vector((-rise*side,0,span)).normalized()*.34
        beam('Cooler supply rib',start+lip,end+lip,.35,'iron',.24)


def wrist(name,base,tip,width,height,paint,mark='porcelain'):
    base,tip=Vector(base),Vector(tip)
    beam(name,base,base.lerp(tip,.66),width,paint,height)
    beam(name+' · wear band',base.lerp(tip,.66),base.lerp(tip,.81),width,mark,height)
    beam(name,base.lerp(tip,.81),tip,width,paint,height)


def raked_panel(name,x,w,y0,y1,z0,z1,skin):
    # A raised service cover follows a sloping deck instead of stepping off it at either end.
    outline=yard.footprint(x,(y0+y1)/2,w,y1-y0,min(w,y1-y0)*.13)
    top=[(xx,yy,z0+(z1-z0)*(yy-y0)/(y1-y0)+.36) for xx,yy in outline]
    return loft(name,[[(xx,yy,zz-.50) for xx,yy,zz in top],top],'iron',('gun',skin))


def gusset(name,x,y,z,side,span,height,paint):
    # A folded plate joins a horizontal land to an upright on the same x station.
    poly=[(-span,0),(span,0),(span,.17*height),(.21*span,height),(-.21*span,height),(-span,.17*height)]
    return loft(name,[[(x+side*dx,y+a,z+b) for a,b in poly] for dx in (0,.42)],
                'iron',(paint,paint))


def valve(name,x,y,z,r):
    turning(name+' gland',(x,y,z),UP,[(0,.58*r),(.24*r,.63*r),(.39*r,.30*r),
            (.86*r,.29*r)],'heat',12,('iron','iron'))
    cz=z+.85*r
    # Open rim and three spokes expose the stem rather than closing the wheel with an end cap.
    ring=[(x+r*math.cos(i*math.tau/14),y+r*math.sin(i*math.tau/14),cz) for i in range(14)]
    pipe(name+' handwheel',ring+[ring[0]],.20*r,'yardorange',6)
    for i in range(3):
        a=math.tau*i/3
        beam(name+' spoke',(x,y,cz),(x+r*math.cos(a),y+r*math.sin(a),cz),.15*r,'heat',n=6)


def steps(x, y, z, side, height=2.2):
    """Low open boarding step and the two pieces of handrail flanking its collar."""
    pad('Pressure-collar gangway', x, y, z-height, 3.2, 9.7, .5, 'deck')
    for sense in SIDES:
        rail('Recessed berth handrail', (x+side*1.46, y+sense*2.86, z-height+.23),
             (x+side*1.46, y+sense*4.50, z-height+.23))
        beam('Platform bracket', (x-side*1.4, y+sense*3.7, z-height-1.25),
             (x+side*1.25, y+sense*3.7, z-height-.24), .46, 'iron')


def dorsal_berth(x, y, z):
    point = heavy_door('Dorsal tender hatch', x, y, z, UP, 2.44)
    socket('socket_dock_1', point, UP)
    for side in SIDES:
        pad('Approach stripe', x+side*3.08, y, z+.06, .37, 4.7, .12, 'guide')


def service_panels(x, y, z, width, length):
    for side in SIDES:
        pad('Punch-out inspection panel', x + side*.244*width, y, z,
            width*.42, length*.85, .42, ENAMEL if side < 0 else 'porcelain')
        pad('Heat exchanger slots', x + side*.244*width, y+.16*length, z+.25,
            width*.29, length*.25, .14, 'machine', 'iron')


def fork_tip(x, front, width, height, length):
    body('Replaceable rail shroud', x,
         [(front, -.35, width*.78, height*.69), (front+length*.24, 0, width, height),
          (front+length*.78, 0, width, height), (front+length, -.4, width*.78, height*.72)],
         plate, ('machine', 'gun'))
    service_panels(x, front+length*.5, height*.50, width*.87, length*.76)
    for side in SIDES:
        pad('Rail alignment lamp', x+side*width*.26, front+length*.31,
            height*.50+.32, width*.17, length*.16, .2, 'gold')


def horizontal_packs(x, y, z, width, length, height, index):
    # Turn an actual standard pallet cartridge about its twistlocks with every detail attached.
    group = yard.group
    count = len(group.objects)
    cargo(0, 0, 0, width, length, height, index, small=True)
    matrix = Matrix.Translation(yard.native((x, y, z))) @ Matrix.Rotation(math.pi/2, 4, 'Z')
    for part in list(group.objects)[count:]:
        part.data.transform(matrix)


def straddle():
    label('01 · Twin loading hulls and exposed raft')
    for side in SIDES:
        x = side*24
        body('Continuous buoyancy and power hull', x,
             [(-64, -1.4, 5.8, 5.8), (-59, -.8, 9.8, 9.5), (-48, -.5, 11.1, 11.3),
              (-39, -1.0, 8.4, 9), (24, -1.0, 9.3, 9.7), (38, -.2, 13, 13),
              (50, 0, 14, 13), (56, 0, 12, 10)], plate, ('machine', 'iron'))
        for y in (-54, -42, 21, 34):
            service_panels(x, y, 5 if y in (-54, -42) else 4.7, 7, 8)
        beam('Portal wheel rail', (x,-44,4.08), (x,29,4.08), 1.4, 'iron', 1.1)
        beam('Insulated portal bus', (x+side*2.2,-36.5,3.59),(x+side*2.2,24,3.59),.57,'heat',n=8)
        for yy in (-28,-17,-6,5,16):
            pad('Conductor saddle',x+side*2.2,yy,3.54,1.1,.64,.73,'gun')
        for y in (-33, -12, 10, 29):
            sideplate('Outer sill scupper', side, 28.54, y, -2.4, 8.2, 2.2, 'machine', .55)
    exterior_dock(-29.5, -48, -.4)
    steps(-29.6, -48, -.4, -1)
    for y in (-46, -23.8, -.9, 21.8):
        beam('Bottom transverse girder', (-24,y,-5.0), (24,y,-5.0), 2, 'iron', 2.6)
        for side in SIDES:
            beam('Load-spreading knee', (side*7,y,-4.2), (side*23,y,-6.4), 1.3, 'grey')
    for side in SIDES:
        beam('Open raft centre sill', (side*6.1,-45,-5.2), (side*6.1,34,-5.2), 1.35, 'iron', 1.6)
    for k, y in enumerate((-35, -12, 11)):
        for side in SIDES:
            x = side*10.2
            if k == 0 and side < 0:
                pad('Vacant transshipment cradle', x, y, -4.08, 17.4, 18.4, .9, 'grill')
                for dy in (-7, -2.3, 2.3, 7):
                    beam('Transfer roller', (x-7.4,y+dy,-3.37), (x+7.4,y+dy,-3.37),
                         1.0, 'heat', n=8)
                continue
            cargo(x, y, -.02, 18.7, 20.6, 8.6, (2*k+(2 if side<0 else 1))%6)
            if k == 2 or k == 0:
                cargo(x, y, 8.75, 18.7, 20.6, 8.65, 4 if k==2 else 0)
    label('02 · Rail-mounted lifting portals')
    for k, y in enumerate((-35, 16)):
        for side in SIDES:
            x = side*24
            body('Four-wheel crane bogie', x,
                 [(y-6, 4.7, 2.7, 2.1), (y-3.7,5.4,5.8,3.6),(y+4,5.4,5.8,3.6),
                  (y+6,4.7,2.7,2.1)], 'naval')
            for dy in (-4.0, 4.0):
                wrist('Gantry leading A-leg',(x,y+dy,5.8),(side*21,y,20),2.20,1.85,'naval')
                turning('Portal truck axle', (x+side*1.75,y+dy,4.8), (side,0,0),
                        [(0,1.37),(1.52,1.37),(1.74,.91)], 'gun', 12, ('iron','heat'))
            gusset('Boxed leg footing',x+side*2.3,y,5.25,side,3.45,4.0,'naval')
            beam('Portal crosshead knee',(side*21.4,y,16.9),(side*16.4,y,20.2),1.22,'porcelain',1.4)
        for dy in (-1.70,1.70):
            beam('Travelling overhead box girder', (-22,y+dy,20.5), (22,y+dy,20.5), 1.45, 'crane', 2.65)
        for x in range(-20, 22, 8):
            beam('Overhead frame cross-stay',(x,y-1.8,20.9),(x+4,y+1.8,20.9),.62,'iron')
        tx = -10.2 if k == 0 else 8.7
        pad('Moving two-drum hoist', tx, y, 19.6, 8.6, 6.4, 3.0, 'naval','gun')
        for dy in (-1.28,1.28):
            turning('Hoist drum and flanges',(tx,y+dy,20.80),ATHWART,
                    [(-3.3,1),(-2.91,1),(-2.78,.67),(2.67,.67),(2.8,1),(3.22,1)],
                    lambda j,i:'heat' if j==2 else 'iron',12,('gun','gun'))
        pad('Travelling hoist gearbox',tx+3.4,y,20.7,2.1,4.5,1.78,'warning','naval')
        bottom = 4.4 if k == 0 else 14.7
        for dx in (-2.6,2.6):
            for dy in (-1.3,1.3):
                beam('Tensioned hoist fall', (tx+dx,y+dy,18.8),(tx+dx,y+dy,bottom),
                     .20,'iron',n=6)
        pad('Suspended lifting spreader',tx,y,bottom,9.5,4.5,1.0,'yardorange','iron')
        for dx in (-4.1,4.1):
            for dy in (-1.71,1.71):
                pad('Spreader twistlock shoe',tx+dx,y+dy,bottom-.55,1.0,.88,.64,'gun')
    label('03 · Raised aftercastle and four drive pods')
    body('Transverse machinery and crew deck',0,[(23,0,31,8),(30,1,49,13),(44,1.2,48,15),
         (53,0,36,12),(57,-1,25,9)],plate)
    house(0,37.7,10.6,25.8,18.8,10.5,0)
    for side in SIDES:
        for number,(x,y,z,r) in enumerate(((side*23.0,43.2,-1.7,5.6),(side*12.6,45.5,-3,4.15))):
            drive(x,y,z,r,64-y, 1+number+(2 if side>0 else 0))
        raked_panel('Stern cooling trunk',side*16.8,6.9,34.5,44.3,8.21,8.64,'exchanger')
        raked_panel('Aft valve chest',side*11.0,6.3,46.1,51.8,8.03,6.41,'patch')
        sideplate('Amidships freight registry',side,28.6,-7,.14,11.4,2.07,'reg0',.25)
    return dict(displayName='Aegir Straddle', role='side-loading block carrier', nominalLength=128,
                cargo='Eight bulk containers and one open loading cradle beneath travelling gantries',
                dock='Port forward loading hull', operatorBrief='Orbital depots lift standard cargo blocks directly across the open deck with two travelling portal cranes.')


def reel_wheel(x, y, z, radius, side):
    # Closed annulus with an empty hub-to-rim sector between each pair of spokes.
    segments = 28
    points, faces, tiles = [], [], []
    for dx, fraction in [(-.72,.88),(-.72,.975),(-.42,1),(.43,1),(.72,.975),(.72,.88)]:
        for k in range(segments):
            a = 2*math.pi*k/segments
            points.append((x+dx, y+radius*fraction*math.cos(a), z+radius*fraction*math.sin(a)))
    for j in range(6):
        for i in range(segments):
            a=j*segments+i; b=j*segments+(i+1)%segments
            c=((j+1)%6)*segments+(i+1)%segments; d=((j+1)%6)*segments+i
            faces.append((a,b,c,d))
            tiles.append(('porcelain' if i%14 in (2,3,4) else 'naval') if j in (0,2,4) else 'heat')
    surface('Open flanged cable reel',points,faces,tiles)
    for k in range(8):
        a = 2*math.pi*k/8
        beam('Reel flange spoke',(x,y+2.5*math.cos(a),z+2.5*math.sin(a)),
             (x,y+.935*radius*math.cos(a+.21),z+.935*radius*math.sin(a+.21)),1.55,'naval',1.65)
    turning('Detachable spindle cap',(x,y,z),(side,0,0),[(0,3.55),(1.25,3.7),(2.1,2.7)],
            'grey',16,('iron','socket'))


def winding(y,z,r,skin):
    # One helical length of cable. At the same azimuth each turn sits beside its neighbour.
    radius=r*.79
    turns=17
    pitch=30/turns
    steps=24*turns
    points=[]; faces=[]
    for k in range(steps+1):
        angle=math.tau*k/24
        centre=Vector((-15+pitch*k/24,y+radius*math.cos(angle),z+radius*math.sin(angle)))
        outward=Vector((0,math.cos(angle),math.sin(angle)))
        for j in range(7):
            a=math.tau*j/7
            points.append(centre+Vector((pitch*.485*math.cos(a),0,0))+outward*(pitch*.51*math.sin(a)))
    for k in range(steps):
        for j in range(7):
            a=k*7+j; b=k*7+(j+1)%7
            faces.append((a,b,b+7,a+7))
    surface('Single spiral winding',points,faces,[skin]*len(faces),smooth=True)
    turning('Wound layers and reel barrel',(0,y,z),ATHWART,
            [(-17,2.4),(-16,10),(-15,radius-.59),(15,radius-.59),(16,10),(17,2.4)],
            skin,24,('gun','gun'),True,True)


def spindle():
    label('01 · Hammerhead wheelhouse and forward tensioner')
    body('Plough-shaped cable lead and forepeak',0,[(-98,-1.3,15,7),(-93,0,29,12),
         (-78,1,31,15),(-69,2,17,10),(-61,3,9.7,9)],plate,('machine','gun'))
    house(0,-83.7,6.4,29.4,19.9,10.2,0)
    for side in SIDES:
        cowl('Protected fairlead sponson',side*15,-84,-.3,21,6.3,9.2,'naval')
        for y in (-89,-80.2):
            turning('Twin bronze guide capstan',(side*15,y,3.15),UP,
                    [(0,1.65),(.62,1.86),(.93,1.34),(2.91,1.33),(3.15,1.8),(3.65,1.8)],
                    lambda j,i: 'heat' if j in (1,2,3) else 'iron',14,('gun','patch'))
    exterior_dock(-14.7,-84,6.33)
    steps(-14.7,-84,6.33,-1,2.35)
    label('02 · Continuous high triangular truss and maintenance passage')
    for side in SIDES:
        beam('Main open box chord',(side*6.8,-69,5.6),(side*6.8,71,5.6),1.9,'naval',2.15)
        beam('Fore transition horn',(side*6.8,-69,5.6),(side*7.5,-76,4.8),2.25,'grey')
        beam('Rising truss entrance',(0,-56,15.8),(side*5,-74,6.1),1.62,'grey')
    beam('Top chord pressure passage',(0,-59,15.8),(0,71,15.8),3.05,'porcelain',2.46,n=8)
    for k in range(11):
        a=-66+k*12; b=a+12
        for side in SIDES:
            beam('Alternating Warren web',(side*6.8,a,5.65),(0,b if k%2==0 else a,15.7),1.1,'iron')
            if k%2:
                beam('Alternating Warren web',(0,a,15.7),(side*6.8,b,5.65),1.1,'iron')
        beam('Spreader cross tie',(-6.8,a,5.65),(6.8,a,5.65),1.32,'grey')
        if k%3 == 1:
            pad('Trunk service hatch',0,a,17.15,2.6,4.1,.42,'cream')
    label('03 · Cable reels and opposed spindle bearings')
    for k,(y,r) in enumerate(((-33,15.9),(22,17.4))):
        # Full drums can turn without their windings meeting the low truss chords.
        z=-12.4
        winding(y,z,r,'woundCopper' if k==0 else 'wireJacket')
        for side in SIDES:
            x=side*17.0
            reel_wheel(x,y,z,r,side)
            for dy in (-13.4,13.4):
                beam('Load pin hanger',(side*6.6,y+dy,6.0),(side*20.5,y+dy,6.0),2.0,'grey',2.3)
                wrist('Spindle suspension yoke',(side*20.5,y+dy,6.0),(side*20.5,y,z),2.48,2.65,'naval')
                turning('Gudgeon wear cap',(side*20.35,y+dy,5.78),(side,0,0),
                        [(0,1.93),(.91,1.93),(1.23,1.27)],'iron',12,('gun','yardorange'))
            turning('Lockable outer bearing',(side*18.3,y,z),(side,0,0),[(0,3.0),(2.8,3.0),(3.6,2.18)],
                    'iron',12,('gun','gauge'))
            pad('Bearing brake caliper',side*20.3,y+3.32,z+1.35,2.65,3.37,3.3,'yardorange','gun')
            pipe('Brake hydraulic line',[(side*20.55,y+3.9,z+2.5),(side*20.55,y+6.7,z+6),
                 (side*20.55,y+12.8,5),(side*17.8,y+13.4,6.5)],.37,'woundCopper',8)
    label('04 · Aft payout winch and propulsion')
    body('Thrust casting',0,[(52,6.9,10.8,7),(63,4.5,22,14),(74,1,35,20),
         (84,.1,29.5,17),(91,-1,20.6,12)],plate,('gun','machine'))
    for side in SIDES:
        cowl('Engine heat-rejection hood',side*10.7,73,5.7,24,10.1,10.0,'soot')
        drive(side*12.5,72.5,-.3,6.5,25.5,1 if side<0 else 2)
        fin('Coolant vane',side*14.1,71,4.9,side,8.2,17.0,8.7)
        for yy in (59,64):
            beam('Fairlead frame',(side*3.8,yy,9.2),(side*3.8,yy,15.5),.9,'grey')
        raked_panel('Final drive access cover',side*3.7,4.6,76.4,84.4,10.43,8.40,'patch')
    for yy in (59,64):
        beam('Aft payout roller',(-4.2,yy,15.0),(4.2,yy,15.0),2.2,'heat',n=12)
    drive(0,75.67,-5.2,4.7,20.3,3)
    return dict(displayName='Aegir Spindle',role='orbital cable transport',nominalLength=196,
                cargo='Two transverse reels on independent load pins beneath a triangular spine',
                dock='Port side of the forward crew deck', operatorBrief='Construction crews transport large power and mooring cables on removable reels and pay them out through the stern fairlead.')


def crossdock():
    label('01 · Open-ended transfer fork')
    for side in SIDES:
        x=side*15.2
        fork_tip(x,-39,6.9,7.4,10.8)
        beam('Milled underfloor rail',(x,-31.2,-2.9),(x,22,-2.9),4.5,'terminal',4.0)
        beam('Recessed roller track',(x,-29,-.95),(x,19,-.95),2.35,'iron',1.0)
        for k,y in enumerate((-22,-10,2,14)):
            turning('Pinion and overrun roller',(x,y,-1.25),AXIAL,
                    [(-1.5,1.35),(-1.1,1.65),(1.1,1.65),(1.5,1.35)],'iron',12)
            sideplate('Latch head and service hatch',side,17.5,y,-2,4.4,2.2,
                      'warning' if k==3 else 'exchanger',.55)
            if side<0:
                beam('Cross-carrier',(-15.7,y-4,-3.1),(15.7,y-4,-3.1),1.6,'iron',1.6)
    for k,y in enumerate((-22,-10,2)):
        horizontal_packs(0,y,2.48,9.8,29.6,6.55,(4,0,2)[k])
        for side in SIDES:
            x=side*16
            pad('Reversible pallet carriage',x,y,.12,2.9,8.5,1.0,'terminal','iron')
            pad('Removable end lock',x,y,.93,2.52,3.4,1.16,'warning','iron')
            for off in (-2.9,2.9):
                turning('Pallet cam and pivot',(x+side*.89,y+off,.58),(side,0,0),
                        [(0,.69),(.65,.75),(.79,.45)],'gun',10,('gun','heat'))
    pad('Exposed transverse roller tray',0,12.2,-1.2,29.5,8.6,1.3,'grill')
    for x in (-12,-7,-2,3,8,13):
        beam('Crossfeed roller',(x,8.7,-.34),(x,15.7,-.34),1.1,'heat',n=10)
    label('02 · Asymmetric transfer house and elevated pilot stand')
    body('Cast rear pressure hull',0,[(14.5,-.85,15.8,6.4),(17.6,0,31.6,9.0),
         (22,1,36,13),(29,1,35.7,13),(34,-.4,28,10),(36,-1,18,7)],plate)
    tower=8.1
    body('Tall starboard cargo tower',tower,[(16.1,6.5,6.8,11.6),(19.2,8.8,11.3,16),
         (27.4,8.8,11.3,16),(31.6,6.1,8,11)],plate,('crew','machine'))
    for z in (9.4,12.55):
        for side in SIDES:
            sideplate('Tower watch gallery',side,side*tower+5.65,23.3,z,7.4,.78,'windows',.15)
    house(tower,22.8,18.6,17,16.1,7.6,1)
    for side in SIDES:
        wrist('Tower brace',(tower+side*4.6,24.8,13.6),(tower+side*7.9,27.6,5.0),1.3,1.45,'terminal')
    pad('Tower walkaround landing',tower,23.2,13.49,12.7,10.5,.42,'deck','porcelain')
    rail('Tower service landing rail',(tower+6.05,18.9,13.72),(tower+6.05,27.1,13.72),.82)
    for yy in (20.1,26.2):
        gusset('Landing knee',tower+5.48,yy,11.3,1,1.01,2.0,'terminal')
    cowl('Port cargo-handling compressor',-8.7,24.6,6.6,14.1,12.4,6,'soot')
    for x in (-11.6,-6.1):
        turning('Twin cable recovery drum',(x,24.2,9.2),UP,[(0,2.35),(.66,2.6),
                (.92,2.1),(2.42,2.1),(2.66,2.65),(3.08,2.6)],'heat',14,('gun','socket'))
        pipe('Haulage drum control line',[(x,22.8,9.5),(x,20.7,9.5),(x,18.3,5.9),
             (x,16.4,3.5),(x,15.2,2.3)],.43,'woundCopper',8)
    raked_panel('Port winch servicing hatch',-7.1,8,28.7,33.4,7.54,5.23,'patch')
    exterior_dock(-17.88,28,.8)
    steps(-17.8,28,.8,-1)
    label('03 · Rear thrust and auxiliary steering pods')
    for side in SIDES:
        drive(side*10.5,25.3,-1.6,4.75,13.7,1 if side<0 else 2)
        cowl('Outboard manoeuvring pack',side*18.1,21.1,1.4,10.6,4.6,4.4,'terminal')
    return dict(displayName='Portunus Crossdock',role='cross-loading berth feeder',nominalLength=78,
                cargo='Three broadside-removable cartridges and an exposed powered roller tray',
                dock='Outer port pressure hull beside the cargo tower',operatorBrief='Busy transshipment yards use the side-loading cartridges, reversible crossfeed rollers and high starboard pilot stand to exchange pallets at short berths.')


def pressure_bottle(name,x,y,z,r,length,skin='insulation'):
    # Ellipsoidal pressure heads with a long straight barrel and continuous wrapped paint.
    profile=[(-.5*length,.10*r),(-.493*length,.33*r),(-.475*length,.59*r),
             (-.448*length,.79*r),(-.406*length,.94*r),(-.35*length,r),
             (.35*length,r),(.406*length,.94*r),(.448*length,.79*r),(.475*length,.59*r),
             (.493*length,.33*r),(.5*length,.10*r)]
    turning(name,(x,y,z),AXIAL,profile,skin,28,('iron','iron'),True,True)
    for s in SIDES:
        yy=y+s*length*.305
        turning('Split retaining hoop',(x,yy,z),AXIAL,[(-.64,r-.09),(-.42,r+.21),
                (.42,r+.21),(.64,r-.09)],lambda j,i:'iron' if j==1 else 'heat',24,('iron','iron'))
        turning('Head inspection plug',(x,y+s*length*.496,z),(0,s,0),
                [(0,r*.15),(.34,r*.17),(.51,r*.13)],'iron',14,('iron','socket'))


def swivel(y, top=-2.4):
    beam('Drawbar and umbilical trunk',(0,y-4.6,top-1.75),(0,y+4.6,top-1.75),4.2,'gun',3.2)
    turning('Flanged swivel bearing',(0,y,top-3.85),UP,[(0,2.65),(.8,3.8),(1.4,3.8),
            (1.66,2.95),(3.23,2.95),(3.57,3.64),(4,3.64)],'heat',16,('gun','socket'))
    for side in SIDES:
        pipe('Flexible jumper',[(side*2.3,y-4,top),(side*3.3,y-1.8,top+.4),
             (side*3.45,y+1.8,top+.4),(side*2.3,y+4,top)],.54,'iron',8)


def switchyard():
    label('01 · Forward road tractor and clear outboard drives')
    body('Armoured cab and drawbar tongue',0,[(-67,-.48,10.5,5.8),(-62,.6,19.5,9.6),
         (-53,1.2,25,13.5),(-40,.5,25.8,12.5),(-31,-.4,18,10),(-23,-1.8,6.6,5.4)],plate)
    house(0,-51.3,8.95,20.4,20,8.5,1)
    raked_panel('Tractor foredeck utility hatch',0,7.4,-63.9,-60.6,4.49,5.73,'terminal')
    dorsal_berth(0,-31.7,4.18)
    for side in SIDES:
        x=side*21.5
        for yy in (-47,-38):
            beam('Outrigger thrust beam',(side*8.6,yy,0),(x,yy+4.8,-1.7),2.96,'grey',3.6)
        cowl('Forward tractor nacelle',x,-40.4,-.25,27.2,11.2,12,'terminal')
        service_panels(x,-42.2,5.56,7.7,12)
        drive(x,-36,-1.3,5.27,21,1 if side<0 else 2)
        fin('Steering heat vane',x+side*3.6,-37.2,.0,side,5.8,12.7,-5.1)
        turning('Forward nacelle intake',(x,-53.83,-.25),(0,-1,0),[(0,3.55),(1.12,3.86),
                (1.22,3.14),(.65,2.8)],lambda j,i: ('iron','yardorange','black')[j],
                12,('gun','machine'))
        for dz in (-1.3,0,1.3):
            beam('Nacelle inlet louvre',(x-2.4,-54.69,-.25+dz),
                 (x+2.4,-54.69,-.25+dz),.22,'iron',.26)
        sideplate('Tractor service stripe',side,26.95,-40.4,-.37,11.8,2.35,'slider',.21)
    for k,y in enumerate((-8,20,48)):
        label('0%d · Detachable wagon, bolster and load'%(k+2))
        swivel(y-14)
        body('Independent load-bearing wagon keel',0,[(y-11.5,-3.1,6.8,4.4),(y-9,-2.9,16.0,4.6),
             (y+8,-2.9,16,4.6),(y+11.5,-3.1,6.8,4.4)],'gun')
        for side in SIDES:
            x=side*10.1
            beam('Wagon outside sill',(x,y-10.8,-.86),(x,y+10.8,-.86),2.12,'terminal',2.3)
            sideplate('Wagon frame reporting panel',side,11.15,y,-.82,8.6,1.37,
                      'slider' if k==1 else 'terminal',.17)
            for off in (-9.4,9.4):
                beam('Load bolster',(0,y+off,-2.65),(x,y+off,-.8),1.71,'iron',2.1)
                pad('Disconnect clamp',x,y+off,.58,2.3,2.5,.83,'warning')
                wrist('Pallet keeper', (x+side*.36,y+off,.58),(x-side*.47,y+off,3.35),
                      .96,1.05,'terminal')
        if k in (0,2):
            for side in SIDES:
                x=side*5.4
                cargo(x,y,3.38,9.35,19.45,8,(2 if k==0 else 3)+(1 if side>0 else 0))
            if k==2:
                cargo(0,y,9.83,12.4,16.5,4.8,0)
        else:
            for side in SIDES:
                pressure_bottle('Cold-chain module',side*4.98,y,3.78,4.47,21.3)
            for yy in (-7.1,7.1):
                beam('Cold-chain pipe bridge',(-8.3,y+yy,5.9),(8.3,y+yy,5.9),1.05,'grey')
            pad('Heat exchanger head',0,y,6.2,3.2,10.3,2.7,'machine')
    label('05 · Tail van and train connections')
    body('Tail utility and rear control van',0,[(57.3,-2.2,7.4,4.6),(59,0,14,8.1),
         (64.4,.3,15.7,8.7),(67,-.1,12.8,7.15)],plate,('gun','machine'))
    service_panels(0,63,4.55,11.5,6.3)
    for side in SIDES:
        turning('Tail lamp mask',(side*4.6,66.8,.8),AXIAL,
                [(0,1.0),(.18,.94)],'iron',10,('gun','red'))
    return dict(displayName='Portunus Switchyard',role='articulated pallet train',nominalLength=134,
                cargo='Three separately coupled pallet cars for stacked crates or pressure modules',
                dock='Dorsal tender hatch behind the tractor wheelhouse',operatorBrief='The forward tractor pulls interchangeable pallet cars between depots. Each drawbar carries its own swivel bearing and flexible services.')


def scoop(x, front, z, width, height, length, sweep=0):
    """A real recessed intake. The last face is behind the lip and the louvre bars."""
    shell=[cross(x,front,z,width,height,.16),cross(x,front+.27,z,width*.81,height*.74,.16),
           cross(x+sweep*.20,front+length*.19,z+.06*height,width*.64,height*.57,.16)]
    pts=[p for ring in shell for p in ring]
    faces=[]; tiles=[]
    for k in range(2):
        for j in range(8):
            faces.append((k*8+j,k*8+(j+1)%8,(k+1)*8+(j+1)%8,(k+1)*8+j))
            tiles.append(('porcelain' if j in (3,4,5) else 'oxide') if k==0 else 'black')
    faces.append(tuple(range(16,24)));tiles.append('machine')
    surface('Gasketed induction mouth',pts,faces,tiles)
    outer=[cross(x,front+.055,z,width*.998,height*.998,.16),
           cross(x+sweep*.26,front+length*.28,z+.09*height,width*1.02,height*1.11,.16),
           cross(x+sweep*.70,front+length*.70,z+.11*height,width*.77,height*.89,.16),
           cross(x+sweep,front+length,z+.12*height,width*.5,height*.65,.16)]
    pts=[p for ring in outer for p in ring]
    faces=[];tiles=[]
    for k in range(3):
        for j in range(8):
            faces.append((k*8+j,k*8+(j+1)%8,(k+1)*8+(j+1)%8,(k+1)*8+j))
            tiles.append(('oxide' if j in (2,3,5,6) else 'porcelain' if j==4 else 'gun')
                         if k==0 else plate(k,j))
    faces.append(tuple(range(24,32)));tiles.append('iron')
    surface('Tapered intake housing',pts,faces,tiles)
    for dz in (-.19,0,.19):
        beam('Scoop louvre blade',(x-width*.345,front+.71,z+dz*height),
             (x+width*.345,front+.71,z+dz*height),height*.055,'iron',height*.08)
    if width>17:
        for side in SIDES:
            beam('Mouth stiffener',(x+side*width*.22,front+.63,z-height*.30),
                 (x+side*width*.22,front+.63,z+height*.30),height*.06,'grey')
    pad('Removable pump hood',x+sweep*.38,front+length*.40,z+height*.62,width*.54,length*.26,.54,'exchanger')
    for side in SIDES:
        pipe('Intake bypass tube',[(x+side*width*.36+sweep*.25,front+length*.27,z+height*.55),
             (x+side*width*.34+sweep*.35,front+length*.38,z+height*.58),
             (x+side*width*.28+sweep*.60,front+length*.64,z+height*.52),
             (x+side*width*.22+sweep*.70,front+length*.72,z+height*.41)],.044*width,'heat',8)


def bulb(x,y,z,r,skin):
    # These short pressure hulls are welded in eight gores with a reinforced equator.
    meridian=[(-.999,.076),(-.973,.232),(-.898,.438),(-.745,.672),(-.48,.877),
              (-.22,.976),(0,1),(.22,.976),(.48,.877),(.745,.672),(.898,.438),(.973,.232),(.999,.076)]
    turning('Short transfer tank', (x,y,z), AXIAL, [(r*1.29*a,r*b) for a,b in meridian],
            skin,32,('iron','iron'),True,True)
    for f,rr in ((-.48,.877),(0,1),(.48,.877)):
        yy=y+f*r*1.29
        turning('Equatorial tank strap',(x,yy,z),AXIAL,[(-.65,r*rr+.035),(-.44,r*rr+.33),
                (.44,r*rr+.33),(.65,r*rr+.035)],lambda j,i:'gun' if j==1 else 'heat',
                32,('gun','gun'))
    for s in SIDES:
        turning('Tank inspection head',(x,y+s*r*1.264,z),(0,s,0),[(0,r*.16),(.49,r*.18),
                (.73,r*.14)],'heat',16,('gun','socket'))
    turning('Blowdown valve flange',(x,y,z+r-.1),UP,[(0,1.8),(.52,1.9),(.63,1.2)],
            'iron',12,('iron','gun'))
    valve('Tank isolation',x,y,z+r+.50,1.13)


def estuary():
    label('01 · Broad crescent induction header')
    body('Low collection pump keel',0,[(-47.7,-2.3,16,5.4),(-43,-2.1,26,9),
         (-30,-2.3,33,12),(-16,-3,23,9),(8,-3,20.7,8.8),(32,-2,24,10)],plate)
    scoop(0,-52.4,-1.6,29.4,10.5,22)
    for side in SIDES:
        x=side*24.8
        scoop(x,-60,-2.1,16.1,12.0,29,-side*6.8)
        beam('Intake wing carry-through',(side*7.4,-39,-3),(x,-47,-3.7),4.9,'grey',6.5)
        pipe('Leading gas transfer bend',[(side*25.4,-38,2.7),(side*24.5,-30.4,3.1),
             (side*21,-25.2,2.7),(side*20.5,-14,1.3)],2.2,'heat',10)
    label('02 · Trefoil tank saddles and crossover gallery')
    for idx,(x,y,r) in enumerate(((-24.2,2,12.3),(0,-10.6,13.5),(24.2,2,12.3))):
        z=1.3 if idx!=1 else 2.0
        bulb(x,y,z,r,'insulation' if idx==1 else 'process')
        for dy in (-7.2,7.2):
            beam('Tank bed crossarm',(0,y+dy,-5.4),(x+(4 if x>=0 else -4),y+dy,-8.2),
                 3.0,'gun',3.65)
        pipe('Individual pump suction',[(x,y-r*1.30,z),(x,y-r*1.63,z),(x*.83,y-r*1.88,-2.0),
             (x*.73,-33,-2.0)],1.63,'copper',10)
        if x!=0:
            s=1 if x>0 else -1
            pipe('Outboard discharge riser',[(x+s*4.9,y+2,z+r*.91),(x+s*6.9,y+5,z+r),
                 (x+s*6.8,y+14,z+r*.71),(x+s*1.4,23,5.2),(x*.70,29,5.2)],1.61,'heat',10)
            for dy in (-6.4,6.4):
                beam('Tank seat gusset',(x*.52,y+dy,-4.8),(x,y+dy,-8.7),2.4,'grey')
                # Paired sliding shoes take the hoop load without welding the tank to its bed.
                turning('Cradle tie pin',(x+s*r*.78,y+dy,z-r*.48),(s,0,0),
                        [(0,1.64),(.73,1.74),(.91,1.21)],'iron',12,('gun','heat'))
            for yy,rise in ((6.2,.965),(10.2,.845)):
                turning('Riser split clamp',(x+s*6.88,y+yy,z+r*rise),(0,1,-.40),
                        [(-.24,.92),(-.15,1.09),(.24,1.09),(.36,.93)],'iron',10)
    for side in SIDES:
        beam('Forward cradle casting',(side*7.6,-24,-5.4),(side*21.5,-11,-5.9),3.9,'grey',4.6)
    label('03 · Afterhouse and condensate offload fittings')
    body('Wide pump room and aftercastle',0,[(11,-1.8,16,9),(20,-.1,29,14.5),
         (27,1.0,47,17),(38,1.0,46,17),(46,-.2,32,12),(52,-1,22,9)],plate)
    house(0,30.7,11.4,24.3,19.4,9.8,2)
    exterior_dock(-23.4,31,.85)
    steps(-23.4,31,.85,-1)
    for side in SIDES:
        x=side*16.3
        service_panels(x,31.4,9.68,7.7,10.4)
        raked_panel('Pump-room forward access cover',side*8.8,5.7,22.1,26,7.84,9.20,'exchanger')
        raked_panel('Purge compressor deck lid',side*8.5,6.2,40.3,45.1,8.22,6.22,'patch')
        for yy in (22.6,38):
            turning('Externally capped discharge coupling',(side*20.15,yy,6.7),UP,
                    [(0,1.36),(.66,1.36),(.87,1.85),(1.39,1.85),(1.51,1.18)],'heat',12,('gun','socket'))
        pipe('Twin outlet manifold',[(side*17.6,22.6,8.2),(side*18.8,24.7,8.7),
             (side*18.8,35.8,8.7),(side*17.6,38,8.2)],.87,'woundCopper',10)
        valve('Transfer shutoff',side*18.8,26,8.68,.93)
    label('04 · Stern cooling planes and twin drives')
    for side in SIDES:
        drive(side*13.3,38.8,-.8,6.02,21.2,1 if side<0 else 2)
        cowl('Low-profile coolant head',side*17.9,40.1,2.5,18.4,9.2,9.3,'soot')
        fin('Swept transfer cooler',side*17.4,34.9,1.12,side,15.6,16.5,-4.5)
        fin('Short lower cooler',side*15.6,37.2,-3.31,side,8.8,11.9,-5.9)
    return dict(displayName='Rán Estuary',role='gas collection and transfer tanker',nominalLength=120,
                cargo='Three short pressure vessels abreast behind a broad three-mouth collection header',
                dock='Port side of the aftercastle beside the offload couplings',operatorBrief='Transfer crews collect gas through a shallow crescent of intakes and can isolate each of the three vessels during tender offloads.')


def distiller(x,y,base,r,h):
    stages=[(0,r*.77),(.035*h,r*1.10),(.075*h,r*1.10),(.10*h,r),(.32*h,r),
            (.48*h,r),(.66*h,r),(.73*h,r),(.79*h,r*.91),(.85*h,r*.70),
            (.87*h,r*.58),(.93*h,r*.58),(.95*h,r*.51),(.986*h,r*.28),(h,.12*r)]
    turning('Vertical fractionating column',(x,y,base),UP,stages,
            lambda j,i:('porcelain' if j in (5,8,9) else 'oxide' if 2<=j<=10 else 'iron'),
            24,('gun','iron'),True,True)
    for k,pct in enumerate((.29,.54,.73)):
        z=base+h*pct
        rr=r*(1.03 if k<2 else .99)
        turning('Distillation tray header',(x,y,z),UP,[(-.56,rr),(-.41,rr+.24),
                (.41,rr+.24),(.56,rr)],lambda j,i:'gun' if j==1 else 'heat',24)
    for side in SIDES:
        xx=x+side*r*.83
        yy=y-r*.69
        return_x=max(-7.5,min(7.5,x+side*1.14*r))
        pipe('External return line',[(x+side*.36*r,y-r*.34,base+.9*h),(xx,yy,base+.81*h),
             (xx,yy,base+.25*h),(return_x,y-r*.82,base+.17*h),
             (return_x,y-r*.82,base-.10)],.78,'copper',10)
        for level in (.34,.62):
            turning('Split return pipe clamp',(xx,yy,base+h*level),UP,
                    [(-.18,.47),(-.1,.64),(.18,.64),(.24,.47)],'iron',10)
        valve('Return isolation',return_x,y-r*.82,base+1.0,.78)
    # Fixed ladder, top platform and caged access break up the cylindrical outline.
    for side in SIDES:
        beam('Column ladder stringer',(x+side*.63,y+r+.3,base+.5),
             (x+side*.63,y+r+.3,base+h*.72),.17,'iron',n=6)
    for k in range(1,int(h*.68/1.32)+1):
        zz=base+k*1.32
        beam('Column ladder rung',(x-.63,y+r+.34,zz),(x+.63,y+r+.34,zz),.17,'iron',n=6)
    pad('Inspection landing',x,y+r+.2,base+h*.72,3.4,2.5,.37,'grill')
    rail('Landing guard',(x-1.46,y+r+1.34,base+h*.72+.2),
         (x+1.46,y+r+1.34,base+h*.72+.2),.83)


def fractionator():
    label('01 · Long-range collection bow and navigation deck')
    body('Raked forebody',0,[(-88,-.8,6.8,6.3),(-84,-.3,12.3,9.5),(-72,1.1,18.8,14.3),
         (-57,1.4,19.5,14.9),(-46,-.3,14.8,11),(-32,-1.35,11.2,8.4)],plate)
    house(0,-65.6,9.25,19.1,20.6,9.33,2)
    for side in SIDES:
        x=side*12.35
        scoop(x,-83.8,-2.4,10.7,10,22,-side*1.1)
        beam('Pump crossbeam',(side*3,-68,-2.2),(x,-69.6,-1.9),3.14,'grey',4.0)
        pipe('High pressure feed',[(x,-64.6,1.15),(x,-58,1.15),(x*.70,-51.1,3.3),
             (x*.70,-37,3.3)],1.75,'heat',10)
    exterior_dock(-9.52,-64.5,8.9)
    steps(-9.52,-64.5,8.9,-1)
    label('02 · Belly cargo vessel and lateral condensate cells')
    pressure_bottle('Insulated main product tank',0,0,-4.5,9.05,102.8,'process')
    for side in SIDES:
        x=side*11.62
        beam('Longitudinal processing deck girder',(side*7.6,-46,3.1),
             (side*7.6,59,3.1),2.69,'grey',2.5)
        for j,yy in enumerate((-27.6,-1.7,24.1)):
            pressure_bottle('Individually valved product cell',x,yy,-1.93,4.56,22.5)
            for offset in (-6.9,6.9):
                beam('Cell retainer',(side*5.3,yy+offset,.74),(x,yy+offset,-5.7),1.47,'iron')
            pipe('Condensate drain',[(x,yy-10.5,.21),(x,yy-10,2.4),(side*8.4,yy-9.5,4.5),
                 (side*6.5,yy-9.5,5.8)],.84,'copper',8)
        for yy in (-36,-10.4,15.5,39.8):
            beam('Processing platform carry-through',(0,yy,4.7),(x,yy,3.8),1.6,'grey')
        for start,end in ((-39,-31),(-16,-8.8),(7.8,14.1),(30,39)):
            pad('Service aisle kick plate',side*8.35,(start+end)*.5,6.43,.48,end-start,.46,'porcelain')
            rail('Process deck edge rail',(side*8.31,start,6.56),(side*8.31,end,6.56))
    pad('Continuous raised processing platform',0,0,5.34,17.3,86.3,2.12,'deck','grey')
    label('03 · Three-stage distillation plant')
    for x,y,r,h in ((-2.4,-23.5,6.15,20.8),(2.1,-1.8,7.2,31.2),(-1.6,22.5,5.4,23.9)):
        distiller(x,y,6.22,r,h)
    for x in (-6.6,6.6):
        pipe('Vapour return to aft condenser',[(x,-33.8,6.6),(x,-29,8.4),(x,33.4,8.4),
             (x,38.6,6.7),(x,48.3,6.7)],1.22,'heat',10)
    for p in (((-2.4,-23.5,26.4),(-2.4,-21.6,29.4),(-2.4,-13.8,29.4),(1.9,-8.7,27.3)),
              ((2.1,-1.8,35.6),(2.1,2.7,38.6),(2.1,10.4,38.6),(-1.6,14.6,32.0),(-1.6,20.0,28.9))):
        pipe('Overhead distillate line',p,1.28,'copper',12)
    label('04 · Stern condenser banks, machinery flat and drives')
    body('Condenser engine room',0,[(37,0,13.5,8.6),(44,.8,20,13.4),(56,1.7,29,18.0),
         (68,1.2,27,16),(75,-.8,23,11),(79,-1,19,9)],plate)
    for side in SIDES:
        cowl('Power conditioning case',side*9.8,55.2,6.64,20,7.2,7.8,'soot')
        raked_panel('Condenser machinery room lid',side*3.55,5.5,52.4,63.2,9.86,9.83,'exchanger')
        for jj,yy in enumerate((45.9,56.6,67.3)):
            x=side*(12.8 if jj==1 else 11.7)
            turning('Condenser suspension',(x,yy+3.0,4.1),(side,0,0),[(0,2),(1.38,2.24),
                    (2.2,1.65)],'grey',12)
            fin('Raked condenser blade',x,yy,4.4,side,8.6 if jj!=1 else 10.9,
                9.0,13.0 if jj!=1 else 17.0)
        drive(side*9.1,66,-1.5,5.66,22,1 if side<0 else 2)
    return dict(displayName='Rán Fractionator',role='deep-lane gas refinery',nominalLength=176,
                cargo='One belly vessel and six segregated product cells under three distillation columns',
                dock='Port wheelhouse airlock above the forward pumps',operatorBrief='Survey fleets fractionate mixed gas far from port. Three distillation columns return feed to stern condensers and keep the resulting products in separate cells.')


BUILDERS = {
    'aegir-alpha': straddle, 'aegir-beta': spindle,
    'portunus-alpha': crossdock, 'portunus-beta': switchyard,
    'ran-alpha': estuary, 'ran-beta': fractionator,
}

if __name__ == '__main__':
    args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    OUTPUT.mkdir(parents=True, exist_ok=True)
    yard.YARD=yard.ROOT/'authoring/models/aegir-alpha/yard'
    yard.RECT=json.loads((yard.YARD/'regions.json').read_text())
    yard.PAGE_HEIGHT=1472
    for hull in [a for a in args if not a.startswith('--')] or BUILDERS:
        FLEET_NO=list(BUILDERS).index(hull)
        ENAMEL=('naval','terminal','oxide')[FLEET_NO//2]
        yard.build(hull,'--render' in args,BUILDERS[hull],OUTPUT)
