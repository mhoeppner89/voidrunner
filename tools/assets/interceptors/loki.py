"""Loki L6. Heights in flight space; the ridge, chine and keel taper independently."""
from yard import Craft
from finish import (BLUE, WHITE, GOLD, BLACK, IRON, STEEL, EDGE, BRONZE, GUN, DARK,
                    RIBS, LOUVRE, WIRE, GLASS, BRASS, COPPER, PORT)
from parts import AFT, pilot, cannon, nozzle


def pressure_hood(h):
    """Single raked windscreen with two bevels and a broad folded sill."""
    h.group='Pressure canopy'
    def bow(z,w,sill,shoulder,r,roof):
        return [(-w,sill,z),(-w*.931,shoulder,z),(-r,roof,z),
                (r,roof,z),(w*.931,shoulder,z),(w,sill,z)]
    front=bow(-.858,.438,.502,.556,.321,.608)
    main=bow(.312,.623,.493,1.05,.408,1.179)
    back=bow(1.634,.637,.532,1.087,.428,1.215)
    for a,b in [(front,main),(main,back)]:
        for i in range(5):
            h.face([a[i],a[i+1],b[i+1],b[i]],GLASS,(i-2,1,-1))
        for i in (0,2,3,5):
            h.rod(a[i],b[i],.023,EDGE if i in (2,3) else STEEL,4)
    for a in (front,main,back):
        for p,q in zip(a,a[1:]):
            h.rod(p,q,.022 if a is main else .048,STEEL,4)
    h.face(front,WHITE,(0,0,-1),h.planar(front,0,1))
    h.face(back,DARK,(0,0,1),h.planar(back,0,1))
    hood=bow(1.758,.718,.438,1.111,.455,1.244)
    deck=bow(2.045,.805,.438,.962,.521,1.088)
    for a,b,tile in [(back,hood,WHITE),(hood,deck,WHITE+1)]:
        for i in range(5):
            h.face([a[i],a[i+1],b[i+1],b[i]],tile,(i-2,1,-.32))
    h.group='Folded ivory coaming'
    for s in (-1,1):
        # The coaming and shoulder are one continuous folded metal edge.
        for i,(a,b) in enumerate([(front,main),(main,back)]):
            j=5 if s>0 else 0
            x,y,z=a[j]
            X,Y,Z=b[j]
            oa=(x+s*(.138 if i else .093),y+.033,z)
            ob=(X+s*(.155 if i else .138),Y+.033,Z)
            h.face([a[j],oa,ob,b[j]],WHITE,(0,1,0))
            h.face([oa,ob,(ob[0],Y-.125,Z),(oa[0],y-.123,z)],WHITE+1,(s,0,0))
    pilot(h,(1.018,.473))


