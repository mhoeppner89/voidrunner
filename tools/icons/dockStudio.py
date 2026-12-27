"""Offline geometry kit for the dock illustrations. Runs in Blender's Python."""
import bpy
import bmesh
from math import sin, cos, tau, pi, radians
from mathutils import Vector, Matrix
from functools import lru_cache
from pathlib import Path
from random import Random

ROOT = Path(__file__).resolve().parents[2]
TEMP = ROOT / 'output' / 'dock-art'
TEMP.mkdir(parents=True, exist_ok=True)
scene = bpy.context.scene
rng = Random()
X = (0, pi/2, 0)
Y = (pi/2, 0, 0)
black, rubber, iron, steel = '0b111f','171e2b','323e51','617287'
silver, white, ivory, sand = 'a4b7c8','edf2ed','dcc8a4','aa8060'
rust, orange, red, yellow = '9c4630','ff7624','cf2832','ffbd32'
navy, blue, teal, green = '1c3455','1a67b1','168d90','5d8061'
ice, ember, signal = '+74ebff','+ffd589','+ff4321'


def linear(color):
    return [((int(color[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4)]


@lru_cache(None)
def material(key):
    # '+' burns out to a white-hot core; '~' keeps its hue as a lit surface.
    glow=key[0] in '+~'
    c=linear(key.lstrip('+~'))
    m=bpy.data.materials.new(name=key)
    m.use_nodes=True
    nodes=m.node_tree.nodes
    surface=nodes.get('Principled BSDF')
    surface.inputs['Base Color'].default_value=(*c,1)
    surface.inputs['Metallic'].default_value=.73 if key in (silver,steel,iron,'f8ac26') else .24
    surface.inputs['Roughness'].default_value=.32 if key!=rubber else .62
    if glow:
        surface.inputs['Emission Color'].default_value=(*c,1)
        surface.inputs['Emission Strength'].default_value=5 if key[0]=='+' else .42
    return m


def put(data,xyz,color,rot=(0,0,0),bevel=0):
    ob=bpy.data.objects.new('part',data)
    scene.collection.objects.link(ob)
    ob.location=xyz
    ob.rotation_euler=rot
    if color:
        data.materials.append(material(color))
    if bevel:
        b=ob.modifiers.new('machined rim','BEVEL')
        b.width=bevel
        b.segments=2
        b.harden_normals=True
        b.angle_limit=.41
    return ob


def mesh(vertices,faces,xyz,color,rot,bevel):
    data=bpy.data.meshes.new('solid')
    data.from_pydata(vertices,[],faces)
    return put(data,xyz,color,rot,bevel)


def extrusion(points,depth,xyz,c,rot=(0,0,0),b=.02):
    n=len(points)
    verts=[(x,y,z) for z in (-depth/2,depth/2) for x,y in points]
    faces=[tuple(reversed(range(n))),tuple(range(n,2*n))]
    faces.extend((i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n))
    return mesh(verts,faces,xyz,c,rot,b)


def box(x,y,z,w,d,h,c,b=.025,rot=(0,0,0),clip=0):
    u,v=w/2,d/2
    k=min(clip,u*.8,v*.8)
    pts=[(-u,-v),(u,-v),(u,v),(-u,v)] if not k else [
        (-u+k,-v),(u-k,-v),(u,-v+k),(u,v-k),(u-k,v),(-u+k,v),(-u,v-k),(-u,-v+k)]
    return extrusion(pts,h,(x,y,z),c,rot,min(b,u*.44,v*.44,h*.22))


def drum(x,y,z,r,h,c,rot=(0,0,0),n=32,b=.012):
    return extrusion([(r*cos(i*tau/n),r*sin(i*tau/n)) for i in range(n)], h,
                     (x,y,z),c,rot,min(b,h*.22,r*.21))


def beam(a,b,w,c,round=False,d=None):
    a,b=Vector(a),Vector(b)
    rot=(b-a).to_track_quat('Z','Y').to_euler()
    mid=(a+b)*.5
    if round:
        return drum(*mid,w/2,(b-a).length,c,rot,12,b=.005)
    return box(*mid,w,d or w,(b-a).length,c,min(.025,w*.12),rot)


def hose(path,r,c):
    data=bpy.data.curves.new('line','CURVE')
    data.dimensions='3D'
    data.bevel_depth=r
    data.bevel_resolution=1
    data.resolution_u=5
    s=data.splines.new('BEZIER')
    s.bezier_points.add(len(path)-1)
    for p,co in zip(s.bezier_points,path):
        p.co=co
        p.handle_left_type=p.handle_right_type='AUTO'
    return put(data,(0,0,0),c)


def text(value,x,y,z,size,c,rot=Y):
    data=bpy.data.curves.new('stencil','FONT')
    data.body=value
    data.size=size
    data.align_x=data.align_y='CENTER'
    data.extrude=.002
    data.space_character=1.05
    return put(data,(x,y,z),c,rot)


def start(seed):
    rng.seed(seed)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    material.cache_clear()
    bpy.ops.outliner.orphans_purge(do_recursive=True)
    scene.render.engine='CYCLES'
    scene.cycles.max_bounces=4
    scene.cycles.diffuse_bounces=2
    scene.cycles.glossy_bounces=2
    scene.cycles.sample_clamp_indirect=4
    scene.cycles.use_denoising=True
    scene.render.film_transparent=True
    scene.world=bpy.data.worlds.new('ambient')
    scene.world.color=(.18,.25,.42)
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    scene.render.image_settings.file_format='PNG'
    scene.render.image_settings.color_mode='RGBA'


def lamp(xyz,focus,power,size,color,shape='DISK',height=None):
    data=bpy.data.lights.new('key','AREA')
    data.shape=shape
    data.energy=power
    data.size=size
    if height:data.size_y=height
    data.color=linear(color)
    obj=put(data,xyz,None)
    obj.rotation_euler=(Vector(focus)-Vector(xyz)).to_track_quat('-Z','Y').to_euler()


def camera(xyz,look,ortho=0,lens=34):
    data=bpy.data.cameras.new('lens')
    data.lens=lens
    if ortho:
        data.type='ORTHO'
        data.ortho_scale=ortho
    scene.camera=put(data,xyz,None)
    scene.camera.rotation_euler=(Vector(look)-Vector(xyz)).to_track_quat('-Z','Y').to_euler()


def render(name,w,h,samples):
    scene.render.resolution_x=w
    scene.render.resolution_y=h
    scene.render.resolution_percentage=100
    scene.cycles.samples=samples
    scene.render.filepath=str(TEMP / (name+'.png'))
    bpy.ops.render.render(write_still=True)
