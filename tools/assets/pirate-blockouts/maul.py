from geometry import *
import landmarks

m=Hull('maul',landmarks.maul)
p=m.p
e=m.edge
tip=p['nose']
foot=p['glassFoot']
core=m.loft('Central ram',[sided(tip,p['keel']),sided(foot,[55,-354,-69]),
    sided(np.array([64,-220,61]),[61,-220,-89]),sided(np.array([97,-120,92]),[91,-120,-97]),
    sided(np.array([114,68,99]),[100,68,-93]),sided(np.array([111,191,66]),[104,191,-85]),
    sided(np.array([99,360,45]),[94,360,-61])])
e('Ram crown',*core[0,:2],[158,546,231,586])
e('Ram base',*core[0,2:],[236,634,165,591])
e('Near ram slope',core[0,1],core[1,1],[231,586,264,524])
e('Far ram slope',core[0,0],core[1,0],[158,546,202,486])
m.inset('Ram plate',patch(face(core),.19,.81,0,.94),.03)
glass=m.glass([(foot,np.array([46,-349,30])),(p['glassPeak'],m.at((350,475),0,59)),
    (p['glassRear'],m.at((396,422),0,56))])
for j,trace in enumerate([[202,486,262,392,320,352],[264,524,325,424,389,384]]):
    m.chain(['Far screen','Near screen'][j],glass[:,j],trace)
for i,t in enumerate([[202,486,264,524],[262,392,325,424],[320,352,389,384]]):
    e('Glazing arch '+str(i),*glass[i,:2],t)
e('Side pillar',*glass[1,1:3],[325,424,350,475])
m.loft('Canopy fairing',[glass[-1],sided(p['hatch'],np.array([66,-129,65]))])
# Broad first step, narrower raised spine and a separate return above the cooler.
# Each tier has a vertical riser and a visible overhanging bevel.
deck=m.oct('Stepped dorsal belt',[(-133,0,68,72,114,10,9,3),(-41,0,69,71,115,8,7),
    (87,0,68,57,109,9,9),(144,0,63,54,94,8,8)],'edge')
bridge=m.oct('Bridge step',[(-129,0,61,97,122,8,5,4),(-55,0,60,101,123,7,5),
    (-38,0,58,102,125,6,6)])
m.inset('Flight hatch',patch(face(bridge),.18,.82,.09,.89),.06,'edge',d=2)
ridge=m.oct('Raised spine',[(-47,0,61,103,133,7,6,7), (69,0,64,100,134,8,6),
    (86,0,65,96,135,8,6),(137,0,56,81,106,7,6)],'armour')
m.grille('Dorsal vanes',face(ridge,2),6,normal=[0,0,1])
m.inset('Access panel',patch(face(ridge),.08,.92,.3,.66),.04,'edge',d=3)
m.oct('Rear spine',[(120,0,72,-37,89,13),(280,0,75,-40,91,9),(363,0,67,-55,74,10)],'edge')
m.grille('Cooler',rect([-49,147,90],[49,147,90],[49,278,92],[-49,278,92]),7,normal=[0,0,1])
for y,z in [(245,96),(271,102)]:
    m.oct('Cooler step',[(y,0,59,68,z,8,5,4),(y+32,0,59,68,z,8,5)],'edge')
start=len(m.parts)
m.oct('Chin lug',[(-413,25,6,-53,-9,2),(-399,25,8,-54,-4,2)],'edge')
# Thin coaming blends into the steep cheeks and the two-faced shoulder step.
def cheek(a,b,base):
    return rect(a,b,base,[a[0],base[1],base[2]-5])
c=m.loft('Rising cheek',[
    cheek(p['tipInner'],p['tipOuter'],p['tipFoot']),
    cheek([54,-287,54],p['chine1'],p['cheekHeel']),
    cheek([51,-222,73],p['chine2'],p['cheekFoot']),
    cheek([57,-130,99],p['bridge'],[128,-131,-80]),
    cheek([57,-54,97],[126,-54,105],[127,-54,-80]),
    cheek([57,114,96],[128,114,84],[129,114,-73])])
