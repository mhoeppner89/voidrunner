"""Odin. Panoramic bridge, crew cabin and one large survey eye on a common
spine. A swept radiator wing carries the paired outboard drives.
"""
from finish import (BLUE as PEARL, WHITE as TEAL, GOLD, DARK, GUN, IRON, STEEL, BLACK,
                    RIBS, LOUVRE, BRASS, BRONZE, CYAN, GLASS, EDGE, LED)
from yard import Craft, AFT, FORE, UP, DOWN
from parts import pilot
import math


def observatory(h):
    # Pressure arches open out from the small brow, with a single uninterrupted
    # centre pane and radial side lights matching the cockpit's curved header.
    h.group='Observation cupola'
    bows=[]
    for z,b,w,height in [(-5.914,.011,.526,.214),(-5.306,.127,.879,.859),
                          (-4.246,.212,1.08,1.125),(-3.074,.243,1.134,1.163)]:
        bows.append([(w*math.sin(t),b+height*math.cos(t),z)
                     for t in [(k-3.5)*math.pi/7 for k in range(8)]])
    for n,(a,b) in enumerate(zip(bows,bows[1:])):
        for j in range(7):
            h.face([a[j],a[j+1],b[j+1],b[j]],GLASS,(j-3,1,-1))
        for j in (0,2,5,7):
            h.rod(a[j],b[j],.047 if j in (0,7) else .027,EDGE,5)
    for i,arch in enumerate(bows):
        for a,b in zip(arch,arch[1:]):
            h.rod(a,b,.061 if i in (0,3) else .029,TEAL if i==3 else STEEL,5)
    h.face(bows[0],TEAL,(0,0,-1),h.planar(bows[0],0,1))
    h.face(bows[-1],IRON,AFT,h.planar(bows[-1],0,1))
    h.shell(0,[(-5.964,.047,.621,.097),(-5.305,.105,.914,.109),
               (-4.246,.221,1.108,.17),(-3.01,.227,1.213,.199)],
            [TEAL,IRON,TEAL],(STEEL,IRON))
    pilot(h,(-4.352,.358))

def coat(top,side,shoulder=None,low=None,belly=GUN):
    """Octagonal skin with a painted lower chamfer, unlike yard.skin's bare one."""
    shoulder=top if shoulder is None else shoulder
    low=side if low is None else low
    return (top,shoulder,side,low,belly,low,side,shoulder)


def pressure_hull(h):
    h.group='Pressure hull'
    h.shell(0,[(-6.398,-.273,.347,.204),(-5.928,-.263,.77,.319),
               (-5.117,-.257,.87,.434),(-4.3,-.229,.816,.465),(-3.408,-.291,1.409,.69),
               (-1.953,-.488,1.678,.96),(.944,-.794,1.862,1.122),(3.444,-.824,1.889,1.391),
               (5.081,-.773,1.585,1.166),(5.79,-.664,1.097,.803)],
            [TEAL,coat(TEAL+2,PEARL),coat(TEAL+3,PEARL+2),coat(TEAL,PEARL+4),
             coat(TEAL+2,PEARL+2),coat(TEAL,PEARL+3),coat(TEAL,TEAL+2,low=TEAL+4),
             coat(TEAL,PEARL+4),GUN],(GUN,IRON),.437)
    # Aft docking collar. It is the only pressure door on the thrust side and
    # sits on the axis, inside the ring of eight bells.
    h.tube((0,-.66,5.79),AFT,[(-.1,.66),(.09,.66),(.14,.6),(.14,.46),(.02,.44)],
           [IRON,GOLD,STEEL,GUN],12,(GUN,DARK),.5)
    h.box((0,-.66,5.83),(.075,.8,.05),STEEL)
    h.group='Keel and drone deck'
    h.shell(0,[(-5.249,-.694,.176,.369),(-4.268,-.793,.381,.489),
               (-2.097,-1.228,1.02,.531),(-1.414,-1.343,1.343,.571),
               (.17,-1.782,1.387,.62),(1.929,-1.877,1.491,.509),(4.886,-1.785,1.339,.6)],
            [GUN,coat(PEARL,PEARL+3,belly=PEARL+4),coat(TEAL,TEAL,belly=TEAL+4),
             coat(IRON,TEAL+2,belly=GUN),coat(IRON,TEAL+4,belly=GUN),IRON],(GUN,LOUVRE))
    # Carry the two seats on a common crossmember. Even two combat
    # drones (2.22 across each) can drop straight down side by side.
    h.shell(0,[(-.86,-1.98,1.27,.13),(-.48,-2.12,1.85,.21),
               (1.1,-2.12,1.85,.21),(1.54,-2.02,1.39,.14)],
            [TEAL+2,IRON,TEAL+2],(GUN,GUN))
    for s in (-1,1):
        h.drone_cradle(s*1.235,-2.495,.29)
        # Guide rails line a returning drone up with its cradle.
        h.shell(s*1.953,[(-1.571,-1.689,.079,.093),(-1.12,-2.117,.108,.138),
                         (1.48,-2.289,.108,.138),(2.069,-2.093,.087,.121)],
                [TEAL+2,IRON,TEAL+2],(GUN,GUN))
    h.group='Ventral cannon'
    h.shell(0,[(-5.372,-.927,.189,.168),(-4.701,-.841,.41,.427),
               (-3.187,-.874,.482,.552)],[TEAL,PEARL+3],(GUN,IRON))
    h.cannon(2,0,-.957,-6.538,.128,1.546,GOLD)


