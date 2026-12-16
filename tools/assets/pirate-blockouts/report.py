"""Generate the review without embedding source artwork into git."""
from geometry import OUT, LENGTH, FROZEN, sha256, json, np
from pathlib import Path
from PIL import Image
from verify_symmetry import audit

specs={
 'jackal':('I','Interceptor','Both chisel prongs now have a deeper inner keel and a bevel below the outer wall. The two swept tips end in 32 px angled cuts without guns.',
    'The visible walls grew by 2 to 3 px at the measured lower corners. The hidden inner edges deepen more steeply toward the keel. A shallow coaming closes the canopy underside. The wings thin through the notch toward the tips. Two low launchers sit under the shoulders. The exhaust bells and inner trailing edge are inferred behind the two sloped nacelles.'),
 'maul':('II','Bomber','Two stacked nozzles sit behind each nacelle. Three distinct steps rise behind the cockpit, above the diagonal intakes.',
    'The shoulders continue behind the intakes. The nozzle diameters and their fore-and-aft stagger are inferred. The side pods have closed shutters. The first pass measured the ram base from (236, 635) to (165, 598), with a 4.71° error. The far endpoint was in the sky. The exposed silhouette at x = 166, 168, 170, 172 and 174 ends at rows 591, 592, 593, 594 and 595. The corrected trace runs from (236, 634) to (165, 591). The rebuilt edge misses by 0.97° and 0.36 px.'),
 'reaver':('III','Fighter','The open prong ends have a continuous rim and recessed walls. The shoulders have deep vaned openings. A sloping twin-barrel turret turns on a round bearing above the raised octagonal deck.',
    'The mirrored fork wells taper inward. The native sketch spans about 57 px and 52 px from crown to sole at the near and far ends. The model spans about 56 px and 52 px. I used the traced lower boundaries and deepened the concealed inner folds. The review estimates of 75 and 70 px would extend below the silhouette. The belly bridges the forebody to two vertically paired drive stacks. The dorsal housing turns around the deck normal. Both barrels elevate about one axle. The two generic small PDC sockets are mount_port and mount_starboard. The review loads the new reaver-dorsal type through the same Three.js factory as Bellona. Only the dedicated turret is in the Blender file. The two generic units are added by the viewer.'),
 'longshot':('III','Sniper','One level boom and two reflected wings meet the hub. The separate cabin has a tapered chin, paired glazing and a round aft cap. The straight brow and four transverse cabin edges exceed the angle tolerance.',
    'The bore axis, hub centre, boom centre and single aft drive lie on local Z = 0. The remaining two drives reflect across that plane. I inferred the partly hidden lower drive from its upper partner. I estimated the capsule centreline from the cap centre at (513, 147) at boom height. The sealed cap is separate from the three drives. The main tube centres (85, 641) and (414, 421) give a heading 2.93° to the grid. Four pairs of circular features determine a 10.94° bank of the ship about that axis. The lens and grid transform stay fixed. The same transform is removed for the orthographic views. The collar body measures 138 × 123 px against the approximate request of 150 × 110 px. Its full top and side plates span 139 × 126 px. Two raked spars follow the drawn diagonals. A central X joins them inside the chamfered frame. The straight brow across the hub projects more steeply than the trace at the measured bank angle. The front glazing has no centre post. I kept the capsule upright in the ship’s own frame. With this choice the four short cross edges have steeper projected slopes than the drawing.')}
