"""Longshot's axial line is measured prior to lofting. The wing mirror plane is local Z = 0."""
from geometry import *
from symmetry import pose
class Longshot(Hull):
    def __init__(self):
        super().__init__('longshot')
        # Intersect the two barrel-axis marks with a horizontal plane. The
        # grid sets the camera, the two marks set the object's bearing on it.
        a,b=[self.at(q,2,0.) for q in [(85,641),(414,421)]]
        y=unit(b-a)
        x=np.cross(y,[0.,0.,1.])
        self.basis=np.stack([x,y,[0,0,1.]],axis=1)
        self.offset=a-y*a[1]
        pose(self,self.basis,super().project)
        self.anchors['axis']=dict(marks=[[85,641],[414,421]],grid=[a,b],
            shipToGrid=self.basis,translation=self.offset)
    def project(self,p):
        return super().project(np.array(p)@self.basis.T+self.offset)
    def at(self,p,axis,value):
        if not hasattr(self,'basis'):return super().at(p,axis,value)
        eye=(self.eye-self.offset)@self.basis
        d=self.ray(p)@self.basis
        q=eye+d*((value-eye[axis])/d[axis])
        self.anchors[str(tuple(p))]=dict(pixel=p,axis=axis,value=value,solution=q)
        return q
    def finish(self):
        super().finish()
        path=OUT/'.work/longshot.json'
        data=json.loads(path.read_text())
        data['capsule']=list(self.capsule)
        data['basis']=self.basis
        data['offset']=self.offset
        save('.work/longshot.json',data)
