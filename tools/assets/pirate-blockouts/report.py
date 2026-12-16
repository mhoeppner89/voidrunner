"""Generate the review without embedding source artwork into git."""
from geometry import OUT, LENGTH, FROZEN, sha256, json, np
from pathlib import Path
from PIL import Image

specs={
 'jackal':('I','Interceptor','The long chisel prongs carry the only two guns. Both outer guns were deleted at the owner’s request.',
    'The hidden keel follows the rise of the nose. A shallow coaming closes the canopy underside. The wings thin through the notch toward the tips. Two low launchers sit under the shoulders. The exhaust bells and inner trailing edge are inferred behind the two sloped nacelles.'),
 'maul':('II','Bomber','Two launch pods flank the recessed diagonal intakes. The lower edge of the central nose exceeds the angle limit.',
    'The shoulders continue behind the intakes. The unseen centre drive is lower than the two tall outboard drives. The side pods have closed shutters. The lower nose corners share one transverse edge. The drawn base is slightly flatter than that line can be in this camera.'),
 'reaver':('III','Fighter','The dorsal turret has its own ring, faceted housing and twin barrels. The two small shoulder mounts use generic turrets.',
    'The far fork mirrors the open inner jaw. The belly bridges the forebody to two vertically paired drive stacks. The dorsal housing turns around the deck normal. Both barrels elevate about one axle. The two generic small PDC sockets are mount_port and mount_starboard. The review loads the new reaver-dorsal type through the same Three.js factory as Bellona. Only the dedicated turret is in the Blender file. The two generic units are added by the viewer.'),
 'longshot':('III','Sniper','A level boom carries the port capsule. The two starboard wings rise and fall independently. There is no lower port wing.',
    'The centres of the brake and recoil opening at (85, 641) and (414, 421) set the main tube axis on a level plane. The hull bearing is 2.93° to the grid. The port boom sweeps slightly forward at constant height. The cabin has a sealed round aft cap. The three drives form an upper pair and lower single. The wing depths, open cage depth, two ventral launchers and hidden receiver underside are inferred. There are four fixed muzzle sockets for the main gun, one parallel underbarrel and the two wing pods. The removed arm and extra trim barrel have no sockets.')}
views=['match','overlay','four-view','side','top','front','rear']
cameras=json.loads(FROZEN.read_text())
assert FROZEN.read_bytes()==(OUT/'cameras.json').read_bytes()
digest=sha256(FROZEN.read_bytes()).hexdigest()
report=['''# Grey block-outs · geometry review 03

The four original 1000 × 750 crops were measured separately. No hull points entered the camera fit. Two orthogonal vanishing points give one intrinsic constraint. They cannot uniquely determine both principal coordinates and focal length. I fixed the principal point at the crop centre (500, 375), with square pixels, zero skew and no distortion. The results are conditional on that assumption.

The fit locates bright grid ridges in the listed image strips, rejects off-line samples, and fits one vanishing point per family with a robust loss. Focal length follows from orthogonality. Azimuth runs from the bow toward the visible side, elevation is above the floor, and roll is measured from image vertical. Grid RMS is the perpendicular pixel residual to the lines through the fitted vanishing points. Repeated backgrounds explain the similarity within each row. The original mesh lengths fix scale before the 1.6 NPC multiplier.

| Hull | Transverse VP | Longitudinal VP | f px | Horizontal / vertical FOV | Azimuth / elevation / roll | Grid RMS px | Length |
|---|---|---|---:|---|---|---:|---:|''']
def point(v):
    return '('+', '.join(f'{u:.1f}' for u in v)+')'
for id,c in cameras.items():
    report.append(f"| {id.title()} | {point(c['transverseVP'])} | {point(c['longitudinalVP'])} | {c['focal']:.1f} | {c['horizontalFov']:.2f}° / {c['verticalFov']:.2f}° | {c['azimuth']:.2f}° / {c['elevation']:.2f}° / {c['roll']:.2f}° | {c['rms']:.3f} | {LENGTH[id]:.3f} |")
report.append(f'''
Camera SHA-256 `{digest}`. Each Blender file contains a locked grid camera. The output JSON includes the rotation matrix, principal point, focal length, fitting windows and grid residuals.

## How to read the measurements

For the three symmetric hulls the mirror plane is X = 0. I reflected the far ray, found its closest approach to the near ray, then minimized the total reprojection error of the pair. The pair records include the hand marks, the fitted corners, and any reduced confidence on a partly occluded mark. I used the resulting points as section corners or as guides to regularize lofts. Hidden thickness, wall depth and rear profiles remain estimates.

Each row tests a straight segment of a traced polyline. Its JSON source gives the part index and two vertex indices in the Blender inspection mesh. Angular error compares projected and drawn directions. Mean offset is Euclidean distance between corresponding points at 101 equal fractions of the two segments, in original pixels. The tables rank by the larger fraction of 3° or 6 px. Both limits must pass. The viewer also checks the endpoint projections against the Blender triangles through the live camera. The overlay uses the entire depth-tested normal pass, including edges outside the measured set.

These are fitting residuals. Several corners were back-projected directly onto chosen section planes, especially on Longshot. A zero residual there confirms registration only. It cannot verify depth. The side, top, front and rear views expose the inferred shapes. The count excludes deleted features, paint, thrust glow and the generic shoulder turret outlines. Intersections between adjoining closed solids are intentional. The collision JSON contains the static hull triangles in Blender axes, before flight rotation and scale. The movable parts stay separate. Reaver and Longshot exceed the production test’s 5,000-triangle ceiling at this stage. No runtime asset, bake, paint or loadout was changed.
''')
sections=[]
totals=[0,0]
def read(id,suffix):
    return json.loads((OUT/(id+'-'+suffix+'.json')).read_text())
