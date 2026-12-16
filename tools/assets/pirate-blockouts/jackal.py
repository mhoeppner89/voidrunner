from geometry import *
import landmarks

m=Hull('jackal',landmarks.jackal)
p=m.p
e=m.edge
def lip(a,w,h=31):
    return sided(a,[w,a[1]+1,a[2]-h])
# The chisel joins a raised coaming above a fluted grille.
chin=p['bridgeNose']
foot=p['glassFoot']
core=m.loft('Keel',[lip(chin,43),lip(foot,48,70),lip(np.array([53,-122,40]),55,58),
    lip(np.array([56,-9,41]),58,61),lip(np.array([66,119,38]),64,62),lip(np.array([75,281,24]),67,40)])
m.grille('Chin',core[0],10,True)
e('Chin',*core[0,:2],[197,513,265,549])
e('Nose glacis',core[0,0],core[1,0],[197,513,284,427])
m.inset('Service plate',patch(face(core),.22,.78,.02,.83),.06,'edge')
glass=m.glass([(foot,np.array([46,-248,32])),(p['glassPeak'],m.at((455,411),0,51)),
                (p['glassRear'],m.at((499,357),0,50))])
for j,trace in enumerate([[284,427,374,329,430,297],[341,458,426,354,482,319]]):
    m.chain(['Far windscreen','Near windscreen'][j],glass[:,j],trace)
for i,t in enumerate([[284,427,341,458],[374,329,426,354],[430,297,482,319]]):
    e('Glazing arch '+str(i),*glass[i,:2],t)
e('Quarter pillar',*glass[1,1:3],[426,354,455,411])
sp=m.loft('Dorsal spine',[glass[-1],sided(p['hatch'],m.at((535,364),0,55)),
                         sided(p['spine'],[56,125,34])])
m.oct('Canopy coaming',[(-135,0,49,21,45,5),(-54,0,51,25,72,5),(-5,0,53,24,44,5)],'edge')
m.chain('Spine',sp[:,1],[482,319,517,295,599,265])
for i in range(2):
    m.inset('Hatch',face(sp,i),.22,'edge')
    m.inset('Reinforcement',patch(face(sp,i),.13,.87,.23,.77),.08,d=2.2)
    for s in [1,MIRROR]:
        m.inset('Side hatch',face(sp,i,1)*s,.3,'edge',[s[0] if isinstance(s,np.ndarray) else 1,0,0])
m.grille('Spine intercooler',rect([-40,126,41],[40,126,41],[40,272,26],[-40,272,26]),7,normal=[0,0,1])
# Behind each matched top edge, carry the side down to the belly chine.
start=len(m.parts)
def fork(inner,outer,h):
    return rect(inner,outer,outer+[0,1,-h],np.array(inner)+[0,1,-h])
r=m.loft('Wedge prong',[fork(p['tipInner'],p['tipOuter'],30),
    fork([51,-348,26],p['prow1'],34),fork([46,-267,34],p['prow2'],36),
    fork([55,-116,26],p['prow3'],38),fork([49,-6,39],p['prow4'],40),
    fork([50,116,37],np.array([206,122,25]),34),
    fork([54,266,25],np.array([179,276,19]),32)])
m.chain('Near prow',r[:5,1],[217,630,326,585,416,548,538,497,648,454])
m.chain('Far prow',r[:5,1]*MIRROR,[83,545,145,481,196,426,264,356,319,293])
m.chain('Belly',r[:5,2],[218,657,327,615,415,579,536,529,646,487])
e('Prong mouth',*r[0,:2],[187,610,217,630])
e('Far prong mouth',*(r[0,:2]*MIRROR),[108,559,83,545])
e('Prong inner rail',r[0,0],r[1,0],[187,610,277,539])
e('Far inner rail',r[0,0]*MIRROR,r[1,0]*MIRROR,[108,559,195,493])
m.chain('Top panel breaks',[r[1,0],r[1,1]],[277,539,326,585])
e('Intake break',r[3,0],r[3,1],[460,429,538,497])
for i in (0,1,2):
    m.inset('Foredeck',face(r,i),.045,'armour',d=.85)
