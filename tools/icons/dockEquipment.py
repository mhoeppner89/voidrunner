"""Station hardware. All coordinates in the part's local frame, muzzle along -Y."""
from dockStudio import *

copper='cc7743'
brass='e1a545'
violet='7750cc'
mint='23cba2'
cream='e1d7bc'


def finish(grade):
    global tier,case,edge,trim
    tier=grade
    case,edge,trim=[(steel,iron,silver),('bdcdd2',navy,white),('282739','14121e',brass)][grade-1]


def barrel(x,y,z,r,length,body,glow=None,sides=20):
    drum(x,y,z,r,length,body,Y,sides)
    for dz,rad,c in ((.01,1.11,trim),(.055,.91,rubber),(.07,.53,glow or black)):
        drum(x,y-length/2-dz,z,r*rad,.044,c,Y,sides)


def cooling(x,y,z,n,c=black):
    for i in range(n):
        box(x,y+(i-(n-1)/2)*.113,z,.044,.055,.31,c,.007,(.22,0,0))


def collar(y,z,r,c):
    drum(0,y,z,r,.154,c,Y,12)
    for k in range(8):
        a=k*tau/8
        drum(.855*r*cos(a),y-.081,z+.855*r*sin(a),.041,.033,iron,Y,6)


def foot(z,r):
    for h,f,d,c in ((0,1,.21,edge),(.14,.92,.128,trim),(.27,.79,.19,rubber),(.412,.84,.13,case)):
        drum(0,0,z+h,r*f,d,c,n=16)
    for k in range(8):
        a=k*tau/8
        box(r*.797*cos(a),r*.797*sin(a),z+.285,.185,.053,.138,orange,.009,(0,0,a+pi/2))


def grip(x,y,z,length,c):
    for dy in (-.43,.43):box(x,y+dy*length,z,.112,.128,.26,c)
    box(x,y,z+.124,.128,length,.118,c)


def weapon(name):
    accent,glow={
        'pulse-cannon':(blue,ice),'beam-emitter':(red,signal),'gauss-cannon':(teal,'+57ffbe'),
        'ripper':(orange,ember),'ion-blaster':(violet,'+ce69ff'),'mortar':('b74324','+ff7f29'),
        'tracking-turret':(blue,ice),'pdc':(rust,ember),
        'frigate-battery':(red,signal),'cruiser-battery':(yellow,ice)
    }[name]
    turret=name in ('tracking-turret','pdc','frigate-battery','cruiser-battery')
    z=1.41 if turret else 1.17
    if turret:
        foot(.24,1.33)
        box(0,.15,.944,1.68,1.72,.56,iron,.12,clip=.36)
        for s in (-1,1):
            box(s*.922,.068,1.32,.37,1.3,1.27,case,.065,clip=.137)
            for x,r,c in ((1.135,.49,edge),(1.2,.371,trim),(1.26,.205,accent)):
                drum(s*x,0,1.415,r,.117,c,X,12)
        box(0,.26,z+.596,1.03,1.17,.493,edge,.065,clip=.18)
        barrel(.146,-.303,z+.59,.213,.194,trim,glow)
        for j in range(2):barrel(-.255,-.283,z+.485+j*.189,.073,.154,trim,signal)
        if name=='pdc':
            for i in range(6):
                a=tau*i/6
                barrel(.314*cos(a),-1.11,z+.314*sin(a),.133,2.19,iron)
            for y in (-1.84,-1,-.44):collar(y,z,.521,accent if y==-1 else trim)
        else:
            for x in (-.45,.45):
                barrel(x,-1,z,.182,2.41,iron,glow)
                drum(x,-.694,z,.306,1.48,accent,Y,12)
                for k in range(4):drum(x,-1.67+.224*k,z,.269,.094,trim,Y,12)
                if name=='frigate-battery':
                    barrel(x,-.88,z+.38,.132,2.21,steel,glow)
                if name=='cruiser-battery':
                    for s in (-1,1):box(x+s*.205,-1.263,z,.162,2.33,.342,case)
        if tier>1:
            for s in (-1,1):drum(.64*s,.56,2.34,.056,.96,trim)
        if tier==3:box(0,.46,2.374,1.348,.245,.178,accent)
        return
    # Breach, mounting shoe and power lines, with an individual firing end.
    box(0,.99,z,1.576,2.26,1.19,edge,.111,clip=.224)
    box(0,.86,z-.64,.95,1.58,.22,iron,.043,clip=.1)
    for s in (-1,1):
        box(s*.763,1,z+.021,.213,1.819,.911,case,.063,clip=.082)
        cooling(s*.873,1.44,z+.1,6)
        for j in range(3):box(s*.881,.389+j*.137,z+.16,.044,.069,.29,accent)
        hose([(s*.756,1.71,z-.292),(s*.941,1.5,z-.475),(s*.835,.041,z-.492),(s*.43,-.44,z-.1)],.067,copper)
        for y in (.22,1.87):drum(s*.897,y,z-.18,.057,.086,trim,X,6)
    box(0,1,z+.563,1.27,2.02,.246,accent,.043,clip=.17)
    if name in ('pulse-cannon','ripper'):
        for k in range(6):
            box(0,.851+.191*k,z+.731,.912,.092,.146,edge)
    elif name in ('mortar','ion-blaster'):
        drum(0,1.287,z+.741,.429,.173,trim,n=12)
        drum(0,1.287,z+.831,.314,.076,edge,n=12)
        drum(0,1.287,z+.879,.216,.041,glow,n=12)
    else:
        box(0,1.271,z+.72,.615,1.34,.173,trim,.04,clip=.2)
        box(0,1.271,z+.82,.422,1.05,.061,edge,.024,clip=.114)
        for k in range(4):box(0,.943+.162*k,z+.858,.256,.077,.038,glow)
    for i in range(5):box(.881,.333+i*.091,z-.139,.052,.045,.089,silver)
    for j in range(tier):
        box(0,.24+j*.124,z+.697,.831,.067,.034,trim)
    if tier>=2:
        for s in (-1,1):
            barrel(s*.574,.99,z+.627,.135,2.08,edge,glow)
            if tier==3:barrel(s*.85,.775,z-.074,.116,2.42,brass,glow)
    collar(-.132,z,.76,trim)
    if name=='pulse-cannon':
        barrel(0,-1.27,z,.315,2.34,iron,glow)
        for j in range(5):drum(0,-.45-j*.26,z,.495,.161,accent if j%2==0 else trim,Y,12)
        for s in (-1,1):box(s*.41,-1.024,z,.124,1.492,.233,glow)
        collar(-2.01,z,.412,case)
    elif name=='beam-emitter':
        barrel(0,-1.176,z,.418,2.011,accent,glow)
        for i in range(6):
            a=tau*i/6
            box(.443*cos(a),-1.162,z+.443*sin(a),.203,1.69,.258,case,.043,(0,-a,0))
        collar(-.455,z,.617,edge)
        collar(-1.899,z,.609,trim)
        drum(0,-2.262,z,.329,.046,glow,Y)
        drum(0,-2.295,z,.267,.034,edge,Y)
        drum(0,-2.325,z,.181,.039,red,Y)
        drum(0,-2.354,z,.122,.022,ember,Y)
    elif name=='gauss-cannon':
        barrel(0,-1.179,z,.201,1.982,black,glow)
        for s in (-1,1):
            box(.321*s,-1.34,z,.217,2.535,.44,case,.06,clip=.085)
            box(.205*s,-1.33,z+.177,.051,2.38,.096,glow)
            for k in range(8):
                box(.447*s,-.34-k*.198,z,.144,.123,.601,accent if k%2 else copper)
    elif name=='ripper':
        for k in range(7):
            a=tau*k/6
            barrel(.403*cos(a) if k<6 else 0,-1.02,z+(.403*sin(a) if k<6 else 0),.174,1.836,steel)
        collar(-1.57,z,.671,accent)
        collar(-.59,z,.704,iron)
    elif name=='ion-blaster':
        barrel(0,-1.24,z,.34,2.218,glow,glow)
        for j in range(8):
            drum(0,-.31-j*.273,z,.385+.32*sin(j*pi/7),.136,trim if j%2 else accent,Y,16)
        for s in (-1,1):
            hose([(s*.42,.36,z+.53),(s*.61,-.58,z+.61),(s*.46,-1.7,z+.47),(s*.17,-2.22,z+.181)],.057,accent)
    elif name=='mortar':
        barrel(0,-.916,z,.722,1.537,edge,glow,12)
        for j in range(9):
            a=j*tau/9
            box(.718*cos(a),-.91,z+.718*sin(a),.162,1.123,.365,accent,.043,(0,-a,0))
        collar(-1.467,z,.849,trim)
        drum(0,-1.773,z,.482,.065,glow,Y,12)
        drum(0,-1.823,z,.353,.054,'ffbd63',Y,12)


