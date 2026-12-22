"""Offline ship and freight terminal sets. Units are metres, Z points up."""
from dockStudio import *

golden='e59928'
frame='233147'
hull='445774'
glass='11385d'
cyan='+54cfff'
heat='+ff912e'


def rail(x,y,z,length,along=False):
    def p(u,v):return (x,y+u,z+v) if along else (x+u,y,z+v)
    for k in range(int(length)+1):
        a=k*length/int(length)
        beam(p(a,0),p(a,.95),.066,iron)
    for h,c in ((.1,iron),(.48,steel),(.95,golden)):
        beam(p(0,h),p(length,h),.068,c,True)


def cabin(x,y,z,w):
    # Recessed watch office, light boxes and mullions.
    box(x,y,z,w,4,4,frame,.1,clip=.45)
    box(x,y-2,z+.23,w-.84,.18,1.56,black)
    count=int(w/.89)
    for j in range(count):
        u=x+(j-(count-1)/2)*(w-1.08)/count
        c=rng.choice([glass,glass,'34507c','73594d','866649'])
        box(u,y-2.1,z+.27,(w-1.08)/count-.07,.07,1.23,c)
        if rng.random()<.66:
            box(u,y-2.14,z+.72,.54,.028,.078,ember if c!=glass else cyan)
        for k in range(3):
            box(u+rng.uniform(-.24,.24),y-2.15,z-.25,.18,.036,rng.random()*.55,iron)
    for h in (-1.84,1.31):
        box(x,y-1.88,z+h,w+.17,1.16,.33,hull,.04,clip=.15)
        box(x,y-2.43,z+h,w-.4,.17,.16,black)
    for i in (-1,1):
        box(x+i*w*.31,y-2.53,z+1.33,w*.23,.08,.096,ember)
        for j in range(5):box(x+i*w*.39,y-2.08,z-1.39+.135*j,.72,.21,.069,steel)
    box(x,y-2.6,z-1.87,w+.21,1.31,.2,steel)
    rail(x-w*.5,y-3.18,z-1.79,w)


def container(x,y,z,c):
    box(x,y,z,4.4,2.4,2.39,c,.04,clip=.16)
    for i in range(13):
        box(x-1.87+i*.31,y-1.2,z,.17,.09,1.93,c)
    for s in (-1,1):
        box(x+s*2.15,y-1.19,z,.156,.23,2.46,iron)
        box(x,y-1.21,z+s*1.13,4.4,.15,.15,steel)
        for k in (-1,1):
            box(x+s*2.09,y-1.29,z+k*1.08,.24,.1,.24,sand)
            box(x+s*2.19,y+k*.54,z,.08,.97,2.13,frame)
            box(x+s*2.25,y+k*.45,z,.089,.08,2.06,steel)
    box(x-.99,y-1.27,z+.49,1.53,.031,.45,ivory)
    text('N / '+str(rng.randrange(100,999)),x-.99,y-1.297,z+.49,.28,iron)


