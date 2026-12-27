"""Artemis LN-9. Preserve the lancer's stations from the original Blender build."""
from math import cos, sin, tau

from finish import BLUE, WHITE, GOLD, DARK, GUN, IRON, STEEL, LOUVRE, FLAG, PORT, BRASS, LED
from yard import Craft, AFT, DOWN, skin

# The original drawings (authoring/models/lancer/support/build-conformant.py)
# use fore, span and height in hull radii. Fittings use flight units, nose at -Z.
K = 6.65 * 1.02


def pressure_hull(h):
    h.group='Armoured pressure hull'
    # Fore, half beam, roof and keel. The flat ridge widens towards the cabin.
    stations=[(.425,.137,.177,-.100),(.30,.143,.179,-.090),(.22,.156,.179,-.130),
              (.06,.166,.183,-.130),(-.15,.167,.206,-.132),(-.40,.153,.211,-.135),
              (-.65,.145,.213,-.135),(-.80,.132,.212,-.128),(-.86,.108,.211,-.094),
              (-.903,.096,.201,-.03),(-.922,.073,.169,.025)]
    rings=[]
    for f,w,t,b in stations:
        roof=.72*(.072-(f-.46)*(.008/.14)) if f>=.06 else .33*w
        d=t-b
        half=[(roof,t),(.76*w,t-.12*d),(w,t-.375*d),(w,b+.375*d),
              (.76*w,b+.13*d),(.33*w,b)]
        rings.append([(s*x*K,y*K,-f*K) for s in (-1,1)
                      for x,y in (reversed(half) if s<0 else half)])
    panels=[]
    for i in range(len(rings)-1):
        paint=BLUE+i%4
        panels.append((GUN,paint,paint,paint,paint,WHITE+i if i<3 else paint,
                       paint,paint,paint,paint,IRON,GUN))
    h.loft(rings,panels,(BLUE,LOUVRE))
    h.group='Spine service covers'
    for i in range(4,8):
        a,b=rings[i:i+2]
        corners=[a[5],a[6],b[6],b[5]]
        h.plate(corners,.052,WHITE+i-4,trim=STEEL,bevel=.083)
    h.shell(0,[(.402,1.304,.344,.157),(.531,1.377,.345,.098),
               (1.312,1.421,.346,.111),(1.392,1.404,.338,.095)],
            [IRON,skin(WHITE+2,BLUE),GUN],(IRON,LOUVRE))
    h.box((0,.653,6.263),(.427,.047,.049),LED)
    # Fit the intake grilles to the actual facets on the sloping shoulders.
    for i in (3,7):
        corners=[rings[k][j] for k,j in [(3,i),(3,i+1),(4,i+1),(4,i)]]
        center=[sum(axis)/4 for axis in zip(*corners)]
        h.plate([[c+(v-c)*.64 for c,v in zip(center,p)] for p in corners],
                .046,LOUVRE,trim=IRON)
    h.group='Ventral turret socket'
    h.flange((0,-1.049,2.658),DOWN,.584,.376)


