"""Frontier port refits in the original station source frame (Z up, arrivals from -Y)."""
import math
import random

import numpy as np
from mathutils import Vector
import station_builder as B
from station_builder import box, beam, lathe, ring, tube, pressure_building

TAU = math.tau


def remove(*prefixes):
    for part in list(B.parts):
        if part.name.startswith(prefixes):
            B.parts.remove(part)
            B.bpy.data.objects.remove(part, do_unlink=True)


def belt(name, x, y, z, r, width, height, finish, n=24):
    part = ring(name, r, width, z, height, finish, n)
    part.location.x, part.location.y = x, y
    return part


def side_plate(name, profile, planes, axis, finish):
    """Close a die-cut plate between a pair of X or Y planes."""
    vs = [(a, t, h) if axis == 'y' else (t, a, h)
          for t in planes for a, h in profile]
    n = len(profile)
    faces = [tuple(reversed(range(n))), tuple(range(n, 2*n))]
    faces += [(i, (i+1) % n, n+(i+1) % n, n+i) for i in range(n)]
    # In an X section (Y,Z) has +X normal. In a Y section (X,Z) points -Y.
    area = sum(a*d-b*c for (a,b),(c,d) in zip(profile,profile[1:]+profile[:1]))
    if (axis == 'y') == (area > 0):
        faces = [tuple(reversed(f)) for f in faces]
    return B.mesh(name, vs, faces, finish)


def finish_materials(palette):
    for key, color in palette.items():
        B.COLORS[key] = color
        m = B.M[key]
        m.diffuse_color = (*color, 1)
        p = m.node_tree.nodes.get('Principled BSDF')
        p.inputs['Base Color'].default_value = (*color, 1)
        for node in m.node_tree.nodes:
            if node.type == 'MIX_RGB':
                node.inputs[2].default_value = (*color, 1)
        if key in ('warm', 'cool'):
            p.inputs['Emission Color'].default_value = (*color,1)
            p.inputs['Emission Strength'].default_value = 1.6
        if key in ('metal', 'copper', 'glass'):
            p.inputs['Roughness'].default_value = .38 if key == 'glass' else .56


def plate_finish():
    """Staggered hull plates, stepped service hatches, latches and narrow recessed seals."""
    px = np.full((1024,1024,4), 1, dtype=np.float32)
    for j in range(8):
        for k in range(-1,5):
            x0, y = 256*k + (128 if j % 2 else 0), 128*j
            def coat(a,b,c,d,val):
                lo, hi = max(0,x0+a), min(1024,x0+c)
                if hi>lo:
                    px[y+b:y+d,lo:hi,:3]=val
            t = (.91,.95,.86,.93,.965)[(k+j*3)%5]
            coat(0,0,256,128,t)
            coat(0,0,256,3,.57);coat(0,0,3,128,.57)
            coat(3,3,256,5,.989);coat(3,3,5,128,.967)
            for a,b in [(12,11),(237,111)]:
                coat(a,b,a+7,b+4,.69)
            if (j+3*k)%7==0:
                coat(155,23,231,96,.73);coat(158,26,228,93,t*.92)
                coat(164,31,171,36,.63);coat(215,81,222,87,.63)
            if (2*j+k)%9==0:
                for b in range(86,111,5):
                    coat(28,b,87,b+2,.655)
    B.image.pixels.foreach_set(px.ravel())
    B.image.pack()
    # Use large panels on the structure and a finer finish on mechanical trim.
    for o in B.parts:
        if o.data.materials[0] in [B.M[k] for k in ('hull','armor','ochre','copper')]:
            if not o.get('station_panel_scale'):
                o['station_panel_scale'] = B.SOURCE_TO_WORLD * .92


def apron(r, edges):
    """Continuous flush rim, touchdown registration corners and embedded guidance lamps."""
    z = r['concourse']['touchdowns'][0][2]
    for x, y0, y1 in edges:
        box('Quayside dark inlaid service race',(x,(y0+y1)/2,z+.014),(.65,y1-y0,.034),'dark')
        for y in np.arange(y0+1, y1-1, 4):
            box('Recessed approach lamp',(x,y,z+.037),(.31,.93,.035),'cool')
    for x,y,_ in r['concourse']['touchdowns']:
        # Paired corner markings reserve clear wingspan around the real floor.
        for s in (-1,1):
            for t in (-1,1):
                xx, yy=x+s*3.7,y+t*3.55
                box('Landing pad painted corner',(xx-s*.63,yy,z+.035),(1.53,.25,.04),'ochre')
                box('Landing pad painted return',(xx,yy-t*.62,z+.032),(.25,1.48,.043),'ochre')


