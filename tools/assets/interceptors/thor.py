"""Thor. A low flight deck beneath three staggered torpedo cells. Four
separate engine pods are carried on swept spars above the magazine.
"""
from finish import (BLUE as SLATE, WHITE, GOLD as ORANGE, DARK, GUN, IRON, STEEL, RIBS,
                    LOUVRE, BRONZE, EDGE, LED)
from yard import Craft, AFT, UP, skin


def coat(top,side,shoulder=None,low=None,belly=GUN):
    shoulder=top if shoulder is None else shoulder
    low=IRON if low is None else low
    return (top,shoulder,side,low,belly,low,side,shoulder)


def flight_deck(h):
    h.group='Armoured chin'
    h.shell(0,[(-7.8,-1.934,.508,.206),(-7.409,-1.864,1.311,.392),
               (-6.703,-1.746,1.747,.454),(-5.539,-1.634,1.548,.493),
               (-4.488,-1.531,1.292,.531),(-3.099,-1.444,1.35,.777),
               (-1.077,-1.05,1.487,1.322),(2.134,-.498,1.908,1.304),(5.659,-.25,1.214,.795)],
            [IRON,skin(WHITE,SLATE),coat(SLATE+4,IRON,SLATE),coat(ORANGE,ORANGE,low=ORANGE),
             coat(SLATE+2,SLATE+3),coat(SLATE+4,SLATE),coat(SLATE+2,SLATE+4),GUN],(GUN,IRON),.391)
    h.cockpit([(-7.339,-1.468,-1.326,.774,.72,.865),(-6.679,-1.316,-.458,1.111,.735,.833),
               (-5.276,-1.17,-.321,1.096,.661,.851)],(-6.039,-1.22),STEEL,.065,True)
    # The hatches open forward of the shoulder launchers.
    for s in (-1,1):
        h.group='Crew hatch '+str(s)
        h.mirror_plate(s,[(1.288,-.761,-5.074),(1.198,-.666,-4.402),
                          (1.304,-1.318,-4.402),(1.407,-1.386,-5.074)],.12,ORANGE,IRON)
        h.mirror_plate(s,[(1.313,-.814,-4.994),(1.245,-.741,-4.482),
                          (1.342,-1.249,-4.482),(1.421,-1.306,-4.994)],.128,SLATE+2,STEEL)


def magazine_spine(h):
    h.group='Torpedo magazine'
    h.shell(0,[(-5.42,-.668,1.232,.482),(-5.217,-.465,1.268,.566),
               (-4.885,-.382,1.174,.374),(-4.331,-.148,1.098,.486),
               (-3.765,.024,.98,.626),(-1.781,.56,1.411,.754),(.257,.903,1.632,1.012),
               (2.326,1.162,1.703,1.118),(4.772,1.247,1.554,1.111),
               (6.346,1.222,1.317,1.043),(7.186,1.043,.745,.649)],
            [SLATE,WHITE,IRON,SLATE+4,skin(SLATE+2,SLATE+1),skin(SLATE+4,GUN,SLATE),
             SLATE+3,skin(SLATE+2,SLATE,SLATE+4),IRON,SLATE],(DARK,LOUVRE),.364)
    h.flange((-.005336,2.520907,5.654726),UP,.738,.356)
    # Two rails let a dockside hoist run straight from the aft deck to the
    # three launch cells. The split doors between them open on the ready rack.
    h.group='Reload deck'
    for s in (-1,1):
        h.mirror_plate(s,[(.071,1.891,.219),(.661,1.891,.219),(.783,2.269,2.217),
                          (.071,2.269,2.217)],.133,WHITE+2,ORANGE,.053)
        h.box((s*.367,1.999,.541),(.337,.121,.071),EDGE)
        h.box((s*.367,2.303,1.971),(.337,.107,.071),EDGE)
        for a,b in [((.853,1.313,-1.721),(.931,1.931,.193)),((.931,1.931,.193),(1.031,2.337,2.291)),
                    ((1.031,2.337,2.291),(.939,2.393,4.611))]:
            h.rod((s*a[0],a[1],a[2]),(s*b[0],b[1],b[2]),.071,STEEL,6)
    h.vent(0,2.311,3.547,1.283,1.571,.187)
    h.group='Centre torpedo cell'
    h.shell(0,[(-4.352,.924,.401,.381),(-3.818,.89,.522,.523),
               (-2.713,.873,.66,.654),(-1.283,.91,.719,.559)],
            [SLATE,coat(WHITE,SLATE+2,WHITE),coat(SLATE+3,SLATE)],(GUN,IRON))
    h.launcher(0,.924,-4.524,.268,.86,ORANGE)
    h.group='Belly bay'
    h.shell(0,[(-2.817,-2.038,.763,.398),(-2.095,-2.154,1.003,.536),
               (1.157,-2.222,1.044,.829),(1.803,-2.145,1.023,.714),(4.296,-1.465,.812,.638)],
            [IRON,coat(SLATE+2,SLATE+4,belly=SLATE+2),ORANGE,IRON],(GUN,LOUVRE))
    for s in (-1,1):
        # Bomb-bay doors follow the falling keel and hinge at the outside.
        h.mirror_plate(s,[(.057,-2.747,-1.717),(.633,-2.747,-1.717),
                          (.659,-3.041,.887),(.057,-3.041,.887)],.121,SLATE+4,ORANGE,.043)
        for z,y in [(-1.263,-2.791),(-.341,-2.897),(.527,-3.003)]:
            h.box((s*.709,y,z),(.173,.137,.241),STEEL)