def cone(x,y,z,r,tip,h,c,rot=Y):
    shape=bmesh.new()
    bmesh.ops.create_cone(shape,cap_ends=True,segments=24,radius1=r,radius2=tip,depth=h)
    data=bpy.data.meshes.new('taper')
    shape.to_mesh(data)
    shape.free()
    put(data,(x,y,z),c,rot,.012)


def rack(name):
    swarm='swarm' in name
    torpedo=name=='torpedo-launcher'
    snare=name=='snare-launcher'
    shield=name.startswith('shield')
    accent=blue if shield else violet if snare else orange if torpedo else red
    glow=ice if shield else '+e567ff' if snare else ember
    length=2.79 if torpedo else 2.192
    box(0,.695,1.2,2.033,length,1.733,edge,.103,clip=.204)
    box(0,.689,2.094,1.751,length-.117,.19,case,.043,clip=.177)
    box(0,.621,2.219,.526,1.924,.109,trim,.037,clip=.124)
    for k in range(tier):box(0,.019+.211*k,2.281,.415,.103,.071,accent)
    for s in (-1,1):
        box(s*1.044,.701,1.21,.154,length-.247,1.372,case,.076)
        for h in (.696,1.716):
            box(s*1.145,.735,h,.078,length-.496,.143,trim)
        cooling(s*1.13,1.126,1.24,6)
        for k in range(3):box(s*1.133,.059+.16*k,1.244,.087,.089,.37,accent,.011,(.22,0,0))
        if tier>=2:barrel(s*.793,.287,2.115,.114,1.99,trim,glow)
        if tier==3:barrel(s*1.137,.487,.825,.091,2.422,brass,glow)
    for x,z in ([(i*.469,1.211+j*.46) for i in (-1,1) for j in (-1,1)] if swarm else [(0,1.19)]):
        r=.359 if swarm else .731
        front=-.502 if not torpedo else -.749
        drum(x,front,z,r*1.22,.373,trim,Y,12)
        drum(x,front-.118,z,r*1.071,.294,rubber,Y,16)
        drum(x,front-.54,z,r*.799,.919,cream if not shield else '92c9ea',Y)
        for k in range(2):
            drum(x,front-.514-.135*k,z,r*.817,.083,accent,Y)
        if snare:
            for k in range(6):
                a=tau*k/6
                barrel(x+r*.71*cos(a),-1.071,z+r*.71*sin(a),.128,1.36,case,glow)
            barrel(x,-1.47,z,.36,.91,accent,glow)
        elif torpedo:
            drum(x,-1.74,z,.631,.331,accent,Y,12)
            cone(x,-2.158,z,.604,.389,.531,iron)
            drum(x,-2.43,z,.308,.065,trim,Y)
            drum(x,-2.479,z,.19,.075,glow,Y)
        else:
            cone(x,front-1.264,z,r*.811,r*.17,.584,accent)
            drum(x,front-1.587,z,r*.153,.133,glow,Y)
            for s in (-1,1):
                box(x+s*r*.795,front-.57,z,.21*r,.791,.106,iron)


