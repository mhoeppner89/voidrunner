from geometry import *
import landmarks

m=Hull('reaver',landmarks.reaver)
p=m.p
e=m.edge
def mid(top,h):
    return sided(top,[top[0]+1,top[1]+1,top[2]-h])
keel=m.loft('Centre blade',[mid(p['centreProw'],44),mid(p['centreCrown'],62),
    mid(np.array([23,-211,49]),83),mid(np.array([64,-92,52]),96),
    mid(np.array([111,24,46]),109),mid(np.array([103,225,33]),96),mid(np.array([90,402,26]),73)])
m.grille('Bow vanes',keel[0],4,True)
e('Central stem',*keel[0,:2],[248,496,274,511])
e('Central bevel',*keel[1,:2],[259,473,290,490])
glass=m.glass([(p['glassFoot'],np.array([24,-206,44])),(p['glassPeak'],m.at((431,401),0,34)),
               (p['glassRear'],m.at((473,375),0,37))])
for j,t in enumerate([[335,411,380,353,422,324],[368,430,414,371,464,345]]):
    m.chain(['Far windscreen','Near windscreen'][j],glass[:,j],t)
for i,t in enumerate([[335,411,368,430],[380,353,414,371],[422,324,464,345]]):
    e('Glazing arch '+str(i),*glass[i,:2],t)
e('A pillar',*glass[1,1:3],[414,371,431,401])
m.loft('Canopy tail',[glass[2],sided(np.array([31,-2,89]),np.array([37,5,45]))])
m.inset('Bridge plate',patch(face(keel,1),.18,.82,.16,.85))
# Upper deck has a flared lip around its nose and a long reversed chamfer aft.
deck=m.loft('Citadel',[sided(np.array([61,-59,51]),np.array([64,-61,32])),
    sided(p['hatch'],np.array([78,-15,36])),
    sided(m.at((582,306),2,98),m.at((589,368),2,36)),
    sided(m.at((672,243),2,98),m.at((701,296),2,36)),
    sided(m.at((711,211),2,98),np.array([83,281,36]))])
e('Citadel face',*deck[1,:2],[463,278,530,310])
e('Citadel ramp',deck[0,1],deck[1,1],[507,379,530,310])
e('Command ridge',deck[2,1],deck[3,1],[582,306,672,243])
e('Command sill',deck[2,2],deck[3,2],[589,368,701,296])
e('Aft command ridge',deck[3,1],deck[4,1],[672,243,711,211])
m.grille('Deck return',patch(face(deck,3),.15,.85,.10,.9),4,True,[0,0,1])
m.oct('Stern spine',[(234,0,90,-32,67,13),(390,0,88,-35,81,13),(431,0,80,-31,68,11)],'edge')
m.grille('Central exchanger',rect([-39,269,72],[39,269,72],[39,400,82],[-39,400,82]),9,normal=[0,0,1])
start=len(m.parts)
for a,b in [(.10,.52),(.68,.92)]:
    q=patch(face(deck,2,1),.17,.54,a,b)
    m.inset('Citadel side plate',q,.12,'edge',[1,0,1],3)
m.inset('Forward bevel',face(deck,1,1),.22,'edge',[1,0,1],2)
# Each tine is open along the inner face at its tip. Its two folds meet the side wall.
a,b=p['tipInner'],p['tipOuter']
c,d=p['lip'],p['keel']
h=m.at((177,624),1,a[1])
front=np.array([a,h,b,c,c+[-13,0,-1],d])
def prow(inner,ridge,outer,foot,low):
    return np.array([inner,ridge,outer,foot,np.array(foot)+[-16,0,-5],low])
r1=prow(p['inner1'],m.at((264,558),1,-384),p['chine1'],[103,-382,-29],[46,-387,-36])
r2=prow(p['inner2'],m.at((354,494),1,-282),p['chine2'],[120,-284,-33],[46,-284,-42])
r3=prow([47,-184,49],m.at((432,438),1,-180),p['prow3'],[140,-181,-40],[45,-181,-48])
r4=prow([49,-59,50],m.at((523,380),1,-56),p['prow4'],[160,-50,-46],[42,-50,-51])
r5=prow([57,37,44],[112,46,43],[158,62,20],[156,62,-41],[48,61,-48])
r=np.array([front,r1,r2,r3,r4,r5])
for j in [0,1,2,3,4]:
    q=face(r,0,j)
    delta=[0,0,-6] if j==0 else ([-4,0,-4] if j==1 else ([-6,0,0] if j==2 else [0,0,6]))
    m.loft('Fork lip',[q,q+delta])
