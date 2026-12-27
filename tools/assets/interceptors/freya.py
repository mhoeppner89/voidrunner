"""Freya, Alliance armed transport.

Flight deck, crew deck and hold share one pressure hull, front to back. The
drives stand off on a high armoured yoke, so side doors, stern ramp and the two
belly drone seats keep clear of the exhaust. Reactor heat leaves the tail
manifold through the rear spar and the drive skirts.
"""
from finish import (BLUE as IVORY, WHITE as SLATE, GOLD, DARK, GUN, IRON, STEEL,
                    BLACK, RIBS, LOUVRE, FLAG, BRASS, BRONZE, COPPER, DASH, EDGE, LED, RED, CYAN)
from yard import Craft, UP, DOWN, AFT, FORE, skin


def folded(h,stations,skins,caps):
    """Mirrored folded-sheet loft. A station is z followed by (x, y) from roof to keel."""
    loops=[[[(s*x,y,z) for x,y in half] for s in (-1,1)] for z,*half in stations]
    n=len(stations[0])-1
    for (a,b),tiles in zip(zip(loops,loops[1:]),skins):
        for k,s in enumerate((-1,1)):
            p,q=a[k],b[k]
            for i in range(n-1):
                dx=p[i+1][0]-p[i][0]+q[i+1][0]-q[i][0]
                dy=p[i+1][1]-p[i][1]+q[i+1][1]-q[i][1]
                h.face([p[i],p[i+1],q[i+1],q[i]],tiles[i+1],(-dy*s,dx*s,0))
        h.face([a[0][0],a[1][0],b[1][0],b[0][0]],tiles[0],UP)
        h.face([a[0][-1],a[1][-1],b[1][-1],b[0][-1]],tiles[-1],DOWN)
    for loop,axis,tile in [(loops[0],FORE,caps[0]),(loops[-1],AFT,caps[1])]:
        for i in range(n-1):
            h.face([loop[0][i],loop[1][i],loop[1][i+1],loop[0][i+1]],tile,axis)


def pressure_hull(h):
    h.group='Pressure hull and hold'
    hold=((.9,1.12),(1.52,.72),(1.88,.08),(1.68,-.24),(1.8,-1.72),(1.34,-2.14))
    folded(h,[
        (-8.0, (.3,-.44),(.44,-.5),(.52,-.62),(.46,-.68),(.42,-.82),(.26,-.88)),
        (-7.62,(.42,-.22),(.64,-.34),(.78,-.55),(.7,-.64),(.66,-.87),(.42,-.97)),
        (-7.1, (.52,-.02),(.82,-.17),(1.0,-.47),(.9,-.59),(.86,-.93),(.54,-1.06)),
        (-5.6, (.66,.27),(1.04,.12),(1.32,-.3),(1.18,-.49),(1.14,-1.02),(.74,-1.2)),
        (-4.2, (.74,.48),(1.2,.36),(1.54,-.14),(1.37,-.39),(1.33,-1.14),(.9,-1.36)),
        (-3.15,(.78,.8),(1.34,.56),(1.7,-.03),(1.52,-.31),(1.56,-1.5),(1.14,-1.88)),
        (-2.2,*hold),(4.4,*hold),
        (6.65,(.82,1.0),(1.3,.68),(1.55,.16),(1.4,-.05),(1.42,-.36),(1.12,-.54)),
        (7.4, (.68,.84),(1.08,.6),(1.26,.22),(1.14,.08),(1.12,-.1),(.88,-.2))],
        [(IRON,IRON,IRON,GUN,GUN,GUN,GUN),
         (GOLD,GOLD,GOLD,GUN,GOLD,IRON,GUN),
         (IVORY+1,IVORY,IVORY+1,BLACK,SLATE+1,IRON,GUN),
         (IVORY,IVORY+1,IVORY+3,BLACK,SLATE+3,IRON,GUN),
         (IVORY+1,IVORY,IVORY+2,BLACK,SLATE+2,SLATE,GUN),
         (IVORY,IVORY,IVORY+1,DARK,SLATE+1,SLATE,GUN),
         (SLATE+1,SLATE+2,SLATE,GUN,SLATE,SLATE+1,IRON),
         (SLATE,SLATE+1,SLATE+2,GUN,SLATE+3,IRON,FLAG),
         (IRON,SLATE,GOLD,GUN,IRON,GUN,GUN)],(IRON,LOUVRE))


