"""Model and light each commodity independently. Run via python3 tools/icons/paintDock.py."""
from dockStudio import *


def base(w=3.9,d=2.35,c=steel):
    # Recessed fork pockets and laminated skid plates.
    for z,col in ((.09,iron),(.27,c),(.35,rubber)):
        box(0,0,z,w,d,.11,col,.025,clip=.15)
    for i in [-1,0,1]:
        box(i*w*.39,0,.18,w*(.14 if i else .34),d,.18,steel)
    for side in (-1,1):
        for x in (-w*.43,-w*.16,w*.16,w*.43):
            box(x,side*d*.5,.245,.21,.04,.075,orange)
    for i in range(9):
        box(-.22+.055*i,-d*.5-.01,.18,.018+rng.random()*.025,.026,.072,ivory)


def bolts(x,y,z,w,h):
    for i in (-1,1):
        for j in (-1,1):
            drum(x+i*w*.5,y,z+j*h*.5,.035,.025,silver,Y,6)


def plate(x,y,z,w,h,c,label,ink=white):
    box(x,y,z,w,.05,h,c,.014)
    text(label,x,y-.03,z,min(h*.84,1.27*w/len(label)),ink)
    bolts(x,y-.03,z,w-.1,h-.085)


def clamp(x,y,z):
    for dy,w,h,c in [(0,.23,.49,rubber),(-.035,.16,.34,silver),(-.07,.12,.19,iron),(-.083,.13,.06,orange)]:
        box(x,y+dy,z,w,.07,h,c)


def protein():
    base(3.88,2.38,orange)
    # Stacked foil ration bricks in waxed kraft sleeves and a thermal strap.
    for layer in range(2):
        for j in range(2):
            for i in range(3):
                x,y,z=1.25*(i-1),1.12*(j-.5),.78+.81*layer
                box(x,y,z,1.22,1.09,.785,ivory,.046,clip=.05)
                box(x,y,z+.145,1.23,1.10,.36,orange,.018,clip=.052)
                box(x,y,z-.18,1.23,1.10,.185,'62422c',.015,clip=.05)
                box(x,y,z+.39,.98,.85,.036,'c69f6a')
                for k in range(3):
                    box(x+.21,y+.09*k,z+.41,.26,.037,.012,iron)
                if j==0:
                    text('PRO·7',x,-1.12,z+.14,.26,rubber)
                    for k in range(6):
                        box(x-.22+k*.07,-1.12,z-.18,.025,.02,.10,white)
    for x in (-1.68,-.65,.65,1.68):
        box(x,0,2.02,.105,2.28,.05,teal)
        box(x,-1.136,1.18,.105,.05,1.68,teal)
        clamp(x,-1.17,.77)
    for y in (-1.04,1.04):
        box(0,y,2.0,3.8,.14,.08,sand)
    plate(.02,-1.17,1.17,.91,.39,ivory,'RATIONS',black)


def water():
    base(3.75,2.32,blue)
    for x in (-1.14,0,1.14):
        drum(x,0,1.39,.544,1.96,blue,b=.1)
        drum(x,0,1.48,.55,.72,'4ab8da')
        for z,r,h,c in [(.5,.57,.17,iron),(.73,.56,.11,silver),(1.05,.56,.08,white),(1.9,.56,.09,white),
                        (2.18,.56,.12,silver),(2.35,.42,.16,steel),(2.46,.24,.14,iron),(2.56,.18,.13,orange)]:
            drum(x,0,z,r,h,c)
        text('H2O',x,-.56,1.53,.29,navy)
        for i in range(4):
            box(x+.24,-.5,1.18+i*.06,.135 if i%2 else .09,.04,.027,navy)
        hose([(x,0,2.52),(x,.15,2.75),(x,.64,2.69),(x,.68,2.35)],.057,rubber)
    for x in (-1.8,1.8):
        for y in (-.87,.87):
            box(x,y,1.47,.14,.14,2.2,silver)
            box(x,y,2.46,.19,.19,.24,blue)
        for z in (.6,2.54):box(x,0,z,.14,1.74,.14,steel)
        beam((x,-.87,.62),(x,.87,2.46),.1,steel)
    for y in (-.87,.87):
        for z in (.63,2.14):box(0,y,z,3.67,.1,.107,navy)
    plate(0,-.935,.72,.92,.3,white,'AQUA',navy)


