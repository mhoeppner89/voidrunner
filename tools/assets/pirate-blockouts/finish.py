"""Pack face islands in exterior coordinates, sample occlusion and export painted GLBs."""
from pathlib import Path
import bpy, json, math, sys, os, subprocess
from mathutils import Vector
from mathutils.bvhtree import BVHTree
src=Path(__file__).parent.resolve()
root=src.parents[2]
out=root/'output/pirate-fighters-v3'
work=out/'.work'
ships=root/'authoring/models'
prominent={'Inner wing panel','Outer wing panel','Casing hatch','Shutter','Saddle plate','Strap',
           'Citadel','Canopy frame','Chine plate','Port inner panel','Slide cheek','Slide flank',
           'Cabin side hatch','Upper wing panel','Lower wing panel','Shoulder plate','Drive cowl',
           'Swept tip cap','Hub cheek','Turret cheek','Engine shell','High drive','Skirt',
           'Reinforcement','Access panel','Cheek inset','Foredeck','Service cover','Drive strap'}
def island_plan(model,parts,size):
    entries=[];mapping={};shared={};verts=[];polys=[]
    for i,p in parts:
        pts=[Vector(v) for v in p['v']]
        offset=len(verts);verts.extend(pts)
        label=p['name'].split('.')[0].removeprefix('Far ')
        groups={}
        for tri,r in zip(p['faces'],p['regions']):
            groups.setdefault(r,[]).append(len(polys))
            polys.append([offset+j for j in tri])
        for r,indices in groups.items():
            corners=p['plates'][r]
            q=[pts[j] for j in corners]
            centre=sum(q,Vector())/len(q)
            n=Vector()
            for idx in indices:
                a,b,c=[verts[j] for j in polys[idx]]
                n+=(b-a).cross(c-a)
            assert n.length>1e-10,(model,label,r)
            n.normalize()
            down=Vector((0,1,0) if abs(n.z)>.65 else (0,0,-1))
            u=n.cross(down).normalized();v=u.cross(n)
            assert u.cross(-v).dot(n)>.999
            co=[(a.dot(u),a.dot(v)) for a in q]
            left,top=map(min,zip(*co));right,bottom=map(max,zip(*co))
            w=max(.00001,right-left);h=max(.00001,bottom-top)
            uv=[((x-left)/w,(y-top)/h) for x,y in co]
            t=p['tag']
            if label=='Thrust bell' and n.y>.99 and len(q)>8 or label=='Nozzle lip' and n.y>.99 and len(q)>8:t='core'
            if label=='Muzzle' and n.y<-.99 and len(q)>8:t='bore'
            if label=='Dorsal barrel' and n.y<-.99 and len(q)>8:t='bore'
            special=t in {'core','bore','glass'} or label in prominent and min(w,h)>.15
            common=not special and (min(w,h)<.095 or w*h<.033 or 'vane' in label or t in ['dark','well'])
            key=(label,t,round(n.z),round(n.y),round(math.log2(max(.05,w/h))),round(2*max(w,h)),centre.x>0)
            if common and key in shared:e=shared[key]
            else:
                e=dict(idx=indices,t=t,label=label,part=i,region=r,uv=uv,span=[w,h],n=list(n),p=list(centre),
                       origin=list(centre+u*(left-centre.dot(u))+v*(top-centre.dot(v))),u=list(u*w),v=list(v*h),
                       factor=(1.74 if special else .48 if common else .78 if n.z<-.5 else 1),common=common)
                entries.append(e)
                if common:shared[key]=e
            # Keep each face's own orientation when reusing plain hardware.
            mapping[i,r]=(e,{j:((a.dot(u)-left)/w,(a.dot(v)-top)/h) for j,a in enumerate(pts)})
    def layout(ppu):
        for e in entries:
            e['w'],e['h']=[max(6,min(296,round(k*ppu*e['factor']))) for k in e['span']]
        x=y=6;row=0
        for e in sorted(entries,key=lambda r:-r['h']):
            if x+e['w']+6>size:y+=row+9;x=6;row=0
            if y+e['h']+6>size:return False
            e.update(x=x,y=y);x+=e['w']+9;row=max(row,e['h'])
        return True
    density=next(i for i in range(140,5,-1) if layout(i))
    print('Atlas',model,density,len(entries),flush=True)
    kit=ships/model.split('-')[0]/'v3'/model
    kit.mkdir(parents=True,exist_ok=True)
    plan=kit/'uv-regions.json'
    if '--reuse' in sys.argv and plan.exists():
        old=json.loads(plan.read_text())
        assert len(entries)==len(old)
        for e,b in zip(entries,old):
            assert all(e[k]==b[k] for k in ['x','y','w','h','idx','label'])
    else:
        tree=BVHTree.FromPolygons(verts,polys,all_triangles=True)
        for e in entries:
            if e['common'] or e['t'] in ('glass','core','bore'):continue
            o,n,u,v=[Vector(e[k]) for k in ('origin','n','u','v')]
            aw=math.ceil(e['w']/5)+1;ah=math.ceil(e['h']/5)+1
            dirs=[];basis=n.to_track_quat('Z','Y')
            for k in range(12):
                phi=2.399963*k;r=math.sqrt((k+.5)/12)
                dirs.append(basis@Vector((r*math.cos(phi),r*math.sin(phi),math.sqrt(1-r*r))))
            surface=BVHTree.FromPolygons(verts,[polys[j] for j in e['idx']],all_triangles=True)
            def shade(p):
                hit=surface.ray_cast(p+n*.43,-n,.86)[0]
                if hit is None:hit=surface.find_nearest(p)[0]
                p=hit+n*.01;oc=0
                for d in dirs:
                    _,_,idx,dist=tree.ray_cast(p,d,1.35)
                    if dist is not None and idx not in e['idx']:oc+=1-min(1,dist/1.35)**.6
                return round(255*(1-.83*oc/12))
            e['ao']=[[shade(o+u*(x/(aw-1))+v*(y/(ah-1))) for x in range(aw)] for y in range(ah)]
        plan.write_text(json.dumps(entries))
    return kit,mapping

