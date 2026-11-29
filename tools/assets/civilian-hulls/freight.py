"""Blender source for Voidrunner's three civilian freight hulls.

python3 tools/assets/civilian-hulls/freight_paint.py
blender -b --python-exit-code 1 -P tools/assets/civilian-hulls/freight.py -- aegir portunus ran
Append --render to inspect the exported meshes under studio lighting.
"""
from pathlib import Path
import json, math, struct, sys
import bpy
import bmesh
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
from math import pi, cos, sin

ROOT=Path(__file__).resolve().parents[3]
YARD=ROOT/'authoring/models/aegir/yard'
OUT=ROOT/'output/civilian-hulls/freight'
OUT.mkdir(parents=True,exist_ok=True)
RECT=json.loads((YARD/'regions.json').read_text())
PAGE_HEIGHT=928
AXIAL=(0,1,0)
UP=(0,0,1)
sockets=[]
group=None
mat=None

def label(name):
    global group
    group=bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(group)

def native(p):
    return Vector((-p[0],p[1],p[2]))

def surface(name,vertices,faces,tiles,wrapped=None,smooth=False):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata([native(v) for v in vertices],[],faces)
    mesh.update()
    uv=mesh.uv_layers.new(name='Merchant yard')
    projected_normals={}
    for face,tile in zip(mesh.polygons,tiles):
        ids=list(face.vertices); points=[Vector(vertices[i]) for i in ids]
        if wrapped and face.index in wrapped:
            coords=wrapped[face.index]
        else:
            normal=(points[1]-points[0]).cross(points[2]-points[0]).normalized()
            if abs(normal.z)<=.78:projected_normals[face.index]=normal
            # Put "up" along the deck centreline on roofs and along world height on walls.
            if abs(normal.z)>.78:
                coords=[(v.x, v.y) for v in points]
            elif abs(normal.x)>.76:
                coords=[(v.y*(-1 if normal.x>0 else 1),v.z) for v in points]
            else:
                tangent=Vector((normal.y,-normal.x,0)).normalized()
                coords=[(v.dot(tangent),v.z) for v in points]
            ux,uy=zip(*coords);sx=max(ux)-min(ux);sy=max(uy)-min(uy)
            if min(sx,sy)<1e-6:
                edge=(points[1]-points[0]).normalized();perp=normal.cross(edge)
                coords=[(v.dot(edge),v.dot(perp)) for v in points];ux,uy=zip(*coords)
                sx=max(ux)-min(ux);sy=max(uy)-min(uy)
            coords=[((u-min(ux))/max(sx,.000001),(v-min(uy))/max(sy,.000001)) for u,v in coords]
        x,y,w,h=RECT[tile]
        for li,(u,v) in zip(face.loop_indices,coords):
            uv.data[li].uv=((x+w*u)/1024,1-(y+h*(1-v))/PAGE_HEIGHT)
        face.use_smooth=smooth and 0<face.index<len(faces)-1
    bm=bmesh.new();bm.from_mesh(mesh);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(mesh);bm.free()
    # Recalculated outward normals resolve face parity on reflected native geometry:
    # writing and door mechanisms must face correctly on both sides of each ship.
    mesh.update();uv=mesh.uv_layers.active
    for index,assumed in projected_normals.items():
        face=mesh.polygons[index]
        if native(face.normal).dot(assumed)<0:
            x,_,w,_=RECT[tiles[index]];base=(2*x+w)/1024
            for li in face.loop_indices:uv.data[li].uv.x=base-uv.data[li].uv.x
    obj=bpy.data.objects.new(name,mesh);group.objects.link(obj);mesh.materials.append(mat)
    return obj

def loft(name,rings,skin,caps=None,wrap=False,smooth=False,axial_u=None):
    n=len(rings[0]);m=len(rings)
    face_tile=lambda j,i: skin(j,i) if callable(skin) else skin
    faces=[list(reversed(range(n)))];tiles=[caps[0] if caps else face_tile(0,0)]
    mapped={}
    for j in range(m-1):
        for i in range(n):
            k=(i+1)%n
            faces.append((j*n+i,j*n+k,(j+1)*n+k,(j+1)*n+i))
            tiles.append(face_tile(j,i))
            if wrap and (wrap is True or tiles[-1] in wrap):
                u0,u1=(axial_u[j],axial_u[j+1]) if axial_u else (j/(m-1),(j+1)/(m-1))
                mapped[len(faces)-1]=[(u0,i/n),(u0,(i+1)/n),(u1,(i+1)/n),(u1,i/n)]
    faces.append(tuple(range((m-1)*n,m*n)));tiles.append(caps[1] if caps else face_tile(m-2,0))
    return surface(name,[p for ring in rings for p in ring],faces,tiles,mapped,smooth)

def cross(x,y,z,w,h,c=.18):
    a,b=w/2,h/2;cx=min(a*.75,c*min(w,h));cz=min(b*.72,c*min(w,h))
    return [(x+u,y,z+v) for u,v in [(-a+cx,-b),(a-cx,-b),(a,-b+cz),(a,b-cz),(a-cx,b),
                                           (-a+cx,b),(-a,b-cz),(-a,-b+cz)]]

def body(name,x,sections,skin='grey',caps=None):
    # station, height at centre, total width, total height
    return loft(name,[cross(x,*s) for s in sections],skin,caps)

def footprint(x,y,w,l,c):
    a=w/2;b=l/2;k=min(c,a*.67,b*.67)
    return [(x+dx,y+dy) for dx,dy in [(-a+k,-b),(a-k,-b),(a,-b+k),(a,b-k),(a-k,b),(-a+k,b),(-a,b-k),(-a,-b+k)]]

def pad(name,x,y,z,w,l,h,top='ivory',edge='gun',bevel=.22):
    base=footprint(x,y,w,l,min(w,l)*.14)
    b=min(bevel,w*.09,l*.09,h*.38)
    upper=footprint(x,y,w-2*b,l-2*b,min(w,l)*.13)
    return loft(name,[[(a,d,z-h*.5) for a,d in base],[(a,d,z+h*.5-b) for a,d in base],
                      [(a,d,z+h*.5) for a,d in upper]],lambda j,i: edge if j==0 else top,(edge,top))

