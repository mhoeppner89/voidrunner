"""Adapt the Concord carrier's shipping mesh to the Unmoored civilian station."""
import json
import struct
from pathlib import Path

MODELS = Path(__file__).resolve().parents[2] / 'assets/models'
source = (MODELS / 'capital/concord-carrier.glb').read_bytes()
json_size = struct.unpack_from('<I', source, 12)[0]
model = json.loads(source[20:20 + json_size])
binary = source[28 + json_size:]
hull = next(node for node in model['nodes'] if node['name'].startswith('Carrier hull'))
# One raw hull unit spans 100 normalized station units. Remove all gun nodes.
mesh = model['meshes'][hull['mesh']]
model['meshes'] = [mesh]
model['nodes'] = [{'name':'Converted carrier hull', 'mesh':0, 'scale':[100,100,100]}]
model['scenes'] = [{'name':'Unmoored Assembly','nodes':[0]}]
for material in model['materials']:
    if 'ivory armor' in material['name']:
        material['pbrMetallicRoughness']['baseColorFactor'] = [.36,.32,.30,1]
        material['name'] = 'Unmoored smoke gray armor'
    if 'navy armor' in material['name']:
        pbr = material['pbrMetallicRoughness']
        pbr.pop('baseColorTexture', None)
        pbr['baseColorFactor'] = [.39,.19,.10,1]
        material['name'] = 'Unmoored weathered copper'

# Reduce all links to the accessors, textures and binary ranges the settlement uses.
def compact(key, references):
    rows = model[key]
    remap = {old:new for new,old in enumerate(sorted({owner[field] for owner,field in references}))}
    model[key] = [rows[old] for old in remap]
    for owner, field in references:
        owner[field] = remap[owner[field]]

primitives = mesh['primitives']
compact('materials', [(p,'material') for p in primitives])
compact('accessors', [(p,'indices') for p in primitives] +
        [(p['attributes'],key) for p in primitives for key in p['attributes']])
textures = []
for material in model['materials']:
    for props in (material, material.get('pbrMetallicRoughness', {})):
        textures.extend((value,'index') for key,value in props.items() if key.endswith('Texture'))
compact('textures', textures)
compact('images', [(texture,'source') for texture in model['textures']])
compact('bufferViews', [(a,'bufferView') for a in model['accessors'] + model['images']])
buffer = bytearray()
def append(data):
    buffer.extend(bytes((-len(buffer)) % 4))
    start = len(buffer)
    buffer.extend(data)
    return start

for view in model['bufferViews']:
    offset = view.get('byteOffset',0)
    view['byteOffset'] = append(binary[offset:offset+view['byteLength']])

def attribute(rows):
    flat = [n for row in rows for n in row]
    raw = struct.pack('<' + 'f'*len(flat), *flat)
    view = len(model['bufferViews'])
    model['bufferViews'].append({'buffer':0,'byteOffset':append(raw),'byteLength':len(raw),'target':34962})
    model['accessors'].append({'bufferView':view,'type':'VEC3','componentType':5126,'count':len(rows),
                               'min':list(map(min,zip(*rows))),'max':list(map(max,zip(*rows)))})
    return len(model['accessors']) - 1

# A common box mesh makes the new aprons, their copper rails and the approach lights.
faces = [((1,0,0),[1,3,7,5]),((-1,0,0),[0,4,6,2]),((0,1,0),[2,6,7,3]),
         ((0,-1,0),[0,1,5,4]),((0,0,1),[4,5,7,6]),((0,0,-1),[0,2,3,1])]
corners = [tuple(.5 if k & bit else -.5 for bit in (1,2,4)) for k in range(8)]
vertices, normals = [], []
for normal, face in faces:
    for index in (0,1,2,0,2,3):
        vertices.append(corners[face[index]])
        normals.append(normal)
attributes = {'POSITION':attribute(vertices),'NORMAL':attribute(normals)}
for name,color,emission in [('Service aprons',[.24,.23,.22,1],None),
                            ('Copper edge rails',[.54,.25,.11,1],None),
                            ('Approach lamps',[.78,.72,.44,1],[.58,.55,.32])]:
    material = {'name':name,'pbrMetallicRoughness':{'baseColorFactor':color,'metallicFactor':.45,'roughnessFactor':.65}}
    if emission:
        material['emissiveFactor'] = emission
    model['materials'].append(material)
    model['meshes'].append({'name':name,'primitives':[{'attributes':attributes,'material':len(model['materials'])-1}]})
def box(name, mesh_id, position, size):
    model['scenes'][0]['nodes'].append(len(model['nodes']))
    model['nodes'].append({'name':name, 'mesh':mesh_id,'translation':position,'scale':size})
# Floors continue out from the original apertures. Keep a wide aircraft corridor between the rails.
for x,edge,y,width in [(5.5,46,-18.6,24),(60.7,37,-16.9,16)]:
    for side in [-1,1]:
        box('Exterior transfer apron',1,[x,y-.4,side*(edge+3)],[width,.8,18])
        for rail in [-1,1]:
            box('Apron edge rail',2,[x+rail*(width/2-.3),y+.4,side*(edge+3)],[.45,.8,17.5])
            for step in [-3,2,7]:
                box('Approach lamp',3,[x+rail*(width/2-.3),y+.92,side*(edge+3+step)],[.5,.26,.95])

buffer.extend(bytes((-len(buffer))%4))
model['buffers'] = [{'byteLength':len(buffer)}]
header = json.dumps(model,separators=(',',':'),ensure_ascii=False).encode()
header += b' ' * ((-len(header))%4)
result = (struct.pack('<4sII',b'glTF',2,28+len(header)+len(buffer)) +
          struct.pack('<I4s',len(header),b'JSON') + header +
          struct.pack('<I4s',len(buffer),b'BIN\0') + buffer)
(MODELS / 'stations/unmoored-concord-carrier.glb').write_bytes(result)
