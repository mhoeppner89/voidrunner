"""Balor B5: laid-back shoulder intakes, stepped canopy and four plank gun wings.

Flight units: +Y up, -Z forward. `u` is the distance from the centre line.
"""
import numpy as np
from yard import Craft
from parts import cockpit, cannon, nozzle, AFT, FORE
from finish import (BLUE, WHITE, BLACK, IRON, STEEL, EDGE, BRONZE, GUN, DARK,
                    LOUVRE, LED, RED, CYAN, FLAG, PORT, LOWER)

POD_X, POD_Y, MUZZLE_Z = 6.1555, 1.352, -3.874
DRIVE_X, DRIVE_Y, DRIVE_Z = 1.1765, -.104, 5.2845

# z, deck half width, deck y, cheek half width, cheek y, chine y, keel half width, keel y
FUSELAGE = [
    (-6.080, .178,-.020, .265,-.100,-.290, .176,-.372),
    (-5.560, .252, .165, .402, .012,-.342, .262,-.460),
    (-4.560, .372, .365, .560, .120,-.385, .350,-.530),
    (-4.440, .430, .190, .580, .110,-.390, .360,-.535),
    (-2.930, .600, .235, .690, .150,-.400, .430,-.560),
    (-2.000, .590, .560, .700, .420,-.400, .450,-.560),
    (  .420, .600, .500, .700, .380,-.360, .450,-.500),
    (  .900, .500, .360, .610, .260,-.260, .380,-.380),
]

# Shoulder cross-section: deck in, deck out, outer up, outer low, keel out, keel in, inner wall
COLLAR = [(.700,.690,-1.98),(1.500,.715,-1.44),(1.915,.330,-1.46),(1.915,-.060,-1.80),
          (1.640,-.400,-2.20),(.900,-.500,-2.92),(.620,.200,-2.74)]
RIM = [(.790,.655),(1.450,.655),(1.790,.350),(1.790,.010),(1.530,-.225),(.810,-.365),(.695,.240)]
MOUTH = [(.895,.525),(1.395,.525),(1.640,.300),(1.640,.070),(1.440,-.110),(.935,-.225),(.830,.200)]
BODY = [(.700,.765),(1.520,.765),(1.935,.355),(1.935,-.140),(1.620,-.480),(.700,-.500),(.600,.200)]
SPIKE = (.575,-.165,-4.500)


def face_z(u, y):
    """The intake is one plane that leans back, up and outboard."""
    return -1.545-.92*(1.6-u)-1.12*(.62-y)


def fuselage(h):
    h.group='Armoured beak'
    loops=[[(-t,yt,z),(t,yt,z),(w,yc,z),(w,yn,z),(k,yk,z),(-k,yk,z),(-w,yn,z),(-w,yc,z)]
           for z,t,yt,w,yc,yn,k,yk in FUSELAGE]
    nose=(BLUE+1,WHITE,BLUE,DARK,GUN,DARK,BLUE,WHITE)
    tub=(DARK,BLUE,BLUE+1,DARK,GUN,DARK,BLUE+1,BLUE)
    h.loft(loops,[STEEL,nose,tub,tub,tub,BLUE+2,LOUVRE],(BLACK,LOUVRE))
    for k in range(-2,3):
        h.box((k*.072,-.196,-6.087),(.028,.240,.040),STEEL)
    h.box((0,.078,-5.80),(.150,.040,.150),DARK)
    # Raised centre strake splits the deck into the three facets of the painting.
    h.face([(-.070,.178,-5.545),(.070,.178,-5.545),(.120,.385,-4.560),(-.120,.385,-4.560)],BLUE+1,(0,1,0))
    for s in (-1,1):
        h.face([(s*.070,.178,-5.545),(s*.120,.385,-4.560),(s*.135,.364,-4.560),(s*.085,.166,-5.545)],EDGE,(s,1,0))
    cockpit(h,[(-4.560,.350,.400,.440,.385),(-2.930,.265,1.105,.675,.425),
               (-2.010,.680,1.085,.660,.455)],(-2.800,.255),IRON)
    # Shoulder of the hood behind the glass.
    hood=[[(-r,y,z),(r,y,z),(w,b,z),(-w,b,z)] for z,r,y,w,b in
          [(-2.020,.475,1.105,.680,.560),(-1.800,.470,1.080,.680,.560),(-1.560,.420,.700,.600,.500)]]
    h.loft(hood,[IRON,BLUE+1],(DARK,GUN))
    h.group='Dorsal avionics'
    h.tube((0,.500,-1.385),(0,1,0),[(0,.190),(.250,.190),(.285,.160),(.285,.105),(.245,.100)],
           [IRON,EDGE,STEEL,BLACK],10,(None,DARK))
    h.box((0,.580,-.700),(.480,.180,.800),GUN)
    h.box((0,.690,-.700),(.360,.050,.660),LOUVRE)
    for s in (-1,1):
        h.shell(s*.375,[(-1.230,.575,.070,.095),(-1.120,.650,.085,.150),(-.050,.625,.085,.150),(.330,.545,.075,.100)],
                [IRON,BLUE+1,WHITE],(BLACK,GUN))
    h.box((0,.530,.120),(.500,.120,.400),BLUE+3)
    h.group='Keel missile tube'
    h.shell(0,[(-3.646,-.675,.191,.179),(-3.276,-.663,.244,.212),
               (-2.093,-.619,.243,.222),(-1.60,-.544,.125,.133)],
            [STEEL,BLUE+1,GUN],(IRON,LOUVRE))
    h.launcher(0,-.742,-3.768,.137,.66,compact=True)