def cairn(r):
    finish_materials({'hull':(.14,.215,.225),'armor':(.42,.44,.39),'metal':(.205,.235,.235),
                      'ochre':(.87,.40,.055),'copper':(.36,.145,.07)})
    # Replace the pencil uprights and square header with a load-bearing travelling crane.
    remove('Salvage crane crossbeam','Crane guide rail','Hoist trolley','Tensioned hoist cable',
           'Suspended engine lifting frame','Crane foot brace')
    for s in (-1,1):
        x=s*22
        for y in (-3,7):
            box('Crane rail crawler bogie',(x,y,-9.8),(4,6,2.6),'metal',chamfer=.7)
            beam('Tapered gantry diagonal leg',(x,y,-9.45),(x-s*.85,2+(y-2)*.38,25),1.7,'ochre')
            for yy in (y-1.5,y+1.5):
                tube('Bogie axle cap',[(x-s*1.85,yy,-10),(x+s*2.15,yy,-10)],.74,'dark',12)
        box('Hoist bridge end carriage',(x,2,24.4),(3.9,6.6,4.5),'ochre',chamfer=.6)
    for y in (-.2,4.2):
        for z in (22.8,27.3):
            beam('Bridge crane box chord',(-22,y,z),(22,y,z),.86,'ochre')
        for i in range(10):
            a=-22+i*4.4
            low, high=(22.85,27.3) if i%2==0 else (27.3,22.85)
            beam('Warren hoist web',(a,y,low),(a+4.4,y,high),.45,'metal')
    for x in (-21,-11,0,11,21):
        beam('Bridge crane top cross tie',(x,-.2,27.35),(x,4.2,27.35),.51,'metal')
    for x in (3.1,8.8):
        box('Wire rope trolley drive',(x,2,24.1),(2.6,6.5,3.2),'metal',chamfer=.55)
        tube('Lifting drum',[(x,-.55,22.9),(x,4.55,22.9)],1.1,'dark',16)
        for y in (.1,3.9):
            tube('Rigging fall',[(x,y,23),(x,y,7.9)],.125,'metal')
    box('Gantry load spreader',(6,2,8),(9,5.5,1.1),'ochre',chamfer=.4)
    # A dismantled axial engine suspended below the spreader.
    tube('Salvaged induction barrel',[(2.9,2,4.25),(9.4,2,4.25)],2.15,'metal',16)
    for x in (3.1,4.6,8.2,9.4):
        tube('Induction housing flange',[(x-.18,2,4.25),(x+.18,2,4.25)],2.55,'copper',16)
    for x in (3.7,8.5):
        for s in (-1,1):
            beam('Engine lifting sling',(x,2+s*2.1,7.75),(x,2+s*1.8,4),.27,'dark')
    pressure_building('Crane driver glazed cab',[(16.1,-20,-1.4,4.7,4.8),(17.1,-20,-1.8,6,5.5),(21.4,-20,-1.8,6,5.5),(22.8,-20,-.9,6.2,4.9)],'ochre',.65)
    box('Crane front viewing panel',(-20,-4.56,19.5),(4.35,.17,1.8),'glass')
    for yy in (-11,1,13):
        side_plate('Sawtooth workshop roof light',[(yy-4,18.55),(yy+4,18.55),(yy+4,21.8),(yy+2.8,21.8)],(-27.8,-16.3),'x','armor')
        box('Workshop north-light glazing',(-22,yy+4.03,20),(10.2,.2,1.7),'glass')
    # Landing canopy edge exposes the bracketed rail rather than a slab.
    box('Apron canopy head beam',(-3,-19.9,5.3),(35.2,1,2.15),'metal',chamfer=.3)
    for x in (-16,-9,-2,5,12):
        box('Canopy tool-light visor',(x,-20.4,5.35),(3.7,.5,.8),'ochre',chamfer=.2)
        box('Canopy task light',(x,-20.67,5.25),(2,.12,.23),'warm')
    apron(r,[(-27,-27,-14),(26,-28,-7)])
    return 'A salvaged freighter keel carries a travelling lattice crane, a suspended drive barrel and a sawtooth-roof machine shop above its sheltered repair apron.'


