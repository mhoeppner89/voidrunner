"""Audit the assembled Blender vertices and the authored mirror-pair marks."""
from scipy.spatial import cKDTree
from scipy.sparse.csgraph import maximum_bipartite_matching
from geometry import OUT, np, json, save, MIRROR

def audit():
    work=OUT/'.work'
    report=json.loads((OUT/'longshot-edges.json').read_text())
    source=json.loads((work/'longshot.json').read_text())
    mesh=json.loads((work/'longshot-mesh.json').read_text())
    data=report['anchors']['symmetry']
    a,b=data['wingParts']
    scale=mesh['scale']
    # Mesh positions are centred and rounded by Blender. Reflect around
    # the construction plane transformed into these same coordinates.
    centre=-np.array(source['origin'])*scale
    cabin=centre[0]+data['centreX']*scale
    parts=mesh['parts']
    def points(indices):return np.vstack([parts[k]['v'] for k in indices])
    def error(left,right):
        return float(np.max(np.linalg.norm(left-right,axis=1)))
    upper=points(range(a,b))
    lower=points(range(b,b+b-a))
    wingError=error(upper*[1,1,-1]+[0,0,2*centre[2]],lower)
    verts=points(data['capsuleParts'])
    cabinError=float(cKDTree(verts).query(verts*MIRROR+[2*cabin,0,0])[0].max())
    assert max(wingError,cabinError)<1e-5
    # A vertex-only test misses different splits on reflected non-planar
    # quads. Verify every triangle against its counterpart in both directions.
    def triangles(indices):
        return np.vstack([np.asarray(parts[i]['v'])[parts[i]['faces']] for i in indices])
    def triangles_error(first,second):
        assert len(first)==len(second)
        # Adjacent closed shells can share exactly the same cap triangles.
        # Require a full one-to-one matching even at those coincident faces.
        matches=cKDTree(first.mean(1)).sparse_distance_matrix(
            cKDTree(second.mean(1)),1e-5,output_type='coo_matrix')
        idx=maximum_bipartite_matching(matches.tocsr(),perm_type='column')
        assert (idx>=0).all()
        distances=np.linalg.norm(first[:,:,None]-second[idx,None,:],axis=-1)
        return float(np.max(distances.min(axis=2)))
    wingFaces=triangles(range(a,b))
    cabinFaces=triangles(data['capsuleParts'])
    wingFaceError=triangles_error(wingFaces*[1,1,-1]+[0,0,2*centre[2]],triangles(range(b,b+b-a)))
    cabinFaceError=triangles_error(cabinFaces*MIRROR+[2*cabin,0,0],cabinFaces)
    assert max(wingFaceError,cabinFaceError)<1e-5
    paired={}
    for name,p in report['pairs'].items():
        assert p['mirrorResidual']<1e-8
        paired[name]=dict(**p,mirrorGameUnits=p['mirrorResidual']*scale)
    boom=next(p for p in source['parts'] if p['name']=='Level port boom')
    assert np.allclose(np.array(boom['v']).reshape(-1,4,3).mean(axis=1)[:,2],0)
    sockets={s['name']:np.array(s['p']) for s in source['sockets']}
    assert sockets['Spinal gun_muzzle'][2]==sockets['Centre drive_exhaust'][2]==0
    assert np.array_equal(sockets['Upper drive_exhaust']*[1,1,-1],sockets['Lower drive_exhaust'])
    assert np.array_equal(sockets['Upper starboard_muzzle']*[1,1,-1],sockets['Lower starboard_muzzle'])
    for p in source['parts']:
        if p['name']=='Aft hub':
            assert np.allclose(np.array(p['v']).reshape(-1,8,3).mean(axis=1)[:,[0,2]],0)
    assert sum(p['group']=='hull' and p['name'].endswith('starboard wing') for p in parts)==2
    truss=report['anchors']['truss']
    members=truss['indices']
    assert {k for pair in truss['pairs'] for k in pair}==set(range(len(members)))
    trussErrors=[]
    for i,j in truss['pairs']:
        left,right=[points([members[k]]) for k in (i,j)]
        assert len(left)==len(right)
        distances=cKDTree(right).query(left*MIRROR+[2*centre[0],0,0])[0]
        trussErrors.append(dict(members=[i,j],part=parts[members[i]]['name'],maximum=float(max(distances))))
    assert max(pair['maximum'] for pair in trussErrors)<.001
    results=dict(truss=dict(planeX=centre[0],pairs=trussErrors,section=truss['section']*scale,
        depth=truss['depth']*scale,pattern=truss['pattern']),bank=report['anchors']['bank'],verticesPerWing=len(upper),capsuleVertices=len(verts),
        maximumWingError=wingError,maximumCapsuleError=cabinError,
        trianglesPerWing=len(wingFaces),capsuleTriangles=len(cabinFaces),
        maximumWingTriangleError=wingFaceError,maximumCapsuleTriangleError=cabinFaceError,
        boomHubAndBoreZ=centre[2],capsulePlaneX=cabin,pairs=paired)
    save('longshot-mirror.json',results,True)
    return results

if __name__=='__main__':
    d=audit()
    print('Maximum assembled wing and cockpit residuals',d['maximumWingError'],d['maximumCapsuleError'])
