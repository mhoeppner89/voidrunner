"""Compact selected full-resolution shipping maps after the lossless GLB pass.

Keep source assets intact. Snap only the least significant colour levels, never
resample, change alpha, subsample chroma or re-encode JPEGs. Rebuild derivatives
of common armour from an existing texture and an opaque replacement stencil.
"""
from functools import lru_cache
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import struct
import sys
from tempfile import NamedTemporaryFile

from PIL import Image, ImageChops, features

FIGHTERS = {'vanguard', 'jackal', 'maul', 'longshot', 'reaver'}
# Use the same packing for all users of the naval and merchant panel sheets.
SHARED = {'mule', 'demon', 'dvergr', 'khepri', 'daedalus'}
# Each entry maps a texture on the derivative to its intact donor.
DONORS = {
    'picket': ('concord-frigate', {'frigate_normal_512': 'frigate_normal_512',
                                  'picket-albedo': 'frigate_albedo_512'}),
    'barge': ('ironjaw', {'conversion-normal-512': 'conversion-normal-512',
                         'conversion-albedo-512': 'conversion-albedo-512'}),
}


def read_glb(path):
    data = path.read_bytes()
    end = 20 + struct.unpack_from('<I', data, 12)[0]
    scene = json.loads(data[20:end])
    binary = memoryview(data)[end+8:]
    return scene, [bytes(binary[v.get('byteOffset', 0):v.get('byteOffset', 0)+v['byteLength']])
                   for v in scene['bufferViews']]


def write_glb(path, scene, parts):
    binary = bytearray()
    for view, data in zip(scene['bufferViews'], parts, strict=True):
        view.update(byteOffset=len(binary), byteLength=len(data))
        binary.extend(data)
        binary.extend(bytes(-len(binary) % 4))
    scene['buffers'][0]['byteLength'] = len(binary)
    meta = json.dumps(scene, separators=(',', ':'), ensure_ascii=False).encode()
    meta += b' ' * (-len(meta) % 4)
    path.write_bytes(struct.pack('<4sIIII', b'glTF', 2, 28+len(meta)+len(binary), len(meta), 0x4e4f534a)
                     + meta + struct.pack('<I4s', len(binary), b'BIN\0') + binary)


def webp(image):
    buf = BytesIO()
    image.save(buf, 'WEBP', lossless=True, exact=True, method=5)
    return buf.getvalue()


@lru_cache(maxsize=64)
def compact(data, error):
    image = Image.open(BytesIO(data))
    if image.mode != 'RGB' or image.format != 'WEBP' or image.info.get('icc_profile'):
        return data
    # Keep neutral normals, black, white and unpainted mid-grey exactly fixed.
    step = 2*error+1
    lut = [v if v in (0, 255) else max(0, min(255, 128+step*round((v-128)/step))) for v in range(256)]
    encoded = webp(image.point(lut*3))
    if len(encoded) >= len(data)*.96:
        return data
    result = Image.open(BytesIO(encoded))
    if image.size != result.size or image.mode != result.mode:
        raise ValueError('Texture format changed')
    if any(hi > error for _, hi in ImageChops.difference(image, result).getextrema()):
        raise ValueError('Exceeded per-channel texture error')
    return encoded


def stencil(base, target):
    a, b = Image.open(BytesIO(base)), Image.open(BytesIO(target))
    if a.size != b.size or a.mode != 'RGB' or b.mode != 'RGB':
        return None
    r, g, blue = ImageChops.difference(a, b).split()
    mask = ImageChops.lighter(ImageChops.lighter(r, g), blue).point([0]+[255]*255)
    overlay = Image.new('RGBA', b.size)
    overlay.paste(b, mask=mask)
    packed = webp(overlay)
    if len(packed) > len(target)*.35:
        return None
    # Only 0 and 255 alpha. No blended or premultiplied edge pixels.
    patch = Image.open(BytesIO(packed)).convert('RGBA')
    if Image.composite(patch.convert('RGB'), a, patch.getchannel('A')).tobytes() != b.tobytes():
        raise ValueError('Incomplete armour overlay')
    return packed


