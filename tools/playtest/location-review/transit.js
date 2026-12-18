import {Vector3,Quaternion,Euler} from 'three';
import {GATE_LENS_LEAD,GATE_SETTLE_SECONDS} from '/src/game/jumpArrival.js';
import {GATE_APERTURE,transferGatePose} from '/src/game/gateGeometry.js';
import {LOCATIONS,DEFAULT_DOCK_LOCATION_BY_SYSTEM} from '/src/game/data.js';

const nose=new Vector3(0,0,-1);
const look=(yaw,pitch=0,roll=0)=>new Quaternion().setFromEuler(new Euler(pitch,yaw,roll,'YXZ'));
const views={
    pass:look(0),aft:look(Math.PI),side:look(Math.PI/2),right:look(-Math.PI/2),
    up:look(0,Math.PI/2),down:look(0,-Math.PI/2),
    oblique:look(1.1,.5,.4),quarter:look(-1.95),banked:look(.85,-.68,-.6),
};
export const gateViews=Object.keys(views);
export const approachSeconds=6, insideSeconds=2.8;
export const passSeconds=approachSeconds+4;
const turnSeconds=6, sideApproach=turnSeconds+insideSeconds;
const outside={};
export const firstTick=-Math.round((insideSeconds+1.5)*60), lastTick=Math.round((GATE_SETTLE_SECONDS+1.5)*60);
const phases={
    'Spool':['wind-up',2,.76], 'Engage':['engage',.38,.42], 'Travel':['travel',2,.57],
    'Drop':['drop',.6,.48], 'Interrupt':['interrupt',1.1,.35],
    'Unarmed gate':['unarmed',4,.68], 'Armed gate':['armed',5,.44],
    'Entering the sphere':['entry',approachSeconds,.72],
    'Crossing':['crossing',GATE_LENS_LEAD+GATE_SETTLE_SECONDS,GATE_LENS_LEAD/(GATE_LENS_LEAD+GATE_SETTLE_SECONDS)],
    'Looking back':['wake',3,.63],
};
export const paths={},pathSeconds={},captures={},moments={};
const labels={pass:'Full gate passage',aft:'Rear view through the gate',side:'Side view of the ring',
    right:'Right side',up:'Looking up',down:'Looking down',oblique:'Oblique view',quarter:'Rear quarter',banked:'Banked view'};
for(const name of gateViews){
    paths[labels[name]]=[name,name];pathSeconds[labels[name]]=passSeconds;
}
paths['Side approach']=['approach','approach'];pathSeconds['Side approach']=sideApproach+4;
for(const face of ['front','back'])for(const [degrees,distance] of [[0,700],[30,700],[55,600],[75,500],[75,250],[88,900]]){
    const name=face+'-'+degrees+'-'+distance;
    outside[name]={angle:degrees*Math.PI/180,distance,sign:face==='front'?1:-1};
    phases['Outside · '+face+' '+degrees+'° · '+distance]=[name,5,.5];
}
paths['Full hyperdrive']=['drive','drive'];pathSeconds['Full hyperdrive']=4.98;
for(const [label,[name,seconds,fraction]] of Object.entries(phases)){
    paths[label]=[name,name];pathSeconds[label]=seconds;captures[label]=name;moments[name]=fraction;
}

export const gateRoutes=Object.values(LOCATIONS).filter(p=>p.kind==='jump-point'&&!p.discoveryRouteId)
    .map(p=>[p.id,LOCATIONS[p.destinationLocationId].shortName.replace(/^TO /,'')+' → '+p.shortName.replace(/^TO /,''),p.destinationLocationId]);
export const drivePhases=['Full hyperdrive','Spool','Engage','Travel','Drop','Interrupt'];

