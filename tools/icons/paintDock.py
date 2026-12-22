"""Rebuild code-drawn WebP art. Python 3, Pillow, numpy, Blender 5 (BLENDER to override)."""
from pathlib import Path
import os, sys, shutil, subprocess

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
OUT=ROOT/'art'/'dock'
TEMP=ROOT/'output'/'dock-art'
GOODS=('food','water','medicine','machinery','electronics','arms','ore','gold','luxuries','scrap')


BAYS=('shipyard','freight')

def generate(names):
    sys.path.insert(0,str(HERE))
    from dockStudio import start,render,lamp,camera
    import freightLots as lots
    for name in names:
        start(name)
        if name in GOODS:
            getattr(lots,'protein' if name=='food' else name)()
            camera((5,-10,5.75),(0,0,1.27),5.65)
            lamp((-2.5,-4,6),(0,0,1),495,4,'fff1d2')
            lamp((1,3,4),(0,0,1),690,3,'7fdfff')
            lamp((5,-.5,1.7),(0,0,1),257,2,'ffc583')
            render(name,720,540,12)
        elif name in BAYS:
            from dockBays import bay
            bay(name=='freight')
            render(name,1440,810,12)
        else:
            raise ValueError(name)


def paint_bay(name,im):
    import numpy as np
    from PIL import Image,ImageFilter
    w,h=im.size
    rand=np.random.default_rng(42)
    y,x=np.mgrid[0:h,0:w].astype('f')
    def grain(u,v):
        cells=Image.fromarray(rand.standard_normal((v,u)).astype('f'))
        return np.asarray(cells.resize((w,h),Image.Resampling.BICUBIC))

    # Off-axis sunrise. Bend several octaves of cloud streaks along the limb.
    r=np.hypot(x-1260,y-1055)
    d=r-839
    weather=sum(grain(9*2**i,21*2**i)*.76**i for i in range(7))
    clouds=weather[(d*.8+weather*11+grain(8,9)*26).astype(int)%h,x.astype(int)]
    clouds=np.clip(.45+clouds*.22,0,1)
    sky=np.zeros((h,w,3))
    sky[:]=(3,9,24)
    sky+=np.maximum(0,grain(11,7)+grain(27,14)*.4)[...,None]*[3,5,12]
    for _ in range(2280):
        i,j=rand.integers([0,0],[h,w])
        sky[i,j]+=rand.uniform(20,224)
    sun=np.clip(1.09-(x-775)*.002,0,1)
    limb=np.exp(-np.abs(d)/68)
    surface=np.array([5,12,31])+((clouds*.56+.14)*limb**.59*sun)[...,None]*[99,168,208]
    sky=np.where((d<0)[...,None],surface,sky)
    sky+=(limb**2*sun)[...,None]*[12,51,106]+np.exp(-abs(d)/4.3)[...,None]*[82,142,201]
    sky+=np.exp(-np.hypot(x-723,y-411)/44)[...,None]*[236,138,71]
    backdrop=Image.fromarray(np.uint8(sky.clip(0,255)))
    backdrop.paste(im,mask=im.getchannel('A'))
    # Halation, cool shadow ramp, broken paint and sharp single-pixel speculars.
    rgb=np.array(backdrop,dtype='f')
    peak=rgb.max(axis=2)
    bright=Image.fromarray(np.uint8(rgb*np.clip((peak-158)/78,0,1)[...,None]))
    for radius,gain in ((4,.084),(23,.176)):
        rgb+=gain*np.asarray(bright.filter(ImageFilter.GaussianBlur(radius)))
    # Local lens scatter at the work lamps. Keep white paint out of the glow.
    for side in (-1,1):
        for j in range(5):
            distance=23-2.37+3.8*j
            px=w/2+w*32/36*9.88*side/distance
            py=h/2+w*32/36*(5.6-.436)/distance-4.3
            fall=np.hypot(x-px,y-py)*distance/23
            rgb+=(np.exp(-fall/10)*.86+np.exp(-fall/38)*.17)[...,None]*[158,83,8]
        if name=='shipyard':
            for j in range(4):
                a=side*j*.2618
                distance=23+4.93-8.15*np.cos(a)
                px=w/2+w*32/36*8.15*np.sin(a)/distance
                py=h/2+w*32/36*(5.6-.187)/distance-4.3
                rgb+=np.exp(-np.hypot(x-px,y-py)/15)[...,None]*[26,18,4]
    color=Image.fromarray(np.uint8((rgb/(1+.00108*rgb)).clip(0,255))).filter(ImageFilter.UnsharpMask(1.55,118,6))
    rgb=np.array(color,dtype='f')
    falloff=np.clip(1.08-1.42*(x/w-.5)**2-.48*(y/h-.52)**2,.58,1)
    patina=.038*grain(107,83)+.044*grain(533,306)+.03*grain(914,605)
    rgb=rgb*(falloff+patina*.56)[...,None]*[.91,.89,.91]+[3,7,15]
    rgb+=np.clip(1-abs(rgb-81)/69,0,1)*grain(w,h)[...,None]*2.1
    final=Image.fromarray(np.uint8(rgb.clip(0,255)))
    final=final.resize((1280,720),Image.Resampling.LANCZOS)
    final=final.quantize(colors=232,dither=0).convert('RGB')
    final.save(OUT/(name+'.webp'),method=6,quality=92)