m.loft('Tine',[r1,r2,r3,r4,r5])
m.tube('Recessed lens',66,-5,[(-486,8),(-483,11),(-378,10)],'steel',12)
m.tube('Sensor ring',66,-5,[(-485,8),(-485,10),(-479,11),(-479,8)],'trim',12,closed=True)
m.chain('Outer tine',r[:5,2],[192,643,293,593,390,540,481,495,595,437])
m.chain('Far tine',r[:5,2]*MIRROR,[59,554,144,492,206,435,272,380,346,324])
m.chain('Inner tine',r[:3,0],[159,612,246,550,332,485])
m.chain('Far inner tine',r[:3,0]*MIRROR,[88,570,176,504,262,443])
m.chain('Ridge',r[:4,1],[178,625,264,558,354,494,432,438])
e('Chine break',r[2,1],r[2,2],[354,494,390,540])
e('Next chine break',r[3,1],r[3,2],[432,438,481,495])
e('Front edge',b,c,[192,643,194,668])
for i in [1,2,3]:
    m.inset('Chine plate',face(r,i,1),.12,'edge' if i==3 else 'armour',d=1.5)
    m.inset('Tine recess',patch(face(r,i,2),.2,.83,.31,.89),.13,'steel',[1,0,0])
m.oct('Gun cradle',[(-314,33,13,-29,26,4),(-203,34,16,-25,44,4),(-145,36,19,-31,44,6)],'edge')
m.grille('Chase vent',rect([21,-288,31],[46,-288,36],[47,-207,48],[20,-207,48]),5,normal=(0,0,1))
# Two by three cassette. The shutter barrels sit on a recessed common face.
m.oct('Magazine rail',[(-158,146,17,-32,10,5),(-65,149,20,-42,17,5)],'steel')
case=m.oct('Rocket cassette',[(-158,170,22,-37,5,5),(-84,170,22,-36,13,5)],'edge')
m.inset('Magazine face',case[0],.09,'dark',[0,-1,0])
for x in [163,177]:
    for z in [-29,-16,-3]:m.tube('Cell cap',x,z,[(-165,3.8),(-163,5.5),(-155,6)],'trim',8)
for y in [-151,-93]:
    m.oct('Magazine band',[(y,170,23,-38,8+(y+151)*.11,5),(y+5,170,23,-38,8+(y+151)*.11,5)])
e('Cassette top',*case[:,1],[539,513,591,471])
# The shoulder is broad and hollow, with a vertical bank behind a clipped rim.
mouth=np.array([[84,59,36],p['platformTop'],p['platform'],m.at((724,481),0,236),
                [224,63,-52],[88,62,-51],[77,62,-42],[77,60,24]])
# Carve the large opening around the outer half. Use real full-depth vanes.
inner=mix(mouth,mouth.mean(axis=0),.13)
m.loft('Shoulder opening',[mouth,inner,inner+[0,30,0],mouth+[0,30,0]],'armour',True)
m.loft('Intake back',[inner+[0,30,0],inner+[0,32,0]],'dark')
for x in np.linspace(102,219,11):
    m.oct('Shoulder baffle',[(71,x,2.4,-44,31,1),(96,x,3,-47,33,1)],'steel')
s=m.loft('Shoulder',[mouth+[0,30,0],section(175,160,91,-51,36,14),
                     section(210,160,83,-52,36,13),section(264,146,62,-56,31,11)])