def intake(h, s):
    side='port' if s>0 else 'starboard'
    h.group='Shoulder '+side
    at=lambda u,y,z:(s*u,y,z)
    look=(s*.92,1.12,-1)
    collar=[at(*p) for p in COLLAR]
    rim=[at(u,y,face_z(u,y)) for u,y in RIM]
    def ring(z,kx=1,ky=1,drop=0):
        return [at(1.18+(u-1.18)*kx,.12+(y-.12)*ky-drop,z) for u,y in BODY]
    deck=(BLUE+2,BLUE+1,BLUE+3,DARK,GUN,DARK,DARK)
    red=(WHITE,WHITE,WHITE,DARK,GUN,DARK,DARK)
    trim=(STEEL,STEEL,IRON,DARK,GUN,DARK,DARK)
    # Collar step, long charcoal deck, bright strap, scarlet end that necks onto the drive.
    h.loft([collar,ring(-1.235),ring(-1.190,.975,.955),ring(.260,.955,.920,.01),
            ring(.400,.950,.915,.01),ring(.680,.880,.850,.02),ring(.830,.700,.680,.05)],
           [red,IRON,deck,trim,red,GUN],(None,DARK))
    # Broad bevel from the housing to the face, triangulated because its corners twist.
    middle=np.array(rim).mean(axis=0)
    n=len(rim)
    for i in range(n):
        j=(i+1)%n
        if i==5:
            continue
        out=(np.array(rim[i])+rim[j]+collar[i]+collar[j])/4-middle+np.array(look)*.35
        h.face([collar[i],collar[j],rim[j]],WHITE,out)
        h.face([collar[i],rim[j],rim[i]],WHITE,out)
    # The lower inboard corner runs on as a blade down the cockpit wall.
    tip=at(*SPIKE)
    h.face([rim[6],rim[5],tip],WHITE,look)
    h.face([rim[5],collar[5],tip],WHITE,(s,-.5,-.4))
    h.face([collar[6],rim[6],tip],WHITE,(-s*.2,1,-.2))
    h.face([collar[5],collar[6],tip],DARK,(-s,-1,0))
    h.group='Intake grille '+side
    hole=MOUTH
    mouth=[at(u,y,face_z(u,y)) for u,y in hole]
    inward=np.array(look)*-.150
    throat=[tuple(np.array(p)+inward) for p in mouth]
    centre=np.array(mouth).mean(axis=0)
    for i in range(n):
        j=(i+1)%n
        # A worn metal arris separates the frame from the outer bevel.
        inner=[tuple(np.array(rim[m])+(np.array(mouth[m])-rim[m])*.12) for m in (i,j)]
        h.face([rim[i],rim[j],inner[1],inner[0]],STEEL if i!=5 else WHITE,look)
        h.face([inner[0],inner[1],mouth[j],mouth[i]],WHITE,look)
        h.face([mouth[i],mouth[j],throat[j],throat[i]],GUN,centre-(np.array(mouth[i])+mouth[j])/2)
    h.face(throat,BLACK,look,h.planar(throat,0,1))
    # Five solid louvres follow the leaning face and stop on its real outline.
    def span(y):
        cuts=[u0+(u1-u0)*(y-y0)/(y1-y0) for (u0,y0),(u1,y1) in zip(hole,hole[1:]+hole[:1])
              if (y0-y)*(y1-y)<0]
        return min(cuts)-.010,max(cuts)+.010
    for k in range(5):
        y=-.165+.134*k
        lip,low,back=[[np.array(at(u,v,face_z(u,v)))+inward*depth for u in span(v)]
                      for v,depth in ((y+.030,.10),(y,.16),(y+.120,1.03))]
        h.face([lip[0],lip[1],back[1],back[0]],BLACK,(0,1,-.4))
        h.face([lip[0],lip[1],low[1],low[0]],STEEL,look)
    h.group='Shoulder fittings '+side
    for j in range(3):
        h.box((s*(1.02+.10*j),.735,-.250-.255*j),(.340,.125,.150),DARK)
    h.box((s*1.330,.735,-1.080),(.130,.050,.055),LED)
    h.box((s*1.13,-.480,-.300),(.760,.140,1.000),LOUVRE)


