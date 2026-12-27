"""Small hard-surface builder. Design in flight units (+Y up, -Z forward).
The on-disk rotations match the existing hangar, equipment and paint frames.
"""
from pathlib import Path
import io
import json
import math
import struct
import numpy as np
from finish import atlas, TILE, GLASS, FLAG, IRON, STEEL, BLACK, GUN


class Hull:
    def __init__(self, name, scale):
        self.name, self.scale = name, scale
        self.faces = [[], []]
        self.group = 'Keel'

    def face(self, points, tile, outward, uv=None):
        if tile is None:
            return
        p = np.asarray(points, dtype=float)
        n = np.cross(p[1]-p[0],p[2]-p[0])
        length = np.linalg.norm(n)
        assert length > 1e-10, (self.group,p)
        n /= length
        if uv is None:
            uv = [(0,0),(1,0),(1,1),(0,1)][:len(p)]
        if np.dot(n,outward)<0:
            p, n, uv = p[::-1], -n, uv[::-1]
        span = TILE*(2 if tile>=FLAG else 1)
        coords = ((np.asarray(uv)*(span-7)+3.5) + np.array([tile%8,tile//8])*TILE)/(8*TILE)
        self.faces[int(tile==GLASS)].append((self.group,p,n,coords))

    def loft(self, loops, skin, caps):
        loops = np.asarray(loops, dtype=float)
        mid = loops.mean(axis=1)
        for k,(a,b) in enumerate(zip(loops,loops[1:])):
            material = skin[k] if isinstance(skin,list) else skin
            for i in range(len(a)):
                j = (i+1)%len(a)
                tile = material[i] if isinstance(material,tuple) else material
                normal = a[i]+a[j]+b[i]+b[j]-2*(mid[k]+mid[k+1])
                # Constant direction even for a sharply tapering shoulder.
                normal[2]=0
                self.face([a[i],a[j],b[j],b[i]],tile,normal)
        for k,sign,tile in [(0,-1,caps[0]),(-1,1,caps[1])]:
            self.face(loops[k],tile,(0,0,sign),self.planar(loops[k],0,1))

    @staticmethod
    def planar(p,u,v):
        xy = np.asarray(p)[:,[u,v]]
        return (xy-xy.min(axis=0))/np.maximum(np.ptp(xy,axis=0),.00001)

    def shell(self, x, stations, skin, caps=(GUN, GUN), bevel=.27):
        # z, center height, half width, half height, optional moving x center
        a = 1-bevel
        profile = [(-a,1),(a,1),(1,a),(1,-a),(a,-1),(-a,-1),(-1,-a),(-1,a)]
        loops = [[((st[4] if len(st)>4 else x)+i*st[2], st[1]+j*st[3],st[0])
                  for i,j in profile] for st in stations]
        self.loft(loops,skin,caps)

    def plate(self, points, thickness, top, bottom=None, edge=GUN, trim=STEEL, bevel=.05, uv=None):
        """Convex armor plate, centered on its specified plane, beveled both sides."""
        p=np.array(points,float)
        n=np.cross(p[1]-p[0],p[2]-p[0])
        n/=np.linalg.norm(n)
        if n[np.argmax(abs(n))]<0:
            n=-n
        center=p.mean(axis=0)
        if uv is None:
            axes=[k for k in range(3) if k!=np.argmax(abs(n))]
            uv=self.planar(p,*axes)
        for sign,tile in [(1,top),(-1,top if bottom is None else bottom)]:
            out=p+(center-p)*bevel+n*(sign*thickness*.5)
            self.face(out,tile,sign*n,uv)
            if bevel:
                ring=p+n*(sign*thickness*.27)
                for i in range(len(p)):
                    j=(i+1)%len(p)
                    self.face([ring[i],ring[j],out[j],out[i]],trim,n*sign)
        belt=n*(thickness*(.27 if bevel else .5))
        for i in range(len(p)):
            j=(i+1)%len(p)
            side=np.cross(p[j]-p[i],n)
            if np.dot(side,p[i]-center)<0:side=-side
            self.face([p[i]-belt,p[j]-belt,p[j]+belt,p[i]+belt],edge,side)

    def box(self, pos, size, tile):
        x,y,z=pos
        w,h,d=np.array(size)*.5
        self.plate([(x-w,y,z-d),(x+w,y,z-d),(x+w,y,z+d),(x-w,y,z+d)],2*h,tile,edge=tile,bevel=0)

    def tube(self, origin, axis, rings, tiles, sides=10, ends=(BLACK,BLACK), phase=0):
        """A turned part. Profile runs outward, then may turn back into a nozzle."""
        a=np.array(axis,float)
        a/=np.linalg.norm(a)
        u=np.cross(a,(0,1,0) if abs(a[1])<.9 else (1,0,0))
        u/=np.linalg.norm(u)
        v=np.cross(a,u)
        radial=np.array([math.cos(t)*u+math.sin(t)*v for t in (np.arange(sides)+phase)*math.tau/sides])
        loops=np.array([origin+a*t+r*radial for t,r in rings])
        for i,(p,q) in enumerate(zip(loops,loops[1:])):
            t,r=rings[i]
            dt,dr=rings[i+1][0]-t,rings[i+1][1]-r
            for j in range(sides):
                k=(j+1)%sides
                self.face([p[j],p[k],q[k],q[j]],tiles[i],dt*(radial[j]+radial[k])*.5-dr*a)
        self.face(loops[0],ends[0],-a,radial[:,[0,1]]*.48+.5)
        self.face(loops[-1],ends[1],a,radial[:,[0,1]]*.48+.5)

    def rod(self, p, q, r, tile=IRON, sides=5):
        d=np.subtract(q,p)
        self.tube(p,d,[(0,r),(np.linalg.norm(d),r)],[tile],sides,(tile,tile))

    def local(self, vec):
        x,y,z=vec
        if self.name=='Artemis':
            return (-z,y,x)
        return (z,y,-x) if self.name=='Loki' else (-x,y,-z)

    def write(self, file, finish, *, editable=False):
        # Both materials share one color map. All liveries have identical buffers.
        binary=bytearray()
        views,accessors,images=[],[],[]
        def align(buf):
            buf.extend(bytes(-len(buf)%4))
        def view(data):
            align(binary)
            views.append(dict(buffer=0,byteOffset=len(binary),byteLength=len(data)))
            binary.extend(data)
            return len(views)-1
        def accessor(values,kind):
            index=kind=='SCALAR'
            a=np.asarray(values,dtype='<u2' if index else '<f4')
            assert np.isfinite(a).all() and (not index or max(values)<65536)
            meta=dict(bufferView=view(a.tobytes()),componentType=5123 if index else 5126,count=len(a),type=kind)
            if kind=='VEC3':
                meta.update(min=a.min(axis=0).tolist(),max=a.max(axis=0).tolist())
            accessors.append(meta)
            return len(accessors)-1
        count=0
        # Editable assemblies keep named groups, flight merges by material.
        groups={}
        for mat,surfaces in enumerate(self.faces):
            for face in surfaces:
                name=face[0] if editable else self.name
                groups.setdefault((name,mat),[]).append(face)
        meshes={}
        for (name,mat),faces in groups.items():
            pos,norm,uv,idx=[],[],[],[]
            for _,p,n,coords in faces:
                start=len(pos)
                pos.extend(np.array(self.local(v))/self.scale for v in p)
                norm.extend([self.local(n)]*len(p))
                uv.extend(coords)
                for i in range(1,len(p)-1):
                    idx.extend((start,start+i,start+i+1))
            count+=len(idx)//3
            attrs=dict(POSITION=accessor(pos,'VEC3'),NORMAL=accessor(norm,'VEC3'),TEXCOORD_0=accessor(uv,'VEC2'))
            meshes.setdefault(name,[]).append(dict(attributes=attrs,indices=accessor(idx,'SCALAR'),material=mat))
        for im in atlas(finish):
            stream=io.BytesIO()
            im.save(stream,format='PNG',optimize=True)
            images.append(dict(bufferView=view(stream.getvalue()),mimeType='image/png'))
        materials=[
            dict(name=self.name+' plated hull',pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),
                 metallicFactor=.26,roughnessFactor=.58),emissiveTexture=dict(index=1),emissiveFactor=[1,.88,.7]),
            dict(name='VR_Canopy_'+self.name,alphaMode='BLEND',pbrMetallicRoughness=dict(
                baseColorTexture=dict(index=0),baseColorFactor=[1,1,1,.47],metallicFactor=.33,roughnessFactor=.15))]
        align(binary)
        doc=dict(asset=dict(version='2.0',generator='Wild Wild Space · Interceptors'),scene=0,
                 scenes=[dict(nodes=list(range(len(meshes))))],
                 nodes=[dict(name=name,mesh=i) for i,name in enumerate(meshes)],
                 meshes=[dict(name=name,primitives=prims) for name,prims in meshes.items()],
                 buffers=[dict(byteLength=len(binary))],bufferViews=views,accessors=accessors,images=images,
                 textures=[dict(source=i) for i in range(2)],materials=materials)
        meta=json.dumps(doc,separators=(',',':')).encode()
        meta+=b' '*(-len(meta)%4)
        file=Path(file)
        file.parent.mkdir(parents=True,exist_ok=True)
        file.write_bytes(struct.pack('<4sIIII',b'glTF',2,28+len(meta)+len(binary),len(meta),0x4e4f534a)+meta+
                         struct.pack('<II',len(binary),0x004e4942)+binary)
        print(file, file.stat().st_size, 'bytes', count, 'triangles')
