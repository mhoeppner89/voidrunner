from axis import Longshot
from geometry import *
from symmetry import reflect, measure, roll, symmetric_triangles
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
tube=m.tube('Long barrel',0,0,[(a+62,17.5),(-437,17.5),(-428,19),(-355,18.3),
    (-214,18.3),(-211,20),(-173,20),(-167,23),(-111,23)],'steel')
e('Tube upper edge',tube[3,5],tube[4,5],[233,513,339,447])
e('Tube lower edge',tube[3,13],tube[4,13],[251,550,354,478])
m.tube('Muzzle collar',0,0,[(-429,16),(-422,23),(-404,23),(-399,21)],'edge')
for y in [-214,-172,-165]:
    m.tube('Recoil band',0,0,[(y,22),(y+3,23),(y+6,23)],'edge')
for y in range(-159,-115,6):
    m.tube('Recoil fin',0,0,[(y,21.8),(y+2,22.7),(y+4,22.7)],'edge',16)
# Top and flanks of the octagonal collar are not parallel to the section below.
collar=m.loft('Heavy octagonal collar',[station(-411,(161,536),(176,531),(242,569),(251,588),(252,622),(242,625),(172,586),(163,563)),
    station(-350,(206,504),(217,502),(283,535),(298,560),(299,595),(288,601),(220,563),(207,540))])
m.inset('Collar face',collar[0],.17,'dark',[0,-1,0])
m.inset('Collar side shield',face(collar,0,3),.15,'edge',[1,0,0],4)
m.inset('Collar far shield',face(collar,0,7),.12,'edge',[-1,0,0],4)
m.inset('Collar cap',patch(face(collar,0,1),.01,.58,.02,.99),.02,'trim',d=4)
m.chain('Collar chamfer',collar[0,:6],[165,536,180,531,239,569,248,588,249,622,239,625])
for j,t in enumerate([[165,536,210,504],[180,531,221,502],[239,569,280,535],[248,588,295,560],[249,622,296,595]]):
    e('Collar rail '+str(j),*collar[:,j],t)
# Slim parallel auxiliary barrel along the visible side of the main tube.
m.gun(34,-20,-444,-390,6,'Underbarrel')
m.tube('Auxiliary bush',34,-20,[(-420,9),(-414,11),(-408,11)],'edge',12)
# The barrel axis stays on Z=0. The slotted slide is indexed around that
# axis by the collar's flat top, independently of the mirrored arms.
housingRotation=roll(-np.radians(m.anchors['bank']['deg']))
def casing(name,rows,tone='edge'):
    return m.loft(name,[section(*row)@housingRotation.T for row in rows],tone)
slide=casing('Octagonal slide',[(-361,5,52,-43,3,11),(-283,5,53,-43,3,10),
        (-148,5,57,-45,5,10),(-61,4,58,-48,5,10),(44,4,61,-55,8,13)])
for i in range(3):
    m.inset('Slide flank',face(slide,i,2),.12,'steel',[1,0,0],2)
    m.inset('Slide cheek',patch(face(slide,i),.66,.99,0,1),.05,'armour',d=2)
