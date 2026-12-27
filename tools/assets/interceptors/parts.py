"""Small common components, dimensioned in flight space."""
from finish import (BLACK, IRON, STEEL, BRONZE, GUN, DARK, RIBS, GLASS, EXHAUST,
                    SUIT, VISOR, HELMET, HARNESS, RUBBER, BRASS, COPPER, DASH, EDGE)
AFT=(0,0,1)
FORE=(0,0,-1)


def cockpit(h, stations, seat, sill):
    """Trapezoidal glazing; the seat and coaming sit below the frame, inside the hull."""
    h.group='Pressure canopy'
    bows=[]
    for z,bottom,top,w,r in stations:
        bows.append([(-w,bottom,z),(-r,top,z),(r,top,z),(w,bottom,z)])
    for i,(a,b) in enumerate(zip(bows,bows[1:])):
        for j in range(3):
            h.face([a[j],a[j+1],b[j+1],b[j]],GLASS,(j-1,1 if j==1 else 0,0))
        for j in range(4):
            h.rod(a[j],b[j],.041 if j in (0,3) else .027,STEEL if j in (1,2) else sill)
    for k,bow in enumerate(bows):
        for a,b in zip(bow,bow[1:]):
            h.rod(a,b,.032 if k==1 else .043,IRON if k==1 else STEEL)
    h.face(bows[0],BLACK,FORE)
    h.face(bows[-1],DARK,AFT)
    pilot(h, seat)


def pilot(h, seat):
    h.group='Flight seat and pilot'
    z,y=seat
    h.box((0,y+.021,z-.244),(.746,.106,1.252),DARK)
    h.shell(0,[(z+.14,y+.25,.32,.37),(z+.32,y+.25,.34,.38)],DARK,(GUN,IRON))
    h.box((0,y+.53,z+.17),(.35,.25,.17),RUBBER)
    h.shell(0,[(z-.22,y+.14,.19,.205),(z+.09,y+.13,.252,.24)],SUIT,(SUIT,SUIT))
    h.shell(0,[(z-.176,y+.47,.111,.079),(z-.125,y+.473,.148,.115),
               (z-.061,y+.478,.168,.148),(z+.054,y+.476,.165,.154),
               (z+.121,y+.472,.122,.113)],
            [VISOR,(HELMET,HELMET,VISOR,IRON,STEEL,IRON,VISOR,HELMET),HELMET,IRON],(VISOR,GUN),.5)
    h.box((0,y+.552,z-.169),(.23,.034,.039),HELMET)
    h.rod((0,y+.568,z-.181),(0,y+.634,z-.045),.024,HARNESS,4)
    h.box((0,y+.627,z-.014),(.049,.036,.122),HARNESS)
    h.box((0,y+.391,z-.166),(.16,.031,.047),STEEL)
    for s in (-1,1):
        h.rod((s*.158,y+.324,z-.171),(s*.10,y+.038,z-.234),.031,HARNESS)
        h.rod((s*.116,y+.529,z-.137),(s*.116,y+.414,z-.137),.026,HELMET,5)
        h.rod((s*.235,y+.262,z),(s*.29,y+.09,z-.30),.084,SUIT)
        h.rod((s*.29,y+.09,z-.30),(s*.174,y+.167,z-.506),.066,GUN)
        h.rod((s*.151,y+.46,z),(s*.18,y+.46,z),.068,BRASS,7)
    h.box((0,y+.071,z-.658),(.55,.25,.22),DARK)
    h.box((0,y-.012,z-.284),(.633,.179,1.18),RUBBER)
    h.box((0,y+.11,z-.546),(.48,.108,.015),DASH)


def nozzle(h,x,y,z,r,depth):
    # The burner face is inset. Keep the aftmost ring on the actual drive plane.
    h.tube((x,y,z),AFT,[(-depth*1.52,r),(-depth*.36,r*.98),(-depth*.20,r),
           (0,r*.96),(0,r*.80),(-depth,r*.73),(-depth,r*.55),(-depth*1.04,r*.535)],
           [GUN,BRONZE,IRON,STEEL,RIBS,COPPER,BRASS],14,(GUN,EXHAUST))


def cannon(h,x,y,z,r):
    h.tube((x,y,z),FORE,[(-2.10*r,r*1.40),(-.74*r,r*1.40),(-.51*r,r),(0,r),
        (0,r*.68),(-r*.76,r*.65)], [GUN,STEEL,IRON,EDGE,BLACK],8,(GUN,BLACK))