def beam(name,a,b,w,t='iron',h=None,n=4):
    a,b=Vector(a),Vector(b)
    direction=(b-a).normalized()
    u=direction.cross(Vector(UP) if abs(direction.z)<.90 else Vector((0,1,0))).normalized()
    v=direction.cross(u).normalized()
    corners=[(1,1),(-1,1),(-1,-1),(1,-1)] if n==4 else [(cos(i*2*pi/n),sin(i*2*pi/n)) for i in range(n)]
    return loft(name,[[p+u*(w/2*k)+v*((h or w)/2*m) for k,m in corners] for p in (a,b)],t)

def pipe(name,points,width,finish='copper',n=8):
    # A swept pipe shares rings through each elbow. The miter bisects the two tangent legs.
    pts=list(map(Vector,points));rings=[];last=None
    for i,p in enumerate(pts):
        tangent=((p-pts[i-1]).normalized() if i else Vector((0,0,0)))+((pts[i+1]-p).normalized() if i+1<len(pts) else Vector((0,0,0)))
        tangent.normalize()
        if last is None:
            u=tangent.cross(Vector(UP) if abs(tangent.z)<.9 else Vector((0,1,0))).normalized()
        else:u=(last-tangent*last.dot(tangent)).normalized()
        v=tangent.cross(u).normalized();last=u
        rings.append([p+(u*cos(2*pi*k/n)+v*sin(2*pi*k/n))*width*.5 for k in range(n)])
    return loft(name,rings,finish,smooth=True)

def turning(name,p,axis,profile,skin,n=16,caps=None,wrap=False,smooth=False):
    p=Vector(p);ax=Vector(axis).normalized()
    u=Vector((1,0,0)) if abs(ax.x)<.9 else Vector((0,1,0));u=(u-ax*u.dot(ax)).normalized();v=ax.cross(u)
    rings=[[p+ax*d+(u*cos(2*pi*i/n)+v*sin(2*pi*i/n))*r for i in range(n)] for d,r in profile]
    umax=profile[-1][0]-profile[0][0]
    us=[(d-profile[0][0])/umax if umax else j/(len(profile)-1) for j,(d,r) in enumerate(profile)]
    return loft(name,rings,skin,caps,wrap,smooth,us)

def sideplate(name,side,x,y,z,l,h,t='grey',depth=.18):
    # Clipped maintenance cover, bonded directly to the side shell.
    poly=footprint(y,z,l,h,min(h*.22,l*.12))
    return loft(name,[[(side*(x+dx),a,b) for a,b in poly] for dx in (-depth/2,depth/2)],'iron',(t,t))

def socket(name,p,normal):
    o=bpy.data.objects.new(name,None);group.objects.link(o)
    o.location=native(p);o.rotation_euler=native(normal).to_track_quat('Y','Z').to_euler()
    # Blender local +Y maps to glTF local -Z. The exporter sets the equivalent
    # flight-space quaternion after rotating the source mesh for the game.
    o.empty_display_type='SINGLE_ARROW';o.empty_display_size=1.2
    o['socketType']='engine' if 'engine' in name else 'dock'
    o['outward']=[float(normal[0]),float(normal[2]),float(normal[1])]
    sockets.append((name,tuple(p),tuple(normal)))
    return o

def heavy_door(name,x,y,z,axis,r):
    turning(name+' welded boss',(x,y,z),axis,[(0,r*.95),(.22*r,r),(.31*r,r),(.31*r,.77*r),(.19*r,.73*r)],
            lambda j,i:['gun','iron','guide','black'][j],16,('gun','docklock'))
    a=Vector(axis);end=Vector((x,y,z))+a*.31*r
    return end

def exterior_dock(x,y,z):
    s=1 if x>0 else -1
    p=heavy_door('Pressure-matched external umbilical',x,y,z,(s,0,0),2.23)
    socket('socket_dock_1',p,(s,0,0))
    for dy in (-2.55,2.55):
        sideplate('Berth lead-in',s,abs(x)+.04,y+dy,z,.32,3.3,'guide')

def rail(name,a,b,height=.94):
    a,b=Vector(a),Vector(b);top=Vector((0,0,height))
    beam(name,a+top,b+top,.14,'iron',n=6)
    beam(name,a+top*.54,b+top*.54,.09,'iron',n=6)
    spans=max(1,math.ceil((b-a).length/2.7))
    for j in range(spans+1):
        p=a.lerp(b,j/spans)
        beam('Welded rail upright',p,p+top,.12,'iron')

def cowl(name,x,y,z,l,w,h,face='ivory'):
    return body(name,x,[(y-l*.5,z-h*.06,w*.73,h*.67),(y-l*.36,z,w*.94,h),
        (y+l*.24,z,w,h),(y+l*.5,z-h*.07,w*.77,h*.75)],
        lambda j,i: ('gun' if i in (0,1,7) else face if i in (3,4,5) else 'grey'),('machine','iron'))

def drive(x,y,z,r,l,idx):
    # The drive is recessed inside a ribbed cylinder with a genuine annular exit.
    prof=[(0,r*.59),(.08*l,r*.83),(.25*l,r*.93),(.55*l,r*.91),(.63*l,r),
          (.68*l,r),(.71*l,r*.91),(.91*l,r*.86),(.99*l,r*.89),(l,r*.89),
          (l,r*.72),(.92*l,r*.67),(.79*l,r*.48)]
    tiles=['gun','machine','soot','iron','yardorange','iron','heat','iron','heat','iron','liner','black']
    turning('D%d · main drive jacket and nozzle'%idx,(x,y,z),AXIAL,prof,lambda j,i:tiles[j],16,('black','injector'))
    for a in range(0,360,60):
        t=math.radians(a);dx,dz=cos(t),sin(t)
        rail=[(x+dx*r*k,y+l*v,z+dz*r*k) for k,v in ((.82,.10),(.975,.24),(.96,.50))]
        beam('Drive jacket keeper',rail[0],rail[1],.145*r,'iron',.10*r)
        beam('Drive jacket keeper',rail[1],rail[2],.145*r,'grey',.1*r)
    turning('D%d · amber ion collector'%idx,(x,y+.81*l,z),AXIAL,[(0,r*.42),(.025*l,r*.47),(.036*l,r*.37)],
            lambda j,i:'engineLight' if j==1 else 'heat',16,('gun','injector'))
    for k in range(9):
        a=2*pi*k/9;dx,dz=cos(a),sin(a)
        beam('Convergent nozzle petal',(x+.50*r*dx,y+l*.818,z+.50*r*dz),(x+.695*r*dx,y+l*.963,z+.695*r*dz),
             r*.074,'heat',r*.086)
    # Small ring around the central needle gives the nozzle a readable depth cue.
    turning('Cathode needle',(x,y+.815*l,z),AXIAL,[(0,r*.19),(.5,r*.14),(1.13,r*.055)],'heat',10,('gun','engineLight'))
    socket('socket_engine_'+str(idx),(x,y+l,z),(0,1,0))