def wings(h, s):
    side='port' if s>0 else 'starboard'
    h.group='Split wing pivots '+side
    h.tube((s*1.985,.02,0),FORE,[(.20,.17),(.27,.235),(1.12,.235),(1.20,.17)],[STEEL,IRON,STEEL],8,(DARK,BRONZE))
    h.box((s*1.94,.02,-.70),(.20,.40,.60),GUN)
    for upper in (-1,1):
        def wing(d,z,lift=0):
            return (s*d,upper*(.214+(d-1.715)*.25625)+lift,z)
        def uv(plan):
            return [(min(1,max(0,(d-1.72)/4.50)),min(1,max(0,(z+1.93)/3.52))) for d,z in plan]
        def panel(plan,tile,thick=.200,bevel=.018,under=LOWER):
            wing_tile=tile>=FLAG
            h.plate([wing(d,z) for d,z in plan],thick,tile,under if wing_tile else tile,edge=DARK,trim=STEEL,
                    bevel=bevel,uv=uv(plan) if wing_tile else None)
        h.group=('Dorsal' if upper>0 else 'Ventral')+' gun wing '+side
        if upper>0:
            # The root is cut back on a long diagonal. Only its heel meets the hull.
            if s<0:
                panel([(1.70,.66),(2.68,-.49),(3.74,1.20),(3.18,1.22)],WHITE)
                panel([(2.68,-.49),(3.20,-1.10),(6.194,-.60),(6.194,.99),(3.74,1.20)],FLAG)
                panel([(3.20,-1.10),(3.52,-1.475),(6.194,-.92),(6.194,-.60)],WHITE)
            else:
                panel([(1.70,.66),(3.52,-1.475),(6.194,-.92),(6.194,.99),(3.18,1.22)],PORT)
            for i in range(3):
                a,b,c=wing(3.86+i*.35,.86)
                h.box((a,b+.115,c),(.17,.13,.36),GUN)
            # Forked arm carries the free forward corner across the opening.
            arm=[(1.95,-.98),(3.42,-1.27),(3.30,-1.00),(2.36,-.70),(1.95,-.50)]
            h.plate([wing(d,z,-.17+(d-1.95)*.035) for d,z in arm],.150,WHITE,GUN,edge=IRON,trim=STEEL,bevel=.06)
            h.rod((s*2.0,.02,-.25),wing(3.05,.55,-.06),.070,IRON)
        else:
            # Slender forward plank, then a triangle of daylight ahead of the rear spar.
            panel([(1.50,-2.08),(2.95,-1.821),(3.10,-.809),(1.86,-1.02)],WHITE,.220)
            panel([(2.95,-1.821),(6.194,-1.24),(6.194,-.30),(4.20,-.62),(3.10,-.809)],LOWER,.220)
            spar=[(1.90,-.06),(2.10,-.46),(6.10,.24),(6.10,.52)]
            h.plate([wing(d,z) for d,z in spar],.150,DARK,edge=IRON,trim=STEEL,bevel=.05)
            h.rod(wing(3.45,-.02),wing(4.40,-.55),.062,IRON)
            h.plate([wing(d,z) for d,z in [(3.35,-1.70),(4.62,-1.470),(4.02,-.68)]],.246,STEEL,edge=IRON,bevel=0)
        gun_pod(h,s,upper)


