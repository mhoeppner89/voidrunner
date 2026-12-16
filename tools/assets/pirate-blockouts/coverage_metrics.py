"""Half-pixel coverage measured through the same depth pass as the review."""
import sys
import re
from PIL import Image
from geometry import OUT, np, json, save, sha256, FROZEN
from traces import faces, silhouettes, wing_guns

def mask(poly):
    # Even-odd fill at exactly the same sample centres as the 2x WebGL pass.
    p=np.asarray(poly)*2
    lo=np.floor(p.min(0)).astype(int)
    hi=np.ceil(p.max(0)).astype(int)
    x,y=np.ogrid[lo[0]:hi[0],lo[1]:hi[1]]
    x=x.T+.5
    y=y.T+.5
    patch=np.zeros((len(y),x.size),bool)
    for (a,b),(c,d) in zip(p,np.roll(p,1,axis=0)):
        if d!=b:patch^=((b>y)!=(d>y)) & (x<a+(y-b)*(c-a)/(d-b))
    result=np.zeros((1500,2000),bool)
    result[lo[1]:hi[1],lo[0]:hi[0]]=patch
    return result

def area(m):return np.count_nonzero(m)/4

def measure(ship,delivery=False):
    path=OUT/'.work'
    report=json.loads((OUT/(ship+'-edges.json')).read_text())
    mesh=json.loads((path/(ship+('-delivery.json' if delivery else '-mesh.json'))).read_text())
    assert report['cameraSHA256']==mesh['hash']==sha256(FROZEN.read_bytes()).hexdigest()
    data=np.asarray(Image.open(path/(ship+('-delivery-ids.png' if delivery else '-ids.png'))),dtype=np.uint16)
    labels=data[:,:,0]+256*data[:,:,1]
    model=labels!=0
    sketch=mask(silhouettes[ship])
    raw=sketch.copy()
    if ship=='jackal':
        for gun in wing_guns:raw|=mask(gun)
    def score(sk):
        return dict(sketchPx2=area(sk),modelPx2=area(model),intersectionPx2=area(sk&model),
                    unionPx2=area(sk|model),iou=area(sk&model)/area(sk|model))
    sil=score(sketch)
    print(ship,'silhouette',round(sil['iou'],5),'raw',round(score(raw)['iou'],5))
    # Geometry QA map. White is shared coverage, gold drawing only, cyan mesh only.
    diagnostic=np.zeros((*sketch.shape,3),np.uint8)
    diagnostic[:]=[13,26,34]
    diagnostic[model]=[46,248,249]
    diagnostic[sketch]=[255,180,69]
    diagnostic[sketch&model]=[181,193,201]
    Image.fromarray(diagnostic).save(OUT/(ship+'-blockout-silhouette.png'))
    if delivery:
        old=np.asarray(Image.open(path/(ship+'-ids.png')))[:,:,:2].any(axis=2)
        sil['changedSamples']=int(np.sum(old!=model))
        sil['sourceIou']=float(np.sum(old&model)/np.sum(old|model))
        print('Changed samples',sil['changedSamples'])
    assignments={}
    for i,part in enumerate(mesh['parts']):
        assignments.setdefault(re.sub(r'\.\d+$','',part['name']),[]).append(i+1)
    results=[]
    for region in report['regions']:
        name=region['name']
        chosen={i for part in region['parts'] for i in assignments[part]}
        window=mask(region['projected'])
        # Include inset inserts, glass and rims. Exclude occluders and sky.
        samples=labels[window]
        values,counts=np.unique(samples,return_counts=True)
        visible=sum(int(n)/4 for k,n in zip(values,counts) if k in chosen)
        # Keep a compact alpha mask of exactly the counted samples so the
        # gallery can show occlusion without access to the WebGL context.
        yy,xx=np.where(window)
        x0,y0=xx.min(),yy.min()
        w,h=xx.max()+1-x0,yy.max()+1-y0
        alpha=np.zeros((h,w,4),dtype=np.uint8)
        keep=np.isin(samples,list(chosen))
        alpha[yy[keep]-y0,xx[keep]-x0]=[46,248,249,150]
        assert np.count_nonzero(alpha[:,:,3])==visible*4
        file=f'.work/{ship}-face-{len(results)}.png'
        Image.fromarray(alpha).save(OUT/file)
        trace=faces[ship][name]
        ref=area(mask(trace))
        err=(visible/ref-1)*100
        print(f'{name:29s} {ref:6.0f} {visible:6.0f} {err:+6.1f}%  hidden {area(window)-visible:5.0f}')
        results.append(dict(**region,trace=trace,sketchPx2=ref,visiblePx2=visible,windowPx2=area(window),
                            mask=[file,x0/2,y0/2,w/2,h/2],errorPercent=err,passed=abs(err)<=12))
    assert {r['name'] for r in results}==set(faces[ship])
    if delivery:assert all(r['passed'] for r in results) and sil['iou']>=.93
    save(ship+('-delivery-coverage.json' if delivery else '-coverage.json'),dict(cameraSHA256=mesh['hash'],samplesPerPixel=4,outline=silhouettes[ship],
        excluded=wing_guns if ship=='jackal' else [],silhouette=sil,raw=score(raw),faces=results),True)
if __name__=='__main__':
    for ship in [s for s in sys.argv[1:] if s!='--delivery'] or faces:measure(ship,'--delivery' in sys.argv)