def paint(name, *, sprite_only=False):
    import numpy as np
    from PIL import Image,ImageFilter,ImageEnhance
    im=Image.open(TEMP/(name+'.png')).convert('RGBA')
    if name in BAYS:
        return paint_bay(name,im)
    mask=im.getchannel('A')
    bbox=mask.getbbox()
    if sprite_only and (0 in bbox or bbox[2]==im.width or bbox[3]==im.height):
        raise ValueError('Illustration extends past the frame: '+name)
    im=im.crop(bbox)
    im.thumbnail((352,252),Image.Resampling.LANCZOS)
    mask=im.getchannel('A').point(lambda a: 255 if a>127 else 0)
    color=ImageEnhance.Color(im.convert('RGB')).enhance(1.09)
    color=ImageEnhance.Contrast(color).enhance(1.06)
    color=color.filter(ImageFilter.UnsharpMask(1.25,140,4))
    rgb=np.asarray(color).astype(float)
    rgb=rgb*np.array([.985,.97,.935])+np.array([5,8,17])
    color=Image.fromarray(np.uint8(rgb.clip(0,255))).quantize(124,dither=0).convert('RGB')
    page=Image.new('RGBA',(376,276))
    top=(276-im.height)//2 if sprite_only else 263-im.height
    page.paste(color,((376-im.width)//2,top),mask)
    outline=Image.new('RGBA',page.size,(5,10,19))
    outline.putalpha(page.getchannel('A').filter(ImageFilter.MaxFilter(5)))
    outline.alpha_composite(page)
    if sprite_only:
        return outline
    outline.save(OUT/(name+'.webp'),lossless=True,method=6)
    # Downsample once in premultiplied alpha. Only selected lots need the large texture.
    tile=outline.resize((80,59),Image.Resampling.LANCZOS)
    tile=ImageEnhance.Contrast(tile).enhance(1.08)
    tile.save(OUT/(name+'-small.webp'),method=6,quality=91)


if __name__=='__main__':
    if 'bpy' in sys.modules or '--' in sys.argv and 'blender' in sys.executable.lower():
        generate(sys.argv[sys.argv.index('--')+1:])
    else:
        OUT.mkdir(exist_ok=True,parents=True)
        args=sys.argv[1:]
        names=[s for s in args if not s.startswith('-')] or list(GOODS+BAYS)
        blender=os.getenv('BLENDER') or shutil.which('blender') or '/Applications/Blender.app/Contents/MacOS/Blender'
        if '--paint-only' not in args:
            subprocess.run([blender,'-b','--factory-startup','--python-exit-code','1','-P',__file__,'--',*names],check=True)
        for name in names:paint(name)
