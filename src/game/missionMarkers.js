// Known coordinates are independent of sensor contacts. Tamsin's marked
// courier is the only hostile with a known fix. Fighters still need sensors.
import {missionTargetId} from './missions.js';
import {storyDestination,KEY,SCRIP,SURVEY,WRECKS,MEETING} from './storyCampaign.js';
import {capitalMountPosition,courierBay} from './capitalHulls.js';
import {PICKET_LOCKER} from './locations/minefieldSalvage.js';
import {distressLabel,distressText} from './distressData.js';
import {getTutorialQuest,isTutorialActive} from './tutorialCampaign.js';
import {regularDestination} from './barRegulars.js';
import {t} from './i18n.js';

// Keep the small chevrons outside the target, ordnance and reinforcement arrows.
const EDGE_INSET=32;

export function missionShip(s,ship){
    if(ship.hull<=0 || ship.derelict || ship.jumpPursuit || ship.arenaJumped)return false;
    if(ship.hostile)return !!courierBay(ship);
    return ship.arenaFriendlyObjective || ship.storyWing || ship.regularShip==='marigold' || ship.tutorialCompanion ||
        (ship.distressNeutral && ship.distressEventId && ship.distressEventId===s.save.world.distress?.active?.id);
}

export function missionPickup(pickup){
    return !!pickup.lead || !!pickup.caseKind || pickup.commodity===KEY || pickup.distressSurvivor || pickup.tutorialLoot || pickup.tutorialCargo;
}

export function missionWreck(s,id){
    const w=s.save.world.combatWrecks?.[id];
    if(!w?.contents.length || w.systemId!==s.save.player.systemId)return false;
    return w.distressEventId && w.distressEventId===s.save.world.distress?.active?.id ||
        w.explorationId==='finale' || id===getTutorialQuest(s.save)?.flags.tutorialLootWreckId ||
        w.contents.some(e=>e.commodity===SURVEY || e.commodity===KEY || e.commodity===SCRIP || e.tutorialRecorder ||
            e.sourceClaimId && s.save.activeMissions.some(m=>m.id===e.sourceClaimId));
}

export function missionObjects(s){
    const goals=[];
    for(const h of s.ships)if(missionShip(s,h)){
        const bay=courierBay(h);
        const position=bay?capitalMountPosition(h,bay.index,s.tmpP0).toArray():h.position;
        goals.push({kind:'ship',id:h.id,name:h.name,position,mount:bay?.index});
    }
    if(s.arena)return goals;
    for(const id in s.save.world.combatWrecks)if(missionWreck(s,id)){
        const w=s.save.world.combatWrecks[id];
        goals.push({kind:'wreck',id,name:w.name,position:w.position,scanned:w.scanned});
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
    const story=storyDestination(save);
    // A physical objective replaces its rendezvous marker.
    const courier=story===MEETING && save.story.ch1.scene;
    const paul=story===WRECKS && save.story.ch1.step===6 && (s.storyPaul || goals.some(g=>
        g.kind==='wreck' && save.world.combatWrecks[g.id]?.contents.some(e=>e.commodity===SURVEY)));
    if(!courier && !paul)site(story);
    // The Marigold replaces the marker of the place where she waits.
    if(!s.regularRun)site(regularDestination(save));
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

export function missionMarkers(s, goals=missionGoals(s)){
    const markers=[],p=s.save.player;
    // Leave the throttle and weapon controls usable in a touch cockpit.
    const sideInset=s.ui?.cockpitArtwork?.layout?.touch ? 108 : EDGE_INSET;
    // An Arena target can move beyond sensors. Keep the last confirmed
    // position, falling back to the announced entry site before first contact.
    const battle=s.runBattle, enemy=battle?.target;
    if(enemy?.hostile && enemy.id!==p.currentTargetId && battle.objectiveSite && !battle.outcome && enemy.hull>0 && !enemy.arenaJumped)
        goals.push({kind:'waypoint',id:'arena-site',position:enemy.lastSeenPosition ?? battle.objectiveSite});
    for(const goal of goals){
        if(goal.id===p.currentTargetId && (goal.mount==null || s.capitalSubtarget?.index===goal.mount))continue;
        if(markers.some(m=>m.id===goal.id))continue;
        // The call and its waiting crew often occupy exactly the same point.
        if(goal.kind==='waypoint' && goal.id===s.save.world.distress?.active?.id &&
            s.ships.some(h=>h.distressEventId===goal.id && missionShip(s,h)))continue;
        const {position}=goal;
        const screen=s.renderer.projectTargetToScreen(goal.kind,goal.id,position,goal.mount);
        if(!screen)continue;
        const edge=s.targetEdge(screen,true,undefined,EDGE_INSET,sideInset);
        const {viewportWidth:w,viewportHeight:h}=s.renderer;
        const x=edge?.x??Math.max(10,Math.min(w-10,screen.x));
        const y=edge?.y??Math.max(10,Math.min(h-10,screen.y));
        // Keep the first bearing exact. Fan shared bearings out on either
        // side, along the edge for off-screen arrows.
        const vertical=edge && (x<=sideInset+.5 || x>=w-sideInset-.5);
        const marker={id:goal.id,x,y,angle:edge?.angleDeg};
        for(let i=0;i<=markers.length*2;i++){
            const offset=Math.ceil(i/2)*20*(i%2?1:-1);
            const px=vertical?x:x+offset,py=vertical?y+offset:y;
            if(px<10 || px>w-10 || py<10 || py>h-10)continue;
            if(markers.some(m=>Math.abs(m.x-px)<18 && Math.abs(m.y-py)<18))continue;
            marker.x=px;marker.y=py;
            break;
        }
        markers.push(marker);
    }
    return markers;
}
