"""Experimental full-resolution KHR_texture_basisu delivery for the two largest atlases."""
import hashlib
import json
import os
from pathlib import Path
import struct
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[2]
ENCODER = os.environ.get('BASISU', 'basisu')
VERSION = subprocess.check_output([ENCODER, '-version'], text=True).strip()
CACHE = ROOT / '.workbench' / 'ktx2-hulls'


def encode(png, role):
    options = ['-ktx2', '-uastc', '-uastc_level', '2', '-uastc_rdo_l', '0.4',
               '-mipmap', '-mip_filter', 'box', '-max_threads', '4',
               '-srgb' if role == 'albedo' else '-linear']
    if role == 'normal':
        options.append('-mip_renorm')
    key = hashlib.sha256(png + str((VERSION, options)).encode()).hexdigest()
    result = CACHE / (key + '.ktx2')
    if not result.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=CACHE) as tmp:
            src, dst = Path(tmp) / 'source.png', Path(tmp) / 'packed.ktx2'
            src.write_bytes(png)
            subprocess.run([ENCODER, *options, '-file', src, '-output_file', dst], check=True)
            dst.replace(result)
    return result.read_bytes()


def pack(name, destination):
    original = (ROOT / 'assets/models/ships' / name).read_bytes()
    end = 20 + struct.unpack_from('<I', original, 12)[0]
    scene = json.loads(original[20:end])
    roles = {}
    for material in scene['materials']:
        pbr = material.get('pbrMetallicRoughness', {})
        for role, slot in [('albedo', pbr.get('baseColorTexture')), ('orm', pbr.get('metallicRoughnessTexture')), ('normal', material.get('normalTexture'))]:
            if slot is not None:
                source = scene['textures'][slot['index']]['source']
                assert roles.setdefault(source, role) == role
    views = {}
    for i, image in enumerate(scene['images']):
        views[image['bufferView']] = roles[i]
        image['mimeType'] = 'image/ktx2'
    binary = bytearray()
    for i, view in enumerate(scene['bufferViews']):
        start = end + 8 + view.get('byteOffset', 0)
        data = original[start:start + view['byteLength']]
        if i in views:
            data = encode(data, views[i])
        view.update(byteOffset=len(binary), byteLength=len(data))
        binary.extend(data)
        binary.extend(bytes(-len(binary) % 4))
    for texture in scene['textures']:
        texture.setdefault('extensions', {})['KHR_texture_basisu'] = {'source':texture.pop('source')}
    for key in ['extensionsUsed', 'extensionsRequired']:
        scene.setdefault(key, []).append('KHR_texture_basisu')
    scene['buffers'][0]['byteLength'] = len(binary)
    meta = json.dumps(scene, separators=(',', ':')).encode()
    meta += b' ' * (-len(meta) % 4)
    destination.write_bytes(struct.pack('<4sIIII', b'glTF', 2, 28+len(meta)+len(binary), len(meta), 0x4e4f534a) + meta + struct.pack('<I4s', len(binary), b'BIN\0') + binary)


out = Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
for name in ['lancer.glb', 'torsas.glb']:
    pack(name, out / name)