def loki():
    h=Craft('Loki',5.5)
    h.group='Needle keel'
    # Continuous forebody. From the front, each half is a folded strip:
    # white ridge, blue flank, recessed cooler, narrow sill, belly armor.
    def ring(z,w,top,chine,bottom):
        half=[(.67*w,top),(.92*w,chine+.21*(top-chine)),(w,chine),
              (.953*w,chine-.12*(chine-bottom)),(.98*w,chine-.27*(chine-bottom)),
              (.875*w,bottom+.28*(chine-bottom)),(.52*w,bottom)]
        section=[(s*x,y,z) for s in (1,-1) for x,y in (half if s==1 else reversed(half))]
        return section[-1:]+section[:-1]
    stations=[(-5.501,.011,-.416,-.428,-.444),(-4.44,.184,-.189,-.291,-.544),
              (-2.425,.526,.214,-.036,-.707),(-.831,.823,.557,.178,-.813),
              (.741,1.083,.443,.288,-.919),(1.963,1.249,.514,.347,-1.045),
              (3.32,1.335,.667,.311,-1.11),(4.618,1.232,.68,.253,-1.098),
              (5.126,.816,.493,.086,-.943)]
    def fold(top,flank,cooler,lower,belly):
        band=(flank,IRON,cooler,STEEL,lower,belly)
        return (top,*band,GUN,*reversed(band))
    h.loft([ring(*st) for st in stations],[
        fold(WHITE,WHITE,IRON,WHITE,STEEL),fold(WHITE+2,BLUE+1,GUN,WHITE+1,IRON),
        fold(WHITE+1,BLUE+3,BLACK,BLUE+4,IRON),fold(WHITE+3,WHITE+1,BLACK,BLUE+2,DARK),
        fold(WHITE+1,BLUE+1,BLACK,BLUE+3,GUN),fold(BLUE,IRON,WIRE,BLUE+3,GUN),
        fold(BLUE+1,GUN,RIBS,BLUE+2,IRON),fold(IRON,DARK,RIBS,GUN,IRON)],
        (IRON,LOUVRE))
    h.group='Keel missile tube'
    h.shell(0,[(-2.836,-.836,.172,.208),(-2.576,-.842,.211,.242),
               (-1.36,-.898,.238,.218),(-.38,-.955,.118,.074)],
            [STEEL,BLUE+1,GUN],(IRON,LOUVRE))
    h.launcher(0,-.936,-2.96,.135,.65,compact=True)
    pressure_hood(h)
    h.group='Armored cowl and dorsal manifold'
    h.shell(0,[(1.754,.764,.595,.281),(1.975,.806,.811,.27),
               (2.591,.811,.926,.194),(2.767,.726,.886,.149)],
            [WHITE,WHITE+1,IRON],(GUN,DARK))
    h.plate([(-.46,1.077,2.025),(.46,1.077,2.025),(.46,1.016,2.534),(-.46,1.016,2.534)],
            .048,LOUVRE,edge=GUN,bevel=.049)
    h.shell(0,[(2.56,.593,.988,.084),(4.872,.584,.896,.101)],DARK,(GUN,DARK))
    h.shell(0,[(4.583,.604,.923,.144),(4.865,.607,.925,.18),(5.138,.334,.79,.251)],
            [STEEL,BLUE+3],(GUN,LOUVRE))
    for j in range(-2,3):
        x=j*.323
        h.tube((x,.804,0),AFT,[(2.525,.135),(2.761,.139),(2.912,.125),(3.515,.125),
               (3.694,.134),(4.29,.134),(4.725,.147)],
               [BRASS,GUN,RIBS if j%2==0 else STEEL,BRONZE,IRON,BRASS],8,(None,None))
    for z in (2.857,3.588,4.375):
        h.box((0,.938,z),(1.799,.108,.122),IRON if z!=3.588 else BRASS)
        for x in (-.738,.738):h.box((x,.992,z),(.081,.022,.068),BRONZE)
    h.shell(0,[(-3.04,-.629,.114,.063),(-2.401,-.707,.173,.089),
               (1.563,-.996,.423,.127),(3.903,-1.076,.454,.077)],GUN,(BLACK,LOUVRE))
    for s in (-1,1):
        def panel(outline,depth,tile,trim=STEEL,bevel=.039):
            h.plate([(s*d,y,z) for d,y,z in outline],depth,tile,edge=GUN,trim=trim,bevel=bevel)
        h.group='Flank cooler '+str(s)
        # Exposed copper returns in the dark recess below the cheek.
        h.rod((s*.48,-.104,-2.61),(s*.867,.116,-.581),.034,GUN)
        h.tube((s*.781,.046,-1.062),(s*.204,.061,1),[(0,.046),(.749,.078),(1.71,.114),
                (2.096,.125),(2.356,.126),(2.668,.126)],[DARK,WIRE,RIBS,BRONZE,WIRE],9)
        for t in (0,.306,.749,.919):
            h.box((s*(.761+.451*t),.08+.154*t,-.923+2.578*t),(.176,.171,.037),COPPER)
        h.group='Swept shoulder '+str(s)
        h.shell(0,[(.827,.356,.125,.137,s*.935),(1.546,.209,.257,.293,s*1.049),
                   (2.477,.19,.339,.411,s*1.177),(3.881,.108,.423,.519,s*1.201)],
                [BLUE+1,BLUE+3,BLUE+1],(GUN,IRON))
        # Two planes meet on a pitched ridge. The outside corner projects aft
        # past the shoulder, leaving daylight between the point and the engine.
        spine=(.694,.512,-.249)
        corner=(1.288,.521,1.073)
        point=(1.83,.606,3.126)
        elbow=(1.121,.697,1.862)
        panel([spine,corner,point,elbow],.105,WHITE,EDGE,.026)
        panel([spine,elbow,(.708,.727,1.904),(.611,.545,.54)],.132,WHITE,EDGE,.034)
        # Fold the gold rim up towards the hood. Both facets read head-on.
        panel([(.716,.578,-.191),(.944,.563,.222),(1.804,.666,3.049),
               (1.086,.729,1.578)],.034,GOLD,BRASS,.014)
        panel([(.716,.578,-.191),(1.086,.729,1.578),(.726,.873,1.56)],
              .044,GOLD,BRASS,.017)
        panel([(.927,-.536,-.051),(1.547,-.512,2.351),(1.12,-.425,1.58)],.083,WHITE)
        # Recessed gun occupies the original two hardpoints.
        h.shell(s*1.093,[(1.139,-.329,.166,.134),(1.543,-.335,.209,.198),
               (3.243,-.291,.419,.483)],[DARK,BLUE+2],(BLACK,DARK))
        cannon(h,s*1.093,-.32883,.98358,.081)
        h.group='Stacked drives '+str(s)
        x=s*1.30036
        for y in (.1762046,-.7789759):
            h.shell(x,[(1.861,y+.142,.119,.155,s*1.168),(2.994,y+.069,.396,.397),
                       (3.414,y,.48,.461),(4.343,y,.494,.469),(4.431,y,.499,.478),
                       (4.693,y,.5,.477),(4.781,y,.478,.459),(5.256,y,.435,.409)],
                    [BLUE+1,IRON,WHITE+2,STEEL,GOLD,BRASS,IRON],(GUN,BLACK),.39)
            nozzle(h,x,y,5.5006504,.449,.203)
        h.shell(x,[(2.066,-.192,.18,.108),(3.324,-.297,.462,.124),
                   (4.73,-.297,.479,.097),(5.156,-.297,.374,.071)],
                [GUN,LOUVRE,IRON],(GUN,DARK))
        h.group='Slotted fin '+str(s)
        def fin(outline,tile):
            panel([(.883+.113*y,y+.18*(z-2.319)/3.03,z) for z,y in outline],.078,tile,STEEL,.018)
        # Three tapered rails surround a true opening at the top corner.
        fin([(2.319,.572),(3.015,.824),(4.87,1.004),(5.008,.591)],BLUE)
        fin([(3.015,.824),(4.54,1.238),(4.87,1.004)],BLUE+1)
        fin([(4.54,1.238),(5.346,1.358),(5.103,1.203),(4.671,1.144)],BLUE)
        fin([(5.103,1.203),(5.346,1.358),(5.028,.544),(4.864,.96)],BLUE+1)
        panel([(1.004,.752,2.963),(1.063,1.334,4.503),(1.02,.919,4.168)],
              .028,GOLD,BRASS,.012)
        h.box((s*.953,.664,3.725),(.176,.24,1.852),IRON)
        h.group='Anhedral wing '+str(s)
        # The lower nacelle carries the wing on a broad, ribbed hinge.
        h.tube((s*1.695,-.375,0),AFT,[(3.186,.248),(3.392,.352),(3.598,.377),(4.543,.333),
               (4.771,.351),(4.917,.294)],[BLUE,STEEL,GUN,RIBS,IRON],10,(DARK,IRON))
        # Swept forward from the extreme stern. The outer half steepens again.
        def section(d,y,z0,z1,t):
            return [(s*d,y,z0),(s*d,y+t*.49,z0+.087),(s*d,y+t*.44,z1-.091),
                    (s*d,y,z1),(s*d,y-t*.49,z1-.091),(s*d,y-t*.52,z0+.087)]
        loops=[section(1.652,-.197,3.198,4.773,.584),section(2.025,-.328,3.047,4.734,.546),
               section(2.315,-.608,3.004,4.657,.37),section(3.72,-2.16,2.801,4.035,.205),
               section(4.011,-2.514,2.724,3.472,.067)]
        for a,b in zip(loops,loops[1:]):
            for k,material in enumerate((STEEL,PORT,EDGE,IRON,PORT,GUN)):
                j=(k+1)%6
                face=[a[k],b[k],b[j],a[j]]
                uv=[((abs(xx)-1.652)/2.359,v) for (xx,_,_),v in zip(face,(0,0,1,1))]
                h.face(face,material,(0,1 if k<3 else -1,0),uv)
        h.face(loops[-1],IRON,(s,0,0),h.planar(loops[-1],1,2))
    return h