def drone(name):
    repair=name=='repair-drone'
    miner=name=='mining-drone'
    accent=teal if repair else yellow if miner else red
    body=white if repair else iron
    box(0,0,1.316,1.644,1.815,1.188,body,.18,clip=.48)
    box(0,0,1.722,1.694,1.821,.449,accent,.091,clip=.413)
    box(0,.038,1.998,1.06,1.176,.181,steel,.037,clip=.335)
    drum(0,-.939,1.365,.443,.253,trim,Y,12)
    barrel(0,-1.092,1.365,.345,.18,rubber,ice if repair else ember if miner else signal)
    for s in (-1,1):
        # Paired ducted jets and folding tool arms.
        beam((0,.148,1.64),(s*1.52,.118,1.625),.292,edge)
        for z,r,h,c in [(1.26,.452,.481,iron),(1.621,.588,.454,accent),(1.891,.616,.151,trim),
                        (1.983,.517,.059,rubber),(2.024,.207,.079,steel),(1.028,.389,.095,ice)]:
            drum(s*1.49,.192,z,r,h,c,n=16)
        for j in range(6):
            a=tau*j/6
            box(s*1.49+.32*cos(a),.192+.32*sin(a),2.02,.332,.091,.064,steel,rot=(0,0,a+.27))
        beam((s*.597,-.106,1.01),(s*1.212,-.537,.637),.21,steel)
        beam((s*1.212,-.537,.637),(s*.913,-1.341,.724),.178,accent)
        drum(s*1.212,-.537,.637,.225,.282,accent,X,12)
        if miner:
            cone(s*.915,-1.647,.724,.249,.029,.628,steel)
            for k in range(4):drum(s*.915,-1.401-k*.115,.724,.263-.04*k,.066,brass,Y,12)
        elif repair:
            for j in (-1,1):
                beam((s*.913,-1.31,.724),(s*.913+j*.201,-1.58,.724),.094,iron)
                beam((s*.913+j*.201,-1.58,.724),(s*.913+j*.126,-1.82,.724),.084,teal)
        else:
            for j in (-1,1):barrel(s*.913+j*.117,-1.373,.73,.106,1.047,steel,signal)
        if not miner:
            beam((s*.374,.45,1.72),(s*.696,.659,2.552),.068,trim,True)
            drum(s*.696,.659,2.552,.064,.148,accent)
    if repair:
        box(0,0,2.102,.777,.263,.062,teal)
        box(0,0,2.106,.263,.777,.063,teal)


def power(name):
    capacitors=name=='capacitor-bank'
    reactor=name=='sustained-reactor'
    boost=name=='recovery-shield'
    capital=name=='capital-shield-generator'
    color=orange if reactor else yellow if capacitors else teal if boost else violet if capital else blue
    glow=ember if reactor or capacitors else '+72ff94' if boost else '+e279ff' if capital else ice
    if capacitors:
        box(0,0,.451,3.722,2.1,.427,edge,.088,clip=.186)
        for i in range(4):
            for j in (-1,1):
                x,y=(i-1.5)*.873,.502*j
                for z,h,r,c in [(1.397,1.52,.411,case),(1.41,.7,.418,color),(2.18,.167,.349,edge),
                                (2.31,.105,.209,trim),(2.411,.144,.123,copper)]:
                    drum(x,y,z,r,h,c)
                for k in range(tier):drum(x,y,1.27+.133*k,.422,.069,iron)
                box(x,0,2.417,.16,1.14,.081,copper)
        for s in (-1,1):
            box(0,s*.939,.924,3.699,.13,.282,trim)
            box(s*1.79,0,1.373,.101,1.97,1.59,edge)
        return
    foot(.251,1.341)
    drum(0,0,1.434,.801,1.57,glow)
    if reactor:
        for i in range(8):
            a=tau*i/8
            x,y=cos(a),sin(a)
            drum(x,y,1.472,.238,1.497,copper,n=12)
            for k in range(3+tier):drum(x,y,.968+k*.207,.263,.102,edge,n=12)
        for z in (.81,2.112):drum(0,0,z,1.281,.226,case,n=12)
    else:
        for i in range(3+tier):
            drum(0,0,.819+i*1.244/(2+tier),1.136,.186,case if i%2 else edge,n=12)
        for i in range(3 if boost else 6):
            a=tau*i/(3 if boost else 6)
            x,y=cos(a),sin(a)
            box(x,y,1.442,.383,.471,1.652,color,.061,(0,0,a),clip=.089)
            if capital:
                drum(1.38*x,1.38*y,1.63,.163,2.214,trim,n=8)
                drum(1.38*x,1.38*y,2.64,.173,.217,glow)
            if boost:
                hose([(1.1*x,1.1*y,.83),(1.56*x,1.56*y,1.39),(1.44*x,1.44*y,2.06),(.56*x,.56*y,2.31)],.096,copper)
    for z,r,h,c in [(2.196,1.043,.232,color),(2.327,.811,.144,trim),(2.414,.664,.074,rubber),
                    (2.46,.498,.063,glow),(2.497,.333,.062,edge),(2.549,.214,.092,glow)]:
        drum(0,0,z,r,h,c,n=16)