def torchwell(r):
    finish_materials({'hull':(.215,.13,.10),'armor':(.53,.49,.40),'copper':(.385,.12,.066),
                      'ochre':(.83,.325,.056),'metal':(.235,.245,.23)})
    # A retired well pump now drives the depot's transfer line; working joints are visible.
    px,py=6.2,4.8
    box('Transfer pump common engine bed',(px,py,-8.65),(28,7,2.8),'metal',chamfer=.9)
    for y in (py-2.1,py+2.1):
        for a in (-1,1):
            beam('Walking beam A-frame',(px+a*4.2,y,-7.35),(px,y,10.2),1.2,'copper')
        beam('Pump A-frame tie',(px-2.6,y,-.3),(px+2.6,y,-.3),.65,'armor')
        beam('Pump walking beam',(px-10.1,y,11.4),(px+10.3,y,8.8),1.25,'ochre')
    for x,z in [(px-9.6,11.5),(px,10.1),(px+8.4,9.05)]:
        tube('Pump cross shaft',[(x,py-2.9,z),(x,py+2.9,z)],1.05,'metal',16)
    side_plate('Horsehead curved polished rod carrier',[(px-9,12.3),(px-11.2,13),(px-13,10.5),(px-13.65,6.7),(px-13.2,4.4),(px-11.4,5.8),(px-10.1,9)],(py-2.6,py+2.6),'y','copper')
    for dy in (-1.3,1.3):
        tube('Horsehead wire bridle',[(px-13.25,py+dy,5.8),(px-13.25,py+dy,-3)],.19,'metal')
    box('Stuffing box bridle crosshead',(px-13.25,py,-3.1),(1.1,3.25,.9),'ochre')
    tube('Wellhead pump rod',[(px-13.25,py,-8.4),(px-13.25,py,-3.4)],.46,'armor')
    box('Positive-displacement pump gearbox',(px+8.2,py,-4.9),(5.8,4.5,5.5),'hull',chamfer=.7)
    for side in (-1,1):
        yy=py+side*2.4
        tube('Pump flywheel',[(px+8.3,yy-.40,-3.3),(px+8.3,yy+.4,-3.3)],3.05,'copper',24)
        beam('Crank connecting rod',(px+9.7,yy,-1.05),(px+8.55,yy,9),.7,'metal')
    for x,y,h in [(-24,12,20),(-16,22,35),(-7,28,25)]:
        top=-10+h
        lathe('Reservoir pressed weather dome',[(top-.7,4.48),(top+.6,4.28),(top+1.7,3.35),(top+2.45,2),(top+2.6,.7)],'armor',24,(x,y))
        belt('Reservoir insulated jacket',x,y,top-5.7,4.55,.40,3.8,'armor')
        for dz in (-8,-3.55):
            belt('Tank painted hoop',x,y,top+dz,4.58,.46,.52,'ochre')
        lathe('Tank breather hatch',[(top+2.5,.85),(top+3.2,1),(top+3.55,.7)],'metal',16,(x,y))
    # Twin loading manifolds along the apron edges; both fold away from landing lanes.
    for s in (-1,1):
        x=s*26
        for y in (-13,-1):
            lathe('Loading pier pressure socket',[(-10.1,2.35),(-9.3,2.35),(-8.6,1.4),(-6.9,1.4)],'metal',12,(x,y))
        tube('Folding articulated loading arm',[(x,-13,-7.1),(x,-13,-2),(x,-6,.5),(x,-1,-3.7),(x,-1,-7.1)],.58,'ochre')
        for y,z in [(-13,-2),(-6,.5),(-1,-3.7)]:
            tube('Loading boom hinge',[(x-.9,y,z),(x+.9,y,z)],.88,'metal',12)
    apron(r,[(-29,-28,-4),(29,-28,-4)])
    return 'A frontier pumping station reuses a walking-beam oil pump to feed its domed reservoir battery and loading arms. Bulk propellant spheres hang below the open service apron.'

def blackglass_cliff():
    """An irregular, closed face with two vaulted caves cut deep into the basalt."""
    rng=random.Random(41317)
    cols=31
    # The mouth ends on columns 7 and 23; its crown falls towards both jambs.
    xs=[(i-15)*2.42 for i in range(cols)]
    jitter=[rng.uniform(-.63,.63) for _ in xs]
    levels=[]
    for i,x in enumerate(xs):
        u=(i-15)/8
        arch=math.sqrt(max(0,1-min(1,abs(u))**2))
        folds=math.sin(i*1.2)+.5*math.sin(i*2.87)
        levels.append([-28+2.1*folds,-18+1.4*folds,-10+1.3*folds,-3+folds,
                       1.72,4.7+7.5*arch+.6*folds,14.1+.58*folds,15.8,
                       19.6+7.6*arch+.56*folds,31.1+1.7*folds,
                       38.7+3.1*math.sin(i*.32)+2.7*folds])
    vs=[];fs=[]
    for j in range(11):
        for i,x in enumerate(xs):
            z=levels[i][j]
            # Basalt varies in depth and width, including at the open cave rims.
            taper=1-.115*max(0,(z-25)/17)-.09*max(0,(-z-15)/13)
            dx=x*taper+jitter[i]+1.0*math.sin(j*.75+i*.6)
            y=-2.2+2.5*math.sin(i*.45+j*.67)+1.7*math.cos(i*1.54-j*.6)
            if j==10:y+=2.1
            if abs(i-15)>8:y-=1.5*math.sin(i*.8+j)**2+1.5
            vs.append((dx,y,z))
    idx=lambda i,j:j*cols+i
    def strip(a,b,c,d,parity):
        fs.extend([(a,b,c),(a,c,d)] if parity else [(a,b,d),(b,c,d)])
    for j in range(10):
        for i in range(cols-1):
            if j in (4,7) and 7<=i<23:continue
            strip(idx(i,j),idx(i+1,j),idx(i+1,j+1),idx(i,j+1),(i+j)%2)
    rim=([idx(i,0) for i in range(cols)]+[idx(cols-1,j) for j in range(1,11)]
        +[idx(i,10) for i in reversed(range(cols-1))]+[idx(0,j) for j in reversed(range(1,10))])
    previous=rim
    for depth,scale in [(12,1.03),(22,.87),(28,.67)]:
        nxt=[]
        for k,v in enumerate(rim):
            x,y,z=vs[v];nxt.append(len(vs))
            vs.append((x*scale+.8*math.sin(k*1.37+depth),depth+1.35*math.sin(k*.8+depth),
                       (z-5)*scale+5+1.4*math.cos(k*1.6-depth)))
        for i in range(len(rim)):
            t=(i+1)%len(rim);strip(previous[t],previous[i],nxt[i],nxt[t],i%2)
        previous=nxt
    center=len(vs);vs.append((0,29,7))
    fs.extend((previous[(i+1)%len(rim)],previous[i],center) for i in range(len(rim)))
    for low in (4,7):
        rim=[idx(i,low) for i in range(7,24)]+[idx(i,low+1) for i in range(23,6,-1)]
        previous=rim
        for depth in (4,12.9):
            nxt=[]
            for k,v in enumerate(rim):
                x,y,z=vs[v]
                nxt.append(len(vs))
                vs.append((x*(1.01 if depth==4 else 1.07),depth+.5*math.sin(k),z+(.34 if k<17 else .9)))
            for i in range(len(rim)):
                t=(i+1)%len(rim);strip(previous[i],previous[t],nxt[t],nxt[i],i%2)
            previous=nxt
        for i in range(16):
            strip(previous[i],previous[i+1],previous[-2-i],previous[-1-i],i%2)
    B.mesh('Moon rock cliff with excavated galleries',vs,fs,'rock')


