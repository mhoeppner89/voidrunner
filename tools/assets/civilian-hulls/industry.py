"""Build the Free Merchants' Dvergr, Khepri and Daedalus industrial ships.

From the project root, prepare the paint first:
  python3 tools/assets/civilian-hulls/industry_paint.py authoring/models/dvergr/support/paint
  blender -b --python-exit-code 1 -P tools/assets/civilian-hulls/industry.py -- dvergr khepri daedalus

Design coordinates below are metres, +X starboard, +Y aft, +Z up. Mirroring X
on entry into Blender gives a conventional -Y bow and right-handed starboard.
"""
import json
import math
from pathlib import Path
import random
import sys
import bpy
import bmesh
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

ROOT=Path(__file__).resolve().parents[3]
QA=ROOT/'output/civilian-hulls/industry'
SOURCE=ROOT/'authoring/models'
TEXTURES=SOURCE/'dvergr/support/paint'
PLATE,LIGHT,GREY,WARM,ORANGE,RUST,FRAME,RECESS,RUBBER,GLASS,AMBER,LAMP,STEEL,IRON,HAZARD,OCHRE,BRASS,BITE,PLUME,WHITE,CYAN=range(21)
DARKPLATE=21
GRILLE=26
V=Vector
def pt(x): return V(x)
def native(p): return V((-p[0],p[1],p[2]))
def begin(hull, textures=TEXTURES, columns=6, palette=None, lettering=()):
    global mat, parts, sockets, engines, rng, atlas_columns, swatches, readable
    parts=[]; sockets=[]; engines=[]; rng=random.Random(554)
    atlas_columns=columns; swatches=palette or {}; readable=lettering
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    mat=bpy.data.materials.new('Merchant yard | industrial steel, paint and glass')
    mat.use_nodes=True; mat.use_backface_culling=True
    tree=mat.node_tree
    bsdf=tree.nodes.get('Principled BSDF')
    def texture(stem,is_data=False):
        img=bpy.data.images.load(str(textures/stem)); img.name='Yard '+stem
        img.colorspace_settings.name='Non-Color' if is_data else 'sRGB'; img.pack()
        node=tree.nodes.new('ShaderNodeTexImage'); node.image=img
        return node.outputs['Color']
    tree.links.new(texture('paint.jpg'),bsdf.inputs['Base Color'])
    sep=tree.nodes.new('ShaderNodeSeparateColor')
    tree.links.new(texture('orm.jpg',True),sep.inputs[0])
    tree.links.new(sep.outputs['Green'],bsdf.inputs['Roughness'])
    tree.links.new(sep.outputs['Blue'],bsdf.inputs['Metallic'])
    normal=tree.nodes.new('ShaderNodeNormalMap')
    normal.inputs['Strength'].default_value=.62
    tree.links.new(texture('normal.png',True),normal.inputs['Color'])
    tree.links.new(normal.outputs['Normal'],bsdf.inputs['Normal'])
    tree.links.new(texture('light.png'),bsdf.inputs['Emission Color'])
    bsdf.inputs['Emission Strength'].default_value=1.2

