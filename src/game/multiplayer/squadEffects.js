// The worker owns collisions. Reuse the same 60 Hz breakup motion in the
// view, sending only births, retirements and deviations (rams and terrain).
import { Quaternion, Vector3 } from 'three';
import { cutPilotRadio } from '../combatRadio.js';
import { advanceCover, spawnCover, queueCapitalSections, advanceCapitalSections } from '../wreckCover.js';
import { capitalCollisionVariant } from '../shipCollision.js';
import { GLB_SHIP_CONFIG } from '../shipModels.js';
import { capitalHull } from '../capitalHulls.js';

const origin=new Vector3(),point=new Vector3(),aim=new Vector3(),turn=new Quaternion();
const local=(p,ship)=>point.copy(p).sub(origin.fromArray(ship.position)).applyQuaternion(turn.fromArray(ship.rotation).invert());
const step=1/60;

function copyPose(to,b){
    to.position.copy(b.position);
    to.rotation.copy(b.rotation);
    to.velocity.copy(b.velocity);
    to.angularVelocity.copy(b.angularVelocity);
    to.age=b.age;
}
function pose(b,i){
    const row=[i,Math.round(b.age*60)];
    b.position.toArray(row,2);
    b.rotation.toArray(row,5);
    b.velocity.toArray(row,9);
    b.angularVelocity.toArray(row,12);
    return row;
}
function restore(b,row){
    b.age=row[1]/60;
    b.position.fromArray(row,2);
    b.rotation.fromArray(row,5);
    b.velocity.fromArray(row,9);
    b.angularVelocity.fromArray(row,12);
    b.prevPosition.copy(b.position);
    b.prevRotation.copy(b.rotation);
}
function advance(group,tick){
    // Bound work after a hidden tab resumes. By ten seconds all release
    // ramps have ended and the pieces coast at their terminal drift speed.
    const end=Math.min(tick,group.tick+600);
    while(group.tick<end){
        advanceCover(group,step,0);
        group.tick++;
    }
    if(group.tick<tick){
        advanceCover(group,(tick-group.tick)*step,0);
        group.tick=tick;
    }
}
function shadow(b){
    return {position:b.position.clone(),rotation:b.rotation.clone(),velocity:b.velocity.clone(),angularVelocity:b.angularVelocity.clone(),age:0,
        prevPosition:new Vector3(),prevRotation:new Quaternion(),box:{},hold:b.hold,ramp:b.ramp,blast:b.blast,spin:b.spin};
}

export function squadCapitalState(a,ship,tick){
    if(ship.launchOwner){
        a.launchOwner=ship.launchOwner;
        a.carrierLaunch=!!ship.carrierLaunch;
    }
    if(!ship.capitalClass)return;
    a.damageMask=ship.missingPods??0;
    // A rotating Tacita dish and charging lance have constant rates. Only
    // change their definitions when the rotor stops or the charge resets.
    if(ship.rotorAngle!=null)a.dishPhase=Math.round((ship.rotorAngle-(ship.capitalMountHull[0]>0?tick*Math.PI/360:0))*10000)/10000;
    if(ship.lanceCoils!=null)a.lanceCoils=ship.lanceCoils;
}