m.inset('Sight slot',patch(face(r,1),.31,.75,.22,.71),.05,'dark',d=2)
m.inset('Sight bar',patch(face(r,1),.47,.60,.25,.68),.04,'steel',d=3)
m.grille('Upper inlet',patch(face(r,3),.15,.84,.16,.85),4,normal=[0,0,1])
m.grille('Side inlet',face(r,3,1),9,False,[1,0,0],.17)
m.inset('Side port',patch(face(r,1,1),.3,.7,.25,.83),.12,'dark',[1,0,0])
# Cranked leading edge and aft cut-out. Both tips intentionally end flush.
def wing(a,b,h,t):
    return rect(a,b,b-[0,0,t],a-[0,0,h])
tip=p['foilTip']
rear=p['foilRear']
wingRoot=m.at((805,309),0,186)
w=m.loft('Cranked wing',[wing(p['prow4'],wingRoot,40,28),
        wing(p['foilElbow'],m.at((856,392),2,8),19,14),
        wing(m.at((755.1,490.7),2,4),m.at((857,403),2,4),18,14),
        wing(tip,rear,13,12)])
m.chain('Wing leading edge',w[:,0],[648,454,748,490,754,493,873,564])
m.chain('Wing trailing edge',w[:,1],[805,309,856,392,857,403,934,510])
e('Wing tip',*w[-1,:2],[873,564,934,510])
e('Far wing tip',*(w[-1,:2]*MIRROR),[222,249,290,212])
e('Far wing leading edge',w[2,0]*MIRROR,w[-1,0]*MIRROR,[289,269,222,249])
m.inset('Outer wing panel',face(w,2),.095,'edge')
m.inset('Tip cap',patch(face(w,2),.01,.99,.909,.999),.025,'trim',d=2)
m.inset('Inner wing panel',face(w,0),.09,'armour')
# Trapezoidal inlet. Its heel leads the crown. The outboard side leans.
def intake(topIn,topOut,a,b):
    return rect(topIn,topOut,a,b)
inner=m.at((584,336),0,65)
outer=p['scoopOuter']
throat=intake(p['scoopRoof'],p['scoopCrown'],outer,inner)
intakes=m.loft('Intake trunks',[throat,
    intake(p['clampInside'],p['clampOutside'],[187,278,12],[64,278,12]),
    intake(p['tailInside'],p['tailOutside'],[184,317,10],[65,317,10])])
m.grille('Raked intake',throat,5,normal=(0,-1,1),margin=.16)
m.chain('Intake rim',throat,[615,291,677,322,670,402,584,336])
e('Inlet rake',throat[0],throat[3],[615,291,584,336])
e('Far inlet rake',throat[1]*MIRROR,throat[2]*MIRROR,[430,212,388,269])
e('Roof run',throat[1],intakes[1,1],[677,322,802,236])
e('Far roof run',throat[1]*MIRROR,intakes[1,1]*MIRROR,[430,212,558,141])
e('Inboard roof',throat[0],intakes[1,0],[615,291,739,211])
e('Cap',*intakes[2,:2],[763,197,823,222])
e('Far cap',*(intakes[2,:2]*MIRROR),[630,144,582,129])
m.inset('Crown plate',face(intakes),.15,'edge',d=1.5)
m.inset('Drive cowl',face(intakes,0,1),.18,'edge',[1,0,0])
m.inset('Access hatch',patch(face(intakes,0,1),.19,.76,.58,.87),.12,'steel',[1,0,0],3)
m.oct('Drive saddle',[(60,125,57,-4,45,9),(246,125,63,-26,59,12),(314,125,59,-24,57,12)],'edge')
m.oct('Drive clamp',[(278,125,63,-23,102,19),(317,125,61,-22,100,16)],'edge')
m.oct('Spine rail',[(110,44,9,24,88,4),(246,42,8,18,77,4)],'edge')
m.oct('Ventral launcher',[(-52,140,21,-45,-6,6), (83,140,22,-39,4,7)],'edge')
m.tube('Launcher mouth',140,-32,[(-55,11),(-50,12)],'dark',10)
m.mirror(start)
for s,label in [(-1,'Port'),(1,'Starboard')]:
    m.gun(s*p['muzzle'][0],p['muzzle'][2],p['muzzle'][1],-444,9.3,label+' prong')
    m.engine(125*s,37,342,51,label+' drive')
    m.socket(label+' rocket launcher_muzzle',[140*s,-56,-32])
m.finish()
