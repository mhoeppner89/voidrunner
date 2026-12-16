from geometry import *
import landmarks

m=Hull('reaver',landmarks.reaver)
p=m.p
e=m.edge
def mid(top,h):
    return sided(top,[top[0]+1,top[1]+1,top[2]-h])
keel=m.loft('Centre blade',[mid(p['centreProw'],50),mid(p['centreCrown'],74),
    mid(np.array([23,-211,49]),96),mid(np.array([64,-92,52]),117),
    mid(np.array([111,24,46]),132),mid(np.array([103,225,33]),110),mid(np.array([90,402,26]),73)])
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
# A peaked roof and deep sidewalls over a bevelled sole. The first
# section is a continuous ring surrounding a tapered open well.
a,b=p['tipInner'],p['tipOuter']
c,d=p['lip']+[0,0,-1.7],p['keel']+[0,0,-1.9]
h=m.at((177,622),1,a[1])
front=np.array([a,h,b,c,c+[-12,0,-2.7],d])
def prow(inner,ridge,outer,foot,low):
    return np.array([inner,ridge,outer,foot,np.array(foot)+[-19,0,-7],low])
r1=prow(p['inner1'],m.at((264,557),1,-384),p['chine1'],p['outerHeel1'],[46,-387,-47])
r2=prow(p['inner2'],m.at((354,492),1,-282),p['chine2'],p['outerHeel2'],[46,-284,-52])
r3=prow([47,-184,49],m.at((432,435),1,-180),p['prow3'],p['outerHeel3'],[45,-181,-65])
r4=prow([49,-59,50],m.at((523,380),1,-56),p['prow4'],p['outerHeel4'],[42,-50,-72])
r5=prow([57,37,44],[84,29,44],[106,23,17],[108,20,-55],[48,30,-74])
r=np.array([front,r1,r2,r3,r4,r5])
innerLip=mix(front,front.mean(0),.21)
end=mix(front,r1,.29)
well=mix(end,end.mean(0),.24)
m.loft('Fork lip',[front,innerLip,well,mix(r1,r1.mean(0),.34),r1],'armour',True)
m.loft('Fork walls',[innerLip+[0,.5,0],well,well+[0,1.3,0],innerLip+[0,1,0]+(innerLip-innerLip.mean(0))*.06],'dark',True)
m.loft('Fork recess',[well,well+[0,2,0]],'well')
m.loft('Tine',[r1,r2,r3,r4,r5])
m.tube('Recessed lens',66,-5,[(-475,9),(-472,11),(-379,10)],'steel',12)
m.tube('Sensor ring',66,-5,[(-477,8),(-477,10),(-469,11),(-469,8)],'edge',12,closed=True)
m.chain('Outer tine',r[:5,2],[192,643,293,593,390,540,481,495,595,437])
m.chain('Far tine',r[:5,2]*MIRROR,[59,554,144,492,206,435,272,380,346,324])
m.chain('Inner tine',r[:3,0],[159,612,246,550,332,485])
m.chain('Far inner tine',r[:3,0]*MIRROR,[88,570,176,504,262,443])
m.chain('Ridge',r[:4,1],[178,625,264,558,354,494,432,438])
e('Chine break',r[2,1],r[2,2],[354,494,390,540])
e('Next chine break',r[3,1],r[3,2],[432,438,481,495])
e('Front edge',b,c,[192,643,194,668])
m.chain('Tine lower edge',r[:4,3],[194,668,293,627,390,583,481,543])
for i in range(4):
    m.inset('Raised crest',face(r,i,0),.07,'trim',d=1.3)
    m.inset('Bevel seam',patch(face(r,i,1),.01,.99,.015,.045),.015,'steel',d=1.2)
for i in [1,2,3]:
    m.inset('Chine plate',face(r,i,1),.12,'edge' if i==3 else 'armour',d=1.5)
    m.inset('Tine recess',patch(face(r,i,2),.2,.83,.31,.89),.13,'steel',[1,0,0])
m.oct('Gun cradle',[(-314,33,13,-29,26,4),(-203,34,16,-25,44,4),(-145,36,19,-31,44,6)],'edge')
m.grille('Chase vent',rect([21,-288,31],[46,-288,36],[47,-207,48],[20,-207,48]),5,normal=(0,0,1))
# Two by three cassette. The shutter barrels sit on a recessed common face.
m.oct('Magazine rail',[(-158,146,17,-32,10,5),(-65,149,20,-42,17,5)],'steel')
cassette=section(-166,166,19,-39,6,5)
cassette[1]=m.at((533,516),1,-162)
cassette[2]=m.at((534,519),1,-166)
cassette[3]=p['cassetteFoot']+[0,0,-3]
cassette[5]=p['cassetteHeel']
case=m.loft('Rocket cassette',[cassette,section(-84,170,22,-40,15,4)],'edge')
m.inset('Magazine face',case[0],.09,'dark',[0,-1,0])
for x in [159,173]:
    for z in [-29,-16,-3]:m.tube('Cell cap',x,z,[(-173,3.8),(-171,5.5),(-162,6)],'trim',8)