def drive(name):
    single=name=='engine-mk2'
    for x in ([0] if single else [-.852,.852]):
        r=1.087 if single else .725
        for y,f,d,c in [(.424,.87,2.034,edge),(.876,1.052,.827,case),(.868,1.06,.243,orange),
                        (-.457,1.03,.236,trim),(-.623,.871,.143,blue)]:
            drum(x,y,1.393,r*f,d,c,Y,16)
        for k in range(12):
            a=tau*k/12
            box(x+r*.932*cos(a),-.02,1.393+r*.932*sin(a),.156,.767,r*.341,copper,.021,(0,-a,0))
        cone(x,-1.106,1.393,r*.653,r*1.046,.939,case)
        for k in range(tier):drum(x,-1.19-.145*k,1.393,r*(.948+.066*k),.083,trim,Y,16)
        for y,f,c in ((-1.599,.953,iron),(-1.627,.806,black),(-1.67,.689,blue),(-1.713,.558,ice),(-1.751,.43,teal),(-1.79,.366,ice)):
            drum(x,y,1.393,r*f,.059,c,Y,16)
        if single:
            for s in (-1,1):
                barrel(s*1.194,.126,1.35,.265,1.752,steel,ice)
                hose([(s*.64,1.28,1.81),(s*1.31,1.11,1.96),(s*1.36,-.251,1.765),(s*1.117,-.47,1.51)],.105,copper)
        else:
            barrel(0,.146,1.929,.389,1.58,case,ice,12)
            barrel(0,.146,.861,.389,1.58,case,ice,12)


def panel(name):
    if name=='cargo-pods':
        for s in (-1,1):
            x=s*.919
            box(x,0,1.22,1.746,2.49,1.855,edge,.14,clip=.324)
            box(x,-1.242,1.22,1.107,.171,1.317,case,.066)
            for i in range(5):box(x,-1.348,.796+i*.207,.891,.07,.111,'a15427')
            for k in range(tier):box(x-.239+k*.23,-1.386,1.778,.106,.066,.192,ember)
            for v in (-.717,.717):
                box(x,v,1.256,1.851,.194,1.952,trim,.04,clip=.083)
            box(x,.008,2.184,1.387,1.178,.18,orange,.045,clip=.186)
            grip(x,0,2.35,.821,edge)
        return
    # Overlapping ablative plates keyed to a common spine.
    for i in range(3):
        y,z=(i-1)*.86,.706+i*.48
        for x in (-.844,.844):
            for h,w,d,c in ((0,1.663,1.408,edge),(.211,1.585,1.319,case),(.39,1.36,1.106,trim)):
                box(x,y,z+h,w,d,.224,c,.068,(.31,0,0),clip=.245)
            for j in (-1,1):
                drum(x+.477*j,y-.278,z+.426,.081,.067,iron,(.31,0,0),6)
            for k in range(tier):box(x,y-.333+.16*k,z+.406+.05*k,.614,.072,.029,orange,rot=(.31,0,0))


