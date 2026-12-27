"""Hull fittings for the second batch. Dimensions in flight units, nose at -Z."""
import numpy as np
from hull import Hull
from parts import AFT, FORE, pilot, nozzle
from finish import (BLACK, IRON, STEEL, GUN, DARK, BRONZE, GLASS, RIBS, LOUVRE,
                    GOLD, EDGE, COPPER, RED, CYAN, LED)

UP=(0,1,0)
DOWN=(0,-1,0)


def skin(top,side,bevel=None,belly=GUN):
    shoulder=top if bevel is None else bevel
    return (top,shoulder,side,IRON,belly,IRON,side,shoulder)


class Craft(Hull):
    def __init__(self,name,scale):
        super().__init__(name,scale)
        self.ports=[]
        self.bases=[]
        self.guns={}
        self.launchers=[]

    def mirror_plate(self,s,points,depth,tile,trim=STEEL,bevel=.045):
        self.plate([(s*x,y,z) for x,y,z in points],depth,tile,trim=trim,edge=GUN,bevel=bevel)

    def foil(self,s,stations,skins,edge=IRON):
        """Faceted wing ribs. Each station gives span, height, leading/trailing z, thickness."""
        ribs=[]
        for x,y,a,b,t in stations:
            w=min((b-a)*.16,t*.57)
            ribs.append([(s*x,y,a),(s*x,y+.5*t,a+w),(s*x,y+.34*t,b-w),
                         (s*x,y-.08*t,b),(s*x,y-.42*t,b-w),(s*x,y-.5*t,a+w)])
        for k,(a,b) in enumerate(zip(ribs,ribs[1:])):
            for i,tile in enumerate([edge,skins[k],STEEL,GUN,skins[k],IRON]):
                j=(i+1)%6
                self.face([a[i],b[i],b[j],a[j]],tile,UP if i<3 else DOWN)
        for rib,sign in [(ribs[0],-s),(ribs[-1],s)]:
            self.face(rib,edge,(sign,0,0),self.planar(rib,1,2))

    def cockpit(self,stations,seat,trim=STEEL,rail=.044,split=False,sill=1):
        """Glass bows are (z, sill, roof, half beam, shoulder height fraction, roof width fraction)."""
        self.group='Pressure glass and rails'
        bows=[]
        for z,y,h,w,f,r in stations:
            shoulder=y+(h-y)*f
            ring=[(-w*sill,y,z),(-w*.985,shoulder,z),(-w*r,h,z),(w*r,h,z),(w*.985,shoulder,z),(w*sill,y,z)]
            bows.append(ring)
        for j,(a,b) in enumerate(zip(bows,bows[1:])):
            for i in range(5):
                self.face([a[i],a[i+1],b[i+1],b[i]],GLASS,(i-2,1,-1))
            for i in (0,2,3,5):
                self.rod(a[i],b[i],rail if i in (0,5) else rail*.66,trim,5)
            if split:
                self.rod((0,*a[2][1:]),(0,*b[2][1:]),rail*.69,trim,5)
        for j,ring in enumerate(bows):
            for a,b in zip(ring,ring[1:]):
                self.rod(a,b,rail*(.61 if 0<j<len(bows)-1 else 1.08),trim,5)
        self.face(bows[0],DARK,FORE,self.planar(bows[0],0,1))
        self.face(bows[-1],GUN,AFT,self.planar(bows[-1],0,1))
        pilot(self,seat)

    def engine(self,x,y,z,r,depth=.24):
        self.ports.append((x,y,z,r))
        nozzle(self,x,y,z,r,depth)

    def cannon(self,slot,x,y,z,r,depth,band=BRONZE,*,compact=False):
        # Preserve the fitting order even when we model a whole wing at a time.
        if slot in self.guns:
            raise ValueError(f'{self.name}: duplicate gun slot {slot}')
        self.guns[slot]=(x,y,z)
        if compact:
            rings=[(-depth,r*1.63),(-depth*.64,r*1.63),(-depth*.56,r*1.06),(-.172,r),
                   (-.147,1.31*r),(-.017,r*1.31),(-.009,r*.75),(-.043,r*.72)]
            tiles=[IRON,BRONZE,GUN,STEEL,IRON,EDGE,BLACK]
        else:
            # Armoured breech, recoil sleeve, exposed barrel and a flared brake.
            rings=[(-depth,r*1.25),(-depth*.72,r*1.25),(-depth*.67,r*1.24),
                   (-depth*.61,r*.89),(-depth*.47,r*.89),(-depth*.44,r*.69),
                   (-r*1.64,r*.69),(-r*1.39,r),(-r*.31,r),(-.018,r*.9),
                   (-.018,r*.61),(-.053,r*.61)]
            tiles=[GUN,band,IRON,RIBS,STEEL,GUN,IRON,STEEL,IRON,EDGE,BLACK]
        self.tube((x,y,z),FORE,rings,tiles,8,(GUN,BLACK))

    def launcher(self,x,y,z,r,depth,lip=GOLD,*,compact=False):
        self.launchers.append((x,y,z))
        if not compact:
            # Flat armoured surround with a recessed tube, distinct from a barrel.
            self.shell(x,[(z+.065,y,1.27*r,1.21*r),(z+.147,y,1.49*r,1.39*r),
                          (z+.312,y,1.49*r,1.39*r),(z+depth,y,1.42*r,1.34*r)],
                       [lip,IRON,GUN],(lip,IRON),.28)
            # Dark sill and a pair of white witness marks on each hatch.
            self.box((x,y-r*1.082,z+.054),(r*1.724,r*.24,.039),GUN)
            for s in (-1,1):
                self.box((x+s*r*.574,y+r*1.063,z+.054),(r*.484,r*.137,.031),EDGE)
            rings=[(-depth,r*1.05),(-.112,r*1.05),(-.028,r*.93),(-.012,r*.88),
                   (-.012,r*.78),(-.051,r*.763),(-.051,r*.582),(-.025,r*.391)]
            tiles=[GUN,IRON,DARK,STEEL,BLACK,IRON,BRONZE]
            self.tube((x,y,z),FORE,rings,tiles,8,(GUN,DARK),.5)
            return
        rings=[(-depth,r*1.12),(-.135,r*1.12),(-.085,r),(-.012,r),(-.012,r*.76),(-.047,r*.76)]
        tiles=[GUN,IRON,STEEL,BRONZE,IRON]
        self.tube((x,y,z),FORE,rings,tiles,8,(GUN,BLACK))

    def flange(self,point,axis,r,depth=.3):
        # Record the outer face, where the base of a turret or drone foot rests.
        self.bases.append(([a-.018*b for a,b in zip(point,axis)],axis))
        self.tube(point,axis,[(-depth,r*.91),(-.139,r),(-.091,r),(-.06,r*.85),(-.018,r*.85)],
                  [GUN,STEEL,BRONZE,IRON],12,(GUN,DARK))

    def drone_cradle(self,x,y,z):
        # Mining skids land on the centre plate. The wider combat drone's
        # feet sit 0.061525 higher at the same origin, on two raised shoes.
        self.flange((x,y,z),DOWN,.66,.37)
        height=.061525
        for side in (-1,1):
            self.box((x+side*.51,y+.018-height/2+.015,z-.07),(.17,height+.03,.39),BRONZE)

    def vent(self,x,y,z,w,d,height=.081):
        self.plate([(x-w/2,y,z-d/2),(x+w/2,y,z-d/2),(x+w/2,y,z+d/2),(x-w/2,y,z+d/2)],
                   height,LOUVRE,GUN,edge=IRON,trim=STEEL,bevel=.095)

    def umbilical(self,path,r):
        for p,q in zip(path,path[1:]):
            self.rod(p,q,r,COPPER,7)
        for p,q in zip(path[1:-1],path[2:]):
            self.tube(p,np.subtract(q,p),[(-.036,1.3*r),(.083,1.3*r)],[GUN],7,(STEEL,STEEL))

    def beacon(self,x,y,z):
        self.box((x,y,z),(.104,.12,.235),RED if x<0 else CYAN)

    def magazine(self,x,y,z):
        self.shell(x,[(z,y,.273,.151),(z+.38,y,.293,.177)],skin(GOLD,GUN),(IRON,BLACK))
        for dx in (-.136,0,.136):
            self.box((x+dx,y,z-.006),(.071,.058,.017),LED)

    def ribs(self,x,y,z,w,d,count):
        for i in range(count):
            self.box((x,y,z+i*d),(w,.066,.083),RIBS)