def house(x,y,z,w,l,h,number,enamel=None,registration=None):
    # A stepped pressure shell with a raked wraparound wheelhouse and three glazed forward facets.
    def ring(scale,station,elev):
        a=(w*scale)/2;b=(l*scale)/2;oy=y+station
        pts=[(-a*.62,-b),(a*.62,-b),(a,-b*.56),(a,b*.70),(a*.77,b),(-a*.77,b),(-a,b*.70),(-a,-b*.56)]
        return [(x+i,oy+j,z+elev) for i,j in pts]
    base=[ring(.81,0,-h*.5),ring(.98,0,-h*.25),ring(1,0,.11*h),ring(.99,.04*l,.16*h)]
    loft('Forecastle · stepped pressure hull',base,
         lambda j,i:'gun' if j==0 else ('crew' if i in (2,6) and j==2 else
         (enamel or ('patch' if i in (1,7) else 'ivory'))),('gun','deck'))
    g0=ring(.95,.025*l,.15*h);g1=ring(.83,.065*l,.34*h)
    loft('Forecastle · wraparound glazing',[g0,g1],lambda j,i:'bridgeglass' if i in (7,0,1) else ('gun' if i in (2,6) else 'iron'))
    for i in (0,1,7):
        spans=(7 if number==0 else 5) if i==0 else (3 if number!=2 else 2)
        for k in (j/spans for j in range(spans)):
            a=Vector(g0[i]).lerp(Vector(g0[(i+1)%8]),k);b=Vector(g1[i]).lerp(Vector(g1[(i+1)%8]),k)
            beam('Wheelhouse window mullion',a,b,max(.16,w*.012),'iron')
    roof=[ring(.91,.07*l,.34*h),ring(.91,.075*l,.38*h),ring(.74,.09*l,.50*h)]
    loft('Forecastle · projecting armored brow',roof,lambda j,i:'gun' if j==0 else
         ('porcelain' if enamel else 'cream' if i in (0,1,7) else 'ivory'),('iron','deck'))
    for s in (-1,1):
        # Side windows belong to separate cabins, away from bulkhead, hatch and galley.
        for j in range(5):
            yc=y+(-.14+j*.067)*l
            pos=Vector((x+s*w*.446,yc,z+h*.244));normal=Vector((s,0,.54)).normalized()
            a=Vector((0,.36,0))*l/12;v=Vector((-s*.51,0,.86))*.29*h/4
            def frame(scale,off):
                c=pos+normal*off
                return [c-a*scale-v*scale,c+a*scale-v*scale,c+a*scale+v*scale,c-a*scale+v*scale]
            loft('Habitation port light',[frame(1.15,-.12),frame(1.15,.16),frame(.83,.17)],'iron',('gun','bridgeglass'))
        pad('Wheelhouse deck inspection leaf',x+s*w*.20,y+l*.13,z+h*.51,w*.27,l*.51,h*.06,
            enamel or ('ivory' if s>0 else 'patch'))
        reg_y=y+l*(-.055 if number==0 and s<0 else .06)
        reg_length=l*(.36 if number==0 and s<0 else .51)
        sideplate('Hull registration',s,s*(x+s*w*.499),reg_y,z-h*.05,reg_length,h*.25,registration or 'name'+str(number))
    pad('Navigation blister plinth',x,y+l*.22,z+h*.55,w*.24,l*.20,.42,'iron')
    turning('Navigation blister',(x,y+l*.22,z+h*.57),UP,[(0,w*.075),(.28,w*.080),(.61,w*.058),(.76,w*.031)],'grey',10)
    for s in (-1,1):
        a=(x+s*w*.258,y+l*.23,z+h*.49)
        beam('Aerial mast boot',a,(a[0],a[1],a[2]+.82),.42,'black')
        beam('Whip antenna',a,(a[0],a[1]+.25,a[2]+(3.1 if s>0 else 2.2)),.11,'iron')
        pad('Chin skid',x+s*w*.25,y-.02*l,z-h*.47,w*.12,l*.63,.85,'iron','gun')

def cargo(x,y,z,w,l,h,idx,small=False):
    c='bin'+str(idx%6)
    # Recessed skin between proud corner posts. The socket shoes are wide enough
    # for the transverse carriages to seat between upper and lower envelopes.
    rings=[cross(x,y+d*l,z,w*sw,h*sw,.075) for d,sw in ((-.50,.95),(-.47,1),(.47,1),(.50,.95))]
    loft('T%d · pressed intermodal box'%idx,rings,lambda j,i:c if i in (2,6) and j==1 else
         ('deck' if i==4 else 'iron' if j!=1 or i==0 else c),('door'+str(idx%6),'door'+str(idx%6)))
    for s in (-1,1):
        for dy in (-.445,.445):
            sideplate('Twistlock corner post',s,s*(x+s*w*.505),y+dy*l,z,l*.053,h*.98,'iron',.17)
        # A separately stamped, fluted roof leaf makes the boxes legible from above.
    pad('Removable lid',x,y,z+h*.51,w*.89,l*.87,.20,'lid'+str(idx%6),'gun',.06)
    for dy in (-.29,.29):
        beam('Lid stiffener',(x-w*.43,y+dy*l,z+h*.53),(x+w*.43,y+dy*l,z+h*.53),max(.20,l*.017),'iron',.20)
    if not small:
        for s in (-1,1):
            beam('Cargo door cam rod',(x+s*w*.28,y+l*.505,z-h*.37),(x+s*w*.28,y+l*.505,z+h*.36),.19,'iron',n=6)

def fin(name,x,y,z,side,span,length,rise,panel='radiator',frame='yardorange'):
    # Tapered heat exchanger seated in a forged root. Both broad faces carry radial cooling passages.
    pts=[(x,y,z),(x+side*span*.81,y+length*.15,z+rise*.87),(x+side*span,y+length*.88,z+rise),
         (x+side*span*.81,y+length,z+rise*.84),(x,y+length*.82,z)]
    n=Vector((-rise,0,side*span)).normalized()*.25
    hull=loft(name,[[Vector(v)-n for v in pts],[Vector(v)+n for v in pts]],frame,(panel,panel))
    for i in (0,1,2):
        beam('Radiator perimeter channel',pts[i],pts[i+1],.50,frame)
    return hull

