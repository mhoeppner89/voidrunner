"""Blender -b -t 4 --python-exit-code 1 -P tools/assets/build-transfer-ports.py

Extend the local transfer master in a scratch directory. Keep the approved
lighter, trim sheet, and bolted/free fittings identical to the original export.
"""
from pathlib import Path
import runpy
import shutil
import sys
import bpy
from math import sin, cos, pi, tau

root = Path.cwd()
props = root / 'authoring/models/props'
work = root / 'output/transfer-berths-2/masters'
local = work / 'transfer-berths'
for path in [local, work/'cargo-salvage', work/'ships', work/'props']:
    path.mkdir(parents=True, exist_ok=True)
for path in ['transfer-berths/build.py', 'transfer-berths/berths.png', 'cargo-salvage/cargo-salvage.blend']:
    shutil.copyfile(props/path, work/path)
sys.argv = [__file__, '--', str(work)]
kit = runpy.run_path(str(local/'build.py'))
start, end, box, chamfer, rod, bar, lathe, rot, truss, cargo, bulb, whip, ladder, handrail, pipe, face, V = (
    kit[k] for k in 'start end box chamfer rod bar lathe rot truss cargo bulb whip ladder handrail pipe face V'.split()
)
both = (-1, 1)

# A factory box truss, tapering into an octagonal pressure collar, seated
# 0.6 m into the hull. The scale of the entire section varies with the load.
def boom(utility):
    start('UtilityBoom' if utility else 'Boom')
    truss(1.7, 23.61, N=4)
    lathe((0,0,0), [(3.2,-.6,'gun'),(3.2,.53,'steel'),(2.94,.76,'accent'),
          (2.94,1.14,'iron'),(2.57,1.81)], 8, rot(-pi/2,'Z'), .5, caps=('iron','slate'))
    for i in range(8):
        a=i*pi/4
        y,z=2.7*sin(a),2.7*cos(a)
        rod((.65,y,z),(1.39,y,z),.19,'bronze',6,True)
    for s in both:
        for t in both:
            bar((1.1,s*2.35,t*1.14),(5.5,s*1.72,t*1.72),.46,'steel')
            bar((18.8,s*1.72,t*1.72),(23.55,s*1.14,t*3.4),.52,'steel')
        box((23.56,0,s*3.18),(.94,2.52,2.13),'iron',side='hazard')
        box((1.32,s*2.15,0),(.62,.44,2.88),'bronze')
        box((1.34,s*2.34,0),(.44,.16,2.33),'cyan')
    if utility:
        # Parallel cheeks take the load past the 10 m service cabin, leaving
        # its back hatch accessible. The fork ends at the rear transverse sill.
        box((24,0,0),(1.6,2.81,12.4),'steel',side='slate')
        for s in both:
            box((33,0,s*5.42),(18.6,2.46,1.29),'iron',front='panel')
            for d in both:
                box((33,d*1.22,s*5.42),(18.6,.24,1.62),'gun')
            bar((16,0,s*1.65),(24,0,s*5.42),.72,'bronze')
    end()

boom(False)
boom(True)

start('SurfacePort')
# Main deck axis +Z. The LS-04's separate 26 m square fits into the
# recess on the near side. Sleeved foundations can follow planetary curvature.
def foundation(x,z,w,d,top):
    # The coarsest rendered globe falls 19.1 m below its mathematical
    # surface at Crownlight. Carry the footing down through that last facet.
    for layer in range(4):
        chamfer((x,top-7.5-layer*5,z),(w-2,5.32,d-2),'gun',.25,front='panel',side='panel')
        for side in both:
            box((x,top-6-layer*5,z+side*(d/2-1)),(w-2.6,.76,.34),'iron',front='rib')
            box((x+side*(w/2-1),top-6-layer*5,z),(.34,.76,d-2.6),'iron',side='rib')
    chamfer((x,top-2.85,z),(w-1.6,5.6,d-1.6),'gun',.48,front='rib',side='rib')
    chamfer((x,top-.76,z),(w,1.52,d),'steel',.29,front='panel',side='panel',top='iron')
    for s in both:
        for t in both:
            a,b=x+s*(w/2-1.8),z+t*(d/2-1.8)
            lathe((a,top,b), [(2.07,-25,'iron'),(2.07,-3.8,'bronze'),(1.32,-3.35,'gun'),
                (1.32,-2,'steel'),(1.85,-1.34)],8,phase=.5)