def blackglass(r):
    finish_materials({'rock':(.148,.164,.174),'hull':(.11,.135,.145),'armor':(.49,.47,.40),
                      'metal':(.222,.215,.20),'copper':(.40,.132,.071),'ochre':(.72,.335,.095),
                      'warm':(1,.48,.155)})
    remove('Moon rock cliff with excavated galleries','Cave mouth broken rock cheek',
           'Cave gallery warm ceiling','Upper cave trading canopy','Trading canopy rock stay',
           'Cave gallery rock pier','Warm tavern canopy')
    blackglass_cliff()
    rock_buttresses()
    for o in B.parts:
        if o.name.startswith('Cave gallery slab'):
            # Retract the old broad straight balcony into the actual excavated mouth.
            for v in o.data.vertices:
                v.co.y=max(v.co.y,-2.9)
        if o.name == 'Cliff landing terrace':
            o.data.materials[0]=B.M['hull']
        if o.name.startswith('Concourse guard') or o.name.startswith('Deck railing') or o.name.startswith('Continuous deck'):
            if min(v.co.y for v in o.data.vertices)>-5.55 and max(v.co.y for v in o.data.vertices)<-4.45:
                o.location.y+=2.25
    # Sacrificial rock trays and anchor plates tie the outer docking edge into the cliff.
    for x in (-21,-13,13,21):
        box('Quay cantilever socket',(x,-21,-13.85),(3.4,9,2.7),'hull',chamfer=.55)
        beam('Cliff freight deck compression strut',(x,-25,-14),(x*.94,2,-24),1.25,'metal')
    for level in (2,16):
        for x in (-15,-5,5,15):
            box('Tavern amber transom',(x,8.38,level+3.57),(5.35,.38,.67),'warm')
            box('Market counter front fascias',(x,5.31,level+1.05),(4.14,.24,1.34),'hull',chamfer=.15)
            box('Market counter shaded footlight',(x,5.14,level+.88),(2.95,.14,.30),'warm')
            box('Market counter top',(x,6,level+1.68),(4.42,1.68,.27),'ochre',chamfer=.15)
            for dx in (-2,-.65,.7,2):
                box('Tavern transom stone mullion',(x+dx,8.13,level+3.55),(.19,.29,.86),'copper')
            # Pitched fabric awnings have exposed ribs and a drooping hem.
            profile=[(1.25,level+3.74),(3.8,level+4.4),(7.8,level+6.2),
                     (8.3,level+6.2),(8.3,level+5.96),(1.25,level+3.43)]
            side_plate('Recessed market awning',profile,(x-3.8,x+3.8),'x',
                       'ochre' if (x+level)%3 else 'copper')
            for dx in (-3.65,3.65):
                beam('Market awning wall stay',(x+dx,2,level+3.65),(x+dx,8.35,level+.4),.22,'metal')
            box('Tavern hooded threshold lamp',(x,1.65,level+3.62),(3.6,.37,.30),'warm')
    # A freight elevator cantilevers off the right jamb and serves both cave floors.
    for y in (-7.4,-4.4):
        for x in (21.1,24.3):
            beam('Rock lift vertical guide',(x,y,-12.5),(x,y,25.7),.44,'metal')
        for z in range(-11,25,5):
            beam('Rock lift diagonal brace',(21.1,y,z),(24.3,y,z+5),.25,'copper')
    box('Freight lift motor head',(22.7,-5.9,25.2),(4.1,4.1,1.8),'hull',chamfer=.4)
    for z in (2,16):
        box('Lift landing and wall socket',(21.4,-2.05,z-.1),(7.6,11.0,1),'metal',chamfer=.55)
        beam('Gallery landing rock pin',(22.6,-7.3,z-.35),(23.7,3.7,z-4.1),.64,'metal')
    apron(r,[(-22,-28,-12),(22,-28,-12)])
    return 'A basalt escarpment encloses two irregular vaulted market caves, amber shopfronts and recessed fabric awnings. A freight lift connects the inhabited rock face to the cantilevered moon dock.'