def bow(h):
    h.group='Chisel bow and lower cheeks'
    # Leave the cabin open over the sill for the seat and side windows.
    stations=[(-5.537,.326,-.047,-.285),(-5.291,.40,.224,-.346),
              (-4.816,.611,.475,-.441),(-4.69,.64,.448,-.463),
              (-4.07,.767,.466,-.604),(-3.324,.848,.475,-.719),
              (-2.792,.919,.463,-.679)]
    rings=[]
    for z,w,t,b in stations:
        d=t-b
        half=[(.68*w,t),(.92*w,t-.10*d),(w,t-.265*d),(w,b+.41*d),
              (.76*w,b+.12*d),(.45*w,b)]
        rings.append([(s*x,y,z) for s in (-1,1) for x,y in (reversed(half) if s<0 else half)])
    h.loft(rings,[(GUN,BLUE,BLUE,c,c,c,c,c,BLUE,BLUE,GUN,GUN)
                  for c in [WHITE,WHITE+1,WHITE,WHITE,WHITE+1,WHITE]],(IRON,GUN))
    h.cockpit([(-4.69,.418,.57,.417,.33,.648),(-4.067,.451,1.083,.51,.25,.613),
               (-3.377,.46,1.149,.538,.27,.641)],(-3.746,.437),IRON,.026)
    h.group='Cab roof and rear bulkhead'
    h.shell(0,[(-3.414,.739,.612,.417),(-3.081,.731,.671,.451),
               (-2.865,.731,.741,.473),(-2.775,.7,.752,.459)],
            [WHITE+1,WHITE,BLUE],(DARK,IRON),.456)
    h.plate([(-.326,1.090,-4.082),(.326,1.090,-4.082),
             (.36,1.163,-3.31),(-.36,1.163,-3.31)],.055,WHITE+1,trim=WHITE)
    for s in (-1,1):
        h.group='Canopy sill and bow fairing '+str(s)
        h.shell(0,[(-4.755,.408,.075,.045,s*.407),(-4.072,.484,.107,.116,s*.523),
                   (-3.358,.481,.138,.119,s*.557),(-2.84,.456,.163,.148,s*.616)],
                [WHITE,WHITE+1,WHITE],(WHITE,WHITE),.485)
        h.rod((s*.578,.586,-4.012),(s*.603,.587,-3.49),.019,BRASS,5)
        h.shell(s*.224,[(-6.034,-.237,.082,.068),(-5.779,-.237,.109,.102),
                        (-5.323,-.23,.109,.103)], [GUN,IRON],(IRON,GUN))
        h.cannon(int(s>0),s*.224,-.244,-6.573,.049,.714,compact=True)
    # The third fixed gun sits under the chin between the two long rails.
    h.group='Chin cannon'
    h.shell(0,[(-5.596,-.324,.135,.117),(-5.295,-.331,.192,.141),
               (-4.753,-.408,.235,.141)], [IRON,BLUE],(GUN,IRON))
    h.cannon(2,0,-.353,-5.911,.064,.677,compact=True)


def drive(h,s,main):
    # Fore, height, horizontal and vertical radii. Both nacelles neck down
    # to a round, open annulus which overlaps the nozzle's outer sleeve.
    circle=[(cos(i*tau/12),sin(i*tau/12)) for i in range(12)]
    if main:
        h.group='Main drive '+str(s)
        x=s*.235*K
        rows=[(.32,-.009,.079,.113),(.36,-.010,.092,.129),(.45,-.010,.113,.138),
              (.65,-.011,.113,.138),(.79,-.008,.112,.136),(.85,.014,.108,.112),
              (.90,.022,.098,.094),(.935,.020,.083,.080),(.954,.016,.061,.065)]
        profile=[(1,0),(1,.55),(.60,.94),(0,1),(-.60,.94),(-1,.55),(-1,0),
                 (-.75,-.38),(-.60,-.80),(0,-1),(.60,-.80),(.75,-.38)]
        colors=[BLUE,BLUE+1,WHITE+1,BLUE+3,WHITE+3,BLUE+2,IRON,GUN]
        end,r,depth=.964,.37,.20
    else:
        h.group='Outboard boost drive '+str(s)
        x=s*.444*K
        rows=[(.214,-.073,.048,.057),(.32,-.084,.065,.068),(.426,-.084,.068,.067),
              (.486,-.081,.063,.060),(.523,-.075,.042,.049)]
        profile=circle
        colors=[BLUE+1,BLUE+2,IRON,GUN]
        end,r,depth=.534,.249,.15
    loops=[[(x+a*w*K,(y+b*t)*K,z*K) for a,b in profile] for z,y,w,t in rows]
    h.loft(loops,colors,(GUN,None))
    z,y=rows[-1][:2]
    lip=[(x+a*.91*r,y*K+b*.91*r,z*K) for a,b in circle]
    for i in range(12):
        h.face([loops[-1][i-1],loops[-1][i],lip[i],lip[i-1]],STEEL,AFT)
    h.engine(x,y*K,end*K,r,depth)


