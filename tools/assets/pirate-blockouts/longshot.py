from axis import Longshot
from geometry import *
m=Longshot()
e=m.edge
def station(y,*points):
    return np.array([m.at(p,1,y) for p in points])
def level(z,*points):
    return np.array([m.at(p,2,z) for p in points])

# The large tube and the ribbed slide share the recovered axis. The side
# windows of the brake are open, with annular lips and two separate webs.
a=m.anchors['axis']['grid'][0][1]
m.socket('Spinal gun_muzzle',[0,a-.5,0])
for y,t in [(a,12),(a+49,12)]:
    m.tube('Brake lip',0,0,[(y,15),(y,20),(y+3,21),(y+t,21),(y+t,15)],'edge',20,closed=True)
for k in [0,np.pi]:
    ribs=[]
    for u in np.linspace(k+.29,k+np.pi-.29,11):
        ribs.append([[r*np.cos(u),y,r*np.sin(u)] for r,y in
            [(21,a+11),(21,a+50),(15,a+50),(15,a+11)]])
    m.loft('Slotted brake web',ribs,'edge')
m.tube('Bore recess',0,0,[(a+46,10),(a+58,13)],'dark')
m.tube('Brake sleeve',0,0,[(a+55,12),(a+55,16),(a+61,19),(a+66,15)],'steel')
tube=m.tube('Long barrel',0,0,[(a+62,15),(-437,15),(-428,17),(-355,16),
    (-214,16),(-211,18),(-173,18),(-167,21),(-111,21)],'steel')
e('Tube upper edge',tube[3,5],tube[4,5],[233,513,339,447])
e('Tube lower edge',tube[3,13],tube[4,13],[251,550,354,478])
m.tube('Muzzle collar',0,0,[(-429,16),(-422,21),(-404,21),(-399,20)],'edge')
for y in [-214,-172,-165]:
    m.tube('Recoil band',0,0,[(y,20),(y+3,21),(y+6,21)],'edge')
for y in range(-159,-115,6):
    m.tube('Recoil fin',0,0,[(y,21),(y+2,23),(y+4,23)],'edge',16)
# Top and flanks of the octagonal collar are not parallel to the section below.
collar=m.loft('Heavy octagonal collar',[station(-411,(165,536),(180,531),(239,569),(248,588),(249,622),(239,625),(176,586),(167,563)),
    station(-350,(210,504),(221,502),(280,535),(295,560),(296,595),(285,601),(224,563),(211,540))])
m.inset('Collar face',collar[0],.17,'steel',[0,-1,0])
m.inset('Collar cap',patch(face(collar,0,1),.01,.58,.02,.99),.02,'trim',d=4)
m.chain('Collar chamfer',collar[0,:6],[165,536,180,531,239,569,248,588,249,622,239,625])
for j,t in enumerate([[165,536,210,504],[180,531,221,502],[239,569,280,535],[248,588,295,560],[249,622,296,595]]):
    e('Collar rail '+str(j),*collar[:,j],t)
# Slim parallel auxiliary barrel along the visible side of the main tube.
m.gun(34,-20,-444,-390,6,'Underbarrel')
m.tube('Auxiliary bush',34,-20,[(-420,9),(-414,11),(-408,11)],'edge',12)
slide=m.oct('Octagonal slide',[(-361,5,50,-42,2,11),(-283,5,51,-42,2,10),
        (-148,5,55,-44,4,10),(-61,4,57,-48,5,10),(44,4,62,-55,8,13)],'edge')
for i in range(3):
    m.inset('Slide flank',face(slide,i,2),.12,'steel',[1,0,0],2)
    m.inset('Slide cheek',patch(face(slide,i),.66,.99,0,1),.05,'armour',d=2)
# Recoil cover, its high rib and the separated return cylinders.
cover=m.loft('Raked recoil cover',[
    [[-32,-115,-9],*station(-115,(409,385),(443,399),(437,441))],
    [[-34,10,-8],*station(10,(486,340),(517,353)),[38,10,-7]],
    rect([-35,41,-2],[-16,41,12],[23,41,12],[41,41,-5])])