def shoulder(h,s):
    # Both magazines run along the neck above the gun drums. Leave the gap
    # to the outer nacelles open all the way back to the swept spar.
    h.group='Shoulder torpedo cell '+str(s)
    x=s*1.873
    h.launcher(x,-.278,-4.242,.266,.86,ORANGE)
    h.shell(x,[(-4.058,-.287,.409,.394),(-3.89,-.304,.447,.438),
               (-3.765,-.317,.475,.471),(-3.493,-.328,.536,.542),
               (-1.732,-.293,.705,.766,s*1.742),(-.472,-.234,.538,.826,s*1.43)],
            [STEEL,coat(ORANGE,ORANGE,low=ORANGE),coat(SLATE,SLATE+3),
             coat(WHITE+2,SLATE+2,WHITE,SLATE+4),GUN],(IRON,DARK))
    h.mirror_plate(s,[(2.428,-.078,-3.381),(2.456,-.019,-2.162),
                      (2.456,-.625,-2.162),(2.428,-.574,-3.381)],.084,SLATE+4,ORANGE)
    h.vent(x,.294,-2.993,.49,.539,.103)


def gun(h,s):
    h.group='Rail battery '+str(s)
    x=s*2.041
    h.cannon(int(s>0),x,-1.948,-7.825,.148,2.081,ORANGE)
    h.shell(x,[(-6.026,-1.948,.251,.276),(-5.546,-1.871,.323,.357,s*1.946),
               (-5.237,-1.783,.376,.428,s*1.838),(-3.494,-1.46,.511,.543,s*1.669),
               (-2.424,-1.25,.354,.444,s*1.411)],
            [GUN,ORANGE,coat(WHITE+3,SLATE+2,WHITE),SLATE],(IRON,LOUVRE))
    for side in (-1,1):
        y=-1.948+side*.158
        h.shell(x,[(-7.463,y,.065,.037),(-7.32,y,.086,.057),
                   (-6.508,y,.1,.063),(-5.917,y,.129,.091)],
                [ORANGE,SLATE+2,IRON],(STEEL,GUN))
    h.box((x,-1.552,-5.579),(.263,.126,.343),GUN)
    h.box((x,-1.552,-5.752),(.18,.059,.032),LED)
    # Slug drum below the launcher, reachable from the hangar floor.
    h.tube((s*2.026,-1.391,-3.677),(s,0,0),[(-.317,.383),(.077,.383),(.137,.327),(.137,.193),(.183,.169)],
           [GUN,ORANGE,STEEL,IRON],12,(GUN,EDGE),.5)


