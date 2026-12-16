"""Section and plate primitives for the unpainted review meshes."""
import json
import numpy as np
from reconstruct import View, OUT, LENGTH, MIRROR, FROZEN
from hashlib import sha256

def unit(p):
    return p/np.linalg.norm(p)

def mix(p,q,t):
    return np.asarray(p)*(1-t)+np.asarray(q)*t

def patch(q,l,r,a,b):
    def at(u,v):
        return mix(mix(q[0],q[1],u),mix(q[-1],q[-2],u),v)
    return np.array([at(l,a),at(r,a),at(r,b),at(l,b)])

def face(r,i=0,j=0):
    k=(j+1)%len(r[0])
    return np.array([r[i,j],r[i,k],r[i+1,k],r[i+1,j]])

def section(y,x,w,lo,hi,b=5,h=None,rake=0,tilt=0,lean=0):
    """Octagon with separate side lean, crown slope and fore-aft rake."""
    h=b if h is None else h
    assert w>b and hi-lo>2*h-1e-6 and w-b>lean
    return np.array([[x+u,y+rake*(z-lo)/(hi-lo),z+u/w*tilt]
                     for u,z in [(-w+b+lean,hi),(w-b-lean,hi),(w-lean,hi-h),(w,lo+h),
                                 (w-b,lo),(-w+b,lo),(-w,lo+h),(-w+lean,hi-h)]])

def sided(top,lower):
    """Mirrored section with an asymmetric side profile."""
    return np.array([top*MIRROR,top,lower,lower*MIRROR])

def rect(a,b,c,d):
    return np.array([a,b,c,d],float)

def ring(x,y,z,r,n=16,vertical=False,phase=.5):
    u=(np.arange(n)+phase)*np.pi*2/n
    v=np.full(n,0.)
    a,b=r*np.cos(u),r*np.sin(u)
    return np.stack((a,b,v) if vertical else (a,v,b),axis=1)+[x,y,z]

def encode(obj):
    if isinstance(obj,np.ndarray):return obj.tolist()
    if isinstance(obj,np.generic):return obj.item()
    raise TypeError(type(obj))

def save(name,data,pretty=False):
    (OUT/name).write_text(json.dumps(data,default=encode,allow_nan=False,indent=2 if pretty else None)+'\n')