def make(name,verts,faces,tiles):
    vv=[native(p) for p in verts]
    mesh=bpy.data.meshes.new(name); mesh.from_pydata(vv,[],faces); mesh.materials.append(mat)
    mesh.update()
    bm=bmesh.new(); bm.from_mesh(mesh); bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(mesh);bm.free()
    uv=mesh.uv_layers.new(name='Yard swatches')
    for poly in mesh.polygons:
        vs=[mesh.vertices[i].co for i in poly.vertices]
        tile=tiles if isinstance(tiles,int) else tiles[poly.index]
        tile=swatches.get(tile,tile)
        axis=max(range(3),key=lambda i:abs(poly.normal[i]))
        u,v=[(1,2),(0,2),(0,1)][axis]
        uu=[p[u] for p in vs]; vs2=[p[v] for p in vs]
        loU,loV=min(uu),min(vs2); dx,dy=max(uu)-loU,max(vs2)-loV
        # Native starboard is -X. Keep stencils upright on the dorsal deck.
        for li,rawu,rawv in zip(poly.loop_indices,uu,vs2):
            a=(rawu-loU)/(dx or 1); b=(rawv-loV)/(dy or 1)
            if tile in readable:
                # Lettering must wind outward in each projection. It reads
                # from bow to stern on deck and stays upright on both flanks.
                if poly.normal[axis]*(1,-1,1)[axis]<0: a=1-a
            elif axis==2: a=1-a
            uv.data[li].uv=((tile%atlas_columns+.025+.95*a)/atlas_columns,
                            1-(tile//atlas_columns+.975-.95*b)/atlas_columns)
    ob=bpy.data.objects.new(name,mesh); bpy.context.collection.objects.link(ob); parts.append(ob)
    return ob

def solid(name,rings,tiles):
    n=len(rings[0]); f=[tuple(reversed(range(n)))]; ts=[tiles if isinstance(tiles,int) else tiles[0]]
    for j in range(len(rings)-1):
        for i in range(n):
            k=(i+1)%n
            f.append((j*n+i,j*n+k,(j+1)*n+k,(j+1)*n+i))
            ts.append(tiles if isinstance(tiles,int) else tiles[1+i])
    f.append(tuple(range((len(rings)-1)*n,len(rings)*n))); ts.append(tiles if isinstance(tiles,int) else tiles[-1])
    return make(name,[p for ring in rings for p in ring],f,ts)

def hull(name,stations,paint=PLATE,cut=.19,tiles=None):
    # Each station gives longitudinal position, center, overall beam, keel, deck.
    rings=[]
    for y,x,w,b,t in stations:
        cw=w*cut; ch=(t-b)*.24; w=w*.5
        rings.append([pt(p) for p in [(x-w+cw,y,t),(x+w-cw,y,t),(x+w,y,t-ch),(x+w,y,b+ch),(x+w-cw,y,b),(x-w+cw,y,b),(x-w,y,b+ch),(x-w,y,t-ch)]])
    solid(name,rings,tiles or [FRAME,paint,paint,paint,GREY,FRAME,GREY,paint,paint,FRAME])
    return rings

def casing(name,x,y,z,w,l,h,paint=PLATE):
    e=min(l*.17,w*.17,h*.23)
    return hull(name,[(y-l/2,x,w-e*1.5,z-h/2+e*.4,z+h/2-e*.4),(y-l/2+e,x,w,z-h/2,z+h/2),(y+l/2-e,x,w,z-h/2,z+h/2),(y+l/2,x,w-e*1.5,z-h/2+e*.4,z+h/2-e*.4)],paint,tiles=[paint]*10)

def facing(name,q,tile,hint,thick=.045):
    q=[pt(v) for v in q]; n=(q[1]-q[0]).cross(q[-1]-q[0]).normalized()
    if n.dot(pt(hint))<0: n=-n
    p=[v+n*thick for v in q]
    solid(name,[q,p],[FRAME]+[IRON]*len(q)+[tile])

def patch(name,rings,station,face,tile,u0=.08,u1=.92,v0=.08,v1=.92,thick=.055):
    a,b=rings[station],rings[station+1]
    j=(face+1)%len(a)
    def sample(u,v):return a[face].lerp(a[j],u).lerp(b[face].lerp(b[j],u),v)
    pts=[sample(u0,v0),sample(u1,v0),sample(u1,v1),sample(u0,v1)]
    center=sum(a+b,V((0,0,0)))/(2*len(a))
    facing(name,pts,tile,sum(pts,V((0,0,0)))/4-center,thick)

def axis_basis(a,b):
    a,b=pt(a),pt(b); d=(b-a).normalized()
    ee=V((0,0,1)) if abs(d.z)<.9 else V((0,1,0))
    i=d.cross(ee).normalized(); j=d.cross(i).normalized()
    return a,b,i,j

def shaft(name,a,b,r0,r1=None,paint=IRON,n=12):
    a,b,u,v=axis_basis(a,b); r1=r0 if r1 is None else r1
    circle=[math.cos(2*math.pi*k/n)*u+math.sin(2*math.pi*k/n)*v for k in range(n)]
    return solid(name,[[p+r*d for d in circle] for p,r in [(a,r0),(b,r1)]],paint)

def barrel(name,a,b,profile,paint,n=16):
    a,b,u,v=axis_basis(a,b)
    ring=[math.cos(2*math.pi*k/n)*u+math.sin(2*math.pi*k/n)*v for k in range(n)]
    pts=[];f=[];tiles=[]
    for t,r in profile:pts.extend([a.lerp(b,t)+r*q for q in ring])
    for j in range(len(profile)):
        for i in range(n):
            k=(i+1)%n; l=(j+1)%len(profile)
            f.append((j*n+i,j*n+k,l*n+k,l*n+i))
            tiles.append(paint if isinstance(paint,int) else paint[j])
    return make(name,pts,f,tiles)

def strut(name,a,b,width,depth,tile=FRAME,fade=.88):
    a,b,i,j=axis_basis(a,b)
    def ring(p,w,h):
        def v(s,t):return p+i*s*w*.5+j*t*h*.5
        return [v(x,y) for x,y in [(-.74,1),(.74,1),(1,.65),(1,-.65),(.74,-1),(-.74,-1),(-1,-.65),(-1,.65)]]
    solid(name,[ring(a,width,depth),ring(b,width*fade,depth*fade)],tile)

def pipe(name,points,r,paint=BRASS):
    for i,(a,b) in enumerate(zip(points,points[1:])):
        shaft(name+' • pipe',a,b,r,paint=paint,n=8)
        if i:
            a,b=pt(a),pt(b);d=(b-a).normalized()
            shaft(name+' • ferrule',a-d*r*.55,a+d*r*1.5,r*1.27,paint=IRON,n=8)
def piston(name,a,b,r):
    a,b=pt(a),pt(b);axis=(b-a).normalized()
    shaft(name+' barrel',a,a.lerp(b,.61),r,r,IRON)
    shaft(name+' gland',a.lerp(b,.55),a.lerp(b,.64),r*1.15,r*1.15,BRASS)
    shaft(name+' polished ram',a.lerp(b,.61),b,r*.58,r*.58,STEEL)
def pivotx(name,x,y,z,r,w):
    shaft(name+' axle',(x-w/2,y,z),(x+w/2,y,z),r,paint=FRAME,n=16)
    for s in (-1,1):
        shaft(name+' cap',(x+s*w*.48,y,z),(x+s*w*.55,y,z),r*.82,r*.72,IRON,16)
        shaft(name+' keyed plug',(x+s*w*.55,y,z),(x+s*w*.58,y,z),r*.41,paint=STEEL,n=8)
def pivotz(name,x,y,z,r,h):
    shaft(name+' kingpin',(x,y,z-h/2),(x,y,z+h/2),r,paint=IRON,n=16)
    shaft(name+' race',(x,y,z+h*.29),(x,y,z+h*.53),r*1.12,r*1.04,GREY,16)
    shaft(name+' inspection cap',(x,y,z+h*.51),(x,y,z+h*.59),r*.62,r*.60,STEEL,12)

def nacelle(name,x,y,z,w,l,h):
    # Slatted front cooler, case shoulders, ribbed transition and actual open nozzle aft.
    a=y-l*.5; b=y+l*.5
    angles=[(a,w*.83,h*.87),(a+l*.12,w,h),(a+l*.51,w,h),(b-l*.23,w*.88,h*.88),(b-l*.15,w*.73,h*.72)]
    rings=hull(name+' armored shell',[(q,x,ww,z-hh*.5,z+hh*.5) for q,ww,hh in angles],GREY,cut=.18)
    for side in [0,1,2,6,7]:
        patch(name+' removable cooler cowling',rings,0,side,ORANGE,thick=.095)
        patch(name+' faceted access panel',rings,1,side,PLATE if side in (0,1,7) else DARKPLATE,.05,.95,.04,.96,.12)
        patch(name+' detachable exit shroud',rings,2,side,DARKPLATE)
    for f in (0,2,6):
        patch(name+' inspection cover',rings,1,f,21 if f==0 else GREY,.17,.80,.16,.76,.145)
        if f==0:patch(name+' cooler access slot',rings,1,f,GRILLE,.29,.74,.31,.68,.178)
    # Actual recessed rectangular grille mouth in a chamfered perimeter.
    def rect(y0,ww,hh):
        ax=ww*.5;az=hh*.5
        return [pt((x+dx*ax,y0,z+dz*az)) for dx,dz in [(-.75,1),(.75,1),(1,.75),(1,-.75),(.75,-1),(-.75,-1),(-1,-.75),(-1,.75)]]
    shell=rect(a-.25,w*.86,h*.9); hole=rect(a-.26,w*.62,h*.64); back=rect(a-.025,w*.57,h*.58)
    for i in range(8):
        j=(i+1)%8
        facing(name+' intake lip',[shell[i],shell[j],hole[j],hole[i]],ORANGE if i in (0,1,7) else IRON,(0,-1,0))
        facing(name+' inlet reveal',[hole[i],hole[j],back[j],back[i]],RECESS,(0,-1,0))
    facing(name+' radiator face',back,RECESS,(0,-1,0),.012)
    for k in range(6):
        zz=z+(k-2.5)*h*.089
        strut(name+' louvre',(x-w*.258,a-.16,zz),(x+w*.258,a-.16,zz),.22,h*.041,IRON,1)
    ny=b-l*.23;r=min(w*.405,h*.435)
    barrel(name+' exhaust tunnel',(x,ny,z),(x,b,z),[(0,r*.88),(.16,r),(.67,r*.94),(.89,r*1.02),(1,r*.98),(1,r*.77),(.40,r*.59),(0,r*.59)],[IRON,FRAME,IRON,STEEL,IRON,RECESS,PLUME,RECESS],16)
    # Keep the recessed hot ring aft of the pressure shell's end wall so it is
    # visible through the divergent bell from the approaching service vessel.
    throat=b-l*.125
    shaft(name+' emissive throat',(x,throat-.07,z),(x,throat,z),r*.65,paint=PLUME,n=16)
    shaft(name+' cooled centerbody',(x,throat,z),(x,throat+.21,z),r*.37,r*.32,IRON,12)
    for k in range(10):
        ang=k*math.tau/10; xx=x+math.cos(ang)*r*.94;zz=z+math.sin(ang)*r*.94
        strut(name+' nozzle petal',(xx,ny+l*.08,zz),(xx,b-l*.035,zz),r*.21,r*.09,IRON,1.18)
    engines.append((x,b+.02,z))

# The side shell is open at each gasket. An eye ray must pass through the
# corresponding glass panel and then clear the working equipment.
def bridge_ring(outline, center, z, beam, length):
    return [pt((center[0]+x*beam,center[1]+y*length,z)) for x,y in outline]

def bridge_aperture(name,base,head,i,count,finish,glass,frame_width):
    j=(i+1)%len(base)
    # Clip the corners of the glass. Front and rear faces have their own
    # span counts so a bridge wing can keep an uninterrupted working view.
    for n in range(count):
        a,b=n/count,(n+1)/count
        q=[base[i].lerp(base[j],a),base[i].lerp(base[j],b),
           head[i].lerp(head[j],b),head[i].lerp(head[j],a)]
        normal=(q[1]-q[0]).cross(q[3]-q[0]).normalized()
        width=min((q[1]-q[0]).length,(q[2]-q[3]).length)
        height=min((q[3]-q[0]).length,(q[2]-q[1]).length)
        def octagon(horizontal, vertical, clip, depth=0):
            u=min(horizontal/width,.18); v=min(vertical/height,.19)
            du=min(clip/width,.17); dv=min(clip/height,.14)
            st=[(u+du,v),(1-u-du,v),(1-u,v+dv),(1-u,1-v-dv),
                (1-u-du,1-v),(u+du,1-v),(u,1-v-dv),(u,v+dv)]
            return [q[0].lerp(q[1],x).lerp(q[3].lerp(q[2],x),y)-normal*depth for x,y in st]
        outside=[q[0],q[1],q[1],q[2],q[2],q[3],q[3],q[0]]
        bezel=octagon(frame_width*.60,.095,.19)
        seal=octagon(frame_width*.85,.135,.16,.075)
        inside=octagon(frame_width,.18,.13,.14)
        verts=outside+bezel+seal+inside
        faces=[]; tiles=[]
        for k,paint in enumerate([finish,IRON,RUBBER]):
            for t in range(8):
                nt=(t+1)%8
                ring=[k*8+t,k*8+nt,(k+1)*8+nt,(k+1)*8+t]
                if k==0 and (outside[t]-outside[nt]).length < .001: ring.pop(1)
                faces.append(tuple(ring)); tiles.append(paint)
        make(name+' window surround',verts,faces,tiles)
        # Closed gasket and glazing occupy only their own aperture. There is
        # no opaque loft through the wheelhouse at the pilot's eye height.
        solid('Pilot glass | '+name,[inside,[v-normal*.055 for v in inside]],glass)

def window_band(name,low,high,counts,shell,glass,post=.19):
    sides=['windscreen','starboard quarterlight','starboard wing','starboard aft light',
           'rear screen','port aft light','port wing','port quarterlight']
    for i,count in enumerate(counts):
        if count:
            bridge_aperture(name+' '+sides[i],low,high,i,count,shell,glass,post)
        else:
            j=(i+1)%len(low)
            facing(name+' aft bulkhead',[low[i],low[j],high[j],high[i]],shell,(low[i]+low[j])/2-sum(low,V((0,0,0)))/len(low))

def bridge_layers(name,outline,center,levels,counts,wall,cap,glass,post=.19,rake=0):
    rings=[bridge_ring(outline,center,*row) for row in levels]
    foot,chine,sill,brow,edge,roof=rings
    for ring in [brow,edge,roof]:
        for v in ring:v.z+=(v.y-center[1])*rake
    solid(name+' pressure deck',[foot,chine,sill],[FRAME]+[wall]*len(foot)+[FRAME])
    window_band(name,sill,brow,counts,wall,glass,post)
    solid(name+' overhanging eaves',[brow,edge,roof],[FRAME]+[cap]*len(foot)+[cap])
    return rings

def roof_plate(name,rings,i,paint):
    j=(i+1)%len(rings)
    a,b=rings[i],rings[j]
    c=sum(rings,V((0,0,0)))/len(rings)
    facing(name,[a.lerp(c,.07),b.lerp(c,.07),b.lerp(c,.36),a.lerp(c,.36)],paint,(0,0,1),.042)

def miner_bridge():
    c=(6.55,2.15)
    # Narrow pressure stair in the starboard girder. A damper sill widens
    # into the work cab above ore level; its port corner looks into the tray.
    trunk=hull('Wheelhouse • starboard access stair',[
        (-.2,6.65,3.7,4.35,5.94),(1.28,6.65,4.55,4.32,7.45),
        (4.30,6.8,4.38,4.40,7.50),(7.05,6.93,3.55,4.36,6.35)],GREY)
    patch('Starboard stair inspection cover',trunk,1,2,DARKPLATE)
    profile=[(-.63,-1),(.59,-1),(1,-.48),(1,.60),(.68,1),(-.71,1),(-1,.66),(-1,-.38)]
    _,_,_,_,_,roof=bridge_layers('Mining bridge',profile,c,[
        (6.77,2.35,2.70),(7.36,3.55,3.51),(7.71,3.66,3.59),
        (10.17,4.00,3.77),(10.36,4.11,3.89),(10.66,3.80,3.55)],
        [2,1,2,1,0,1,2,1],OCHRE,LIGHT,32,.20,.065)
    for i in [1,2,3,5,6,7]:roof_plate('Wheelhouse roof perimeter',roof,i,WARM)
    rear=2.15+3.68
    facing('Mining bridge rear EVA hatch',[(5.85,rear,7.9),(7.36,rear,7.9),
        (7.36,rear,9.91),(5.85,rear,9.91)],DARKPLATE,(0,1,0),.22)
    strut('Mining bridge hatch handle',(6.06,rear+.24,8.67),(6.06,rear+.24,9.12),.085,.10,BRASS,1)
    # The mining bridge carries its own dust filtration above the entry
    # stair. Its raised aft crown leaves the forward quarter exposed.
    xx,yy=7.10,3.20
    filters=hull('Wheelhouse environmental pack',[
        (yy-2.15,xx,3.0,10.40,10.90),(yy-1.12,xx,4.09,10.36,11.70),
        (yy+1.31,xx,4.12,10.58,11.87),(yy+1.92,xx,3.64,10.76,11.72)],GREY)
    patch('Filter pack dorsal service lid',filters,1,0,22,.06,.94,.06,.94,.068)
    for f in (2,6):patch('Filter intake slats',filters,1,f,GRILLE,.06,.94,.06,.94,.09)
    for off in (-.74,.74):
        strut('Roof filter guard',(xx+off,yy-1.99,10.88),(xx+off,yy-1.09,11.62),.11,.13,IRON,1)
    # An exposed separator cartridge and silver clamps identify the pump side.
    a=pt((8.81,2.14,11.14)); b=pt((8.81,4.93,11.32))
    shaft('Cab air precleaner',a,b,.45,paint=OCHRE)
    for t in (.13,.81):
        shaft('Precleaner strap',a.lerp(b,t),a.lerp(b,t+.05),.48,paint=IRON)
    for x,y,h in [(5.03,4.65,1.55),(5.43,4.79,.83)]:antenna(x,y,10.79,h)
    for x in (4.05,8.68):worklamp('Mining bridge cutter floods',x,-1.05,7.36,.68)
    # Fore-and-aft access comes up behind the pilot's chair.
    casing('Stairhead enclosure',6.74,6.63,6.22,3.42,3.35,2.25,GREY)

def tug_bridge():
    # A short deep wheelhouse projects beyond its pressure skirt. The
    # chamfered undercut makes an actual lower row of down-looking panes.
    c=(0,-6.64)
    profile=[(-.61,-1),(.61,-1),(1,-.51),(1,.53),(.68,1),(-.68,1),(-1,.53),(-1,-.51)]
    rings=[bridge_ring(profile,c,*row) for row in [
        (1.55,2.55,3.94),(2.11,3.39,4.35),(3.64,4.26,5.02),
        (5.85,4.22,4.75),(6.01,4.37,4.89),(6.30,3.98,4.53)]]
    foot,low,belt,brow,edge,roof=rings
    for ring in [brow,edge,roof]:
        for v in ring:v.z+=(v.y-c[1])*.095
    solid('Grapple bridge undertray',[foot,low],[FRAME]+[GREY]*8+[FRAME])
    window_band('Grapple bridge chin',low,belt,[2,1,1,0,0,0,1,1],GREY,28,.15)
    window_band('Grapple bridge',belt,brow,[2,1,2,1,1,1,2,1],OCHRE,28,.17)
    solid('Grapple bridge crash brow',[brow,edge,roof],[FRAME]+[ORANGE]*8+[WARM])
    for i in (1,3,5,7):roof_plate('Tractor roof shoulder plates',roof,i,GREY)
    def crown(x,y,offset):return pt((x,y,6.30+(y-c[1])*.095+offset))
    # The roof doubles as a collision guard when backing out of wreckage.
    # Its longitudinal wear skids bolt onto the brow and rear cab frame.
    for s in (-1,1):
        path=[crown(s*1.89,-10.77,.005),crown(s*2.49,-9.46,.23),
              crown(s*2.53,-3.85,.23),crown(s*1.99,-2.47,.015)]
        for a,b in zip(path,path[1:]):strut('Wheelhouse crash skid',a,b,.36,.30,DARKPLATE,1)
        for y in (-8.57,-5.36,-4.13):
            casing('Guard mounting shoe',s*2.51,y,crown(0,y,.12).z,.62,.40,.28,GREY)
        worklamp('Grab tip flood',s*3.17,-10.43,5.56,.71)
        # Outboard protection bars flank the lamp, above the downward view.
        strut('Grab tip flood guard',(s*3.49,-10.18,5.26),(s*3.27,-10.69,5.68),.13,.17,IRON,1)
    for j,tile in enumerate([WARM,23]):
        y=-9.88+j*2.22
        face=[crown(-1.38,y,.045),crown(1.38,y,.045),crown(1.38,y+2.08,.045),crown(-1.38,y+2.08,.045)]
        facing('Wheelhouse escape hatch split leaf',face,tile,(0,0,1),.085)
    face=[crown(-1.26,-5.29,.09),crown(1.26,-5.29,.09),
          crown(1.26,-3.82,.09),crown(-1.26,-3.82,.09)]
    facing('Cab ventilation inlet',face,GRILLE,(0,0,1),.10)

def repair_bridge():
    # The wheelhouse is wide enough for a pilot to walk to either bridge
    # wing. The port console has a clear aft quarter to the crane turntable.
    c=(0,-13.55)
    trunk=hull('Bridge access • trunk from pressure hull',[
        (-18.2,0,3.7,3.62,6.40),(-16.28,0,5.62,3.9,7.95),
        (-11.12,0,5.39,4.01,7.95),(-8.84,0,3.75,4.12,6.82)],GREY)
    for f in (2,6):patch('Radio room service panel',trunk,1,f,GRILLE,.20,.73,.16,.79,.10)
    profile=[(-.54,-1),(.54,-1),(1,-.44),(1,.43),(.62,1),(-.62,1),(-1,.43),(-1,-.44)]
    _,_,_,_,_,roof=bridge_layers('Repair bridge',profile,c,[
        (7.05,3.98,3.03),(7.76,8.92,3.91),(8.06,9.41,4.17),
        (10.45,10.33,4.48),(10.61,10.47,4.58),(10.93,9.98,4.15)],
        [3,2,1,2,3,2,1,2],GREY,LIGHT,35,.21)
    for i in [1,2,3,5,6,7]:roof_plate('Pilothouse wing roof section',roof,i,PLATE)
    casing('Bridge roof escape trunk',0,-12.93,11.05,4.69,3.28,.30,PLATE)
    casing('Bridge direction finder',0,-12.96,11.42,2.14,1.65,.46,IRON)
    for s in (-1,1):
        for yy in (-14.78,-12.32):
            strut('Cantilevered wing knee',(s*6.13,yy,5.13),(s*9.06,yy,7.87),.53,.69,GREY,.78)
        worklamp('Bridge wing broad-beam lamp',s*6.46,-15.36,7.86,.58)
    antenna(-1.53,-11.37,10.89,1.85)

def worklamp(name,x,y,z,s=.75):
    casing(name+' guard',x,y,z,s*1.1,s*.68,s*.88,FRAME)
    facing(name+' lamp',[(x-s*.36,y-s*.35,z-s*.23),(x+s*.36,y-s*.35,z-s*.23),(x+s*.36,y-s*.35,z+s*.23),(x-s*.36,y-s*.35,z+s*.23)],LAMP,(0,-1,0))
def antenna(x,y,z,h):
    shaft('Aerial isolator',(x,y,z),(x,y,z+.32),.29,.23,IRON)
    shaft('VHF aerial',(x,y,z+.29),(x,y,z+h),.10,.025,IRON,n=8)
def dock(y,z,r=1.55):
    # Down-facing crew collar, 2.05 m clear opening for a suited worker.
    barrel('Ventral docking flange',(0,y,z+.37),(0,y,z-.32),[(0,r*1.03),(.42,r*1.13),(1,r*1.1),(1,r*.75),(.4,r*.7),(0,r*.71)],[FRAME,IRON,STEEL,RECESS,IRON,FRAME],20)
    shaft('Crew lock outer hatch',(0,y,z-.09),(0,y,z-.13),r*.77,paint=DARKPLATE,n=16)
    for i in range(8):
        a=math.tau*i/8;x=r*.95*math.cos(a); yy=y+r*.95*math.sin(a)
        shaft('Docking flange latch',(x,yy,z-.30),(x,yy,z-.36),.12,paint=ORANGE,n=6)
    for s in (-1,1):
        shaft('Docking collar handhold',(s*r*.82,y-.31,z-.34),(s*r*.82,y+.31,z-.34),.057,paint=BRASS,n=8)
        for dz in (-.31,.31):shaft('Handhold foot',(s*r*.82,y+dz,z-.21),(s*r*.82,y+dz,z-.34),.057,paint=BRASS,n=8)
    sockets.append(('socket_dock_1',(0,y,z-.36),(0,0,-1)))
def ladder(x,y,z,s):
    for off in [-.36,.36]:shaft('Service ladder rail',(x,y+off,z),(x,y+off,z+s),.06,paint=BRASS,n=6)
    for k in range(int(s/.35)+1):
        shaft('Ladder rung',(x,y-.36,z+k*.35),(x,y+.36,z+k*.35),.055,paint=STEEL,n=6)

def drill(name,x,y,z,r,disc=False):
    length=r*1.52
    shaft(name+' driven spindle',(x-length*.66,y,z),(x+length*.66,y,z),r*.45,paint=STEEL)
    if disc:
        for row in (-1,1):
            cx=x+row*length*.27; w=length*.13
            contour=[]
            for k in range(10):
                for phase,rad in [(0,.74),(.28,.97),(.69,1.13),(.72,.83)]:
                    a=(k+phase+row*.20)*math.tau/10
                    contour.append((math.cos(a)*rad*r,math.sin(a)*rad*r))
            rings=[[pt((cx+xx,y+yy,z+zz)) for yy,zz in contour] for xx in (-w,w)]
            solid(name+' lower ripper wheel',rings,BITE if row<0 else IRON)
            for ss in (-1,1):
                shaft(name+' ripper cheek',(cx+ss*w,y,z),(cx+ss*(w+.07),y,z),r*.64,paint=BRASS,n=12)
        return
    for j in range(3):
        cx=x+(j-1)*length*.30; w=length*.23
        shaft(name+' fluted drum',(cx-w*.55,y,z),(cx+w*.55,y,z),r*.81,paint=BITE,n=12)
        for k in range(7):
            a=math.tau*k/7+j*.32
            d=V((0,math.cos(a),math.sin(a)));t=V((0,-d.z,d.y))
            c=V((cx,y,z))
            # Asymmetric wedge inserts project in a shallow helix across each cutter.
            root=c+r*.73*d
            e=V((w*.56,0,0)); tip=c+r*1.20*d+t*r*.26
            make(name+' carbide pick',[root-e-t*r*.18,root+e-t*r*.18,root+e+t*r*.22,root-e+t*r*.22,tip-e*.65,tip+e*.65],
                 [(0,3,2,1),(0,1,5,4),(1,2,5),(2,3,4,5),(3,0,4)],[IRON,BITE,STEEL,STEEL,IRON])
    for f in [-1,1]:
        shaft(name+' bearing',(x+f*length*.50,y,z),(x+f*length*.64,y,z),r*.53,r*.48,IRON,12)
def platearmor(name,rr,secs,side,main,band=None):
    for j in secs:
        for face in (0,1,2,3,5,6,7):
            tile=main if face in (0,1,7) else GREY if face in (2,6) else DARKPLATE
            patch(name,rr,j,face,tile,.047,.953,.045,.955,.112)
            if band is not None and j==band and face in (0,1,7):
                patch(name+' identification band',rr,j,face,ORANGE,.047,.953,.66,.79,.166)

def miner():
    # Twin raised box girders surround the open conveyor and its independently driven scoop.
    rr=hull('Keel • ore processing hopper',[(-10,0,11,-3.72,-.40),(-6.3,0,16,-4.3,1.15),(6,0,17.2,-4.6,1.35),(15.6,0,14,-4.25,2),(20.6,0,11,-3.55,1.5)],FRAME)
    dock(4.3,-4.6)
    for s in (-1,1):
        strut('Conveyor keel bearer',(s*4.35,-9,-3.38),(s*5.70,9.50,-4.20),.99,.84,IRON,1.13)
        for y in (-6,-2,2,6):
            casing('Hopper belly clamp',s*4.95,y,-4.05,.95,.70,.79,DARKPLATE)
    for f in (3,4,5):
        patch('Hopper maintenance plate',rr,1,f,GREY,.1,.9,.09,.89,.12)
    rr=hull('Aft crosshead and refinery',[ (5.2,0,14.8,-3.25,2.8),(8,0,19.4,-3.8,3.45),(14,0,19.2,-3.65,3.52),(19.2,0,15.7,-3.1,2.65),(21,0,12.8,-2.7,2.05)],GREY)
    for j in range(4):patch('Aft service deck',rr,j,0,PLATE if j%2 else GREY)
    for s in (-1,1):
        x=s*6.7
        st=[(-13.3,s*7.0,4.25,-1.65,1.3),(-10.4,s*7.15,6.8,-3.35,4.25),(-5.2,s*7.5,7.3,-3.7,5.15),(1.6,s*7.35,6.3,-2.95,5.36),(7.2,x,5.8,-2.66,4.92),(14.3,x,6.35,-2.7,4.82),(19,x,5.0,-2.3,3.9)]
        side=hull('Cutter girder',st,FRAME)
        platearmor('Gusseted girder plates',side,range(6),s,PLATE,1)
        patch('Miner registry',side,3,0,22,.16,.84,.13,.78,.145)
        for j in [2,4]:
            patch('Backshell cooling slots',side,j,0,GRILLE,.24,.75,.2,.72,.153)
        # Flanged pump circuit outside the load-bearing side wall. Hoses bend away from the teeth.
        for d in (0,1):
            xx=s*(10.82+d*.48)
            pipe('Dredge return',[(s*9.1,3.45,1.92-d*.49),(xx,3.40,1.82-d*.49),(xx+.16*s,2.95,1.82-d*.49),(xx+.16*s,-5.85,1.82-d*.49),(xx,-6.52,1.1-d*.49),(xx,-6.52,-1.28-d*.49),(s*9.5,-6.5,-1.59-d*.49)],.32,BRASS if d==0 else IRON)
        for y in (-4.4,-.25,2.3):
            casing('Pump isolator',s*10.93,y,1.27,.85,.56,1.78,FRAME)
        nacelle('Outer mining drive',s*10.58,11.9,-.5,5.7,14.9,7.75)
        nacelle('Keel auxiliary',s*3.73,17.47,-1.15,4.55,9.1,4.8)
        for layer in (-1,1):
            cx=s*(7.26+(0.18 if layer<0 else 0))
            b=pt((cx,-11.1,-.1+layer*1.91));e=pt((cx+s*.21,-15.23,layer*2.52-.16)); tip=pt((cx+s*.58,-21.9 if layer<0 else -20.71,layer*2.78-.28))
            pivotx('Borer shoulder',*b,1.53,3.9)
            strut('Yoke forging',b,e,3.0,2.35,DARKPLATE,.96)
            pivotx('Borer cable bearing',*e,1.37,3.16)
            # Fork tines carry the cutters from both ends.
            for ss in (-1,1):
                shift=V((ss*1.17,0,0))
                strut('Cutter fork tine',e+shift,tip+shift,.63,1.38,ORANGE if layer>0 else RUST,.69)
                piston('Cutter fork ram',b+V((ss*1.48,.25,layer*.47)),e+V((ss*1.45,-1.36,layer*.56)),.28)
            strut('Yoke crown',e+V((0,-.25,.5)),e.lerp(tip,.63)+V((0,0,.5)),2.40,.80,ORANGE if layer>0 else GREY,.69)
            drill('Rock cutter',*tip,1.51,layer<0)
        worklamp('Cutter work light',s*8.37,-12.8,.8,.95)
    # A slow wide breaker jaw feeds stone to a slatted moving conveyor.
    cx=0; cy=-9.4;cz=-.35
    barrel('Breaker drum',(0,cy+4.15,cz),(0,cy-2.93,cz),[(0,3.43),(.82,3.49),(1,3.31),(1,2.47),(.67,2.06),(0,2.03)],[IRON,WARM,BRASS,RECESS,FRAME,FRAME],14)
    for k in range(10):
        a=k*math.tau/10;axis=pt((math.cos(a),0,math.sin(a)))
        root=pt((0,cy-2.98,cz))+axis*2.89
        strut('Crusher bite bar',root,root-axis*.83+V((0,1.19,0)),.54,.48,STEEL,.67)
    shaft('Breaker cutter arbor',(0,cy-1.87,cz),(0,cy-2.94,cz),.46,.62,BITE,10)
    for k in range(5):
        a=k*math.tau/5;v=pt((math.cos(a),0,math.sin(a)));t=pt((-v.z,0,v.x))
        root=pt((0,cy-2.03,cz))+v*.40; outer=pt((0,cy-2.48,cz))+v*2.35+t*.41
        strut('Spiral breaker web',root,outer,.64,.35,BITE,.82)
    casing('Conveyor bed',0,.40,1.46,7.24,10.35,.56,RECESS)
    for yy in [-4.7,-3.45,-2.2,-.95,.3,1.55,2.8,4.05,5.3,6.55]:
        strut('Conveyor cleat',(-3.48,yy,1.82),(3.48,yy,1.82),.38,.24,IRON,1)
    for i in range(32):
        # A shallow batch sits inside the receiving tray; it stays below the gantries.
        xx=rng.uniform(-2.7,2.7);yy=rng.uniform(-4.4,4.8); rad=rng.uniform(.59,1.20)
        rings=[]
        for zz,fac,offset in [(1.77,.64,0),(1.9+rad*.56,1,.28),(1.94+rad*.95,.64,.1)]:
            rings.append([pt((xx+math.cos(k*math.tau/6+offset)*rad*fac*rng.uniform(.8,1.13),yy+math.sin(k*math.tau/6+offset)*rad*fac,zz+rng.uniform(-.09,.12))) for k in range(6)])
        solid('Collected ore',rings,rng.choice([17,16,29,30,29,17]))
    for yy in [-4.3,2.1,8.0]:
        strut('Conveyor maintenance bridge',(-5.49,yy,3.6),(5.49,yy,3.6),.42,.55,BRASS,1)
    miner_bridge()
    casing('Pump control cabinet',-6.7,9.2,5.42,4.28,5.9,1.53,GREY)
    ladder(-10.14,6.4,.2,3.5)

def claw_blade(name,q,width,height,paint):
    # A tapered single-piece curved forging with a toothed, replaceable inner liner.
    q=[pt(p) for p in q];rings=[]
    for j,p in enumerate(q):
        tang=q[min(j+1,len(q)-1)]-q[max(0,j-1)]; d=V((-tang.y,tang.x,0)).normalized();z=V((0,0,1))
        ww=width*[1,.88,.63,.32][j]; hh=height*[1,.95,.83,.52][j]
        rings.append([p+d*a*ww*.5+z*b*hh*.5 for a,b in [(-.75,1),(.75,1),(1,.61),(1,-.61),(.75,-1),(-.75,-1),(-1,-.61),(-1,.61)]])
    solid(name,rings,[IRON,paint,GREY,IRON,IRON,RECESS,IRON,IRON,GREY,IRON])
    sign=1 if q[0].x>0 else -1
    for j in range(3):
        tang=(q[j+1]-q[j]).normalized(); inside=V((tang.y,-tang.x,0)).normalized()*sign
        for k in range(3):
            t=(k+.55)/3
            width_here=width*([1,.88,.63][j]*(1-t)+[.88,.63,.32][j]*t)
            pad=q[j].lerp(q[j+1],t)+inside*width_here*.48
            segment=(q[j+1]-q[j])*.133
            strut(name+' hardened contact shoe',pad-segment,pad+segment,.40,height*.83,RUBBER,1)
            tooth=pad+inside*.17
            strut(name+' wear cleat',tooth-segment*.28,tooth+segment*.28,.28,height*.86,IRON,1)
        patch(name+' top wear plate',rings,j,0,GREY,.12,.88,.06,.95,.047)
def tug():
    st=[(-9.96,0,5.65,-2.96,.36),(-8.05,0,8.4,-3.58,2),(-3.75,0,12.8,-3.93,3.32),(2.55,0,15.80,-3.58,3.55),(6.98,0,15.12,-3.23,3.1),(10.8,0,9.66,-2.86,2.51)]
    rr=hull('Salvage tractor • pressure hull',st,FRAME)
    platearmor('Tractor deck armour',rr,range(5),0,PLATE,2)
    dock(-.56,-3.93)
    for s in (-1,1):
        strut('Tugging load keel',(s*3.1,-7,-3.27),(s*4.07,5.95,-3.43),.91,.87,IRON,1.02)
        facing('Forward bumper plate',[(s*.20,-9.98,-2.61),(s*2.10,-9.98,-2.30),(s*2.10,-9.98,.10),(s*.20,-9.98,.10)],DARKPLATE,(0,-1,0),.12)

    waist=hull('Tractor wheelhouse pressure skirt',[
        (-9.90,0,4.32,-2.16,1.61),(-7.73,0,5.6,-1.60,2.20),
        (-4.02,0,6.55,-.20,2.76),(-1.67,0,5.82,.97,3.92),(1.34,0,4.9,1.57,3.86)],DARKPLATE)
    for f in [2,6]:patch('Wheelhouse access sill',waist,2,f,IRON,.1,.88,.08,.94,.12)
    tug_bridge()
    for s in (-1,1):
        side=hull('Front grapple outrigger',[(-8.62,s*4.18,2.26,-2.0,1.21),(-6.66,s*5.1,3.11,-2.88,2.59),(-1.2,s*6.58,3.64,-2.77,3.24),(3.9,s*7.48,4.26,-2.25,2.91),(6.52,s*7.48,3.69,-2.38,2.75)],GREY)
        platearmor('Loadpath fairing',side,range(4),s,PLATE,1)
        patch('Tractor registration',side,2,0,23,.04,.96,.14,.73,.17)
        patch('Cross spar radiator',side,2,2 if s>0 else 6,GRILLE,.11,.90,.05,.93,.105)
        strut('Drive outrigger wing',(s*5.9,2.4,.05),(s*11.0,2.7,.0),5.73,2.64,GREY,.55)
        nacelle('Outboard tractor pod',s*11.0,3.80,-.22,4.13,10.10,5.18)
        nacelle('Line-haul main drive',s*5.65,9.99,.55,4.88,10.25,5.53)
        x=s*6.16;z=-1.36
        pivotz('Shoulder rotation race',x,-7.5,z,1.69,3.32)
        a=pt((x,-7.6,z));b=pt((s*10.44,-10.67,z));c=pt((s*12.03,-13.8,z))
        strut('Main grapple link',a,b,2.83,2.38,GREY, .81)
        pivotz('Elbow kingpin',*b,1.30,2.31)
        strut('Outward knuckle',b,c,1.85,1.93,DARKPLATE,1.09)
        piston('Outrigger slewing jack',a+V((s*.75,1.2,.25)),b+V((s*1,-.88,.25)),.38)
        pivotz('Grapple jaw hinge',*c,1.38,4.99)
        for dz in (-1.81,1.80):
            q=[c+V((0,0,dz)),pt((s*11.92,-16.35,z+dz*.95)),pt((s*10.30,-19.05,z+dz*.85)),pt((s*8.23,-20.19,z+dz*.7))]
            claw_blade('Curved scrap grapple',q,2.14,1.09,PLATE)
            for k in range(5):
                t=k*.19
                p=q[1].lerp(q[2],t)
                strut('Replaceable grapple cleat',p+V((-s*.64,0,0)),p+V((-s*.96,.15,0)),.30,.55,IRON,.7)
            shaft('Jaw hinge cover',c+V((0,0,dz+.43)),c+V((0,0,dz+.65)),1.03,.89,GREY,n=12)
        worklamp('Grapple floodlight',s*2.79,-9.83,-1.78,.99)
        pipe('Winch fluid line',[(s*4.1,6.45,2.38),(s*4.13,7.40,3.08),(s*4.18,8.23,3.08)],.17,BRASS)
    # Precisely wound towing hawser is carried transverse to the direction of flight.
    shaft('Tow winch axle',(-5.20,9.4,2.26),(5.2,9.4,2.26),1.23,paint=FRAME)
    for i in range(22):
        x=(i-10.5)*.299
        shaft('Tow cable winding',(x-.108,9.4,2.26),(x+.108,9.4,2.26),1.46,paint=IRON,n=16)
    for x in [-3.8,3.8]:shaft('Winch drum flange',(x-.21,9.4,2.26),(x+.21,9.4,2.26),1.72,paint=BRASS,n=16)
    # Twin redirected cable runs terminate at the secured tow eye between the drives.
    for s in (-1,1):
        strut('Towpoint knee',(s*3.67,6.57,-1.32),(s*1.44,14.18,-.37),.87,1.09,GREY,.78)
        strut('Fairlead stand',(s*2.97,8.02,1.21),(s*2.37,12.48,1.57),.60,.78,FRAME,1)
        a=pt((s*2.48,12.58,2.24))
        barrel('Fairlead flanged sheave',a-V((0,0,.28)),a+V((0,0,.28)),[(0,1.05),(.17,1.04),(.33,.79),(.66,.79),(.82,1.04),(1,1.04),(1,.36),(0,.36)],[BRASS,IRON,RECESS,IRON,BRASS,IRON,FRAME,IRON],16)
        shaft('Fairlead pin',a-V((0,0,.47)),a+V((0,0,.41)),.29,paint=STEEL)
        pipe('Captured tow cable',[(s*3.1,9.33,3.55),(s*3.27,11.88,2.32),(s*3.27,12.55,2.25),(s*3.05,13.01,2.24),(s*2.42,13.45,2.13),(s*.67,14.36,.32)],.145,BRASS)
    casing('Tow socket transom',0,14.06,-.38,3.65,1.01,1.06,DARKPLATE)
    barrel('Secured tow eye',(0,14.73,-.23),(0,14.73,.16),[(0,.94),(.20,1.06),(.8,1.06),(1,.94),(1,.58),(.8,.52),(.20,.52),(0,.58)],IRON,16)
    casing('Winch controller',0,3.99,4.09,3.52,3.85,1.3,GREY)
    antenna(1.2,5.10,4.6,1.62)

def cargo(name,x,y,z,w,l,h,tile):
    casing(name+' pressure case',x,y,z,w,l,h,tile)
    for offset in (-.34,.34):
        casing(name+' steel band',x,y+l*offset,z,w*1.015,.22,h*1.025,IRON)
    casing(name+' lid',x,y,z+h*.505,w*.88,l*.86,.16,tile)
def rack(name,s,y,z):
    x=s*11.25; w=3.55;l=13.4;h=5.55
    for zz in (-h*.5,0,h*.5):
        for xx in(-w*.5,w*.5):
            strut(name+' longitudinal rail',(x+xx,y-l/2,z+zz),(x+xx,y+l/2,z+zz),.31,.34,FRAME,1)
    for j in range(4):
        yy=y-l*.5+l*j/3
        for xx in (-w*.5,w*.5):strut(name+' upright',(x+xx,yy,z-h*.5),(x+xx,yy,z+h*.5),.25,.29,IRON,1)
        for zz in (-h*.5,h*.5):strut(name+' end frame',(x-w/2,yy,z+zz),(x+w/2,yy,z+zz),.29,.3,IRON,1)
    for j in range(3):
        for k in (0,1):
            yy=y+(-1+j)*l/3;zz=z+(-.25+.5*k)*h
            tint=[3,31,21,29,3,5][j*2+k]
            if j==2 and k==1:
                # A spare bell faces directly outboard in its short tubular cradle.
                a=pt((x-s*w*.42,yy,zz));b=pt((x+s*w*.47,yy,zz))
                barrel(name+' replacement nozzle',a,b,[(0,.68),(.29,.64),(.73,.98),(.94,1.11),(1,1.10),(1,.89),(.49,.50),(0,.49)],[IRON,BRASS,IRON,STEEL,IRON,RECESS,IRON,FRAME],16)
                for side in (-1,1):strut(name+' bell cradle',(x-s*1.55,yy+side*.83,zz-.67),(x+s*1.31,yy+side*.81,zz-.71),.26,.28,FRAME,1)
            elif j==1 and k==1:
                casing(name+' radiator cassette',x,yy,zz-.75,w*.87,l*.26,.45,FRAME)
                for i in range(7):
                    casing(name+' stacked radiator element',x,yy,zz-.49+i*.22,w*.92,l*.265,.11,IRON if i%2 else STEEL)
                casing(name+' cassette retainer',x+s*w*.47,yy+.74,zz,.22,.23,h*.41,BRASS)
            elif j==0 and k==0:
                for m in (-1,0,1):
                    v=pt((x,yy+m*1.11,zz));a=v-V((w*.42,0,0));b=v+V((w*.42,0,0))
                    shaft(name+' hydraulic accumulator',a,b,.51,paint=GREY)
                    shaft(name+' accumulator cap',b,b+V((.12,0,0)),.43,.3,BRASS)
                    shaft(name+' accumulator cap',a,a-V((.12,0,0)),.43,.3,BRASS)
            else:
                cargo(name+' spare line-replaceable unit',x,yy,zz,w*.92,l*.291,h*.425,tint)
                casing(name+' latch',x+s*w*.46,yy+.5,zz,.17,.75,.25,BRASS)
def crane_beam(name,a,b,w,h):
    a,b=pt(a),pt(b)
    strut(name+' actuator housing',a,b,w,h,OCHRE,.79)
    d=(b-a).normalized()
    i=d.cross(V((0,0,1))).normalized(); up=d.cross(i).normalized()
    for s in [-1,1]:
        offset=i*w*s*.49
        strut(name+' reinforcing flange',a.lerp(b,.09)+offset,b.lerp(a,.12)+offset*.85,w*.18,h*.79,ORANGE,.78)
        off=-up*h*.50+offset*.55
        piston(name+' stroke cylinder',a+off,b+off*.9,.15*w)
def toolhand(name,p,r,axis=(0,0,-1)):
    p=pt(p); d=pt(axis).normalized();_,_,u,v=axis_basis(p,p+d)
    shaft(name+' rotator',p-d*.45*r,p+d*.38*r,r*.83,r*.69,IRON)
    shaft(name+' hub',p+d*.29*r,p+d*.63*r,r*.75,r*.61,BRASS)
    for i in range(3):
        a=(i+.3)*math.tau/3;rad=u*math.cos(a)+v*math.sin(a)
        x=p+d*.42*r+rad*.53*r
        y=p+d*1.62*r+rad*1.04*r
        z=p+d*2.57*r+rad*.48*r
        strut(name+' articulated finger',x,y,r*.49,r*.57,DARKPLATE,.76)
        shaft(name+' finger joint',y-(u*math.sin(a)-v*math.cos(a))*.22*r,y+(u*math.sin(a)-v*math.cos(a))*.22*r,r*.32,paint=IRON,n=8)
        strut(name+' finger pad',y,z,r*.44,r*.39,IRON,.36)
def repair():
    st=[(-29.2,0,8,-3.11,1.36),(-25.8,0,14.22,-4.51,3.02),(-18.6,0,17.9,-5.51,4.00),(-13.3,0,19.63,-5.68,4.85),(-4,0,18.2,-5.54,3.86),(10.2,0,16.65,-4.92,3.53),(19.55,0,15.5,-4.35,3.61),(25.75,0,14.13,-3.68,2.48),(27.75,0,11.7,-3.15,1.9)]
    rr=hull('Mobile yard • pressure hull',st,GREY)
    for j in range(8):
        for f in (1,2,3,5,6,7):
            patch('Contoured workshop flank',rr,j,f,PLATE if f in (1,7) else GREY if f in (2,6) else DARKPLATE,.025,.975,.02,.98)
    for j in [0,1,2,6,7]:patch('Bridge and stern decks',rr,j,0,GREY,.025,.975,.02,.98)
    dock(-10.3,-5.64,1.76)
    for j in range(1,7):
        for f in (3,4,5):
            if f!=4 or j!=3:patch('Lower workshop access hatch',rr,j,f,DARKPLATE if j%2 else GREY,.08,.92,.06,.93,.12)
    for s in (-1,1):
        strut('Workshop keel conduit',(s*4.98,-17.53,-4.97),(s*4.40,10.7,-4.74),.85,.89,IRON,1.04)
        facing('Yard cargo nose buffer',[(s*.18,-29.22,-2.63),(s*2.68,-29.22,-2.2),(s*2.68,-29.22,1.0),(s*.18,-29.22,1.0)],DARKPLATE,(0,-1,0),.15)
    for s in (-1,1):
        st=[(-21.8,s*6.84,2.58,.23,3.59),(-17.7,s*7.52,4.86,-.80,5.54),(-12.85,s*7.86,5.48,-1.25,6.25),(-3.93,s*7.28,5.22,-1.33,6.51),(6.5,s*6.78,5.54,-1.51,6.18),(14.7,s*6.58,6.05,-.85,5.82),(21.1,s*6.19,5.3,.10,5.18)]
        gir=hull('Longitudinal workshop roof coaming',st,FRAME)
        platearmor('Modular workshop cover',gir,range(6),s,PLATE,2)
        patch('Repair squadron number',gir,2,0,24,.08,.92,.07,.51,.17)
        for j in (3,4):
            patch('Removable engine-room vent',gir,j,1 if s>0 else 7,GRILLE,.16,.80,.16,.85,.155)
        # Two industrial turbo-electric propulsors stacked over an equipment rack.
        nacelle('Upper yard drive',s*10.22,21.4,3.0,6.1,16,6.8)
        nacelle('Lower yard drive',s*10.10,20.08,-3.05,5.88,14.9,5.95)
        rack('External spares rack',s,3.34,-.10)
        for h in (-2.6,-.93):
            facing('Bow position lamp',[(s*7.82,-24.20,h),(s*7.95,-23.79,h),(s*7.95,-23.79,h+.3),(s*7.82,-24.20,h+.3)],AMBER,(s,-.4,0))
        worklamp('Workshop floodlight',s*3.09,-29.33,-1.79,1.29)
    repair_bridge()
    fascia=hull('Forepeak service trunk',[(-29.22,0,6.68,-1.87,1.89),(-26.43,0,11.5,-2.51,2.75),(-23.27,0,13.7,-2.88,2.98)],GREY)
    for f in (1,7):patch('Forepeak bumper warning lamp',fascia,0,f,AMBER,.23,.42,.20,.53,.09)
    hatch=hull('Forepeak equipment hatch',[(-28.12,0,6.11,1.31,2.15),
        (-24.86,0,8.6,2.35,3.74),(-20.44,0,10.12,2.73,4.36),(-18.85,0,9.83,2.76,4.20)],FRAME)
    for j in range(3):
        for u in [(0.05,.47),(.53,.95)]:
            patch('Forepeak split loading hatch',hatch,j,0,PLATE,*u,.04,.96,.08)
    patch('Hoist instructions',hatch,1,0,27,.12,.42,.23,.78,.13)
    # The central service trench contains bundled pipes, heat exchangers and cable reels.
    for x,tile in [(-2.35,BRASS),(-1.35,IRON),(.12,STEEL),(1.42,BRASS),(2.49,IRON)]:
        pipe('Service trunk',[(x,-12.14,4.46),(x,-10.46,4.86),(x,11.45,4.72),(x,13.12,3.28)],.31 if tile==IRON else .22,tile)
    for y in (-9,-3,3.5,9):
        strut('Service trench transverse stiffener',(-4.95,y,4.75),(4.95,y,4.75),.50,.50,FRAME,1)
    for y in (-15.1,8.1):
        casing('Hoist gearbox',0,y,4.59,3.69,5.18,1.42,GREY)
    # The aft workshop contains a low rotary spares selector. Its toothed
    # deck and recessed service access read as machinery from a distance.
    c=pt((0,15.20,4.10)); zaxis=pt((0,0,1))
    barrel('Aft spares carousel',c-zaxis*.65,c+zaxis*1.63,
        [(0,3.65),(.23,4.37),(.34,4.31),(.73,4.27),(.85,4.73),(1,4.23),(1,2.85),(.86,2.45),(0,2.45)],
        [FRAME,IRON,GREY,IRON,PLATE,GREY,IRON,FRAME,FRAME],16)
    shaft('Carousel service cover',c+zaxis*.84,c+zaxis*1.36,2.79,2.64,DARKPLATE,16)
    for j in range(8):
        ang=j*math.tau/8
        d=pt((math.sin(ang),math.cos(ang),0))
        strut('Carousel locking dog',c+zaxis*1.57+d*3.63,c+zaxis*1.45+d*4.48,.40,.35,BRASS,1)
    # Offset crane slews from its independently reinforced port footing.
    x=-7.18;y=-.15;z=6.4
    pivotz('Heavy crane turntable',x,y,z+.42,2.17,1.32)
    a=pt((x,y,z+1.60));b=pt((-12.35,-2.88,13.27));c=pt((-17.73,-9.71,14.87));d=pt((-20.98,-15.41,6.85))
    for sign in (-1,1):
        strut('Hoist base cheek',(x+sign*1.25,y+.87,z+.72),a+V((sign*1.08,.04,0)),.53,1.46,OCHRE,.68)
        strut('Pedestal load knee',(x+sign*1.97,y-1.30,z-.04),(x+sign*.93,y-.48,z+.68),.53,.65,IRON,1)
    pivotx('Heavy crane base',*a,1.08,2.80)
    crane_beam('Main hoist',a,b,2.21,2.28)
    pivotx('Hoist bearing',*b,1.10,2.10)
    # Open double-chord jib carries load around a silver telescopic actuator.
    _,_,side,across=axis_basis(b,c);vertical=V((0,0,1))
    for sign in (-1,1):
        offset=side*.60*sign
        for zoff in (-.56,.56):
            strut('Hoist truss chord',b+offset+vertical*zoff,c+offset*.85+vertical*zoff*.82,.37,.38,OCHRE,.93)
        for i in range(3):
            t0=i/3;t1=(i+1)/3
            strut('Hoist lattice brace',b.lerp(c,t0)+offset+vertical*(.55 if i%2 else -.55),b.lerp(c,t1)+offset+vertical*(-.55 if i%2 else .55),.24,.32,ORANGE,1)
    piston('Jib extension ram',b+vertical*.21,c+vertical*.15,.34)
    pivotx('Outer crane elbow',*c,.91,2.09)
    crane_beam('Lowering arm',c,d,1.45,1.54)
    pivotx('Crane wrist',*d,.74,1.6)
    toolhand('Service gripper',d+V((0,0,-.49)),1.48)
    # Starboard work head can service cargo alongside without slewing the heavy lift.
    a=pt((9.28,-13.23,.13));b=pt((14.62,-14.32,-2.03));c=pt((14.33,-18.36,-4.92))
    pivotx('Service arm socket',*a,1.55,2.81)
    crane_beam('Service boom',a,b,1.68,1.89)
    pivotx('Service elbow',*b,.89,1.96)
    crane_beam('Service forearm',b,c,1.23,1.33)
    toolhand('Service alignment claw',c,1.15,(-.15,-.25,-1))
    ladder(9.95,-9.52,.40,3.59)

SPECS={
    'dvergr':(49,miner,'Asteroid miner',"Paired load-bearing girders carry four heads, a central breaker and the ore conveyor. The pilot's raised wheelhouse projects over the starboard rail."),
    'khepri':(38,tug,'Industrial salvage tug','Two articulated two-level grapples carry separated replaceable jaw liners. A forward pilothouse overlooks the claws through a double-height windscreen. An aft transverse winch feeds the towing bridle.'),
    'daedalus':(67,repair,'Mobile repair and engineering vessel','The heavy port crane and smaller starboard service arm have independent reach. A single raised bridge spans the forward workshop with a command position in each wing. Spare cases occupy restrained outer racks.'),
}
# A seated operator can reach both mining cutters and both grapple jaws
# from a single position. The tender has standing wing consoles for close
# work alongside. Points on equipment allow contact with the named target.
SIGHTLINES={
    'dvergr':[
        ('pilot',(4.59,.02,9.49),[
            ('approach',(4.59,-65,9.49),()),
            ('port cutter',(-7.84,-20.71,3.50),('Rock cutter',)),
            ('starboard cutter',(7.84,-20.71,3.50),('Rock cutter',)),
            ('ore tray',(-1.9,-3.46,1.76),('Collected ore','Conveyor cleat'))])],
    'khepri':[
        ('pilot',(-.61,-9.38,4.80),[
            ('approach',(-.61,-65,4.80),()),
            ('port grab',(-8.4,-20.01,.12),('Curved scrap grapple',)),
            ('starboard grab',(8.4,-20.01,.12),('Curved scrap grapple',)),
            ('capture throat',(-1.05,-17.2,-1.79),()),
            ('below the forepeak',(-1.24,-16.4,-3.30),())])],
    'daedalus':[
        ('helm',(-.83,-15.38,9.44),[('approach',(-.83,-70,9.44),())]),
        ('port wing',(-8.44,-13.28,9.45),[
            ('crane slew bearing',(-7.18,-.15,8.12),('Heavy crane','Main hoist','Hoist base cheek')),
            ('port gripper',(-20.98,-15.41,5.87),('Service gripper',))]),
        ('starboard wing',(9.36,-14.41,9.67),[
            ('starboard wrist',(14.33,-18.36,-4.92),('Service alignment claw','Service forearm')),
            ('alongside service area',(24,-18.2,1.05),())])]
}

def check_sightlines(key):
    coords=[]; faces=[]; names=[]
    for part in parts:
        start=len(coords)
        coords.extend(v.co.copy() for v in part.data.vertices)
        faces.extend([start+i for i in poly.vertices] for poly in part.data.polygons)
        names.extend([part.name]*len(part.data.polygons))
    tree=BVHTree.FromPolygons(coords,faces)
    results=[]
    for seat,eye,aims in SIGHTLINES[key]:
        for subject,aim,allowed in aims:
            start=native(eye); end=native(aim)
            direction=(end-start).normalized()
            hits=[]
            while (end-start).dot(direction)>.006:
                point,_,index,_=tree.ray_cast(start,direction,(end-start).dot(direction))
                if point is None:break
                name=names[index]
                if not hits or name!=hits[-1]:hits.append(name)
                start=point+direction*.006
            glass=[n for n in hits if n.startswith('Pilot glass |')]
            obstructions=[n for n in hits if n not in glass and not n.startswith(allowed)]
            if not glass or obstructions or hits[0]!=glass[0] or len(glass)>1:
                raise ValueError(f'{key} {seat} to {subject}: {hits}')
            results.append({'station':seat,'eye':eye,'view':subject,'point':aim,'glazing':glass[0],'surface':hits[-1] if len(hits)>1 else None})
    return results

def empty(name,pos):
    o=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(o);o.empty_display_type='ARROWS';o.empty_display_size=.55;o.location=pos
    return o
def finish(key):
    length,_,role,description=SPECS[key]; kit=SOURCE/key
    (kit/'support').mkdir(parents=True,exist_ok=True)
    views=check_sightlines(key)
    points=[tuple(v.co) for o in parts for v in o.data.vertices]
    lo=V(tuple(min(p[a] for p in points) for a in range(3))); hi=V(tuple(max(p[a] for p in points) for a in range(3)))
    # Put the station reference halfway between fore and aft extremes, retaining the
    # drive thrust axis and designed waterline through the ship, including asymmetric cranes.
    origin=V((0,(lo.y+hi.y)*.5,0))
    scale=length/(hi.y-lo.y)
    root=empty(key.title(),(0,0,0));root['shipId']=key;root['role']=role;root['length']=length
    root['coordinateFrame']='game metres, +X starboard, +Y up, -Z forward'
    for o in parts:
        bb=[V(c) for c in o.bound_box]; center=sum(bb,V((0,0,0)))/8
        for v in o.data.vertices:v.co=(v.co-center)*scale
        o.location=(center-origin)*scale
        o.parent=root
    socket_objects=[]
    for i,p in enumerate(engines):sockets.append(('socket_engine_'+str(i+1),p,(0,1,0)))
    transforms={}
    for name,p,d in sockets:
        v=(native(p)-origin)*scale
        o=empty(name,v);o.parent=root
        o.rotation_mode='QUATERNION';o.rotation_quaternion=native(d).to_track_quat('Y','Z')
        o['purpose']='docking' if 'dock' in name else 'exhaust'
        o['direction']='local -Z points outside'
        transforms[name]={'position':[round(-v.x,4),round(v.z,4),round(v.y,4)],'outward':[d[0],d[2],d[1]]}
        socket_objects.append(o)
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            ctx=area.spaces.active
            ctx.region_3d.view_distance=length*1.35
            ctx.region_3d.view_rotation=V((-.78,-1,.75)).to_track_quat('Z','Y')
            ctx.region_3d.view_perspective='ORTHO';ctx.overlay.show_extras=False
            ctx.shading.color_type='TEXTURE'
    bpy.context.scene.unit_settings.system='METRIC'
    bpy.context.view_layer.update()
    bpy.ops.wm.save_as_mainfile(filepath=str(kit/(key+'.blend')),compress=True)
    # Flatten the static batch; keep the native copy above fully articulated and editable.
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:o.select_set(True)
    bpy.context.view_layer.objects.active=parts[0]
    bpy.ops.object.join()
    out=bpy.context.view_layer.objects.active
    bpy.context.view_layer.update()
    rot=Matrix.Rotation(math.pi,4,'Z')
    out.data.transform(rot@out.matrix_world)
    out.matrix_world=Matrix.Identity(4);out.name=key.title()+' • yard hull and equipment'
    # MikkTSpace needs triangles or quads at export. Leave the native lofts editable.
    bm=bmesh.new();bm.from_mesh(out.data)
    bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>4])
    bm.to_mesh(out.data);bm.free();out.data.update()
    for o in socket_objects:
        o.location=rot@o.location
        o.rotation_quaternion=rot.to_quaternion()@o.rotation_quaternion
    bpy.context.view_layer.update()
    path=ROOT/'assets/models/ships'/(key+'.glb')
    bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',export_yup=True,export_extras=True,
        export_materials='EXPORT',export_cameras=False,export_lights=False,export_animations=False,
        export_image_format='AUTO',export_texcoords=True,export_normals=True,export_tangents=True)
    out.data.calc_loop_triangles()
    report={'id':key,'role':role,'design':description,'unit':'one game unit per metre','length':length,
        'width':round((hi.x-lo.x)*scale,3),'height':round((hi.z-lo.z)*scale,3),'triangleCount':len(out.data.loop_triangles),
        'materialCount':len(out.data.materials),'partCount':len(parts),'bytes':path.stat().st_size,'sockets':transforms}
    for view in views:
        for field in ('eye','point'):
            v=(native(view[field])-origin)*scale
            view[field]=[round(-v.x,3),round(v.z,3),round(v.y,3)]
    report['workSightlines']=views
    (kit/'support'/'validation.json').write_text(json.dumps(report,indent=2)+'\n')
    print('INDUSTRY_EXPORT '+json.dumps(report),flush=True)
    return path,length

