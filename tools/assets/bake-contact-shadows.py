"""Run from the repo root with blender -b --python-exit-code 1 -P tools/assets/bake-contact-shadows.py.

Short, cosine-weighted rays in assembled model space. Store two samples per
byte in scene traversal order. The delivery packer embeds these in the GLB.
"""
from pathlib import Path
import math
import json
import struct
import hashlib
from mathutils import Matrix, Vector, Quaternion
from mathutils.bvhtree import BVHTree

ROOT = Path('assets/models')
RAYS = []
for k in range(12):
    r = math.sqrt((k + .5) / 12)
    theta = k * 2.39996323
    RAYS.append((r * math.cos(theta), r * math.sin(theta), math.sqrt(1 - r*r)))


def bake(path):
    data = path.read_bytes()
    end = 20 + struct.unpack_from('<I', data, 12)[0]
    doc = json.loads(data[20:end])
    vertices, normals, faces, strength = [], [], [], []

    def read(index):
        a = doc['accessors'][index]
        view = doc['bufferViews'][a['bufferView']]
        fmt = struct.Struct('<' + {5126: '3f', 5123: 'H', 5125: 'I', 5121: 'B'}[a['componentType']])
        offset = end + 8 + view.get('byteOffset', 0) + a.get('byteOffset', 0)
        stride = view.get('byteStride', fmt.size)
        return (fmt.unpack_from(data, offset + i*stride) for i in range(a['count']))

    def visit(index, parent):
        node = doc['nodes'][index]
        if 'matrix' in node:
            m = node['matrix']
            local = Matrix([m[i:i+4] for i in range(0, 16, 4)]).transposed()
        else:
            x,y,z,w = node.get('rotation', [0,0,0,1])
            local = Matrix.LocRotScale(Vector(node.get('translation', [0]*3)),
                                       Quaternion((w,x,y,z)), Vector(node.get('scale', [1]*3)))
        world = parent @ local
        if 'mesh' in node:
            rotation = world.to_3x3().inverted_safe().transposed()
            for p in doc['meshes'][node['mesh']]['primitives']:
                attr = p['attributes']
                base = len(vertices)
                vertices.extend(world @ Vector(v) for v in read(attr['POSITION']))
                normals.extend((rotation @ Vector(n)).normalized() for n in read(attr['NORMAL']))
                material = doc['materials'][p.get('material', 0)]
                # Existing contact bakes, emission and alpha must survive.
                shade = .54 if 'occlusionTexture' in material or 'COLOR_0' in attr else 1
                if material.get('alphaMode') == 'BLEND' or max(material.get('emissiveFactor',[0])) > 0 and 'emissiveTexture' not in material:
                    shade = 0
                strength.extend([shade] * (len(vertices)-base))
                if material.get('alphaMode') != 'BLEND':
                    idx = (base+i for i, in read(p['indices'])) if 'indices' in p else iter(range(base,len(vertices)))
                    faces.extend(zip(idx,idx,idx))
        for child in node.get('children', []):
            visit(child, world)

    for node in doc['scenes'][doc.get('scene',0)]['nodes']:
        visit(node, Matrix.Identity(4))
    tree = BVHTree.FromPolygons(vertices, faces, all_triangles=True)
    span = max(max(col)-min(col) for col in zip(*vertices))
    radius = span * (.032 if path.parent.name == 'stations' else .063)
    # Limit interpolation over broad panels. A recessed corner should never
    # darken an entire wing, landing deck or the side of a carrier.
    broad = set()
    for a,b,c in faces:
        if max((vertices[i]-vertices[j]).length_squared for i,j in ((a,b),(b,c),(c,a))) > (radius*1.6)**2:
            broad.update((a,b,c))
    output = bytearray((len(vertices)+1)//2)
    for i,(p,n,weight) in enumerate(zip(vertices,normals,strength)):
        if not weight or not n.length_squared:
            continue
        u = n.orthogonal().normalized()
        v = n.cross(u)
        origin = p + n*(radius*.014)
        occluded = 0
        for x,y,z in RAYS:
            distance = tree.ray_cast(origin, u*x+v*y+n*z, radius)[3]
            if distance is not None:
                occluded += 1-distance/radius
        factor = weight * (.32 if i in broad else 1)
        level = round(15 * factor * occluded / len(RAYS))
        output[i//2] |= level << (4*(i%2))
    dest = path.with_suffix('.ao')
    dest.write_bytes(hashlib.sha256(data).digest() + struct.pack('<I',len(vertices)) + output)
    print(path, len(vertices), sum(bool(x) for x in output), flush=True)


import sys
selection = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
if selection:
    for model in selection:
        bake(Path(model))
else:
    for folder in ['ships', 'capital', 'stations']:
        for model in sorted((ROOT / folder).glob('*.glb')):
            bake(model)
