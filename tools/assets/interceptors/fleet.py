"""Build the revision hulls and record the precise drive stations for sync.mjs."""
from pathlib import Path
import json
import sys
from importlib import import_module

MODELS={'blade':'victoria','torsas':'freya','astra':'odin','andromeda':'thor','legionary':'tyr','lancer':'artemis'}
OUT=Path('output/five-hulls')
if __name__=='__main__':
    for key in sys.argv[1:] or MODELS:
        name=MODELS[key]
        hull=getattr(import_module(name),name)()
        hull.write(Path('assets/models/ships')/(key+'.glb'),key)
        hull.write(OUT/(key+'-assembly.glb'),key,editable=True)
        stations=dict(ports=hull.ports,bases=hull.bases,launchers=hull.launchers,
                      guns=[hull.guns[i] for i in range(len(hull.guns))])
        (OUT/(key+'-stations.json')).write_text(json.dumps(stations))
