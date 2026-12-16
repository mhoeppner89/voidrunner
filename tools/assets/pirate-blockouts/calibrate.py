"""Independent grid-only fit at native crop resolution. No geometry input."""
import json, os
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.optimize import least_squares

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / 'output/pirate-fighters-v3'
REF = Path(os.environ.get('PIRATE_REFS', ROOT/'authoring/references/pirate-fighters'))
CROPS = dict(jackal='interceptor-t1', maul='bomber-t2', reaver='fighter-t3', longshot='sniper-t3')
# Per-crop search windows for unobstructed fragments of the floor.
TOP = [
    [[(9,652,143,744)],[(4,168,190,261),(874,591,994,650)],
     [(202,4,531,126),(901,267,997,303)],[(675,7,990,111)]],
    [[(6,142,320,5)],[(5,302,595,9)],[(6,746,170,639),(903,158,996,96)],
     [(858,744,995,616)]]]
BOTTOM = [
    [[(4,664,116,739)],[(7,368,203,487)],[(5,160,287,303),(790,536,992,638)],
     [(19,4,365,149),(954,394,997,411)],[(355,7,586,90),(940,220,996,241)],[(670,5,982,106)]],
    [[(7,132,309,6)],[(6,279,581,8)],[(5,471,338,298),(711,99,870,4)],
     [(6,731,120,658),(917,162,996,109)],[(499,746,992,366)]]]

def samples(im, line):
    x,y,u,v = line
    xx = np.arange(x,u)
    yy = y+(v-y)*(xx-x)/(u-x)
    offset = np.arange(-8,8.1,.25)
    a = map_coordinates(im,[yy+offset[:,None],np.broadcast_to(xx,(len(offset),len(xx)))],order=1)
    peak = np.argmax(a,axis=0)
    strength = a[peak,np.arange(len(xx))]
    keep = (strength>1.3)&(strength<40)&(abs(offset[peak])<7.8)
    pts = np.stack([xx+.5,yy+offset[peak]+.5],axis=1)[keep]
    return pts

def solve(im,lines):
    groups = []
    for group in lines:
        pts = np.vstack([samples(im,seg) for seg in group])
        m,b = np.polyfit(*pts.T,1)
        for _ in range(4):
            keep = abs(pts[:,1]-m*pts[:,0]-b)<2
            m,b = np.polyfit(*pts[keep].T,1)
        groups.append(pts[keep][::3])
    def res(p):
        x,y = p
        return np.hstack([(a[:,1]-y-(a[:,0]-x)*((a[:,1].mean()-y)/(a[:,0].mean()-x))) for a in groups])
    mb = np.array([np.polyfit(*a.T,1) for a in groups])
    start=np.linalg.lstsq(np.c_[-mb[:,0],np.ones(len(mb))],mb[:,1],rcond=None)[0]
    vp=least_squares(res,start,loss='soft_l1',f_scale=1.5).x
    records=[]
    for a,(m,b) in zip(groups,mb):
        s=(a[:,1].mean()-vp[1])/(a[:,0].mean()-vp[0])
        e=(a[:,1]-vp[1]-s*(a[:,0]-vp[0]))/np.hypot(s,1)
        records.append(dict(samples=len(a),observed=[m,b],throughVP=[s,vp[1]-vp[0]*s],
                            rms=float(np.mean(e**2)**.5),max=float(abs(e).max())))
    return vp,records

def unit(v):
    return v / np.linalg.norm(v)

def calibrate(ship):
    im=np.asarray(Image.open(REF/(CROPS[ship]+'.png')).convert('L'),dtype=float)
    im=gaussian_filter(im,.65)-gaussian_filter(im,3)
    grid=TOP if ship in ('jackal','maul') else BOTTOM
    vx,p=solve(im,grid[0])
    vy,q=solve(im,grid[1])
    pp=np.array([500.,375.])
    f=np.sqrt(-(vx-pp)@(vy-pp))
    x=-unit(np.r_[vx-pp,f])
    y=unit(np.r_[vy-pp,f])
    z=np.cross(x,y)
    rot=np.stack([x,y,z],axis=1)
    return dict(crop=CROPS[ship]+'.png',principal=pp.tolist(),focal=f,grid=grid,
        transverseVP=vx.tolist(),longitudinalVP=vy.tolist(),worldToCamera=rot.tolist(),
        horizontalFov=np.degrees(2*np.arctan(500/f)),verticalFov=np.degrees(2*np.arctan(375/f)),
        elevation=np.degrees(np.arcsin(-z[2])),azimuth=np.degrees(np.arctan2(-x[2],y[2])),
        roll=np.degrees(np.arctan2(z[0],-z[1])),lines=p+q,
        rms=(sum(e['rms']**2*e['samples'] for e in p+q)/sum(e['samples'] for e in p+q))**.5)

if __name__=='__main__':
    OUT.mkdir(exist_ok=True,parents=True)
    data={name:calibrate(name) for name in CROPS}
    for ship,d in data.items():
        print(ship,d['transverseVP'],d['longitudinalVP'],np.round([d[k] for k in ('focal','horizontalFov','verticalFov','elevation','azimuth','roll','rms')],3))
        print(np.round(np.array([[*a['observed'],a['samples'],a['rms']] for a in d['lines']]),3))
    (OUT/'cameras.json').write_text(json.dumps(data,indent=2,allow_nan=False)+'\n')
