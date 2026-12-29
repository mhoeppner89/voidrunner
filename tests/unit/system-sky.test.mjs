import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {SYSTEMS} from '../../src/game/galaxy.js';
import {sunPositionForSystem} from '../../src/game/data.js';
import {SpaceRenderer} from '../../src/game/render.js';
import {GateSkies} from '../../src/game/wormhole.js';
import {createLensLayer} from '../../src/game/blackHole.js';
import {systemStarProfile} from '../../src/game/spaceLighting.js';
import {SkyGeometries,StarSurfaceMaterial,dressSkyLayer,nebulaPaint,prepareNebulaPaints,starGlint,glintTexture,systemSky} from '../../src/game/systemSky.js';

const ids=Object.keys(SYSTEMS);
function flight(id='helios-verge',quality='high') {
    const r=new SpaceRenderer(null,41,[],[],[],quality,id,new Map(),[],true);
    r.qualityMode=quality;r.systemId=id;
    r.galacticBandMaterial=new THREE.MeshBasicMaterial({map:new THREE.Texture(),vertexColors:true,transparent:true});
    const belt=(Math.PI*.28);
    const band=new THREE.Mesh(new THREE.SphereGeometry(940000,96,16,0,Math.PI*2,(Math.PI-belt)/2,belt),r.galacticBandMaterial);
    band.userData.sky={kind:'band',index:0};band.renderOrder=-100;
    r.skyRoot.add(band);r.skyLayers.push(band);
    r.createFieldDust=()=>{};
    r.createFlightSky(41);
    r.starBody=new THREE.Mesh(new THREE.SphereGeometry(1,8,6),new StarSurfaceMaterial());
    r.starCoronas=[0,1,2].map(()=>new THREE.Sprite(new THREE.SpriteMaterial()));
    dress(r,id);
    return r;
}
function dress(r,id) {
    r.systemId=r.skyGeometries.active=id;
    for(const layer of r.skyLayers)dressSkyLayer(layer,id,r.skyGeometries);
}
const look=layer=>{
    const {material:m,geometry:g}=layer,u=m.uniforms;
    layer.updateMatrix();
    return {matrix:layer.matrix.toArray(),size:m.size,geometry:g.uuid,opacity:layer.isPoints?undefined:m.opacity,
        ...(u&&{paint:u.paint.value.uuid,gas:u.gas.value.map(c=>c.getHex()),light:u.light.value,dust:u.dust.value,
            shade:u.shade.value.getHex(),detail:u.detail.value.toArray()})};
};