def engine_block(h,s):
    h.group='Canted carry-through '+str(s)
    h.foil(s,[(1.011,.324,-2.613,5.854,.943),(2.774,.894,-1.854,5.167,1.014),
              (3.734,1.203,-1.163,4.613,.814),(4.997,1.486,-.242,3.803,.598),
              (5.918,1.594,-.118,3.124,.695)],[SLATE+2,WHITE,SLATE+3,SLATE])
    h.foil(s,[(1.135,-.706,.712,4.647,.887),(3.261,-.221,1.268,4.218,.781),
              (5.758,.677,1.894,3.611,.43)],[IRON,SLATE+4])
    h.group='Outboard engine '+str(s)
    x=s*5.76
    h.shell(x,[(-4.539,.079,.263,.137,s*4.953),(-3.183,.466,.692,.501,s*5.309),
               (-2.532,.638,.855,.697,s*5.394),
               (-1.976,.711,.904,.775,s*5.431),(.197,1.066,1.166,.994,s*5.597),
               (1.296,1.254,1.214,1.148),(1.815,1.301,1.207,1.167),
               (4.856,1.373,1.192,1.163),(5.505,1.371,1.176,1.127),(6.446,1.371,1.021,1.001)],
            [IRON,coat(ORANGE,ORANGE,low=ORANGE),coat(SLATE+2,SLATE+4,SLATE),
             coat(WHITE+2,SLATE+2,WHITE+4,SLATE),coat(SLATE+4,SLATE+2,WHITE+4,SLATE),
             coat(ORANGE,ORANGE,low=ORANGE,belly=ORANGE),coat(SLATE+2,SLATE+3,SLATE,SLATE+4,SLATE),
             IRON,RIBS],(STEEL,DARK),.389)
    h.mirror_plate(s,[(4.891,.227,-4.455),(5.269,.227,-4.455),
                      (6.306,1.789,-1.376),(5.867,1.789,-1.376)],.098,WHITE,IRON)
    h.vent(x,2.527,3.621,.923,1.825,.151)
    # A coolant line follows the service shutters on the outside wall.
    h.mirror_plate(s,[(6.914,1.78,1.903),(6.944,1.864,4.729),
                      (6.946,.855,4.29),(6.904,.759,2.025)],.145,GUN)
    for i in range(5):
        z=2.541+i*.409
        h.mirror_plate(s,[(6.984,1.692,z),(6.986,1.699,z+.237),
                          (6.984,1.089,z+.078),(6.982,1.072,z-.148)],.083,STEEL)
    h.umbilical([(s*6.766,1.678,.914),(s*6.99,1.796,1.775),
                 (s*7.017,1.828,4.763),(s*6.777,1.743,5.367)],.049)
    # Swept fins rise from the outboard engine bands.
    h.group='Tail fin '+str(s)
    def fin(points,d,tile):
        h.mirror_plate(s,[(6.436+.379*(y-1.955),y,z) for z,y in points],d,tile,IRON)
    fin([(1.792,1.902),(4.994,3.801),(6.631,3.999),
         (5.616,1.97)],.318,SLATE+3)
    fin([(3.878,3.142),(4.982,3.804),(6.632,4.006),
         (6.398,3.542)],.347,ORANGE)
    fin([(3.227,2.718),(3.86,3.115),(6.378,3.505),
         (6.237,3.183)],.354,WHITE+3)
    h.beacon(s*6.98,1.325,2.214)
    h.group='Inboard engine '+str(s)
    x=s*3.072
    h.tube((x,1.501,0),AFT,[(-1.788,.571),(-1.613,.747),(-1.132,.749),(-.865,.893),
          (.687,.949),(1.429,1.072),(1.731,1.121),(4.791,1.128),(5.296,1.138),(6.438,1.024)],
          [IRON,GUN,SLATE+2,SLATE+4,STEEL,ORANGE,SLATE+3,IRON,RIBS],12,(LOUVRE,DARK))
    h.shell(x,[(.751,2.32,.391,.167),(1.63,2.634,.578,.236),
               (4.646,2.674,.537,.263),(5.468,2.499,.368,.113)],
            [GUN,SLATE+3,IRON],(GUN,LOUVRE))
    h.vent(x,2.938,3.33,.704,1.626,.127)
    h.tube((x,1.501,-1.788),AFT,[(-.086,.558),(-.019,.667),(.216,.711)],
           [STEEL,GUN],12,(None,None))
    for j in (-1,0,1):
        h.box((x,1.5+j*.246,-1.837),(1.033,.085,.157),STEEL)
    h.shell(x,[(-2.328,1.989,.39,.069),(-1.767,2.051,.659,.169),
               (-1.107,2.217,.698,.266),(.312,2.249,.588,.267)],
            [ORANGE,SLATE+4,SLATE],(GUN,IRON))
    # The common saddle shares one coolant loop and locks both engines to
    # the spar. It lifts away to change either powerplant.
    h.group='Engine saddle '+str(s)
    h.shell(s*4.416,[(.419,1.717,.4,.221),(1.223,1.917,.76,.397),
                     (4.398,1.947,.76,.409),(4.554,1.807,.52,.247)],
            [SLATE+4,coat(WHITE+2,SLATE,WHITE),IRON],(IRON,GUN),.363)
    for i in range(4):
        h.box((s*4.416,2.359,1.927+i*.609),(.619,.099,.201),IRON)
    h.group='Exhaust bells '+str(s)
    for cx,y in [(s*3.072,1.501),(s*5.76,1.371)]:
        h.tube((cx,y,0),AFT,[(6.187,.964),(6.546,1.053),(6.741,1.079),
               (7.116,.982),(7.332,.961)],[GUN,BRONZE,RIBS,IRON],14,(GUN,DARK))
        h.engine(cx,y,7.8,.938,.374)


def thor():
    h=Craft('Thor',7.8)
    flight_deck(h)
    magazine_spine(h)
    for s in (-1,1):
        shoulder(h,s)
        gun(h,s)
        engine_block(h,s)
    return h