def pack_fleet(root):
    donors = {}
    paths = [root/'ships'/f'{name}.glb' for name in sorted(FIGHTERS | SHARED)]
    paths += sorted((root/'capital').glob('*.glb'), key=lambda p: (p.stem in DONORS, p.name))
    for path in paths:
        scene, parts = read_glb(path)
        donor, entries = DONORS.get(path.stem, (None, {}))
        for image in scene.get('images', []):
            i, name = image['bufferView'], image.get('name', '')
            if len(parts[i]) < 24000 or image['mimeType'] != 'image/webp':
                continue
            colour = name == 'paint' or any(t in name.lower() for t in ('albedo', 'color', 'armour'))
            # Narrow highlights on Lugh and the naval armour amplify even a
            # one-level change to a normal or roughness channel. Keep those
            # maps exact, including the versions used on merchant hulls.
            if colour or (path.stem in FIGHTERS and path.stem != 'longshot'):
                parts[i] = compact(parts[i], 2 if colour else 1)
            if path.stem in ('concord-frigate', 'ironjaw'):
                donors[path.stem, name] = parts[i]
            if name in entries:
                base = donors.get((donor, entries[name]))
                if base is None or base == parts[i]:
                    continue
                patch = stencil(base, parts[i])
                if patch:
                    image.setdefault('extras', {})['armourPatch'] = {
                        'view': len(parts), 'digest': sha256(parts[i]).hexdigest()
                    }
                    scene['bufferViews'].append({'buffer': 0, 'byteLength': len(patch)})
                    parts.append(patch)
                    parts[i] = base
        write_glb(path, scene, parts)


@lru_cache(maxsize=128)
def dense_webp(data):
    # Do this *after* map selection and stencil generation. A different byte
    # count must never affect which colours or normals the pilot sees.
    if not 16000 <= len(data) < 2*1024*1024 or data[12:16] != b'VP8L':
        return data
    image = Image.open(BytesIO(data))
    # Pillow supplies an animation background even on single-frame WebP.
    if image.format != 'WEBP' or image.info.keys() - {'background', 'loop'}:
        return data
    cache = Path('.workbench/hull-delivery') / f'webp-{Image.__version__}-{features.version("webp")}'
    path = cache / sha256(data).hexdigest()
    if not path.exists():
        cache.mkdir(parents=True, exist_ok=True)
        buf = BytesIO()
        image.save(buf, 'WEBP', lossless=True, quality=100, method=6, exact=True)
        with NamedTemporaryFile(dir=cache, delete=False) as tmp:
            tmp.write(min(data, buf.getvalue(), key=len))
        Path(tmp.name).replace(path)
    packed = path.read_bytes()
    if len(packed) >= len(data):
        return data
    with Image.open(BytesIO(packed)) as decoded:
        if decoded.size != image.size or decoded.mode != image.mode or decoded.tobytes() != image.tobytes():
            raise ValueError('Lossless WebP round trip failed')
    return packed


def optimize_textures(root):
    for folder in ('ships', 'capital', 'props', 'stations', 'drones'):
        for path in sorted((root / folder).rglob('*.glb')):
            scene, parts = read_glb(path)
            changed = False
            for image in scene.get('images', []):
                if image['mimeType'] != 'image/webp':
                    continue
                i = image['bufferView']
                packed = dense_webp(parts[i])
                if packed != parts[i]:
                    parts[i] = packed
                    changed = True
            if changed:
                write_glb(path, scene, parts)
    # The same station maps can be referenced by file or embedded in a hull.
    # Keep both forms byte-identical so linkSharedTextures can share one URL.
    for path in (root.parent / 'textures').rglob('*.webp'):
        data = path.read_bytes()
        packed = dense_webp(data)
        if packed != data:
            path.write_bytes(packed)


if __name__ == '__main__':
    models = Path(sys.argv[1])
    pack_fleet(models)
    optimize_textures(models)
