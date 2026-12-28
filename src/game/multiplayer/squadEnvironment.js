// The worker owns collisions, damage and random choices. The cockpits only
// need the start of the field clock and changes to non-deterministic hazards.
import { LOCATIONS } from '../data.js';
import { advanceAsteroids, advanceDebris, advancePaleRocks } from '../fieldMotion.js';
import { CRUCIBLE } from '../locations/crucibleLayout.js';
import { poseMine } from '../locations/crucibleFlight.js';
import { DRYDOCK } from '../locations/drydockLayout.js';
import { advanceDock, createDockState } from '../locations/drydock.js';
import { FIELD } from '../locations/minefieldLayout.js';
import { poseMinefield, syncMineLight } from '../locations/minefield.js';
import { DECK, cells, setCurtain } from '../locations/thunderheadLayout.js';
import { newWeather, deckDensity } from '../locations/thunderheadWeather.js';
import { veilChargeRate } from '../locations/veil.js';
import { MATCH_STEP } from './matchTiming.js';

const sharedFields=new Set(['shardbelt','mourning-line','pale-rings',CRUCIBLE,DRYDOCK,DECK,FIELD]);
export const fieldSounds=new Set(['mineKlaxon','deck-crackle','deck-thunder','veil-charge','veil-discharge','ward-mine-alert']);

export function advanceSquadField(s,dt){
    const {squad,activeInstanceId:id}=s;
    // GameSession calls updateWorld only after the actual deployment ends.
    if(squad.fieldStart==null){
        squad.fieldStart=s.tick-1;
        squad.fixedField=sharedFields.has(id);
    }
    if(id==='shardbelt')advanceAsteroids(squad.rocks??=s.asteroids.filter(n=>n.moving),dt);
    if(id==='mourning-line')advanceDebris(squad.debris??=s.graveyard.filter(n=>n.moving),dt);
    if(id==='pale-rings')advancePaleRocks(squad.pale??=s.regionalFields.get(id).filter(n=>n.moving),dt);
}

function chargeAt(anchor,now){
    return Math.min(1,anchor.charge+anchor.rate*Math.max(0,now-anchor.at));
}
function veilAnchors(s){
    const now=s.save.world.time;
    const anchors=s.squad.veil??=[];
    for(const [i,state] of s.veilSheets.entries()){
        const {charge,warningUntil,flashUntil,linked,source,hit}=state;
        const rate=warningUntil||now<state.coolUntil?0:veilChargeRate(state.occupants);
        const old=anchors[i];
        // Re-anchor on a gun hit, a change in occupants or a phase boundary.
        // Steady charging costs no network updates.
        if(old&&old.rate===rate&&old.warningUntil===warningUntil&&old.flashUntil===flashUntil&&Math.abs(chargeAt(old,now)-charge)<1e-8)continue;
        anchors[i]={charge,rate,at:now,warningUntil,flashUntil,linked};
        if(linked)Object.assign(anchors[i],{source:[...source],hit:[...hit]});
    }
    return anchors.slice();
}

// The first actor is always the lead pilot, even while knocked out. Its
// ordered definition survives dropped poses and is sent in full on wake.
export function writeSquadField(s,lead){
    if(s.squad.fieldStart!=null)lead.fieldStart=s.squad.fieldStart;
    if(s.deckWeather)lead.storm=s.deckWeather.cells.map(cell=>{
        const target=cell.target===s.save.player?'host':s.pilotId(cell.target?.id);
        return [Number.isFinite(cell.due)?cell.due:0,cell.flashUntil,target??null,...cell.spot];
    });
    if(s.veilSheets)lead.veil=veilAnchors(s);
    if(s.minefield){
        const spent=lead.spentMines=new Array(Math.ceil(s.minefield.mines.length/32)).fill(0);
        const armed=lead.armedMines=[];
        for(const m of s.minefield.mines){
            if(m.spent)spent[m.index>>>5]|=1<<(m.index&31);
            else if(m.deadline)armed.push(m.index,m.deadline);
        }
    }
}

function poseStorm({session:s,me,shipsById},storm,elapsed){
    const w=s.deckWeather??=newWeather(),player=s.save.player;
    w.elapsed=elapsed;
    for(let i=0;i<cells.length;i++){
        const cell=w.cells[i], [due,flashUntil,target,x,y,z]=storm[i];
        setCurtain(cells[i],elapsed,cell.centre);
        cell.due=due||Infinity;
        cell.flashUntil=flashUntil;
        cell.target=target===me.id?player:shipsById.get(target);
        cell.spot[0]=x;cell.spot[1]=y;cell.spot[2]=z;
    }
    w.blackouts.set(player,me.blackout??0);
    w.blackouts.set(player.position,me.blackout??0);
    s.renderer.thunderhead?.setWeather(w,deckDensity(player.position,w));
}

export class SquadEnvironment {
    steps=0;
    elapsed=0;
    advance(s,{actors,tick}){
        const start=actors[0].fieldStart;
        const steps=start==null?0:tick-start;
        const gap=steps-this.steps;
        if(gap>0){
            // Preserve the host clock's rounding and each rock's wrap step.
            for(let i=0;i<gap;i++)this.elapsed+=MATCH_STEP;
            s.renderer.updateWorld(MATCH_STEP,gap);
            this.steps=steps;
        }
        s.save.world.time=this.elapsed;
    }
    pose(flight,{actors}){
        if(!this.steps)return;
        const {session:s}=flight,lead=actors[0],now=this.elapsed;
        if(s.crucible){
            poseMine(s.crucible,now);
            s.renderer.crucibleView?.update(now);
        }
        if(s.activeInstanceId===DRYDOCK){
            const dock=s.drydock??=createDockState(LOCATIONS[DRYDOCK].position);
            advanceDock(s,now-dock.time);
        }
        if(lead.storm)poseStorm(flight,lead.storm,now);
        if(lead.veil){
            const sheets=s.veilSheets??=[];
            for(const [i,anchor] of lead.veil.entries()){
                const local=sheets[i]??={};
                Object.assign(local,anchor);
                local.charge=chargeAt(anchor,now);
            }
        }
        if(s.minefield&&lead.spentMines){
            let slot=0;
            const armed=lead.armedMines;
            for(const m of s.minefield.mines){
                const spent=!!(lead.spentMines[m.index>>>5]&(1<<(m.index&31)));
                let deadline=0;
                if(armed[slot]===m.index){
                    deadline=armed[slot+1];
                    slot+=2;
                }
                syncMineLight(s,m,spent,deadline);
            }
            poseMinefield(s);
        }
    }
    sound({session:s,matchTick},e){
        if(e.type==='field-sound'){
            if(fieldSounds.has(e.sound)&&matchTick-e.tick<30)s.playWorldSound(e.sound,e.intensity,...e.point);
            return;
        }
        if(e.fieldTime!=null){
            if(this.elapsed-e.fieldTime>.5)return;
            const [x,y,z]=LOCATIONS[FIELD].position;
            s.renderer.minefieldArt?.blast(e.point[0]-x,e.point[1]-y,e.point[2]-z,e.fieldTime);
        }
        s.renderer.spawnFlakBurst?.(e.point);
        s.playWorldSound?.(e.sound??'flak-burst',1,...e.point);
    }
}