// Renderer callbacks capture only the local sockets and current aim, never
// a live scratch vector, model, collision mesh or simulation object graph.
export function squadEffectHooks(session,scaleFor){
    const wrecks=[],guns=new Map(),charges=new Map(),rockets=new WeakMap();
    let nextGun=0;
    session.squad.writeEffects=(waking,events)=>{
        const tick=session.tick;
        if(waking)events.push({type:'field-reset',ids:wrecks.filter(w=>w.sections.some(b=>!b.retired)).map(w=>w.ship.id)});
        for(let i=wrecks.length-1;i>=0;i--){
            const w=wrecks[i],fresh=w.tick===undefined;
            // Both sides generate the same seeded fragments and release
            // impulse. Send only the age and any contacts since that cut.
            const age=fresh?Math.round((w.sections[0]?.age??0)*60):undefined;
            if(fresh)w.tick=tick-age;
            advance(w,tick);
            let rows,live=0;
            for(let j=0;j<w.sections.length;j++){
                const b=w.sections[j],expected=w.coverSections[j];
                if(b.retired){
                    if(!expected.retired||waking){expected.retired=true;(rows??=[]).push([j]);}
                    continue;
                }
                live++;
                if(!fresh&&waking||b.position.distanceToSquared(expected.position)>.0004||
                    b.velocity.distanceToSquared(expected.velocity)>.0004||b.angularVelocity.distanceToSquared(expected.angularVelocity)>.000001){
                    (rows??=[]).push(pose(b,j));
                    copyPose(expected,b);
                }
            }
            if(fresh||rows&&(!waking||live))events.push({type:'wreck',id:w.ship.id,tick,age,rows,spawn:fresh||waking?w.ship:undefined});
            if(!live)wrecks.splice(i,1);
        }
        let defs,dirs,glows,off;
        for(const [key,g] of guns){
            if(g.tick<tick-3){guns.delete(key);(off??=[]).push(g.ref);continue;}
            if(waking||!g.sent){
                g.ref??=++nextGun;
                (defs??=[]).push([g.ref,g.def]);
                g.sent=true;
                g.last=undefined;
            }
            if(!g.direction||tick<g.next&&g.last)continue;
            g.next=tick+9;
            if(g.last&&g.last.distanceToSquared(g.direction)<.0025)continue;
            (g.last??=new Vector3()).copy(g.direction);
            (dirs??=[]).push([g.ref,Math.round(100*g.direction.x),Math.round(100*g.direction.y),Math.round(100*g.direction.z)]);
        }
        for(const [key,c] of charges){
            if(c.tick<tick-2){charges.delete(key);(off??=[]).push(':'+key);continue;}
            if(!waking&&tick<c.next)continue;
            c.next=tick+6;
            (glows??=[]).push([key,c.id,c.point.toArray().map(n=>Math.round(n*100)),Math.round(c.amount*100),c.color,c.attach]);
        }
        if(defs||dirs||glows||off)events.push({type:'hardware',defs,dirs,glows,off});
        for(const p of session.projectiles){
            if(!p.flakVolley||p.life<=0||!waking&&rockets.get(p)===p.flightTime)continue;
            rockets.set(p,p.flightTime);
            events.push({type:'rocket',id:p.id,salvo:p.salvo,time:p.flightTime,intercept:p.flakVolley.interceptTime,cue:p.flakVolley.cueAt});
        }
    };
    return {
        spawnShipWreck(ship,variant,scale,sections){
            const data={id:ship.id,variant,scale,faction:ship.faction,role:ship.role,livery:ship.livery,hullScale:scaleFor(variant),position:[...ship.position],velocity:[...ship.velocity],rotation:[...ship.rotation],
                pieces:sections.length,rolling:!!sections[0]?.angularVelocity.lengthSq(),
                capitalClass:ship.capitalClass,capitalMountHull:ship.capitalMountHull?.slice(),missingPods:ship.missingPods};
            wrecks.push({arena:true,ship:data,sections,coverSections:sections.map(shadow)});
        },
        showTurret(key,p,d,size,kind,q,side,pedestal,scale,axis,ship,index){
            if(!ship?.capitalClass)return;
            let g=guns.get(key);
            if(!g||!g.direction){
                g={ref:g?.ref,def:[key,ship.id,index??Number(key.slice(key.lastIndexOf('-')+1)),local(p,ship).toArray(),size,kind,side,pedestal,scale,axis],direction:new Vector3()};
                guns.set(key,g);
            }
            g.tick=session.tick;
            g.direction.copy(d).applyQuaternion(turn.copy(q).invert());
        },
        showDisabledCapitalMount(key,p,q,ship,index){
            let g=guns.get(key);
            if(!g||g.direction){
                g={ref:g?.ref,def:[key,ship.id,index,local(p,ship).toArray()]};
                guns.set(key,g);
            }
            g.tick=session.tick;
        },
        showCapitalCharge(key,p,amount,ship,color=0xffb34d,attach=true){
            let c=charges.get(key);
            if(!c){c={id:ship.id,point:new Vector3(),attach};charges.set(key,c);}
            c.tick=session.tick;c.amount=amount;c.color=color;
            c.point.copy(attach?local(p,ship):p);
        }
    };
}

