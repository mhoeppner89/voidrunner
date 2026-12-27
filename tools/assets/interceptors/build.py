"""Rebuild B5 and L6 with their native paints and named authoring assemblies."""
from pathlib import Path
from balor import balor
from loki import loki


if __name__=='__main__':
    dest=Path('assets/models/ships')
    for id,model in [('scrapper',balor()),('speedster',loki())]:
        model.write(dest/f'{id}.glb',id)
        model.write(f'output/interceptors/{id}-assembly.glb',id,editable=True)
        if id=='scrapper':
            for faction in ('alliance','concord','independents'):
                model.write(dest/f'liveries/scrapper-{faction}.glb',faction)
