"""Measure symmetric differences in plan, elevation, end view and perspective."""
from profiles import outlines, OUT, json, sh
from geometry import save, np
from scipy.spatial import cKDTree
work=OUT/'.work'
def compare(ship):
    source,final=[json.loads((work/(ship+'-'+k+'.json')).read_text()) for k in ('mesh','delivery')]
    assert source['hash']==final['hash']
    areas={}
    for name,before,after in zip(['top','frontRear','side','heroPx'],outlines(source),outlines(final)):
        delta=before.symmetric_difference(after).area
        areas[name]=dict(sourceArea=before.area,finalArea=after.area,changedArea=delta)
        assert delta<1e-4,(ship,name,delta)
    if ship=='longshot':
        truss=json.loads((OUT/'longshot-edges.json').read_text())['anchors']['truss']
        def vertices(i):
            p=final['parts'][truss['indices'][i]]
            return np.array(p['v'])[np.unique(p['faces'])]
        errors=[]
        for i,j in truss['pairs']:
            errors.append(cKDTree(vertices(i)).query(vertices(j)*[-1,1,1])[0].max())
        assert max(errors)<.001
        areas['trussReflection']=errors
        # The front members all extrude along Y. Their XZ footprints must
        # meet without overlap and enclose four triangular and two side bays.
        strips=[]
        for i in truss['indices']:
            part=final['parts'][i]
            if part['name'].startswith('Cage return'):continue
            front,back=np.split(np.array(part['v']),2)
            assert np.array_equal(front[:,[0,2]],back[:,[0,2]])
            assert np.allclose(back[:,1]-front[:,1],truss['depth']*final['scale'])
            strips.append(sh.Polygon(front[:,[0,2]]))
        frame=sh.union_all(strips)
        overlap=abs(sum(p.area for p in strips)-frame.area)
        assert frame.geom_type=='Polygon' and len(frame.interiors)==6 and overlap<1e-8
        areas['trussJoints']=dict(openings=len(frame.interiors),overlapArea=overlap)
    return areas
report={ship:compare(ship) for ship in ['jackal','maul','reaver','longshot']}
save('delivery-profiles.json',report,True)
for ship,p in report.items():print(ship,'perspective delta',p['heroPx']['changedArea'],'px²')
