"""Import the named assemblies to packed Blender masters. Leave prior revisions intact."""
import bpy
import hashlib
import json
import sys
from pathlib import Path
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[3]
sources = ROOT/'authoring/manifest.json'
manifest = json.loads(sources.read_text())


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def validate_model():
    geometry = [obj for obj in bpy.context.scene.objects if obj.type=='MESH']
    assert len(geometry)>10
    vertices, triangles = [], []
    for obj in geometry:
        offset=len(vertices)
        vertices.extend(obj.matrix_world @ v.co for v in obj.data.vertices)
        triangles.extend(tuple(offset+i for i in tri.vertices) for tri in obj.data.loop_triangles)
    # A shared edge or physical intersection links two triangles. This catches
    # a misplaced cooling fin or nozzle even if hidden in the reference view.
    neighbours=[set() for _ in triangles]
    first={}
    for i,tri in enumerate(triangles):
        for v in tri:
            j=first.setdefault(tuple(vertices[v]),i)
            neighbours[i].add(j)
            neighbours[j].add(i)
    tree=BVHTree.FromPolygons(vertices,triangles,all_triangles=True,epsilon=.00002)
    for i,j in tree.overlap(tree):
        neighbours[i].add(j)
        neighbours[j].add(i)
    unvisited=set(range(1,len(triangles)))
    stack=[0]
    while stack:
        connected=neighbours[stack.pop()] & unvisited
        stack.extend(connected)
        unvisited-=connected
    if unvisited:
        v=triangles[min(unvisited)][0]
        raise ValueError(f'{len(unvisited)} detached triangles near {vertices[v]}')
    textures=[im for im in bpy.data.images if im.type=='IMAGE' and im.users]
    assert len(textures)>=2 and all(im.packed_file for im in textures)
    print(f'{len(geometry)} groups, {len(triangles)} connected triangles, {len(textures)} packed images')


batch='--fleet' in sys.argv
if batch:
    sys.path.insert(0,str(Path(__file__).parent))
    from fleet import MODELS
    selected=sys.argv[sys.argv.index('--fleet')+1:]
    filenames=[(key, MODELS[key]) for key in selected or MODELS]
else:
    filenames=[('scrapper','b5-rack'),('speedster','l6-rack')]
for hull, label in filenames:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    path=ROOT/'output'/('five-hulls' if batch else 'interceptors')/f'{hull}-assembly.glb'
    bpy.ops.import_scene.gltf(filepath=str(path),merge_vertices=True,import_pack_images=True)
    bpy.ops.file.pack_all()
    bpy.context.view_layer.update()
    validate_model()
    dest=ROOT/f'authoring/models/{hull}/{hull}-{label}.blend'
    dest.parent.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(dest),compress=True)
    entry=next(m for m in manifest['models'] if m['id']==hull)
    rel=str(dest.relative_to(ROOT))
    if entry['source']!=rel:
        entry['previousSource']=entry['source']
    entry.update(source=rel,sourceSha256=digest(dest),runtimeSha256=digest(ROOT/entry['runtime']))
sources.write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+'\n')