// A late ordered breakup can follow the snapshot that removed the ship.
// Recreate its painted source just long enough to cut the same detailed hull.
function renderWreck(renderer,ship,active){
    const {variant}=ship;
    let source=renderer.shipMeshes?.get(ship.id),temporary;
    const model=renderer.glbShipModels?.get(variant);
    const start=renderer.effects?.length??0;
    if(!source?.userData.glb&&model){
        temporary=source=renderer.createGlbShipMesh(ship,model,GLB_SHIP_CONFIG[variant],variant);
        source.scale.setScalar(source.userData.baseScale);
        source.position.fromArray(ship.position);
        source.quaternion.fromArray(ship.rotation);
        source.updateMatrixWorld(true);
    }
    try{
        renderer.spawnShipWreck(ship,variant,ship.scale,active,source??null);
        // Keep the released solid sections on wake, not a second cloud of
        // shrapnel and cosmetic fragments at the original kill position.
        if(active[0]?.age>1)for(let i=start;i<renderer.effects?.length;i++){
            const effect=renderer.effects[i];
            effect.life=0;
            effect.object.visible=false;
        }
    }finally{
        if(temporary)renderer.disposeGlbShip(temporary);
    }
}

export class SquadEffects {
    wrecks=new Map();
    guns=new Map();
    glows=new Map();
    rockets=new Map();
    volleys=new Map();
    warm={sectionJobs:[]};

    receive(flight,e){
        switch(e.type){
            case 'field-reset':
                for(const [id,w] of this.wrecks)if(!e.ids.includes(id)){
                    for(const b of w.coverSections)b.retired=true;
                    this.wrecks.delete(id);
                }
                this.guns.clear();this.glows.clear();this.rockets.clear();
                break;
            case 'wreck':this.wreck(flight.session,e);break;
            case 'hardware':
                for(const key of e.off??[]){
                    if(typeof key==='string')this.glows.delete(key.slice(1));
                    else this.guns.delete(key);
                }
                for(const [id,def] of e.defs??[])this.guns.set(id,{def,direction:new Vector3()});
                for(const row of e.dirs??[])this.guns.get(row[0])?.direction.fromArray(row,1).normalize();
                for(const row of e.glows??[])this.glows.set(row[0],row);
                break;
            case 'rocket':{
                let volley=this.volleys.get(e.salvo);
                if(!volley){
                    volley={interceptTime:e.intercept,cueAt:e.cue};
                    this.volleys.set(e.salvo,volley);
                    if(this.volleys.size>32)this.volleys.delete(this.volleys.keys().next().value);
                }
                const data={volley,time:e.time};
                this.rockets.set(e.id,data);
                if(this.rockets.size>128)this.rockets.delete(this.rockets.keys().next().value);
                const p=flight.projectiles.get(e.id);
                if(p){p.flightTime=data.time;p.flakVolley=volley;}
                break;
            }
        }
    }