def build_aegir():
    label('01 · Wheelhouse and boarding deck')
    house(0,-71.3,0,21.8,25.4,13.2,0)
    exterior_dock(-10.94,-64.5,-.32)
    for side in (-1,1):
        pad('Service platform',side*9.45,-64.7,-3.6,4.7,11.4,.54,'deck')
        for a,b in ((-5.35,-2.1),(2.1,5.35)):
            rail('Split boarding platform rail',(side*11.48,-64.7+a,-3.30),(side*11.48,-64.7+b,-3.30),1.05)
        for off in (-5.2,5.2):
            rail('Platform end rail',(side*10.15,-64.7+off,-3.3),(side*11.48,-64.7+off,-3.3),1.05)
        for offset in (-4.4,4.4):
            beam('Platform knee',(side*8.9,-64.7+offset,-5.1),(side*11.6,-64.7+offset,-3.5),.42,'iron')
    label('02 · Four chord load spine')
    # The centre is open all the way from the wheelhouse to the engine shoulder.
    spine=[(-4.15,-4.2),(4.15,-4.2),(3.28,9.5),(-3.28,9.5)]
    for x,z in spine:
        beam('Continuous chord',(x,-63.3,z),(x,57,z),1.02,'iron',1.27)
    levels=[-63+i*8 for i in range(16)]
    for j,(a,b) in enumerate(zip(levels,levels[1:])):
        for s in (-1,1):
            # Alternating Pratt webs around the open centreline.
            top=(s*3.28,a,9.48); bottom=(s*4.15,a,-4.2)
            beam('Welded upright',top,bottom,.60,'grey')
            beam('Diagonal web',top if j%2 else bottom,(s*(4.15 if j%2 else 3.28),b,-4.2 if j%2 else 9.48),.65,'iron')
        beam('Roof lattice tie',(-3.28,a,9.48),(3.28,a,9.48),.59,'iron')
        beam('Roof lattice diagonal',((-1)**j*3.28,a,9.48),(-(-1)**j*3.28,b,9.48),.48,'grey')
        if j%3==1:pad('Inspection catwalk',0,a+4,-3.85,5.5,7.5,.32,'grill')
    # Protect the service trunk under the centreline and join both chord levels into each end casting.
    beam('Keel pressure tunnel',(0,-65,-4.5),(0,61,-4.5),2.8,'iron',2.4,n=8)
    for s in (-1,1):
        beam('Forward transition shoe',(s*3.28,-62.9,9.5),(s*5.6,-66.3,5),1.42,'grey')
        beam('Forward transition shoe',(s*4.15,-63,-4.2),(s*6.3,-66,-2.5),1.52,'grey')
    stations=(-40,-16,8,32)
    for j,y in enumerate(stations):
        label('03.%d · Bulk pallets and spreader frame'%(j+1))
        for end in (-9,9):
            beam('Crosshead support',(-18.9,y+end,-.9),(18.9,y+end,-.9),1.12,'iron',1.38)
            for s in (-1,1):
                beam('Saddle knee',(s*3.8,y+end,-4.2),(s*11.2,y+end,-.9),.76,'grey')
        for jx,s in enumerate((-1,1)):
            for level in range(2):
                cargo(s*13.35,y,-4.74+level*8.02,12.75,21.9,7.57,
                      [(0,1),(1,3),(2,1),(3,0),(2,4),(1,2),(3,0),(0,2)][2*j+jx][level])
            cx=s*13.35
            # Lower rack shoes carry the weight; tall gussets transfer it to the crosshead.
            for off in (-9.46,9.46):
                beam('Meshed cargo support slide',(s*3.8,y+off,-3.89),(s*9.25,y+off,-8.82),.94,'iron',1.13)
                beam('Bottom twistlock spreader',(s*7.10,y+off,-8.73),(s*19.76,y+off,-8.73),1.08,'gun',.9)
                for zz in (-8.65,-.72,7.13):
                    sideplate('Forged twistlock lever',s,19.82,y+off,zz,2.20,.91,'yardorange',.48)
            beam('Outer bottom sill',(s*19.52,y-9.8,-8.72),(s*19.52,y+9.8,-8.72),.63,'iron',.71)
            beam('Intermediate sill',(s*19.60,y-10.3,-.75),(s*19.60,y+10.3,-.75),.44,'gun',.46)
            for off in (-7.0,7.0):
                sideplate('Ratchet housing',s,19.85,y+off,-1.58,2.55,1.15,'machine',.28)
        if j in (0,3):
            pad('Service crossover deck',0,y+10,5.8,5.5,2.23,.46,'grill')
    label('04 · Main machinery and steering vanes')
    body('Load transfer bell',0,[(43,0,11,10),(52,.5,18,17),(57,.5,33,20),(67,0,34,19),(75,-.7,29,14)],
         lambda j,i:'gun' if i in (0,1,7) else ('machine' if i in (2,6) else 'soot'))
    for s in (-1,1):
        beam('Shoulder deck tie',(s*3.3,44,9.5),(s*13,59,8.5),1.29,'iron')
        for j,z in enumerate((-5.7,5.7)):
            drive(s*12.3,54.6,z,5.95,29.4,1+j+(2 if s>0 else 0))
        fin('Staggered stern cooling vane',s*15.6,65.7,4.5,s,7.7,14.5,9.8)
        fin('Lower cooling vane',s*13.1,64.3,-6,s,6.0,11.7,-7.6)
    drive(0,57,8.8,5.05,24.9,5)
    for s in (-1,1):
        pipe('Port / starboard drive bridge',[(s*16.0,57.4,-5.7),(s*18.6,61,-5.35),
             (s*18.6,65.2,-3.7),(s*18.6,65.2,3.4),(s*18.25,62.3,5.5),(s*15.6,60.2,6.6)],.82,'heat')
        turning('Cradle overpressure gauge',(s*18.38,65.2,.08),(s,0,0),[(0,1.28),(.56,1.28),(.67,1.03)],'iron',12,('gun','gauge'))
    for s in (-1,1):
        pipe('Trunk fuel crossover',[(s*4.7,45,3.4),(s*6.3,53,4.5),(s*10.8,56,6)],1.22,'copper')
    return {'displayName':'Aegir','role':'heavy bulk hauler','cargo':'16 bulk boxes in four paired, two-tier stations',
            'dock':'Port forecastle airlock and transfer platform','nominalLength':168}