def marking(x,z,w,d,t,angle=0,y=2.085):
    # Flush paint, single-sided. Preserve the worn enamel and the inset lamps.
    p=V((x,y,z))
    face([p+rot(angle)@V((a*w/2,0,b*d/2)) for a,b in [(-1,1),(1,1),(1,-1),(-1,-1)]],t)

def rimlight(x,z,angle=0):
    box((x,2.045,z),(1.78,.27,.68),'iron',rot(angle),top='cyan')

# Strip 01 has a 36 x 64 m clear zone. Use individual expansion plates,
# drain gratings, touchdown ring, aiming bars, threshold keys and a big 01.
cx=5
foundation(cx,0,36,66,1.85)
for i in range(6):
    for j in range(11):
        x,z=cx-15+i*6,-30+j*6
        box((x,1.93,z),(5.965,.26,5.966),'iron',top=('slate' if i in (0,5) else 'panel'))
for s in both:
    for j in range(-5,6):
        z=j*5.83
        marking(cx+s*15.46,z,.46,5.66,'gold')
        marking(cx+s*16.49,z,.94,5.36,'vent')
        rimlight(cx+s*17.42,z,pi/2)
        if abs(j) in (1,3):
            marking(cx+s*13.24,z,2.71,1.22,'ivory')
    for i in range(-4,5):
        rimlight(cx+i*3.54,s*32)
        marking(cx+i*3.54,s*29.57,1.45,3.55,'ivory')
    for j in range(3):
        marking(cx,s*(13.6+5.25*j),.49,3.38,'gold')
    for t in both:
        marking(cx+s*12.06,t*25.55,5.3,.63,'gold')
        marking(cx+s*14.37,t*23.35,.67,4.7,'gold')
for i in range(32):
    a=tau*i/32
    marking(cx+sin(a)*10.64,cos(a)*10.64,1.98,.65,'ivory' if i%8 else 'gold',a)
    marking(cx+sin(a)*9.9,cos(a)*9.9,1.9,.35,'accent',a)
for s in both:
    marking(cx-1.49+s*1.93,0,1.11,5.88,'ivory')
    marking(cx-1.49,s*3.58,3.7,1.15,'ivory')
marking(cx+3.09,0,1.25,8.35,'ivory')
marking(cx+2.06,-3.13,1.72,1.07,'ivory',.38,y=2.1)

# Ground cargo yard on the west side. The original apron surface is at +2.10.
foundation(-26,14,26,26,.47)
foundation(-44,13,10,28,1.63)
foundation(-31,-16,36,34,1.63)
for i in range(5):
    for j in range(5):
        box((-45.4+i*7.2,1.78,-29.6+j*6.8),(7.16,.35,6.76),'gun',top='slate')
for i in range(4):
    box((-44,1.78,2.5+i*7),(9.96,.35,6.96),'gun',top='panel')
for x in (-48,-40):
    for z in range(2,27,5):
        marking(x,z,.44,3.92,'gold',y=1.98)
for x,z,n,large in [(-37,-24,2,True),(-37,-18.7,1,True),(-37,-12,1,True),
                    (-25,-24,2,False),(-18.4,-24,1,False),(-25,-19,1,False),
                    (-44,8,2,False),(-44,16,1,False)]:
    w,d,h=(12,4,4) if large else (6,3,3)
    vertical=z>0
    if vertical:w,d=d,w
    box((x,2.1,z),(w+.73,.41,d+.69),'iron',front='hazard',side='hazard')
    for level in range(n):
        cargo((x,2.30+h*(level+.5),z),large,rot(pi/2 if vertical else 0))
    for s in both:
        for t in both:
            box((x+s*(w/2+.11),2.4,z+t*(d/2-.23)),(.48,.78,.62),'bronze')

