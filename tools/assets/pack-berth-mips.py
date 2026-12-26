"""First-use mip levels for the two largest textures on parked fighters."""
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import struct
import sys

from PIL import Image


def berth_mip(image, colour):
    # Match the GPU's sRGB mip filter. ORM channels are already linear.
    size = (256, 256)
    if not colour:
        return image.resize(size, Image.Resampling.BOX)
    linear = [(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4)
              for v in (i / 255 for i in range(256))]
    def channel(band):
        samples = band.point(linear, 'F').resize(size, Image.Resampling.BOX)
        values = (v * 12.92 if v <= .0031308 else 1.055 * v ** (1 / 2.4) - .055
                  for v in samples.get_flattened_data())
        return Image.frombytes('L', size, bytes(round(v * 255) for v in values))
    return Image.merge('RGB', [channel(band) for band in image.split()])


models = Path(sys.argv[1])
shared = models / 'shared'
shared.mkdir(exist_ok=True)
for hull in ('vanguard', 'lancer'):
    data = (models / 'ships' / (hull + '.glb')).read_bytes()
    end = 20 + struct.unpack_from('<I', data, 12)[0]
    scene = json.loads(data[20:end])
    for spec in scene['images']:
        view = scene['bufferViews'][spec['bufferView']]
        if view['byteLength'] < 512 * 1024 or spec['mimeType'] == 'image/ktx2':
            continue
        start = end + 8 + view.get('byteOffset', 0)
        source = data[start:start + view['byteLength']]
        with Image.open(BytesIO(source)) as image:
            if image.mode != 'RGB' or image.width != image.height:
                raise ValueError(f'Check berth mip layout for {hull}')
            mip = berth_mip(image, 'albedo' in spec['name'])
            mip.save(shared / f'berth-{sha256(source).hexdigest()}.webp', lossless=True, method=5)
