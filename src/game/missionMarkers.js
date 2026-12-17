// Known coordinates are independent of sensor contacts. Never put a hostile
// ship here: its contract or chapter supplies the site, and only the normal
// sensor path can promote the ship itself to a target.
import {missionTargetId} from './missions.js';
import {storyDestination,KEY,SCRIP} from './storyCampaign.js';
import {PICKET_LOCKER} from './locations/minefieldSalvage.js';
import {distressLabel,distressText} from './distressData.js';
import {getTutorialQuest,isTutorialActive} from './tutorialCampaign.js';
import {t} from './i18n.js';

export function missionShip(s,ship){
    if(ship.hostile || ship.hull<=0 || ship.derelict || ship.jumpPursuit || ship.arenaJumped)return false;
    return ship.arenaFriendlyObjective || ship.storyWing || ship.tutorialCompanion ||
        (ship.distressNeutral && ship.distressEventId && ship.distressEventId===s.save.world.distress?.active?.id);
}

export function missionPickup(pickup){
    return pickup.distressSurvivor || pickup.tutorialLoot || pickup.tutorialCargo;
}

export function missionWreck(s,id){
    const w=s.save.world.combatWrecks?.[id];
    if(!w?.contents.length || w.systemId!==s.save.player.systemId)return false;
    return w.distressEventId && w.distressEventId===s.save.world.distress?.active?.id ||
        w.explorationId==='finale' || id===getTutorialQuest(s.save)?.flags.tutorialLootWreckId ||
        w.contents.some(e=>e.commodity===KEY || e.commodity===SCRIP || e.tutorialRecorder ||
            e.sourceClaimId && s.save.activeMissions.some(m=>m.id===e.sourceClaimId));
}

export function missionObjects(s){
    const goals=[];
    for(const h of s.ships)if(missionShip(s,h))
        goals.push({kind:'ship',id:h.id,name:h.name,position:h.position});
    if(s.arena)return goals;
    for(const id in s.save.world.combatWrecks)if(missionWreck(s,id)){
        const w=s.save.world.combatWrecks[id];
        const container=w.distressEventId && s.save.world.distress?.active?.variant==='jettison';
        goals.push({kind:'wreck',id,name:w.name,position:w.position,scanned:w.scanned,container});
    }
    for(const p of s.pickups)if(p.life>0 && !(p.launch?.age<0) && missionPickup(p))
        goals.push({kind:'pickup',id:p.id,name:s.pickupLabel(p),position:s.pickupStore.getPos(p.slot,s.tmpP0).toArray()});
    return goals;
}

export function missionGoals(s){
    const {save}=s, goals=missionObjects(s);
    if(s.activeRace || s.arena?.run || s.arena?.observer)return goals;
    const site=id=>{
        if(!id)return;
        const goal=s.localNavigationTarget(id);
        if(goal && !goals.some(g=>g.id===goal.id))goals.push(goal);
    };
    const tutorial=s.tutorialFieldTarget();
    if(tutorial)goals.unshift(tutorial);
    else if(isTutorialActive(save))site(s.tutorialSummary()?.destinationId);
    site(storyDestination(save));
    for(const m of save.activeMissions){
        const id=missionTargetId(save,m);
        if(m.kind==='salvage' && m.targetNodeId===PICKET_LOCKER && (m.salvaged??0)<m.quantity){
            site(PICKET_LOCKER);
            continue;
        }
        if(id===s.activeInstanceId && id){
            const mining=m.kind==='mining' && (m.mined??0)<m.quantity;
            const salvage=m.kind==='salvage' && (m.salvaged??0)<m.quantity;
            const node=mining ? s.asteroids.find(n=>n.id===m.claimNodeId && n.remaining>0)
                : salvage && s.wreckNodes.find(n=>n.id===m.targetNodeId && n.remaining>0);
            if(node){
                goals.push({kind:mining?'asteroid':'wreck',id:node.id,position:node.position,scanned:node.scanned,
                    name:mining?`Claim: ${m.claimName??node.id}`:t('Recovery: {wreck}',{wreck:m.targetName??node.name})});
                continue;
            }
        }
        site(id);
    }
    const call=save.world.distress?.active;
    if(call && call.systemId===save.player.systemId && !call.progress?.pickup)
        goals.push({kind:'waypoint',id:call.id,name:distressText(distressLabel(call)),position:call.position});
    return goals;
}

export function missionMarkers(s){
    const markers=[],p=s.save.player;
    const goals=missionGoals(s);
    // An Arena target can move beyond sensors. Keep the last confirmed
    // position, falling back to the announced entry site before first contact.
    const battle=s.runBattle, enemy=battle?.target;
    if(enemy?.hostile && enemy.id!==p.currentTargetId && battle.objectiveSite && !battle.outcome && enemy.hull>0 && !enemy.arenaJumped)
        goals.push({kind:'waypoint',id:'arena-site',name:t('MISSION OBJECTIVE'),
            position:enemy.lastSeenPosition ?? battle.objectiveSite});
    for(const goal of goals){
        if(goal.id===p.currentTargetId || markers.some(m=>m.id===goal.id))continue;
        // The call and its waiting crew often occupy exactly the same point.
        if(goal.kind==='waypoint' && goal.id===s.save.world.distress?.active?.id &&
            s.ships.some(h=>h.distressEventId===goal.id && missionShip(s,h)))continue;
        const {position}=goal;
        const screen=s.renderer.projectTargetToScreen(goal.kind,goal.id,position);
        if(!screen)continue;
        const edge=s.targetEdge(screen,true);
        const distance=Math.hypot(position[0]-p.position[0],position[1]-p.position[1],position[2]-p.position[2]);
        markers.push({id:goal.id,name:goal.container?'':t(goal.name),distance,
            x:edge?.x??screen.x,y:edge?.y??screen.y,angle:edge?.angleDeg});
    }
    return markers;
}