test('all fifty systems have their own charted sky',()=>{
    assert.equal(ids.length,50);
    const skies=ids.map(systemSky);
    assert.deepEqual(skies.map(s=>s.id),ids,'an uncharted system falls back to Helios Verge');
    assert.equal(new Set(skies.map(s=>[s.family,s.layout,s.palette].join())).size,50,'two systems share a whole design');
    assert.ok(new Set(skies.map(s=>s.family)).size>=6);
    // Inside a sector, no two galaxies cross the lanes in the same way.
    for(const a of skies)for(const b of skies) {
        if(a.id>=b.id || SYSTEMS[a.id].sectorId!==SYSTEMS[b.id].sectorId)continue;
        const plane=Math.acos(Math.min(1,Math.abs(a.band.normal.dot(b.band.normal))));
        assert.ok(Math.max(plane,a.band.core.angleTo(b.band.core))>.2,a.id+' and '+b.id+' share a galaxy');
    }
    assert.equal(systemSky('thalassa'),systemSky('thalassa'),'a sky never changes between visits');
});
test('layouts stay on the sky shell and inside its budget',()=>{
    for(const id of ids) {
        const sky=systemSky(id);
        assert.equal(sky.clouds.length,5);
        assert.ok(Math.abs(sky.band.core.dot(sky.band.normal))<1e-6 && Math.abs(sky.band.quaternion.length()-1)<1e-6,id);
        // The furthest corner stays within the gate camera's range.
        assert.ok(940000*Math.hypot(1,.427*sky.band.scale.y)<1500000);
        for(const cloud of sky.clouds) {
            assert.ok([...cloud.position,...cloud.scale,...cloud.quaternion].every(Number.isFinite),id);
            assert.ok(Math.hypot(880000,cloud.scale.x/2,cloud.scale.y/2)<1500000);
            // It faces the pilot, not away.
            assert.ok(new THREE.Vector3(0,0,1).applyQuaternion(cloud.quaternion).dot(cloud.position)<0,id);
        }
        if(sky.layout==='halo') {
            const sun=new THREE.Vector3(...sunPositionForSystem(id));
            assert.ok(sky.clouds[0].position.angleTo(sun)<.06,id+' shell must surround its star');
        }
    }
});
test('a jump redresses the same draws and reuses their materials',()=>{
    const r=flight(),objects=[...r.skyRoot.children],materials=objects.map(o=>o.material);
    assert.equal(objects.length,8,'one galaxy, two star layers and five clouds');
    const seen=new Set();
    for(const id of ids) {
        dress(r,id);
        assert.deepEqual(r.skyRoot.children,objects);
        assert.deepEqual(objects.map(o=>o.material),materials);
        assert.deepEqual(objects.filter(o=>o.isPoints).map(o=>o.geometry.attributes.position.count),[1450,70]);
        assert.ok(r.skyGeometries.sets.size<=3);
        for(const o of objects)if(o.isPoints)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite),id);
        seen.add(JSON.stringify(look(objects[0]).matrix));
    }
    assert.equal(seen.size,50);
    assert.equal(flight('thalassa','low').skyRoot.children.length,3,'low quality leaves the clouds out');
    assert.equal(flight('thalassa','auto').skyRoot.children.length,7);
});
test('the live sky is never the one evicted by gate photographs',()=>{
    const store=new SkyGeometries(7);store.counts=[8,2];store.active='meridian';
    const live=store.get('meridian');let disposed=0;
    live.stars[0].addEventListener('dispose',()=>disposed++);
    for(const id of ['argent','anvil','bulwark','keelworks','spindle'])store.get(id);
    assert.equal(disposed,0);assert.equal(store.get('meridian'),live);assert.equal(store.sets.size,3);
});
test('both mouths photograph the sky each side flies under, and leave the live one alone',()=>{
    const r=flight('meridian'),scenes=[];
    let target=null;
    r.renderer={coordinateSystem:THREE.WebGLCoordinateSystem,xr:{enabled:false},shadowMap:{},
        getRenderTarget:()=>target,setRenderTarget:t=>{target=t;},getActiveCubeFace:()=>0,getActiveMipmapLevel:()=>0,
        render:scene=>{if(!scenes.includes(scene)){scenes.push(scene);scene.userData.looks=scene.children.slice(0,8).map(look);}}};
    const before=r.skyLayers.map(look);
    const gate=new GateSkies(r,Object.fromEntries(ids.map(id=>[id,{clear:systemSky(id).clear}])));
    const pairs=[['meridian','argent'],['acheron','verdant'],['dovetail','tripoint']];
    const retired=new Set();
    for (const [i,id] of pairs.flat().entries()) {
        gate.capture(id);
        for(const layer of scenes[i].children)
            layer.material.addEventListener('dispose',()=>retired.add(i));
        assert.ok(gate.targets.size<=2);
        assert.deepEqual([...retired],Array.from({length:Math.max(0,i-1)},(_,n)=>n));
    }
    assert.equal(scenes.length,6);
    assert.deepEqual(r.skyLayers.map(look),before,'photographing a destination changed the live sky');
    pairs.flat().forEach((id,i)=>{
        const there=flight(id);
        const strip=({geometry,...rest})=>rest;
        assert.deepEqual(scenes[i].userData.looks.map(strip),there.skyLayers.map(look).map(strip),id);
        assert.equal(scenes[i].background.getHex(),systemSky(id).clear);
        const disc=scenes[i].children.find(o=>o.material instanceof StarSurfaceMaterial);
        if(id==='acheron')assert.equal(disc,undefined);
        else assert.deepEqual(disc.position.toArray(),sunPositionForSystem(id));
    });
    gate.dispose();
    assert.equal(retired.size,6);
});
test("Acheron's lens keeps the painted clouds already on the GPU",()=>{
    const r=flight('acheron'),cloud=r.skyLayers.find(l=>l.userData.sky.kind==='nebula'),lens=createLensLayer(cloud);
    assert.equal(lens.material.uniforms.paint.value,cloud.material.uniforms.paint.value);
    assert.equal(lens.material.uniforms.light.value,cloud.material.uniforms.light.value);
    assert.deepEqual(lens.position.toArray(),cloud.position.toArray());
});
test('cloud paintings fade out before their proxy ends',()=>{
    for(const _ of prepareNebulaPaints());
    for(let shape=0;shape<5;shape++) {
        const {data,width}=nebulaPaint(shape).image;let peak=0;
        for(let y=0;y<width;y++)for(let x=0;x<width;x++) {
            const i=(y*width+x)*4,light=Math.max(data[i],data[i+1],data[i+2]);
            // The twelve-sided proxy comes within cos(15 degrees) of the centre.
            if(Math.hypot((x+.5)/width*2-1,(y+.5)/width*2-1)>.966)assert.ok(light<=2,shape+' '+light);
            peak=Math.max(peak,light);
        }
        assert.ok(peak>120,shape+' is empty');
    }
});
test('every star glows without a visible rim, wider on small stars',()=>{
    const read=THREE.DataUtils.fromHalfFloat, dwarf=starGlint(systemStarProfile('dovetail')),giant=starGlint(systemStarProfile('ringflame'));
    const radii=(layers,id)=>layers.map(l=>l.size/systemStarProfile(id).radius);
    assert.ok(radii(dwarf,'dovetail').every((v,i)=>v>radii(giant,'ringflame')[i]));
    for(const id of ids) {
        const profile=systemStarProfile(id),layers=starGlint(profile);
        assert.equal(layers.length,3);
        // Sum the three sprites outward from the limb. The old corona dropped
        // in steps where each sprite ended.
        const lines=layers.map(l=>{
            const {data,width}=glintTexture(l.inner,l.outer,l.limb,l.fall).image,row=width/2*width;
            return radius=>{
                const x=radius*profile.radius/(l.size/2);
                if(x>=1)return 0;
                const at=width/2+x*width/2-.5,k=Math.min(width-2,Math.floor(at)),f=at-k;
                const value=j=>read(data[(row+j)*4+3]);
                return l.opacity*(value(k)*(1-f)+value(k+1)*f);
            };
        });
        const total=radius=>lines.reduce((sum,line)=>sum+line(radius),0);
        // From just outside the limb, brightness and slope both ease outward.
        let previous=total(1.12),slope=Infinity;
        for(let radius=1.24;radius<16;radius+=.12) {
            const value=total(radius),drop=previous-value;
            assert.ok(drop>=-1e-4,id+' brightens at '+radius);
            assert.ok(drop<=slope*1.12+.0025,id+' has a rim at '+radius+' '+drop+' after '+slope);
            previous=value;slope=drop;
        }
        for(const l of layers) {
            const {data,width}=glintTexture(l.inner,l.outer,l.limb,l.fall).image;
            assert.ok(read(data[(width/2*width)*4+3])<.002,id+' sprite edge');
        }
    }
});
