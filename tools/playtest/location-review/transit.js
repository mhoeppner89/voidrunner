import {Vector3,Quaternion} from 'three';
import {gateExitDistance,GATE_SWAP_SECONDS,GATE_TUNNEL_SECONDS,GATE_TRANSIT_SECONDS} from '/src/game/jumpArrival.js';
import {LOCATIONS} from '/src/game/data.js';

const gate=LOCATIONS['verge-meridian-point'], exit=LOCATIONS[gate.destinationLocationId];
const nose=new Vector3(0,0,-1);
const phases={
    'Wind-up':['wind-up',2,.76], 'Engage':['engage',.38,.42], 'Travel':['travel',2,.57],
    'Drop':['drop',.6,.48], 'Unarmed gate':['unarmed',4,.68], 'Armed gate':['armed',5,.44],
    'Entering the sphere':['entry',6,.72], 'Crossing':['crossing',2.4,.51],
    'Emergence':['emergence',1.1,.14], 'Looking back':['wake',3,.63],
};
const flyThrough='Full gate passage';
export const paths={[flyThrough]:['pass','pass']},pathSeconds={[flyThrough]:6+GATE_TRANSIT_SECONDS},captures={},moments={};
for(const [label,[name,seconds,fraction]] of Object.entries(phases)){
    paths[label]=[name,name];pathSeconds[label]=seconds;captures[label]=name;moments[name]=fraction;
}

// Only move the review camera. No career, route discovery or traffic changes.
export async function makeCamera(rt) {
    const r=rt.renderer, p=rt.save.player;
    rt.ui.setCockpitShip(p.shipId);
    await rt.ui.cockpitArtwork?.ready;
    rt.ui.cockpitArtwork?.invalidate();
    const axis=new Vector3(), position=new Vector3(), q=new Quaternion();
    const jump={swapAt:GATE_SWAP_SECONDS,fromLocationId:gate.id,toLocationId:exit.id,fromSystemId:gate.systemId,toSystemId:exit.systemId};
    rt.deploymentRemaining=0;rt.deploymentDropUntil=0;
    r.gateSkies?.prepare(gate);
    return (phase,_to,f=0,seconds=0)=>{
        if(phase==='pass'){
            if(seconds<6){phase='entry';f=seconds/6;}
            else if(seconds<6+GATE_TUNNEL_SECONDS){phase='crossing';f=(seconds-6)/GATE_TUNNEL_SECONDS;}
            else {phase='emergence';f=(seconds-6-GATE_TUNNEL_SECONDS)/(GATE_TRANSIT_SECONDS-GATE_TUNNEL_SECONDS);}
        }
        const travel=phase==='travel'||phase==='engage';
        const tunnel=phase==='crossing'||phase==='emergence';
        const time=phase==='emergence'?GATE_TUNNEL_SECONDS+(GATE_TRANSIT_SECONDS-GATE_TUNNEL_SECONDS)*f:GATE_TUNNEL_SECONDS*f;
        const far=phase==='wake'||(tunnel&&time>=GATE_SWAP_SECONDS);
        const point=far?exit:gate;
        if(r.systemId!==point.systemId){
            p.systemId=point.systemId;r.setSystem(p.systemId);rt.updateActiveInstance(true);
        }
        let range=phase==='wind-up'?100500:travel?100500-96000*f:phase==='unarmed'?1700-690*f:
            phase==='armed'?950-440*f:phase==='entry'?500*(1-f):phase==='wake'?390+440*f:500;
        if(tunnel)range=far?gateExitDistance(time):0;
        axis.fromArray(point.position).normalize();
        position.fromArray(point.position).addScaledVector(axis,-range);
        if(far&&phase!=='wake')axis.negate();
        q.setFromUnitVectors(nose,axis);
        p.position=position.toArray();p.rotation=q.toArray();p.velocity.fill(0);
        p.navTargetId=p.currentTargetId=far?'meridian-prime':gate.id;
        rt.armedJumpPointId=['drop','armed','entry'].includes(phase)?gate.id:null;
        if(r.armedJumpPointId!==rt.armedJumpPointId)r.setArmedJumpPoint(rt.armedJumpPointId);
        rt.galaxyJump=tunnel?jump:null;
        rt.save.world.arrivalGateId=far?exit.id:undefined;
        rt.hyperdriveFx=travel?'active':phase==='wind-up'?'spooling':phase==='drop'?'drop':tunnel?'gate':'none';
        rt.autopilot=travel||phase==='wind-up'||tunnel;
        const now=rt.save.world.time;
        rt.hyperdriveSpoolStartedAt=now-f*2;
        rt.hyperdriveFxUntil=now+(tunnel?GATE_TRANSIT_SECONDS-time:.6*(1-f));
        r.hyperdriveFxState=rt.hyperdriveFx;
        r.hyperdriveFxPhase=phase==='engage'?.38*f:phase==='travel'?.38+2*f:seconds;
        r.skyTime=seconds;
        for(const v of r.jumpPointVisuals)v.spinner.rotation.z=seconds*(rt.armedJumpPointId===v.id?1.75:.24);
        r.camera.fov=travel?74:70;r.camera.updateProjectionMatrix();
        rt.simAccumulator=0;rt.snapshotInterpolationState();rt.lastHudUpdate=-Infinity;
        // The review stops the flight loop, including its normal layout pass.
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
    const toggle=enabled=>{
        r.gateSkies=enabled?skies:undefined;
        if(!enabled){
            r.gateTunnel.visible=false;r.insideWormhole=false;
            for(const v of r.jumpPointVisuals)v.portal.visible=false;
        }
        r.setHyperdriveFx=(_state,_progress,dt)=>enabled?set(state.fx,state.progress,dt,jump):set('none',0,dt);
    };
    toggle(!baseline);
    rt.syncRender(0,performance.now());
    return toggle;
}
