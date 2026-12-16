"""Measure registration visibility looking squarely at each physical plate."""
from pathlib import Path
import bpy,json,sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree
root=Path(__file__).resolve().parents[3]
for ship in ['jackal','maul','reaver','longshot']:
    f=root/'authoring/models'/ship/'v3'/ship
    data=json.loads((root/'output/pirate-fighters-v3/.work'/(ship+'-delivery.json')).read_text())
    vertices=[];faces=[];owners=[]
    for i,p in enumerate(data['parts']):
        for tri in p['faces']:
            faces.append([len(vertices)+k for k in tri]);owners.append(i)
        vertices.extend(p['v'])
    tree=BVHTree.FromPolygons(vertices,faces,all_triangles=True)
    entries=json.loads((f/'uv-regions.json').read_text())
    marks={}
    for path in f.glob('*-marks.json'):
        for m in json.loads(path.read_text()):
            marks[m['part'],m['region'],m['text']]=m
    lookup={(e['part'],e['region']):e for e in entries}
    for key,m in marks.items():
        e=lookup[key[:2]]
        origin,n,u,v=[Vector(e[k]) for k in ('origin','n','u','v')]
        def visible(x,y):
            p=origin+x*u+y*v
            idx=tree.ray_cast(p+40*n,-n)[2]
            return idx!=None and owners[idx]==e['part']
        assert u.cross(-v).dot(n)>0 and (v.y>0 if abs(n.z)>.65 else v.z<0)
        X,Y=m.get('centre',[.5,.5])
        sw,ht=m['pixels']
        hits=[visible(X+sw/e['w']*(j/20-.5),Y+ht/e['h']*(k/10-.5)) for j in range(21) for k in range(11)]
        print(ship,e['label'],e['part'],e['region'],m['text'],round(sum(hits)/len(hits),3))
        if '--strict' in sys.argv:assert all(hits)