def gun_pod(h, s, upper):
    x,y=s*POD_X,upper*POD_Y
    def loop(z,w,top,bottom,flat):
        # Broad roof chamfers and a narrower belly give the pod its anvil section.
        return [(x+i*w,y+j,z) for i,j in [(-flat,top),(flat,top),(1,top*.30),(1,-bottom*.45),
                (.62,-bottom),(-.62,-bottom),(-1,-bottom*.45),(-1,top*.30)]]
    red=(WHITE,WHITE,WHITE,WHITE+1,GUN,WHITE+1,WHITE,WHITE)
    h.loft([loop(-1.260,.285,.250,.245,.52),loop(-.720,.425,.430,.350,.52),loop(.860,.425,.430,.350,.52),
            loop(1.120,.300,.300,.250,.50)],[red,red,red],(DARK,GUN))
    h.box((x,y+.440,.330),(.340,.100,.500),DARK)
    h.box((x,y,1.122),(.269,.074,.025),RED if s<0 else CYAN)
    # Iron clamp, scarlet sleeve, then a stout banded barrel right up to the muzzle.
    rings,tiles=[(1.230,.275),(1.330,.300),(1.550,.285),(1.610,.205),(1.900,.190)],[IRON,IRON,GUN,WHITE]
    for z in (1.900,2.420,2.940):
        rings+=[(z+.020,.176),(z+.110,.176),(z+.125,.142)]
        tiles+=[EDGE,IRON,STEEL]
        if z<2.9:
            rings.append((z+.515,.136))
            tiles.append(GUN)
    rings.append((3.690,.132))
    tiles.append(GUN)
    h.tube((x,y,0),FORE,rings,tiles,8,(None,None))
    cannon(h,x,y,MUZZLE_Z,.130)


def drive(h, s):
    side='port' if s>0 else 'starboard'
    x,y=s*DRIVE_X,DRIVE_Y
    h.group='Exposed drive '+side
    # Scarlet throat and plain steel collars bracket one continuous cooling coil.
    rings,tiles=[(.500,.560),(1.020,.560),(1.050,.625),(1.440,.625),(1.500,.455)],[WHITE,EDGE,STEEL,IRON]
    count,first,last=9,1.500,3.340
    step=(last-first)/count
    for k in range(count):
        z=first+k*step
        rings+=[(z+step*.33,.570),(z+step*.67,.570),(z+step,.455)]
        tiles+=[BLACK,STEEL,BLACK]
    rings+=[(3.370,.575),(3.700,.575),(3.720,.655),(3.960,.655),(4.010,.625),(4.880,.625),(5.000,.560)]
    tiles+=[STEEL,IRON,EDGE,WHITE,STEEL,BLUE+2,IRON]
    h.tube((x,y,0),AFT,rings,tiles,12,(None,None),.5)
    for d in (-1,1):
        h.box((x+d*.545,y+.120,2.420),(.110,.150,2.050),GUN)
    h.box((x,y-.560,2.420),(.200,.100,2.050),GUN)
    nozzle(h,x,y,DRIVE_Z,.560,.226)
    h.group='Independent tail '+side
    # Stout truncated fin. Both edges lean in, so it stands up rather than sweeping aft.
    base,top=[(3.980,.150),(5.080,.105)],[(4.270,.105),(4.830,.085)]
    foot=[(x-t,.430,z) for z,t in base]+[(x+t,.430,z) for z,t in base[::-1]]
    head=[(x-t,1.640,z) for z,t in top]+[(x+t,1.640,z) for z,t in top[::-1]]
    middle=np.mean(foot,axis=0)
    for i,tile in enumerate((WHITE+1,IRON,WHITE+1,GUN)):
        j=(i+1)%4
        out=(np.array(foot[i])+foot[j])/2-middle
        h.face([foot[i],foot[j],head[j],head[i]],tile,out)
    h.face(head,WHITE,(0,1,0))
    h.face(foot,GUN,(0,-1,0))
    # Leading edge sweeps back while the trailing edge stays square to the drive.
    def sail(points,tile):
        h.plate([(s*u,-.075-.060*(u-1.68),z) for u,z in points],.190,tile,edge=DARK,trim=STEEL,bevel=.024)
    sail([(1.660,4.040),(3.680,4.850),(3.680,5.020),(1.660,4.560)],WHITE)
    sail([(1.660,4.560),(3.680,5.020),(3.680,5.110),(1.660,5.080)],BLUE)


def balor():
    h=Craft('Balor',6.5)
    fuselage(h)
    for s in (-1,1):
        intake(h,s)
        wings(h,s)
        drive(h,s)
    return h