def sensor(name):
    foot(.246,1.179)
    if name=='flight-computer':
        # Recessed gyro with an illuminated horizon and stacked processing cards.
        box(0,.1,1.4,2.6,1.82,1.64,case,.08,clip=.23)
        for side in (-1,1):
            box(side*1.27,.1,1.42,.27,1.58,1.22,edge,.035)
            for k in range(6):
                box(side*1.44,.24*k-.51,1.45,.115,.104,.96,trim,.012)
            box(side*1.03,-.84,1.43,.24,.14,1.29,rubber,.02)
            for k in range(4):
                box(side*1.03,-.93,1.06+k*.21,.13,.048,.095,ice if k<tier else iron)
        for i in range(tier):
            box(0,.5-i*.43,2.26,1.98,.32,.27,edge,.04,clip=.08)
            box(0,.5-i*.43,2.40,1.68,.125,.054,teal)
        for y,r,c in ((-.86,.92,edge),(-.98,.82,trim),(-1.06,.745,black),(-1.13,.636,teal),(-1.19,.55,navy)):
            drum(0,y,1.43,r,.13,c,Y,24)
        for k in range(12):
            a=tau*k/12
            box(.683*cos(a),-1.22,1.43+.683*sin(a),.13,.04,.055,ice if k%3==0 else silver,.006,(0,-a,0))
        for s in (-1,1):
            box(s*.31,-1.29,1.43,.38,.04,.069,ember,.008)
        beam((-.15,-1.29,1.34),(0,-1.29,1.59),.075,ice)
        beam((0,-1.29,1.59),(.15,-1.29,1.34),.075,ice)
        return
    if name=='radar-mk2':
        box(0,.158,1.096,.897,1.073,.918,case,.128,clip=.226)
        # Parabolic receiver with alternating metal gores and a tripod feed.
        n=32
        vertices=[(0,-.168,1.578)]
        for j in range(1,7):
            r=j*.234
            for i in range(n):
                x,y=r*cos(tau*i/n),r*sin(tau*i/n)
                vertices.append((x,-.168+.61*y-.237*r*r,1.578+.79*y+.155*r*r))
        faces=[(0,i+1,(i+1)%n+1) for i in range(n)]
        for j in range(5):
            for i in range(n):
                a,b=j*n+i+1,j*n+(i+1)%n+1
                faces.append((a,a+n,b+n,b))
        dish=mesh(vertices,faces,(0,0,0),case,(0,0,0),0)
        dish.data.materials.append(material(silver))
        for f in dish.data.polygons:f.material_index=f.index%2
        dish.modifiers.new('rim','SOLIDIFY').thickness=.052
        for i in (0,10,21):
            beam(vertices[1+n*5+i],(0,-1.365,2.304),.071,trim,True)
        drum(0,-1.412,2.335,.198,.427,orange,(.947,0,0),12)
        for i in range(tier):drum(-.33+i*.33,-.177,1.62,.092,.271,edge,Y)
        return
    tractor=name=='loot-collector'
    salvage=name=='salvage-mk2'
    flares=name=='countermeasures'
    accent=orange if salvage or flares else teal if tractor else red
    box(0,.22,1.451,2.041,1.873,1.527,case,.12,clip=.304)
    for s in (-1,1):
        drum(s*1.037,.122,1.471,.554,.184,edge,X,12)
        drum(s*1.167,.122,1.471,.378,.155,trim,X,12)
        drum(s*1.26,.122,1.471,.221,.103,accent,X,12)
        if tractor or salvage:
            beam((s*1.13,.089,1.227),(s*1.449,-.942,1.589),.232,trim)
            barrel(s*1.39,-1.03,1.583,.243,.757,accent,ice if tractor else ember)
    if tractor:
        barrel(0,-.91,1.48,.748,.901,edge,ice,12)
        for i in range(3):drum(0,-1.419-.039*i,1.48,.598-.154*i,.042,teal if i==1 else ice,Y)
    elif flares:
        for i in range(4):
            for j in range(3):barrel((i-1.5)*.445,-.831,.981+j*.469,.19,.772,iron,orange if j==2 else None,8)
    else:
        for i in (-1,1):
            barrel(i*.46,-.931,1.536,.366,.788,edge,ember if salvage else signal)
            drum(i*.46,-1.438,1.536,.121,.071,white,Y)
        if salvage:
            for k in range(4):box(0,-.87,1.025+k*.071,1.31,.14,.037,orange)
        else:barrel(0,-.697,2.118,.191,.726,accent,signal)
    for k in range(tier):
        box(0,.071+k*.266,2.254,1.526,.164,.149,accent,clip=.074)


def system(name):
    if name in ('capacitor-bank','sustained-reactor','recovery-shield','shield-mk2','capital-shield-generator'):
        power(name)
    elif name in ('engine-mk2','thrusters-mk2'):
        drive(name)
    elif name in ('cargo-pods','armor-mk2'):
        panel(name)
    else:
        sensor(name)


def ball(x,y,z,r,c,rot=(0,0,0),flat=1):
    shape=bmesh.new()
    bmesh.ops.create_icosphere(shape,subdivisions=2,radius=r)
    data=bpy.data.meshes.new('ball')
    shape.to_mesh(data)
    shape.free()
    ob=put(data,(x,y,z),c,rot)
    ob.scale.z=flat
    return ob


def ring(x,y,z,r,tube,c,rot=(0,0,0),n=28,m=8):
    points,faces=[],[]
    for i in range(n):
        a=tau*i/n
        for j in range(m):
            b=tau*j/m
            points.append(((r+tube*cos(b))*cos(a),(r+tube*cos(b))*sin(a),tube*sin(b)))
            faces.append((i*m+j,(i+1)%n*m+j,(i+1)%n*m+(j+1)%m,i*m+(j+1)%m))
    ob=mesh(points,faces,(x,y,z),c,rot,0)
    for f in ob.data.polygons:f.use_smooth=True
    return ob


def swing(build,pivot,angles):
    """Build around the pivot at rest, then turn the finished assembly on it."""
    before=set(scene.collection.objects)
    build()
    pivot=Vector(pivot)
    turn=Matrix.Translation(pivot)
    for angle,axis in zip(angles,'XYZ'):turn=turn@Matrix.Rotation(angle,4,axis)
    turn=turn@Matrix.Translation(-pivot)
    for ob in set(scene.collection.objects)-before:ob.matrix_basis=turn@ob.matrix_basis


def missile_magazine():
    # Open loading cradle: capped canisters on two stepped shelves, one feed rail.
    n=1+tier
    pitch=.94
    half=n*pitch/2
    box(0,.32,.3,2*half+.62,3.1,.3,edge,.07,clip=.2)
    box(0,.32,.49,2*half+.3,2.8,.1,trim,.03,clip=.15)
    box(0,1.02,1.12,2*half+.12,1.66,1.05,edge,.05)
    box(0,.17,1.12,2*half-.1,.06,.8,case,.02)
    for shelf,(y,z) in enumerate(((0,.98),(.92,2.08))):
        for i in range(n):
            x=(i-(n-1)/2)*pitch
            drum(x,y+.1,z,.405,2.16,cream,Y,16)
            for dy,c in ((-.62,red),(-.42,red),(.92,iron)):drum(x,y+dy,z,.418,.1,c,Y,16)
            drum(x,y-1.02,z,.436,.2,trim,Y,12)
            cone(x,y-1.33,z,.345,.075,.46,red)
            drum(x,y-1.59,z,.07,.1,ember,Y,12)
        # Shared clamp bar with one latch per canister.
        box(0,y+.12,z+.41,2*half+.06,.27,.13,case,.03)
        for i in range(n):
            x=(i-(n-1)/2)*pitch
            box(x,y+.12,z+.5,.34,.36,.1,orange,.03)
    for s in (-1,1):
        x=s*(half+.15)
        extrusion([(-1.02,.45),(1.86,.45),(1.86,2.72),(.62,2.72),(.3,1.62),(-1.02,1.62)],.17,(x,0,0),case,(pi/2,0,pi/2),.04)
        for y,z in ((-.8,.66),(1.6,.66),(1.6,2.48),(.86,2.48),(-.8,1.4)):drum(x+s*.1,y,z,.075,.07,iron,X,6)
        for k in range(3):box(x+s*.1,.62+.26*k,1.02,.05,.13,.62,red,.01,(.25,0,0))
    if tier>=2:
        for s in (-1,1):
            hose([(s*(half+.24),1.55,.6),(s*(half+.43),.7,.72),(s*(half+.36),-.35,.62),(s*(half+.1),-1.02,.5)],.075,copper)
    if tier==3:
        for s in (-1,1):barrel(s*(half+.27),.95,2.55,.115,1.9,brass,ember)