def habitat(h):
    # Everybody lives between the bridge and the drive frame. A thick roof
    # carries the reactor loads over the cabin windows.
    h.group='Crew cabin'
    h.shell(0,[(-3.245,.637,1.233,.821),(-2.87,.691,1.349,.863),(-2.671,.689,1.361,.871),
               (-1.273,.641,1.422,.878),(-.13,.579,1.419,.841),(.871,.436,1.314,.781)],
            [coat(TEAL,TEAL),coat(GOLD,GOLD),coat(TEAL+2,PEARL+2,TEAL),
             coat(TEAL+4,PEARL,TEAL),coat(TEAL,PEARL+4,TEAL+2)],(GUN,IRON),.472)
    h.shell(0,[(-4.053,1.415,.43,.044),(-3.571,1.473,.827,.095),
               (-3.031,1.506,1.007,.12),(-2.594,1.499,.981,.097)],
            [coat(TEAL,TEAL),coat(TEAL+2,GOLD,TEAL),TEAL],(GOLD,TEAL),.313)
    # Bolted roof section lifts out with the galley and lab racks.
    h.mirror_plate(1,[(-.601,1.553,-2.279),(.601,1.553,-2.279),(.719,1.506,-.443),
                      (-.719,1.506,-.443)],.127,PEARL+2,GOLD,.062)
    h.vent(0,1.584,-1.913,.671,.391,.107)
    h.tube((0,1.586,-.963),UP,[(-.09,.327),(.031,.327),(.052,.279)],[GOLD,STEEL],10,(GUN,TEAL),.5)
    h.box((0,1.659,-.963),(.317,.053,.061),EDGE)
    for s in (-1,1):
        h.group='Cabin windows '+str(s)
        h.shell(s*1.401,[(-2.412,.739,.049,.192),(-2.312,.739,.071,.223),
                         (-.791,.713,.078,.223),(-.691,.713,.046,.192)],IRON,(IRON,IRON))
        for z in (-2.131,-1.743,-1.355,-.967):
            h.box((s*1.476,.751,z),(.037,.157,.233),LED)
        # Hand line from the boarding door to the wing root.
        h.rod((s*1.463,.372,-2.519),(s*1.496,.312,-.511),.032,BRASS,5)
        h.group='Boarding door '+str(s)
        h.mirror_plate(s,[(1.592,.06,-1.848),(1.711,.034,-1.033),
                          (1.793,-.879,-.987),(1.681,-.819,-1.848)],.117,GOLD,IRON)
        h.mirror_plate(s,[(1.633,-.023,-1.766),(1.737,-.045,-1.119),
                          (1.81,-.792,-1.077),(1.709,-.743,-1.766)],.137,PEARL+2,STEEL)