def build_portunus():
    label('01 · Cargo handling crosshead and central deck')
    body('Armored central transfer hull',0,[(-15,-.5,7.7,4.9),(-11,.2,11.6,8.5),(0,.4,15.4,11.2),
         (17,.4,22.7,13.6),(29,.5,32,13.7),(39,0,30,12.4),(47,-1,19.2,8.3)],
         lambda j,i:('gun' if i in (0,1,7) else ('grey' if i in (2,6) else ('ivory' if (i+j)%3 else 'patch'))))
    for s in (-1,1):
        for j,(y,w,l,z) in enumerate(((-5.3,4.6,7.3,5.1),(3.4,5.5,8.0,6.2),(12.5,6.3,8.0,7.0))):
            pad('Dorsal removable plating',s*(w*.52),y,z,w,l,.50,'patch' if s>0 and j==0 else 'ivory','gun')
    label('02 · Pilothouse and accommodation')
    house(0,26,8.1,20.8,20,10.4,1)
    pad('Service landing',0,37.1,6.7,13.6,7.0,.69,'deck')
    # The transfer gallery crosses the shoulder to the exposed outboard berth.
    for s in (-1,1):
        # Crosshead reaches from the central hull to each pallet rail and drive mount.
        body('Transverse engine shoulder',s*13.8,[(13,-.3,7.4,4),(18,1,16.2,9.2),(30,1.2,18.7,10.2),(38,0,12,8)],
             lambda j,i:'grey' if i in (2,6) else ('gun' if i in (0,1,7) else 'patch'))
    for s in (-1,1):
        label(('03 · Port' if s<0 else '04 · Starboard')+' split pallet rail')
        xc=s*15
        for dx in (-4.75,4.75):
            beam('Longitudinal pallet sill',(xc+dx,-45,-3.3),(xc+dx,19,-3.3),1.24,'iron',1.65)
            beam('Upper clamping rail',(xc+dx,-44,3.95),(xc+dx,17,3.95),.71,'grey',.66)
            for yy in (-43.5,-30.5,-17.5,-4.5,8.5):
                beam('Transfer carriage pillar',(xc+dx,yy,-3.4),(xc+dx,yy,3.95),.75,'grey')
                beam('Transfer carriage web',(xc+dx,yy,-3.25),(xc+dx,yy+12.8,3.85),.54,'iron')
                beam('Pallet cross sill',(xc-4.9,yy,-3.36),(xc+4.9,yy,-3.36),.69,'grey',.84)
        for side in (-1,1):
            for yy in (-37,-24,-11):
                # Quick-release trucks ride outside the upper rail, clear of cargo.
                pad('Pallet release trolley',xc+side*5.54,yy,-.26,1.16,3.55,1.04,'yardorange','gun')
        body('Armored loading fork tip',xc,[(-53,-.55,8.2,6.3),(-49.3,.10,11.86,9.0),
            (-42.7,.40,12.05,9.5),(-39.6,0,10.4,8.5)],lambda j,i:'gun' if i==0 else 'ivory' if i in (3,4,5) else 'grey',('machine','gun'))
        pad('Fork impact hood',xc,-45.6,4.65,9.5,6.1,.60,'cream')
        for ds in (-1,1):
            pad('Fork approach lamp',xc+ds*4.33,-47.4,4.25,.94,1.4,.28,'gold')
        # Eleven independent freight units. The empty inner port bay exposes the rollers and diagonal webbing.
        for j,yy in enumerate((-33.65,-20.65,-7.65)):
            for k,dx in enumerate((-2.75,2.75)):
                if s<0 and j==0 and k==0:
                    pad('Unloaded pallet bed',xc+dx,yy,-1.8,5.1,11.7,.58,'machine')
                    for side in (-1,1):
                        beam('Pallet guide',(xc+dx+side*2.32,yy-5.30,-1.35),(xc+dx+side*2.32,yy+5.30,-1.35),.31,'yardorange')
                    for off in (-4.2,-1.4,1.4,4.2):
                        beam('Exposed pallet roller',(xc+dx-2,yy+off,-1.1),(xc+dx+2,yy+off,-1.1),.70,'heat',n=8)
                    continue
                cargo(xc+dx,yy,.73,5.18,11.75,7.54,(j+2*k+(1 if s>0 else 0))%5,True)
        cowl('Fork root gearbox',xc,7.5,.5,16.2,12.8,10.3,'soot')
    label('05 · Outboard sponsons and propulsion')
    for s in (-1,1):
        x=s*22.8
        cowl('Shoulder drive nacelle',x,29.9,.4,32,12.7,14.5,'ivory')
        pad('Replaceable dorsal cowl',x,27.7,7.5,8.8,13.2,.76,'patch')
        pad('Terracotta service band',x,22.3,7.66,8.9,3.0,.40,'yardorange')
        # Forward face carries two large service couplings over the black radiator intake.
        for z in (-2.2,2.5):
            turning('Nacelle intake lip',(x,14.1,z),(0,-1,0),[(0,2.33),(1.65,2.41),(1.74,1.77),(.51,1.58)],
                    lambda j,i:'yardorange' if j==0 else 'iron' if j==1 else 'black',12,('gun','machine'))
        if s<0:
            exterior_dock(-29.10,29.5,.56)
            pad('Gangway shoe',-29.1,29.5,-1.71,2.45,8,.37,'deck')
            for offset in (-2.85,2.85):
                beam('Shoulder access lamp',(-29.17,29.5+offset,.4),(-29.60,29.5+offset,.4),.43,'gold',.82)
        else:turning('Outboard gearbox cover',(s*28.7,30.0,.45),(s,0,0),[(0,3.36),(.53,3.42),(.76,2.84)],
                lambda j,i:'iron' if j==0 else 'grey',12,('black','patch'))
        for yy in (21.1,35.0):
            sideplate('Nacelle heat exchanger',s,28.97,yy,-.18,4.9,4.5,'machine',.46)
            sideplate('Nacelle route guide',s,29.22,yy,-2.52,4.95,.42,'yardorange',.16)
        drive(x,36.4,.1,5.36,16.6,1 if s<0 else 2)
        beam('Transverse thrust boss',(s*9,39,-2.1),(s*22.7,39,-2.1),2.05,'iron',3.05)
    return {'displayName':'Portunus','role':'modular freighter','cargo':'12 pallet positions across twin fork frames, shown carrying 11 modules',
            'dock':'Outboard port boarding collar on the pressurized crosshead','nominalLength':106}

