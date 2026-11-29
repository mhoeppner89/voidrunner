"""Build six purpose-designed industrial sister ships using the merchant yard's tooling.

Run from the repository with Blender -b --python-exit-code 1 -P this_file [-- ship-id ...].
Every hull has its own pressure structure, work equipment and certified station views.
"""
from pathlib import Path
import json
import math
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import industry as yard
from industry import (
    AMBER, BITE, BRASS, CYAN, DARKPLATE, FRAME, GREY, GRILLE, HAZARD, IRON, LIGHT,
    OCHRE, ORANGE, PLATE, RECESS, RUBBER, RUST, STEEL, WARM, WHITE, V,
    antenna, barrel, cargo, casing, claw_blade, crane_beam, facing, hull,
    patch, pipe, piston, pivotx, pivotz, roof_plate, shaft, solid, strut,
    toolhand, worklamp,
)
from mathutils.bvhtree import BVHTree

QA = yard.ROOT / 'output/civilian-polish/industry'
TEXTURES = yard.SOURCE / 'dvergr-alpha/support/paint'
OXIDE, OXBLOOD, CLAY, BUFF, YELLOW, COAL, STRAW, IVORY = range(36,44)
PETROL, MIST, DEEP, SIGNAL = range(44,48)
CHROME, HARDFACE, DIAGONALS, HOSE, MILL_STEEL, COPPER = range(54,60)
PORT_LIGHT, STBD_LIGHT, ARMED_LIGHT, CAB_GLASS = range(60,64)
SCHEMES = {
    # Shared stock fittings pick up the finish of the yard that fitted them.
    'dvergr': {PLATE: OXIDE, GREY: OXBLOOD, WARM: BUFF, LIGHT: BUFF,
               ORANGE: CLAY, OCHRE: CLAY, STEEL: CHROME, BITE: HARDFACE, 32: CAB_GLASS},
    'khepri': {PLATE: YELLOW, GREY: COAL, WARM: STRAW, LIGHT: IVORY,
               ORANGE: YELLOW, OCHRE: YELLOW, STEEL: CHROME, BITE: HARDFACE, 28: CAB_GLASS},
    'daedalus': {PLATE: PETROL, GREY: DEEP, WARM: MIST, LIGHT: IVORY,
                 ORANGE: SIGNAL, STEEL: CHROME, BITE: HARDFACE, 35: CAB_GLASS},
}