def torpedo_magazine():
    # Revolver cradle. The fat, blunt rounds keep the torpedo launcher's colours.
    count=(3,4,5)[tier-1]
    z,reach,r=1.66,(.72,.83,.93)[tier-1],(.6,.565,.525)[tier-1]
    shell=reach+r+.13
    for y in (-.05,1.5):
        box(0,y,.27,2.7,.5,.3,edge,.07,clip=.12)
        for s in (-1,1):
            beam((s*1.15,y,.35),(s*shell*.86,y,z-.52),.3,case,d=.42)
            drum(s*1.12,y-.27,.36,.09,.07,iron,Y,6)
    for s in (-1,1):box(s*1.1,.72,.29,.34,1.9,.2,iron,.04)
    drum(0,.95,z,shell-.02,1.42,edge,Y,20)
    for y,w,c in ((1.62,.2,trim),(.95,.24,orange),(.22,.24,trim)):drum(0,y,z,shell+.06,w,c,Y,20)
    for k in range(10):
        a=tau*k/10
        box((shell+.015)*cos(a),.6,z+(shell+.015)*sin(a),.13,.46,.34,case,.03,(0,-a,0))
        drum((shell-.1)*cos(a),.08,z+(shell-.1)*sin(a),.05,.05,iron,Y,6)
    drum(0,.08,z,shell-.17,.05,black,Y,20)
    for k in range(count):
        a=pi/2+tau*k/count
        x,h=reach*cos(a),z+reach*sin(a)
        drum(x,.03,h,r*1.05,.12,trim,Y,16)
        drum(x,-.5,h,r*.93,1.1,cream,Y,20)
        for y in (-.36,-.56):drum(x,y,h,r*.95,.1,orange,Y,20)
        drum(x,-.98,h,r*.96,.24,orange,Y,16)
        cone(x,-1.27,h,r*.9,r*.52,.38,iron)
        drum(x,-1.48,h,r*.46,.07,trim,Y,16)
        drum(x,-1.52,h,r*.29,.07,ember,Y,16)
    drum(0,-.2,z,.2,.65,brass,Y,8)
    drum(0,-.55,z,.12,.1,ember,Y,8)
    if tier>=2:
        box(0,.95,z+shell+.17,.62,1.24,.27,case,.05,clip=.12)
        for k in range(tier):box(0,.62+.3*k,z+shell+.33,.4,.13,.06,orange,.01)
    if tier==3:
        for s in (-1,1):barrel(s*(shell+.12),.62,z+.2,.13,1.9,brass,ember)


cyan='~00b8ea'


def shield_reserve():
    # Charge columns in a break-glass frame, their terminals joined by an arc.
    layout={1:[(-.86,0),(.86,0)],2:[(-1.12,.32),(1.12,.32),(0,-.52)],
            3:[(-1.2,.7),(1.2,.7),(-.92,-.62),(.92,-.62)]}[tier]
    box(0,.05,.3,3.75,2.75,.38,edge,.08,clip=.45)
    box(0,.05,.53,3.4,2.4,.12,trim,.03,clip=.4)
    box(0,.05,.61,3.16,2.16,.08,rubber,.02,clip=.36)
    for k in range(7):box((k-3)*.42,-1.34,.3,.13,.05,.3,yellow,.01,(0,.5,0))
    high=2.62
    for x,y in layout:
        drum(x,y,.75,.62,.24,case,n=12)
        drum(x,y,.9,.5,.1,trim,n=12)
        drum(x,y,1.66,.27,1.6,navy,n=12)
        for k in range(5):
            ring(x,y,1.07+k*.27,.41,.135 if k%2==0 else .085,cyan if k%2==0 else trim)
        drum(x,y,high-.17,.47,.16,case,n=12)
        drum(x,y,high-.04,.32,.12,trim,n=12)
        ball(x,y,high+.23,.29,'~22c0ff')
    # Lightning between the charged terminals.
    pairs=[(0,1)] if tier==1 else [(0,2),(2,1)] if tier==2 else [(0,1),(2,3),(0,3)]
    for a,b in pairs:
        p,q=Vector((*layout[a],high+.23)),Vector((*layout[b],high+.23))
        path=[p.lerp(q,t)+Vector((0,0,d)) for t,d in ((0,0),(.24,.25),(.42,-.03),(.6,.3),(.77,.04),(1,0))]
        for u,v in zip(path,path[1:]):beam(u,v,.1,'~3fd8ff',True)
    # The emergency release.
    x=0 if tier==1 else 1.32 if tier==2 else 0
    y=-.86 if tier!=3 else -1.0
    box(x,y,.82,.54,.42,.4,red,.05,clip=.07)
    box(x,y-.22,.86,.3,.05,.18,white,.01)
    if tier>=2:
        for s in (-1,1):hose([(s*1.55,-.7,.62),(s*1.79,-.2,.86),(s*1.79,.5,.92),(s*1.5,.95,.66)],.085,copper)
    if tier==3:
        for s in (-1,1):
            for y in (-1.02,1.12):
                drum(s*1.62,y,1.5,.085,1.9,brass,n=8)
                drum(s*1.62,y,2.48,.12,.12,cyan,n=8)