def medicine():
    base(3.88,2.32,white)
    for z,w,d,h,c in [(.54,3.72,2.18,.34,steel),(1.07,3.65,2.1,1.12,white),(1.47,3.7,2.14,.28,red),
                      (1.67,3.77,2.19,.095,rubber),(1.85,3.83,2.23,.29,white),(2,3.46,1.9,.11,silver)]:
        box(0,0,z,w,d,h,c,.052,clip=.18)
    for x in (-1.59,1.59):
        for y in (-1,1):box(x,y,1.14,.21,.25,1.43,iron,.05)
        clamp(x,-1.12,1.68)
        for y in (-.71,.71):box(x,y,2.05,.3,.28,.14,iron)
    for w,d in ((1.24,.39),(.39,1.24)):box(0,0,2.07+w*.004,w,d,.047,teal)
    for w,h in ((.76,.25),(.25,.76)):box(-.91,-1.075-w*.004,1.05,w,.034,h,teal)
    text('MED',.39,-1.09,1.46,.34,white)
    plate(.38,-1.09,.98,1.48,.51,navy,'-18 C',ice)
    for i in range(7):box(1.84,-.61+i*.2,1.06,.07,.092,.44,steel)
    for x in (-.48,.48):box(x,.71,2.18,.14,.22,.33,rubber)
    box(0,.71,2.32,1.08,.22,.14,iron)


def machinery():
    base(4,2.4,yellow)
    box(0,.27,1.21,3.54,1.43,1.53,'db8520',.09,clip=.28)
    for x in (-1.42,1.42):
        for z,r,c in [(1,.31,iron),(1.72,.38,steel)]:
            drum(x,-.34,z,r,.57,c,Y,8)
            drum(x,-.63,z,r*.78,.14,yellow,Y,8)
            drum(x,-.71,z,r*.55,.08,rubber,Y)
        for z in (.61,.85,1.09,1.33,1.57):
            box(x*1.28,.25,z,.15,.85,.11,iron)
        hose([(x,-.4,1.71),(x,.03,2.39),(x*.59,.54,2.43),(x*.48,.86,1.87)],.1,'d6834e')
    for y,r,h,c in [(0,1.04,1.5,iron),(-.49,1.12,.46,yellow),(-.74,1.03,.15,steel),
                    (-.83,.9,.09,silver),(-.88,.82,.055,black),(-.99,.39,.2,steel),
                    (-1.1,.29,.12,'b96f34'),(-1.18,.185,.07,rubber),(-1.22,.11,.08,silver)]:
        drum(0,y,1.49,r,h,c,Y,48)
    for i in range(16):
        a=i*tau/16
        drum(.97*cos(a),-.84,1.49+.97*sin(a),.053,.06,rubber,Y,6)
        beam((.29*cos(a),-1,1.49+.29*sin(a)),(.80*cos(a+.43),-.94,1.49+.8*sin(a+.43)),.1,silver,d=.052)
    for y in (-.17,.08,.33,.58):
        drum(0,y,1.49,1.08,.09,steel,Y)
    plate(1.39,-.66,.56,.67,.24,black,'TX 8')


def electronics():
    base(3.82,2.26,teal)
    for index in range(4):
        y=.83-index*.5
        z=1.48-index*.17
        box(-.43,y,z,2.39,.11,1.69,'096657',.02)
        for sign in (-1,1):
            box(-.43+sign*1.19,y,z,.078,.18,1.74,silver)
        box(-.43,y,z+.84,2.36,.15,.08,teal)
        for i in range(17):
            x=-1.42+i*.12
            box(x,y-.06,z+.69,.076,.02,.21,yellow)
            beam((x,y-.071,z+.59),(x+.16,y-.071,z+.38),.019,'f8ac26')
            box(x+.16,y-.074,z+.13,.023,.02,.51,'d99647')
        for x in (-1.24,-.58,.11):
            for dz in (-.35,.2):
                box(x,y-.105,z+dz,.47,.08,.39,black)
                box(x,y-.154,z+dz,.27,.029,.21,iron)
                for k in range(6):
                    for dy in (-.206,.206):
                        box(x-.17+.07*k,y-.11,z+dz+dy,.028,.05,.094,silver)
    for z in (.56,1.16,1.76):
        box(1.26,.04,z+.12,.82,1.96,.565,navy,.05,clip=.1)
        for j in range(7):
            box(1.69,-.68+j*.228,z+.12,.075,.09,.46,steel)
        for j in range(3):box(1.13,-.96,z+.04+j*.083,.33,.044,.027,ice)
        drum(1.49,-.96,z+.11,.068,.05,orange,Y)
    for x in (.99,1.18,1.37):
        hose([(x,-.67,2.1),(x,-.55,2.33),(x,.47,2.33),(x,.64,2.1)],.067,'cf7647')
    box(-.4,-.92,.61,2.51,.21,.38,iron)
    plate(-.36,-1.035,.61,1.12,.29,black,'CORE 64',ice)