for id,(tier,role,note,assumption) in specs.items():
    d=read(id,'edges')
    assert d['cameraSHA256']==digest
    edges=d['edges']
    pairs=len(d['pairs'])
    assert len(edges)>=30 and (pairs>=25 or id=='longshot')
    missed=[e for e in edges if not e['pass']]
    direct=sum(e['meanPx']<.01 for e in edges)
    totals[0]+=len(edges)-len(missed)
    totals[1]+=len(edges)
    ntri=len(read(id,'collision')['triangles'])
    sockets=read(id,'sockets')
    assert all(s['blocked'] is None and 0<=s['seated']<=1 for s in sockets)
    counts=[sum(k(s['name']) for s in sockets) for k in [
        lambda n:n.endswith('_muzzle') and 'launcher' not in n,lambda n:'launcher' in n,
        lambda n:n.endswith('_exhaust'),lambda n:n.startswith('mount_')]]
    assert counts=={'jackal':[2,2,2,0],'maul':[2,2,3,0],'reaver':[4,2,4,3],'longshot':[4,2,3,0]}[id]
    assert len(read(id,'connections'))==1
    prefix=id+'-blockout-'
    for mode in views:
        with Image.open(OUT/(prefix+mode+'.png')) as im:
            im.load()
            if mode=='match':
                assert im.size==(2000,750)
                assert np.array_equal(np.asarray(im)[:,:1000],np.asarray(Image.open(OUT/'.work'/cameras[id]['crop']).convert('RGB')))
            if mode=='overlay':assert im.size==(1000,750)
            if mode in views[3:]:
                pixels=np.asarray(im)[:,:,0]
                assert pixels.max()>100 and max(pixels[:10].max(),pixels[-10:].max())<40
    status=f"{len(edges)-len(missed)} of {len(edges)} measured edges within both limits"
    summary=f'{pairs} pairs' if pairs else 'Asymmetric reconstruction'
    report.extend([f'\n## {id.title()} · {role} {tier}\n',note+' '+assumption,
        f'\n{summary}. {status}. {direct} segments below 0.01 px offset. {ntri:,} static triangles. Sockets for {counts[0]} guns, {counts[1]} launchers, {counts[2]} exhausts and {counts[3]} turrets.\n',
        '| Edge | Angle error | Mean offset | Result |','|---|---:|---:|---|'])
    rows=[]
    for edge in edges[:10]:
        statusLabel='Pass' if edge['pass'] else 'Miss'
        report.append(f"| {edge['name']} | {edge['angleDeg']:.2f}° | {edge['meanPx']:.2f} px | {statusLabel} |")
        points=json.dumps([edge['trace'],edge['projected']])
        rows.append(f"""<tr class="{'fail' if not edge['pass'] else ''}"><td><button data-edge='{points}'>{edge['name']}</button></td><td>{edge['angleDeg']:.2f}°</td><td>{edge['meanPx']:.2f} px</td><td>{statusLabel}</td></tr>""")
    report.append('')
    for mode in views:
        path=OUT/(prefix+mode+'.png')
        report.append(f'- [{mode}]({path})')
    report.append(f'- [All edges and landmarks]({OUT}/{id}-edges.json)')
    report.append(f'- [Blender scene]({OUT}/{id}-blockout.blend)')
    tiles=''.join(f'<figure><a href="{prefix}{mode}.png"><img src="{prefix}{mode}.png" alt="{id} {mode}"></a><figcaption>{mode}</figcaption></figure>' for mode in views[3:])
    buttons=''.join(f'<button data-view="{key}" aria-pressed="{str(key=="match").lower()}">{label}</button>' for key,label in [('match','Compare'),('overlay','Overlay'),('four-view','Four views')])
    sections.append(f'''<section id="{id}" data-ref=".work/{cameras[id]['crop']}"><div>
    <div><small>Tier {tier} &nbsp; / &nbsp; {role}</small><h2>{id.title()}</h2></div>
    <div class="meta"><b>{status}</b>{summary} &nbsp; · &nbsp; {cameras[id]['rms']:.2f} px grid RMS</div></div>
    <p>{note}</p><div class="bar"><div class="row">{buttons}</div>
    <a hidden class="orbit" href="/tools/assets/pirate-blockouts/review.html?id={id}">Orbit in 3D ↗</a></div>
    <figure class="hero"><a href="{prefix}match.png"><img alt="{id} compared with sketch" src="{prefix}match.png"><svg viewBox="0 0 1000 750"></svg></a>
    <figcaption class="caption"><span>Original drawing</span><span>Grey block-out</span></figcaption></figure>
    <div class="grid">{tiles}</div>
    <details><summary>Ten largest edge errors and assumptions</summary>
    <p>Select an edge to compare the gold trace and cyan projection. The limits are 3° and 6 pixels. Directly reconstructed points can coincide exactly with the trace.</p>
    <table><thead><tr><th>Edge</th><th>Angle</th><th>Offset</th><th>Result</th></tr></thead><tbody>{''.join(rows)}</tbody></table>
    <p>{assumption}</p><p><a class="file" href="{id}-edges.json">All measurements ↗</a><a class="file" href="{id}-blockout.blend">Blender scene ↗</a><a class="file" href="{id}-sockets.json">Sockets ↗</a></p></details></section>''')
links=''.join(f'<a href="#{id}">{id.title()}</a>' for id in specs)
doc=Path(__file__).with_name('gallery.html').read_text().replace('@@links@@',links).replace('@@sections@@',''.join(sections))
(OUT/'index.html').write_text(doc)
(OUT/'REPORT.md').write_text('\n'.join(report)+'\n')
print('Verified',totals[0],'of',totals[1],'edges within tolerance. View files, sockets and connectivity passed.')