def rock_finish():
    """Keep a continuous rock finish and manufactured plates in the single packed atlas."""
    import json
    px=np.empty((1024,1024,4),dtype=np.float32)
    B.image.pixels.foreach_get(px.ravel())
    y,x=np.mgrid[0:1024,0:512];rng=np.random.default_rng(53)
    def field(step):
        grid=rng.uniform(-1,1,(1024//step+2,512//step+2))
        i,j=x//step,y//step
        u=(x%step)/step; v=(y%step)/step
        u=u*u*(3-2*u);v=v*v*(3-2*v)
        return (grid[j,i]*(1-u)+grid[j,i+1]*u)*(1-v)+(grid[j+1,i]*(1-u)+grid[j+1,i+1]*u)*v
    warp=field(64)
    veins=(.5+.5*np.cos(y*.084+x*.028+2.6*warp+field(24)))**16
    tone=np.clip(.77+.15*warp+.104*field(28)+.078*field(9)+.052*field(3)-.165*veins,.30,1)
    px[:,512:,:3]=tone[:,:,None]
    B.image.pixels.foreach_set(px.ravel());B.image.pack()
    material=B.M['rock'];p=material.node_tree.nodes.get('Principled BSDF')
    t=material.node_tree.nodes.new('ShaderNodeTexImage');t.image=B.image
    mix=material.node_tree.nodes.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY'
    mix.inputs[0].default_value=1;mix.inputs[2].default_value=(*B.COLORS['rock'],1)
    material.node_tree.links.new(t.outputs['Color'],mix.inputs[1]);material.node_tree.links.new(mix.outputs[0],p.inputs['Base Color'])
    for o in B.parts:
        key=o.data.materials[0]
        if key==material:
            # Bound each triangle's patch in the same world projection. Contacts and
            # adjacent triangles then share strata instead of restarting the texture.
            cells=[]
            for f in o.data.polygons:
                major=max(range(3),key=lambda k:abs(f.normal[k]))
                axes=[k for k in range(3) if k!=major]
                points=[o.matrix_world@o.data.vertices[i].co for i in f.vertices]
                ranges=[(-48,48),(-35,45),(-46,48)]
                lo,hi=(ranges[k] for k in axes)
                u=[.506+.485*(pt[axes[0]]-lo[0])/(lo[1]-lo[0]) for pt in points]
                v=[.009+.982*(pt[axes[1]]-hi[0])/(hi[1]-hi[0]) for pt in points]
                cells.append([min(u),min(v),max(u),max(v)])
            o['station_atlas_cells']=json.dumps(cells)
        elif key in [B.M[k] for k in ('armor','hull','ochre','copper')]:
            o['station_atlas_cells']=json.dumps([[.006,.015,.492,.986],[.024,.265,.485,.732]])


def cinder(r):
    finish_materials({'hull':(.145,.166,.174),'armor':(.42,.40,.34),'metal':(.21,.245,.245),
                      'copper':(.34,.12,.062),'ochre':(.73,.285,.078),'warm':(1,.28,.046)})
    remove('Tower top heat exchanger','Refinery enclosed furnace recess','Contained furnace process glow')
    # Give each column a distinct job, with thick refractory jackets and real annular outlets.
    for x,y,top,upper,lining in [(-18,-4,43,34,'metal'),(0,21,62,44,'hull'),(20,10,32,23,'metal')]:
        if top==62:
            for o in B.parts:
                if o.name.startswith('Ore fractionation tower'):
                    for v in o.data.vertices:
                        if v.co.z>60:v.co.z-=2.3
            top-=2.3
        lathe('Kiln shoulder',[ (upper-3,9.25),(upper,10.65),(upper+2.5,10.4),(upper+5,8.65) ],lining,16,(x,y))
        for i in range(8):
            angle=i*TAU/8
            xx,yy=x+9.17*math.cos(angle),y+9.17*math.sin(angle)
            box('Refractory segmented jacket stave',(xx,yy,upper-6),(.95,4.75,11.2),'armor' if i%3 else 'hull',
                yaw=angle,chamfer=.4)
            box('Refractory stave strap',(xx,yy,upper-6), (1.05,4.97,.65),'ochre',yaw=angle)
        # Recess the dark outlet inside a raised rolled steel lip.
        lathe('Flue adapter cone',[(top-.35,5.95),(top+.28,5.8),(top+.8,4.85)],'metal',24,(x,y))
        belt('Kiln raised annular flue',x,y,top+1.18,4.45,.78,1.25,'hull')
        lathe('Carbon flue throat',[(top+.70,4.11),(top+.82,4.11)],'dark',24,(x,y))
        for a in (0,math.pi):
            xx=x+6.9*math.cos(a)
            tube('Kiln bypass hot main',[(xx,y-5.5,upper-11),(xx,y-8.8,upper-10),
                (xx,y-8.8,upper+1),(x+4*math.cos(a),y-5,upper+5)],.64,'copper',10)
    # A sloping, enclosed ore charger actually meets the upper and lower process stages.
    a,b=(-16,-1,11),(-1.5,20,40)
    for dx in (-2,2):
        beam('Enclosed inclined skip hoist spar',(a[0]+dx,a[1],a[2]),(b[0]+dx,b[1],b[2]),1.12,'hull')
    beam('Skip belt and weather cover',a,b,3.9,'armor')
    start,end=Vector(a),Vector(b)
    for i in range(1,8):
        p=start.lerp(end,i/8)
        beam('Skip hoist frame',p+Vector((-2,0,0)),p+Vector((2,0,0)),.57,'metal')
    # Slag tap and casting floor face the arrival apron.
    side_plate('Furnace tap hood',[(-19,-16),(-19,-4),(-15,-1),(-10,1),(-10,-17)],(-22.5,-13.5),'x','hull')
    box('Open refractory tap',(-18,-19.14,-10.5),(6,.75,6.1),'dark',chamfer=.3)
    box('Refractory furnace fire',(-18,-19.52,-10.6),(4.7,.20,4.25),'warm')
    for x in (-19.7,-18,-16.3):
        beam('Furnace fire grate',(x,-19.70,-13),(x,-19.70,-8.15),.46,'metal')
    for x in (-21.3,-14.7):
        beam('Furnace hood outer cheek',(x,-19.15,-14.1),(x,-19.15,-6.5),.77,'copper')
    for y in (6,18):
        # Main gas-pipe returns follow the rocky side of the complex.
        tube('Kiln collector return',[(20,y,5),(31,y,5),(34,y,2),(34,y,-12),(28,y,-16),(26,y,-18)],1.15,'copper',12)
        for z in (-8,0):
            belt('Collector return flange',34,y,z,1.2,.45,.55,'metal',12)
    pressure_building('Freight intake sloping monitor',[(2.65,19,-10,17.4,18),(5.4,19,-9.5,17.4,17),(9.5,19,-7.5,12,10)],'hull',1.7)
    box('Freight office clerestory',(19,-18.15,4.18),(11,.48,1.5),'glass')
    box('Freight roof loading visor',(19,-19.7,2.97),(18,4.4,.9),'armor',chamfer=.7)
    for x in (11.6,26.4):
        beam('Freight front corner yielding bracket',(x,-22.2,-2.7),(x,-21.1,2.64),.93,'metal')
    apron(r,[(-27,-28,-21),(28,-29,-22)])
    return 'Three jacketed reduction towers are linked by a covered inclined skip hoist and gas collectors. The glowing slag tap and hooded freight intake face the open ore dock.'


def shepherd(r):
    finish_materials({'hull':(.16,.23,.265),'armor':(.63,.59,.48),'ochre':(.82,.375,.072),
                      'metal':(.235,.265,.29),'copper':(.35,.20,.095),'cool':(.35,.815,1)})
    remove('Primary deep-space reflector','Reflector supported outrigger','Navigation mast',
           'Navigation beacon','Antenna crossbar','Antenna seated pedestal')
    cx,cy=-10,8
    # The lantern is an optical instrument with a louvred Fresnel drum behind a cap.
    lathe('Lantern corbel',[(48,3.9),(51,5.15),(53,6.5),(54.35,6.5)],'armor',32,(cx,cy))
    lathe('Lantern enclosed lens',[(54.15,4.45),(55,5.2),(59.5,5.2),(60.5,4.7)],'cool',32,(cx,cy))
    for z in (55.4,56.6,57.8,59):
        belt('Fresnel annular lens division',cx,cy,z,5.19,.19,.22,'glass',32)
    for i in range(8):
        a=i*TAU/8; x,y=cx+5.75*math.cos(a),cy+5.75*math.sin(a)
        beam('Lantern bronze cage mullion',(x,y,54),(x,y,61.4),.44,'copper')
    lathe('Lighthouse weather cap',[(60.75,6.15),(61.45,6.25),(62,5.8),(64.4,2.2),(64.8,1)],'hull',32,(cx,cy))
    lathe('Lighthouse lightning finial',[(64.5,1.15),(65.5,.78),(69.1,.26),(71,.12)],'metal',12,(cx,cy))
    # An offset steerable parabolic dish; the two axes meet in the feed pedestal.
    base=Vector((13,8.3,24.6));axis=Vector((.42,-.67,.61)).normalized()
    rot=Vector((0,0,1)).rotation_difference(axis)
    def dishp(x,y,z):
        return base+rot@Vector((x,y,z))
    beam('Massive azimuth bearing arm',(cx,cy,17.6),(13,8.3,19.9),3.15,'hull')
    for s in (-1,1):
        beam('Reflector arm lower compression strut',(cx,cy+s*2.25,7),(13,8.3+s*2.25,19.9),1.2,'metal')
    lathe('Dish azimuth turntable',[(19.2,3.1),(20.3,3.4),(21.4,2.85)],'metal',24,(13,8.3))
    for dx in (-2,2):
        beam('Antenna elevation fork',(13+dx,8.3,20.8),base+Vector((dx,0,0)),1.25,'ochre')
    rr=14
    profile=[(.30,0),(.58,.10),(.78,.19),(1,.33)]
    n=32;vs=[dishp(0,0,-.08)]
    for rad,height in profile:
        vs.extend(dishp(rr*rad*math.cos(i*TAU/n),rr*rad*math.sin(i*TAU/n),rr*height) for i in range(n))
    # Roll over the front lip, then return down the back to the bearing.
    for rad,height in [(1,.30),(.77,.13),(.42,-.025),(.15,-.09)]:
        vs.extend(dishp(rr*rad*math.cos(i*TAU/n),rr*rad*math.sin(i*TAU/n),rr*height) for i in range(n))
    fs=[(0,1+i,1+(i+1)%n) for i in range(n)]
    for j in range(7):
        fs.extend((1+j*n+i,1+(j+1)*n+i,1+(j+1)*n+(i+1)%n,1+j*n+(i+1)%n) for i in range(n))
    fs.append(tuple(reversed(range(1+7*n,1+8*n))))
    B.mesh('Shepherd parabolic tracking reflector',vs,fs,'armor')
    for i in range(12):
        a=TAU*i/12
        def p(rad,height):
            return dishp(rr*rad*math.cos(a),rr*rad*math.sin(a),rr*height)
        beam('Reflector rear radial spar',p(.14,-.10),p(.64,.047),.32,'metal')
        beam('Reflector rear radial outer spar',p(.64,.047),p(.98,.30),.28,'metal')
        if i%4==0:
            beam('Reflector focal feed tripod',p(.92,.285),dishp(0,0,rr*.73),.26,'metal')
    tube('Reflector focal receiver',[dishp(0,0,rr*.66),dishp(0,0,rr*.77)],.7,'ochre',12)
    # Cable chain and flared waveguides rise along the tower's lee quadrant.
    for j in range(3):
        a=2.6+j*.35;x=math.cos(a);y=math.sin(a)
        foot=(cx+x*13,cy+y*13,-14.1);shoulder=(cx+x*9.1,cy+y*9.1,23)
        beam('Tower waveguide buttress',foot,shoulder,1.18,'armor')
        tube('Protected vertical RF feeder',[foot,(cx+x*13,cy+y*13,-8),shoulder,(cx+x*7.75,cy+y*7.75,29.1)],.33,'copper')
    # Closed service building roof carries a compact finned signal cabinet.
    pressure_building('Relay receiver weather housing',[(-2.2,13,9,12,18),(.25,13,9,12,17),(2.7,13,10.5,9,12)],'armor',1)
    for yy in (6,8,10,12,14):
        box('Receiver tuned fin',(13,yy,3),(7,.64,1.05),'metal',chamfer=.23)
    apron(r,[(-19,-21,-12),(19,-21,-12)])
    return 'A caged Fresnel lantern crowns the inhabited navigation tower. A fork-mounted, steerable deep-space dish and its waveguides sit above the remote service deck.'




def plate_hull(name, sections, finish):
    # Each section is a polygon in the same order. Concave front bays stay open.
    vs = [(x,y,z) for z,outline in sections for x,y in outline]
    n = len(sections[0][1])
    faces = [tuple(reversed(range(n))),tuple(range(len(vs)-n,len(vs)))]
    for j in range(len(sections)-1):
        for i in range(n):
            k=(i+1)%n
            faces.append((j*n+i,j*n+k,(j+1)*n+k,(j+1)*n+i))
    return B.mesh(name,vs,faces,finish)


def cargo_bow(station_id):
    cairn_port=station_id=='cairn'
    if cairn_port:
        remove('Salvage yard load deck tapered pressure hull')
        z=-11
        # A reclaimed forebody with two cut-away scrap receiving slips forward
        # of the landing circles. No plate/crossmember spans either slip.
        half=[(0,-31.6),(12.2,-31.6),(14.8,-29.8),(15.9,-25.6),
              (20.7,-25.6),(22.1,-29.9),(25.1,-29.9),(29.5,-24.6),
              (29.5,24.8),(24.5,31.5),(0,31.5)]
        lowers=[(-32,.22,.42,2,4),(-28,.57,.66,1,6),(-21,.76,.76,0,3),
                (-17,.88,.81,0,2),(-14.2,.86,.82,0,2),(-13,.95,.93,0,.2),
                (-12.35,1,1,0,0),(-11,1,1,0,0)]
    else:
        remove('Broad exposed fuel apron tapered pressure hull')
        z=-10
        # Two broad bunkering prongs flank a recessed central bow, clear of
        # both forward traffic pads and the center pump apron.
        half=[(0,-26.6),(7,-26.6),(11,-29),(13.8,-32),(21,-32),
              (23.5,-29.5),(24.8,-25.8),(30,-25.8),(32.5,-22),
              (32.5,20.5),(29,24.5),(0,24.5)]
        lowers=[(-29,.26,.31,0,0),(-25,.55,.60,0,1),(-19,.80,.73,0,1),
                (-15.5,.86,.79,0,.5),(-13,.86,.81,0,1),(-12.2,.94,.95,0,0),
                (-11.3,1,1,0,0),(-10,1,1,0,0)]
    outline=half+[(-x,y) for x,y in reversed(half[1:-1])]
    sections=[(h,[(x*sx+dx,y*sy+dy) for x,y in outline]) for h,sx,sy,dx,dy in lowers]
    plate_hull('Freighter double bottom and salvage slip coamings' if cairn_port else 'Bifurcated fuel transfer quay',sections,'hull')
    # A continuous narrow metal rub rail describes the notched silhouette.
    for (x0,y0),(x1,y1) in zip(outline,outline[1:]+outline[:1]):
        beam('Quayside narrow rubbing strake',(x0,y0,z-.77),(x1,y1,z-.77),.35,'metal')
    if cairn_port:
        for s in (-1,1):
            x=s*18.4
            # Sloping rollers feed loose salvage into recessed handling bays.
            box('Scrap receiving bay header',(x,-25.85,-12.26),(5.3,1.3,1.6),'ochre',chamfer=.35)
            box('Recessed receiving bay lining',(x,-21.15,-15.9),(5.8,2.8,5.85),'dark',chamfer=.35)
            for xx in (x-2.6,x+2.6):
                beam('Salvage slip cantilever cheek',(xx,-25.5,-11.8),(xx,-21.6,-18.7),.7,'armor')
            for i in range(4):
                y=-21.7-i*.98;h=-18.0+i*1.23
                tube('Inclined salvage handling roller',[(x-2.63,y,h),(x+2.63,y,h)],.42,'metal',12)
        # The crew bow beneath the pad gets a protected continuous viewing band.
        for x in (-7.4,0,7.4):
            box('Bow workshop pressure blister',(x,-25.55,-16.8),(7.1,5.5,5.1),'armor',chamfer=.8)
            box('Bow workshop glazing recess',(x,-28.31,-16.45),(5.55,.23,1.3),'glass')
            for dx in (-1.5,1.5):
                box('Bow gallery pressure divider',(x+dx,-28.48,-16.45),(.28,.4,1.4),'metal')
    else:
        for s in (-1,1):
            x=s*17.6
            # The two bunkering sockets seat directly under the tapered pier noses.
            box('Fuel quay connection house',(x,-25.55,-14.7),(8.4,9.6,7.4),'hull',chamfer=1.15)
            tube('Bunkering socket body',[(x,-29.0,-15.2),(x,-31.2,-15.2)],2.55,'metal',16)
            # The black inset is recessed into a flanged rim, with a central poppet.
            for y,r,thick,mat in [(-31.12,2.50,.70,'ochre'),(-31.55,2.25,.46,'armor')]:
                o=ring('Fuel coupling pressure flange',r,thick,0,.78,mat,20)
                o.rotation_euler.x=math.pi/2;o.location=(x,y,-15.2)
            tube('Socket recessed plug',[(x,-31.16,-15.2),(x,-31.30,-15.2)],1.93,'dark',20)
            tube('Central fuel valve poppet',[(x,-31.25,-15.2),(x,-31.55,-15.2)],.79,'copper',16)
            beam('Bunkering socket diagonal saddle',(x,-27.7,-17),(x,-15.8,-24.2),1.35,'metal')
        for x in (-6,0,6):
            box('Bunkering service grill casing',(x,-21.9,-14.8),(5.2,4.1,3.0),'dark',chamfer=.4)
            for h in (-15.5,-14.8,-14.1):
                box('Quay heat exchanger louvre',(x,-24,h),(4.5,.43,.26),'metal')


def rock_buttresses():
    # Eroded shelves step down from the rock face to the terrace anchors and
    # break the rectangular outline where the cliff emerges from its host moon.
    rng=random.Random(8163)
    for x,y,z,rx,ry,h,angle in [
        (-26,4,9,12,8,21,.3),(29,4,5,11,10,24,-.6),
        (-26,7,-13,15,12,19,-.45),(28,8,-15,13,13,20,.5),
        (-17,17,29,16,9,12,-.25),(11,14,31,17,10,12,.4),
        (-21,17,-25,15,9,15,-.9),(17,23,-23,17,12,17,.5)]:
        n=13;verts=[];faces=[]
        direction=[TAU*i/n+rng.uniform(-.085,.085) for i in range(n)]
        weights=[rng.uniform(.81,1.13) for _ in range(n)]
        for t,scale,shift in [(-1,.36,-.31),(-.71,.81,-.22),(-.26,1,-.08),
                               (.22,.98,.03),(.53,.82,.15),(.83,.57,.22),(1,.18,.32)]:
            for i,a in enumerate(direction):
                rr=weights[i]*scale*rng.uniform(.93,1.07)
                xx=rx*(rr*math.cos(a)+shift)
                yy=ry*rr*math.sin(a)
                verts.append((x+xx*math.cos(angle)-yy*math.sin(angle),
                              y+xx*math.sin(angle)+yy*math.cos(angle),
                              z+h*(t+rng.uniform(-.046,.046))))
        faces.append(tuple(reversed(range(n))))
        for j in range(6):
            for i in range(n):
                k=(i+1)%n;l=j*n;u=(j+1)*n
                faces.extend(((l+i,l+k,u+k),(l+i,u+k,u+i)))
        faces.append(tuple(range(6*n,7*n)))
        B.mesh('Layered basalt buttress',verts,faces,'rock')


REFITS = {'torchwell':torchwell, 'cairn':cairn, 'blackglass':blackglass,
          'cinder':cinder, 'shepherd':shepherd}


def apply(station_id, metadata):
    count = len(B.parts)
    description = REFITS[station_id](metadata)
    if station_id in ("cairn", "torchwell"):
        cargo_bow(station_id)
    plate_finish()
    if station_id == "blackglass":
        rock_finish()
    metadata['architecture'].update(revision='frontier-refit-v2', silhouette=description)
    metadata['architecture']['silhouettePartsAdded'] += len(B.parts) - count
    B.bpy.context.view_layer.update()
    radius = max((o.matrix_world@v.co).length for o in B.parts for v in o.data.vertices)
    assert radius <= metadata['architecture']['originalRadius'] + .000001, (station_id,radius)
    return description