def shell(name, stations, deck, side, trim, register=None, band=None):
    """Large colour blocks wrap from the shoulder onto the flank of each hull section."""
    rr = hull(name, stations, FRAME)
    for i in range(len(stations)-1):
        for f in (0, 1, 2, 3, 5, 6, 7):
            paint=deck[i] if isinstance(deck,tuple) else deck
            flank=side[i] if isinstance(side,tuple) else side
            tint=paint if f in (0,1,7) else flank if f in (2,6) else COAL
            patch(name+' armour', rr, i, f, tint, .04, .96, .035, .965, .062)
        if i == band:
            # A slanted flash joins across the centreline. It drops back along
            # the shoulder and finishes squarely at the edge of the skirt.
            for f,near,far in ((0,.21,.21),(1,.21,.43),(2,.43,.56),(6,.56,.43),(7,.43,.21)):
                flash(name+' fleet sash',rr,i,f,near,far,.21,trim)
                flash(name+' keyline',rr,i,f,near+.245,far+.245,.047,COAL)
    if register is not None:
        patch(name+' yard number', rr, len(stations)//2-1, 0, register, .18, .70, .41, .87, .16)
    return rr


def flash(name,rr,i,face,near,far,width,paint):
    a,b=rr[i],rr[i+1]
    j=(face+1)%len(a)
    p=[a[face].lerp(b[face],near),a[j].lerp(b[j],far),
       a[j].lerp(b[j],far+width),a[face].lerp(b[face],near+width)]
    center=sum(a+b,V((0,0,0)))/(2*len(a))
    facing(name,p,paint,sum(p,V((0,0,0)))/4-center,.106)


def beacon(name,x,y,z,side,paint=None):
    """A low, armoured signal with a visible top and outboard lens."""
    tile=paint or (PORT_LIGHT if side<0 else STBD_LIGHT)
    casing(name+' bezel',x,y,z,.63,1.53,.49,COAL)
    casing(name+' lens',x+side*.17,y,z+.18,.38,1.04,.29,tile)


def dock(y,z,r=1.55):
    yard.dock(y,z,r)
    # A pilot arriving underneath sees the two pale target rails and the
    # forward-pointing chevrons, even when the whole keel is in shadow.
    for s in (-1,1):
        x=s*(r+1.08)
        casing('Berth approach rail',x,y,z-.04,.53,6.54,.34,COAL)
        casing('Berth alignment paint',x,y+.41,z-.226,.34,3.46,.073,IVORY)
        casing('Berth alignment lamp',x,y-1.80,z-.225,.32,.66,.075,ARMED_LIGHT)
        a=(x,y-3.25,z-.22); b=(x-s*.72,y-2.66,z-.22)
        strut('Berth forward fiducial',a,b,.23,.12,IVORY,1)
        # Gas service fittings are recessed between the skids and outside
        # the clear approach cylinder surrounding the docking fixture.
        for off in (-.44,.44):
            at=x+s*.77
            shaft('Berth umbilical socket',(at,y+off,z+.04),(at,y+off,z-.20),.27,paint=IRON,n=10)
            shaft('Berth keyed cap',(at,y+off,z-.20),(at,y+off,z-.23),.19,paint=COPPER,n=8)


def nacelle(name,x,y,z,w,l,h):
    yard.nacelle(name,x,y,z,w,l,h)
    s=1 if x>0 else -1
    # The radiator shroud overlaps its side hatch. Recess the fines in the
    # darker plate and leave a small witness mark by the quick-release end.
    face=x+s*(w*.5+.18)
    a=y-l*.30; b=y-l*.067
    q=[(face,a,z+h*.16),(face,b,z+h*.16),(face,b,z-h*.08),(face,a,z-h*.08)]
    facing(name+' side radiator mouth',q,GRILLE,(s,0,0),.026)
    for t in (0,.51,1):
        yy=a+(b-a)*t
        strut(name+' radiator mullion',(face+s*.04,yy,z-h*.09),(face+s*.04,yy,z+h*.17),.12,.15,MILL_STEEL,1)
    casing(name+' hatch release',face+s*.05,b+l*.027,z,.17,.22,h*.21,IVORY)
    # A stepped stripe around the outer shoulder carries the same colour
    # as the dorsal bank and breaks up the large pod from a rear quarter.
    casing(name+' service datum',x+s*w*.19,y-l*.23,z+h*.5+.125,w*.071,l*.18,.15,IVORY)


def lateral_jets(rr,section,face,r):
    # Shallow, dark throats sit inside a chamfered white frame. The local
    # panel plane follows the taper of the forebody on each side.
    a,b=rr[section],rr[section+1]
    j=(face+1)%len(a)
    center=a[face].lerp(a[j],.5).lerp(b[face].lerp(b[j],.5),.52)
    fore=(b[face]-a[face]).normalized()
    normal=(a[j]-a[face]).cross(b[face]-a[face]).normalized()
    if normal.x*center.x<0: normal=-normal
    for offset in (-1.1,1.1):
        foot=center+fore*(r*offset)+normal*.095
        shaft('Lateral stationkeeping jet lining',foot,foot+normal*.035,r*.95,paint=RECESS,n=12)
        barrel('Lateral stationkeeping jet lip',foot,foot+normal*.23,
               [(0,r*.92),(.7,r),(1,r*.89),(1,r*.64),(.16,r*.53),(0,r*.53)],
               [IRON,IVORY,MILL_STEEL,IRON,RECESS,FRAME],12)


def moved_bridge(builder, offset):
    """Retain the shipyard's production wheelhouse as a complete fitted assembly."""
    count = len(yard.parts)
    builder()
    delta = yard.native(offset)
    for part in yard.parts[count:]:
        for vertex in part.data.vertices:
            vertex.co += delta


def rail(name, a, b, radius, paint):
    shaft(name, a, b, radius, paint=paint, n=8)


def ring(name, a, b, radius, wall, paint, n=20):
    barrel(name, a, b, [(0,radius*.95),(.17,radius),(.83,radius),(1,radius*.95),
                         (1,radius-wall),(.83,radius-wall*1.08),(.17,radius-wall*1.08),(0,radius-wall)],
           [IRON,paint,STEEL,paint,IRON,FRAME,IRON,paint], n)


def lattice(name, a, b, w, h, count, paint=OCHRE):
    """A four-chord box truss. External webs are visible through the boom."""
    a,b=V(a),V(b)
    _,_,side,up=yard.axis_basis(a,b)
    if up.z<0: up=-up
    for s in (-1,1):
        off=side*s*w*.5
        for z in (-1,1):
            strut(name+' chord',a+off+up*z*h*.5,b+off+up*z*h*.5,.34,.39,paint,1)
        for i in range(count):
            near=a.lerp(b,i/count)+off
            far=a.lerp(b,(i+1)/count)+off
            sign=1 if i%2 else -1
            strut(name+' diagonal',near+up*sign*h*.47,far-up*sign*h*.47,.23,.30,paint,1)
        for i in range(count+1):
            q=a.lerp(b,i/count)+off
            strut(name+' vertical',q-up*h*.5,q+up*h*.5,.24,.24,IRON,1)
    for i in range(count+1):
        v=a.lerp(b,i/count)-up*h*.5
        strut(name+' floor tie',v-side*w*.5,v+side*w*.5,.29,.29,IRON,1)


def deck_drums(name,x,y,z,width,radius,turns=10):
    """Transverse cable winch with separate windings and drum cheeks."""
    shaft(name+' mandrel',(x-width*.60,y,z),(x+width*.60,y,z),radius*.46,paint=IRON)
    for s in (-1,1):
        xx=x+s*width*.56
        shaft(name+' drum flange',(xx-.2,y,z),(xx+.2,y,z),radius*1.15,paint=OCHRE,n=16)
        casing(name+' drive housing',xx+s*.30,y,z-radius*.17,.67,radius*1.65,radius*1.9,GREY)
    for j in range(turns):
        xx=x-width*.5+width*(j+.5)/turns
        shaft(name+' cable winding',(xx-width*.45/turns,y,z),(xx+width*.45/turns,y,z),radius,paint=MILL_STEEL,n=16)


def hatch(name,x,y,z,w,h,outward,tile):
    """Framed split-leaf closure on a transverse bulkhead."""
    casing(name+' surround',x,y,z,w,.43,h,IRON)
    for s in (-1,1):
        casing(name+' door',x+s*w*.22,y+outward*.25,z,w*.42,.22,h*.81,tile)
        casing(name+' lock tab',x+s*w*.30,y+outward*.39,z-h*.15,w*.105,.11,h*.13,BRASS)
    casing(name+' indicator',x+w*.30,y+outward*.45,z+h*.27,w*.115,.09,h*.065,AMBER)


def bucketwheel(x,y,z,r):
    # Open spoke web and hollow scoop backs, with teeth on the leading lip.
    center=V((x,y,z))
    transverse=V((1,0,0))
    shaft('Bucket wheel hub', center-transverse*2.8,center+transverse*2.8,1.49,paint=IRON)
    for s in (-1,1):
        xx=x+s*1.96
        ring('Bucket wheel rim',(xx-.14,y,z),(xx+.14,y,z),r*.79,.69,BUFF,30)
        shaft('Bucket wheel gearbox',(x+s*2.51,y,z),(x+s*2.91,y,z),1.55,1.33,OXIDE,16)
        shaft('Bucket wheel shaft cover',(x+s*2.91,y,z),(x+s*3.06,y,z),.94,.76,BUFF,12)
        for j in range(7):
            a=math.tau*j/7
            dr=V((0,math.cos(a),math.sin(a)))
            strut('Wheel spoke',V((xx,y,z))+dr*.83,V((xx,y,z))+dr*r*.77,.63,.83,CLAY,1.2)
    for k in range(9):
        a=(k+.22)*math.tau/9
        radial=V((0,math.cos(a),math.sin(a)))
        tang=V((0,-math.sin(a),math.cos(a)))
        def p(xx,rr,tt): return center+transverse*xx+radial*rr+tang*tt
        # Five separate surfaces leave the scoop open on the advancing side.
        for s in (-1,1):
            facing('Bucket cheek',[p(s*2,r*.71,-1),p(s*2,r*.95,-1.17),p(s*2,r*1.02,.47),p(s*2,r*.76,1.17)],BITE,(s,0,0),.14)
        for q,tile in [([p(-2,r*.71,-1),p(2,r*.71,-1),p(2,r*.76,1.17),p(-2,r*.76,1.17)],RUST),
                        ([p(-2,r*.71,-1),p(2,r*.71,-1),p(2,r*.95,-1.17),p(-2,r*.95,-1.17)],OCHRE),
                        ([p(-2,r*.95,-1.17),p(2,r*.95,-1.17),p(2,r*1.02,.47),p(-2,r*1.02,.47)],BITE)]:
            facing('Bucket shell',q,tile,radial,.12)
        for xx in (-1.42,-.48,.48,1.42):
            strut('Bucket carbide tooth',p(xx,r*1.01,.22),p(xx,r*1.07,1.02),.39,.33,STEEL,.61)


def longwall():
    rr=shell('Counterweighted refinery',[(-2,0,8,-3.3,1.6),(1,0,13,-4,3.15),(7,0,15,-4.3,4.3),
                (15,0,15,-4.3,4.3),(22,0,12,-3.8,3.1),(25,0,8,-2.9,1.9)],(BUFF,OXIDE,OXIDE,BUFF,OXIDE),OXBLOOD,BUFF,48,1)
    dock(12,-4.36)
    for side in (-1,1):
        x=side*6.85
        nacelle('Refinery side drive',x,17.2,-1.15,5.9,16,6.4)
        casing('Machinery foot',x,8,1.3,4.2,9,4.6,PLATE)
        pipe('Slurry discharge',[(x+side*.7,8,3.8),(x+side*1.65,8,4.7),(x+side*1.65,14.5,4.7),(x,15,3.3)],.38,BRASS)
        patch('Power plant grilles',rr,3,2 if side>0 else 6,GRILLE,.12,.87,.2,.82,.12)
    # A long, gently inclined ladder feeds the receiving mill behind the hinge.
    lattice('Cutter ladder', (0,-27.5,-.45),(0,4,1.95),3.8,2.8,8,DARKPLATE)
    strut('Returning belt',(0,-21,-.61),(0,5,1.33),2.55,.28,RUBBER,1)
    strut('Loaded belt',(0,-23,.68),(0,4.1,2.77),2.73,.26,RUBBER,1)
    for i in range(17):
        t=i/16
        yy=-22+t*26
        zz=.93+t*2.01
        strut('Belt flight',(-1.28,yy,zz),(1.28,yy,zz),.22,.19,STEEL,1)
    for s in (-1,1):
        xx=s*2.53
        strut('Cutter fork', (s*1.88,-18.7,-1.1),(xx,-27.9,-1.12),.68,1.16,WARM,.91)
        pivotx('Ladder trunnion',s*2.2,.7,1.52,1.39,.95)
        piston('Boom elevation ram',(s*3.78,3,-2.50),(s*2.31,-10,-.16),.50)
        strut('Mill infeed coaming',(s*2.22,-1.9,2.38),(s*2.53,5.14,3.68),.62,1.02,ORANGE,1.25)
        # The rigid half-guards protect the belt on the loading side. Leave
        # an open web between them so an operator can see a jam from the cab.
        for y in (-17.1,-9.6,-2.1):
            z=(y+27.5)*.076-.48
            q=[(s*1.99,y-2.43,z+1.55),(s*1.99,y+2.3,z+1.91),
               (s*1.99,y+1.21,z+.97),(s*1.99,y-2.25,z+.72)]
            facing('Cutter ladder hinged dustboard',q,OXIDE,(s,0,0),.09)
        beacon('Refinery navigation repeater',s*7.0,13.1,2.80,s)
    bucketwheel(0,-27.9,-1.12,6.65)
    # Port cyclone and its inlet elbow balance the starboard operator tower.
    xx=-4.55
    shaft('Cyclone cone',(xx,8.4,3.8),(xx,8.4,7.27),.80,2.42,RUST,16)
    shaft('Cyclone drum',(xx,8.4,7.25),(xx,8.4,9.9),2.42,2.22,WARM,16)
    for zz,rad in ((7.67,2.41),(9.29,2.28)):
        ring('Cyclone drum compression band',(xx,8.4,zz),(xx,8.4,zz+.25),rad+.09,.16,OXIDE)
    ring('Cyclone head flange',(xx,8.4,9.73),(xx,8.4,10),2.32,.26,IRON)
    pipe('Cyclone header',[(xx,8.4,9.77),(xx,8.4,11.10),(xx,10,11.10),(xx,13.2,9),(xx,13.2,4.08)],.58,IRON)
    casing('Bridge tower foundation',5,8.5,4.03,5.9,6.4,2.53,PLATE)
    moved_bridge(yard.miner_bridge,(-1.55,5.8,.2))
    # A small batch on the upper belt conveys its scale. Keep the leading half
    # empty to expose the return path and the open ladder webs.
    for i,(xx,yy,r) in enumerate(((.53,-4.4,.44),(-.55,-4.7,.42),(.17,-5.2,.40),
                                  (-.32,-7.5,.34),(.44,-7.9,.32),(.23,-12.5,.36))):
        zz=1.10+(yy+22)*.074
        layers=[]
        for dz,sz,offset in ((0,.65,0),(.55,1,.28),(1.14,.52,-.1)):
            layers.append([(xx+r*sz*math.cos(j*math.tau/6+offset),
                            yy+r*sz*.82*math.sin(j*math.tau/6+offset),zz+r*dz) for j in range(6)])
        solid('Face run stone',layers,[BITE,29,BRASS][i%3])
    hatch('Concentrate discharge gate',0,25,-.52,5.76,3.45,1,DARKPLATE)
    for side in (-1,1):
        casing('Filter service cover',side*2.73,17.54,4.32,2.70,3.97,.49,GRILLE)
        rail('Discharge gate actuator',(side*2.08,24.98,-.49),(side*2.08,25.49,-1.54),.15,STEEL)


def sifter():
    shell('Separator crossbody',[(-6.6,0,12,-3.52,1.7),(-3,0,21,-4.15,3.1),
          (4.2,0,27,-4.8,4.16),(11,0,25,-4.6,4.1),(15.8,0,18,-4.0,2.85),(18.6,0,11,-3.25,2.21)],(OXIDE,OXIDE,BUFF,OXIDE,CLAY),OXBLOOD,BUFF,49,3)
    dock(8.1,-4.82)
    # Broad open grading pan. The narrowing rear outlet connects to the screen inlet.
    for s in (-1,1):
        shore=shell('Gathering wing',[(-19,s*13.3,1.3,-4.51,-3.52),(-16.4,s*12.8,2.36,-4.41,.03),
                  (-9.2,s*10.9,3.1,-3.14,1.67),(-4.4,s*8.05,4.3,-3.41,2.39),
                  (1.2,s*6.21,3.6,-2.76,2.10)],(BUFF,OXIDE,OXIDE,CLAY),OXBLOOD,BUFF,band=1)
        for j in (1,2):patch('Wing shear strip',shore,j,0,BUFF,.13,.82,.04,.91,.123)
        piston('Pan pitch ram',(s*10.84,-.6,-1.66),(s*12.4,-12.7,-2.97),.51)
    def pan_x(y): return 13.0-(y+18)*.43
    def pan_z(y): return -4.04+(y+18)*.121
    for section in range(6):
        y1=-18+section*2.48; y2=y1+2.35;w1,w2=pan_x(y1),pan_x(y2)
        for s in (-1,1):
            facing('Grading pan floor',[(s*.08,y1,pan_z(y1)),(s*w1,y1,pan_z(y1)+.33),
                   (s*w2,y2,pan_z(y2)+.33),(s*.08,y2,pan_z(y2))],HARDFACE,(0,0,1),.16)
            for j in (1,2,3):
                ax=s*j*.23
                strut('Slotted pan screen',(w1*ax,y1,pan_z(y1)+.24),(w2*ax,y2,pan_z(y2)+.24),.22,.2,STEEL,1)
    for j in range(-6,7):
        x=j*2.05
        strut('Rake scarifier',(x,-17.56,-3.66),(x,-20.25,-4.64),.82,.48,BITE,.45)
    # Close-set rows of open grizzly bars take the first impact. Their runners
    # funnel material into the swept feed roll at the narrows of the pan.
    for s in (-1,1):
        for j in range(4):
            k=.17+j*.175
            a=(s*k*12.45,-17.04,-3.56+k*.30)
            b=(s*k*6.53,-8.01,-2.40+k*.24)
            strut('Pan hardface runner',a,b,.39,.36,WARM if j%2 else BITE,.91)
            for m in range(3):
                v=V(a).lerp(V(b),m*.30+.13)
                strut('Grizzly wear insert',v+V((0,-.34,.13)),v+V((0,.39,.24)),.42,.17,STEEL,1)
    shaft('Feed roller mandrel',(-6.52,-7.22,-.55),(6.52,-7.22,-.55),1.02,paint=IRON,n=16)
    for j in range(9):
        x=(j-4)*1.24
        shaft('Feed roller section',(x-.51,-7.22,-.55),(x+.51,-7.22,-.55),1.17,paint=BITE,n=12)
        for k in range(4):
            a=(k+.31*j)*math.tau/4
            rad=V((0,math.cos(a),math.sin(a)))
            tangent=V((0,-math.sin(a),math.cos(a)))
            p=V((x,-7.22,-.55))+rad*1.20
            strut('Feed roller flight',p-V((.47,0,0))-.19*tangent,p+V((.47,0,0))+.19*tangent,.54,.39,OCHRE,1)
    for s in (-1,1):
        casing('Feed gearbox',s*6.48,-6.73,-.47,1.90,2.86,3.13,ORANGE)
        pivotx('Feed shaft cap',s*6.73,-7.17,-.56,.83,1.49)
        casing('Feed throat guard',s*3.21,-6.61,1.33,6.21,1.66,.35,DARKPLATE)
        casing('Feed flap rub rail',s*3.21,-7.48,1.34,5.49,.29,.26,BRASS)
        hatch('Tailings sluice',s*2.56,18.57,-.78,3.46,2.70,1,GRILLE)
    for s in (-1,1):
        x=s*13.55
        # Cutaway trommels: cylindrical cages, load-bearing end hubs, internal screens.
        shaft('Screen inner liner',(x,-4.3,.26),(x,10.4,.26),2.64,2.58,GRILLE,16)
        # Stepped bearing and centrifugal ribs continue into the front screen;
        # this gives the cylindrical side pods a recognizable working face.
        ring('Screen face register',(x,-4.45,.26),(x,-4.27,.26),2.56,.20,BUFF,20)
        shaft('Screen star bearing',(x,-4.62,.26),(x,-4.32,.26),.72,.84,OXIDE,12)
        for j in range(5):
            a=j*math.tau/5
            start=(x+.72*math.cos(a),-4.51,.26+.72*math.sin(a))
            end=(x+2.47*math.cos(a+.31),-4.42,.26+2.47*math.sin(a+.31))
            strut('Screen face drive rib',start,end,.32,.34,BUFF,.72)
        for yy in (-4.5,-1,3,7,10.3):
            ring('Screen hoop',(x,yy,.26),(x,yy+.39,.26),3.23,.42,ORANGE if yy in (-4.5,10.3) else IRON,16)
        for j in range(10):
            a=j*math.tau/10
            dx,dz=3.05*math.cos(a),3.05*math.sin(a)
            rail('Screen longitudinal bar',(x+dx,-4.5,.26+dz),(x+dx,10.65,.26+dz),.16,STEEL)
        shell('Separator stern motor',[(8,s*11.55,6.9,-4.2,3.65),(12,s*11.4,7.1,-4.2,3.5),
                                      (16.3,s*10.7,5.8,-3.44,2.45)],(BUFF,OXIDE),OXBLOOD,CLAY,band=0)
        nacelle('Screen side propulsor',s*9.15,15.84,-1.02,5.2,10.8,5.85)
        casing('Vibrator case',s*5.48,-2.4,2.47,4.0,3.25,1.58,ORANGE)
        beacon('Screen belly navigation repeater',s*14.02,12.58,2.46,s)
    casing('Operator plinth',0,.5,4.16,6.35,6.35,2.48,GREY)
    moved_bridge(yard.miner_bridge,(-6.55,-2.25,.05))


def lock_head(x,y,z,side):
    # Each C-shaped casting sandwiches a lighter rail between a fixed upper
    # anvil and a hinged lower keeper. The open bite faces the approaching barge.
    casing('Crosslock head',x,y,z,2.77,2.93,2.37,OCHRE)
    pivotx('Crosslock pivot',x,y-.15,z-.63,.73,3.22)
    for t in (-1,1):
        xx=x+t*.94
        strut('Crosslock hook shank',(xx,y+.65,z-.27),(xx,y+.89,z-3.55),.69,.91,WARM,.96)
        piston('Crosslock closure ram',(xx,y-.84,z-.78),(xx,y-.16,z-2.94),.23)
    strut('Crosslock jaw top anvil',(x,y+.34,z+.36),(x,y-3.10,z+.35),2.66,.84,OCHRE,.80)
    cap=[(x-.86,y-2.68,z+.79),(x+.86,y-2.68,z+.79),(x+.98,y-1.66,z+.79),(x-.98,y-1.66,z+.79)]
    facing('Crosslock anvil clearance stripes',cap,DIAGONALS,(0,0,1),.06)
    casing('Crosslock head hard pad',x,y-2.11,z-.17,1.95,1.62,.34,RUBBER)
    pivotx('Crosslock heel',x,y+.80,z-3.27,.71,2.72)
    strut('Crosslock lower keeper',(x,y+1.02,z-3.31),(x,y-2.90,z-2.78),2.38,.89,IRON,.77)
    casing('Crosslock lower pad',x,y-2.27,z-2.43,1.65,1.30,.36,RUBBER)
    casing('Crosslock jaw lip',x,y-2.94,z-2.66,1.63,.36,.61,STEEL)
    casing('Crosslock indicator',x+side*1.45,y-.42,z+.28,.20,.77,.52,AMBER)


def linkspan():
    shell('Lighter tractor',[(-8,0,6.9,-2.45,1.42),(-5.3,0,9.5,-3.35,2.30),
        (-.2,0,12,-3.61,3.24),(6.1,0,12.5,-3.61,3.02),(11.4,0,9.60,-3.0,2.05)],(COAL,YELLOW,YELLOW,COAL),COAL,IVORY,50,2)
    dock(2.6,-3.69)
    # Rails descend beside the low projecting cab so the pilot sees both latch lamps.
    moved_bridge(yard.tug_bridge,(0,-.55,0))
    for dy in (-1.0,.99):
        strut('Crosshead beam',(-7.9,-14.5+dy,-2.06),(7.9,-14.5+dy,-2.06),.60,.82,DARKPLATE,1)
    for s in (-1,1):
        st=shell('Lighter load rail',[(-14.8,s*6.9,2.07,-2.98,-1.10),(-12,s*6.75,2.77,-2.97,-.38),
                    (-6,s*5.7,3.35,-2.89,.54),(-2,s*5.4,4.23,-2.62,2.23),(4.2,s*5.27,4.7,-2.45,2.88)],(IVORY,YELLOW,COAL,YELLOW),COAL,IVORY,band=1)
        patch('Rail isolator cooling',st,2,0,GRILLE,.16,.85,.17,.83,.13)
        nacelle('Compact barge drive',s*6.22,6.52,-.06,5.03,13.2,5.3)
        # The H-spreader telescopes sideways. Exposed extension rails and guide shoes
        # terminate in true twist-locks, and the rubber buffer takes the pushing load.
        for dy in (-1.0,.99):
            strut('Spreader extension',(s*6.73,-14.5+dy,-2.06),(s*12.43,-14.5+dy,-2.06),.40,.51,STEEL,1)
            casing('Crosshead slide collet',s*7.35,-14.5+dy,-2.06,1.02,.85,1.0,ORANGE)
        for yy in (-4.4,-11.7):
            casing('Spreader inspection strip',s*6.43,yy,.04 if yy<-9 else 1.06,1.70,.57,.22,OCHRE)
        casing('Rubber pushing knee',s*4.18,-14.46,-1.42,3.1,3.1,2.9,DARKPLATE)
        for j in range(4):
            casing('Replaceable bow fender',s*4.18,-16.02,-2.34+j*.63,2.58,.42,.42,RUBBER)
        lock_head(s*12.46,-14.52,-1.98,s)
        pipe('Crosslock power line',[(s*4.72,-3,-.42),(s*6.58,-7.37,-.85),(s*7.1,-13.4,-1.41)],.20,BRASS)
        # The enclosed buffer slides aft on two rubber-bushed damper rods.
        # The central stripe is visible from a bridge while closing on a lighter.
        for dx in (-.45,.45):
            piston('Bow buffer shock absorber',(s*4.29+dx,-9.04,-1.51),
                   (s*4.19+dx,-13.44,-1.51),.35)
        casing('Pushing knee warning cap',s*4.18,-14.52,.09,2.36,2.13,.18,DIAGONALS)
        beacon('Spreader extension indicator',s*7.85,-14.5,-1.62,s)
    deck_drums('Lighter warp reel',0,7.7,3.62,6.08,1.61,13)
    # The stern line can be paid out centrally between the drives.
    for s in (-1,1):
        strut('Bollard stand',(s*2.84,7,2.7),(s*2.41,10.94,3.54),.79,.67,IRON,.83)
        shaft('Stern bollard',(s*2.12,10.81,2.37),(s*2.12,10.81,4.13),.37,paint=STEEL)
        shaft('Stern bollard head',(s*2.12,10.81,4.1),(s*2.12,10.81,4.36),.57,paint=IRON)
        rail('Retained warp',(s*2.67,7.82,4.82),(s*2.12,10.58,3.75),.14,BRASS)
    hatch('Warp locker',0,11.43,-.31,4.73,2.88,1,DARKPLATE)


def highpull():
    shell('Recovery tug keel',[(-10,0,6.8,-3.65,-.90),(-6.5,0,12,-4.31,1.55),
           (0,0,15.8,-4.68,2.60),(8.2,0,17.0,-4.72,3.18),(14.1,0,14.1,-4.11,2.87),(18,0,9.2,-3.16,2.05)],(COAL,IVORY,COAL,COAL,YELLOW),COAL,YELLOW,51,3)
    dock(4.7,-4.76)
    for s in (-1,1):
        x=s*7.43
        shell('Pincer foundation',[(-7.8,x,2.84,-3.9,-.38),(-3.73,x,4.34,-3.70,2.86),
                   (2.4,x,5.1,-3.91,3.13),(9.1,x,4.3,-3.37,2.89)],(YELLOW,YELLOW,IVORY),COAL,IVORY,band=1)
        nacelle('Deep puller drive',s*8.0,13.50,-.52,6.4,13.64,7.04)
        a=(s*6.9,-5.43,-2.71);b=(s*9.24,-9.2,-3.04)
        pivotz('Bilge tong pivot',*a,1.43,2.44)
        strut('Recovery tong arm',a,b,2.44,2.30,WARM,.80)
        pivotz('Recovery tong hinge',*b,1.16,2.81)
        claw_blade('Bilge pincer',[b,(s*9.91,-12.33,-3.45),(s*8.79,-15.7,-3.17),(s*6.31,-17.09,-2.6)],2.25,1.59,OCHRE)
        piston('Tong closure jack',(s*7.67,-4.66,-1.65),(s*9.11,-10.22,-2.28),.41)
    moved_bridge(yard.tug_bridge,(3.0,-.9,.65))
    casing('Wheelhouse deckhouse',3.1,-5.88,1.77,6.71,5.9,2.58,GREY)
    # A reusable tripod carries the lift into four feet on the wide stern grillage.
    # Its top sheave lies forward of the wheelhouse; the hook hangs in the open throat.
    for s in (-1,1):
        heel=(s*8.10,2.71,3.2); head=(s*1.82,-10.26,15.31)
        pivotx('Sheerleg heel',*heel,1.26,2.3)
        lattice('Sheerleg',heel,head,1.48,1.88,5,OCHRE)
        for o in (-.46,.46):
            start=(s*6.01+o,12.5,4.11)
            rail('Backstay cable',start,(s*1.55+o,-10.22,15.46),.16,STEEL)
        casing('Backstay chainplate',s*6.01,12.4,3.85,2.08,2.28,1.33,WARM)
    pivotx('Sheave cross shaft',0,-10.40,15.35,1.39,4.78)
    for x in (-.85,.85):
        ring('Crown sheave',(x-.29,-10.63,15.43),(x+.29,-10.63,15.43),1.62,.52,BRASS,16)
        pipe('Salvage lifting cable',[(x,7.60,5.22),(x,-9.75,16.83),(x,-11.32,16.52),
                                      (x,-11.97,15.64),(x,-12.00,6.51)],.16,STEEL)
    deck_drums('Recovery winch',0,7.67,4.35,8.70,1.96,15)
    pivotx('Moving hook block',0,-12.03,6.1,.79,2.32)
    for s in (-1,1):
        strut('Hook block cheek',(s*.95,-12,6.57),(s*.56,-12,5.04),.39,.53,ORANGE,.83)
    ring('Shackle',(0,-12.22,4.82),(0,-11.73,4.82),.82,.27,HARDFACE)
    # Forged J-hook with a clearly open mouth.
    hook=[(0,-12,4.29),(-.29,-12,3.37),(-.02,-12,2.54),(.89,-12,2.28),(1.70,-12,2.84),(1.78,-12,3.69)]
    for i,(a,b) in enumerate(zip(hook,hook[1:])):
        strut('Recovery hook',a,b,.60 if i<4 else .42,.76 if i<4 else .58,BITE,.46 if i==4 else 1)
    hatch('Pump room stern access',0,18.0,-.56,5.36,3.46,1,GREY)
    for s in (-1,1):
        casing('Winch hydraulic cooler',s*2.73,13.14,3.04,2.76,3.17,.51,GRILLE)
        # Bolted gearcase on each side of the winding drum, with a captive
        # oil filler and pale inspection ring exposed above the deck.
        xx=s*5.41
        shaft('Winch reduction casting',(xx,7.68,4.35),(xx+s*.76,7.68,4.35),2.64,1.97,YELLOW,16)
        ring('Winch inspection flange',(xx+s*.60,7.68,4.35),(xx+s*.82,7.68,4.35),1.98,.26,IVORY,16)
        shaft('Winch inspection cover',(xx+s*.69,7.68,4.35),(xx+s*.88,7.68,4.35),1.61,1.48,COAL,16)
        casing('Winch oil filler',xx,7.61,6.69,.58,.94,.40,SIGNAL)
        beacon('Recovery hull navigation repeater',s*8.94,1.41,2.99,s)


def slipway():
    # Aft headhouse and transom take the bending load. The entire forward centre
    # is open to space, allowing a disabled small hull to enter between the arms.
    shell('Slipway headhouse',[(3.8,0,18,-3.3,2.85),(7.38,0,24.2,-4.86,4.50),
          (14.3,0,27.5,-5.35,5.18),(21.2,0,22.5,-5.14,4.50),(26.4,0,15,-3.62,2.93)],(PETROL,IVORY,PETROL,DEEP),DEEP,MIST,52,2)
    dock(15.65,-5.36,1.79)
    hatch('Slip pressure lock',0,3.75,-.34,4.27,3.88,-1,PLATE)
    for s in (-1,1):
        # Mooring the bow against the aft stops brings the service umbilicals
        # within reach of a vessel held between the centering jacks.
        casing('Slip end buffer',s*6.0,3.52,-.21,2.00,1.16,3.89,OCHRE)
        for j in range(4):
            casing('Slip end rubber shoe',s*6.0,2.84,-1.46+j*.82,1.76,.43,.52,RUBBER)
        panel=s*3.65
        casing('Shore service panel',panel,3.48,-.85,2.07,.70,2.47,IRON)
        for j in (-1,1):
            shaft('Shore line coupling',(panel+j*.40,3.07,-.81),(panel+j*.40,2.79,-.81),.27,paint=BRASS,n=10)
        worklamp('Slip working light',panel,3.54,1.48,.79)
    for s in (-1,1):
        stations=[(-37.2,s*10.75,3.54,-3.63,-.86),(-34.3,s*11.18,4.72,-4.84,.29),
                  (-24.7,s*12.17,4.39,-4.71,.81),(-11.9,s*12.12,4.19,-4.81,.91),
                  (-1.8,s*11.87,5.12,-4.62,2.34),(8.53,s*10.95,6.1,-4.73,3.65),
                  (17.85,s*10.46,5.10,-4.68,3.82)]
        rr=shell('Slipway pontoon',stations,(IVORY,PETROL,PETROL,PETROL,MIST,DEEP),DEEP,IVORY,band=1)
        for j in (2,3):
            patch('Pontoon alignment line',rr,j,0,IVORY,.19,.34,.06,.94,.11)
            patch('Pontoon maintenance covers',rr,j,0,GRILLE,.41,.86,.28,.85,.12)
        nacelle('Cradle tug propulsor',s*10.45,21.53,-.55,6.65,15.73,7.45)
        for y in (-29,-18,-6):
            # Opposed centering jacks with upright fenders, well separated at rest.
            a=V((s*11.8,y,-1.51)); b=V((s*8.7,y,-2.40))
            strut('Centering jack foundation',a,b,1.05,1.12,IRON,.76)
            casing('Cradle chock',s*8.4,y,-1.18,1.12,2.65,3.30,OCHRE)
            for k in range(3):
                casing('Soft capture fender',s*7.78,y,-2.12+.98*k,.31,2.41,.69,RUBBER)
        # Crane on each pontoon: port clamps and lifts, starboard welds and inspects.
        heel=V((s*11.71,-13.92,.72))
        elbow=V((s*14.04,-20.12,6.07 if s<0 else 4.86))
        end=V((s*8.62,-25.35,5.48 if s<0 else 3.37))
        wrist=V((s*6.53,-26.94,3.20 if s<0 else 2.27))
        pivotz('Rail manipulator turntable',*heel,1.70,1.28)
        crane_beam('Rail manipulator upper link',heel+V((0,0,.78)),elbow,1.39,1.79)
        pivotx('Rail manipulator elbow',*elbow,.88,1.98)
        crane_beam('Rail manipulator extension',elbow,end,1.15,1.21)
        strut('Rail manipulator wrist boom',end,wrist,.80,.91,IRON,.67)
        if s<0:
            toolhand('Cradle steady hand',wrist,1.06,(.35,-.28,-1))
        else:
            b=wrist+V((-.97,-.42,-1.19))
            shaft('Welder head',wrist,b,.56,.33,BRASS)
            for o in (-.22,.22):
                rail('Welder head electrodes',b+V((o,0,0)),b+V((o-.26,-.18,-.67)),.10,STEEL)
        pipe('Shore power trunk',[(s*13.32,5.5,-2.81),(s*14.33,-1.8,-1.90),
                                  (s*14.37,-20.6,-1.83),(s*13.73,-26.22,-2.28)],.34,BRASS)
        for y in (-33.8,-22,-9.4):worklamp('Slipway entry lamp',s*10.98,y,.78,.67)
        # Chock stations are numbered with bars. These stay on the inner
        # edge of the outer shoulder, in the approaching pilot's line of view.
        for j,section in enumerate((1,2,3)):
            for k in range(j+1):
                patch('Slip alignment station bars',rr,section,1 if s<0 else 7,
                      IVORY,.11,.90,.73+k*.066,.765+k*.066,.13)
        beacon('Slip entrance position lamp',s*11.89,-33.95,.23,s)
        cargo('Transom workshop',s*5.13,17.6,5.58,6.31,8.0,2.85,GREY)
        # Two air and power umbilicals stow against the transom with their
        # couplings next to the main service panel.
        shaft('Umbilical mandrel',(s*8.0,4.83,.18),(s*8.0,3.17,.18),.83,paint=IRON)
        for y in (3.06,4.42):
            shaft('Umbilical reel cheek',(s*8.0,y,.18),(s*8.0,y+.20,.18),1.42,paint=MIST,n=16)
        shaft('Shore cable wrap',(s*8.0,3.30,.18),(s*8.0,4.46,.18),1.15,paint=HOSE,n=16)
        shaft('Umbilical axle cap',(s*8.0,2.97,.18),(s*8.0,3.09,.18),.58,paint=COAL)
    moved_bridge(yard.repair_bridge,(0,23.5,.1))
    casing('Access tower foundation',0,10.3,3.41,7.65,7.95,3.69,GREY)


def machine_cell(x,y,z,kind):
    # Shallow open-front drawers. Rear bulkhead, upper/lower rails and jambs
    # carry interchangeable parts. There is no hull mesh across the opening.
    side=1 if x>0 else -1
    casing('Exchange cell dark back',x-side*1.74,y,z,.33,6.30,4.64,RECESS)
    for d in (-1,1):
        casing('Magazine upright',x,y+d*3.35,z,3.5,.43,5.15,IRON)
        casing('Magazine sill',x,y,z+d*2.37,3.86,7.08,.43,IVORY if d>0 else PETROL)
        casing('Exchange cell keep',x+side*1.82,y+d*2.82,z-1.87,.35,.76,.49,OCHRE)
    if kind=='motor':
        a=(x-side*1.57,y,z);b=(x+side*1.35,y,z)
        shaft('Exchange motor',a,b,1.70,1.54,MIST,16)
        ring('Motor face indexing ring',(x+side*1.25,y,z),(x+side*1.57,y,z),1.65,.45,BRASS,16)
        shaft('Replacement splined shaft',b,(x+side*1.90,y,z),.58,.46,STEEL,10)
    elif kind=='press':
        cargo('Workshop exchange press',x,y,z-.29,2.8,4.96,3.50,ORANGE)
        casing('Press face hatch',x+side*1.48,y,z-.25,.18,3.01,2.16,GREY)
    elif kind=='cooler':
        for j in range(8):
            casing('Cooler heat exchange leaf',x,y,z-1.60+.43*j,2.97,4.77,.22,STEEL if j%2 else IRON)
    else:
        for dy in (-1.75,0,1.75):
            shaft('Reserve bottle',(x,y+dy,z-1.78),(x,y+dy,z+1.50),.70,.70,CLAY if dy==0 else BUFF)
            shaft('Bottle contents band',(x,y+dy,z+.55),(x,y+dy,z+.91),.72,.72,IVORY)
            shaft('Bottle regulator',(x,y+dy,z+1.49),(x,y+dy,z+1.87),.36,.22,BRASS)


def millwright():
    keel=shell('Machine shop keel',[(-26.5,0,8.16,-4.26,.74),(-22.4,0,12.43,-5.13,2.95),
          (-14.8,0,17.18,-5.77,4.25),(-7.0,0,17.5,-6.12,4.64),
          (9.4,0,17.84,-6.16,4.88),(18.6,0,16.7,-5.32,3.99),(24.6,0,11.69,-4.05,2.09)],(PETROL,PETROL,DEEP,DEEP,IVORY,PETROL),DEEP,IVORY,53,1)
    dock(-3.50,-6.20,1.73)
    for face in (2,6):lateral_jets(keel,2,face,.82)
    shell('Upper fabrication hall',[(-6.4,0,8.52,3.79,8.81),(-3.7,0,13.20,3.75,11.84),
              (11.6,0,13.62,3.56,12.17),(15.5,0,11.44,3.01,10.71),(18.22,0,8.16,3.55,8.28)],(DEEP,PETROL,IVORY,PETROL),PETROL,IVORY,band=0)
    for s in (-1,1):
        nacelle('Fabrication tender main drive',s*7.47,18.6,-.13,6.18,15.08,7.30)
        for j,yy in enumerate((-.54,6.57,13.68)):
            for k,zz in enumerate((2.62,7.62)):
                model=('motor','press','cooler','bottles')[(j*2+k+(1 if s<0 else 0))%4]
                machine_cell(s*8.89,yy,zz,model)
        casing('Gantry track',s*5.32,4.49,12.43,.83,15.58,.83,IRON)
        strut('Gantry wear rail',(s*5.32,-3.16,12.93),(s*5.32,12.35,12.93),.35,.33,STEEL,1)
        casing('Gantry truck',s*5.32,-.8,13.29,1.35,3.12,.90,OCHRE)
        for y in (-1.90,.28):
            shaft('Gantry traverse roller',(s*5.32-.68,y,13.04),(s*5.32+.68,y,13.04),.43,paint=IRON)
    # The transverse overhead crane runs along the roof. Its cantilever and hoist
    # clear the port-side exchange cells, so the same hook can reach a ship abeam.
    lattice('Traveling overhead crane',(-17.90,-.8,15.16),(8.12,-.8,15.16),2.63,2.08,9,OCHRE)
    for s in (-1,1):
        strut('Gantry truck yoke',(s*5.32,-.8,13.57),(s*5.32,-.8,14.21),1.33,1.28,DARKPLATE,1)
    casing('Hoist carriage',-16.05,-.8,15.19,3.04,3.33,2.31,ORANGE)
    for x in (-16.69,-15.41):
        rail('Hoist wire',(x,-.8,14.17),(x,-.8,5.91),.12,STEEL)
    casing('Spreader beam',-16.05,-.8,5.82,2.32,3.61,.63,IRON)
    for dy in (-1.29,1.29):
        strut('Shop lifting sling',(-16.05,-.8+dy,5.58),(-16.05,-.8+dy*1.18,4.12),.13,.16,STEEL,1)
    cargo('Exchange spindle on sling',-16.05,-.80,3.37,2.29,3.89,1.67,WARM)
    # Two bright ventilator banks and their stacks disambiguate the tall enclosed shop.
    for xx in (-2.06,1.92):
        casing('Workshop extraction louvres',xx,5.48,12.34,2.32,5.38,.57,GRILLE)
        shaft('Foundry exhaust trunk',(xx,10.18,11.86),(xx,10.18,14.09),.81,.81,IRON,12)
        ring('Foundry vent cap',(xx,10.18,14.09),(xx,10.18,14.43),1.01,.23,STEEL,12)
    moved_bridge(yard.repair_bridge,(0,-.20,0))
    for s in (-1,1):
        for yy in (-21.8,-19.4):
            casing('Forward workshop hatch',s*2.67,yy,2.93+(yy+22)*.15,4.51,2.02,.46,WARM)
        worklamp('Berth flood',s*3.71,-25.65,.97,1.02)
        # The open ladder leads from the forward deck to the upper exchange
        # row. A yellow kick plate and cable trays identify the access side.
        x=s*10.33
        for yy in (-4.71,-3.81):
            rail('Shop ladder stile',(x,yy,-.12),(x,yy,8.49),.12,IVORY)
        for j in range(11):
            z=.2+.75*j
            rail('Shop ladder rung',(x,-4.70,z),(x,-3.82,z),.105,CHROME)
        casing('Shop ladder landing',s*9.89,-4.2,6.11,1.36,1.78,.38,YELLOW)
        beacon('Bridge wing navigation repeater',s*9.63,-13.35,10.74,s)
    hatch('Tool reception lock',0,-26.52,-1.61,5.17,3.09,-1,GREY)
    hatch('Machine bed loading door',0,24.61,-.68,7.04,3.94,1,WARM)
    for s in (-1,1):
        casing('Foundry outlet frame',s*2.01,18.24,6.18,3.22,.46,2.94,DARKPLATE)
        casing('Foundry outlet louvres',s*2.01,18.51,6.18,2.79,.18,2.47,GRILLE)


SPECS={
    'dvergr-alpha':('Dvergr Longwall',62,longwall,'Bucket-wheel miner',
        'A rotary bucket wheel cuts a continuous face. Its long open conveyor feeds an aft cyclone. The starboard wheelhouse faces the wheel and the loaded belt; the crew berth is beneath the refinery.'),
    'dvergr-beta':('Dvergr Sifter',46,sifter,'Rubble separator',
        'A flared scarifier pan gathers loose rubble. Runners guide it into a toothed feed roller and two side trommels separate the fines. The centreline wheelhouse looks down into the pan. The crew berth sits below the screen plant.'),
    'khepri-alpha':('Khepri Linkspan',35,linkspan,'Lighter-handling tug',
        'A telescoping transverse spreader secures a stranded lighter by two outer crosslocks. A pair of rubber pushing knees protects its plating. The chin-glazed wheelhouse overlooks the latches and a ventral collar takes the relief crew.'),
    'khepri-beta':('Khepri Highpull',43,highpull,'Sheerleg recovery tractor',
        'A stayed lifting frame raises wreckage with a deep recovery hook. Low pincer tongs steady the load. A starboard wheelhouse overlooks the gear without sitting beneath the suspended hook. A ventral collar admits the salvage crew.'),
    'daedalus-alpha':('Daedalus Slipway',76,slipway,'Flying repair cradle',
        'Two long pontoons receive a small ship bow-first. Adjustable soft chocks hold it between a port steady hand and a starboard welding head. The wheelhouse spans the aft end of the empty slip. Crews enter beneath the headhouse.'),
    'daedalus-beta':('Daedalus Millwright',62,millwright,'Machine-shop tender',
        'A two-storey fabrication hall carries exchange motors, presses, coolers and gas bottles. A traveling roof crane transfers parts over the port side. The forward wheelhouse wing overlooks the suspended load and the crew collar is below the machine shop.'),
}

# Each nominated station lies inside a glazed bridge. The pilot can lean within
# the station to clear a mullion, while the tender has independent wing consoles.
def station(x,y,z):
    return [(x+dx,y+dy,z+dz) for dz in (0,.18,-.16,.33) for dx,dy in
            ((0,0),(-.34,0),(.34,0),(0,-.39),(0,.39),(-.68,-.35),(.68,-.35),(-.68,.35),(.68,.35))]
def helm(family,shift):
    centers={'miner':(4.59,.02,9.49),'tug':(-.61,-9.38,4.80),'repair':(-.83,-15.38,9.44)}
    return station(*(a+b for a,b in zip(centers[family],shift)))
def subject(label,point,prefix=(),spread=0):
    return (label,point,prefix,spread)

def work_views(key):
    if key=='dvergr-alpha':
        eyes=helm('miner',(-1.55,5.8,.2))
        return [('wheel operator',eyes,[
            subject('forward approach',(2.9,-80,10.0)),
            subject('bucket wheel rim',(1.92,-27.7,4.0),('Bucket','Wheel spoke'),2),
            subject('loaded conveyor',(0,-10,1.9),('Belt flight','Loaded belt'),1)])]
    if key=='dvergr-beta':
        eyes=helm('miner',(-6.55,-2.25,.05))
        return [('screen operator',eyes,[
            subject('forward approach',(-2,-75,9.5)),
            subject('pan mouth',(-.55,-17.8,-3.85),('Grading pan','Slotted pan','Rake scarifier','Pan hardface','Grizzly wear'),2.5),
            subject('feed roller',(-2.5,-7.92,.58),('Feed roller',),1.37),
            subject('port screen drum',(-13.55,-3.85,3),('Screen ',),3)])]
    if key=='khepri-alpha':
        eyes=helm('tug',(0,-.55,0))
        return [('wheelhouse',eyes,[
            subject('forward approach',(-.61,-65,4.8)),
            subject('port crosslock',(-12.46,-14.52,-1.23),('Crosslock',),1.1),
            subject('starboard crosslock',(12.46,-14.52,-1.23),('Crosslock',),1.1),
            subject('spreader throat',(0,-19,-3.0))])]
    if key=='khepri-beta':
        eyes=helm('tug',(3,-.9,.65))
        return [('tractor helm',eyes,[
            subject('forward approach',(2.39,-70,5.45)),
            subject('starboard pincer',(7.06,-16.7,-2.56),('Bilge pincer',),2),
            subject('hoist block',(0,-12.03,6.1),('Moving hook','Hook block','Shackle'),1.1)])]
    if key=='daedalus-alpha':
        return [('helm',helm('repair',(0,23.5,.1)),[
                    subject('slip entry',(-.83,-70,9.54)),
                    subject('centre of capture lane',(0,-30,-1))]),
                ('port wing',station(-7.52,7.74,9.59),[
                    subject('steady hand',(-6.36,-27.32,2.02),('Cradle steady hand',),1.3)]),
                ('starboard wing',station(7.77,7.61,9.55),[
                    subject('welder head',(5.70,-27.31,1.19),('Welder head',),1.25)])]
    return [('helm',helm('repair',(0,-.2,0)),[
                subject('forward approach',(-.83,-70,9.44))]),
            ('port wing',station(-8.44,-13.48,9.45),[
                subject('load on crane hook',(-16.05,-.8,3.8),('Exchange spindle on sling','Shop lifting sling'),1.65),
                subject('transfer berth',(-29,-5.7,4.65))]),
            ('starboard wing',station(8.72,-13.42,9.52),[
                subject('starboard tender approach',(32,-13.81,2.95))])]


def mesh_query():
    points=[]; faces=[]; names=[]
    for part in yard.parts:
        start=len(points)
        points.extend(v.co.copy() for v in part.data.vertices)
        faces.extend([[start+j for j in f.vertices] for f in part.data.polygons])
        names.extend([part.name]*len(part.data.polygons))
    return BVHTree.FromPolygons(points,faces),names


def find_views(key,tree,names):
    records=[]
    for role,eyes,subjects in work_views(key):
        for label,target,allowed,spread in subjects:
            # Sample the physical equipment around its nominated centre. Store the
            # exact first working surface seen through one pane in the source report.
            found=None
            offsets=[(0,0,0)]+[(x*.65,y*.65,z*.65) for x in (-1,0,1) for y in (-1,0,1) for z in (1,0,-1)]
            for eye in eyes:
                for offset in offsets if spread else [(0,0,0)]:
                    start=yard.native(eye)
                    aim=yard.native(V(target)+V(offset)*spread)
                    direction=(aim-start).normalized()
                    end=aim+direction*(spread*1.6 if allowed else 0)
                    glass=None
                    while (end-start).dot(direction)>.006:
                        point,_,idx,_=tree.ray_cast(start,direction,(end-start).dot(direction))
                        if point is None:
                            if glass and not allowed:found=(eye,target)
                            break
                        name=names[idx]
                        if name.startswith('Pilot glass |') and (not glass or glass==name):
                            glass=name
                        elif glass and allowed and name.startswith(allowed):
                            location=yard.native(point+direction*.012)
                            found=(eye,tuple(location))
                            break
                        else:break
                        start=point+direction*.006
                    if found:break
                if found:break
            if not found:raise ValueError(f'{key}: no clear view from {role} to {label}')
            records.append((role,found[0],[(label,found[1],allowed)]))
    return records


def check_corridors(key,tree):
    results={}
    for name,p,d in list(yard.sockets)+[('socket_engine_'+str(i+1),v,(0,1,0)) for i,v in enumerate(yard.engines)]:
        start=yard.native(p)
        normal=yard.native(d)
        _,_,a,b=yard.axis_basis(start,start+normal)
        for offset in [V((0,0,0))]+[(a*math.cos(k*math.tau/8)+b*math.sin(k*math.tau/8))*.75 for k in range(8)]:
            hit=tree.ray_cast(start+offset+normal*.075,normal,10.25)
            if hit[0] is not None:raise ValueError(f'{key}: obstruction in {name} approach at {hit[0]}')
        results[name]='centre ray and eight perimeter rays clear for 10 game units'
    return results


def render(key,path,length):
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path))
    scene=bpy.context.scene
    scene.render.engine='CYCLES'; scene.cycles.device='CPU';scene.cycles.samples=8
    scene.cycles.use_denoising=True;scene.render.threads_mode='FIXED';scene.render.threads=4
    scene.view_settings.look='AgX - Medium High Contrast';scene.render.film_transparent=True
    world=bpy.data.worlds.new('Yard daylight');scene.world=world;world.use_nodes=True
    world.node_tree.nodes.get('Background').inputs['Color'].default_value=(.28,.32,.40,1)
    world.node_tree.nodes.get('Background').inputs['Strength'].default_value=.39
    def eng(p):return V((p[0],-p[1],p[2]))
    for name,loc,power,size,col in [('Key',(.52,-.82,1.13),24,.8,(1,.90,.77)),
                                    ('Fill',(-.82,-.43,.47),13,.88,(.72,.85,1)),
                                    ('Rim',(-.3,1.1,.75),27,.77,(.9,.95,1)),
                                    ('Keel',(.15,-.74,-.58),7,.68,(.77,.87,1))]:
        data=bpy.data.lights.new(name,'AREA');data.energy=power*length*length;data.shape='DISK';data.size=size*length;data.color=col
        ob=bpy.data.objects.new(name,data);scene.collection.objects.link(ob);ob.location=eng(loc)*length
        ob.rotation_euler=(-ob.location).to_track_quat('-Z','Y').to_euler()
    camera=bpy.data.cameras.new('Review');camera.type='ORTHO'
    ob=bpy.data.objects.new('Yard camera',camera);scene.collection.objects.link(ob);scene.camera=ob
    scene.render.resolution_x=700;scene.render.resolution_y=580;scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA'
    mesh=[v.matrix_world@p.co for v in scene.objects if v.type=='MESH' for p in v.data.vertices]
    for tag,d in [('bow',(.73,-1.06,.82)),('port',(-1.04,-.52,.48)),('astern',(-.69,1,.59))]:
        dr=eng(d).normalized()
        quat=(-dr).to_track_quat('-Z','Y')
        right=quat@V((1,0,0));up=quat@V((0,1,0))
        bounds=[(min(p.dot(axis) for p in mesh),max(p.dot(axis) for p in mesh)) for axis in (right,up)]
        center=sum(bounds[0])*.5*right+sum(bounds[1])*.5*up
        ob.location=center+dr*length*2;ob.rotation_euler=quat.to_euler()
        camera.ortho_scale=max(bounds[0][1]-bounds[0][0],(bounds[1][1]-bounds[1][0])*700/580)*1.12
        scene.render.filepath=str(QA/(key+'-'+tag+'.png'));bpy.ops.render.render(write_still=True)