def arms():
    base(3.85,2.22,red)
    box(0,.51,1.19,3.68,.74,1.66,iron,.06,clip=.1)
    for x in (-1.44,-.72,0,.72,1.44):
        for z,h,r,c in [(1.26,1.66,.3,'526153'),(.68,.27,.32,iron),(1.63,.19,.319,yellow),
                        (1.84,.12,.32,rubber),(2,.23,.31,red)]:
            drum(x,-.11,z,r,h,c)
        nose=bmesh.new()
        bmesh.ops.create_cone(nose,cap_ends=True,segments=24,radius1=.31,radius2=.057,depth=.475)
        data=bpy.data.meshes.new('ogive')
        nose.to_mesh(data)
        nose.free()
        put(data,(x,-.11,2.34),red,bevel=.024)
        drum(x,-.11,2.59,.069,.119,silver)
        for side in (-1,1):box(x+.28*side,-.11,.86,.11,.27,.78,steel)
    for x in (-1.77,1.77):
        box(x,0,1.08,.16,2,1.38,iron,.045,clip=.064)
        beam((x,-.94,.43),(x,.87,1.81),.12,silver)
    box(0,-.8,.82,3.49,.33,.82,rubber,.05)
    box(0,-.98,1.14,3.5,.04,.13,red)
    for i in range(16):box(-1.57+i*.21,-.98,.755,.102,.04,.41,yellow,.01,(0,.44,0))
    plate(0,-1.025,.82,1.58,.5,red,'DANGER')


def ore():
    base(3.72,2.25,rust)
    for i in range(31):
        x=rng.uniform(-1.39,1.39)
        y=rng.uniform(-.72,.72)
        z=.94+.75*i/30-.28*abs(x)
        bm=bmesh.new()
        bmesh.ops.create_icosphere(bm,subdivisions=3,radius=rng.uniform(.394,.695))
        for vertex in bm.verts:
            vertex.co*=rng.uniform(.836,1.139)
            vertex.co.z*=1.24
            # Keep loose fragments inside the bin, even on the front seam.
            vertex.co.x=max(-1.72-x,min(1.72-x,vertex.co.x))
            vertex.co.y=max(-.975-y,min(.975-y,vertex.co.y))
            vertex.co.z=max(.422-z,vertex.co.z)
        data=bpy.data.meshes.new('malachite')
        bm.to_mesh(data)
        bm.free()
        for c in ('6b4236','905432','38736a','325552','d18b50','554743'):
            data.materials.append(material(c))
        for face in data.polygons:
            v=face.center
            vein=sin(v.x*8+v.z*7+sin(v.y*6)+i)
            face.material_index=rng.choice((2,3,3) if vein<-.55 else (1,4,4) if vein>.86 else (0,0,1,5))
        put(data,(x,y,z),None)
    for side in (-1,1):
        for z,h,w,d,c in ((.73,.69,3.64,2.17,'864124'),(1.1,.115,3.85,2.31,yellow)):
            box(0,side*(d/2-.06),z,w,.14,h,c)
            box(side*(w/2-.06),0,z,.14,d,h,c)
        for x in (-1.71,-1.08,1.08,1.71):box(x,side*1.09,.73,.147,.13,.67,steel)
        for y in (-.88,0,.88):box(side*1.82,y,.74,.13,.125,.69,steel)
    plate(0,-1.115,.75,1.49,.44,sand,'CU 63',black)


