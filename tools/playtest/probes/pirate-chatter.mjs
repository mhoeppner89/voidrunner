// SEED=718 node --import ./tests/helpers/offline-imports.mjs tools/playtest/probes/pirate-chatter.mjs
// ROOT selects the checkout for comparisons. OUT selects the JSON log.
// Use a fresh session per fight and the same controls as arena-progression.
import {mkdirSync, writeFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Quaternion, Vector3} from 'three';

const root = pathToFileURL(resolve(process.env.ROOT ?? '.')).href;
(await import(root + "/src/game/i18n.js")).setLanguage("en");
const {GameSession} = await import(root + '/src/game/game.js');
const {newArenaRun} = await import(root + '/src/game/arenaRun.js');
const {createNewSave} = await import(root + '/src/game/save.js');
const {advanceFieldRoadmap} = await import(root + '/src/game/fieldRoadmap.js');
const {LOCATIONS} = await import(root + '/src/game/data.js');
const {seededRandom} = await import(root + '/src/game/random.js');

const seed = Number(process.env.SEED ?? 718);
const noop = () => {};
const methods = names => Object.fromEntries(names.split(' ').map(name => [name, noop]));
const ui = {...methods('attachSave setTouchSteering setTouchScale showToast pushEvent setWingTactics showArenaRun hideDock hideTitle showHud hideArena hidePause showObjectiveBanner setObjectiveStrip showPilotLine setMonitorStatus clearTarget showMessage setOwnMonitorStatus showComms setTutorialHint setWarning pushSensor'), root: {querySelector: noop, querySelectorAll: () => []}};
const audio = methods('setVolumes setStationMode play playAtDirection playCockpit setCombat setArena freshFight');
globalThis.window = {...methods('addEventListener'), localStorage: methods('setItem getItem removeItem')};
globalThis.requestAnimationFrame = noop;

class HeadlessSession extends GameSession {
    *buildFlightRuntime() {
        this.renderer = {...methods('setCockpitVisible syncPickups syncProjectiles setSystem setActiveInstance clearTransientEffects clearShipWrecks clearPickups syncShips setTarget updateWorld spawnMuzzleFlash spawnImpact spawnExplosion showCombatBeam spawnRockImpact setUtilityBeam spawnShipWreck spawnHyperdriveStreak flashShield spawnDebris'), stationColliders: new Map()};
    }
    updateAssetWarmup() {}
    preloadRunWaveModels() {}
}
const {createOutfittingState} = await import(root + '/src/game/outfitting.js');
const file = process.env.OUT ?? 'output/pirate-chatter/' + seed + '.json';
mkdirSync(dirname(file), {recursive:true});

function observe(s, events) {
    const p=s.save.player, stats=s.playerStats();
    let trigger='', hit, oldHull, oldContact;
    // The timer hook exists only in older builds. Preserve nested event
    // names so damage reactions and tactical calls have separate counts.
    for (const fn of ['maybePilotLine','maybeProximityLine','maybeHitTaunt','tacticalBark','announceSearchStart',
        'surrenderShip','damageShip','sayCombatLine','maybeNeutralChatter','maybeRecognitionLine']) {
        const original=s[fn];
        if (!original) continue;
        s[fn]=function(...args) {
            const previous=trigger;
            if (fn==='damageShip') oldHull=args[0].hull/args[0].maxHull;
            if (fn==='announceSearchStart') oldContact=args[0].lostClearSeconds;
            trigger=fn==='tacticalBark'||fn==='sayCombatLine' ? fn+'.'+args[1] : fn;
            try { return original.apply(s,args); }
            finally { trigger=previous; }
        };
    }
    const damage=s.damagePlayer, say=s.sayPilotLine;
    s.damagePlayer=function(...args) {
        hit={hull:p.hull,shield:p.shield,owner:args[6],at:s.save.world.time};
        return damage.apply(s,args);
    };
    s.sayPilotLine=function(h,line,opts) {
        const ok=say.call(s,h,line,opts);
        if (ok && h.hostile) events.push({
            time:+s.save.world.time.toFixed(2),name:h.name,id:h.id,tier:h.pilot.tier,type:h.pilot.temperament,trigger,line,
            range:Math.round(Math.hypot(...p.position.map((x,i)=>x-h.position[i]))),
            own:+(100*h.hull/h.maxHull).toFixed(4),player:+(100*p.hull/stats.hull).toFixed(1),shield:+p.shield.toFixed(1),
            hit:hit?.owner===h.id && hit.at===s.save.world.time ? hit : undefined,anchor:h.search?.anchor,
            oldHull:trigger.includes('pressed')||trigger.includes('distress')&&!h.fleeing ? oldHull : undefined,
            clear:trigger.includes('lost') ? oldContact : undefined,contact:h.radioClearSeconds,
            group:h.radioGroup?.size,alive:h.radioGroup && s.ships.filter(x=>x.radioGroup===h.radioGroup&&x.hull>0&&x.hostile).length,
        });
        return ok;
    };
}