def build_ran():
    label('01 · Harvester forebody and forward scoops')
    body('Forebody keel',0,[(-76,-1.8,6.9,4.8),(-72,-1.3,13.2,8.4),(-61,-.4,16.8,12.5),
         (-48,-.4,19.2,14.6),(-37,-1,22,11.5),(-28,-2.2,13,8.6)],
         lambda j,i:'gun' if i in (0,1,7) else ('grey' if i in (2,6) else 'ivory'))
    house(0,-60.0,4.81,14.72,22.8,7.7,2)
    p=heavy_door('Dorsal condensate tender airlock',0,-64.4,8.40,UP,2.23)
    socket('socket_dock_1',p,UP)
    for s in (-1,1):
        beam('Scoop transverse box',(s*4.8,-57,-2.75),(s*16.8,-57,-2.75),3.6,'gun',4.8)
        x=s*15.9
        body('Long induction scoop',x,[(-75,-1.75,8.5,12.5),(-72,-1.1,10.4,16),(-63,.1,10.95,16.3),(-51,.8,9.7,12.2),(-46,-1.1,6.6,7.4)],
             lambda j,i:'yardorange' if j==0 and i in (2,3,4,5,6) else ('ivory' if i in (3,4,5) else 'grey' if i in (2,6) else 'gun'),('black','gun'))
        # An inlet is a recessed dark throat with louver bars and a cast outer lip.
        outer=cross(x,-75.04,-1.75,8.55,12.54,.17);inner=cross(x,-75.12,-1.75,6.71,10.62,.17)
        loft('Heavy scoop pressure lip',[outer,inner], 'yardorange',('black','machine'))
        for k in (-2,-1,0,1,2):
            beam('Intake louver',(x-2.69,-75.19,-1.8+k*1.55),(x+2.69,-75.19,-1.8+k*1.55),.35,'iron',.22)
        for yy in (-65.5,-61.6,-57.7):
            sideplate('Scoop pump casing vent',s,21.35,yy,-1.3,2.46,3.7,'machine',.23)
        beam('Intake floodlight',(s*17.5,-73.15,6.08),(s*17.5,-73.6,6.08),.76,'gold',.43)
        pad('Scoop remanufacture plate',x,-63,8.11,7.1,9.4,.4,'soot')
    label('02 · Braced pressure vessels')
    beam('Pressurized centre tunnel',(0,-47,-4),(0,62,-4),8.7,'iron',6.5,n=8)
    for sign in (-1,1):
        x=sign*10.6;radius=10.3
        profile=[(-46,.90),(-45.55,2.99),(-44.2,5.52),(-42,7.73),(-39.35,9.18),(-36.1,10.08),
                 (-32.7,10.3),(-11,10.3),(11,10.3),(34,10.3),(39.,10.16),(42.8,9.4),(46,7.96),(48.4,5.83),(50,3.40),(50.7,1.20)]
        turning('Insulated propellant pressure vessel',(x,0,.85),AXIAL,profile,'vessel',32,('iron','iron'),True,True)
        for i,y in enumerate((-31.9,-13.5,10.3,33.6)):
            r=radius+.05
            profile=[(-1.5,r-.13),(-1.18,r+.20),(-.97,r+.30),(.97,r+.30),(1.18,r+.20),(1.5,r-.13)]
            turning('Load-bearing tank hoop',(x,y,.85),AXIAL,profile,
                    lambda j,i:'iron' if j in (0,4) else ('yardorange' if j==2 else 'heat'),24,('gun','gun'))
        # Purge trunk on the exposed flank, with flanges and a single front bend into the pump manifold.
        path=[(x*.60,-49,1.1),(x*.83,-49,1.1),(sign*16.3,-45.8,1.6),(sign*20.3,-39.4,1.6),
              (sign*21.3,-33,1.6),(sign*21.3,36,1.6),(sign*19.5,42,1.6),(sign*14.9,47,1.6)]
        pipe('External gas collection trunk',path,1.7,'heat',12)
        for yy in (-33,-12.5,10.7,34):
            turning('Purge trunk flange',(sign*21.3,yy,1.6),AXIAL,[(-.4,1.11),(.4,1.11)],'iron',10)
        # Long dorsal take-off and a narrower copper bypass give the ends proper plumbing.
        pipe('Tank inlet riser',[(sign*6.7,-50.8,3.1),(sign*7.4,-48,4.6),(sign*8.2,-45.8,7.4),
             (sign*8.4,-42,10.1),(sign*8.4,-36.2,11.67),(sign*8.4,44,11.67),(sign*8.7,51,7.2)],1.80,'copper',12)
        for yy in (-34,-12,11,34):
            turning('Dorsal riser packing',(sign*8.4,yy,11.67),AXIAL,[(-.49,1.07),(.49,1.07)],'iron',10)
        turning('Fore pressure port',(x,-45.8,.85),(0,-1,0),[(0,1.9),(.72,2),(.86,1.5)],'heat',16,('gun','socket'))
        for cap in (-1,1):
            # The pressure bosses have an insulated jacket seam running down from each dome.
            endy=-46.75 if cap<0 else 51.12
            turning('Bolted end plate',(x,endy,.85),(0,cap,0),[(0,1.62),(.29,1.62),(.40,1.30)],'iron',16,('gun','socket'))
        for yy in (-18.1,22.5):
            beam('Vessel cradle',(sign*2.8,yy,-3.1),(sign*10.1,yy,-8.85),2.8,'gun',3.8)
        pipe('Bilge return line',[(sign*3,-43,-6.4),(sign*6.3,-38,-9.2),(sign*7.6,-31,-9.7),
             (sign*7.6,35,-9.7),(sign*6.2,43,-8.8)],1.18,'iron')
        # An exterior instrument box sits just below each top-side tank seam,
        # carried by a pair of welded studs on the protective hoop.
        for yy in (-30.7,32.6):
            turning('Local tank gauges',(sign*19.68,yy,4.4),(sign*.92,0,.38),
                    [(0,1.04),(.56,1.04),(.64,.80)],'iron',12,('gun','gauge'))
        sideplate('Large tank identification strip',sign,20.98,1.1,2.04,14.0,2.2,'name2',.22)
        for yy in (-31.9,-13.5,10.3,33.6):
            for hh in (-3.9,4.5):
                sideplate('Hoop tie-down anchor',sign,20.75,yy,hh,2.56,1.50,'iron',.43)
    label('03 · Compression train and pump gallery')
    body('Compression gallery',0,[(-42,4,5.5,6.1),(-30,6.6,7.4,5.8),(36,7.5,8.4,6.7),(48,6,11.8,9)],
         lambda j,i:'machine' if i in (2,6) else 'gun')
    for s in (-1,1):
        x=s*3.0
        pipe('Compressor feed',[(x,-44,6.25),(x,-39.5,10.6),(x,-31,13),(x,42,13)],1.32,'heat',10)
        for j,(y,l) in enumerate(((-30.5,12.5),(-7.3,13),(16.8,15.5))):
            turning('Dorsal compressor barrel',(x,y,13),AXIAL,
                    [(0,1.04),(.6,1.85),(1.25,1.92),(l-1.25,1.92),(l-.65,1.84),(l,1.04)],
                    lambda j,i:'yardorange' if j==2 else 'iron',12,('gun','iron'))
        turning('High pressure valve',(x,39.5,11.5),UP,[(0,1.78),(1.2,1.78),(1.52,1.37)],'grey',12,('gun','socket'))
    # Two capped offload couplings flank a guarded valve platform below the tender berth.
    pad('Cargo transfer manifold platform',0,-46.2,8.68,9.8,6.54,.64,'grill')
    for s in (-1,1):
        pipe('Transfer branch',[(s*7.4,-48,4.9),(s*5.1,-47.8,6.1),(s*3.1,-46.8,7.0),(s*2.03,-46.8,9.1)],.88,'copper')
        turning('Keyed external gas coupling',(s*2.03,-46.8,8.90),UP,[(0,.69),(.55,.72),(.72,1.13),(1.06,1.13),(1.06,.76),(.91,.7)],
                lambda j,i:'yardorange' if j==2 else 'iron',12,('gun','socket'))
        rail('Manifold platform guard',(s*4.50,-48.7,9.01),(s*4.50,-43.65,9.01))
        turning('Transfer pressure gauge',(s*2.93,-44.2,9.11),UP,[(0,.74),(.32,.75),(.42,.61)],'gun',12,('gun','gauge'))
    label('04 · Pump engine room, thermal sails and drives')
    body('Aft machinery raft',0,[(40,-.6,22,14),(48,0,30,18),(57,.50,35,18.5),(65,0,31,15),(69,-.5,20,10.7)],
         lambda j,i:'machine' if i in (2,6) else ('gun' if i in (0,1,7) else 'soot'))
    for s in (-1,1):
        drive(s*10.65,51.7,-.2,6.0,24.3,1 if s<0 else 2)
        cowl('Drive power conditioner',s*7.9,47,8.65,18.2,6.7,6.3,'yardorange')
        for yy in (47.5,57.6):
            turning('Radiator pivot',(s*14.8,yy,.97),(s,0,0),[(0,2.0),(1.88,2.25),(2.37,1.70)],'iron',10)
        fin('Fold-out thermal radiator',s*15.2,46,1.0,s,14.6,17.0,11.2)
        fin('Ventral thermal radiator',s*14.4,49,-3.2,s,9.4,13.4,-7.25)
    return {'displayName':'Rán','role':'gas harvester and tanker','cargo':'Twin 20.6-unit diameter pressure vessels, each with a 67-unit straight barrel',
            'dock':'Dorsal control-cabin airlock between the scoops','nominalLength':152}

