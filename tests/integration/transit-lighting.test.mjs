import test from 'node:test';import assert from 'node:assert/strict';import * as T from '../../vendor/three.module.min.js';
import {SpaceRenderer} from '../../src/game/render.js';import {StationTransit} from '../../src/game/stationTransit.js';import {PlanetTransit,planetTransitPalette} from '../../src/game/planetTransit.js';import {descentWorld} from '../../src/game/descentWorlds.js';import {LOCATIONS} from '../../src/game/data.js';import {SPACE_EXPOSURE} from '../../src/game/spaceLighting.js';
const snapshot=rig=>({hemi:[rig.hemi.color.getHex(),rig.hemi.groundColor.getHex(),rig.hemi.intensity],fill:[rig.fill.color.getHex(),rig.fill.intensity],key:[rig.key.color.getHex(),rig.key.intensity,...rig.key.position.clone().sub(rig.key.target.position).normalize().toArray().map(n=>Number(n.toFixed(8)))],rim:[rig.rim.color.getHex(),rig.rim.intensity,...rig.rim.position.toArray()]});
function flight(system){const r=Object.create(SpaceRenderer.prototype);Object.assign(r,{hemisphereLight:new T.HemisphereLight(),fillLight:new T.AmbientLight(),sunLight:new T.DirectionalLight(),rimLight:new T.DirectionalLight(),starCoronas:[]});r.applySystemStarProfile(system);return snapshot({hemi:r.hemisphereLight,fill:r.fillLight,key:r.sunLight,rim:r.rimLight});}
test('every station exterior matches the flight rig in its system for both directions',()=>{const shot=new StationTransit(),env=new T.Texture();for(const l of Object.values(LOCATIONS).filter(l=>l.kind==='station'))for(const direction of ['entry','exit']){shot.configure(new T.Group(),env,l.id,direction);assert.deepEqual(snapshot(shot),flight(l.systemId),l.id+' '+direction);assert.equal(shot.scene.environment,env);assert.equal(shot.scene.environmentIntensity,1);}shot.dispose();env.dispose();assert.equal(SPACE_EXPOSURE,1.18);});
test('planet transits meet flight lighting in orbit and retain atmospheric light near the surface',()=>{const env=new T.Texture(),shot=new PlanetTransit(new T.Group(),env,'vesper','entry');/* neighbours share a landscape */const order=l=>l.systemId+descentWorld(l.id,LOCATIONS[l.surfaceHostId]??l,planetTransitPalette(l.id)).recipe;for(const l of Object.values(LOCATIONS).filter(l=>l.kind==='planet').sort((a,b)=>order(a)<order(b)?-1:1)){for(const direction of ['entry','exit']){shot.configure(new T.Group(),env,l.id,direction);shot.update(direction==='entry'?0:1);assert.deepEqual(snapshot(shot),flight(l.systemId),l.id+' orbital '+direction);assert.equal(shot.atmosphereFill.intensity,0);shot.update(direction==='entry'?1:0);assert.ok(shot.atmosphereFill.intensity>0);assert.ok(shot.hemi.intensity>0&&shot.key.intensity>0);assert.notEqual(shot.hemi.color.getHex(),flight(l.systemId).hemi[0]);}}shot.dispose();env.dispose();});

test('Shardbelt casters and receivers stay inside the field light after applying the system profile',async()=>{
 const {configureAsteroidShadows}=await import('../../src/game/asteroidMaterials.js');
 const centre=LOCATIONS.shardbelt.position;
 for(const reversedDepthBuffer of [false,true]){
  const view=Object.create(SpaceRenderer.prototype),light=new T.DirectionalLight();
  Object.assign(view,{sunLight:light,hemisphereLight:new T.HemisphereLight(),fillLight:new T.AmbientLight(),rimLight:new T.DirectionalLight(),starCoronas:[]});
  configureAsteroidShadows({capabilities:{reversedDepthBuffer},shadowMap:{}},light,centre);
  view.applySystemStarProfile('helios-verge');
  light.updateMatrixWorld();light.shadow.updateMatrices(light);
  assert.ok(Math.abs(light.position.distanceTo(light.target.position)-6500)<1e-6);
  const z=offset=>new T.Vector3().fromArray(centre)
   .addScaledVector(light.shadow.camera.getWorldDirection(new T.Vector3()),offset)
   .applyMatrix4(light.shadow.matrix).z;
  assert.ok(z(-500)>0 && z(-500)<1 && z(500)>0 && z(500)<1);
  assert.equal(z(-500)>z(500),reversedDepthBuffer,'caster and receiver depths order correctly');
  assert.ok(reversedDepthBuffer?z(6500)<0:z(6500)>1,'far receivers are outside the map');
 }
 assert.match(T.ShaderChunk.shadowmap_pars_fragment,/inFrustum && shadowCoord.z >= 0.0 && shadowCoord.z <= 1.0/);
});

test('jumping out of Helios clears the field shadow offset and keeps sunlight aligned with the visible star', async () => {
    const {SYSTEM_IDS} = await import('../../src/game/galaxy.js');
    const {sunPositionForSystem} = await import('../../src/game/data.js');
    const view = Object.assign(Object.create(SpaceRenderer.prototype), {
        sunLight: new T.DirectionalLight(), hemisphereLight: new T.HemisphereLight(),
        fillLight: new T.AmbientLight(), rimLight: new T.DirectionalLight(),
        sunDirection: new T.Vector3(), starCoronas: [],
    });
    const light = view.sunLight;
    for (const id of ['helios-verge', ...SYSTEM_IDS, 'helios-verge']) {
        view.applySystemStarProfile(id);
        const direction = light.position.clone().sub(new T.Vector3().setFromMatrixPosition(light.target.matrixWorld));
        const sun = new T.Vector3(...sunPositionForSystem(id)).normalize();
        if (id === 'helios-verge') assert.ok(Math.abs(direction.length() - 6500) < 1e-6);
        assert.ok(direction.normalize().distanceTo(sun) < 1e-8, id);
        assert.ok(view.sunDirection.distanceTo(sun) < 1e-8, id);
    }
});
