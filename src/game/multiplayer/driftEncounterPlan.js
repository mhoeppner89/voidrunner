import { seededRandom } from '../random.js';
import { MAJOR_SITES } from './driftRules.js';

// Draw the circumstances, not the outcome. The four decks are independent.
// A witness, for instance, can turn up during a blockade or a salvage rush.
// The worker never includes the undealt incidents in a fitting or snapshot.
export const OPENINGS = ['massacre','silent','rush','blockade','aftershock','ghost','exchange','blackout'];
export const DISTRESS = ['mayday','trap','deserted','ferry','outlaw','medic','overload','courier'];
export const BREACHES = ['blast','twins','voice','logbook','interlock','resonance','wreckkey','override'];
export const CHANGES = ['storm','reactor','radiation','failure','surge','sweep','battery','backdoor'];

export function shuffle(source,random){
    const deck=source.slice();
    for(let i=deck.length-1;i>0;i--){
        const j=Math.floor(random()*(i+1));
        [deck[i],deck[j]]=[deck[j],deck[i]];
    }
    return deck;
}

export function encounterPlan(raid){
    const {match}=raid.world;
    const seed=match.driftSeed??match.seed;
    const round=Math.max(1,match.round||1);
    // A room that stays together gets a different opening on every rematch.
    const scenario=shuffle(OPENINGS,seededRandom(seed+':openings'))[(round-1)%OPENINGS.length];
    const draw=seededRandom(seed+':'+round+':operations');
    const pick=items=>items[Math.floor(draw()*items.length)];
    const [early,middle,final]=raid.sector.gates.slice().sort((a,b)=>b.closesAt-a.closesAt);
    early.closesAt=900-(220+Math.floor(draw()*71));
    middle.closesAt=900-(480+Math.floor(draw()*71));
    const gateId=pick([early,middle]).id;
    // Keep only one imminent explosion on the chart.
    const rescue=pick(scenario==='aftershock'?DISTRESS.filter(id=>id!=='overload'):DISTRESS);
    const major=shuffle(MAJOR_SITES,draw);
    const focus=scenario==='aftershock'?'carrier':major[0];
    const other=major.find(id=>id!==focus);
    const opening={id:scenario,site:scenario==='blockade'?gateId:focus};
    const breach=scenario==='aftershock'?'blast':pick(BREACHES.filter(id=>id!=='blast'));
    const salvage=raid.salvage;
    const pockets=shuffle(raid.layout.sites.filter(s=>!MAJOR_SITES.includes(s.id)).map(s=>s.id),draw);
    const podSite=pick(pockets.filter(id=>id!==salvage.freighter.site));
    const sentrySite=['ghost','silent'].includes(scenario)?focus:other;
    const wreckSite=scenario==='massacre'?focus:pick(pockets.filter(id=>id!==podSite && id!==salvage.freighter.site));
    const schedule=[{kind:rescue,at:32+Math.floor(draw()*25),site:salvage.freighter.site,
        duration:rescue==='overload'?240:undefined}];
    const shifts=shuffle(CHANGES.filter(id=>
        !(id==='storm' && scenario==='blackout') && !(id==='battery' && ['silent','ghost'].includes(scenario))
        && !(id==='failure' && scenario==='blockade')),draw);
    // Feed the short, two-wreck flights early. Distant late opportunities
    // are a reason to take a risk, never a fee for leaving on the first ship.
    const windows=[scenario==='aftershock'?136:86,222,336,461,582,706];
    for(let i=0;i<windows.length && shifts.length;i++){
        const at=(rescue==='overload' && i===2?348:windows[i])+Math.floor(draw()*23);
        // Don't replace one area's warning while it can still hurt someone.
        const index=shifts.findIndex(kind=>!(kind==='failure' && at>=410) &&
            !(rescue==='overload' && (kind==='radiation' && i<=1 || i===1 && ['storm','sweep'].includes(kind))));
        if(index<0)break;
        const kind=shifts.splice(index,1)[0];
        const site=kind==='reactor'?salvage.generator.site:kind==='battery'?sentrySite:
            kind==='failure'?middle.id:kind==='surge'?(at>=395?final.id:middle.id):
            kind==='backdoor'?(draw()<.5?'D':'E'):major[i%major.length];
        schedule.push({kind,site,at,duration:kind==='radiation'?45:kind==='reactor'?190:80});
    }
    return {scenario,focus,other,gateId,opening,rescue,breach,major,pockets,podSite,sentrySite,wreckSite,schedule};
}
