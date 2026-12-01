"""Bake lit density slices and seamless deck relief for Bellows' cloud impostors."""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates, shift

out = Path(__file__).resolve().parents[2] / "assets/textures/locations"
rng = np.random.default_rng(8145)
noise = rng.random((49, 49, 49)).astype("f")


def grain(x, y, z, scale):
    return map_coordinates(noise, [x*scale+18, y*scale+18, z*scale+18],
                           order=1, mode="grid-wrap")


def cloud(name, storm):
    # A cluster of rising thermals, with a spreading shelf above the storm cell.
    z, y, x = np.mgrid[-1:1:64j, -1:1:224j, -1:1:288j].astype("f")
    clumps = [(-.33,.16,.03,.43,.38), (.24,.22,0,.49,.42),
              (.05,-.09,.12,.43,.51), (-.36,-.10,.07,.29,.26),
              (.18,-.34,.04,.32,.32), (-.09,-.46,.11,.26,.23)]
    if storm:
        clumps = [(a*.70,b*.67-.12,c,w*.74,h*.76) for a,b,c,w,h in clumps]
        clumps += [(-.24,-.43,.04,.62,.20), (.32,-.47,.0,.53,.18)]
    surface = np.full(x.shape,-4,dtype="f")
    for a,b,c,w,h in clumps:
        surface = np.maximum(surface,1-np.sqrt(((x-a)/w)**2+((y-b)/h)**2+((z-c)/.42)**2))
    turbulence = sum((grain(x,y,z,f)-.5)*amp for f,amp in [(4,.58),(10,.34),(23,.19),(53,.10)])
    density = np.clip((surface+turbulence)*3,0,1)
    shadow = np.zeros_like(density)
    for step in (1,3,6,10,16,24):
        shadow += shift(density,(step*.48,step,step*.74),order=1,mode="constant",prefilter=False)
    light = np.exp(-shadow*.42)
    alpha = 1-np.exp(-density*.40)
    trans = np.concatenate((np.ones_like(alpha[:1]),np.cumprod(1-alpha[:-1],axis=0)))
    weights = alpha*trans
    coverage = np.sum(weights,axis=0)
    illumination = (weights*light).sum(axis=0)/np.maximum(.001,coverage)
    low, high = ((55,43,69),(194,146,128)) if storm else ((79,65,90),(248,208,153))
    rgb = np.array(low)+(np.array(high)-low)*illumination[...,None]
    if storm:
        # Wind-sheared precipitation below the shelf, baked into the same card.
        X,Y,Z=x[0],y[0],z[0]*0
        rain = np.clip(1-((X-.14*Y)/.56)**4,0,1)*np.clip(1-abs(Y-.35)/.57,0,1)
        rain *= (.32+.4*grain(X-.14*Y,Y*.055,Z,44))*.87
        rgb = (rgb*coverage[...,None]+np.array([87,75,97])*((1-coverage)*rain)[...,None])/np.maximum(.001,(coverage+(1-coverage)*rain)[...,None])
        coverage += (1-coverage)*rain
    rgba = np.dstack((rgb,coverage*255)).clip(0,255).astype("uint8")
    Image.fromarray(rgba).save(out / (name+".webp"),quality=93)


def deck():
    y,x = np.mgrid[0:512,0:512]/512
    def tile(f):
        field=rng.random((f,f))
        return map_coordinates(field,[y*f,x*f],mode="grid-wrap",order=3)
    h=sum(amp*(1-abs(tile(f)*2-1)) for f,amp in [(5,.52),(11,.28),(25,.13),(54,.055),(112,.015)])
    slope=(h-np.roll(h,3,0))*.95+(h-np.roll(h,4,1))*.68
    v=np.clip(.2+h*.63+slope,0,1)
    rgb=np.array([85,69,92])+v[...,None]*np.array([159,127,82])
    Image.fromarray(rgb.astype("uint8")).save(out/"thunderhead-sea.webp",quality=92)


cloud("thunderhead-cloud",False)
cloud("thunderhead-cell",True)
deck()
