"""Find disconnected solids in an unpainted review assembly, in Blender."""
import json,sys
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
out=Path(__file__).resolve().parents[3]/'output/pirate-fighters-v3'
for name in sys.argv[sys.argv.index('--')+1:]:
    parts=json.loads((out/'.work'/(name+'-mesh.json')).read_text())['parts']
    trees=[];boxes=[]
    for p in parts:
        trees.append(BVHTree.FromPolygons(p['v'],p['faces'],all_triangles=True,epsilon=.00008))
        boxes.append([(min(s),max(s)) for s in zip(*p['v'])])
    edges=[set() for _ in parts]
    for i,b in enumerate(boxes):
        for j,c in enumerate(boxes[:i]):
            if any(a[0]>d[1]+.0001 or d[0]>a[1]+.0001 for a,d in zip(b,c)):continue
            if trees[i].overlap(trees[j]):
                edges[i].add(j)
                edges[j].add(i)
    groups=[]
    pending=set(range(len(parts)))
    while pending:
        stack=[pending.pop()]
        group=[]
        while stack:
            k=stack.pop()
            group.append(k)
            children=pending&edges[k]
            stack.extend(children)
            pending-=children
        groups.append(group)
    groups.sort(key=len,reverse=True)
    label=lambda g:[parts[i]['name'] for i in g]
    print(name,len(groups[0]),[label(g) for g in groups[1:]])
    (out/(name+'-connections.json')).write_text(json.dumps(list(map(label,groups)),indent=2))