m.inset('Slide panel',face(cover,0,1),.24,'edge')
m.inset('Recoil ridge',patch(face(cover,0,1),.31,.74,.3,.86),.10,'trim',d=5)
m.grille('Recoil vents',patch(face(cover,0,2),.085,.61,.29,.88),5,normal=(1,0,1))
m.inset('Recoil bezel',cover[0],.18,'steel',[0,-1,0])
e('Slide outer lip',slide[1,2],slide[2,2],[346,525,444,461])
e('Slide lower rail',slide[1,3],slide[2,3],[346,548,444,488])
e('Recoil roof',*cover[0,1:3],[409,385,443,399])
e('Recoil ridge',*cover[:2,2],[443,399,517,353])
e('Recoil wall',*cover[0,2:4],[443,399,437,441])
e('Far cover',*cover[:2,1],[409,385,486,340])
for s in [-1,1]:
    m.tube('Outboard return',65*s,-21,[(-110,10),(63,10)],'steel',12)
    for y in range(-42,-17,7):m.tube('Return rib',65*s,-21,[(y,12),(y+3,12)],'edge',12)
    m.oct('Return shield',[(-109,55*s,15,-46,6,8),(-22,55*s,15,-46,6,8)],'edge')
    m.oct('Return rail',[(-78,68*s,5,-36,-15,4),(36,72*s,5,-36,-15,4)],'steel')
block=m.oct('Receiver',[(-28,3,56,-47,4,10),(28,13,71,-59,0,14),
                     (76,14,86,-66,-3,28,8.5),(142,13,66,-68,-37,13)],'edge')
e('Receiver aft side',*block[2,2:4],[614,381,612,418])
e('Receiver shoulder',*block[2,1:3],[592,365,614,381])
m.oct('Bridge link',[(12,1,18,-7,14,6),(90,2,23,-18,6,8)],'armour')
# The core sits behind a genuinely open cage. Anchor the perimeter to the
# visible corners, then extend the struts to their supports on the back wall.
front=np.vstack([level(0,(515,310),(564,333),(626,325)),level(-30,(627,354),(564,357),(516,327))])
hub=m.loft('Lower hub',[front,[[ -78,195,6],[1,195,13],[88,195,8],[91,195,-39],[5,195,-66],[-74,195,-43]],
    [[-65,319,14],[1,319,16],[91,319,10],[88,319,-43],[5,319,-66],[-65,319,-44]]])
m.inset('Hub panel',face(hub,0,2),.17,'steel',[1,0,0])
m.inset('Hub cheek',front[[1,2,3,4]],.22,'steel',[1,-1,0])
m.chain('Hub perimeter',front,[515,310,564,333,626,325,627,354,564,357,516,327])
roof=m.loft('Cage roof',[station(145,(551,249),(603,268),(600,276),(550,257)),
                         station(290,(648,194),(689,212),(690,222),(646,203))])
m.chain('Cage brow',roof[0,:2],[551,249,603,268])
e('Roof edge',*roof[:,1],[603,268,689,212])
e('Far roof edge',*roof[:,0],[551,249,648,194])
m.oct('Aft hub',[(184,6,66,-23,54,18),(273,8,77,-41,70,19),(326,10,76,-40,53,21)],'steel')
# Four sided rails are defined by their visible outer edges, so a projected
# rail is measured on its real corners, not on an invisible centreline.
def spar(name,u,v,w,normal=(0,1,0)):
    n=unit(np.cross(v-u,normal))*w
    t=unit(np.cross(n,v-u))*w
    q=rect([0,0,0],n,n+t,t)
    return m.loft(name,[q+u,q+v],'trim')
left=m.at((513,277),1,112)
spar('Port cage upright',front[0],left,8)
spar('Port cage rake',left,roof[0,0],8)
spar('Starboard cage rake',roof[0,1],front[2],9)
e('Port cage rake',left,roof[0,0],[513,277,551,249])
e('Starboard cage rake',roof[0,1],front[2],[603,268,626,325])
for j,(a0,b0) in enumerate([((532,311),(560,257)),((563,324),(592,270))]):
    u,v=m.at(a0,2,-1),m.at(b0,2,63)
    spar('Triangular brace',u,v,7)
    e('Diagonal brace '+str(j),u,v,[*a0,*b0])
    m.rod('Cage depth brace',u,[u[0],193,45],6,7,'steel')
    m.rod('Cage foot',u,[u[0],172,0],7,7,'steel')
grate=m.oct('Roof grille',[(169,10,22,62,79,4),(245,16,24,65,84,5)],'edge')
e('Roof grille ridge',*grate[:,1],[613,245,662,216])
for y in range(182,241,10):
    z=(y-182)*.1
    m.oct('Roof fin',[(y,13,21,72+z,80+z,2),(y+5,13,21,72+z,80+z,2)],'trim')