async function fight(level) {
    const arena=level<=6, wave=level-1;
    const save=arena ? newArenaRun(false,seed) : createNewSave(seed,{tutorial:false});
    const p=save.player, run=save.arenaRun;
    Math.random=seededRandom(seed+level*997);
    if (!arena) {
        p.dockedAt=undefined;
        p.position=[...LOCATIONS['mourning-line'].position];
        p.position[2]+=350;
    }
    const s=new HeadlessSession(save,ui,noop,save.arena,undefined,audio);
    if (arena) {
        Object.assign(run,{wave,hullChosen:true,rewardChosen:true,openingPicks:2,decisions:{[wave]:true},wingmen:[]});
        p.shipId=level<=4?'wayfarer':'talon';
        p.ownedShips=[p.shipId];
        p.outfitting=createOutfittingState(p.ownedShips);
        const fit=p.outfitting.loadouts[p.shipId];
        fit.guns.fill(level<=4?'pulse-cannon':'pulse-cannon-t2');
        fit.fireGroups.activeGroup='ALL';
        s._statsDirty=true;
        s.syncWeaponProjection();
        const stats=s.playerStats();
        Object.assign(p,{hull:stats.hull,shield:stats.shield,energy:stats.energyCapacity});
        await s.startRunWave();
    } else {
        const rng=seededRandom(seed), region=s.careerRegionAt();
        const group=[0,1,2].map(i=>s.spawnCareerRaider(i?'escort':'pirate',s.encounterPosition(rng,1650),region,rng,false,undefined,{tier:2}));
        s.stageHunterGroup(group[0],group.slice(1));
        s.nextEncounterAt=Infinity;
    }
    const stats=s.playerStats(), events=[];
    observe(s,events);
    const a=new Vector3(), b=new Vector3(), nose=new Vector3(0,0,-1), att=new Quaternion(), desired=new Quaternion();
    const step=1/60, countdown=arena?3:0;
    let peak=0, ticks=0, mark;
    for (;ticks<(150+countdown)*60 && (!arena||run.phase==='combat') && p.hull>0;ticks++) {
        const enemies=s.ships.filter(x=>x.hostile&&x.hull>0);
        if (!arena && !enemies.length) break;
        if (s.fieldRoadmap && !s.fieldRoadmap.ready) advanceFieldRoadmap(s,Infinity);
        peak=Math.max(peak,enemies.length);
        if (ticks%12===0 || !mark || mark.hull<=0) {
            const distance=h=>a.fromArray(p.position).distanceTo(b.fromArray(h.position));
            const rank=h=>h.arenaObjectiveAttacker?0:h.capitalClass?1:2;
            mark=enemies.filter(h=>(!s.deckWeather||s.canTargetShip(h)) && !s.lineBlocked(a.fromArray(p.position),b.fromArray(h.position)))
                .sort((l,r)=>rank(l)-rank(r)||distance(l)-distance(r))[0];
            if (mark && p.currentTargetId!==mark.id) s.selectTarget('ship',mark.id,'automatic');
        }
        const actions={};
        if (mark && mark.hull>0) {
            a.fromArray(p.position);
            const range=b.fromArray(mark.position).distanceTo(a), lead=Math.min(.7,range/620);
            for (let i=0;i<3;i++) b.setComponent(i,b.getComponent(i)+(mark.velocity[i]-p.velocity[i])*lead);
            desired.setFromUnitVectors(nose,b.sub(a).normalize());
            att.fromArray(p.rotation).rotateTowards(desired,2*step).toArray(p.rotation);
            actions.fire=att.angleTo(desired)<.09;
            p.throttle=range>480?.85:range<150?.15:.55;
        } else p.throttle=.25;
        // Allow low-hull lines and shield breaks without ending every run early.
        if (p.hull<stats.hull*.22) p.hull=stats.hull;
        s.updateSimulation(step,actions);
    }
    const seconds=+(ticks/60-countdown).toFixed(2);
    return {level:arena?level:'raid',seconds,peak,linesPerMinute:+(events.length*60/seconds).toFixed(2),events};
}

const rows=[];
for (let level=1;level<=7;level++) {
    const row=await fight(level);
    rows.push(row);
    console.log(JSON.stringify(row));
    writeFileSync(file,JSON.stringify(rows,null,2)+'\n');
}