def vector_nozzle():
    # A gimballed bell caught mid-deflection: yoke, ball joint, rams and petals.
    z=1.62
    box(0,1.72,z,2.5,.4,2.5,edge,.1,(0,0,0))
    drum(0,1.44,z,1.13,.22,trim,Y,16)
    drum(0,1.2,z,.98,.34,case,Y,16)
    for k in range(8):
        a=tau*(k+.5)/8
        drum(1.02*cos(a),1.32,z+1.02*sin(a),.09,.1,iron,Y,6)
    for x in (-1,1):
        for h in (-1,1):
            drum(x*1.03,1.49,z+h*1.03,.13,.1,brass,Y,6)
    drum(0,.93,z,.62,.32,rubber,Y,16)
    ball(0,.52,z,.72,silver)
    pivot=(0,.52,z)
    turn=(.3,0,-.5)

    def bell():
        ring(0,.4,z,.83,.13,orange,Y,24)
        drum(0,.12,z,.66,.42,edge,Y,16)
        drum(0,-.1,z,.78,.16,trim,Y,16)
        cone(0,-.74,z,.62,1.0,1.2,iron)
        for k in range(12):
            # Overlapping petals follow the bell's flare.
            a=tau*k/12
            u=Vector((cos(a),0,sin(a)))
            p=Vector((0,-.16,z))+u*.72
            q=Vector((0,-1.4,z))+u*1.1
            mid=(p+q)/2
            data=box(0,0,0,.46,.13,(q-p).length,case if k%2 else (steel,silver,'474b66')[tier-1],.035)
            along=(p-q).normalized()
            side=along.cross(u).normalized()
            out=side.cross(along)
            m=Matrix((side,out,along)).transposed().to_4x4()
            m.translation=mid
            data.matrix_basis=m
        ring(0,-1.42,z,1.08,.115,trim,Y,24)
        for y,r,c in ((-1.33,.99,black),(-1.36,.8,blue),(-1.39,.62,'+22b4ff'),(-1.42,.38,'+bdf4ff')):
            drum(0,y,z,r,.05,c,Y,20)
        for k in range(tier-1):ring(0,-.44-.38*k,z,.9+.12*k,.075,orange if tier==2 else brass,Y,24)
    swing(bell,pivot,turn)
    m=Matrix.Translation(pivot)@Matrix.Rotation(turn[0],4,'X')@Matrix.Rotation(turn[2],4,'Z')@Matrix.Translation(-Vector(pivot))
    # Hydraulic rams: each stroke really ends on the deflected collar.
    mounts=[pi*.25,pi*.75,pi*1.25,pi*1.75]
    for a in mounts:
        root=Vector((1.22*cos(a),1.36,z+1.22*sin(a)))
        head=m@Vector((.95*cos(a),-.22,z+.95*sin(a)))
        joint=root.lerp(head,.56)
        beam(root,joint,.27,orange,True)
        beam(joint,head,.13,'dfe9ee',True)
        ball(*root,.17,iron)
        ball(*head,.15,iron)
    if tier>=2:
        for s in (-1,1):hose([(s*.75,1.4,z+1.1),(s*.95,.9,z+1.42),(s*.6,.3,z+1.2),(s*.3,.1,z+.66)],.075,copper)
    if tier==3:
        for s in (-1,1):
            barrel(s*1.42,1.12,z,.27,1.05,brass,ice)
            box(s*1.3,1.68,z,.45,.3,.7,case,.04)


amber='~ffa400'


def ship_outline(x,y,z,k,w,full):
    """An amber wireframe fighter, nose along -Y: the return the radar sees."""
    def at(a,b,c):return (x+a*k,y+b*k,z+c*k)
    nose,tail,top=at(0,-1.55,0),at(0,.95,.05),at(0,.2,.46)
    lines=[]
    for s in (-1,1):
        shoulder,tip,back,hip=at(s*.33,-.2,0),at(s*1.5,.82,-.06),at(s*1.28,1.12,-.06),at(s*.36,.72,0)
        lines+=[(nose,shoulder),(shoulder,tip),(tip,back),(back,hip),(hip,tail),(shoulder,top),(hip,top)]
        if full:lines+=[(shoulder,hip),(at(s*.9,.31,-.03),at(s*.8,.92,-.03))]
    lines+=[(nose,top),(top,tail)]
    for a,b in lines:beam(a,b,w,amber,True)
    for p in (nose,at(1.5,.82,-.06),at(-1.5,.82,-.06),top):ball(*p,w*1.05,'~ffd24a')


