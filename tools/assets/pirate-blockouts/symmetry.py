"""Measure Longshot's pose and its two independent planes from the drawing."""
import numpy as np
from scipy.optimize import least_squares

# Upper, lower. The visible upper face on one arm corresponds to the
# underside on the other. The hub hides the far heel of the lower wing.
wings={
 'Muzzle':[(805,394),(740,612)],
 'Pod axis':[(874,342),(805,554)],
 'Sleeve':[(852,359),(785,573)],
 'Tip rear axis':[(935,296),(862,505)],
 'Root inner crest':[(638,319),(632,409)],
 'Root outer crest':[(669,326),(657,424)],
 'Root outer sill':[(668,345),(661,407)],
 'Root sill':[(639,341),(633,389)],
 'Wing break':[(751,323),(710,464)],
 'Wing break heel':[(812,282),(778,411)],
 'Tip leading':[(868,330),(800,543)],
 'Tip trailing':[(904,298),(846,514)],
 'Outer forward':[(888,327),(819,568)],
 'Outer lower':[(891,354),(815,548)],
 'Aft shoulder':[(931,296),(860,533)],
 'Aft chamfer':[(933,323),(859,511)],
 'Inner crown':[(868,322),(798,561)],
 'Inner heel':[(913,289),(844,526)]}
# Local mirror from the right cheek through the pressure hull, not the ship.
cabin={
 'Nose':[(280,257),(304,268)],'Front arch':[(295,232),(325,247)],
 'Screen arch':[(338,177),(375,193)],'Roof arch':[(380,146),(422,163)],
 'Aft roof':[(438,119),(479,133)],'Band roof':[(445,117),(486,130)],
 'Cap roof':[(464,108),(503,127)],'Chin':[(285,282),(310,295)],
 'Sill':[(292,244),(332,257)],'Belt':[(309,207),(390,231)],
 'Aft sill':[(353,170),(428,197)],'Cheek':[(366,175),(439,199)],
 'Side break':[(425,143),(496,166)]}

def roll(t):
    c,s=np.cos(t),np.sin(t)
    return np.array([[c,0,s],[0,1,0],[-s,0,c]])

def pose(m,heading,grid_project):
    # The four homologous circular centres fix the bank about the measured
    # gun axis. Fit before building any meshes. Do not use silhouette error.
    keys=['Muzzle','Pod axis','Sleeve','Tip rear axis']
    samples=[wings[k] for k in keys]
    def residual(v):
        coords=v[1:].reshape(-1,3)
        pair=np.stack((coords,coords*[1,1,-1]),axis=1)
        return (grid_project(pair@(heading@roll(v[0])).T+m.offset)-samples).ravel()
    result=least_squares(residual,np.radians([10]).tolist()+[315,40,141,315,164,141,315,126,141,315,270,141])
    m.basis=heading@roll(result.x[0])
    m.anchors['bank']=dict(deg=np.degrees(result.x[0]),marks=keys,centreResidualPx=result.fun.reshape(-1,2))
    print('Longshot bank',np.degrees(result.x[0]),'deg')
    m.groups={}
    for name,pair in wings.items():
        guess=m.at(np.mean(pair,0),2,0)
        q=least_squares(lambda v:(m.project([v,v*[1,1,-1]])-pair).ravel(),guess).x
        m.groups[name]=q
    # The compartment axis runs through the centre of its sealed round end
    # and the waist of the nose. Assume the round cap centred at boom height.
    m.cx=m.at((513,147),2,0)[0]
    for name,(u,v) in cabin.items():
        q=m.at(v,0,m.cx+30)
        m.groups[name]=least_squares(lambda pt:(m.project([reflect(pt,m.cx),pt])-[u,v]).ravel(),q).x

def reflect(q,cx):
    return np.asarray(q)*[-1,1,1]+[2*cx,0,0]

def measure(m,group,name,a,b):
    trace=(wings if group=='wing' else cabin)[name]
    pos=np.array([a,b])
    proj=m.project(pos)
    delta=proj-trace
    mirror=a*[1,1,-1] if group=='wing' else reflect(a,m.cx)
    estimated=name in {'Sill','Belt','Aft sill','Cheek','Side break'}
    m.pairs[name]=dict(group=group,marks=trace,firstMarkEstimated=estimated,solution=m.groups[name],world=pos,
        projected=proj,markResidualPx=np.linalg.norm(delta,axis=1),
        mirrorResidual=np.linalg.norm(mirror-b))

def symmetric_triangles(parts):
    """Specify diagonals before Blender can choose them by winding order.

    On a mirror-invariant face with equally long diagonals either choice
    would break reflection symmetry. Use a central vertex in that case.
    """
    for part in parts:
        verts=list(part['v'])
        triangles=[]
        for f in part['faces']:
            if len(f)==3:
                triangles.append(f)
                continue
            q=part['v'][f]
            if len(f)==4:
                delta=np.linalg.norm(q[2]-q[0])-np.linalg.norm(q[3]-q[1])
                if abs(delta)>1e-6:
                    a,b,c,d=f if delta<0 else f[1:]+f[:1]
                    triangles.extend([[a,b,c],[c,d,a]])
                    continue
            middle=len(verts)
            verts.append(q.mean(0))
            triangles.extend([a,b,middle] for a,b in zip(f,f[1:]+f[:1]))
        part.update(v=np.array(verts),plates=part['faces'],faces=triangles)