def gantry(x,y,z):
    # Servo arm with paired rams, external cable bundle and an inspection head.
    side=1 if x<0 else -1
    pts=[(x,y,z),(x+side*.65,y-.55,z+4.4),(x+side*3.86,y-1,z+6.31),
         (x+side*5.19,y-1.6,z+3.45)]
    for i in range(3):
        a,b=Vector(pts[i]),Vector(pts[i+1])
        n=(b-a).normalized()
        t=Vector((n.z,0,-n.x))*side
        beam(a,b,.72,golden,d=.9)
        for sign in (-1,1):
            v=Vector((0,.48*sign,0))
            beam(a+n*.38+v,b-n*.38+v,.38,rust,d=.13)
            for k in range(3):
                u=a.lerp(b,.32+k*.093)+v*1.16
                beam(u-t*.23+n*.09,u+t*.23-n*.09,.14,black)
        beam(a-t*.58,b-t*.58,.189,silver,True)
        beam(a-t*.58,a.lerp(b,.49)-t*.58,.32,iron,True)
        for k in range(3):
            v=Vector((0,.19*k,0))
            hose([a+v,a.lerp(b,.2)+t*.72+v,a.lerp(b,.79)+t*.81+v,b+v],.081,black if k else rust)
    for p in pts:
        for dy,r,d,c in ((0,.69,1.19,iron),(-.58,.54,.22,golden),(-.73,.35,.15,steel),(-.84,.2,.11,rubber)):
            drum(p[0],p[1]+dy,p[2],r,d,c,Y,12)
    u,v,w=pts[-1]
    box(u,v,w-.76,.81,.82,.89,steel,.1,clip=.16)
    box(u,v,w-1.22,.61,.58,.11,ice)
    lamp((u,v,w-1.39),(u,v,0),370,1,'92dfff')
    for j in range(4):
        drum(x,y,z+j*.31,1.04-.08*j,.303,steel if j%2 else iron,n=12)


def worker(x,y,z=0,c=golden,turn=1):
    for i in (-1,1):
        a=x+i*.097
        b=a+i*.063
        beam((a,y,z+.84),(b,y-.096*i,z+.414),.155,frame)
        beam((b,y-.096*i,z+.44),(b,y,z+.11),.14,frame)
        box(b,y-.057,z+.083,.15,.29,.135,rubber,.05)
        p=(x+i*.206,y,z+1.29)
        q=(x+i*.272,y+.021,z+1.0)
        r=(x+i*.22,y-.22,z+.87+.24*(turn==i))
        beam(p,q,.137,c,True)
        beam(q,r,.118,frame,True)
        box(*r,.145,.16,.171,rubber,.045)
    box(x,y,z+1.08,.407,.281,.59,c,.082,clip=.1)
    for h,col in ((.84,rubber),(1.15,ivory)):box(x,y,z+h,.421,.294,.051,col,clip=.1)
    drum(x,y,z+1.48,.134,.268,rubber,n=12,b=.055)
    drum(x,y,z+1.63,.16,.135,ivory,n=12,b=.066)
    box(x,y-.07,z+1.57,.321,.33,.041,ivory,clip=.089)
    box(x-.04*turn,y-.129,z+1.47,.169,.045,.086,glass)
    for i in (-1,1):
        box(x+.13*i,y-.142,z+1.22,.046,.026,.29,ivory)
        box(x+.144*i,y-.146,z+.88,.107,.076,.112,rubber)
        box(x+.161*i,y-.09*i,z+.38,.151,.149,.043,sand)


def tug(x,y):
    for s in (-1,1):
        for i in (-1,1):
            drum(x+i*.98,y+s*.69,.36,.359,.29,rubber,Y,16)
            drum(x+i*.98,y+s*.84,.36,.23,.044,steel,Y,8)
        box(x,y+s*.718,.79,2.91,.068,.216,golden)
        box(x+1.49,y+s*.49,.78,.09,.26,.191,ember)
    box(x,y,.609,3,1.456,.58,frame,.092,clip=.18)
    box(x+.46,y,1.015,1.43,1.32,.42,golden,.075,clip=.1)
    box(x+.37,y,1.49,1.07,1.209,.64,glass,.1,clip=.23)
    box(x+.37,y,1.862,1.24,1.28,.116,ivory,clip=.18)
    drum(x+.108,y,2,.099,.23,heat)
    for i in (-1,1):
        box(x-.82,y+.336*i,1.17,.944,.61,.53,'835139',clip=.08)
    for i in (-1,1):
        for j in (-1,1):
            box(x+.37+.45*i,y+.59*j,1.534,.077,.081,.651,iron)
            box(x+i*.99,y+.78*j,.713,.95,.32,.102,rubber)
            drum(x+i*.98,y+j*.872,.36,.119,.021,iron,Y,8)
        box(x+1.51,y+i*.33,.79,.042,.192,.139,ember)
    for i in range(6):box(x-.249+.098*i,y-.74,.86,.06,.076,.215,black)
    box(x+.34,y-.615,1.58,.85,.042,.391,navy)
    box(x+.34,y-.637,1.69,.794,.02,.034,silver)
    lamp((x+1.6,y,.71),(x+3,y,0),76,.51,'ffbe6e')


