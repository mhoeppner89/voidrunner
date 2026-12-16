"""Write the editable Blender block-outs, a raw inspection mesh and collision triangles."""
import bpy, bmesh, json, sys, math
from bpy_extras.object_utils import world_to_camera_view
from pathlib import Path
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
out=Path(__file__).resolve().parents[3]/'output/pirate-fighters-v3'
work=out/'.work'
for ship in sys.argv[sys.argv.index('--')+1:] or ['jackal','maul','reaver','longshot']:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    data=json.loads((work/(ship+'.json')).read_text())
    scale=data['scale']
    def xyz(p):
        return (Vector(p)-Vector(data['origin']))*scale
    def obj(name,mesh=None,parent=None,p=(0,0,0)):
        o=bpy.data.objects.new(name,mesh)
        bpy.context.collection.objects.link(o)
        o.parent=parent
        o.location=Vector(p)-(parent.matrix_world.translation if parent else Vector())
        if not mesh:o.empty_display_size=.06
        bpy.context.view_layer.update()
        return o
    tones=dict(armour=.44,trim=.56,steel=.235,dark=.047,well=.012,glass=.105,edge=.34)
    materials={}
    for name,value in tones.items():
        mat=bpy.data.materials.new(name)
        mat.diffuse_color=(value,value,value,1)
        materials[name]=mat
    # Authored positions, independent from hull transforms. Pitch is parented to yaw.
    groups={'hull':None}
    sockets=[]
    for s in data['sockets']:
        pos=xyz(s['p'])
        o=obj(s['name'],p=pos)
        o['flightPosition']=[-pos.x,pos.z,pos.y]
        if s['name'].startswith('mount_'):
            o['normal']=[0,1,0]
            o['restDirection']=[0,0,-1]
            o['size']=s['size']
            o['width']=s['width']*scale
            o['model']=s['model']
            if s['model']=='reaver-dorsal':
                pivot=xyz(s['pivot'])
                groups['base']=obj('Reaver dorsal',parent=o,p=pivot)
                groups['yaw']=obj('yaw',parent=groups['base'],p=pivot)
                groups['pitch']=obj('pitch',parent=groups['yaw'],p=pivot)
        else:o['direction_game']=[0,0,1 if s['name'].endswith('_exhaust') else -1]
        sockets.append(dict(s,position=list(pos)))
    packed=[]
    verts=[];tris=[]
    for part in data['parts']:
        parent=groups[part['group']]
        offset=parent.matrix_world.translation if parent else Vector()
        positions=[xyz(p) for p in part['v']]
        mesh=bpy.data.meshes.new(part['name'])
        mesh.from_pydata([p-offset for p in positions],[],part['faces'])
        bm=bmesh.new()
        bm.from_mesh(mesh)
        assert all(e.is_manifold for e in bm.edges),part['name']
        bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
        bm.to_mesh(mesh)
        bm.free()
        assert not mesh.validate(),part['name']
        mesh.update()
        mesh.materials.append(materials[part['tone']])
        node=obj(part['name'],mesh,parent,offset)
        idx=[list(t.vertices) for t in mesh.loop_triangles]
        packed.append(dict(name=node.name,group=part['group'],tone=tones[part['tone']],
                           v=[list(p) for p in positions],faces=idx))
        if not parent:
            tris.extend([[k+len(verts) for k in t] for t in idx])
            verts.extend(positions)
    # Static collision is exactly the triangulated hull, without the movable turret.
    tree=BVHTree.FromPolygons(verts,tris,all_triangles=True)
    for s in sockets:
        p=Vector(s['position'])
        d=Vector((0,0,1) if s['name'].startswith('mount') else (0,1 if s['name'].endswith('exhaust') else -1,0))
        forward=tree.ray_cast(p,d)[3]
        back=tree.ray_cast(p,-d)[3]
        s.update(blocked=forward,seated=back)
        if forward is not None or back is None or back>1:print('SOCKET',ship,s['name'],forward,back)
    (out/(ship+'-collision.json')).write_text(json.dumps(dict(vertices=[list(p) for p in verts],triangles=tris)))
    (out/(ship+'-sockets.json')).write_text(json.dumps(sockets,indent=2))
    basis=Matrix(data.get('basis',Matrix.Identity(3)))
    offset=Vector(data.get('offset',(0,0,0)))
    gridCentre=basis@Vector(data['origin'])+offset
    (work/(ship+'-mesh.json')).write_text(json.dumps(dict(id=ship,parts=packed,sockets=sockets,
        eye=list((Vector(data['eye'])-gridCentre)*scale),origin=list(-gridCentre*scale),basis=data.get("basis"),capsule=data.get("capsule",[]),scale=scale,hash=data['cameraSHA256'])))
    # Keep a locked inspection camera in the editable scene too. In Blender
    # the lens looks down -Z and the image is upright along +Y.
    calibration=json.loads(Path(__file__).with_name('frozen.json').read_text())[ship]
    scene=bpy.context.scene
    scene.render.resolution_x=1000
    scene.render.resolution_y=750
    scene.render.resolution_percentage=100
    camera=bpy.data.cameras.new('Grid lens')
    camera.sensor_fit='HORIZONTAL'
    camera.sensor_width=36
    camera.lens=36*calibration['focal']/1000
    cam=obj('Frozen grid camera',camera,p=basis.transposed()@(Vector(data['eye'])-gridCentre)*scale)
    cam.rotation_euler=(basis.transposed()@Matrix(calibration['worldToCamera']).transposed()@Matrix.Diagonal((1,-1,-1))).to_euler()
    cam.lock_location=cam.lock_rotation=cam.lock_scale=(True,True,True)
    cam['calibration']=data['cameraSHA256']
    scene.camera=cam
    bpy.context.view_layer.update()
    errors=[]
    for edge in json.loads((out/(ship+'-edges.json')).read_text())['edges']:
        i,a,b=edge['source']
        for j,target in zip((a,b),edge['projected']):
            uv=world_to_camera_view(scene,cam,Vector(packed[i]['v'][j]))
            errors.append(math.hypot(1000*uv.x-target[0],750*(1-uv.y)-target[1]))
    assert max(errors)<.005,(ship,max(errors))
    print(ship,'Blender projection error',max(errors))
    bpy.ops.wm.save_as_mainfile(filepath=str(out/(ship+'-blockout.blend')),compress=True)