def visual(key,path,length):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path))
    scene=bpy.context.scene; scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=12
    scene.cycles.use_denoising=True
    scene.render.threads_mode='FIXED';scene.render.threads=5
    world=bpy.data.worlds.new('Slate photographic cyclorama');scene.world=world;world.use_nodes=True
    world.node_tree.nodes.get('Background').inputs['Color'].default_value=(.24,.285,.35,1)
    world.node_tree.nodes.get('Background').inputs['Strength'].default_value=.31
    scene.view_settings.look='AgX - Medium High Contrast'
    scene.render.film_transparent=True
    def eng(p):return V((p[0],-p[1],p[2]))
    def area(name,loc,power,size,color):
        dat=bpy.data.lights.new(name,'AREA');dat.energy=power*length*length
        dat.shape='DISK';dat.size=size*length;dat.color=color[:3]
        obj=bpy.data.objects.new(name,dat);scene.collection.objects.link(obj);obj.location=eng(loc)*length
        obj.rotation_euler=(-obj.location).to_track_quat('-Z','Y').to_euler()
    area('Broad warm key',(-.6,-.64,1.1),24,.83,(1,.91,.78))
    area('Cool side fill',(.85,-.37,.53),9,.71,(.72,.85,1))
    area('Rim bank',(-.08,.95,.78),27,.65,(.88,.94,1))
    area('Keel bounce',(.08,-.68,-.65),7.0,.69,(.72,.83,1))
    camera=bpy.data.cameras.new('Review lens');camera.type='ORTHO'
    ob=bpy.data.objects.new('Review camera',camera);scene.collection.objects.link(ob);scene.camera=ob
    scene.render.resolution_x=840;scene.render.resolution_y=840;scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA'
    mesh=[v.matrix_world@p.co for v in scene.objects if v.type=='MESH' for p in v.data.vertices]
    for tag,v in [('bow',(.70,-1.16,.81)),('stern',(-.88,1.12,.65)),('keel',(.9,-.88,-.83))]:
        dr=eng(v).normalized()
        quat=(-dr).to_track_quat('-Z','Y');right=quat@V((1,0,0)); up=quat@V((0,1,0))
        uv=[(p.dot(right),p.dot(up)) for p in mesh]
        bounds=[(min(p[i] for p in uv),max(p[i] for p in uv)) for i in (0,1)]
        framecenter=sum(bounds[0])*.5*right+sum(bounds[1])*.5*up
        ob.location=framecenter+dr*length*2;ob.rotation_euler=quat.to_euler()
        camera.ortho_scale=max(b-a for a,b in bounds)*1.14
        scene.render.filepath=str(QA/(key+'-'+tag+'.png'));bpy.ops.render.render(write_still=True)
    report=json.loads((SOURCE/key/'support/validation.json').read_text())
    ex,ey,ez=report['workSightlines'][0]['eye']
    center=V((ex,-ez,ey))
    offset,scale,working={
        'dvergr':((1.8,-2.15,.12),19.5,(-1,-.52,.32)),
        'khepri':((.60,-2.45,-.16),19,(.67,-1.1,-.19)),
        'daedalus':((.8,-1.3,-.20),31.5,(-1,.58,.28)),
    }[key]
    center+=V(offset)
    for tag,d in [('bridge-bow',(.56,-1.10,.48)),('bridge-working-side',working)]:
        direction=eng(d).normalized()
        ob.location=center+direction*length*2
        ob.rotation_euler=(-direction).to_track_quat('-Z','Y').to_euler()
        camera.ortho_scale=scale
        scene.render.filepath=str(QA/(key+'-'+tag+'.png'))
        bpy.ops.render.render(write_still=True)

if __name__=='__main__':
    qa=QA;qa.mkdir(parents=True,exist_ok=True)
    args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else list(SPECS)
    for key in args:
        begin(key);SPECS[key][1]();path,length=finish(key);visual(key,path,length)