class Hull(View):
    def __init__(self,id,marks=None):
        super().__init__(id)
        self.p=self.solve(marks or {})
        self.parts=[]
        self.edges=[]
        self.sockets=[]
        self.group='hull'
        self.anchors={}
        self.regions=[]
    def socket(self,name,position,**props):
        self.sockets.append(dict(name=name,p=np.array(position),**props))
    def mirror(self,start):
        for part in self.parts[start:]:
            self.parts.append(dict(part,v=part['v']*MIRROR,name='Far '+part['name']))
    def solid(self,name,vertices,faces,tone='armour'):
        self.parts.append(dict(name=name,v=np.array(vertices,float),faces=faces,tone=tone,group=self.group))
    def loft(self,name,rings,tone='armour',closed=False):
        r=np.array(rings,float)
        m,n,_=r.shape
        faces=[] if closed else [list(reversed(range(n))),list(range((m-1)*n,m*n))]
        for i in range(m if closed else m-1):
            for j in range(n):
                a=j+i*n;b=(j+1)%n+i*n
                faces.append([a,b,(b+n)%(m*n),(a+n)%(m*n)])
        self.solid(name,r.reshape(-1,3),faces,tone)
        return r
    def oct(self,name,sections,tone='armour'):
        return self.loft(name,[section(*s) for s in sections],tone)
    def tube(self,name,x,z,stations,tone='steel',n=16,vertical=False,closed=False):
        return self.loft(name,[ring(x,z,y,r,n,True) if vertical else ring(x,y,z,r,n) for y,r in stations],tone,closed)
    def rod(self,name,a,b,w,h=None,tone='trim'):
        a,b=np.array(a),np.array(b)
        n=unit(b-a)
        u=unit(np.cross(n,[0,0,1] if abs(n[2])<.9 else [0,1,0]))*w/2
        v=unit(np.cross(n,u))*(h or w)/2
        offsets=np.array([-u-v,u-v,u+v,-u+v])
        return self.loft(name,[a+offsets,b+offsets],tone)
    def pad(self,name,q,tone='trim',depth=2,normal=(0,0,1),foot=1):
        q=np.array(q)
        n=unit(np.cross(q[1]-q[0],q[-1]-q[0]))
        if n@normal<0:n=-n
        return self.loft(name,[q-foot*n,q+depth*n],tone)[1]
    def inset(self,name,q,gap=.09,tone='steel',normal=(0,0,1),d=1):
        q=np.array(q)
        return self.pad(name,mix(q,q.mean(axis=0),gap),tone,d,normal)
    def grille(self,name,q,count=5,across=False,normal=(0,-1,0),margin=.08):
        q=np.array(q)
        n=unit(np.cross(q[1]-q[0],q[-1]-q[0]))
        if n@normal<0:n=-n
        top=self.inset(name+' throat',q,margin,'dark',n,1)
        for k in range(count):
            a=(k+.55)/(count+.55)
            l,r=a-.21/(count+.55),a+.21/(count+.55)
            vanes=patch(top,l,r,.035,.965) if across else patch(top,.035,.965,l,r)
            self.pad(name+' vane',vanes,'steel',3,n)
        return top
    def glass(self,stations):
        r=self.loft('Canopy frame',[sided(a,b) for a,b in stations],'trim')
        for i in range(2):
            self.inset('Windshield' if i==0 else 'Skylight',face(r,i),.14,'glass',d=1.1)
            for s in [1,-1]:
                q=face(r,i,1)*(MIRROR if s==-1 else 1)
                if i==0:q=q[[0,2,3]]
                self.inset('Quarter window',q,.18,'glass',[s,0,0],1.2)
        return r
    def engine(self,x,z,end,r,label):
        self.tube('Thrust bell',x,z,[(end-r*1.7,r*.82),(end-r*.8,r),(end-4,r*.96),
            (end,r*.89),(end,r*.74),(end-r*.41,r*.64)],'steel')
        self.tube('Nozzle throat',x,z,[(end-r*.46,r*.62),(end-r*.32,r*.6)],'dark')
        self.tube('Nozzle lip',x,z,[(end-r*.4,r*.99),(end-r*.28,r*.99)],'trim',closed=False)
        self.socket(label+'_exhaust',[x,end+.3,z])
    def gun(self,x,z,a,b,r,label):
        delta=b-a
        self.tube('Muzzle',x,z,[(a+r*.6,r*.67),(a,r*.68),(a,r),(a+.28*delta,r),
                       (a+.33*delta,r*.85),(b,r*.85)],'steel',12)
        self.tube('Sleeve',x,z,[(a+delta*.63,r*.9),(a+delta*.68,r*1.22),(b,r*1.24)],'trim',12)
        self.socket(label+'_muzzle',[x,a-.2,z])
    def region(self,name,points,*parts):
        """Outer mesh corners and the solids that belong to this visible region."""
        self.regions.append(dict(name=name,world=np.array(points),parts=parts))
    def edge(self,name,a,b,trace):
        self.edges.append(dict(name=name,world=np.array([a,b]),trace=np.reshape(trace,(2,2))))
    def chain(self,name,points,trace):
        t=np.reshape(trace,(-1,2))
        assert len(t)==len(points)
        for i,(a,b) in enumerate(zip(points,points[1:])):
            self.edge(name+' '+str(i+1),a,b,t[i:i+2])
    def finish(self):
        points=np.vstack([p['v'] for p in self.parts if p['group']=='hull'])
        mn,mx=points.min(axis=0),points.max(axis=0)
        origin=(mn+mx)/2
        origin[0]=0
        scale=LENGTH[self.ship]/(mx[1]-mn[1])
        # Every reported segment must join vertices on a real model edge.
        def key(a):return tuple(np.round(a,5))
        lookup={}
        for i,part in enumerate(self.parts):
            for f in part['faces']:
                for a,b in zip(f,f[1:]+f[:1]):
                    lookup[key(part['v'][a]),key(part['v'][b])]=[i,a,b]
                    lookup[key(part['v'][b]),key(part['v'][a])]=[i,b,a]
        vertices={key(v):(i,j) for i,p in enumerate(self.parts) for j,v in enumerate(p['v'])}
        for region in self.regions:
            region['source']=[vertices[key(v)] for v in region['world']]
            region['projected']=self.project(region['world'])
        for e in self.edges:
            e['source']=lookup[key(e['world'][0]),key(e['world'][1])]
            a,b=self.project(e['world'])
            c,d=e['trace']
            e['projected']=np.array([a,b])
            e['meanPx']=float(np.mean(np.linalg.norm(np.linspace(a-c,b-d,101),axis=1)))
            e['angleDeg']=np.degrees(np.arccos(np.clip(unit(b-a)@unit(d-c),-1,1)))
            e['pass']=bool(e['meanPx']<=6 and e['angleDeg']<=3)
        self.edges.sort(key=lambda e:-max(e['meanPx']/6,e['angleDeg']/3))
        print(self.ship,len(self.parts),'solids',len(self.pairs),'pairs',len(self.edges),'edges',
              sum(not e['pass'] for e in self.edges),'misses',np.round((mx-mn)*scale,2))
        vertices={key(v):(i,j) for i,p in enumerate(self.parts) for j,v in enumerate(p['v'])}
        for region in self.regions:
            region['source']=[vertices[key(v)] for v in region['world']]
            region['projected']=self.project(region['world'])
        for e in self.edges:
            if not e['pass']:print(e['name'],np.round([e['angleDeg'],e['meanPx']],2),e['projected'].round(1).ravel())
        digest=sha256(FROZEN.read_bytes()).hexdigest()
        save(self.ship+'-edges.json',dict(cameraSHA256=digest,scale=scale,origin=origin,pairs=self.pairs,
            anchors=self.anchors,edges=self.edges,regions=self.regions),True)
        save('.work/'+self.ship+'.json',dict(id=self.ship,scale=scale,origin=origin,eye=self.eye,
            parts=self.parts,sockets=self.sockets,cameraSHA256=digest))

def duct(m,name,q,depth,count,across=False,thickness=.18):
    """Hollow lip, recessed dark back and louvres. q winds about the mouth."""
    q=np.array(q)
    depth=np.asarray(depth)
    core=mix(q,q.mean(axis=0),thickness)
    m.loft(name+' rim',[q,core,core+depth,q+depth],'armour',True)
    base=core+depth
    m.loft(name+' well',[base,base+unit(depth)*2],'dark')
    for j in range(count):
        a,b=(j+.55)/(count+.5),(j+.82)/(count+.5)
        vane=patch(base,a,b,.005,.995) if across else patch(base,.005,.995,a,b)
        m.loft(name+' vane',[vane+unit(depth),vane-depth*.61],'steel')