def make_material():
    m=bpy.data.materials.new('Merchant yard · enamel, cargo steel and lamps');m.use_nodes=True
    m.diffuse_color=(.37,.39,.37,1);m.use_backface_culling=True
    tree=m.node_tree;bs=tree.nodes.get('Principled BSDF')
    def tex(file,linear=False):
        im=bpy.data.images.load(str(YARD/file),check_existing=True)
        if linear:im.colorspace_settings.name='Non-Color'
        n=tree.nodes.new('ShaderNodeTexImage');n.image=im;return n.outputs['Color']
    tree.links.new(tex('yard.jpg'),bs.inputs['Base Color'])
    tree.links.new(tex('lamp.png'),bs.inputs['Emission Color']);bs.inputs['Emission Strength'].default_value=.87
    normal=tree.nodes.new('ShaderNodeNormalMap');normal.inputs['Strength'].default_value=.48
    tree.links.new(tex('relief.png',True),normal.inputs['Color']);tree.links.new(normal.outputs['Normal'],bs.inputs['Normal'])
    split=tree.nodes.new('ShaderNodeSeparateColor');tree.links.new(tex('finish.png',True),split.inputs[0])
    tree.links.new(split.outputs['Green'],bs.inputs['Roughness']);tree.links.new(split.outputs['Blue'],bs.inputs['Metallic'])
    return m

def rewrite_sockets(path):
    buf=path.read_bytes();n=struct.unpack_from('<I',buf,12)[0];content=json.loads(buf[20:20+n])
    nodes={x['name']:x for x in content['nodes']}
    for name,position,facing in sockets:
        node=nodes[name];axis=Vector((facing[0],facing[2],facing[1]))
        q=Vector((0,0,-1)).rotation_difference(axis)
        node['rotation']=[q.x,q.y,q.z,q.w]
        node['translation']=[position[0],position[2],position[1]]
    raw=json.dumps(content,separators=(',',':')).encode();raw+=b' '*((-len(raw))%4)
    body=struct.pack('<I4s',len(raw),b'JSON')+raw+buf[20+n:]
    path.write_bytes(struct.pack('<4sII',b'glTF',2,12+len(body))+body)
    prim=content['meshes'][0]['primitives']
    assert len(prim)==1 and prim[0].get('mode',4)==4
    p=prim[0];acc=content['accessors'];v=acc[p['attributes']['POSITION']]
    lo,hi=v['min'],v['max']
    return dict(dimensionsXYZ=[round(h-l,3) for h,l in zip(hi,lo)], minimum=lo, maximum=hi,
                triangles=acc[p['indices']]['count']//3, vertices=v['count'], bytes=path.stat().st_size,draws=len(prim),
                sockets=[dict(name=n,position=[p[0],p[2],p[1]],outward=[d[0],d[2],d[1]]) for n,p,d in sockets])