def gold():
    base(3.95,2.42,'b0893c')
    box(0,0,.52,3.84,2.23,.29,'302443',.05,clip=.12)
    for j in range(4):
        for i in range(4-j):
            for sign in (-1,1):
                x,y,z=.9*(i-(3-j)/2),sign*.499,.84+j*.39
                v=[(a*w+x,b*d+y,z+h) for h,w,d in ((-.19,.439,.493),(.19,.349,.397))
                   for a,b in [(-1,-1),(1,-1),(1,1),(-1,1)]]
                mesh(v,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],
                     (0,0,0),'f8ac26',(0,0,0),.032)
                text('999',x,y-.105,z+.192,.162,'965219',(0,0,0))
                drum(x,y+.13,z+.19,.084,.013,'975116',n=6)
    for x in (-1.8,1.8):
        box(x,0,.69,.19,2.33,.68,iron,.034)
        for y in (-.97,.97):box(x,y,.76,.23,.25,.81,'ad782f')
    plate(0,-1.135,.51,1.35,.299,black,'Au   999.9',ember)


def luxuries():
    base(3.75,2.19,'a7743d')
    for x in (-1.68,1.68):
        box(x,0,.76,.24,2.13,.77,'522348',.06,clip=.09)
        box(x,0,1.16,.22,2.1,.075,'f8ac26')
    for j in range(2):
        for i,c in enumerate(('116a57','921c44','3d2881','126375')):
            x,y=(i-1.5)*.753,.48-j*.92
            f=1.05 if i in (1,2) else .91
            for z,h,r,col in [(.94,1.07,.346,c),(.58,.095,.35,'f8ac26'),(1.09,.57,.352,'e8c08a'),
                              (1.37,.06,.36,'f8ac26'),(1.51,.15,.316,c),(1.63,.13,.266,c),
                              (1.72,.115,.184,'f8ac26'),(1.96,.45,.118,c),(2.18,.175,.157,'f8ac26'),
                              (2.32,.132,.11,'3d1826'),(2.4,.15,.20,'f8ac26')]:
                drum(x,y,z*f,r,h*f,col,n=12,b=.029)
            drum(x,y-.345,1.09*f,.16,.03,'711c40',Y,8)
            drum(x,y-.36,1.09*f,.091,.026,'f8ac26',Y,4)
    for y in (-1,1):
        box(0,y,.548,3.54,.136,.346,'59294b')
        for z in (.429,.739):box(0,y,z,3.5,.15,.062,'f8ac26')
    for x in (-1.46,1.46):clamp(x,-1.06,.573)


def scrap():
    base(3.97,2.37,iron)
    for j in range(7):
        a=rng.uniform(-.16,.16)
        box(0,0,.46+.11*j,rng.uniform(3.08,3.67),rng.uniform(1.63,2.13),.112,
            rng.choice((rust,steel,iron,sand,navy)),.018,(0,.043*sin(j),a),clip=.28)
    for i in range(7):
        y,z=(i%4-1.5)*.45,1.41+i//4*.43
        x=rng.uniform(-.18,.14)
        drum(x,y,z,.235,3.11,rng.choice((rust,silver,steel)),X,16)
        drum(x+1.566,y,z,.168,.03,black,X,16)
    for x in (-1.09,1.09):
        box(x,0,2.1,.157,1.96,.064,yellow)
        for side in (-1,1):
            beam((x,side*.964,2.12),(x,side*1.159,.319),.145,yellow,d=.045)
        clamp(x,-1.11,.88)
    for y in (-.39,.39):
        drum(-.16,y,2.12,.46,.17,iron,n=16)
        drum(-.16,y,2.21,.23,.15,rust,n=12)
        drum(-.16,y,2.29,.138,.025,rubber,n=12)
        for i in range(13):
            a=i*tau/13
            box(-.16+.46*cos(a),y+.46*sin(a),2.12,.146,.1,.152,steel,.01,(0,0,a))
    for k,c in enumerate((orange,black,rust)):
        hose([(-1.48,.29,1.95),(-1,-.93,2.21),(-.52,-1.21,1.22-k*.19),(.69,-1.13,1.25),(1.41,-.43,1.84)],.051,c)
