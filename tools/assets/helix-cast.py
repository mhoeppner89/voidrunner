"""Generate Helix fitting meshes and face actions from the CC0 MPFB hm08 base.
Run from the root before helix-rider.mjs. Only dressed models are rendered.
"""
import gzip
import json
from pathlib import Path
from urllib.request import urlopen
import numpy as np
from helix_hands import hands

rev = '33c2ef9af463d4e3c245026dfb5e27902584102c'
cache = Path('output/mpfb') / rev
cache.mkdir(parents=True, exist_ok=True)
def source(path):
    f = cache / Path(path).name
    if not f.exists():
        with urlopen(f'https://raw.githubusercontent.com/makehumancommunity/mpfb2/{rev}/src/mpfb/data/{path}',timeout=20) as res:
            f.write_bytes(res.read())
    return f

v, faces, groups = [], [], {}
for line in source('3dobjs/base.obj').read_text().splitlines():
    if line.startswith('v '):
        v.append(list(map(float,line.split()[1:])))
    elif line.startswith('g '):
        group = line.strip().split()[1]
        groups[group] = set()
    elif line.startswith('f '):
        ids = [int(x.split('/')[0])-1 for x in line.split()[1:]]
        groups[group].update(ids)
        if group == 'body':
            faces.append(ids)
base = np.array(v)*100
def target(path):
    result = np.zeros_like(base)
    with gzip.open(source(f'targets/{path}.target.gz')) as stream:
        for line in stream:
            i,*d = line.split()
            result[int(i)] = np.array(d,float)*100
    return result

cast = {
    'rin':('diamond',.35,{'african-female-young':.46,'caucasian-female-young':.54}),
    'mara':('oval',.22,{'caucasian-female-old':.33,'african-female-young':.41,'caucasian-female-young':.26}),
    'pilot':('round',.32,{'african-male-young':.78,'asian-male-young':.22}),
    'miner':('square',.28,{'caucasian-male-old':.72,'caucasian-male-young':.28}),
    'officer':('rectangular',.42,{'asian-male-young':.55,'african-male-young':.45}),
    'crew':('oval',.33,{'asian-female-young':.68,'caucasian-female-young':.32}),
}
def expression(name):
    return target('expression/units/caucasian/'+name)
blink = expression('eye-left-closure')+expression('eye-right-closure')
smile = expression('mouth-corner-puller')
brow = expression('eyebrows-left-up')+.72*expression('eyebrows-right-up')
out = {}
for key,(shape,amount,weights) in cast.items():
    p = base+sum(target('macrodetails/'+k)*a for k,a in weights.items())+amount*target('head/head-'+shape)
    def joint(name):
        return p[list(groups['joint-'+name])].mean(0)
    eye = joint('l-eye')
    p-=np.array([0,*eye[1:]])
    # Preserve the eyeline and lower lip contact of the animated glass.
    scale = np.array([1.028,-67/p[494,1],1])
    origin = np.array([0,0,96-p[494,2]])
    head = p*scale+origin
    if key in ('rin','mara'):
        # Portrait landmarks in mm, relative to the eyeline. Keep the two
        # edges of each lid together and the glass contact at vertex 494.
        x,y,z = head.T.copy()
        a = abs(x)
        front = np.clip((z-26)/28,0,1)
        def patch(cx,cy,w,h):
            return front*np.exp(-((a-cx)/w)**2-((y-cy)/h)**2)
        rin = key=='rin'
        head[:,0] += np.sign(x)*(
            2.8*patch(49,-22,19,17) + (2 if rin else -5)*patch(42,-78,22,28)
            - 1.4*patch(12,-36,8,11) + 1.6*patch(21,-63,12,10))
        head[:,1] += (.13 if rin else .185)*(a-30)*patch(30,0,25,11)
        head[:,1] -= (2.1 if rin else 1.2)*patch(22,-62,9,10)
        head[:,2] += 2.8*patch(44,-19,17,14) - 2*patch(43,-48,19,18)
        head[:,2] += 2.2*patch(27,14,24,9) + 1.8*patch(8,-98,20,11)
        head[494,1:] = [-67,96]
    if not out:
        quads = np.array(faces)
        quads = quads[head[quads,1].min(1)>-124]
        ids,inv = np.unique(quads.flatten(),return_inverse=True)
        out['faces'] = inv.reshape(-1,4)[:,[0,1,2,0,2,3]].flatten().tolist()
        out['keys'] = ids.tolist()
    # Circumferences along the actual leg, used for trousers on seated and walking bodies.
    axes=[joint(k) for k in ['l-upper-leg','l-knee','l-ankle']]
    legs=[]
    vertices=p[list(groups['body'])]
    for a,b in zip(axes,axes[1:]):
        for t in np.linspace(.08,.98,9):
            c=a+(b-a)*t
            band=vertices[(abs(vertices[:,1]-c[1])<35)&(vertices[:,0]>0)&(abs(vertices[:,0]-c[0])<120)&(abs(vertices[:,2]-c[2])<125)]
            legs.append(np.round(np.ptp(band[:,[0,2]],axis=0)*.5,1).tolist())
    out[key]={'eye':(eye[0]*scale[0]).round(2),'leg':legs,'skin':head[ids].round(3).flatten().tolist()}
    if key=='rin':
        for name,delta in [('blink',blink),('smile',smile),('brow',brow)]:
            out[name]=(delta[ids]*scale).round(3).flatten().tolist()
(cache.parent/'cast.json').write_text(json.dumps(out,separators=(',',':')))
print(len(ids),'vertices per head,',len(out['faces'])//3,'faces')

(cache.parent/'hands.bin').write_bytes(hands(base, faces, groups))
