import {Quaternion,Vector3} from '../../vendor/three.module.min.js';

export const COUNTERMEASURE_COOLDOWN = 30;
export const FLARE_LIFE = 3;
const fan = [[-18,9,-34],[18,9,-34],[-35,16,-10],[35,16,-10],[-20,18,30],[20,18,30]];
const flareTravel = age => (1-Math.exp(-age*.6))/.6;
// `guestShipId` is set on the flight of a Squadron Run guest (squadPilot.js).
const guidedAtPilot = (round,id='player') => round.targetId===id && round.ownerId!==id && !round.lostTrack
    && round.life>0 && (round.kind==='missile'||round.kind==='torpedo') && round.launcherId!=='flak';

// The renderer and seeker read the same six trajectories. One salvo fits in
// the pool because the dispenser takes longer to reload than the flares burn.
export class FlareSalvo {
    age = FLARE_LIFE;
    origin = new Vector3();
    drift = new Vector3();
    rotation = new Quaternion();
    starts = fan.map(()=>new Vector3());
    directions = fan.map(()=>new Vector3());
    points = fan.map(()=>new Vector3());
    fire(player) {
        this.origin.fromArray(player.position);
        this.drift.fromArray(player.velocity);
        this.rotation.fromArray(player.rotation);
        for(let i=0;i<fan.length;i++){
            this.starts[i].fromArray(fan[i]).multiplyScalar(.08);
            this.starts[i].z-=4;
            this.starts[i].applyQuaternion(this.rotation);
            this.directions[i].fromArray(fan[i]).normalize().multiplyScalar(40).applyQuaternion(this.rotation);
        }
        this.age=0;
        this.advance(0);
    }
    advance(dt) {
        this.age=Math.min(FLARE_LIFE,this.age+dt);
        const travel=flareTravel(this.age);
        for(let i=0;i<fan.length;i++)this.points[i].copy(this.origin).add(this.starts[i])
            .addScaledVector(this.drift,this.age).addScaledVector(this.directions[i],travel);
    }
    nearest(position) {
        let best=0,nearest=Infinity;
        for(let i=0;i<fan.length;i++){
            const distance=position.distanceToSquared(this.points[i]);
            if(distance<nearest){best=i;nearest=distance;}
        }
        return best;
    }
}

export function updateCountermeasures(session,dt,random=Math.random) {
    const player=session.save.player,salvo=session.flareSalvo,id=session.guestShipId;
    if(salvo?.age<FLARE_LIFE)salvo.advance(dt);
    if(player.countermeasureCooldown>0){
        player.countermeasureCooldown=Math.max(0,player.countermeasureCooldown-dt);
        if(player.countermeasureCooldown>1e-8)return;
    }
    if(!session.projectiles.length)return;
    const chance=session.playerStats().decoyChance;
    if(!chance || player.dockedAt || session.arena?.observer)return;
    const position=session.tmpP4,playerPos=session.tmpP3.fromArray(player.position);
    let triggered=false;
    for(const shot of session.projectiles){
        if(guidedAtPilot(shot,id)&&session.projStore.getPos(shot.slot,position).distanceToSquared(playerPos)<=800**2){
            triggered=true;break;
        }
    }
    if(!triggered)return;
    salvo.fire(player);
    player.countermeasureCooldown=COUNTERMEASURE_COOLDOWN;
    for(const shot of session.projectiles){
        if(!guidedAtPilot(shot,id)||session.projStore.getPos(shot.slot,position).distanceToSquared(playerPos)>1200**2)continue;
        if(random()*100>=chance)continue;
        shot.targetId=undefined;
        shot.flareIndex=salvo.nearest(position);
        if(id)shot.flares=salvo;
    }
    session.renderer.showFlareSalvo?.(salvo);
    session.audio?.playCockpit?.('flare-dispense');
}