for y in [-151,-93]:
    m.oct('Magazine band',[(y,170,23,-38,8+(y+151)*.11,5),(y+5,170,23,-38,8+(y+151)*.11,5)])
e('Cassette top',*case[:,1],[539,513,591,471])
# The shoulder is broad and hollow, with a vertical bank behind a clipped rim.
mouth=np.array([m.at((590,367),1,14),p['platformTop'],p['platform'],m.at((724,481),0,236),
                m.at((715,484),1,60),m.at((610,478),1,20),m.at((592,471),1,16),m.at((588,380),1,13)])
inner=np.array([m.at((598,380),1,18),m.at((712,412),1,70),m.at((722,424),1,73),
           m.at((718,467),1,75),m.at((712,470),1,74),m.at((608,470),1,21),
           m.at((598,464),1,19),m.at((597,390),1,18)])
depth=np.array([0,31,0])
m.loft('Shoulder opening',[mouth,inner,inner+depth,mouth+depth],'edge',True)
m.loft('Intake back',[inner+depth,inner+depth+[0,2,0]],'well')
# Line the deep walls of the cutout. The bright edge remains on the lip.
liner=mix(inner,inner.mean(0),.018)
m.loft('Recess liner',[liner,liner+depth,inner+depth,inner],'well',True)
for t in np.linspace(.075,.93,10):
    vane=patch(inner[[0,1,4,5]],t-.017,t+.017,-.015,1.015)
    m.loft('Shoulder baffle',[vane+[0,5,0],vane+[0,32,0]],'dark')
s=m.loft('Shoulder',[mouth+[0,32,0],section(175,160,91,-51,36,14),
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
m.tube('Shoulder bearing',166,118,[(26,32),(47,30),(53,27)],'edge',16,True)
m.mirror(start)
for sign,side in [(-1,'port'),(1,'starboard')]:
    m.socket('mount_'+side,[166*sign,118,53.2],width=53,size='S',model='pdc')
    m.socket(side+' rocket launcher_muzzle',[170*sign,-176,-12])
    for h,label in [(13.4,'upper'),(-7,'lower')]:
        m.gun(sign*29,h,-447,-303,6.6,side+' '+label)
    m.engine(145*sign,53,475,43,side+' upper')
    m.engine(145*sign,-35,455,39,side+' lower')
# Ship-specific detachable rig. Common yaw/pitch origin runs through both bores.
m.loft('Octagonal barbette',[ring(0,108,z,r,8,True) for z,r in [(91,76),(99,75),(106,73)]])
m.tube('Deck bearing',0,108,[(104,72),(108,71),(110,68)],'edge',32,True)
pivot=np.array([0,108,133.2])
m.socket('mount_dorsal',[0,108,110.2],width=132,size='M',model='reaver-dorsal',pivot=pivot)
m.group='base'
m.tube('Fixed ring',0,108,[(109,68),(112,69),(120,68),(122,63)],'steel',24,True)
m.group='yaw'
m.tube('Turntable',0,108,[(121,62),(124,60),(127,56)],'edge',20,True)
turret=m.oct('Faceted turret housing',[(39,0,20,124,138,4,5,9),
        (59,0,32,121,161,9,7,23),(126,0,36,122,166,9,8,8),(164,0,26,125,149,7,6,-5)])
m.inset('Turret hatch',face(turret,1),.25,'edge',d=2)
m.inset('Mantlet centre',face(turret),.19,'edge',[0,-1,1],2)
start=len(m.parts)
cheek=m.oct('Turret cheek',[(52,46,9,121,137,4,5,6),(66,47,15,120,158,6,7,15),
                            (129,47,16,121,158,7,6,6),(153,40,11,124,143,5)],'edge')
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
fork=['Fork lip','Fork walls','Fork recess','Sensor ring','Recessed lens']
m.region('Near open prong end',front,*fork)
m.region('Far open prong end',front*MIRROR,*['Far '+part for part in fork])
for i,name in enumerate(['Outer wall at tip','Outer wall behind tip','Outer wall at root']):
    m.region(name,face(r,i,2),'Fork lip','Tine','Tine recess','Chine plate')
m.region('Prong ridge bevel',face(r,1,1),'Tine','Chine plate','Bevel seam')
m.region('Cassette end',case[0],'Rocket cassette','Magazine face','Cell cap')
m.region('Cassette side',face(case,0,2),'Rocket cassette','Magazine band')
for pre,name,side in [('', 'Shoulder intake opening',1),('Far ','Far shoulder opening',MIRROR)]:
    m.region(name,inner*side,*[pre+t for t in ['Shoulder opening','Shoulder baffle','Intake back','Shoulder','Recess liner']])
m.region('Windscreen frame',face(glass),'Canopy frame','Windshield')
m.region('Skylight frame',face(glass,1),'Canopy frame','Skylight')
m.region('Near engine intake',engine[0],'High drive','Engine mouth throat','Engine mouth vane')
m.region('Nacelle roof',face(engine),'High drive','Drive strap')
m.region('Citadel side',face(deck,2,1),'Citadel','Citadel side plate')
m.finish()