def deck(freight):
    box(0,5,-.27,60,28,.38,black)
    for j in range(-2,5):
        for i in range(-6,7):
            x,y=i*4.05,j*4.05
            box(x,y,-.066,4.013,4.013,.126,rng.choice([iron,'374459','394658','39485c']),.02,clip=.14)
            if j<4:
                for s in (-1,1):
                    box(x+s*1.887,y+.069,.002,.023,3.54,.007,frame)
                    box(x+s*1.63,y-1.84,.005,.39,.083,.01,black)
                    box(x+s*1.63,y-1.84,.012,.27,.029,.01,steel)
    for s in (-1,1):
        for x,w,c in ((9,.17,golden),(9.29,.073,ivory),(10.58,.38,rubber),(10.58,.065,steel)):
            box(s*x,10,.013,w,33,.018,c)
        for j in range(-6,20):
            box(s*8.46,j*1.26,.013,.21,.67,.023,ivory)
            box(10.58*s,j*1.26,.014,.61,.079,.024,iron)
    if freight:
        for s in (-1,1):
            box(6*s,9,.11,.68,29,.21,iron)
            for i in range(42):
                box(6*s,-4+i*.62,.235,.62,.32,.034,golden,rot=(0,0,.39*s))
            for i in range(7):
                box(6.6*s,-3+4*i,.21,.39,.96,.442,black)
                box(6.6*s,-3+4*i,.44,.28,.8,.059,ember)
        for i in range(30):
            y=i*.83-5
            box(0,y,.031,11.3,.77,.07,steel if i%6==0 else iron)
            for s in (-1,1):box(4.85*s,y,.077,1.29,.43,.037,frame)
        return
    for z,r,h,c in [(.09,8.2,.17,rubber),(.21,8.14,.122,steel),(.28,7.88,.059,black),
                    (.323,7.62,.06,iron),(.36,6.51,.021,silver),(.378,6.4,.017,iron),
                    (.392,5.96,.012,steel),(.401,5.91,.007,frame),(.41,2.7,.009,steel),
                    (.418,2.58,.007,iron)]:
        drum(0,4.93,z,r,h,c,n=128)
    for i in range(144):
        a=tau*i/144
        def mark(r,z,w,d,h,c,tilt=0):
            box(r*cos(a),4.93+r*sin(a),z,w,d,h,c,.006,(0,0,a+tilt))
        mark(7.76,.317,.203,.164,.013,golden,.35)
        if i%6==0:
            mark(7.22,.36,.81,.28,.018,rubber)
            mark(7.23,.373,.58,.142,.017,ice if i%12 else ember)
            mark(8.15,.187,.17,.61,.123,ember)
            mark(4.3,.411,3.25,.04,.01,iron)
        if i%18==0:mark(5.89,.419,1.48,.17,.022,ivory)
    lamp((0,3,11),(0,4,0),870,8,'a2caff')


def backbone(s,y):
    # Main ribs flank an open port. A paired track carries the overhead crane.
    for u,v,c in ((0,1.42,frame),(.74,1.11,iron),(1.38,.29,steel),(1.6,.18,black)):
        x=(16-u)*s
        a,b,d=(x,y,9.3),(x-5*s,y,14.3),(-s*.41,y,14.3)
        beam((x,y,0),a,v,c)
        beam(a,b,v,c)
        beam(b,d,v,c)
    for i in range(8):
        box(14.5*s,y-.49,1.1+i*1.03,1.27,.23,.49,hull)
    for i in range(4):
        box(s*(13.72-i*1.15),y-.66,9.5+1.15*i,1,.12,.17,ice if i%2 else steel,rot=(0,.785*s,0))
    box(s*8.01,y-.731,13.85,4.35,.16,.13,ice)


