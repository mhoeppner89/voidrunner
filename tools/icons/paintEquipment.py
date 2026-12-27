"""Rebuild station part illustrations and tier strips. Same tools as paintDock.py.
python3 tools/icons/paintEquipment.py [pulse-cannon ...] [--paint-only]
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from paintDock import OUT, TEMP, paint

PARTS=OUT/'equipment'
DRONES=('mining-drone','pdc-drone','repair-drone')
GUNS=('beam-emitter','pulse-cannon','gauss-cannon','ripper','ion-blaster','mortar',
      'tracking-turret','pdc','frigate-battery','cruiser-battery')
RACKS=('seeker-launcher','snare-launcher','swarm-launcher','shield-seeker-launcher',
       'shield-swarm-launcher','torpedo-launcher')
SYSTEMS=('capacitor-bank','sustained-reactor','recovery-shield','engine-mk2','thrusters-mk2',
         'shield-mk2','armor-mk2','radar-mk2','cargo-pods','fire-control','flight-computer','countermeasures',
         'loot-collector','salvage-mk2','capital-shield-generator')
# Magazines share the launchers' camera, so their rounds point the same way.
STORES=('missile-magazine','torpedo-magazine')
ADDONS=STORES+('shield-capacitor','vector-thrusters','radar-decoy','prox-launcher')
ALL=GUNS+RACKS+DRONES+SYSTEMS+ADDONS


def tiers(name):
    return [1] if name in DRONES else [1,2,3]


def render_parts(names):
    from dockStudio import start,render,lamp,camera
    import dockEquipment as art
    for name in names:
        for tier in tiers(name):
            key=f'{name}-{tier}'
            start(name)
            art.finish(tier)
            if name in GUNS:
                art.weapon(name)
            elif name in RACKS:
                art.rack(name)
            elif name in DRONES:
                art.drone(name)
            elif name in ADDONS:
                art.addon(name)
            else:
                art.system(name)
            camera((8,-6,5.75) if name in GUNS+RACKS+STORES else (5,-9,5.5),(0,0,1.23),6.6)
            lamp((-2.5,-4,6),(0,0,1),525,4,'fff1d2')
            lamp((1,3,4),(0,0,1),670,3,'7fdfff')
            lamp((5,-.5,2.4),(0,0,1),249,2,'ffc583')
            render(key,800,680,9)


def finish_strip(name):
    from PIL import Image,ImageEnhance
    strip=Image.new('RGBA',(3*104,78))
    for tier in tiers(name):
        key=f'{name}-{tier}'
        sprite=paint(key,sprite_only=True)
        sprite.save(PARTS/(key+'.webp'),method=6,quality=91)
        tile=sprite.resize((104,78),Image.Resampling.LANCZOS)
        strip.paste(ImageEnhance.Contrast(tile).enhance(1.09),((tier-1)*104,0))
    strip.save(PARTS/(name+'.webp'),method=6,quality=91)


if __name__=='__main__':
    if 'bpy' in sys.modules or '--' in sys.argv and 'blender' in sys.executable.lower():
        render_parts(sys.argv[sys.argv.index('--')+1:])
    else:
        args=sys.argv[1:]
        names=[s for s in args if not s.startswith('-')] or ALL
        if set(names)-set(ALL):
            raise ValueError(set(names)-set(ALL))
        PARTS.mkdir(parents=True,exist_ok=True)
        if '--paint-only' not in args:
            blender=os.getenv('BLENDER') or shutil.which('blender') or '/Applications/Blender.app/Contents/MacOS/Blender'
            subprocess.run([blender,'-b','--factory-startup','--python-exit-code','1','-P',__file__,'--',*names],check=True)
        for name in names:
            finish_strip(name)