def material(model,kit):
    coat=bpy.data.materials.new(model+' | flight armour');coat.use_nodes=True
    tree=coat.node_tree;shader=tree.nodes.get('Principled BSDF')
    def texture(name,linear=False):
        node=tree.nodes.new('ShaderNodeTexImage');node.image=bpy.data.images.load(str(kit/(name+'.png')))
        if linear:node.image.colorspace_settings.name='Non-Color'
        node.image.pack();return node.outputs['Color']
    tree.links.new(texture('albedo'),shader.inputs['Base Color'])
    normal=tree.nodes.new('ShaderNodeNormalMap')
    tree.links.new(texture('normal',True),normal.inputs['Color']);tree.links.new(normal.outputs['Normal'],shader.inputs['Normal'])
    sep=tree.nodes.new('ShaderNodeSeparateColor');tree.links.new(texture('orm',True),sep.inputs['Color'])
    for channel,target in [('Green','Roughness'),('Blue','Metallic')]:tree.links.new(sep.outputs[channel],shader.inputs[target])
    tree.links.new(texture('emission'),shader.inputs['Emission Color']);shader.inputs['Emission Strength'].default_value=2.25
    glass=coat.copy();glass.name='VR_Canopy_'+model
    return coat,glass

def export(model,objects):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(work/(model+'-raw.glb')),use_selection=True,
        export_apply=True,export_format='GLB',export_extras=True,export_tangents=True,export_image_format='AUTO',export_yup=True)