# Twin travelling bridge on rail bogies; the lower spreader is latched to
# the forward B-L. Leave the last vertical leg above (-26,14) completely free.
for s in both:
    x=-34+s*12.8
    for z in (-27,-17,-7):
        box((x,2.04,z),(1.38,.26,9.98),'iron',top='hazard')
    box((x,2.21,-17),(.56,.29,30),'steel')
    chamfer((x,2.96,-12),(2.32,1.56,11.44),'bronze',.32,side='vent',front='hazard')
    for t in both:
        z=-12+t*4.12
        a,b=(x,3.55,z),(x,15.19,-12+t*1.97)
        bar(a,b,1.42,'gold')
        bar((x,7.06,-12+t*3.46),(x-s*4.5,15.2,-12+t*1.97),.9,'bronze')
        box((x,15.3,-12+t*2),(3,2.26,2.18),'gun',front='hazard')
        rod((x-.98,2.69,z),(x+.98,2.69,z),.54,'gun',10,True)
    box((x,15.7,-12),(2.28,1.58,7.03),'steel',front='panel')
    bulb(x,16.46,-12)
    z=-12+s*2
    for y in (14.63,16.68):
        box((-34,y,z),(28.7,.5,.75),'bronze')
    for i in range(14):
        bar((-47+i*1.85,15.65+(-1)**i,z),(-47+(i+1)*1.85,15.65-(-1)**i,z),.31,'gold')
    box((-34,14.28,z),(28.7,.32,.94),'gun')
    for x in (-43,-31,-24):
        box((x,14,z),(1.47,.34,.81),'iron')
        box((x,13.89,z+.05),(1.29,.21,.9),'white')
chamfer((-37,16.88,-12),(6.1,2.36,5.92),'gold',.37,front='vent',side='slate')
box((-33.12,15.53,-12),(2.18,1.31,2.4),'iron')
chamfer((-32.6,14.24,-12),(2.83,3.16,3.1),'steel',.39,front='glass',side='glass')
for s in both:
    rod((-39.7,17.73,-12+s*1.25),(-34.3,17.73,-12+s*1.25),.67,'gun',10,True)
    for t in both:
        rod((-37+s*2.38,15.83,-12+t*1.25),(-37+s*4.63,7.05,-12+t*1.25),.087,'iron',5)
        box((-37+s*5.71,6.47,-12+t*2),(.55,1.13,.46),'bronze')
box((-37,6.8,-12),(12.48,.93,4.23),'gun',front='hazard')

# Dispatch, break-bulk warehouse and the raised glazed control room.
foundation(35,-7,24,46,1.85)
foundation(33,24,20,16,1.85)
for j in range(5):
    box((35,1.95,-25.4+j*9.2),(23.94,.23,9.14),'iron',top='slate')
chamfer((36.75,6.34,-10),(18.52,8.78,32),'old',.82,front='sand',side='ivory',top='shell')
for s in both:
    for z in (-24,-14,-4,4):
        box((36.75+s*9.24,6.19,z),(1.21,8.28,1.01),'iron',side='steel')
    box((36.75+s*9.19,9.43,-10),(.82,1.22,29.3),'accent')
    for z in (-19,-9):
        box((36.75+s*9.29,5.08,z),(.64,5.91,8.58),'gun',side='rib')
        box((36.75+s*9.49,8.17,z),(.91,.67,8.95),'bronze',side='hazard')
        box((36.75+s*9.59,8.79,z),(.87,.41,4.1),'white')
        for t in both:
            box((36.75+s*9.59,5.31,z+t*4.31),(.84,6.39,.51),'gold')
            rod((36.75+s*10.67,1.98,z+t*4),(36.75+s*10.67,3.52,z+t*4),.24,'gold',6,True)
    for i in range(3):
        chamfer((36.75+s*4.12,10.94,-22+i*5.14),(6.92,1.04,4.36),'steel',.19,top='vent')
for z in (-19,-9):
    # Recessed roll-up doors, locks and the vehicle stop lines.
    for j in range(9):
        box((26.98,2.52+j*.59,z),(.18,.48,7.63),'iron',side='blue')
    for t in both:
        box((26.82,3.8,z+t*3.48),(.26,3.61,.3),'steel')
        marking(25.15,z+t*3.55,3.99,.28,'gold',y=2.095)
    box((26.78,4.87,z),(.21,.57,6.81),'accent')
    box((26.78,3.24,z),(.28,.92,1.05),'gun',side='panel')
    marking(24.11,z,.58,6.52,'hazard',y=2.1)
for i in range(6):
    box((29.65+i*2.84,6.34,6.09),(2.58,6.72,.4),'steel',front='slate')
    box((29.65+i*2.84,8.1,6.35),(2.09,1.05,.2),'warm')