# Recoil cover, its high rib and the separated return cylinders.
cover=m.loft('Raked recoil cover',[
    [m.at((381,408),1,-115),*station(-115,(406,382),(442,397),(436,444))],
    [[-35,10,-8],*station(10,(486,340),(517,353)),[38,10,-7]],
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
returnStart=len(m.parts)
for s in [-1,1]:
    m.tube('Outboard return',65*s,-21 if s>0 else -34,[(-110,10),(63,10)],'steel',12)
    for y in range(-42,-17,7):m.tube('Return rib',65*s,-21 if s>0 else -34,[(y,12),(y+3,12)],'edge',12)
    high=6 if s>0 else -9
    m.oct('Return shield',[(-109,55*s,15,-46,high,8),(-22,55*s,15,-46,high,8)],'edge')
    m.oct('Return rail',[(-78,68*s,5,-45,high-21,4),(36,72*s,5,-45,high-21,4)],'steel')
for part in m.parts[returnStart:]:part['v']=part['v']@housingRotation.T
receiver=section(76,13,87,-65,-4,25,11)@housingRotation.T
receiver[1:4]=station(76,(592,365),(614,381),(612,418))
block=m.loft('Receiver',[section(-28,3,56,-47,4,10)@housingRotation.T,
                     section(28,13,71,-59,0,14)@housingRotation.T,
                     receiver,section(142,11,66,-68,-37,13)@housingRotation.T],'edge')
e('Receiver aft side',*block[2,2:4],[614,381,612,418])
e('Receiver shoulder',*block[2,1:3],[592,365,614,381])
m.oct('Bridge link',[(12,1,18,-7,14,6),(90,2,23,-18,6,8)],'armour')
# The sloped lower rail runs into the broad receiver. Its rising sill
# remains distinct from the upper slide and covers the return rods.
rail=[]
for y,x,z in [(-350,60,-19),(-283,66,-26),(-145,70,-40),(-110,81,-41),(0,84,-47),
                (65,97,-59),(76,111,-50),(110,108,-49),(131,78,-46)]:
    rail.append(rect([x-33,y,z+9],[x-3,y,z+9],[x,y,z],[x-26,y,z-4]))
rail=m.loft('Ventral slide rail',rail,'edge')
for i in [1,3,4]:
    m.inset('Rail relief',face(rail,i,1),.18,'steel',[1,0,0],1.2)
# The core sits behind a genuinely open cage. Anchor the perimeter to the
# visible corners, then span the aperture between the top rail and sill.
front=np.array([m.at(q,1,y) for q,y in [((513,311),99),((565,335),87),((628,326),151),
                ((629,355),151),((565,359),87),((514,328),99)]])
hub=m.loft('Lower hub',[front,[[ -78,195,9],[1,195,18],[88,195,13],[91,195,-39],[5,195,-66],[-74,195,-43]],
    [[-65,319,14],[1,319,16],[91,319,10],[88,319,-43],[5,319,-66],[-65,319,-44]]])
m.inset('Hub panel',face(hub,0,2),.17,'steel',[1,0,0])
m.inset('Hub cheek',front[[1,2,3,4]],.22,'steel',[1,-1,0])
m.chain('Hub perimeter',front,[515,310,564,333,626,325,627,354,564,357,516,327])
def frame():
    # Six perimeter members surround a raked X. The two side spars use the
    # original diagonal traces. All pieces share the same face width and depth.
    m.oct('Aft hub',[(184,0,70,-58,58,18),(273,0,78,-61,61,19),(326,0,76,-43,43,21)],'steel')
    width=5.0
    topX,topY,topZ=31.3,118.8,79.55
    kneeX,kneeY,kneeZ=64.5,120.4,32.4
    baseX,baseY,baseZ=27.7,82.6,20.45
    low,high=baseZ+width,topZ-width
    slope=(topY-baseY)/(high-low)
    depth=8.5
    rake=(kneeX-topX)/(topZ-kneeZ)
    def inside(z):return topX+(topZ-z)*rake-width*np.hypot(1,rake)
    def strip(name,outline,tone='trim'):
        q=np.array(outline,dtype=float)
        return m.loft(name,[q,q+[0,depth,0]],tone)
    def framepoint(x,y,z):return np.array([x,y,z],float)
    brow=framepoint(topX,topY,topZ)
    soffit=framepoint(inside(high),topY,high)
    knee=framepoint(kneeX,kneeY,kneeZ)
    lead=(kneeZ-baseZ)/(kneeX-baseX)
    zJoin=(baseZ+lead*(inside(0)-baseX)+width)/(1+rake*lead)
    ankle=framepoint(inside(zJoin),kneeY,zJoin)
    toe=framepoint(baseX,baseY,baseZ)
    seat=framepoint(baseX,baseY,low)
    trussStart=len(m.parts)
    top=strip('Cage top rail',[brow*MIRROR,brow,soffit,soffit*MIRROR])
    strip('Cage sill',[toe*MIRROR,toe,seat,seat*MIRROR])
    sides=[]
    for side in [MIRROR,np.ones(3)]:
        sides.append(strip('Cage rake',np.array([brow,knee,ankle,soffit])*side))
        strip('Cage haunch',np.array([knee,toe,seat,ankle])*side)
    def plane(x,z):return np.array([x,baseY+(z-low)*slope,z])
    # The four arms of the X stop at a common mitre. Their outer corners
    # land on the two inclined spars where they meet the top and bottom rails.
    foot,cap=19.25,20.3
    rise=np.hypot(high-low,topY-baseY)
    def cut(delta):return width*.5*np.hypot(1,delta/rise)
    outer=cut(cap-foot)
    half=width*.5
    for _ in range(12):half=cut(foot+cap-2*(outer+half))
    a,b=foot-outer-half,cap-outer-half
    mid=low+(high-low)*a/(a+b)
    notch=half*(high-low)/(a+b)
    legs=[]
    for side in [MIRROR,np.ones(3)]:
        legs.append(strip('Cage diagonal',np.array([plane(foot+outer,low),plane(cap+outer,high),
                plane(cap-outer,high),plane(foot-outer,low)])*side))
        for x,z,d in [(a,low,-notch),(b,high,notch)]:
            strip('Cage tie',np.array([plane(x-half,z),plane(x+half,z),plane(half,mid),
                  plane(0,mid),plane(0,mid+d)])*side,'edge')
    # Continue the side returns to the bulkhead, meeting the same tapered
    # roof at its top and inside edges. No rail extends into the roof.
    rear=framepoint(27.6,286.6,75.05)
    rearInside=rear-[0,0,width]
    def at_bulkhead(point,end):
        start=point+[0,depth,0]
        return start+(end-start)*(157-start[1])/(end[1]-start[1])
    outerTop=at_bulkhead(brow,rear)
    innerTop=at_bulkhead(soffit,rearInside)
    outerKnee=framepoint(60,157,27.2)
    innerKnee=framepoint(55,157,31.2)
    for side in [MIRROR,np.ones(3)]:
        q=np.array([brow,knee,ankle,soffit])
        m.loft('Cage return',[(q+[0,depth,0])*side,
                np.array([outerTop,outerKnee,innerKnee,innerTop])*side],'edge')
    m.anchors['truss']=dict(indices=list(range(trussStart,len(m.parts))),section=width,
        depth=depth,pattern='X',pairs=[[0,0],[1,1],[2,4],[3,5],[6,9],[7,10],[8,11],[12,13]],mirrorX=0)
    wall=np.array([innerTop*MIRROR,innerTop,innerKnee,[baseX,157,low],[-baseX,157,low],innerKnee*MIRROR])
    m.loft('Cage back',[wall,wall+[0,1,0]],'dark')
    # Flat contact surface under the sill, with swept shoulders over the hub.
    def section(a,b):
        return [a,b,[b[0],157,b[2]],[a[0],157,a[2]]]
    floor=np.array(section(toe*MIRROR,toe))
    m.loft('Truss floor',[floor,floor-[0,0,6]],'steel')
    shelf=np.array(section(seat*MIRROR,seat));shelf[:2,1]+=depth
    m.loft('Truss deck',[shelf,shelf-[0,0,width]],'dark')
    for side in [MIRROR,np.ones(3)]:
        a=ankle+[0,depth,0];k=knee+[0,depth,0]
        m.loft('Truss wing floor',[np.array([toe+[0,depth,0],seat+[0,depth,0],[baseX,157,low],[baseX,157,baseZ]])*side,
            np.array([k,a,innerKnee,outerKnee])*side],'dark')
    roof=m.loft('Cage roof',[rect(*top[1,:2],soffit+[0,depth,0],soffit*MIRROR+[0,depth,0]),
                             rect(rear*MIRROR,rear,rearInside,rearInside*MIRROR)])
    e('Cage brow',*top[0,:2],[551,249,603,268])
    e('Roof edge',*roof[:,1],[603,268,689,212])
    e('Far roof edge',*roof[:,0],[551,249,648,194])
    e('Port cage rake',sides[0][0,1],sides[0][0,0],[513,277,551,249])
    e('Starboard cage rake',sides[1][1,0],sides[1][1,1],[603,268,626,325])
    for j,trace in enumerate([[532,311,560,257],[563,324,592,270]]):
        e('Diagonal brace '+str(j),*legs[j][0,:2],trace)
    grate=m.oct('Roof grille',[(160,0,21,70,87,4),(245,0,24,70,89,5)],'edge')
    e('Roof grille ridge',*grate[:,1],[613,245,662,216])
    for y in range(175,242,12):
        z=(y-175)*.03
        m.oct('Roof fin',[(y,0,21,75+z,90+z,2),(y+5,0,21,75+z,90+z,2)],'trim')
    return [toe*MIRROR,knee*MIRROR,brow*MIRROR,brow,sides[1][1,1],knee,toe]
opening=frame()
# Two nozzles mirror across the mid-plane. The single starboard
# nozzle and the barrel are exactly on it.
for x,z,end,r,label in [(-10,40,384,32,'Upper'),(-10,-40,384,32,'Lower'),(46,0,440,33,'Centre')]:
    m.tube('Drive core',x,z,[(241,r*.95),(330,r*.96),(end-38,r)],'steel')
    m.tube('Drive jacket',x,z,[(269,r*1.04),(278,r*1.15),(end-51,r*1.15),(end-47,r*1.02)],'edge')
    m.engine(x,z,end,r,label+' drive')
for x in [-59,72]:
    m.tube('Shoulder spool',x,33,[(158,24),(169,29),(239,28),(249,22),(277,22)],'edge')
    for y in [161,179,231,247]:
        m.tube('Spool band',x,33,[(y,29),(y+5,30)],'steel',12)
for side,label in [(-1,'Port'),(1,'Starboard')]:
    m.oct('Ventral launcher',[(119,49*side,20,-99,-55,6),(209,49*side,22,-85,-42,8)],'edge')
    m.socket(label+' ventral launcher_muzzle',[side*49,117,-89])

# The shared mid-plane is local Z=0, including the port boom's neutral axis.
def foil(name,stations):
    return m.loft(name,[rect(a,b,b-[0,0,h],a-[0,0,h]) for a,b,h in stations])
boom=foil('Level port boom',[(np.array([-197,134,12]),np.array([-192,230,12]),24),
      (np.array([-135,140,12]),np.array([-135,252,12]),24),
      (np.array([-49,144,12]),np.array([-49,270,12]),24)])
e('Boom trailing edge',boom[0,1],boom[1,1],[490,192,542,207])
m.inset('Port outer panel',face(boom),.09,'edge')
m.inset('Port inner panel',face(boom,1),.08,'edge')
m.oct('Boom heel',[(125,-74,24,-19,19,6),(247,-73,25,-20,20,6)],'edge')
m.oct('Cabin joint',[(161,-170,22,-10,25,7),(203,-170,22,-9,25,6)],'edge')
m.grille('Port boom intake',rect([-95,125,14],[-64,125,14],[-64,125,-10],[-95,125,-10]),3,normal=[0,-1,0])

# One continuous pressure hull. Every rail and pane is built from the same
# starboard half-sections about a local centreline through the round end cap.
first=len(m.parts)
cx=m.cx
g=m.groups
def cheek(q,w):
    return m.at(q,0,cx+w)
def capsule(top,sill,belt,jaw):
    right=np.array([top,sill,belt,jaw])
    return np.vstack([reflect(top,cx),right,reflect(right[1:][::-1],cx)])
def arch(name,q,w):
    # Outer sill marks on the opposite side are hidden by the screen.
    return mix(g[name],cheek(q,w),.91)
chin=capsule(g['Nose'],cheek((310,275),20),cheek((311,287),20),g['Chin'])
# A continuous rake through the two reconstructed endpoints keeps the
# octagonal nose and its inset coplanar even at high magnification.
chin[:,1]=np.interp(chin[:,2],[chin[4,2],chin[1,2]],[chin[4,1],chin[1,1]])
cab=m.loft('Pressure hull',[
    chin,
    capsule(g['Front arch'],arch('Sill',(332,257),27),cheek((335,274),29),cheek((331,290),21)),
    capsule(g['Screen arch'],arch('Belt',(390,231),44),cheek((395,252),49),cheek((383,282),36)),
    capsule(g['Roof arch'],arch('Aft sill',(428,197),49),cheek((434,232),53),cheek((423,269),37))],'edge')
shell=m.loft('Cabin aft shell',[cab[-1],
    capsule(g['Roof arch']+[0,6,-2],arch('Cheek',(439,199),52),[cx+54,139,-18],[cx+37,149,-60]),
    capsule(g['Aft roof'],arch('Side break',(494,167),52),[cx+54,227,-16],[cx+39,229,-56]),
    capsule(g['Band roof'],[cx+54,241,42],[cx+54,241,-16],[cx+39,242,-54]),
    capsule(g['Cap roof'],cheek((520,164),52),[cx+52,276,-15],[cx+36,274,-47])])
# Flat front lip and dark inset above the tapered lower chin.
nosePanel=mix(cab[0],cab[0].mean(0),.23)
nosePanel[:,1]-=1.5
m.loft('Nose insert',[nosePanel,nosePanel+[0,4,0]],'steel')
m.inset('Nose recess',nosePanel,.22,'dark',[0,-1,0])
m.inset('Cabin bonnet',face(cab),.2,'armour')
for i in [1,2]:
    q=face(cab,i)
    m.inset('Pressure pane',q,.135,'glass',d=1.6)
m.inset('Cabin roof hatch',patch(face(shell,1),.17,.83,.11,.68),.1,'edge')
band=section(223,cx,56,-56,78,26,34)
m.loft('Pressure band',[band,band+[0,11,0]],'steel')
m.tube('Sealed aft cap',cx,0,[(258,42),(277,50),(324,49),(336,41),(342,31)],'steel',24)
m.tube('Sealed plug',cx,0,[(339,30),(344,24)],'edge',24)
one=len(m.parts)
for i in [1,2]:
    q=face(cab,i,1)
    if i==1:q=q[[0,2,3]]
    m.inset('Quarter pane',q,.14,'glass',[1,0,0],1.6)
    m.inset('Lower cheek',face(cab,i,2),.12,'armour',[1,0,0])
    m.inset('Chin rail',face(cab,i,3),.10,'edge',[1,0,-1])
m.inset('Cabin side hatch',face(shell,1,1),.22,'edge',[1,0,1])
m.inset('Cabin flank',face(shell,1,2),.14,'armour',[1,0,0])
for part in m.parts[one:]:
    m.parts.append(dict(part,v=reflect(part['v'],cx),name='Far '+part['name']))
m.capsule=range(first,len(m.parts))
for name,r,i,j in [('Nose',cab,0,1),('Chin',cab,0,4),('Front arch',cab,1,1),('Screen arch',cab,2,1),
        ('Roof arch',cab,3,1),('Aft roof',shell,2,1),('Band roof',shell,3,1),('Cap roof',shell,4,1),
        ('Sill',cab,1,2),('Belt',cab,2,2),('Aft sill',cab,3,2),('Cheek',shell,1,2),('Side break',shell,2,2)]:
    measure(m,'capsule',name,r[i,(1-j)%8],r[i,j])
m.chain('Far glazing',cab[1:,0],[295,232,338,177,380,146])
m.chain('Near glazing',cab[1:,1],[325,247,375,193,422,163])
m.chain('Glazing sill',cab[1:,2],[332,257,390,231,428,197])
for i,t in enumerate([[295,232,325,247],[338,177,375,193],[380,146,422,163]]):
    e('Cabin arch '+str(i),*cab[i+1,:2],t)
m.chain('Cabin jaw',cab[:,4],[310,295,331,290,383,282,423,269])
e('Capsule pillar',*cab[2,1:3],[375,193,390,231])
e('Capsule nose',*cab[0,:2],[280,257,304,268])
e('Nose ramp',*cab[:2,0],[280,257,295,232])
e('Capsule roof ridge',shell[1,1],shell[2,1],[422,163,479,133])
e('Far capsule roof',shell[1,0],shell[2,0],[380,146,438,119])
e('Capsule pressure band',*shell[2,1:3],[479,133,496,166])
e('Capsule side seam',*shell[1:3,2],[439,199,496,167])
e('Cabin rear bevel',shell[4,1],shell[4,2],[503,127,520,164])

# An identical reflected assembly includes skins, sockets, pod, ribs and gun.
zmirror=np.array([1,1,-1])
start=len(m.parts)
# The heel is bevelled into the sleeve. The underside is determined by
# visible lower-wing marks and reflected up, including the skew of the root.
upper=m.loft('Upper starboard wing',[
    rect(m.at((637,320),2,55),m.at((742,269),2,57),
         m.at((707,343),2,-39)*zmirror,m.at((651,405),2,-40)*zmirror),
    rect(g['Wing break'],g['Wing break heel'],
         m.at((764,394),2,-72)*zmirror,m.at((715,459),2,-77)*zmirror),
    rect(g['Tip leading'],mix(g['Tip trailing'],m.at((904,298),2,144),.6),
         m.at((845,500),2,-129)*zmirror,m.at((799,544),2,-134)*zmirror)])
for j in range(2):
    for k,d in [(0,1),(2,-1)]:
        m.inset('Upper wing panel',patch(face(upper,j,k),.07,.94,.06,.94),.055,'edge',[0,0,d],1.5)
for i in range(2):
    q=face(upper,i,3)
    m.rod('Upper leading strip',mix(q[0],q[3],.09),mix(q[0],q[3],.92),3.2,3.8,'steel')
# Each lip is reconstructed from all four pairs on the sleeve.
heel=g['Root inner crest']+[-1.4,-1,0]
toe=g['Root outer crest']+[-1.4,-1,0]
inner=g['Root sill']
outer=g['Root outer sill']
socket=np.array([heel,toe,toe+[3,0,-4],outer+[3,0,4],outer,inner,inner+[-3,0,4],heel+[-3,0,-4]])
seat=m.loft('Upper wing socket',[socket,section(246,103,30,27,64,6)],'edge')
m.grille('Upper hinge grille',seat[0][[0,1,4,5]],3,normal=[0,-1,0],margin=.19)
x,z=np.mean([g[q] for q in ['Pod axis','Muzzle','Sleeve','Tip rear axis']],0)[[0,2]]
back=g['Pod axis'][1]
tip=g['Muzzle'][1]
pod=m.oct('Upper tip pod',[(back-2,x,15,z-16,z+16,5),(back+6,x-1,17,z-19,z+19,5,3.5),
                (back+86,x+1,16,z-18,z+18,5,3.5),(back+95,x+2,13,z-14,z+14,5)],'edge')
m.tube('Upper plug',x+2,z,[(back+90,11),(back+110,11),(back+116,9)],'steel',12)
for j,d in [(0,1),(4,-1)]:m.inset('Upper pod hatch',face(pod,1,j),.26,'armour',[0,0,d])
m.gun(x,z,tip,back+7,6.35,'Upper starboard')
m.tube('Upper collar',x,z,[(back-8,8),(back-4,10),(back+2,11)],'steel',12)
stop=len(m.parts)
for part in m.parts[start:stop]:
    m.parts.append(dict(part,v=part['v']*zmirror,name=part['name'].replace('Upper','Lower')))
m.socket('Lower starboard_muzzle',m.sockets[-1]['p']*zmirror)
m.oct('Wing hinge',[(140,87,20,-53,53,9),(226,83,24,-56,56,9)],'steel')
m.oct('Strut seat',[(108,8,47,-46,-26,8),(181,8,61,-56,-19,10)],'steel')
for name,q in [('Muzzle',np.array([x,tip,z])),('Pod axis',np.array([x,back,z])),
    ('Sleeve',np.array([x,tip+.63*(back+7-tip),z])),('Tip rear axis',np.array([x+2,back+116,z])),
    ('Root inner crest',seat[0,0]),('Root outer crest',seat[0,1]),
    ('Root outer sill',seat[0,4]),('Root sill',seat[0,5]),('Wing break',upper[1,0]),
    ('Wing break heel',upper[1,1]),('Tip leading',upper[2,0]),('Tip trailing',upper[2,1]),
    ('Outer forward',pod[1,1]),('Outer lower',pod[1,3]),('Aft shoulder',pod[2,1]),
    ('Aft chamfer',pod[2,3]),('Inner crown',pod[1,0]),('Inner heel',pod[2,0])]:
    measure(m,'wing',name,q,q*zmirror)
m.anchors['symmetry']=dict(wingParts=[start,stop],capsuleParts=list(m.capsule),centreX=cx,midplaneZ=0)
lower=upper*zmirror
for name,wing,frontLine,backLine in [
    ('Upper',upper,[637,320,751,323,868,330],[742,269,812,282,904,298]),
    ('Lower',lower,[651,405,715,459,799,544],[707,343,764,394,845,500])]:
    i,j=(0,1) if name=='Upper' else (3,2)
    m.chain(name+' leading edge',wing[:,i],frontLine)
    m.chain(name+' trailing edge',wing[:,j],backLine)
    q=pod if name=='Upper' else pod*zmirror
    i,j,k=(1,3,0) if name=='Upper' else (4,2,5)
    e(name+' tip ridge',q[1,i],q[2,i],[888,327,931,296] if name=='Upper' else [815,548,859,511])
    e(name+' tip outer chine',q[1,j],q[2,j],[891,354,933,323] if name=='Upper' else [819,568,860,533])
    e(name+' tip inside ridge',q[1,k],q[2,k],[868,322,913,289] if name=='Upper' else [798,535,844,501])
e('Upper socket lip',*seat[0,:2],[638,319,669,326])
m.region('Collar end',collar[0],'Heavy octagonal collar','Collar face','Muzzle collar','Long barrel','Auxiliary bush','Muzzle','Sleeve')
m.region('Collar outer wall',face(collar,0,3),'Heavy octagonal collar','Collar side shield')
m.region('Collar roof',face(collar,0,1),'Heavy octagonal collar','Collar cap')
m.region('Recoil housing end',cover[0],'Raked recoil cover','Recoil bezel')
m.region('Recoil housing roof',face(cover,0,1),'Raked recoil cover','Slide panel','Recoil ridge')
m.region('Slide side',face(slide,1,2),'Octagonal slide','Slide flank')
m.region('Truss opening',opening,
    'Cage roof','Cage back','Cage diagonal','Cage tie','Cage rake','Cage haunch',
    'Cage top rail','Cage sill','Cage return','Truss floor','Truss deck','Truss wing floor','Aft hub','Lower hub','Shoulder spool','Spool band')
m.region('Hub cheek',front[[1,2,3,4]],'Lower hub','Hub cheek','Truss floor')
m.region('Capsule nose',cab[0],'Pressure hull','Nose insert','Nose recess')
m.region('Windscreen frame',face(cab,1),'Pressure hull','Pressure pane','Cabin bonnet')
m.region('Skylight frame',face(cab,2),'Pressure hull','Pressure pane')
m.region('Capsule roof',face(shell,1),'Cabin aft shell','Cabin roof hatch','Pressure band')
m.region('Capsule shoulder',face(shell,1,1),'Cabin aft shell','Cabin side hatch','Pressure band')
for label,sign in [('Upper',1),('Lower',zmirror)]:
    i,j,k=(1,2,3) if label=='Upper' else (4,3,2)
    m.region(label+' pod flank',np.stack([*pod[1,[i,j,k]],*pod[2,[k,j,i]]])*sign,label+' tip pod')
symmetric_triangles([m.parts[i] for i in m.capsule]+m.parts[start:stop*2-start])
m.finish()