if __name__=='__main__':
    QA.mkdir(parents=True,exist_ok=True)
    args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else list(SPECS)
    no_render='--no-render' in args;render_only='--render-only' in args
    for key in [s for s in args if not s.startswith('--')] or list(SPECS):
        name,length,builder,role,description=SPECS[key]
        path=yard.ROOT/'assets/models/ships'/(key+'.glb')
        if not render_only:
            yard.SPECS[key]=(length,builder,role,description)
            family,variant=key.split('-')
            number=48+2*('dvergr','khepri','daedalus').index(family)+(variant=='beta')
            palette={**SCHEMES[family],22:number,23:number,24:number}
            yard.begin(key,textures=TEXTURES,columns=8,palette=palette,lettering=range(48,54));builder()
            tree,names=mesh_query()
            yard.SIGHTLINES[key]=find_views(key,tree,names)
            corridors=check_corridors(key,tree)
            yard.finish(key)
            kit=yard.SOURCE/key/'support'
            report=json.loads((kit/'validation.json').read_text())
            report.update({'displayName':name,'socketClearance':corridors})
            (kit/'validation.json').write_text(json.dumps(report,indent=2)+'\n')
            (kit/'README.md').write_text(
                f'# {name}\n\n{role}, {length} metres long. {description}\n\n'
                'The packed Blender scene retains the individual mechanical parts and the shared industrial paint atlas. '
                'The GLB batches the static hull into one material. It uses one game unit per metre with positive X to starboard, positive Y up and negative Z forward. '
                'The crew collar faces down and the drives exhaust aft. The validation report records the glazing and working surface for each operator sightline.\n\n'
                'Rebuild from the repository root. The six variants pack the same eight-column paint library.\n\n'
                '    python3 tools/assets/civilian-hulls/industry_variant_paint.py\n'
                f'    blender -b --python-exit-code 1 -P tools/assets/civilian-hulls/industry_variants.py -- {key}\n')
        if not no_render:render(key,path,length)
