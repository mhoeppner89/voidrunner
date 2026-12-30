import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3, Quaternion, Scene, Matrix4, Box3 } from 'three';
import { session } from '../helpers/session.mjs';
import { flight } from '../helpers/hyperdrive-flight.mjs';
import { FieldCollision } from '../../src/game/fieldCollision.js';
import { MAIL_SITES, carrierPoint } from '../../src/game/nightMailSites.js';
import {getLanguage, setLanguage} from '../../src/game/i18n.js';
import { portWire } from '../../src/game/portWire.js';
import { normalizeMail } from '../../src/game/nightMail.js';
import { LOCATIONS } from '../../src/game/data.js';
import { hydrateSave } from '../../src/game/save.js';
import { updateCombatLoot } from '../../src/game/careerLoot.js';
import { generateGraveyardPieces, generateWreckNodes } from '../../src/game/worldData.js';
import { hullVsAsteroid } from '../../src/game/hullCollision.js';

const {pipit,pallet,lab,safe} = MAIL_SITES;
const make = () => {
    const s = session();
    delete s.arena;
    delete s.getTargetRef;
    s.save.story.awaitingSurvey = false;
    s.save.world.time = 10;
    s.save.player.energy = 80;
    s.wreckNodes = [];
    s.lootRetryAt = new WeakMap();
    s.persistSave = () => {};
    s.renderer.setTarget = () => {};
    s.initNightMail();
    return s;
};
function place(s, site, offset=[0,0,55]) {
    const p = s.save.player;
    p.systemId = site.systemId;
    p.position = site.position.map((v,i)=>v+offset[i]);
    s.obstacles = s.mailSolids.filter(o=>o.systemId===p.systemId);
    s.save.world.time += 1;
    s.updateNightMail();
}
function lock(s, site) {
    assert.equal(s.selectMail(site.id),true,site.id);
    const target=s.getTargetRef();
    return s.mailHud(target,new Vector3(...site.position).distanceTo(new Vector3(...s.save.player.position)));
}
function use(s, site) {
    const hud=lock(s,site);
    assert.ok(hud.verb,hud.info);
    const tap = {autopilot:true,autopilotHeld:true};
    assert.equal(s.handleMailPress(tap,100),true);
    if (site !== safe) {
        s.handleMailPress({autopilotHeld:true},425);
        assert.equal(s.mailHold.progress,.5);
        s.handleMailPress({autopilotHeld:true},751);
    }
}
test('signals require real returns and never take over a lock, even on a pulse',()=>{
    const s=make(),p=s.save.player,w=s.save.world;
    p.currentTargetId='cairn';
    place(s,pipit,[0,0,4400]);
    assert.deepEqual(w.nightMail.seen,[]);
    const sight=s.lineBlocked;
    s.lineBlocked=()=>true;
    s.updateNightMail(true);
    assert.deepEqual(w.nightMail.seen,[]);
    s.lineBlocked=sight;
    s.updateNightMail(true);
    assert.deepEqual(w.nightMail.seen,['pipit']);
    assert.equal(p.currentTargetId,'cairn');
    assert.equal(s.selectMail(safe.id),false);
    assert.equal(s.selectMail(pipit.id),true);
    assert.equal(s.hyperdriveDestination().id,pipit.id);
    assert.ok(LOCATIONS[p.navTargetId]);
    place(s,pipit,[0,0,144]);
    assert.ok(w.nightMail.recorder);
    assert.equal(s.mailJournal()[0].actions.some(a=>a.id===lab.id),true);
});
test('short discovery cues name the event and leave the full message in the bilingual log',()=>{
    const initial=getLanguage();
    try {
        for(const language of ['en','de']){
            const s=make(),events=[];
            setLanguage(language);
            s.ui.pushEvent=(message,tone,duration,cue)=>events.push({message,cue});
            place(s,pipit,[0,0,500]);
            assert.equal(events.at(-1).cue,language==='de'?'NEU IM LOGBUCH':'JOURNAL UPDATED');
            place(s,pipit,[0,0,120]);
            assert.match(events.at(-1).cue,/RE[CK]ORDER/);
            place(s,pallet);use(s,pallet);
            assert.match(events.at(-1).cue,/FRACHT|CARGO/);
            place(s,lab,[-38,20,20]);use(s,lab);
            assert.match(events.at(-1).cue,/RELA/);
            place(s,safe);use(s,safe);
            assert.match(events.at(-1).cue,/46/);
            s.showMailReceipt('rook');
            for (const {message,cue} of events){
                assert.ok(cue.length>0 && cue.length<=16,cue);
                assert.ok(message.length>cue.length);
            }
        }
    } finally {setLanguage(initial);}
});
test('discovery actions stay out of the survey, races, Arena and multiplayer',()=>{
    const s=make();
    s.save.story.awaitingSurvey=true;
    place(s,pipit);
    assert.deepEqual(s.mailJournal(),[]);
    s.save.story.awaitingSurvey=false;
    for(const mode of [{activeRace:{}},{arena:{}},{arena:{multiplayer:{}}},{squad:{}}]){
        Object.assign(s,mode);place(s,pallet);
        assert.equal(s.selectMail(pallet.id),false);
        s.cutMailClamp({id:pallet.id});
        assert.equal(s.save.world.nightMail.clamps,0);
        assert.deepEqual(s.save.world.nightMail.seen,[]);
        delete s.activeRace;delete s.arena;delete s.squad;
    }
});
test('gallery power requires a fresh hold, actual sight and sufficient energy through the entire link',()=>{
    const s=make(), p=s.save.player;
    place(s,lab,[47,0,0]); // opposite side of the solid bulkhead
    assert.equal(lock(s,lab).verb,undefined);
    place(s,lab,[-38,20,-42]);
    assert.equal(lock(s,lab).verb,'power');
    s.handleMailPress({autopilot:true,autopilotHeld:true},0);
    s.handleMailPress({autopilotHeld:false},510);
    s.handleMailPress({autopilotHeld:true},920);
    assert.equal(p.energy,80);
    s.handleMailPress({autopilot:true,autopilotHeld:true},1000);
    p.energy=19;
    s.handleMailPress({autopilotHeld:true},1800);
    assert.equal(s.save.world.nightMail.key,false);
    p.energy=25;
    s.handleMailPress({autopilotHeld:true},2000);
    assert.equal(p.energy,25);
    use(s,lab);
    assert.equal(s.save.world.nightMail.key,true);
    assert.equal(p.energy,5);
    assert.equal(lock(s,lab).verb,undefined);
    s.handleMailPress({autopilot:true,autopilotHeld:true},2200);
    assert.equal(p.energy,5);
});
test('either order unlocks the same archive, and only the deliberate handover pays, once',()=>{
    for (const end of ['cairn','rook']) {
        const s=make(),p=s.save.player,w=s.save.world;
        place(s,safe);
        assert.equal(lock(s,safe).verb,undefined);
        if(end==='rook')place(s,pipit,[0,0,120]);
        place(s,lab,[-38,20,20]);use(s,lab);
        place(s,safe);use(s,safe);
        if(end==='cairn') {
            assert.equal(s.mailJournalAction('mail-rook'),false);
            place(s,pipit,[0,0,120]);
        }
        assert.equal(s.mailJournal().length,2);
        assert.equal(w.nightMail.archive,true);
        const snapshot=hydrateSave(JSON.parse(JSON.stringify(s.save)));
        assert.ok(normalizeMail(snapshot.world).recorder);
        const old=p.credits;
        const other=end==='rook'?'cairn':'rook';
        s.updateAssetWarmup=()=>{};
        s.ui.pushSensor=()=>{};
        for (const id of [other,end]) {
            assert.ok(s.mailJournalAction('mail-'+id));
            assert.equal(p.navTargetId,id);
            assert.equal(p.currentTargetId,id);
            assert.equal(s.hyperdriveDestination().id,id);
        }
        assert.equal(s.settleMail(end),false);
        p.dockedAt=other;
        assert.equal(s.settleMail(other),false);
        assert.equal(p.credits,old);
        p.dockedAt=end;
        assert.equal(s.settleMail(end),true);
        assert.equal(p.credits,old+6800);
        normalizeMail(w);
        assert.equal(s.settleMail(end),false);
        assert.equal(s.mailJournal()[0].actions.length,0);
        assert.equal(s.mailJournal()[0].open,true);
        assert.match(s.mailJournal()[0].text,/6[,.]800/);
        assert.equal(s.mailJournal().length,2);
        w.time+=180;
        assert.equal(s.mailJournal().length,3);
        assert.equal(w.pilotLog.filter(e=>e.kind==='mail').length,1);
        assert.equal(hydrateSave(JSON.parse(JSON.stringify(s.save))).world.pilotLog.at(-1).port,end);
        assert.equal(p.credits,old+6800);
    }
});
test('a late reply reaches the right audience once the news travels and remains in the journal',()=>{
    const initial=getLanguage();
    try {
        for(const lang of ['en','de']) for (const end of ['cairn','rook']){
            const s=make(), {player,world}=s.save;
            setLanguage(lang);
            player.dockedAt=end;
            Object.assign(world.nightMail,{seen:['safe','pipit','lab'],key:true,archive:true,recorder:true,destination:end});
            assert.equal(s.settleMail(end),true);
            const wire=()=>portWire(s.save,player.dockedAt);
            const stories=()=>[...wire()?.notes??[],...wire()?.news??[]];
            world.time+=179;
            assert.equal(stories().some(n=>n.body.includes('Iva Sen')),false);
            world.time++;
            const {title,text}=s.mailJournal()[1];
            const channel=end==='cairn'?'notes':'news';
            const bulletin=wire();
            assert.ok(bulletin[channel].some(n=>n.title===title && n.body===text));
            assert.equal(bulletin[end==='cairn'?'news':'notes'].some(n=>n.title===title),false);
            assert.equal(bulletin.news.some(n=>/Papa|Dad/.test(n.body)),false);
            if(end==='cairn'){
                assert.ok(bulletin.notes.includes(bulletin.lead));
                assert.match(text,/Papa|Dad/);
            }
            world.time+=901;
            assert.equal(stories().some(n=>n.title===title),false);
            assert.equal(s.mailJournal()[1].text,text);
        }
    } finally {setLanguage(initial);}
});
test('reading both files in port allows just the local handover, including after a tow',()=>{
    for (const end of ['cairn','rook']) {
        const s=make(),p=s.save.player,w=s.save.world;
        const old=p.credits;
        Object.assign(w.nightMail,{seen:['safe','pipit','lab'],archive:true,recorder:true,key:true});
        p.dockedAt='helix';
        assert.deepEqual(s.mailJournal()[0].actions,[]);
        assert.equal(s.mailJournalAction('mail-'+end),false);
        if (end==='rook')w.nightMail.destination=end;
        p.dockedAt=end;
        assert.deepEqual(s.mailJournal()[0].actions.map(a=>a.id),['mail-'+end]);
        assert.equal(s.mailJournalAction(end==='rook'?'mail-cairn':'mail-rook'),false);
        assert.equal(s.mailJournalAction('mail-lab'),false);
        assert.equal(s.mailJournalAction('mail-'+end),true);
        assert.equal(s.mailJournalAction('mail-'+end),false);
        assert.equal(p.credits,old+6800);
        assert.equal(s.mailJournal()[0].open,true);
        assert.equal(w.nightMail.filed,end);
    }
});
test('clamps take real strikes or one powered release. A full hold leaves a single persistent physical drop',()=>{
    for(const shot of [true,false]){
        const s=make(),p=s.save.player,w=s.save.world;
        place(s,pallet);
        const o=s.mailSolids.find(o=>o.id===pallet.id);
        for(let i=0;i<3;i++)s.cutMailClamp(o);
        normalizeMail(w);
        assert.equal(w.nightMail.clamps,3);
        assert.equal(s.wreckNodes.length,0);
        if (shot) s.cutMailClamp(o); else use(s,pallet);
        s.cutMailClamp(o);
        assert.equal(p.energy,shot?80:70);
        assert.equal(s.wreckNodes.length,1);
        const [node]=s.wreckNodes;
        assert.ok(new Vector3(...node.position).distanceTo(new Vector3(...pallet.position))>15);
        p.position=[...node.position];p.cargo={ore:100000};w.time+=1;
        s.playerHullExtents=()=>[3,3,3];
        updateCombatLoot(s);
        assert.equal(s.wreckNodes.length,1);
        const snapshot=hydrateSave(JSON.parse(JSON.stringify(s.save)));
        assert.equal(snapshot.world.combatWrecks[node.id].contents[0].quantity,3);
        p.cargo={};w.time+=6;updateCombatLoot(s);
        assert.equal(p.cargo.electronics,3);
        assert.equal(s.wreckNodes.length,0);
        normalizeMail(w);
        s.cutMailClamp(o);
        assert.equal(s.wreckNodes.length,0);
    }
});
test('remote discovery hardware keeps the open-space grid static and only extends rays that pass nearby',()=>{
    for(const site of [pipit,lab,safe]) {
        const s=make();
        for(const key of ['activeFieldObstacles','forEachObstacleAlongSegment','forEachObstacleInBox','obstacles'])delete s[key];
        s.activeDockObstacle=()=>undefined;
        s.activeInstanceId=undefined;
        s.save.player.systemId=site.systemId;
        s.obstacleCellSize=256;
        s.obstacleQueryStamp=0;
        s.ensureObstacleGrid();
        const grid=s.obstacleGrid;
        const center=new Vector3(...site.position),a=center.clone(),b=center.clone();
        a.z-=1600;b.z+=1600;
        assert.ok(s.firstObstacleHitInfo(a,b)?.obstacle?.mail);
        assert.equal(s.obstacleSegmentBounds.minX,Infinity,'fixed sites do not span every empty cell');
        s.save.world.time+=5;
        s.ensureObstacleGrid();
        assert.equal(s.obstacleGrid,grid);
    }
});
test('a late or unavailable art module never leaves an invisible station and the fallback retires with it',()=>{
    const s=make(),p=s.save.player;
    const scene=s.renderer.scene=new Scene();
    // Prevent retries without replacing the real sync path.
    s.mailRetryAt=Infinity;
    place(s,lab,[-38,20,-55]);
    s.syncMailArt();
    const [standIn]=scene.children;
    assert.equal(standIn.isInstancedMesh,true);
    const walls=s.mailSolids.filter(o=>o.box && !o.box.reflector),matrix=new Matrix4(),box=new Box3();
    assert.ok(standIn.count>walls.length);
    for(const [i,o] of walls.entries()){
        standIn.getMatrixAt(i,matrix);
        box.setFromCenterAndSize(new Vector3(),new Vector3(1,1,1)).applyMatrix4(matrix);
        assert.ok(box.getCenter(new Vector3()).distanceTo(new Vector3(o.x,o.y,o.z))<.2);
        assert.ok(!box.containsPoint(new Vector3(...lab.position).add(new Vector3(-38,20,0))));
    }
    assert.ok(standIn.count<=standIn.instanceMatrix.count);
    const center=new Vector3(...lab.position).add(new Vector3(-38,20,0));
    // Check the whole tunnel, including the offline lamps, ribs and dish.
    const corridor=new Box3().setFromCenterAndSize(center,new Vector3(42,72,260));
    for(let i=0;i<standIn.count;i++){
        standIn.getMatrixAt(i,matrix);
        box.setFromCenterAndSize(new Vector3(),new Vector3(1,1,1)).applyMatrix4(matrix);
        assert.ok(!box.intersectsBox(corridor),'pilot and both wings clear the offline gallery');
    }
    s.syncMailArt();
    assert.deepEqual(scene.children,[standIn]);
    p.systemId='helios-verge';
    p.position=[...pipit.position];
    s.syncMailArt();
    assert.equal(standIn.parent,null);
    assert.equal(scene.children.length,1);
    let shown=false;
    s.mailArtSystem=p.systemId;
    s.mailArt={update(){shown=true;},dispose(){}};
    s.syncMailArt();
    assert.equal(scene.children.length,0);
    assert.ok(shown);
    s.releaseMailArt();
});
test('the real gallery and carrier breach have a safe approach and do not obstruct existing salvage',()=>{
    const s=make(),identity=new Quaternion();
    s.obstacles=s.mailSolids.filter(o=>o.systemId==='crosswind');
    const station=new Vector3(...lab.position).add(new Vector3(-38,20,0));
    for(let n=-160;n<=160;n+=10) {
        const pos=station.clone().add(new Vector3(0,0,n));
        assert.ok(s.entryPositionClear(pos,s.obstacles,14));
    }
    const p=new Vector3(...safe.position),drop=new Vector3(...safe.surfaceArrival);
    const lane=new Vector3(...carrierPoint([.15,-.019,.005]));
    for(const seed of [1,175,718]){
        s.activeInstanceId='mourning-line';
        s.graveyard=generateGraveyardPieces(seed);
        s.wreckNodes=generateWreckNodes(seed,{});
        s.obstacles=FieldCollision.prototype.activeFieldObstacles.call(s,'mourning-line');
        assert.ok(s.entryPositionClear(drop,s.obstacles,17));
        for(const node of s.wreckNodes) assert.ok(p.distanceTo(new Vector3(...node.position))>node.radius*1.8+17,node.id);
        for(const from of [LOCATIONS.cairn.position,LOCATIONS['helios-verge--crosswind-point'].position]) {
            assert.equal(s.firstObstacleHitInfo(new Vector3(...from),drop)?.obstacle?.id,undefined);
        }
        assert.equal(s.firstObstacleHitInfo(drop,lane)?.obstacle?.id,undefined);
        assert.equal(s.firstObstacleHitInfo(lane,p,safe.id)?.obstacle?.id,undefined);
        assert.ok(p.distanceTo(lane)<safe.reach);
        // A hollow wreck's broad box deliberately covers its open deck.
        // Check the actual metal for the last, manually flown leg.
        const tmp=new Vector3();
        for(const o of s.obstacles){
            if(!o.meshVerts)continue;
            const scratch=new Float32Array(o.meshVerts.length);
            for(let n=0;n<=12;n++){
                const v=drop.clone().lerp(lane,n/12);
                if(v.distanceTo(tmp.set(o.x,o.y,o.z))>o.radius+22)continue;
                assert.equal(Boolean(hullVsAsteroid(v,[10,10,10],identity,identity,o,scratch,{})),false,o.id);
            }
        }
    }
});
test('the plotted lab survives a gate without making a scenery moon a navigation target',()=>{
    const s=make(),p=s.save.player;
    place(s,pipit,[0,0,110]);
    s.updateAssetWarmup=()=>{};
    s.ui.pushSensor=()=>{};
    assert.equal(s.mailJournalAction(lab.id),true);
    assert.equal(LOCATIONS[p.navTargetId].kind,'jump-point');
    assert.ok(s.save.world.nightMail.course);
    p.systemId='crosswind';p.navTargetId='march-lantern-promenade';
    s.arriveMailCourse('crosswind');
    assert.equal(p.currentTargetId,lab.id);
    assert.equal(p.navTargetId,'march-lantern-promenade');
    assert.equal(s.hyperdriveDestination().surfaceArrival,lab.surfaceArrival);
});