def flight_deck(h):
    h.group='Flight deck glass'
    h.cockpit([(-7.02,.0,.09,.49,.3,.8),(-5.92,.215,1.06,.66,.4,.66),
               (-4.95,.37,1.45,.74,.44,.7),(-4.2,.48,1.52,.77,.44,.72)],(-4.92,.4),STEEL,.04)
    h.group='Flight deck fittings'
    # Rear door to the crew deck, framed by the systems racks.
    h.box((0,.95,-4.22),(.62,.88,.09),IRON)
    for s in (-1,1):
        h.box((s*.48,1.0,-4.255),(.2,.56,.17),GUN)
        h.box((s*.48,1.1,-4.345),(.14,.24,.03),DASH)
        h.box((s*.48,.86,-4.345),(.14,.035,.03),LED)
        h.shell(s*.53,[(-5.85,.29,.05,.09),(-5.5,.38,.09,.13),(-4.35,.5,.09,.13)],[GUN,SLATE],(GUN,GUN))
        h.box((s*.53,.6,-4.9),(.11,.02,.6),DASH)
        # Broad sill armour, folded along the glass.
        h.mirror_plate(s,[(.52,.03,-7.0),(.74,-.09,-6.9),(1.08,.23,-5.3),(.76,.36,-5.3)],.06,IVORY,EDGE,.03)
        h.mirror_plate(s,[(.76,.36,-5.3),(1.08,.23,-5.3),(1.21,.42,-4.1),(.8,.53,-4.1)],.06,IVORY,EDGE,.03)
        h.box((s*.24,-.61,-7.99),(.2,.085,.07),LED)
    h.group='Crew deck and brow'
    h.shell(0,[(-4.24,.93,.84,.63),(-4.02,.95,.94,.69),(-3.6,.96,.97,.69),(-1.75,1.0,1.0,.62),
               (-.1,1.0,1.03,.55)],
            [IVORY,GOLD,skin(IVORY+1,IVORY+3,IVORY),skin(IVORY+3,IVORY,IVORY)],(DARK,GUN),.34)
    # Work-light bar, hinged up out of the pilot's view.
    h.shell(0,[(-4.52,1.62,.44,.045),(-4.38,1.65,.5,.075),(-3.95,1.64,.5,.07)],SLATE,(GUN,GUN),.3)
    for x in (-.33,-.11,.11,.33):
        h.box((x,1.62,-4.53),(.15,.06,.03),LED)
    for s in (-1,1):
        for z in (-3.34,-2.88):
            h.plate([(s*.985,1.26,z-.16),(s*.985,1.26,z+.16),(s*.985,.96,z+.16),(s*.985,.96,z-.16)],.07,LED,edge=IRON,trim=GUN,bevel=.16)
    h.group='Crew roof hatch'
    h.plate([(-.3,1.64,-1.35),(.3,1.64,-1.35),(.3,1.62,-.75),(-.3,1.62,-.75)],.12,SLATE,edge=IRON,trim=GOLD,bevel=.13)
    h.rod((-.15,1.71,-1.05),(.15,1.71,-1.05),.035,STEEL,5)
    h.box((-.5,1.76,-2.4),(.07,.42,.13),GUN)
    h.rod((-.5,1.8,-2.4),(-.5,2.14,-2.3),.022,STEEL,5)
    # Starboard survey dish finds the rock before the drones leave.
    h.rod((.52,1.55,-2.5),(.52,1.86,-2.5),.06,IRON,6)
    h.tube((.52,1.9,-2.5),(.1,.35,-1),[(-.14,.08),(-.03,.17),(.09,.31),(.07,.27),(-.02,.1)],[GUN,IVORY,EDGE,IRON],10,(GUN,BRASS))


def dorsal(h):
    h.group='Turret deck'
    h.shell(0,[(-.3,1.05,1.05,.5),(.05,1.06,1.16,.55),(2.05,1.06,1.16,.55),(2.4,1.04,1.02,.46)],
            [IRON,skin(SLATE+1,IVORY,IVORY),IRON],(GUN,GUN),.3)
    h.flange((0,1.76,.98),UP,.68,.34)
    h.group='Reactor manifold'
    h.shell(0,[(2.3,1.02,1.02,.3),(6.0,.98,.98,.28),(6.85,.82,.72,.22)],[DARK,skin(SLATE+2,GOLD,SLATE)],(GUN,LOUVRE),.2)
    for j in range(-2,3):
        h.tube((j*.36,1.33,0),AFT,[(2.36,.15),(2.7,.155),(2.85,.135),(4.1,.135),(4.25,.15),(5.4,.15),(5.95,.16)],
               [BRASS,GUN,RIBS if j%2==0 else COPPER,BRONZE,IRON if j%2 else COPPER,BRASS],8,(GUN,GUN))
    for z in (2.76,4.17,5.7):
        h.box((0,1.44,z),(2.02,.13,.14),BRASS if z==4.17 else IRON)
    for s in (-1,1):
        # Handrail along the maintenance walkway beside the reactor.
        h.rod((s*1.32,1.19,2.5),(s*1.32,1.15,6.0),.035,BRASS,5)
        for z in (2.6,3.7,4.8,5.9):
            h.rod((s*1.32,.75,z),(s*1.32,1.17,z),.03,STEEL,5)