# Three engines only. The port cabin's aft termination is sealed.
for x,z,end,r,label in [(-7,37,390,34,'Port'),(73,34,385,36,'Starboard'),(31,-39,361,34,'Lower')]:
    m.tube('Drive core',x,z,[(241,r*.95),(330,r*.96),(344,r)],'steel')
    m.tube('Drive jacket',x,z,[(269,r*1.04),(278,r*1.15),(335,r*1.15),(341,r*1.02)],'edge')
    m.engine(x,z,end,r,label+' drive')
for x in [-48,77]:
    m.tube('Shoulder spool',x,29,[(158,24),(169,29),(239,28),(249,22),(277,22)],'edge')
    for y in [161,179,231,247]:
        m.tube('Spool band',x,29,[(y,29),(y+5,30)],'steel',12)
for s,label in [(-1,'Port'),(1,'Starboard')]:
    m.oct('Ventral launcher',[(119,43*s,20,-82,-44,6),(209,43*s,22,-76,-42,8)],'edge')
    m.socket(label+' ventral launcher_muzzle',[s*43,117,-71])

# Single level port boom. Constant top and underside regardless of sweep.
def foil(name,stations):
    return m.loft(name,[rect(a,b,b-[0,0,h],a-[0,0,h]) for a,b,h in stations])
boom=foil('Level port boom',[(np.array([-205,136,36]),np.array([-205,249,36]),20),
      (np.array([-135,140,36]),np.array([-135,258,36]),20),
      (np.array([-49,149,36]),np.array([-49,263,36]),20)])
e('Boom trailing edge',boom[0,1],boom[1,1],[490,192,542,207])
m.inset('Port outer panel',face(boom),.09,'edge')
m.inset('Port inner panel',face(boom,1),.08,'edge')
m.oct('Boom heel',[(129,-74,24,1,37,6),(243,-73,25,-2,35,6)],'edge')
m.oct('Cabin joint',[(161,-170,22,18,45,7),(203,-170,22,17,50,6)],'edge')
# A separate cockpit capsule on the boom. The roof and sill have different slopes.
nose=station(-23,(280,257),(304,268),(310,275),(310,295),(285,282),(281,271))
sill=station(8,(295,232),(325,247),(332,257),(331,290),(288,271),(288,246))
belt=station(72,(311,220),(389,231),(395,254),(383,282),(314,253),(310,230))
back=station(148,(356,181),(428,195),(438,217),(423,269),(360,240),(352,206))
# Close the hidden cheek about the cabin centre. A forward-looking sill
# follows the visible side, and the rear section seats inside the cap.
belt[0]=[-285,72,63]
belt[4:]=[[-274,72,-3],[-292,72,37]]
back[0]=[-282,148,71]
back[3]=m.at((423,269),0,-189)
back[4:]=[[-286,122,-3],[-289,148,48]]
cab=m.loft('Faceted port capsule',[nose,sill,belt,back])
m.oct('Capsule keel',[(80,-241,36,-4,36,7),(134,-239,43,-3,34,8),
                       (179,-239,42,6,36,8)],'edge')
m.inset('Nose insert',nose,.26,'steel',[0,-1,0])
m.inset('Lower cheek',face(cab,1,2),.1,'edge',[1,0,0])
m.inset('Aft cheek',face(cab,2,2),.09,'edge',[1,0,0])
canopy=m.loft('Capsule canopy',[
    rect(sill[0],sill[1],sill[2],sill[-1]),
    [*station(72,(338,177),(375,193),(390,231)),belt[0]],
    [*station(140,(380,146),(422,163),(428,197)),[-282,140,71]]],'trim')
for i in range(2):
    m.inset('Pressure pane',face(canopy,i),.13,'glass')
    for j in [1,3]:
        q=face(canopy,i,j)
        if i==0:q=q[[0,2,3]]
        m.inset('Quarter pane',q,.16,'glass',[1 if j==1 else -1,0,0])
m.chain('Far glazing',canopy[:,0],[295,232,338,177,380,146])
m.chain('Near glazing',canopy[:,1],[325,247,375,193,422,163])
m.chain('Glazing sill',canopy[:,2],[332,257,390,231,428,197])
for i,t in enumerate([[295,232,325,247],[338,177,375,193],[380,146,422,163]]):
    e('Cabin arch '+str(i),*canopy[i,:2],t)
