// Fixed flight poses. Use the actual renderer, including its depth buffer,
// effects, browser pixel grid and (for Drift) the live cockpit and gate.
import {Vector3, Quaternion, Euler} from 'three';
import {LOCATIONS,sunPositionForSystem} from '../../../src/game/data.js';
import {cyclones} from '../../../src/game/planetWeather.js';
import {seededRandom} from '../../../src/game/random.js';


const api=window.__VOID_PRIVATEER__;
const V=(...xyz)=>new Vector3(...xyz);

function cleanCamera(r) {
    r.setCockpitVisible(false);
    const css=document.createElement('style');
    css.textContent='body *{visibility:hidden!important}';
    document.head.append(css);
    r.renderer.domElement.style.setProperty('visibility','visible','important');
    r.camera.fov=52;
    r.camera.updateProjectionMatrix();
}
function pose(r,eye,aim) {
    r.camera.position.copy(eye);
    r.camera.lookAt(aim);
    r.camera.updateMatrixWorld(true);
    r.skyRoot.position.copy(eye);
    r.updateDistantInstanceVisibility();
}

async function world(rt,id) {
    const r=rt.renderer, host=LOCATIONS[id];
    if(r.systemId!==host.systemId)r.setSystem(host.systemId);
    r.setActiveInstance(undefined);
    await Promise.all([r.chartedSurfacesReady,...(r.worldTextureLoads??[])]);
    const planet=r.worldSurfaceMaterials.get(id);
    const jet=planet.map?.userData.jet;
    const sun=V(...sunPositionForSystem(host.systemId)).normalize();
    const [u,v]=cyclones[id]??(jet?[jet.lon/360,.5+jet.lat/180]:[.25,.5]);
    const lat=(v-.5)*Math.PI,lon=u*2*Math.PI;
    const radial=V(-Math.cos(lon)*Math.cos(lat),Math.sin(lat),Math.sin(lon)*Math.cos(lat));
    if(jet&&radial.dot(sun)<0){radial.x*=-1;radial.z*=-1;}
    if(!jet&&!cyclones[id])radial.copy(sun).applyAxisAngle(V(0,1,0),.85);
    const center=V(...host.position);
    pose(r,center.clone().addScaledVector(radial,host.radius*(id==="azure"?1.72:2.55)),center);
    r.skyTime=0;
    return {planet};
}

async function combat(rt) {
    const r=rt.renderer, p=rt.save.player;
    const ship=(id,xyz,angles)=>{
        const s=rt.spawnShip('pirate',xyz,undefined,undefined,{tier:'veteran'},{hullId:id,placed:true});
        s.rotation=new Quaternion().setFromEuler(new Euler(...angles)).toArray();
        V(0,0,-128).applyQuaternion(new Quaternion().fromArray(s.rotation)).toArray(s.velocity);
        s.throttle=1;
        r.ensureGlbShipModel(s.variant);
        return s;
    };
    Object.assign(p,{position:[0,0,0],rotation:[0,0,0,1],throttle:0});
    const lead=ship('blade',[-10,1,-40],[.41,.84,-.63]);
    const wing=ship('lancer',[28,15,-93],[.42,2.24,.39]);
    await Promise.all([...r.glbShipLoading.values(),r.chartedSurfacesReady]);
    rt.resetPlayerInterpolation(true);
    rt.snapshotInterpolationState();
    rt.syncRender(0,performance.now());
    r.setHyperdriveFx("none",0);
    cleanCamera(r);
    pose(r,V(),V(0,0,-1));
    const burst=r.spawnExplosion([24,-6,-64],true,1.76);
    for(let i=0;i<35;i++)r.updateEffects(1/60);
    r.spawnImpact([-6,1,-35],0xffb74c,true);
    for(let i=0;i<3;i++)r.updateEffects(1/60);
    r.showCombatBeam('shot',V(-4,-3,-5),V(-6,1,-35),0x6ce1ff,null,.09,1);
    r.showCombatBeam('return',V(28,15,-93),V(-31,-4,-31),0xff6327,null,.09,.7);
    return {burst,ships:[lead,wing].map(s=>r.shipMeshes.get(s.id))};
}

function gate(rt) {
    const r=rt.renderer, f=rt.arena.multiplayer;
    f.controller.authority.close();
    const d=f.signals.drift;
    const ring=d.rings.get('A');
    if(!ring || !d.sector.active)throw Error('Missing charged exit');
    // Start the actual projection after its blue-to-amber handover.
    r.courseGates.clock.value=ring.userData.uniforms.changedAt.value+1.23;
    return {ring};
}

export async function stage(scene) {
    if(scene!=='gate')await api.startArena('open','free-flight');
    const rt=api.getRuntime(),r=rt.renderer;
    cancelAnimationFrame(rt.frameId);
    rt.frameId=0;
    rt.audio.setVolumes(0,0,0);
    const random=Math.random;
    Math.random=seededRandom('retro-study');
    let objects;
    try {
        if(scene!=='gate') {
            rt.clearTransientSpace();
            cleanCamera(r);
        }
        objects=await ({combat,gate}[scene]??world)(rt,scene);
    } finally { Math.random=random; }
    r.render();
    r.renderer.info.autoReset=false;
    const draw=seconds=>{
        if(objects.ring)r.courseGates.clock.value+=seconds;
        if(objects.planet)r.skyTime+=seconds;
        if(objects.burst){
            r.updateEffects(seconds);
            for(const beam of r.combatBeams.values()){
                beam.userData.life-=seconds;
                beam.visible=beam.userData.life>0;
            }
        }
        r.renderer.info.reset();
        r.render();
        const canvas=r.renderer.domElement;
        return {scene,position:r.camera.position.toArray(),quaternion:r.camera.quaternion.toArray(),
            time:r.skyTime,size:[canvas.width,canvas.height],draws:r.renderer.info.render.calls,
            flash:r.hullFlashes.uniform.value[0].w,
            meshes:objects.ships?.map(m=>[m.userData.variant,m.visible,m.position.toArray()])};
    };
    window.styleReview=draw;
    return draw(0);
}