def yoke(h,s):
    h.group='Armoured yoke '+str(s)
    ribs=[(.9,1.02,-2.62,1.35,.42),(1.75,.95,-1.8,1.6,.44),(2.95,.74,-.72,1.95,.42),(3.9,.57,.05,2.1,.34)]
    h.foil(s,ribs,
           [IVORY+1,IVORY+2,IVORY],EDGE)
    # One gold line follows the leading edge from brow to drive.
    def crest(k,f,back):
        # Point on the painted top skin, measured back from the leading bevel.
        a,b=ribs[k:k+2]
        x,y,z0,z1,t=(p+(q-p)*f for p,q in zip(a,b))
        w=min((z1-z0)*.16,t*.57)
        return x,y+t*(.5-.16*back/(z1-z0-2*w))+.01,z0+w+back
    for k,f,g in [(0,.25,1),(1,0,1),(2,0,.42)]:
        h.mirror_plate(s,[crest(k,f,.13),crest(k,g,.13),crest(k,g,.36),crest(k,f,.36)],.04,GOLD,BRASS,0)
    h.mirror_plate(s,[(1.36,1.175,-1.12),(2.72,.965,.0),(2.72,.95,1.38),(1.36,1.16,.95)],.09,LOUVRE,STEEL,.05)
    h.group='Rear spar '+str(s)
    h.foil(s,[(1.0,.72,4.95,6.3,.4),(2.2,.62,4.85,5.9,.34),(3.7,.5,4.6,5.45,.34)],[SLATE+2,SLATE],IRON)
    h.umbilical([(s*.95,1.12,5.2),(s*1.5,1.02,5.2),(s*2.4,.92,5.18),(s*3.5,.84,5.0)],.085)
    h.umbilical([(s*.95,1.05,5.6),(s*1.5,.98,5.55),(s*2.4,.88,5.5),(s*3.5,.8,5.28)],.085)


def drive(h,s):
    h.group='Drive pod '+str(s)
    x=s*4.0
    h.shell(x,[(-2.05,.12,.24,.18,s*3.66),(-1.25,.27,.55,.44,s*3.8),(.3,.4,.86,.78,s*3.97),(.72,.41,.92,.83),
               (.96,.41,.91,.82),(3.3,.4,.96,.89),(5.1,.36,.88,.83),(5.35,.35,.8,.75)],
            [IRON,skin(IVORY+1,SLATE,SLATE+1),skin(IVORY,SLATE+1,SLATE),GOLD,skin(IVORY+3,SLATE+3,SLATE+2),
             skin(SLATE+2,SLATE,SLATE+1),IRON],(BLACK,GUN),.42)
    for y in (.02,.12,.22):
        h.box((s*3.66,y,-2.07),(.36,.04,.07),STEEL)
    h.vent(x,1.265,1.95,.7,1.25,.11)
    h.tube((x,.35,0),AFT,[(5.2,.77),(5.5,.81),(5.63,.88),(5.85,.88),(5.99,.8),(6.7,.77),(6.87,.83),(7.2,.83)],
           [IRON,BRASS,STEEL,BRASS,RIBS,IRON,GUN],14,(GUN,DARK))
    h.engine(x,.35,7.62,.79,.3)
    h.group='Radiator skirt '+str(s)
    # Swept anhedral radiators also cover parked drones from the flank.
    def fold(f):
        return (4.72+1.23*f,.2-1.75*f,.75+3.45*f,5.05+1.6*f)
    h.foil(s,[(*fold(0),.44),(*fold(.3),.36),(*fold(.38),.34),(*fold(1),.13)],[SLATE+1,GOLD,IVORY],EDGE)
    def on(f,g):
        x,y,z0,z1=fold(f)
        t=.38-.24*f
        return (x+.82*t*.41,y+.57*t*.41,z0+(z1-z0)*g)
    h.mirror_plate(s,[on(.47,.24),on(.83,.27),on(.83,.76),on(.47,.76)],.07,LOUVRE,STEEL,.05)
    h.box((s*5.93,-1.44,4.85),(.07,.1,.4),RED if s<0 else CYAN)


