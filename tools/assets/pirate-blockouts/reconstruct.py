"""Reconstruct in Blender axes, X across, +Y aft, +Z up. Screen y runs down."""
import json
from pathlib import Path
import numpy as np
from scipy.optimize import least_squares
from calibrate import OUT
FROZEN = Path(__file__).with_name('frozen.json')
CAMERAS = json.loads(FROZEN.read_text())
# Prior measured mesh lengths before the standard NPC multiplier.
LENGTH = dict(jackal=10.811, maul=12.2, reaver=13.423, longshot=17.09334)
MIRROR = np.array([-1,1,1])

class View:
    def __init__(self,ship):
        self.ship=ship
        c=CAMERAS[ship]
        self.f=c['focal']
        self.R=np.array(c['worldToCamera'])
        self.pp=np.array(c['principal'])
        self.eye=-self.R[2]*self.f
        self.pairs={}
    def project(self,p):
        c=(np.asarray(p)-self.eye)@self.R.T
        return self.pp+self.f*c[...,:2]/c[...,2,None]
    def ray(self,p):
        return np.r_[np.subtract(p,self.pp)/self.f,1.]@self.R
    def at(self,p,axis,value):
        d=self.ray(p)
        return self.eye+d*((value-self.eye[axis])/d[axis])
    def pair(self,name,mark):
        a,b=np.reshape(mark[:4],(2,2))
        d,e=self.ray(a)*MIRROR,self.ray(b)
        s,t=np.linalg.lstsq(np.stack([d,-e],axis=1),self.eye*(1-MIRROR),rcond=None)[0]
        guess=(self.eye*MIRROR+d*s+self.eye+e*t)*.5
        weight=mark[4] if len(mark)>4 else 1
        def residual(q):
            return np.r_[(self.project(q*MIRROR)-a)*weight,self.project(q)-b]
        q=least_squares(residual,guess).x
        self.pairs[name]=dict(far=a,near=b,farWeight=weight,solution=q,farFit=self.project(q*MIRROR),nearFit=self.project(q))
        return q
    def solve(self,marks):
        return {key:self.pair(key,mark) for key,mark in marks.items()}
    def dump(self):
        for k,r in self.pairs.items():
            print(f"{k:19s}",np.round(r['solution'],1),'  ',np.round(r['farFit'],1),np.round(r['nearFit'],1))
