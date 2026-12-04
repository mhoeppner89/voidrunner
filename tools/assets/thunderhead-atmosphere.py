"""Bake the tileable Thunderhead sea under grazing sunlight.

The clouds are ray-marched in the runtime (src/game/locations/thunderheadVolume.js).
The former impostor stamps still draw from the shared generator first, so the
sea keeps its shipped pattern when it is baked again."""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter

OUT = Path(__file__).resolve().parents[2] / "assets/textures/locations"
rng = np.random.default_rng(85531)
lattice = rng.uniform(-1, 1, (64, 64, 64)).astype('f')


def noise(x, y, z, freq):
    return map_coordinates(lattice, [x*freq+19, y*freq+13, z*freq+29], order=1, mode='grid-wrap')


def stamp(kind):
    z,y,x = np.ogrid[-1:1:72j, 1:-1:384j, -1:1:384j]
    x,y,z = [a.astype('f') for a in np.broadcast_arrays(x,y,z)]
    shape = np.full(x.shape, -3, dtype='f')
    # A tall thermal, a sloping bank, a sheared anvil, and a broken wisp.
    heights = [[.38,.55,.44,.28],[.24,.42,.31,.21],[.32,.36,.33,.31],[.11,.16,.12,.08]][kind]
    macro = noise(x,y,z,3.8)*.047 + noise(x,y,z,8)*.026
    for i,h in enumerate(heights):
        for j in range(7):
            a = (i-1.5)*.33+rng.uniform(-.13,.13)
            b = -.09+rng.uniform(-.15,.22)+(h-.35)*.6
            c = rng.uniform(-.26,.26)
            w = rng.uniform(.14,.31)*(1.2 if kind==2 else 1)
            ry = h*rng.uniform(.65,1.1)
            dist = np.sqrt(((x-a)/w)**2+((y-b)/ry)**2+((z-c)/.28)**2)
            np.maximum(shape,(1-dist)*w, out=shape)
            # Secondary thermals along the sunward face break up each smooth
            # ellipsoid. Keep the stratus and rain layers stretched by wind.
            if kind<3:
                for _ in range(3):
                    theta=rng.uniform(-np.pi,np.pi)
                    bx=a+w*.68*np.cos(theta);by=b+ry*.68*np.sin(theta)
                    small=rng.uniform(.065,.13)
                    d=np.sqrt(((x-bx)/small)**2+((y-by)/(small*1.1))**2+((z-c+.18)/.16)**2)
                    np.maximum(shape,(1-d)*small,out=shape)
    if kind==2:
        for i in range(9):
            dist=np.sqrt(((x-(i-4)*.13)/.30)**2+((y-.22-.03*np.sin(i))/.14)**2+(z/.43)**2)
            np.maximum(shape,(1-dist)*.24,out=shape)
    turbulence=macro+noise(x,y,z,18)*.020+noise(x,y,z,39)*.010+noise(x,y,z,85)*.005
    density=np.clip((shape+turbulence)*12,0,1)
    # Integrate extinction toward a low side light, including long shadows from other lobes.
    tau=np.zeros_like(density)
    for dz,dy,dx,gain in [(1,2,-3,.36),(2,5,-8,.55),(3,11,-18,.9),(5,21,-36,1.3),(8,36,-60,1.45),(12,57,-98,1.7)]:
        tau[dz:,dy:,:dx]+=density[:-dz,:-dy:,-dx:]*gain
    direct=np.exp(-tau)
    alpha=1-np.exp(-density*.90)
    transmission=np.concatenate([np.ones_like(alpha[:1]),np.cumprod(1-alpha[:-1],axis=0)])
    weight=alpha*transmission
    opacity=weight.sum(0)
    light=(weight*direct).sum(0)/np.maximum(.001,opacity)
    if kind==2: light*=.47+.40*np.clip(y[0]+.44,0,1)
    altitude=(weight*(y+.5)).sum(0)/np.maximum(.001,opacity)
    # Indirect skylight in the umbra; gold half-tones and near-white sunlit rims.
    t=np.array([0,.12,.36,.7,1])
    colors=np.array([[39,36,55],[69,61,83],[131,99,102],[216,159,115],[255,232,189]])
    rgb=np.stack([np.interp(light,t,channel) for channel in colors.T],axis=-1)
    rgb+=np.clip(altitude,0,1)[...,None]*[12,14,20]
    if kind==2:
        X,Y,Z=x[0],y[0],z[0]*0
        flow=X+.19*Y+.018*np.sin(4*Y)
        streak=(.55+.45*noise(flow,Y*.085,Z,19))*(.8+.20*noise(flow,Y*.045,Z,82))
        rain=np.clip(1-abs(flow/.68)**3,0,1)*np.clip((-Y+.10)*9,0,1)*np.clip((Y+1)*1.6,0,1)*streak
        rain*=1-opacity
        rgb=(opacity[...,None]*rgb+rain[...,None]*[77,70,91])/np.maximum(.001,opacity+rain)[...,None]
        opacity+=rain
    if kind==3:
        wind=x[0]+.28*y[0]
        strand=noise(wind*.21,y[0]*2.8,z[0],26)
        opacity*=.54*np.clip(.55+strand,.03,1)
    return Image.fromarray(np.dstack((rgb,255*opacity)).clip(0,255).astype('uint8'))


def sea():
    y,x=np.mgrid[0:768,0:768]/768
    def field(n,u,v):
        return map_coordinates(rng.uniform(-1,1,(n,n)),[u*n,v*n],order=3,mode='grid-wrap')
    warp=field(4,x,y)
    u=x+.048*warp+.03*np.sin(y*np.pi*2)
    v=y+.06*warp
    h=sum(amp*(1-np.abs(field(n,u,v*.99999))) for n,amp in [(6,.50),(15,.27),(31,.13),(65,.068),(135,.032)])
    h=gaussian_filter(h,1,mode='wrap')
    horizon=np.maximum.reduce([(np.roll(h,(s,-s*2),(0,1))-h)/(s*.025) for s in [2,5,12,24,48]])
    lit=np.clip(.67-.17*horizon+.28*(h-.52),0,1)
    colors=np.array([[49,43,66],[101,78,89],[177,132,108],[242,201,156],[255,231,193]])
    rgb=np.stack([np.interp(lit,[0,.28,.58,.85,1],c) for c in colors.T],axis=-1)
    Image.fromarray(rgb.astype('uint8')).save(OUT/'thunderhead-sea.webp',quality=92)


if __name__=='__main__':
    for k in range(4): stamp(k)
    sea()
