"""Preserve original positions. Coalesce coplanar fans and prune occluded triangles."""
from geometry import OUT, np, json, save
from pathlib import Path
import subprocess, sys
work=OUT/'.work'
def cap(p,n,ring,direction):
    # The outer lip stays at its original station. Bake the internal depth
    # onto a flush cap so the edge of the opening never moves in profile.
    start=ring*n
    rim=list(range(start,start+n))
    v=np.asarray(p['v'])
    a,b,c=v[rim[:3]]
    if np.cross(b-a,c-a)[1]*direction<0:rim.reverse()
    def keep(f):return min(f)>=start if direction<0 else max(f)<start+n
    kept=[(f,r) for f,r in zip(p['faces'],p['regions']) if keep(f)]
    p['faces']=[f for f,r in kept]+[[rim[0],rim[j],rim[j+1]] for j in range(1,n-1)]
    p['regions']=[r for f,r in kept]+[len(p['plates'])]*(n-2)
    p['plates'].append(rim)

def prepare(ship):
    mesh=json.loads((work/(ship+'-mesh.json')).read_text())
    raw=json.loads((work/(ship+'.json')).read_text())
    data=json.loads((OUT/(ship+'-edges.json')).read_text())
    before=0
    for p,src in zip(mesh['parts'],raw['parts']):
        plates=src.get('plates',src['faces'])
        # Explicit centre vertices on symmetrical quads belong to the same UV island.
        original=max(max(f) for f in plates)+1
        vertices=np.array(p['v'])
        groups=[[] for _ in plates]
        for f in p['faces']:
            corner=[i for i in f if i<original]
            candidates=[i for i,q in enumerate(plates) if all(j in q for j in corner)]
            if len(candidates)>1:
                centre=next(k for k in f if k>=original)
                idx=min(candidates,key=lambda i:np.linalg.norm(vertices[plates[i]].mean(0)-vertices[centre]))
            else:idx=candidates[0]
            groups[idx].append(f)
        fs=[];regions=[]
        for i,(plate,group) in enumerate(zip(plates,groups)):
            q=vertices[plate]
            a,b,c=vertices[group[0]]
            n=np.cross(b-a,c-a)
            n/=np.linalg.norm(n)
            if np.cross(q[1]-q[0],q[2]-q[0])@n<0:plate=plate[::-1]
            plates[i]=plate
            # Do not change the split of a curved or raked quad.
            if len(plate)==4 and len(group)==4 and max(abs((q-a)@n))<1e-6:
                group=[[plate[0],plate[1],plate[2]],[plate[2],plate[3],plate[0]]]
            fs.extend(group);regions.extend([i]*len(group))
        p.update(plates=plates,faces=fs,regions=regions,tag=src['tone'])
        if ship in ('reaver','longshot'):
            name=p['name'].split('.')[0].removeprefix('Far ')
            if name=='Muzzle':cap(p,12,2,-1)
            if name=='Thrust bell':cap(p,16,3,1)
        if p['group']=='hull':before+=len(p['faces'])
    hull=[p for p in mesh['parts'] if p['group']=='hull']
    if ship=='longshot':
        from profiles import reduce_rings,outlines
        source=reduce_rings(mesh,data['anchors'],data['edges'])
    tris=np.vstack([np.asarray(p['v'])[p['faces']] for p in hull])
    if before<5000:keep=np.ones(len(tris),bool)
    else:
        exe=work/'visibility'
        cpp=Path(__file__).with_name('visible.cpp')
        if not exe.exists() or exe.stat().st_mtime<cpp.stat().st_mtime:
            flags=[]
            if sys.platform=='darwin':
                sdk=subprocess.check_output(['xcrun','--show-sdk-path'],text=True).strip()
                flags=['-isystem',sdk+'/usr/include/c++/v1']
            subprocess.run(['clang++',*flags,'-std=c++17','-O3',str(cpp),'-o',str(exe)],check=True)
        keep=np.frombuffer(subprocess.check_output([str(exe)],input=tris.astype('<f8').tobytes()),dtype=np.uint8).astype(bool)
    print(ship,'raw',sum(len(p['faces']) for p in json.loads((work/(ship+'-mesh.json')).read_text())['parts'] if p['group']=='hull'),'coalesced',before,'visible',sum(keep),flush=True)
    offset=0
    for p in hull:
        n=len(p['faces'])
        p['keep']=keep[offset:offset+n].tolist()
        offset+=n
    # Retain measured edges even when an adjacent plate masks them.
    for edge in data['edges']:
        idx,a,b=edge['source']
        p=mesh['parts'][idx]
        if p['group']=='hull':
            match=[k for k,f in enumerate(p['faces']) if a in f and b in f]
            assert match,edge['name']
            if not any(p['keep'][k] for k in match):p['keep'][match[0]]=True
    if ship=='longshot':
        a,b=data['anchors']['symmetry']['wingParts']
        for p,q in zip(hull[a:b],hull[b:2*b-a]):
            p['keep']=q['keep']=np.logical_or(p['keep'],q['keep']).tolist()
        for i in data['anchors']['truss']['indices']:
            hull[i]['keep']=[True]*len(hull[i]['faces'])
    for p in hull:
        p['faces']=[f for f,k in zip(p['faces'],p['keep']) if k]
        p['regions']=[f for f,k in zip(p['regions'],p['keep']) if k]
        del p['keep']
    if ship=='longshot':
        differences=[s.symmetric_difference(t).area for s,t in zip(source,outlines(mesh))]
        print('Profile differences',differences)
        assert max(differences)<1e-4
    count=sum(len(p['faces']) for p in hull)
    assert count<5000
    print('Delivery',count,flush=True)
    save('.work/'+ship+'-delivery.json',mesh)
if __name__=='__main__':
    for id in sys.argv[1:] or ['longshot','reaver','maul','jackal']:prepare(id)