// Only move the review camera. No career, route discovery or traffic changes.
export async function makeCamera(rt) {
    const r=rt.renderer, p=rt.save.player;
    rt.ui.setCockpitShip(p.shipId);
    await rt.ui.cockpitArtwork?.ready;
    rt.ui.cockpitArtwork?.invalidate();
    const axis=new Vector3(), position=new Vector3(), q=new Quaternion(), tangent=new Vector3();
    let gate,exit,jump;
    rt.deploymentRemaining=0;rt.deploymentDropUntil=0;
    return (phase,_to,f=0,seconds=0,route='verge-meridian-point',speed=1)=>{
        if(gate?.id!==route){
            gate=LOCATIONS[route];exit=LOCATIONS[gate.destinationLocationId];
            jump={entrySign:1,fromLocationId:gate.id,toLocationId:exit.id,fromSystemId:gate.systemId,toSystemId:exit.systemId};
            r.gateSkies?.prepare(gate);
        }
        const view=views[phase], fixed=outside[phase], turning=phase==='approach';
        if(fixed)phase='armed';
        // 6 s from arming to the plane at constant speed. Live flight
        // controls that interval, only the last 0.3 s is on a fixed clock.
        let time=turning?seconds-sideApproach:view?seconds-approachSeconds:phase==='crossing'?f*(GATE_LENS_LEAD+GATE_SETTLE_SECONDS)-GATE_LENS_LEAD:
            phase==='entry'?(f-1)*approachSeconds:undefined;
        if(Math.abs(time)<1e-8)time=0;
        if(Math.abs(time-GATE_SETTLE_SECONDS)<1e-8)time=GATE_SETTLE_SECONDS;
        if(time!==undefined)phase=time<0?'entry':time<GATE_SETTLE_SECONDS?'crossing':'clear';
        if(phase==='drive'){
            if(seconds<2){phase='wind-up';f=seconds/2;}
            else if(seconds<2.38){phase='engage';f=(seconds-2)/.38;}
            else if(seconds<4.38){phase='travel';f=(seconds-2.38)/2;}
            else {phase='drop';f=(seconds-4.38)/.6;}
        }
        const travel=phase==='travel'||phase==='engage';
        const crossing=phase==='crossing';
        const far=phase==='wake'||time>=0;
        const point=far?exit:gate;
        const age=phase==='engage'?.38*f:phase==='travel'?.38+2*f:0;
        const velocity=gate.radius*GATE_APERTURE/insideSeconds;
        const range=phase==='wind-up'?119500:travel?119500-50000*age:phase==='unarmed'?1700-690*f:
            phase==='armed'?950-440*f:phase==='wake'?100+720*f:phase==='interrupt'?24000:
            time!==undefined?-time*velocity:500;
        const start=phase==='wake'?exit:gate;
        axis.fromArray(start.position).normalize();
        position.fromArray(start.position);
        q.setFromUnitVectors(nose,axis);
        if(fixed){
            tangent.set(0,1,0).cross(axis).normalize();
            axis.multiplyScalar(fixed.sign*Math.cos(fixed.angle)).addScaledVector(tangent,-Math.sin(fixed.angle));
            position.addScaledVector(axis,-fixed.distance);
            q.setFromUnitVectors(nose,axis);
        }else if(turning && time < -insideSeconds){
            // Start 69° off axis. Follow the centre with the nose while
            // rounding the pylons, joining the straight run at sphere entry.
            const s=(-time-insideSeconds)/turnSeconds;
            const lateral=850*s*s*(2-s), depth=velocity*(insideSeconds+1-(1-s)**6);
            tangent.set(1,0,0).applyQuaternion(q);
            position.addScaledVector(axis,-depth).addScaledVector(tangent,lateral);
            q.multiply(look(Math.atan2(lateral,depth)));
            axis.multiplyScalar((1-s)**5).addScaledVector(tangent,-850*s*(4-3*s)/(turnSeconds*velocity));
        }else position.addScaledVector(axis,-range);
        if(view)q.multiply(view);
        position.toArray(p.position);q.toArray(p.rotation);
        axis.multiplyScalar(time!==undefined?velocity:0).toArray(p.velocity);
        if(time>=0)transferGatePose(p,gate,exit,jump.entrySign);
        if(r.systemId!==point.systemId){
            p.systemId=point.systemId;r.setSystem(p.systemId);rt.updateActiveInstance(true);
        }
        p.navTargetId=p.currentTargetId=far?DEFAULT_DOCK_LOCATION_BY_SYSTEM[exit.systemId]??exit.id:gate.id;
        rt.armedJumpPointId=['drop','armed','entry'].includes(phase)?gate.id:null;
        if(r.armedJumpPointId!==rt.armedJumpPointId)r.setArmedJumpPoint(rt.armedJumpPointId);
        rt.galaxyJump=crossing?jump:null;
        rt.save.world.arrivalGateId=far?exit.id:undefined;
        rt.hyperdriveFx=travel?'active':phase==='wind-up'?'spooling':phase==='drop'||phase==='interrupt'?phase:crossing?'gate':'none';
        rt.autopilot=travel||phase==='wind-up'||crossing;
        const now=rt.save.world.time;
        rt.hyperdriveSpoolStartedAt=now-f*2;
        rt.hyperdriveFxUntil=now+(crossing?GATE_SETTLE_SECONDS-time:(phase==='interrupt'?1.1:.6)*(1-f));
        r.hyperdriveFxState=rt.hyperdriveFx;
        r.hyperdriveFxPhase=travel?age:phase==='drop'?.6*f:phase==='interrupt'?1.1*f:seconds;
        // The review seeks either way with dt=0. Integrate the speed envelope
        // analytically so the field also matches across phase boundaries.
        const snap=Math.min(1,age/.115);
        const drift=phase==='wind-up'?.26*f**3/3:.26/3+(travel?
            .13*age+.87*(.115*(snap**3-.5*snap**4)+Math.max(0,age-.115)):
            2.38-.87*.115/2+(phase==='interrupt'?1.1*(1-(1-f)**4)/4:.2*(1-(1-f)**3)));
        r.warpStreaks.userData.speed=speed;
        r.warpStreaks.material.uniforms.flow.value.x=(drift*speed*.79*(r.reducedHyperdriveMotion?.22:1))%1;
        r.warpStreaks.quaternion.copy(q);
        r.skyTime=seconds;
        r.gateEnteredAt=time>=-insideSeconds?seconds-time-insideSeconds:undefined;
        for(const v of r.jumpPointVisuals){
            if(v.id===gate.id || v.id===exit.id)v.spinner.rotation.z=seconds*.24+Math.min(seconds,approachSeconds)*1.51;
        }
        r.camera.fov=travel?74:70;r.camera.updateProjectionMatrix();
        rt.simAccumulator=0;rt.snapshotInterpolationState();rt.lastHudUpdate=-Infinity;
        rt.ui.updateCockpitKit(0);
        rt.syncRender(0,performance.now());
    };
}