def survey_eye(h):
    # Odin gave up one eye for wisdom. The deep-range array looks over the
    # cabin roof and its receiver spine ties both dorsal drives together.
    h.group='Survey array'
    y,z=2.041,1.031
    h.tube((0,y,z),FORE,[(-1.022,.439),(-.448,.626),(-.133,.683),(.021,.683),(.069,.641),
           (.069,.561),(-.095,.421),(-.151,.24),(-.053,.171),(-.053,.128),(-.079,.121)],
           [TEAL,PEARL,GOLD,STEEL,IRON,PEARL,STEEL,GUN,GOLD,BLACK],14,(IRON,CYAN),.5)
    for i in range(3):
        a=math.tau*(i/3+.25)
        h.rod((.55*math.cos(a),y+.55*math.sin(a),z-.071),
              (.15*math.cos(a),y+.15*math.sin(a),z+.029),.026,BRASS,5)
    h.group='Receiver spine'
    h.shell(0,[(.421,.856,.834,.527),(1.193,1.133,.719,.761),(2.391,1.221,.773,.789),
               (4.873,1.153,.863,.683),(5.491,1.029,.684,.476)],
            [coat(TEAL,TEAL+2),coat(TEAL+2,TEAL),coat(TEAL,IRON),GUN],(IRON,LOUVRE),.3)
    h.shell(0,[(1.543,2.028,.467,.459),(2.329,1.981,.542,.441),
               (3.711,1.913,.579,.369),(4.681,1.797,.477,.249)],
            [coat(PEARL,PEARL+4,TEAL),coat(TEAL+4,PEARL,TEAL),coat(TEAL,TEAL)],(IRON,LOUVRE),.341)
    for i in range(3):
        h.box((0,2.36-.041*i,2.531+.513*i),(.707,.09,.171),IRON)


def dorsal_drive(h,s):
    h.group='Dorsal drive '+str(s)
    x=s*1.549
    h.shell(x,[(-1.523,1.421,.093,.055,s*1.079),(-.704,1.493,.363,.249,s*1.224),
               (.271,1.573,.609,.527,s*1.418),(1.419,1.639,.741,.727,s*1.527),
               (1.627,1.647,.753,.741),(3.673,1.671,.787,.779),(5.071,1.671,.763,.751),
               (5.883,1.671,.671,.655)],
            [coat(TEAL,TEAL),coat(TEAL,PEARL),coat(TEAL+2,PEARL+2),coat(GOLD,GOLD),
             coat(TEAL+3,PEARL+3),coat(TEAL,PEARL+4),RIBS],(GOLD,GUN),.372)
    h.vent(x,2.447,2.707,.673,1.459,.131)
    h.engine(x,1.671,6.4,.677,.342)
    # Pylon and frame pass thrust into the cabin roof and wing box.
    h.shell(s*1.257,[(.813,.427,.297,.479),(1.997,.411,.442,.611),
                     (4.749,.377,.452,.627),(5.333,.327,.343,.449)],
            [coat(TEAL,PEARL),coat(IRON,PEARL+2),GUN],(IRON,LOUVRE))
    h.umbilical([(s*2.193,1.391,1.913),(s*2.351,1.169,2.309),
                 (s*2.367,1.153,4.077),(s*2.226,1.369,4.521)],.061)