box((34.75,3.51,6.36),(1.51,2.81,.26),'steel',front='door')
box((36.75,9.47,6.19),(16.7,1.18,.5),'accent')
ladder(44.3,2.05,6.68,8.69)
handrail(28.81,44.69,10.74,5.3)
lathe((36.6,10.67,0),[(5,0,'iron'),(4.44,.72,'steel'),(4.44,4.84,'bronze'),
    (7.07,6.24,'gun'),(7.07,6.77,'accent'),(7.36,7.26,'glass'),(7.81,10.06,'iron'),
    (8.14,10.16,'accent'),(8.14,10.88,'shell'),(7.72,11.4)],12,phase=.5,caps=(None,'slate'))
for s in both:
    # VHF aerials, access trunk and console-height glazing mullions.
    whip(39.1,22.03,s*3.88,3.1)
    box((36.6,13.47,s*4.3),(2.75,4.42,.97),'gun',front='panel')
    box((36.6,13.5,s*4.81),(1.72,3.8,.22),'accent')
for i in range(12):
    a=i*tau/12
    bar((36.6+7.25*sin(a+pi/12),17.81,7.25*cos(a+pi/12)),
        (36.6+7.83*sin(a+pi/12),20.96,7.83*cos(a+pi/12)),.26,'steel')
    box((36.6+sin(a)*7,18.42,cos(a)*7),(2.76,.36,.51),'warm',rot(a))
    if i%3==0:
        box((36.6+sin(a)*6.81,21,cos(a)*6.81),(3.3,.25,1.98),'cyan',rot(a))
rod((36.6,22,0),(36.6,25.74,0),.83,'iron',8,True)
lathe((36.6,24.34,0),[(1.48,0,'iron'),(2.64,.52,'shell'),(2.79,1.36,'accent'),(2.76,1.75,'ivory'),
    (2.39,2.6,'shell'),(1.53,3.12,'shell'),(.48,3.49)],12,caps=('iron','ivory'))
whip(32.8,22,1.34,7.74)
bulb(32.8,29.62,1.34)

# Heat exchangers and distribution lines at the road end of the terminal.
for s in both:
    x=33+s*4.42
    lathe((x,1.78,23.72),[(3.93,0,'iron'),(3.93,.89,'steel'),(3.36,1.24,'shell'),
        (3.36,7,'accent'),(3.36,7.8,'steel'),(2.96,8.57,'shell'),(1.42,9.16,'gun'),
        (1.42,9.56)],12,caps=(None,'vent'))
    pipe([(x,11.32,23.72),(x,12.69,23.72),(x,12.69,17.1),(x,4.62,17.1),(x,4.62,5.84)],.4)
    for i in range(4):
        a=pi*.5*i+.42
        box((x+3.23*sin(a),5.87,23.72+3.23*cos(a)),(.67,7.56,.66),'bronze',rot(a))

# Hooded area lights on slender telescoping masts outside both landing lanes.
for x,z in [(-47,24),(-47,-31),(45,12),(45,-28)]:
    lathe((x,1.66,z),[(1.41,0,'gun'),(1.04,1.36,'gold'),(.72,2.01,'steel'),(.51,7.1,'iron'),
        (.48,7.71,'steel'),(.33,12.64,'bronze'),(.86,13)],8,caps=(None,'steel'))
    for s in both:
        box((x+s*.91,15.03,z),(1.73,1.29,1.1),'gun',rot(-.35,'X'),front='white')
    bulb(x,15.61,z)
end()

# Retain a spaced-out Blender master for inspection. Export with zero pivots.
for i, obj in enumerate(bpy.context.scene.objects):
    obj.location=(i%4*125,i//4*120,0)
bpy.ops.wm.save_as_mainfile(filepath=str(work/'transfer-ports.blend'))
for obj in bpy.context.scene.objects:
    obj.location=(0,0,0)
    obj.select_set(obj.name!='Lighter')
bpy.ops.export_scene.gltf(filepath=str(root/'assets/models/props/transfer-berths.glb'),
    use_selection=True,export_format='GLB',export_image_format='AUTO',export_yup=True,
    export_animations=False,export_vertex_color='ACTIVE',export_texcoords=True,
    export_normals=True,export_materials='EXPORT',export_cameras=False,export_lights=False)