m.chain('Near cheek',c[:3,1],[321,608,387,527,434,472])
m.chain('Far cheek',c[:3,1]*MIRROR,[128,498,193,422,237,369])
m.chain('Lower cheek',c[:3,2],[324,663,390,643,438,605])
e('Nose plate',*c[0,:2],[268,579,321,608])
e('Side plate',*c[0,1:3],[321,608,324,663])
e('Cheek rake',c[2,1],c[3,1],[434,472,503,391])
e('Far cheek rake',c[2,1]*MIRROR,c[3,1]*MIRROR,[237,369,311,295])
for i in [0,1,2]:
    m.inset('Cheek inset',face(c,i),.12,'edge' if i==2 else 'armour')
    m.inset('Skirt',face(c,i,1),.09,'edge',[1,0,0])
m.inset('Service cover',patch(face(c,2),.15,.84,.12,.8),.15,'trim',d=5)
m.grille('Shoulder slot',face(c,3),5,normal=(0,0,1),margin=.25)
m.oct('Gun seat',[(-388,91,20,-49,-8,4),(-368,91,22,-52,-5,5)],'edge')
well=patch(face(c),.23,.72,.10,.65)
cowl=m.loft('Brow scoop',[well,rect(well[0]+[1,23,26],well[1]+[-1,23,26],
                             well[2]+[-2,5,7],well[3]+[2,5,7])])
m.inset('Brow throat',face(cowl),.22,'dark',[0,-1,0])
# Diagonal deep intakes are bounded by the cheek and the outboard wall.
a,b=p['chine2'],p['inletCorner']
b0=m.at((546,596),0,210)
a0=c[2,2]
mouth=rect(a,b,b0,a0)
duct(m,'Diagonal intake',mouth,[-14,21,0],7,False,.16)
e('Intake sill',a0,b0,[438,605,546,596])
e('Intake roof',a,b,[434,472,546,485])
e('Intake outside',b,b0,[546,485,546,596])
e('Intake inside',a,a0,[434,472,438,605])
e('Far flared step',a*MIRROR,b*MIRROR,[237,369,228,321])
# Keep the rear edge of the aperture open. The housing begins behind its back wall.
s0=rect([121,-208,65],[199,-149,51],[197,-149,-66],[117,-203,-78])
s1=rect(p['bridge'],p['chine3'],[210,-67,-62],[118,-131,-80])
s2=rect([123,91,97],[205,91,58],[201,91,-63],[116,91,-75])
s3=rect([115,181,70],[185,181,42],[183,181,-53],[114,181,-65])
shoulder=m.loft('Shoulder housing',[s0,s1,s2,s3])
m.loft('Outer intake wall',[rect(b,b0,s1[2],s1[1]),rect(b,b0,s1[2],s1[1])+[-14,1,0]])
m.loft('Shoulder crown',[rect(a,b,s1[1],s1[0]),rect(a,b,s1[1],s1[0])+[0,0,-8]])
m.inset('Gusset',patch([a,b,s1[1],s1[0]],.16,.83,.12,.54)[[0,1,3]],.12,'edge',d=4)
m.inset('Shoulder plate',patch([a,b,s1[1],s1[0]],.12,.91,.58,.96),.07,'edge')
e('Shoulder wall',b,s1[1],[546,485,622,431])
saddle=m.loft('Armoured saddle',[
    [[60,-51,108],p['saddleTop'],p['saddle'],[217,-60,44],[121,-51,90],[60,-51,89]],
    [[60,63,101],p['saddleBack'],p['saddleEdge'],[219,51,40],[121,64,80],[60,63,78]]])
m.inset('Saddle plate',face(saddle,0,1),.15,'edge',d=2)
e('Saddle rake',*saddle[0,1:3],[560,349,635,421])
e('Far saddle rake',*(saddle[0,1:3]*MIRROR),[371,261,302,265])
e('Saddle ridge',*saddle[:,1],[560,349,639,310])
e('Saddle skirt',*saddle[:,2],[635,421,711,378])
tab=m.oct('Tie down',[(-37,66,28,101,136,7,6,4), (0,66,27,101,136,7,6)],'edge')
m.inset('Tie down plate',face(tab),.18,'armour')
# Lateral launcher pods. Lofted octagons taper into a recessed shutter.
m.oct('Pod strut',[(-78,214,21,-40,25,8),(68,212,24,-42,27,9)],'steel')
shutter=section(-112,252,29,-52,42,8)
shutter[3]=p['podFoot']
shutter[5]=p['podKeel']
r=m.loft('Ordnance pod',[shutter,section(-84,252,42,-76,55,17,29),
          section(84,252,42,-76,55,17,29),section(96,252,36,-63,51,13)],'edge')