def outrigger(h,s):
    h.group='Radiator wing '+str(s)
    # Three chordwise bays. The middle one is the radiator that rejects heat
    # from both the dorsal and outboard drives.
    ribs=[(1.247,.301,-2.977,5.267,.849),(2.117,.189,-2.071,5.317,.717),
          (2.939,-.143,-1.177,5.283,.577),(3.559,-.531,-.457,5.191,.527)]
    cuts=(0,.075,.31,.72,.925,1)
    level=(0,.42,.5,.45,.27,-.02)
    lower=(0,-.45,-.5,-.48,-.33,-.02)
    grid=[[(s*x,y+t*v,a+(b-a)*c) for c,v in zip(cuts,level)] for x,y,a,b,t in ribs]
    under=[[(s*x,y+t*v,a+(b-a)*c) for c,v in zip(cuts,lower)] for x,y,a,b,t in ribs]
    top=[[TEAL,TEAL+2,LOUVRE,TEAL,GUN],[TEAL,PEARL+2,LOUVRE,PEARL+4,GUN],[TEAL,PEARL,TEAL,PEARL,GUN]]
    base=[[TEAL,TEAL+2,GUN,TEAL+4,GUN],[TEAL,PEARL+4,LOUVRE,PEARL+2,GUN],[TEAL,PEARL,GUN,PEARL,GUN]]
    for rows,tiles,up in [(grid,top,1),(under,base,-1)]:
        for i in range(3):
            for j in range(5):
                h.face([rows[i][j],rows[i+1][j],rows[i+1][j+1],rows[i][j+1]],tiles[i][j],(0,up,0))
    for i,sign in [(0,-s),(3,s)]:
        loop=grid[i]+under[i][-2:0:-1]
        h.face(loop,GUN,(sign,0,0),h.planar(loop,2,1))
    # Raised spar caps frame the radiator, with a grab line on the front one.
    for c in (.31,.72):
        k=cuts.index(c)
        for a,b in zip(grid,grid[1:]):
            p,q=a[k],b[k]
            h.plate([(p[0],p[1]+.025,p[2]-.09),(q[0],q[1]+.025,q[2]-.09),
                     (q[0],q[1]+.025,q[2]+.09),(p[0],p[1]+.025,p[2]+.09)],.115,GOLD,edge=IRON,trim=GOLD)
    h.group='Outboard drive '+str(s)
    x=s*3.638
    h.shell(x,[(-2.697,-.699,.173,.173),(-2.083,-.707,.371,.409),(-1.171,-.783,.549,.787),
               (.179,-.939,.671,1.127),(1.919,-1.049,.717,1.317),(2.107,-1.057,.719,1.327),
               (4.243,-1.09,.709,1.401),(5.227,-1.09,.643,1.337)],
            [TEAL,coat(TEAL,TEAL,belly=TEAL),coat(TEAL,PEARL,PEARL+2,TEAL,TEAL),
             coat(TEAL+3,PEARL+2,TEAL,TEAL+2,TEAL+4),coat(GOLD,GOLD,belly=GOLD),
             coat(TEAL+4,PEARL+4,TEAL,TEAL+2,TEAL),coat(IRON,RIBS)],(GUN,LOUVRE),.419)
    h.cannon(int(s>0),x,-.699,-3.978,.122,1.523,GOLD)
    # One wide access door serves the gun drive and both reactors.
    h.mirror_plate(s,[(4.303,-.471,.383),(4.369,-.496,1.727),
                      (4.369,-1.443,1.727),(4.303,-1.331,.383)],.105,PEARL+2,IRON)
    h.beacon(s*4.341,-.689,2.483)
    for y in (-.273,-1.907):
        h.tube((x,y,0),AFT,[(4.977,.584),(5.369,.584),(5.519,.557),(6.084,.514)],
               [IRON,BRONZE,RIBS],12,(None,GUN))
        h.engine(x,y,6.4,.527)


def ventral_drive(h,s):
    h.group='Ventral drive '+str(s)
    x=s*1.216
    h.shell(x,[(1.741,-1.917,.274,.221),(2.819,-1.991,.659,.609),
               (4.761,-2.038,.744,.722),(5.327,-2.038,.697,.674),(6.044,-2.038,.611,.611)],
            [coat(TEAL,TEAL,belly=TEAL),coat(TEAL,PEARL+3,belly=TEAL+2),GOLD,RIBS],(IRON,GUN),.352)
    h.engine(x,-2.038,6.4,.625,.29)


def odin():
    h=Craft('Odin',6.4)
    pressure_hull(h)
    observatory(h)
    habitat(h)
    survey_eye(h)
    for s in (-1,1):
        h.group='Torpedo cheek '+str(s)
        h.shell(s*1.214,[(-4.389,-.596,.346,.349),(-3.821,-.523,.483,.559),
                          (-2.671,-.461,.497,.641),(-1.861,-.447,.453,.619)],
                [coat(TEAL,TEAL),coat(TEAL,PEARL+2),coat(TEAL+2,PEARL)],(GUN,IRON))
        h.launcher(s*1.214,-.588,-4.548,.219,.747)
        outrigger(h,s)
        dorsal_drive(h,s)
        ventral_drive(h,s)
    return h