def flank(h,s):
    h.group='Cargo doors '+str(s)
    def wall(z0,z1,y0,y1,depth,tile,**kw):
        def x(y): return s*(1.68+.12*(-.24-y)/1.48+.03)
        h.plate([(x(y0),y0,z0),(x(y0),y0,z1),(x(y1),y1,z1),(x(y1),y1,z0)],depth,tile,
                uv=[(0,0),(1,0),(1,1),(0,1)],**kw)
    for z in (-1.0,1.2):
        wall(z,z+1.78,-.42,-1.6,.1,GOLD,edge=GUN,trim=BRASS,bevel=.02)
        wall(z+.1,z+1.68,-.5,-1.52,.17,FLAG,edge=IRON,trim=STEEL,bevel=.04)
        for dz in (.45,1.33):
            h.box((s*1.86,-1.0,z+dz),(.1,.96,.07),IRON)
    # Overhead door rail doubles as the hoist track.
    h.rod((s*1.86,-.3,-1.15),(s*1.86,-.3,3.15),.06,BRASS,6)
    h.group='Docking collar '+str(s)
    h.tube((s*1.5,-.86,-1.78),(s,0,0),[(0,.52),(.3,.52),(.36,.46),(.46,.46),(.46,.36),(.36,.34)],
           [SLATE,STEEL,GOLD,EDGE,GUN],12,(GUN,IRON),.5)
    h.box((s*1.87,-.86,-1.78),(.05,.44,.06),STEEL)
    for y in (-1.42,-1.62):
        h.box((s*1.78,y,-1.78),(.16,.05,.5),STEEL)
    h.group='Cheek cannon '+str(s)
    h.shell(s*1.98,[(-4.0,-.2,.17,.17),(-3.72,-.18,.23,.24),(-3.3,-.14,.27,.29),(-1.6,.0,.3,.34),(-.3,.1,.14,.18)],
            [GUN,GOLD,skin(IVORY,IVORY,SLATE),SLATE+2],(GUN,IRON),.36)
    h.cannon(int(s>0),s*1.98,-.2,-5.25,.125,1.4,GOLD)


def belly(h):
    h.group='Drone bays and ore hatch'
    h.shell(0,[(-2.35,-2.1,.7,.1),(-2.0,-2.16,1.02,.16),(4.0,-2.16,1.02,.16),(4.3,-2.12,.9,.1)],
            [IRON,skin(GUN,SLATE,IRON,GUN),IRON],(GUN,GUN),.3)
    for z in (-.75,2.75):
        h.drone_cradle(0,-2.46,z)
        for s in (-1,1):
            h.box((s*.86,-2.33,z),(.1,.09,1.4),GOLD)
    h.box((0,-2.33,1.0),(1.1,.09,.62),BRASS)
    h.box((0,-2.36,1.0),(.94,.09,.48),LOUVRE)
    h.group='Stern ramp'
    h.plate([(-1.12,-2.06,4.56),(1.12,-2.06,4.56),(.98,-.66,6.55),(-.98,-.66,6.55)],.13,GUN,FLAG,edge=GOLD,trim=GOLD,bevel=.05)
    h.rod((-1.25,-2.12,4.46),(1.25,-2.12,4.46),.09,BRASS,8)
    for s in (-1,1):
        h.rod((s*1.27,-1.9,4.65),(s*1.2,-.45,6.65),.065,STEEL,6)
        h.box((s*.72,.12,7.42),(.32,.1,.06),LED)
        h.box((s*.72,.42,7.42),(.32,.1,.06),RED)
    h.group='Chin mounts'
    h.launcher(0,-1.6,-4.45,.22,1.3)
    h.shell(0,[(-6.3,-1.1,.17,.17),(-6.0,-1.08,.24,.24),(-4.9,-1.12,.3,.24),(-4.2,-1.12,.4,.16)],
            [GOLD,SLATE+1,IRON],(GUN,GUN),.36)
    h.cannon(2,0,-1.12,-7.55,.125,1.4,GOLD)


def freya():
    h=Craft('Freya',8)
    pressure_hull(h)
    flight_deck(h)
    dorsal(h)
    belly(h)
    for s in (-1,1):
        flank(h,s)
        yoke(h,s)
        drive(h,s)
    return h