m.inset('Launch recess',r[0],.15,'dark',[0,-1,0],1)
m.inset('Shutter',r[0],.25,'steel',[0,-1,0],2.5)
for y in [-82,61]:
    m.oct('Strap',[(y,252,45,-79,58,17,29),(y+15,252,45,-79,58,17,29)],'armour')
m.inset('Casing hatch',patch(face(r,1,2),.13,.91,.25,.75),.18,'steel',[1,0,0])
e('Pod roof',r[1,1],r[2,1],[661,479,778,393])
e('Pod wall',r[1,2],r[2,2],[684,509,797,424])
e('Pod base',r[1,3],r[2,3],[682,573,793,488])
# Tall engine columns with chamfered jackets and sloping intake ramps.
m.oct('Lower drive block',[(143,125,56,-64,51,12),(207,124,61,-66,65,12),
    (353,124,60,-52,49,12),(409,124,49,-41,32,12)],'edge')
m.oct('Ramp support',[(115,121,34,32,62,6),(226,121,36,32,111,7)],'armour')
drive=m.oct('Upper engine',[(206,123,62,4,122,21,24),(242,123,63,3,122,21,24),
                               (383,123,62,4,122,21),(413,123,60,10,119,19)])
m.inset('Inlet surround',drive[0],.20,'dark',[0,-1,0])
m.inset('Engine shell',face(drive,1),.10,'armour')
m.inset('Return duct',face(drive,1,2),.2,'steel',[1,0,0])
for j in range(4):m.inset('Duct rib',patch(face(drive,1,2),.17,.83,.15+j*.18,.24+j*.18),.02,'edge',[1,0,0],3)
m.oct('Engine collar',[(373,123,65,2,125,21),(387,123,65,2,125,21)],'edge')
m.oct('Bell housing',[(393,123,61,6,118,20),(440,123,56,10,111,20)],'steel')
e('Tower crown',*drive[0,:2],[695,217,759,244])
e('Tower outside bevel',*drive[0,1:3],[759,244,775,272])
e('Far tower crown',*(drive[0,:2]*MIRROR),[571,163,514,141])
e('Tower outer ridge',drive[1,1],drive[2,1],[781,231,860,181])
e('Tower inside ridge',drive[1,0],drive[2,0],[716,205,794,154])
e('Far tower ridge',drive[1,1]*MIRROR,drive[2,1]*MIRROR,[534,131,618,88])
m.oct('Lower bell housing',[(298,123,53,-74,9,15),(388,123,54,-81,7,15),
                             (429,123,48,-78,2,14)],'steel')
m.oct('Lower engine collar',[(375,123,55,-83,9,16),(391,123,55,-83,9,16)],'edge')
m.mirror(start)
for s,label in [(-1,'Port'),(1,'Starboard')]:
    m.engine(123*s,63,464,49,label+' upper drive')
    m.engine(123*s,-39,454,43,label+' lower drive')
    m.gun(s*p['muzzle'][0],p['muzzle'][2],p['muzzle'][1],-373,12,label+' forward')
    m.socket(label+' ordnance launcher_muzzle',[252*s,-121,-5])
m.region('Central ram face',core[0],'Central ram','Chin lug','Far Chin lug')
m.region('Ram slope',face(core),'Central ram','Ram plate')
m.region('Near nose end',c[0],'Rising cheek','Gun seat','Muzzle','Sleeve')
m.region('Near cheek wall',face(c,0,1),'Rising cheek','Skirt')
m.region('Cheek return',face(c,1,1),'Rising cheek','Skirt')
rim=['Diagonal intake rim','Diagonal intake vane','Diagonal intake well']
m.region('Diagonal intake rim',mouth,*rim)
m.region('Diagonal intake opening',mix(mouth,mouth.mean(0),.16),*rim)
m.region('Ordnance pod end',r[0],'Ordnance pod','Shutter','Launch recess')
m.region('Ordnance pod flank',face(r,1,2),'Ordnance pod','Strap','Casing hatch')
m.region('Windscreen frame',face(glass),'Canopy frame','Windshield')
m.region('Skylight frame',face(glass,1),'Canopy frame','Skylight')
m.region('Tower roof',face(drive,1),'Upper engine','Engine shell','Engine collar')
m.region('Tower front bevel',face(drive,0,1),'Upper engine')
m.region('Shoulder saddle',face(saddle,0,1),'Armoured saddle','Saddle plate')
m.finish()