def shoulder(h,s):
    h.group='Shoulder missile receiver '+str(s)
    x=s*.241*K
    h.shell(x,[(-2.069,.220,.237,.187),(-1.085,.207,.373,.546),
               (1.289,.329,.414,.668),(2.249,.243,.38,.600)],
            [skin(WHITE,BLUE+2),skin(WHITE+2,BLUE+3,BLUE),skin(WHITE,BLUE+1,BLUE)],
            (IRON,GUN),.38)
    h.launcher(x,.183,-2.422,.129,.56,compact=True)
    for i,z in enumerate([-.731,-.052,.641]):
        h.shell(x,[(v,.873+v*.103,.183,.022) for v in (z-.231,z+.231)],
                WHITE+i,(WHITE,WHITE))
    h.group='Canted stabilizer '+str(s)
    # Nested plates give both faces the same inset and slim brass datum.
    for shape,thickness,color,trim in [
        ([(.77,.107),(.729,.262),(.70,.300),(.623,.302),(.599,.298),
          (.55,.240),(.49,.108)],.136,BLUE,IRON),
        ([(.713,.150),(.690,.279),(.63,.280),(.581,.229),(.535,.150)],.163,WHITE+1,STEEL),
        ([(.676,.159),(.673,.267),(.644,.267),(.62,.159)],.185,GOLD,BRASS)]:
        h.mirror_plate(s,[((.251+(y-.111)*.215)*K,y*K,z*K) for z,y in shape],
                       thickness,color,trim=trim,bevel=.047)


def wing(h,s):
    # Span, trailing and leading stations, top and bottom surfaces.
    def ribs(rows):
        return [(x*K,(t+b)*K/2,-front*K,-rear*K,(t-b)*K) for x,rear,front,t,b in rows]
    h.group='Wing carrier '+str(s)
    h.foil(s,ribs([(.085,-.535,.25,-.061,-.080),(.15,-.535,.26,-.031,-.087),
                   (.30,-.526,.205,.035,-.116),(.39,-.534,.22,.010,-.159),
                   (.44,-.50,.19,.008,-.170),(.49,-.476,.18,.001,-.166),
                   (.54,-.441,.12,-.049,-.150),(.56,-.434,.10,-.052,-.152)]),
           [GUN,BLUE,BLUE+2,BLUE+1,BLUE+3,BLUE+2,BLUE])
    cover=[(-.282,.399),(-.268,.522),(-.207,.555),(.005,.555),(.043,.510),
           (.043,.421),(.006,.388),(-.207,.388)]
    h.mirror_plate(s,[(x*K,(.006-.20*(x-.40))*K,-f*K) for f,x in cover],
                   .264,WHITE+1,trim=WHITE+2,bevel=.145)
    h.group='Swept forward boom '+str(s)
    finger=[(-.03,.304),(.159,.304),(.282,.385),(.413,.437),(.404,.464),
            (.367,.494),(.208,.540),(-.036,.500)]
    h.plate([(s*x*K,(-.0345-.175*(x-.304))*K,-f*K) for f,x in finger],
            .366,WHITE+2,bottom=BLUE,edge=BLUE+1,trim=WHITE,bevel=.079)
    h.group='Anhedral outer wing '+str(s)
    sections=ribs([(.39,-.519,.20,-.063,-.134),(.49,-.498,.235,-.081,-.161),
                   (.54,-.442,.213,-.075,-.145),(.58,-.422,.0853,-.085,-.154),
                   (.62,-.409,.0578,-.106,-.170),(.74,-.371,-.0094,-.161,-.212),
                   (.90,-.321,-.1312,-.230,-.270),(.985,-.290,-.185,-.265,-.299),
                   (1.001,-.272,-.205,-.282,-.300)])
    # Keep a flat ivory top and dark underside, tapering to narrow edges.
    rims=[]
    for x,y,a,b,d in sections:
        upper=[(s*x,y+d*t,a+(b-a)*f) for f,t in [(0,.075),(.12,.5),(.88,.5),(1,.075)]]
        rims.append(upper+[(x,2*y-v,z) for x,v,z in reversed(upper)])
    colors=[BLUE,BLUE+1,WHITE+2,WHITE+1,FLAG,PORT,WHITE+1,GOLD]
    for left,right,tile in zip(rims,rims[1:],colors):
        panel=WHITE if tile in (FLAG,PORT) else tile
        for i,c in enumerate([panel,tile,panel,IRON,BLUE,BLUE+1,BLUE,IRON]):
            j=(i+1)%8
            h.face([left[i],right[i],right[j],left[j]],c,
                   (0,0,1) if i==3 else (0,0,-1) if i==7 else (0,1 if i<3 else -1,0))
    for rim,sign in [(rims[0],-s),(rims[-1],s)]:
        h.face(rim,IRON,(sign,0,0),h.planar(rim,1,2))


def artemis():
    h=Craft('Artemis',K)
    pressure_hull(h)
    bow(h)
    for s in (-1,1):
        shoulder(h,s)
        drive(h,s,True)
        drive(h,s,False)
        wing(h,s)
    return h