m.chain('Cabin jaw',cab[:,3],[310,295,331,290,383,282,423,269])
e('Capsule pillar',*canopy[1,1:3],[375,193,390,231])
e('Capsule nose',*nose[:2],[280,257,304,268])
e('Nose ramp',*cab[:2,0],[280,257,295,232])
shell=m.oct('Cabin aft shell',[(142,-239,53,4,109,23,34),(243,-239,53,5,108,23,33),
                                (276,-232,52,9,103,23,36)],'armour')
m.oct('Pressure band',[(231,-239,55,3,113,24,34),(246,-239,55,3,112,24,34)],'steel')
e('Capsule roof ridge',shell[0,1],shell[1,1],[422,163,479,133])
e('Far capsule roof',shell[0,0],shell[1,0],[380,146,438,119])
e('Capsule pressure band',*shell[1,1:3],[479,133,496,166])
e('Capsule side seam',*shell[:2,2],[439,199,496,167])
e('Cabin rear bevel',shell[2,1],shell[2,2],[503,127,520,164])
m.inset('Cabin side hatch',face(shell,0,1),.27,'edge',[1,0,1])
m.inset('Cabin roof hatch',patch(face(shell),.15,.88,.13,.62),.1,'edge')
m.tube('Sealed aft cap',-235,55,[(265,42),(277,45),(311,44),(323,37),(327,28)],'steel',16)
m.tube('Sealed plug',-235,55,[(325,27),(330,22)],'dark',16)
# Each swept starboard arm has its own dihedral, chord and tip assembly.
upper=foil('Upper starboard wing',[
    (*level(32,(637,320),(742,269)),24),
    (*level(65,(751,323),(812,282)),17),
    (*level(106,(868,330),(904,298)),13)])
lower=foil('Lower starboard wing',[
    (*level(-49,(651,405),(707,343)),22),
    (*level(-99,(715,459),(764,394)),18),
    (*level(-165,(799,544),(845,500)),14)])
for name,wing,frontLine,backLine in [
    ('Upper',upper,[637,320,751,323,868,330],[742,269,812,282,904,298]),
    ('Lower',lower,[651,405,715,459,799,544],[707,343,764,394,845,500])]:
    m.chain(name+' leading edge',wing[:,0],frontLine)
    m.chain(name+' trailing edge',wing[:,1],backLine)
    for j in range(2):
        m.inset(name+' wing panel',patch(face(wing,j),.1,.94,.06,.94),.09,'edge',d=1.6)
    m.inset(name+' leading strip',patch(face(wing,0,3),.2,.72,.15,.86),.06,'steel',[0,-1,0])
seat=m.oct('Upper wing socket',[(119,113,24,13,44,5,5,0,3),(246,103,30,1,35,6)],'edge')
m.grille('Wing root intake',seat[0][[0,1,4,5]],3,normal=[0,-1,0],margin=.19)
m.grille('Port boom intake',rect([-95,129,32],[-64,129,32],[-64,129,9],[-95,129,9]),3,normal=[0,-1,0])
m.oct('Lower wing socket',[(112,106,26,-75,-38,6,5,0,-6),(233,95,30,-67,-33,7)],'edge')
m.oct('Strut seat',[(108,8,47,-46,-26,8),(181,8,61,-56,-19,10)],'steel')
e('Upper socket lip',*seat[0,:2],[638,319,669,326])
m.oct('Wing hinge',[(140,87,16,-56,31,9),(226,83,21,-54,29,9)],'steel')
for name,x,z,a,b in [('Upper',345,93,30,152),('Lower',295,-176,24,144)]:
    pod=m.oct(name+' tip pod',[(b-2,x,15,z-16,z+16,5),(b+6,x,18,z-18,z+18,6),
                      (b+74,x+2,17,z-17,z+16,6),(b+83,x+2,13,z-14,z+14,5)],'edge')
    m.tube(name+' plug',x,z,[(b+70,11),(b+95,11),(b+101,9)],'steel',12)
    m.inset(name+' pod hatch',face(pod,1),.26,'armour')
    m.gun(x,z,a,b+7,5.6,name+' starboard')
    m.tube(name+' collar',x,z,[(b-8,8),(b-4,10),(b+2,11)],'steel',12)
    e(name+' tip ridge',pod[1,1],pod[2,1],[888,327,931,296] if x>300 else [815,548,859,511])
    e(name+' tip outer chine',pod[1,3],pod[2,3],[891,354,933,323] if x>300 else [819,568,860,533])
    e(name+' tip inside ridge',pod[1,0],pod[2,0],[868,322,913,289] if x>300 else [798,535,844,501])
m.finish()