def build(ship):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    data=json.loads((work/(ship+'-delivery.json')).read_text())
    def obj(name,mesh=None,parent=None,loc=Vector()):
        o=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(o)
        o.parent=parent;o.location=loc
        if not mesh:o.empty_display_size=.06
        return o
    sockets={}
    for s in data['sockets']:
        pos=Vector(s['position']);name=s['name']
        o=sockets[name]=obj(name,loc=pos)
        o['flightPosition']=[-pos.x,pos.z,pos.y]
        if s.get('model'):
            o['normal']=[0,1,0];o['restDirection']=[0,0,-1];o['size']=s['size']
            o['width']=s['width']*data['scale'];o['model']=s['model']
            if s['model']=='reaver-dorsal':
                seat=pos;pivot=seat+(Vector(s['pivot'])-Vector(s['p']))*data['scale']
        else:o['direction_game']=[0,0,1 if name.endswith('_exhaust') else -1]
    for dorsal in ([False,True] if ship=='reaver' else [False]):
        model='reaver-dorsal' if dorsal else ship
        parts=[(i,p) for i,p in enumerate(data['parts']) if (p['group']!='hull')==dorsal and p['faces']]
        size=512 if dorsal else 1536
        kit,mapping=island_plan(model,parts,size)
        if '--uv' in sys.argv:continue
        if '--export-only' not in sys.argv:
            subprocess.run([os.environ.get('PAINT_PYTHON','/usr/local/bin/python3'),str(src/'paint.py'),model],cwd=root,check=True)
        coat,glass=material(model,kit)
        def assemble(name,chosen,offset=Vector(),parent=None,loc=Vector()):
            vertices=[];triangles=[];assignments=[]
            for i,p in chosen:
                index={}
                for tri,r in zip(p['faces'],p['regions']):
                    for j in tri:
                        if j not in index:
                            index[j]=len(vertices);vertices.append(Vector(p['v'][j])-offset)
                    triangles.append([index[j] for j in tri])
                    e,uv=mapping[i,r]
                    assignments.append((e,[uv[j] for j in tri]))
            mesh=bpy.data.meshes.new(name)
            mesh.from_pydata(vertices,[],triangles)
            assert not mesh.validate(),name
            mesh.update();mesh.uv_layers.new(name='Paint');mesh.materials.append(coat)
            for face,(e,uv) in zip(mesh.polygons,assignments):
                if e['t']=='glass':
                    if len(mesh.materials)==1:mesh.materials.append(glass)
                    face.material_index=1
                for li,(a,b) in zip(face.loop_indices,uv):
                    mesh.uv_layers.active.data[li].uv=((e['x']+.5+a*(e['w']-1))/size,1-(e['y']+.5+b*(e['h']-1))/size)
            return obj(name,mesh,parent,loc)
        if dorsal:
            rig=[]
            for name in ['base','yaw','pitch']:
                rig.append(assemble(name,[(i,p) for i,p in parts if p['group']==name],
                    seat if name=='base' else pivot,rig[-1] if rig else None,pivot-seat if name=='yaw' else Vector()))
            export(model,rig)
            rig[0].parent=sockets['mount_dorsal']
        else:
            body=assemble(ship+' armour',parts)
            export(ship,[body,*sockets.values()])
            if ship=='longshot':
                for key in ['cockpit','truss']:
                    detail=assemble(key,[(i,p) for i,p in parts if (i in data['capsule'] if key=='cockpit' else
                        p['name'].startswith(('Cage ','Truss ','Roof grille','Roof fin','Shoulder spool','Spool band')))])
                    export(ship+'-'+key,[detail])
                    bpy.data.objects.remove(detail,do_unlink=True)
    if '--uv' not in sys.argv:
        bpy.ops.wm.save_as_mainfile(filepath=str(ships/ship/(ship+'-v3.blend')),compress=True)
for ship in [s for s in sys.argv[sys.argv.index('--')+1:] if not s.startswith('-')] or ['jackal','maul','reaver','longshot']:
    build(ship)