def service_panels(x,y,z):
    for j in range(3):
        v=z+j*1.16
        box(x,y,v,1.14,.42,1.1,iron,.037,clip=.11)
        box(x,y-.23,v,.92,.11,.93,frame,.025)
        for k in range(6):
            box(x,y-.31,v-.31+k*.094,.74,.134,.044,steel)
        for k in range(4):
            box(x+.33-.121*k,y-.296,v+.31,.066,.059,.046,heat if k==1 else cyan)


def rigging():
    # Brake lines, joint plates, access ladders, cable runs, status beacons.
    for s in (-1,1):
        for i in range(7):
            x=s*(4.68+i*.31)
            hose([(x,-4,13.33),(x+1.24*s,3,11.67-.22*i),(x+3.1*s,8,11.48+.19*i),
                  (x+3.43*s,14,13.57)],.041+.015*(i%3),black if i%3 else iron)
        for j in range(7):
            box(s*8.15,-3+2.6*j,12.58,4.49,.18,.18,steel)
        for j in range(4):
            box(s*6.86,1.4+j*4,12.43,1.62,.35,.16,black)
            box(s*6.86,1.4+j*4,12.33,1.32,.19,.076,ice)
        for j in range(5):
            box(s*11.4,11.35,1.88+j*2.39,.284,.22,1.85,steel)
            box(s*11.4,11.22,1.88+j*2.39,.153,.041,1.24,orange)
    for k in range(8):
        y=12.8+k*.31
        box(0,y,12.3,25,.254,.49,frame)
        for s in (-1,1):
            box(s*5.36,y-.18,12.24,1.62,.11,.13,steel if k else ice)
    for i in range(15):
        box(-8.4+i*1.2,12.53,12.29,.21,.23,.54,iron)