    wreck(session,e){
        if(!Number.isSafeInteger(e.tick)||e.tick<0)return;
        let w=this.wrecks.get(e.id);
        const fresh=!w,ship=e.spawn;
        if(fresh){
            if(!ship)return;
            cutPilotRadio(session.ui,ship.id);
            if(ship.missingPods)ship.collisionVariant=capitalCollisionVariant(ship.variant,ship.missingPods);
            w={arena:true,tick:e.tick,save:session.save,sectionJobs:this.warm.sectionJobs};
            const bodies=spawnCover(w,ship,ship.variant,ship.hullScale,ship.rolling?'breakup':undefined);
            w.coverSections=bodies;
            for(let i=0;i<bodies.length;i++)bodies[i].retired=e.age==null||i>=ship.pieces;
            if(e.age>0&&Number.isSafeInteger(e.age)){w.tick-=e.age;advance(w,e.tick);}
            this.wrecks.set(e.id,w);
        }
        if(ship)w.tick=e.tick;
        else advance(w,e.tick);
        for(const row of e.rows??[]){
            const b=w.coverSections[row[0]];
            if(!b)continue;
            b.retired=row.length===1;
            if(!b.retired){
                restore(b,row);
                // Reliable collision corrections can lag the motion channel.
                // Catch up only this section, leaving its siblings untouched.
                if(e.tick<w.tick)advance({tick:e.tick,coverSections:[b],arena:true},w.tick);
            }
        }
        const active=w.coverSections.filter(b=>!b.retired);
        if(fresh)renderWreck(session.renderer,ship,active);
        if(!active.length)this.wrecks.delete(e.id);
    }

    update(flight){
        for(const ship of flight.session.ships){
            if(!ship.capitalClass)continue;
            const mask=ship.damageMask??0;
            if(ship.missingPods!==mask){
                if(ship.missingPods!=null)for(const m of capitalHull(ship).mounts){
                    const bit=m.partBit??(m.kind==='pod'?1<<Number(m.node.slice(4)):0);
                    if(m.kind!=='emitter'&&(mask&bit)&&!(ship.missingPods&bit))flight.session.renderer.detachCargoPod?.(ship,m);
                }
                ship.missingPods=mask;
                ship.collisionVariant=capitalCollisionVariant(ship.variant,mask);
                queueCapitalSections(this.warm,ship,ship.variant,ship.scale);
            }
        }
        for(const p of flight.session.projectiles)if(p.launcherId==='flak'){
            const data=this.rockets.get(p.id);
            p.flightTime=data?.time??p.life;
            p.flakVolley=data?.volley;
        }
    }

    sample(flight,tick){
        if(this.warm.sectionJobs.length)advanceCapitalSections(this.warm);
        for(const w of this.wrecks.values())advance(w,Math.floor(tick));
        const renderer=flight.session.renderer;
        for(const ship of flight.session.ships)if(ship.capitalClass){
            if(ship.dishPhase!=null){
                ship.prevRotorAngle=ship.rotorAngle=ship.dishPhase+(ship.capitalMountHull[0]>0?tick*Math.PI/360:0);
            }
            if(ship.variant==='siege')ship.lanceGlow=ship.capitalAttack==='CHARGING'?Math.min(1,Math.max(0,1-(ship.chargeTick-tick)/180))||0:0;
        }
        for(const g of this.guns.values()){
            const d=g.def,ship=flight.shipsById.get(d[1]);
            if(!ship||!capitalHull(ship)?.mounts[d[2]])continue;
            turn.fromArray(ship.rotation);
            point.fromArray(d[3]).applyQuaternion(turn).add(origin.fromArray(ship.position));
            if(d.length===4)renderer.showDisabledCapitalMount(d[0],point,turn,ship,d[2]);
            else renderer.showTurret(d[0],point,aim.copy(g.direction).applyQuaternion(turn),d[4],d[5],turn,d[6],d[7],d[8],d[9],ship,d[2]);
        }
        for(const d of this.glows.values()){
            const ship=flight.shipsById.get(d[1]);
            if(!ship)continue;
            point.fromArray(d[2]).multiplyScalar(.01);
            if(d[5])point.applyQuaternion(turn.fromArray(ship.rotation)).add(origin.fromArray(ship.position));
            renderer.showCapitalCharge(d[0],point,d[3]/100,ship,d[4],d[5]);
        }
    }
}
