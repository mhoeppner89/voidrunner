"""Constrain circular detail reduction against all five approved projections."""
from geometry import OUT, np, FROZEN, json
import sys
sys.path.insert(0,str(OUT/'.work/geometrylib'))
import shapely as sh

def views(mesh):
    c=json.loads(FROZEN.read_text())[mesh['id']]
    def project(p):
        q=(p@np.asarray(mesh['basis'] or np.eye(3)).T-mesh['eye'])@np.asarray(c['worldToCamera']).T
        return q[...,:2]*c['focal']/q[...,2,None]
    return [lambda x:x[...,[0,1]],lambda x:x[...,[0,2]],lambda x:x[...,[1,2]],project]

def outlines(mesh):
    tris=np.vstack([np.asarray(p['v'])[p['faces']] for p in mesh['parts'] if p['faces']])
    def union(q):
        polys=sh.polygons(q)
        return sh.union_all(polys[sh.area(polys)>1e-14],grid_size=1e-8)
    return [union(fn(tris)) for fn in views(mesh)]

# Keep all profile corners on the main hull, panes, truss, vanes, pods
# and fins. Only reduce the circumferential sampling of round hardware.
tubes={'Drive core':16,'Drive jacket':16,'Thrust bell':16,
       'Shoulder spool':16,'Return rib':12,'Outboard return':12,
       'Auxiliary bush':12,'Recoil band':16,'Brake sleeve':16,'Bore recess':16,
       'Sealed aft cap':24,'Muzzle collar':16,
       'Brake lip':20}
def reduce_rings(mesh,anchors,edges):
    original=outlines(mesh)
    def protected(v):
        locked=np.zeros(len(v),bool)
        for fn,outline in zip(views(mesh),original):
            locked|=sh.distance(sh.points(fn(v)),outline.boundary)<1e-6
        return locked
    a,b=anchors['symmetry']['wingParts']
    for i,p in enumerate(mesh['parts']):
        name=p['name'].split('.')[0]
        # Keep mating interfaces with concentric inserts fully sampled.
        if name not in tubes:continue
        n=tubes[name]
        mates=[p]
        if a<=i<b:mates.append(mesh['parts'][i+b-a])
        vertices=np.asarray(p['v'])
        lock=np.logical_or.reduce([protected(np.asarray(q['v'])) for q in mates])
        for edge in edges:
            k,x,y=edge['source']
            if k==i:lock[[x,y]]=True
        lo=min(min(f) for f in p['faces'])//n
        hi=max(max(f) for f in p['faces'])//n+1
        keep={}
        for k in range(lo,hi):
            K=k*n
            # A half-step section puts both axis maxima on pairs of
            # vertices. Keep one of each pair even on interior cylinders.
            pins=lock[K:K+n].copy()
            if name in ['Sealed aft cap','Sealed plug']:
                for j in range(n):
                    if j%3!=1:pins[j]=True
                pins|=np.roll(pins[::-1],n//2)
            else:
                pins[::2]=True
            if name=='Brake lip' and k in [1,2,3]:pins[:]=True
            keep[k]=[K+j for j in range(n) if pins[j]]
        # Join rings in angular order. Missing corners on a finer neighbour
        # are spanned with single triangles instead of non-planar quads.
        plates=[]
        if name!='Brake lip':plates.extend([keep[lo],keep[hi-1][::-1]])
        for k in range(lo,hi if name=='Brake lip' else hi-1):
            l=(k+1)%hi
            first=keep[k];second=keep[l]
            steps=sorted({v%n for v in first+second})
            def at(r,j):return next((x for x in reversed(r) if x%n<=j),r[-1])
            for j,h in zip(steps,steps[1:]+steps[:1]):
                # On a circular loft the outward strip faces run from the
                # front ring to the back and then clockwise around the rim.
                f=list(dict.fromkeys([at(first,j),at(second,j),at(second,h),at(first,h)]))
                if len(f)==3:plates.append(f)
                elif len(f)==4:
                    va,vb,vc,vd=vertices[f]
                    if abs(np.dot(np.cross(vb-va,vc-va),vd-va))<1e-9:plates.append(f)
                    else:
                        if np.linalg.norm(va-vc)>np.linalg.norm(vb-vd):f=f[1:]+[f[0]]
                        plates.extend([f[:3],f[2:]+[f[0]]])
        for j,q in enumerate(mates):
            q['plates']=[f if not j else f[::-1] for f in plates]
            q['faces']=[];q['regions']=[]
            for r,f in enumerate(plates):
                for t in range(1,len(f)-1):
                    face=[f[0],f[t],f[t+1]]
                    q['faces'].append(face[::-1] if j else face)
                    q['regions'].append(r)
    return original