// Matched camera and world for the desktop and phone probes. Hold the
// simulation at one phase while the lens clock and render cadence run.
export async function stageTransit(rt,scene){
    const baseline=scene.endsWith('base'),name=scene.replace(/base$/,'');
    const phase={hyperdrive:'travel',gatecrossing:'crossing',gateidle:'unarmed',gateapproach:'armed',gateentry:'entry'}[name];
    const camera=await makeCamera(rt);
    camera(phase,phase,moments[phase],1);
    const r=rt.renderer, skies=r.gateSkies;
    const jump=rt.galaxyJump, state=rt.hyperdriveFxState();
    rt.galaxyJump=null;rt.autopilot=false;rt.hyperdriveFx='none';
    rt.updateSimulation=dt=>{rt.save.world.time+=dt;r.updateWorld(dt);};
    const set=r.setHyperdriveFx.bind(r);
    const age=r.hyperdriveFxPhase,offset=r.warpStreaks.material.uniforms.flow.value.x;
    const toggle=enabled=>{
        r.gateSkies=enabled?skies:undefined;
        // Switching the effect back on must not restart the engagement
        // flash or collapse the column to its first points at dt=0.
        if(enabled){
            r.hyperdriveFxState=state.fx;r.hyperdriveFxPhase=age;
            r.warpStreaks.material.uniforms.flow.value.x=offset;
        }else{
            r.insideWormhole=false;
            for(const v of r.jumpPointVisuals)v.portal.visible=false;
        }
        r.setHyperdriveFx=(_state,_progress,dt)=>enabled?set(state.fx,state.progress,dt,jump,rt.save.world.arrivalGateId,rt.save.player.velocity):set('none',0,dt);
    };
    toggle(!baseline);
    rt.syncRender(0,performance.now());
    return toggle;
}
