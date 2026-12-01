"""One real triangle per drone material for the offscreen shader warmup."""
from io import BytesIO
import json
from pathlib import Path
import struct
import sys
from PIL import Image


def template(path):
    source = path.read_bytes()
    end = 20 + struct.unpack_from('<I', source, 12)[0]
    scene = json.loads(source[20:end])
    binary, views = bytearray(), []

    def store(data, **options):
        views.append(dict(buffer=0, byteOffset=len(binary), byteLength=len(data), **options))
        binary.extend(data)
        binary.extend(bytes(-len(binary) % 4))
        return len(views)-1

    # Program selection depends on texture slots, colour space, mesh attributes
    # and material flags. Keep the original material, texture and node records.
    pixel = BytesIO()
    Image.new('RGBA', (1, 1), 'white').save(pixel, 'PNG')
    white = store(pixel.getvalue())
    for image in scene['images']:
        assert image['mimeType'] == 'image/png' and 'bufferView' in image
        image['bufferView'] = white

    vertices = {'POSITION': (3, [0,0,0, 1,0,0, 0,1,0]),
                'NORMAL': (3, [0,0,1]*3), 'TANGENT': (4, [1,0,0,1]*3),
                'TEXCOORD_0': (2, [0,0, 1,0, 0,1])}
    accessors = []
    def add(data, target, type_id, size):
        accessors.append(dict(bufferView=store(data, target=target), count=3,
                              componentType=type_id, type=size))
        return len(accessors)-1

    index = add(struct.pack('<3H', 0, 1, 2), 34963, 5123, 'SCALAR')
    by_semantic = {}
    for mesh in scene['meshes']:
        for primitive in mesh['primitives']:
            for semantic, original in primitive['attributes'].items():
                n, values = vertices[semantic]
                assert scene['accessors'][original]['componentType'] == 5126
                if semantic not in by_semantic:
                    attr = add(struct.pack('<'+'f'*len(values), *values), 34962, 5126, 'VEC'+str(n))
                    if semantic == 'POSITION':
                        accessors[attr].update(min=[0,0,0], max=[1,1,0])
                    by_semantic[semantic] = attr
                primitive['attributes'][semantic] = by_semantic[semantic]
            primitive['indices'] = index
    scene.update(accessors=accessors, bufferViews=views, buffers=[dict(byteLength=len(binary))])
    meta = json.dumps(scene, separators=(',', ':')).encode()
    meta += b' ' * (-len(meta) % 4)
    header = struct.pack('<4sIIII', b'glTF', 2, 28+len(meta)+len(binary), len(meta), 0x4e4f534a)
    path.with_name('warm-'+path.name).write_bytes(header + meta + struct.pack('<I4s', len(binary), b'BIN\0') + binary)


for name in ['combat-drone.glb', 'mining-drone.glb']:
    template(Path(sys.argv[1]) / name)