test('every discovery leg flies from the other system’s gate and drops facing accessible hardware', () => {
    const axes={pitch:0,yaw:0,roll:0,throttleDelta:0};
    for (const site of Object.values(MAIL_SITES)) {
        const s=flight(),p=s.save.player,w=s.save.world;
        const gate=LOCATIONS[site===lab?'crosswind--helios-verge-point':'helios-verge--crosswind-point'];
        w.nightMail={seen:[site.key],recorder:site!==pipit,key:site===safe};
        Object.assign(p,{systemId:site.systemId,navTargetId:gate.id,position:[...gate.position],currentTargetId:site.id});
        s.save.story.awaitingSurvey=false;
        s.initNightMail();
        const dest=new Vector3(...(site.surfaceArrival??site.position)),forward=new Vector3(0,0,-1);
        p.rotation=new Quaternion().setFromUnitVectors(forward,dest.clone().sub(new Vector3(...p.position)).normalize()).toArray();
        s.toggleHyperdrive();
        assert.equal(s.autopilot,true,site.key);
        assert.equal(s.hyperdriveDestination().id,site.id);
        for(let i=0;i<1800&&s.autopilot;i++){w.time+=1/60;s.hyperdriveFxState();s.updatePlayer(1/60,axes);}
        assert.equal(s.hyperdriveFx,'drop');
        assert.equal(p.currentTargetId,site.id);
        assert.ok(Math.abs(dest.distanceTo(new Vector3(...p.position))-(site.surfaceArrival?0:508))<.001);
        assert.ok(forward.applyQuaternion(new Quaternion(...p.rotation)).dot(
            new Vector3(...site.position).sub(new Vector3(...p.position)).normalize())>.99);
    }
});
test('a saved bearing relocks only in its own system and changing course cancels the last hop',()=>{
    const s=make(),p=s.save.player;
    place(s,pipit,[0,0,120]);
    p.currentTargetId=pipit.id;
    s.save.world.nightMail.lock=pipit.id;
    const fresh=hydrateSave(JSON.parse(JSON.stringify(s.save)));
    s.save=fresh;
    s.initNightMail();
    assert.equal(fresh.player.currentTargetId,pipit.id);
    s.updateAssetWarmup=()=>{};
    s.ui.pushSensor=()=>{};
    assert.equal(s.mailJournalAction(lab.id),true);
    const save=hydrateSave(JSON.parse(JSON.stringify(fresh)));
    s.save=save;
    s.initNightMail();
    assert.equal(s.save.world.nightMail.course,lab.id);
    assert.ok(LOCATIONS[save.player.currentTargetId]);
    s.setNav('vesper');
    assert.equal(save.world.nightMail.course,undefined);
    save.player.systemId='crosswind';
    delete save.player.currentTargetId;
    save.world.nightMail.lock=pipit.id;
    s.initNightMail();
    assert.equal(save.player.currentTargetId,undefined);
});