def bay(freight):
    camera((0,-23,5.6),(0,7,5.5),lens=32)
    scene.world.color=(.045,.076,.149)
    deck(freight)
    rigging()
    for s in (-1,1):
        for y in (1,9,16):backbone(s,y)
        for k in range(5):
            beam((s*(6+.7*k),-6,13),(s*(6+.7*k),17,13),.44,iron if k else golden)
        for k in range(3):
            hose([(s*(12-k*.34),-3,13.51),(s*(12-k*.34),5,10.17-.37*k),
                  (s*(12-k*.34),13,12.41),(s*(12-k*.34),16,10.03)],.066+.023*k,black)
        for y in (1.3,7.99,13.66):
            box(s*11.54,y,11.31,1.42,2.7,.32,iron)
            for i in (-1,1):box(s*11.54+.34*i,y,11.12,.36,2.24,.099,ember)
            lamp((s*11.5,y,10.95),(s*10.79,y,0),1500,2.42,'ffd097')
        # Low marker lights and people on the near apron.
        for j in range(5):
            x,y=s*9.88,3.8*j-2.37
            box(x,y,.23,.56,.47,.44,iron,.037,clip=.064)
            box(x,y,.436,.44,.38,.20,ember,.022,clip=.06)
            if j<3:lamp((x,y-.297,.38),(x,y-1.6,0),45,.45,'ffb358')
        box(18*s,5,7,4.5,31,16,frame)
        for i in range(4):
            beam((s*15.3,-1,6+.48*i),(s*15.3,16,6+.48*i),.32,rust if i==1 else steel,True)
        for j in range(4):
            cabin(s*13.9,14.8,2.01+4.1*j,8.15)
    box(0,6,16,39,26,1,iron)
    if freight:
        # Crane-slung load against the high windows at the end of the pier.
        for s in (-1,1):
            for j in range(5):
                for i in range([2,4,3,5,3][j]):
                    container((10.79+rng.uniform(-.35,.32))*s,2.95+j*2.79,1.24+2.49*i,
                              rng.choice((rust,navy,'327373','cb7a28',steel)))
            for j in range(3):cabin(s*6.44,23,2+j*4.11,8.21)
            for j in range(5):
                box(s*4.27,11+j*5,12,.54,1.72,.19,ice)
                lamp((s*4,11+j*5,11.8),(s*4,11+j*5,0),1100,2,'88cdff')
        box(0,9.47,12.06,29,.92,.89,golden)
        box(0,9.47,11.47,29,.76,.18,black)
        for i in range(30):
            box(-12+i*.82,8.98,12.05,.34,.052,.85,black,rot=(0,.45,0))
        container(-4.65,9.5,8.36,'9b3b20')
        for s in (-1,1):
            box(-4.65+1.88*s,9.5,10.53,.1,.124,2.49,black)
            box(-4.65+1.88*s,9.5,9.79,.65,2.81,.32,golden)
            for j in (-1,1):box(-4.65+1.88*s,9.5+j*1.41,9.78,.41,.13,.11,ember)
        lamp((-5,4,10),(-5,9.5,8.36),232,4,'ffbd75')
        tug(8.76,-.07)
        worker(-8.14,-1.8)
        worker(-7.3,-2.05,0,steel,-1)
    else:
        for i in range(4):cabin(-9.1,10.21,2.03+4.1*i,7.7)
        for i in range(3):cabin(-15.27,5.25,2.05+4.1*i,6.6)
        for k in range(5):
            x=-6.1+k*.36
            drum(x,7.11,6.7,.145,13.4,rust if k==2 else steel)
            for z in range(1,14,2):drum(x,7.11,z,.177,.15,iron)
        box(-9.47,6.94,6.8,4.76,.36,2.54,navy,.073,clip=.17)
        text('07',-9.49,6.72,6.83,2.63,ivory)
        for x in (-11.34,-7.59):
            box(x,6.73,6.78,.13,.09,2.12,golden)
            box(x,6.73,7.98,.91,.14,.12,ember)
        for z in (3.53,7.31,11.43):
            lamp((-9,6.23,z),(-9,6.99,z-2.63),142,3.3,'ffb963','RECTANGLE',.32)
        for i in range(2):
            service_panels(-12.39,1.19,1.18+4.1*i)
            service_panels(11.62,10.94,1.03+4.1*i)
        for k in range(3):
            hose([(-5.75,6.6,6.2),(-5.99,6.46,1.01),(-6.47,5.63,.127),(-8.21,3.39,.14),
                  (-9.05,3.01,.108+k*.06),(-9.64,1.61,.46)],.054,black if k else rust)
        for s in (-1,1):
            for j in range(12):
                box(-9.42+s*2.61,6.649,.37+j*.673,.121,.11,.549,iron)
                box(-9.42+s*2.61,6.584,.41+j*.673,.052,.04,.282,heat if j%3==0 else silver)
        for j in range(19):
            box(-7.3,6.606,j*.29+.25,.53,.126,.041,steel)
        for i in (-1,1):box(-7.3+i*.25,6.605,2.85,.055,.149,5.58,steel)
        gantry(12.54,3.78,.16)
        tug(-9.4,.84)
        worker(-7.71,.19,0,steel)
        worker(-7.01,-.36,0,golden,-1)
        worker(9.37,2,0,orange)
        rail(-5.95,15,.01,17.4)
        for j in range(6):
            box(-4.73+2.94*j,15,.27,.39,.39,.59,iron)
            box(-4.73+2.94*j,15,.62,.27,.27,.16,signal)
        lamp((5,16,8),(2,0,.12),1860,10,'7ecaff')
        lamp((11,-2,7),(9,2,4),619,5,'ffd890')
    lamp((-8,-6,9),(-7,1,2),1500,6,'ffc186')
    lamp((0,-4,9),(0,4,1),1270,7,'bfd7ff')