def decoy():
    # Pop-out projector with folding reflector petals; a false ship above it.
    drum(0,0,.3,1.22,.34,edge,n=8)
    drum(0,0,.5,1.08,.1,trim,n=8)
    drum(0,0,.74,.86,.4,case,n=8)
    for k in range(8):
        a=tau*(k+.5)/8
        box(.83*cos(a),.83*sin(a),.74,.06,.3,.2,'e8860f' if k%2 else rubber,.01,(0,0,a))
    drum(0,0,.99,.7,.12,edge,n=16)
    ring(0,0,1.06,.54,.075,amber)
    drum(0,0,1.06,.42,.06,black,n=16)
    drum(0,0,1.12,.23,.14,trim,n=12)
    ball(0,0,1.22,.19,'+ffcf73')
    # Faceted radar reflectors fold out like a flower.
    petals=(4,6,8)[tier-1]
    for k in range(petals):
        a=tau*(k+.5)/petals
        u,v=Vector((cos(a),sin(a),0)),Vector((-sin(a),cos(a),0))
        w=(.5,.42,.35)[tier-1]
        base,mid,tip=u*.95+Vector((0,0,.55)),u*1.42+Vector((0,0,.94)),u*1.78+Vector((0,0,1.42))
        ridge=mid-u*.12+Vector((0,0,.12))
        points=[base-v*w*.55,base+v*w*.55,mid+v*w,tip,mid-v*w,ridge]
        blade=mesh(points,[(0,1,5),(1,2,5),(2,3,5),(3,4,5),(4,0,5)],(0,0,0),silver if tier==1 else case,(0,0,0),0)
        blade.data.materials.append(material(white if tier<3 else brass))
        for f in blade.data.polygons:f.material_index=f.index%2
        blade.modifiers.new('foil','SOLIDIFY').thickness=.055
        beam(u*.86+Vector((0,0,.45)),mid-Vector((0,0,.05)),.09,copper,True)
    # Three thin projection rays lead the eye from the lens to the return.
    lift=2.72
    for a in (.5,.5+tau/3,.5+tau*2/3):
        beam((.3*cos(a),.3*sin(a),1.2),(.72*cos(a),.72*sin(a),lift-.28),.034,'~c98200',True)
    ship_outline(0,.12,lift,(1.04,1.14,1.2)[tier-1],.1,tier>=2)
    if tier==3:
        for s in (-1,1):ship_outline(s*1.62,.95,lift+.55,.42,.07,False)


def charge(x,y,z,r,lit='~ff2814'):
    ball(x,y,z,r,iron if tier!=2 else '3c4a63')
    ring(x,y,z,r*.99,r*.13,yellow)
    for u in [(1,0,0),(-1,0,0),(0,-1,0),(0,1,0),(0,0,1)]+[(a*.58,b*.58,c*.58) for a in (-1,1) for b in (-1,1) for c in (-1,1)]:
        u=Vector(u)
        p=Vector((x,y,z))
        beam(p+u*r*.9,p+u*r*1.24,r*.25,silver if tier<3 else brass,True)
        ball(*(p+u*r*1.27),r*.15,lit)


def trap_dispenser():
    # Tail chute: charges roll down a railed ramp out of an armoured hopper.
    slope=.38
    box(0,1.28,1.72,2.5,1.5,1.9,case,.1,clip=.26)
    box(0,1.28,2.74,2.1,1.2,.2,edge,.05,clip=.2)
    box(0,.51,1.62,1.92,.12,1.5,black,.03)
    for s in (-1,1):
        box(s*1.06,.5,1.62,.22,.22,1.72,trim,.03)
        for k in range(5):box(s*1.06,.38,.95+.34*k,.23,.03,.16,black if k%2 else yellow,.005)
        box(s*1.28,1.28,1.72,.1,1.0,1.2,edge,.03)
        for k in range(3):box(s*1.35,1.02+.24*k,1.72,.05,.12,.7,yellow,.01,(.3,0,0))
    box(0,.46,2.5,2.32,.2,.24,trim,.03)
    for k in range(6):box((k-2.5)*.37,.35,2.5,.2,.03,.17,black if k%2 else yellow,.005,(0,.35,0))
    box(0,1.28,.62,2.2,1.4,.3,iron,.06)

    def ramp():
        box(0,-.62,.8,1.98,2.7,.17,edge,.04)
        for s in (-1,1):
            box(s*.98,-.62,1.0,.16,2.76,.42,case,.04)
            box(s*.98,-.62,1.23,.2,2.76,.08,yellow if tier<3 else brass,.02)
            box(s*.36,-.62,.92,.12,2.6,.1,silver,.02)
        for k in range(5):box(0,.35-.46*k,.9,.42,.1,.05,signal if k<1+tier else rubber,.01)
    swing(ramp,(0,.7,.8),(slope,0,0))
    lead=[(0,-1.32,.89),(0,.02,1.42)]
    if tier==1:
        charge(0,-1.12,1.04,.66)
    elif tier==2:
        charge(0,-1.36,.94,.62)
        charge(0,.1,1.54,.62)
    else:
        for x,y,z in ((-.49,-1.46,.79),(.49,-1.46,.79),(-.49,-.26,1.27),(.49,-.26,1.27)):charge(x,y,z,.46)
    for s in (-1,1):beam((s*.72,-1.1,.18),(s*.72,-.9,.72),.17,iron)
    box(0,-1.1,.17,1.9,.42,.14,edge,.03)
    if tier>=2:
        for s in (-1,1):drum(s*.8,1.28,2.93,.14,.24,'~ff2814',n=8)
    if tier==3:
        for s in (-1,1):barrel(s*1.42,1.0,2.42,.13,1.7,brass,signal)


def addon(name):
    {'missile-magazine':missile_magazine,'torpedo-magazine':torpedo_magazine,
     'shield-capacitor':shield_reserve,'vector-thrusters':vector_nozzle,
     'radar-decoy':decoy,'prox-launcher':trap_dispenser}[name]()
