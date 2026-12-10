"""Bake flight-only Apple approach textures from the shipped source art."""
import io
import json
import re
import struct
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
assets = ROOT / 'assets'
worlds = assets / 'textures/worlds'
for world in ('azure', 'meridian-prime'):
    image = Image.open(worlds / f'{world}-roughness.webp')
    image.resize((128, 64), Image.Resampling.BOX).save(worlds / f'{world}-orbit.webp', lossless=True)

# Occupants and assembly hulls come from the same source roster as flight.
roster = (ROOT / 'src/game/stationOccupants.js').read_text()
hulls = set(re.findall(r'"hull": "([^"]+)"', roster))
hulls.update(re.findall(r"assemblyHull: '([^']+)'", (ROOT / 'src/game/genericStationPorts.js').read_text()))
for model in sorted((assets / 'models').glob('*/*.glb')):
    if model.parent.name != 'stations' and model.stem not in hulls:
        continue
    data = model.read_bytes()
    length, = struct.unpack_from('<I', data, 12)
    scene = json.loads(data[20:20 + length])
    keep, detail = set(), set()
    for material in scene.get('materials', []):
        pbr = material.get('pbrMetallicRoughness', {})
        for slots, images in [([material.get('occlusionTexture'), material.get('emissiveTexture'),
                                pbr.get('baseColorTexture')], keep),
                              ([material.get('normalTexture'), pbr.get('metallicRoughnessTexture')], detail)]:
            for slot in filter(None, slots):
                if slot['index'] < len(scene.get('textures', [])):
                    images.add(scene['textures'][slot['index']]['source'])
    for index in sorted(detail - keep):
        view = scene['bufferViews'][scene['images'][index]['bufferView']]
        start = 28 + length + view.get('byteOffset', 0)
        image = Image.open(io.BytesIO(data[start:start + view['byteLength']])).convert('RGB')
        image.thumbnail((512, 512), Image.Resampling.BOX)
        if all(lo == hi for lo, hi in image.getextrema()):
            image = image.crop((0, 0, 1, 1))
        image.save(assets / f'textures/station-detail/{model.stem}-{index}.webp', lossless=True)