def studio(id,path,diagonal,output=OUT):
    # Re-import the shipping asset so preview and native source cannot silently disagree.
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path))
    scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=12
    scene.cycles.use_denoising=True
    scene.world=bpy.data.worlds.new('Neutral blue black flight environment');scene.world.use_nodes=True
    sky=scene.world.node_tree.nodes['Background'];sky.inputs[0].default_value=(.25,.29,.34,1);sky.inputs[1].default_value=.50
    # Keep camera background dark without starving metal reflections.
    nt=scene.world.node_tree;out=nt.nodes.get('World Output');rays=nt.nodes.new('ShaderNodeLightPath')
    mix=nt.nodes.new('ShaderNodeMixShader');background=nt.nodes.new('ShaderNodeBackground')
    background.inputs[0].default_value=(.021,.031,.047,1);background.inputs[1].default_value=.55
    nt.links.new(rays.outputs['Is Camera Ray'],mix.inputs[0]);nt.links.new(sky.outputs[0],mix.inputs[1]);nt.links.new(background.outputs[0],mix.inputs[2]);nt.links.new(mix.outputs[0],out.inputs[0])
    size=diagonal;focus=Vector((0,0,.8))
    for name,pos,power,color,span in [('Dockyard key',(-.8,1.0,1.8),32,(1,.88,.72),.95),
                                      ('Cool fill',(1.1,.0,.7),12,(.71,.84,1),1.1),
                                      ('Rim',(-.45,-1.35,1),44,(.92,.96,1),.60),
                                      ('Keel bounce',(.2,.9,-1),7,(.76,.85,1),.75)]:
        light=bpy.data.lights.new(name,'AREA');light.energy=power*size*size;light.color=color;light.shape='DISK';light.size=span*size
        obj=bpy.data.objects.new(name,light);scene.collection.objects.link(obj);obj.location=Vector(pos)*size
        obj.rotation_euler=(focus-obj.location).to_track_quat('-Z','Y').to_euler()
    cam=bpy.data.cameras.new('Yard inspection');camera=bpy.data.objects.new('Yard inspection',cam);scene.collection.objects.link(camera);scene.camera=camera
    cam.type='ORTHO';cam.clip_end=1600
    scene.view_settings.view_transform='AgX';scene.view_settings.look='AgX - Medium High Contrast'
    scene.render.resolution_x=1040;scene.render.resolution_y=740;scene.render.resolution_percentage=100
    mesh=next(o for o in scene.objects if o.type=='MESH')
    vertices=[mesh.matrix_world@v.co for v in mesh.data.vertices]
    tree=BVHTree.FromPolygons(vertices,[p.vertices[:] for p in mesh.data.polygons])
    def display(p):return Vector((p[0],-p[2],p[1]))
    report=json.loads((ROOT/'authoring/models'/id/'inspection.json').read_text())
    for socket_info in report['sockets']:
        point=display(socket_info['position']);out=display(socket_info['outward'])
        near=tree.find_nearest(point)
        hit=tree.ray_cast(point+out*.035,out,10.0)
        assert near[3]<5.8,(id,socket_info['name'],'unseated',near[3])
        assert hit[0] is None,(id,socket_info['name'],'obstruction at',hit[0])
        socket_info['nearestSurface']=round(near[3],3);socket_info['outwardClearanceTest']=10
    (ROOT/'authoring/models'/id/'inspection.json').write_text(json.dumps(report,indent=2)+'\n')
    for tag,direction in [('bow',(-1.08,1.03,.84)),('stern',(1.00,-1.12,.62)),('keel',(-.75,-.94,-.74)),('berth',(-.95,1,.53))]:
        direction=Vector(direction).normalized()
        camera.location=direction*size*2.8
        camera.rotation_euler=(-direction).to_track_quat('-Z','Y').to_euler()
        basis=camera.rotation_euler.to_matrix();right=basis@Vector((1,0,0));up=basis@Vector((0,1,0))
        xx=[v.dot(right) for v in vertices];yy=[v.dot(up) for v in vertices]
        centre=right*((min(xx)+max(xx))*.5)+up*((min(yy)+max(yy))*.5)
        camera.location=direction*size*2.8+centre
        cam.ortho_scale=max(max(xx)-min(xx),(max(yy)-min(yy))*scene.render.resolution_x/scene.render.resolution_y)*1.10
        if tag=='berth':
            berth=display(report['sockets'][0]['position'])
            camera.location=direction*size*2.8+berth
            cam.ortho_scale={'aegir':50,'portunus':52,'ran':53}[id.split('-')[0]]
        scene.render.filepath=str(output/(id+'-'+tag+'.png'));bpy.ops.render.render(write_still=True)

def build(id,render,builder=None,output=OUT):
    global mat,sockets
    bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0
    bpy.context.scene.unit_settings.system='METRIC';mat=make_material();sockets=[]
    if builder is None:
        builder={'aegir':build_aegir,'portunus':build_portunus,'ran':build_ran}[id]
    info=builder()
    scene=bpy.context.scene
    for k,v in info.items():scene[k]=v
    bpy.ops.file.pack_all()
    directory=ROOT/'authoring/models'/id;directory.mkdir(exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(directory/(id+'.blend')))
    meshes=[o for o in scene.objects if o.type=='MESH']
    bpy.ops.object.select_all(action='DESELECT')
    for o in meshes:o.select_set(True)
    bpy.context.view_layer.objects.active=meshes[0];bpy.ops.object.join()
    hull=bpy.context.view_layer.objects.active;hull.name=info['displayName'];hull.data.name=info['displayName']+' · flight hull'
    for k,v in info.items():hull[k]=v
    hull.data.transform(Matrix.Rotation(pi,4,'Z'))
    for name,p,normal in sockets:
        obj=bpy.data.objects[name];obj.location=(p[0],-p[1],p[2]);obj.rotation_euler=(0,0,0)
    path=ROOT/f'assets/models/ships/{id}.glb'
    bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',export_extras=True,export_yup=True,
                              export_animations=False,export_cameras=False,export_lights=False,
                              export_image_format='AUTO',export_vertex_color='NONE')
    qa=rewrite_sockets(path);qa.update(info)
    (directory/'inspection.json').write_text(json.dumps(qa,indent=2)+'\n')
    print(id,qa,flush=True)
    if render:studio(id,path,info['nominalLength'],output)

if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    for id in [a for a in args if not a.startswith('--')] or ['aegir','portunus','ran']:
        build(id,'--render' in args)