views=['match','overlay','four-view','side','top','front','rear']
cameras=json.loads(FROZEN.read_text())
assert FROZEN.read_bytes()==(OUT/'cameras.json').read_bytes()
digest=sha256(FROZEN.read_bytes()).hexdigest()
report=['''# Grey block-outs · geometry review 04B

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

The two independent hand traces in `traces.py` describe the outline and named visible face polygons at original resolution. The browser renders a separate solid ID pass with depth testing at 2000 × 1500. For a face I count samples inside the boundary of the named mesh corners whose frontmost solid belongs to that face. Integral trim, grilles, inserts and glass belong to their parent region. Other components occlude it. The area error is 100 × (visible model area / drawn area − 1). The target is ±12%. In the gallery, select a face to see exactly the counted samples against its traced contour.

Silhouette IoU is intersection divided by union of the hand trace and all visible geometry, including the two generic shoulder turrets. A pixel holds four equally weighted samples. The trace omits background light and exhaust glow. For Jackal I give both the requested outline without the two removed wing guns and the original outline with them. The diagnostic maps show sketch-only in gold, model-only in cyan and shared coverage in grey. The target is 0.93. Every triptych shows the drawing, grey model and a 50% blend at the original registration.

These are fitting residuals. Several corners were back-projected directly onto chosen section planes, especially on Longshot. A zero residual there confirms registration only. It cannot verify depth. The side, top, front and rear views expose the inferred shapes. Edge counts exclude the deleted features, paint, thrust glow and the generic shoulder turret outlines. Intersections between adjoining closed solids are intentional. The collision JSON contains the static hull triangles in Blender axes, before flight rotation and scale. The movable parts stay separate. The closed block-outs retain interior construction detail. The delivery meshes have a separate optimisation and paint report in DELIVERY.md.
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
    assert counts=={'jackal':[2,2,2,0],'maul':[2,2,4,0],'reaver':[4,2,4,3],'longshot':[4,2,3,0]}[id]
    assert len(read(id,'connections'))==1
    prefix=id+'-blockout-'
    for mode in views+['triptych','silhouette']:
        with Image.open(OUT/(prefix+mode+'.png')) as im:
            im.load()
            if mode=='match':
                assert im.size==(2000,750)
                assert np.array_equal(np.asarray(im)[:,:1000],np.asarray(Image.open(OUT/'.work'/cameras[id]['crop']).convert('RGB')))
            if mode=='silhouette':assert im.size==(2000,1500)
            if mode=='triptych':
                assert im.size==(3000,750)
                pixels=np.asarray(im.convert('RGB')).astype(int)
                match=np.array(Image.open(OUT/(prefix+'match.png')).convert('RGB'))
                assert np.array_equal(pixels[:,:2000],match)
                delta=pixels[:,2000:]-(pixels[:,:1000]+pixels[:,1000:2000])/2
                assert np.abs(delta).max()<=1.5
            if mode=='overlay':assert im.size==(1000,750)
            if mode in views[3:]:
                pixels=np.asarray(im)[:,:,0]
                assert pixels.max()>100 and max(pixels[:10].max(),pixels[-10:].max())<40
    status=f"{len(edges)-len(missed)} of {len(edges)} measured edges within both limits"
    summary=f'{pairs} pairs'
    coverage=read(id,'coverage')
    assert coverage['cameraSHA256']==digest
    faces=coverage['faces']
    assert len(faces)>=10
    sil=coverage['silhouette']
    iou=sil['iou']
    facial=sum(f['passed'] for f in faces)
    faceStatus=f"{facial}/{len(faces)} faces within ±12% · IoU {iou:.4f}"
    extra=''
    if id=='jackal':extra=f" The raw silhouette with both wing guns scores {coverage['raw']['iou']:.4f}."
    shown=max(10,len(missed))
    report.extend([f'\n## {id.title()} · {role} {tier}\n',note+' '+assumption,
        f'\n{summary}. {status}. {direct} segments below 0.01 px offset. {ntri:,} static triangles. Sockets for {counts[0]} guns, {counts[1]} launchers, {counts[2]} exhausts and {counts[3]} turrets.\n',
        f"{faceStatus}.{extra} Intersection {sil['intersectionPx2']:,.2f} px². Union {sil['unionPx2']:,.2f} px².\n",
        '| Edge | Angle error | Mean offset | Result |','|---|---:|---:|---|'])
    rows=[]
    for edge in edges[:shown]:
        statusLabel='Pass' if edge['pass'] else 'Miss'
        report.append(f"| {edge['name']} | {edge['angleDeg']:.2f}° | {edge['meanPx']:.2f} px | {statusLabel} |")
        points=json.dumps([edge['trace'],edge['projected']])
        rows.append(f"""<tr class="{'fail' if not edge['pass'] else ''}"><td><button data-edge='{points}'>{edge['name']}</button></td><td>{edge['angleDeg']:.2f}°</td><td>{edge['meanPx']:.2f} px</td><td>{statusLabel}</td></tr>""")
    report.extend(['','| Visible face | Sketch px² | Model px² | Area error | Result |','|---|---:|---:|---:|---|'])
    faceRows=[]
    for f in faces:
        cls='' if f['passed'] else 'fail'
        result='Pass' if f['passed'] else 'Miss'
        report.append(f"| {f['name']} | {f['sketchPx2']:.2f} | {f['visiblePx2']:.2f} | {f['errorPercent']:+.2f}% | {result} |")
        points=json.dumps([f['trace'],f['mask']])
        faceRows.append(f'''<tr class="{cls}"><td><button data-face='{points}'>{f['name']}</button></td><td>{f['sketchPx2']:,.1f}</td><td>{f['visiblePx2']:,.1f}</td><td>{f['errorPercent']:+.2f}%</td></tr>''')
    capsule=''
    symmetry=''
    if id=='longshot':
        data=audit()
        noteMirror=(f"Each upper and lower wing pair reflects through local Z = 0. Each capsule pair reflects about the compartment’s own vertical plane. The first and second image residuals refer to upper and lower, or far and near, respectively. An asterisk marks a hidden far corner whose location I estimated. The 3D error compares one reflected point with its counterpart before Blender rounding. I also checked every assembled vertex. The maximum difference over {data['verticesPerWing']} vertices per wing is {data['maximumWingError']:.2g} game units. Over {data['capsuleVertices']} capsule vertices it is {data['maximumCapsuleError']:.3g} game units. A one-to-one check of {data['trianglesPerWing']} triangles per wing and {data['capsuleTriangles']} cockpit triangles gives maximum corner errors of {data['maximumWingTriangleError']:.3g} and {data['maximumCapsuleTriangleError']:.3g} game units respectively. The cockpit and truss close-ups sample the frozen lens at 3× and 5× density respectively.")
        noteMirror+=f" The top rail and sill reflect onto themselves. The chamfers, spars, X and side returns reflect about local X = 0 with a maximum error of {max(p['maximum'] for p in data['truss']['pairs']):.6f} game units."
        report.extend(['','### Longshot mirror residuals','',noteMirror,'','| Group | Pair | 3D error in game units | First mark px | Second mark px |','|---|---|---:|---:|---:|'])
        mirrorRows=[]
        for name,value in data['pairs'].items():
            if value['firstMarkEstimated']:name+=' *'
            a,b=value['markResidualPx']
            error=value['mirrorGameUnits']
            report.append(f"| {value['group']} | {name} | {error:.3g} | {a:.2f} | {b:.2f} |")
            mirrorRows.append(f'''<tr><td>{value['group']} · {name}</td><td>{error:.3g}</td><td>{a:.2f}</td><td>{b:.2f}</td></tr>''')
        symmetry=f'''<h3>Longshot symmetry</h3><p>{noteMirror}</p>
            <table><thead><tr><th>Paired feature</th><th>3D error</th><th>First px</th><th>Second px</th></tr></thead><tbody>{''.join(mirrorRows)}</tbody></table>
            <a class="file" href="longshot-mirror.json">Mirror measurements ↗</a>'''
        cabin=[]
        for v,label in [('hero','Frozen camera'),('front','Front'),('side','Side'),('top','Top')]:
            path=OUT/('longshot-cockpit-'+v+'.png')
            with Image.open(path) as im:
                im.load()
                assert im.size==((990,780) if v=='hero' else (1100,820))
                assert np.asarray(im)[:,:,0].max()>100
            if not cabin:report.append('')
            report.append(f'- [Cockpit · {label}]({path})')
            cabin.append(f'<figure><a href="{path.name}"><img src="{path.name}" alt="Capsule {label}"></a><figcaption>{label}</figcaption></figure>')
        capsule='<h3>Isolated cockpit</h3><div class="grid">'+''.join(cabin)+'</div>'
        crop='longshot-grey-truss-match.png'
        capsule+=f'<h3>Hub truss · drawing and grey model</h3><a href="{crop}"><img src="{crop}" alt="Truss at the frozen camera beside the sketch"></a>'
        report.append(f'- [Hub truss · drawing and grey model]({OUT}/{crop})')
        report.append(f'- [Mirror residuals]({OUT}/longshot-mirror.json)')
    report.append('')
    for mode in views+['triptych','silhouette']:
        path=OUT/(prefix+mode+'.png')
        report.append(f'- [{mode}]({path})')
    report.append(f'- [Face masks and silhouette measurements]({OUT}/{id}-coverage.json)')
    report.append(f'- [All edges and landmarks]({OUT}/{id}-edges.json)')
    report.append(f'- [Blender scene]({OUT}/{id}-blockout.blend)')
    tiles=''.join(f'<figure><a href="{prefix}{mode}.png"><img src="{prefix}{mode}.png" alt="{id} {mode}"></a><figcaption>{mode}</figcaption></figure>' for mode in views[3:])
    buttons=''.join(f'<button data-view="{key}" aria-pressed="{str(key=="match").lower()}">{label}</button>' for key,label in [('match','Compare'),('triptych','Triptych'),('overlay','Overlay'),('silhouette','Silhouette'),('four-view','Four views')])
    sections.append(f'''<section id="{id}" data-ref=".work/{cameras[id]['crop']}"><div>
    <div><small>Tier {tier} &nbsp; / &nbsp; {role}</small><h2>{id.title()}</h2></div>
    <div class="meta"><b>{status}</b>{faceStatus}<br>{summary} &nbsp; · &nbsp; {cameras[id]['rms']:.2f} px grid RMS</div></div>
    <p>{note}</p><div class="bar"><div class="row">{buttons}</div>
    <a hidden class="orbit" href="/tools/assets/pirate-blockouts/review.html?id={id}">Orbit in 3D ↗</a></div>
    <figure class="hero"><a href="{prefix}match.png"><img alt="{id} compared with sketch" src="{prefix}match.png"><svg viewBox="0 0 1000 750"></svg></a>
    <figcaption class="caption"><span>Original drawing</span><span>Grey block-out</span></figcaption></figure>
    <div class="grid">{tiles}</div>{capsule}
    <details><summary>Edge errors, visible faces and reconstruction notes</summary>
    <p>Select an edge to compare the gold trace and cyan projection. The limits are 3° and 6 pixels. Directly reconstructed points can coincide exactly with the trace.</p>
    <table><thead><tr><th>Edge</th><th>Angle</th><th>Offset</th><th>Result</th></tr></thead><tbody>{''.join(rows)}</tbody></table>
    <h3>Visible face areas</h3><p>Select a face to compare its gold outline with the visible model pixels in cyan. Each area includes the inserts and trim visible inside the rim. {extra}</p>
    <table><thead><tr><th>Face</th><th>Sketch px²</th><th>Model px²</th><th>Error</th></tr></thead><tbody>{''.join(faceRows)}</tbody></table>
    {symmetry}<p>{assumption}</p><p><a class="file" href="{id}-edges.json">All edges ↗</a><a class="file" href="{id}-coverage.json">All face areas ↗</a><a class="file" href="{id}-blockout.blend">Blender scene ↗</a><a class="file" href="{id}-sockets.json">Sockets ↗</a></p></details></section>''')
links=''.join(f'<a href="#{id}">{id.title()}</a>' for id in specs)
doc=Path(__file__).with_name('gallery.html').read_text().replace('@@links@@',links).replace('@@sections@@',''.join(sections))
(OUT/'geometry.html').write_text(doc)
if not (OUT/'validation.json').exists():(OUT/'index.html').write_text(doc)
(OUT/'REPORT.md').write_text('\n'.join(report)+'\n')
print('Verified',totals[0],'of',totals[1],'edges within tolerance. View files, sockets and connectivity passed.')