e('Shoulder bevel',*mouth[1:3],[719,402,731,418])
e('Shoulder wall',*mouth[2:4],[731,418,722,484])
m.grille('Top side vent',patch(face(s,0),.76,.99,.1,.97),5,normal=[0,0,1])
m.grille('Outer side vent',face(s,1,2),5,True,[1,0,0])
m.oct('Engine foundation',[(190,149,57,-56,40,9),(275,153,54,-58,42,12),(397,151,52,-55,31,12)],'edge')
m.oct('Engine return',[(273,151,53,-69,2,12),(397,151,52,-68,7,12),(425,151,48,-64,4,11)])
m.oct('Central rib',[(252,74,26,20,78,6),(376,74,26,22,82,6),(421,74,27,17,76,6)],'edge')
engine=m.loft('High drive',[rect(p['nacelleRoof'],p['nacelleCrown'],p['nacelleFoot'],[105,206,41]),
    rect(p['driveInner'],p['driveRear'],[190,419,18],[100,421,19])])
m.grille('Engine mouth',engine[0],7,normal=[0,-1,1],margin=.18)
m.oct('Engine skirt',[(240,146,42,16,55,7),(272,146,47,10,80,10),(403,146,46,9,83,12)],'edge')
m.oct('Drive strap',[(391,145,48,3,97,17),(414,145,48,3,97,17)],'edge')
m.chain('Upper intake',engine[0,:3],[764,229,804,249,762,324])
m.chain('Far intake',engine[0,:3]*MIRROR,[589,158,552,144,505,208])
e('Drive ridge',*engine[:,1],[804,249,888,198])
e('Far drive ridge',*(engine[:,1]*MIRROR),[552,144,636,100])
e('Drive inside',*engine[:,0],[764,229,842,180])
e('Far drive inside',*(engine[:,0]*MIRROR),[589,158,671,113])
m.tube('Shoulder bearing',166,118,[(32,31),(38,30),(41,27)],'edge',16,True)
m.mirror(start)
for sign,side in [(-1,'port'),(1,'starboard')]:
    m.socket('mount_'+side,[166*sign,118,41.2],width=53,size='S',model='pdc')
    m.socket(side+' rocket launcher_muzzle',[170*sign,-171,-12])
    for h,label in [(13.4,'upper'),(-7,'lower')]:
        m.gun(sign*29,h,-447,-303,6.6,side+' '+label)
    m.engine(145*sign,53,475,43,side+' upper')
    m.engine(145*sign,-35,455,39,side+' lower')
# Ship-specific detachable rig. Common yaw/pitch origin runs through both bores.
m.tube('Deck bearing',0,108,[(94,71),(99,70),(101,66)],'edge',24,True)
pivot=np.array([0,108,133.2])
m.socket('mount_dorsal',[0,108,101.2],width=132,size='M',model='reaver-dorsal',pivot=pivot)
m.group='base'
m.tube('Fixed ring',0,108,[(100,66),(103,66),(112,65),(114,61)],'steel',24,True)
m.group='yaw'
m.tube('Turntable',0,108,[(113,60),(117,58),(120,53)],'edge',20,True)
turret=m.oct('Faceted turret housing',[(45,0,19,117,131,5),(70,0,29,115,157,8),
                (133,0,33,116,158,9),(161,0,26,118,146,8)],'armour')
m.inset('Turret hatch',face(turret,1),.25,'edge',d=2)
m.inset('Mantlet centre',face(turret),.19,'edge',[0,-1,1],2)
start=len(m.parts)
cheek=m.oct('Turret cheek',[(59,45,9,119,135,4),(77,45,14,117,153,6),
                            (129,44,15,117,154,6),(151,40,11,120,143,5)],'edge')
m.inset('Turret cheek insert',face(cheek,1,2),.18,'steel',[1,0,0])
m.mirror(start)
m.group='pitch'
for sign in [-1,1]:
    x=sign*p['gunBore'][0]
    z=p['gunBore'][2]
    muzzle=p['gunBore'][1]
    t=m.tube('Dorsal barrel',x,z,[(muzzle+6,5),(muzzle,5),(muzzle,8),(muzzle+24,8),
          (muzzle+28,6.4),(42,6.4),(49,10),(76,10),(80,12),(107,12)],'steel',12)
    m.tube('Split sleeve',x,z,[(43,10),(49,11),(54,11),(55,10)],'edge',12)
    m.tube('Seat collar',x,z,[(59,11),(64,12),(72,12)],'edge',12)
    e('Dorsal barrel '+str(sign),t[4,2],t[5,2],[508,267,550,245] if sign>0 else [473,252,512,231])
m.finish()
