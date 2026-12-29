import { Quaternion, Vector3 } from '../../../vendor/three.module.min.js';
import { graveyardCollidersFor } from '../worldData.js';
import { graveyardModelPoint, GRAVEYARD_MODEL_WRECKS } from '../graveyardLayout.js';
import { seededRandom } from '../random.js';
import { fitDriftCover, fitRaidDebris } from './driftCover.js';
import { assembleDrift, outsideAnchor } from './driftAssembly.js';
import { box, DRIFT_CENTER, pieceBox } from './driftGeometry.js';

export { DRIFT_CENTER, DRIFT_RADIUS } from './driftGeometry.js';
const world = local => local.map((x, i) => x + DRIFT_CENTER[i]);
const vector = point => new Vector3(...point);
const up = new Vector3(0, 1, 0);

// Use the same model frame as the GLBs and their section colliders. A bay
// coordinate is in half-lengths, half-heights and half-widths from its centre.
// A crossing runs *between* torn sections, across the wreck's local Z axis.
function interior(id) {
    const wreck = GRAVEYARD_MODEL_WRECKS.find(w => w.id === 'concord-' + id + '-wreck');
    const { center, halfLength, halfHeight, halfWidth } = wreck.interior;
    const at = point => world(graveyardModelPoint(wreck.id, point));
    return {
        bay: (x = 0, y = 0, z = 0) => at([center[0]+x*halfLength, center[1]+y*halfHeight, center[2]+z*halfWidth]),
        crossing(t, index = 0) {
            const cut = wreck.passages[index];
            return at([cut.center[0], cut.center[1], cut.center[2]+t*cut.halfLength]);
        },
    };
}

function exit(id, local, slip = false) {
    const inward = vector(local).negate().normalize();
    // The main approaches face infield. The two hidden departures run
    // tangentially behind their armour, with both mouths left open.
    const axis = slip ? inward.cross(up).normalize() : inward;
    return { id, position:world(local), axis:axis.toArray() };
}

function geography() {
    const carrier = interior('carrier'), battleship = interior('battleship');
    const east = interior('cruiser-alpha'), west = interior('cruiser-beta');
    // The eastern cruiser has a protruding rib on the return turn from
    // the loose crate. Tuck its lockbox into the lower recess beside it.
    const major = (id, hull) => ({ id, position:hull.bay(),
        slots:[hull.bay(0,.15,.25), hull.bay(-.76,-.35,-.5),
            id==='east' ? hull.bay(.6,-.35,-.7) : hull.bay(.76,-.35,-.5)] });
    // The four outer frigates are too small to fly inside. Put their caches
    // just off the torn hull, with an unobstructed sweep between sockets.
    const escort = (id, name, offset, pallet, berth) => {
        const wreck = GRAVEYARD_MODEL_WRECKS.find(w => w.id === 'concord-frigate-' + name + '-wreck');
        const p = vector(world(wreck.local)).add(vector(offset));
        const slots = [[25,15,-26],pallet,berth].map(d => p.clone().add(vector(d)).toArray());
        return { id, position:p.toArray(), slots };
    };
    const sites = [
        major('carrier', carrier), major('battleship', battleship), major('east', east), major('west', west),
        escort('northwest', 'gamma', [50,-176,120], [-130,-100,-40], [100,50,-145]),
        escort('northeast', 'delta', [-160,150,-30], [-100,145,-50], [145,50,-100]),
        escort('southwest', 'eta', [-20,220,-100], [-145,-100,-50], [-50,-100,145]),
        escort('southeast', 'theta', [-160,-150,-200], [-130,-100,-40], [100,-50,145]),
    ];
    const gates = [exit('A',[0,-520,-4350]), exit('B',[-4100,560,-690]), exit('C',[3150,1060,2770])];
    const at = Object.fromEntries([...sites,...gates].map(s => [s.id, s.position]));
    const slips = [exit('D',[0,1210,4020],true), exit('E',[3510,-1760,-1620],true)];
    const start = (position, aim) => ({position:world(position), aim:typeof aim === 'string' ? [...at[aim]] : world(aim)});
    const starts = [
        start([-3500,-440,-2140], 'northwest'), start([3510,-1030,1670], 'southeast'),
        start([1840,-460,-3160], 'northeast'), start([-3010,520,3010], 'southwest'),
        start([-2180,1540,-590], 'carrier'), start([2130,-1530,430], [2650,1070,-1100]),
        start([-300,590,1750], 'battleship'), start([1020,560,-1450], [2020,1020,-1500]),
    ];

    // Each pair shares its endpoints in the wrecks. The fast runs climb
    // above the debris. The detours follow the impact fans to a hull break.
    const routes = [];
    function route(from, to, covered, ...via) {
        const path = {from, to, covered, points:[at[from], ...via, at[to]]};
        routes.push(path);
        return path;
    }
    const deck = carrier.bay(2.45,1.02), prow = battleship.bay(-2.05,.08);
    const port = west.bay(0,1.2,6), bow = east.bay(-2.65,1.45);
    route('carrier','battleship',false, deck, world([110,1225,-260]), world([450,330,1360]));
    const spine = route('carrier','battleship',true, deck, world([-130,820,-620]), world([-530,520,-120]),
        world([-795,135,210]), world([-675,-480,600]), battleship.crossing(-.64),
        battleship.crossing(.7), world([240,-560,2690]));
    route('carrier','east',false, carrier.bay(-.9,1.4), world([110,1170,-2410]), bow);
    const upper = route('carrier','east',true, carrier.bay(-1.23,1.3), world([-1450,980,-1810]),
        carrier.crossing(.72), carrier.crossing(-.8), world([645,475,-2340]), world([1510,780,-2160]), bow);
    route('battleship','west',false, world([-890,-120,2070]), world([-2120,-140,2170]), port);
    const lower = route('battleship','west',true, prow, world([-630,-500,1200]), world([-1140,-1000,880]),
        world([-1770,-1320,1230]), world([-2260,-1060,1560]), port);
    const nw = route('carrier','northwest',true, carrier.bay(-2.5,1.85), carrier.crossing(.7));
    const ne = route('east','northeast',true, east.bay(1.85,.85), east.crossing(-.8));
    const sw = route('battleship','southwest',true, prow, world([-950,-600,2430]));
    const se = route('battleship','southeast',true, battleship.bay(1.82,.3), battleship.crossing(.75,1));
    route('northwest','west',false, world([-2400,1450,-600]), world([-2830,600,650]), west.bay(-.4,6,1));
    route('east','southeast',false, east.bay(0,1.2,6), world([2400,100,-100]), world([2250,-1100,1500]));

    // Let connecting flights leave the big hulls by their side openings.
    // Going the long way around these three gaps would double back across
    // the field. Straight lines from the bay centres pass through steel.
    route('west','southwest',false, port);
    route('carrier','west',false, carrier.bay(0,1.75), world([-1490,1260,-1020]),
        world([-2390,730,490]), west.bay(-.4,6,1));
    route('battleship','east',false, world([560,100,1230]), world([1760,780,140]), east.bay(0,1.2,6));

    // Both lanes join the axis beyond the emitters. Farther out, the
    // concealed approaches run behind the carrier bow, the western cruiser's
    // torn flank and the battleship drive respectively. No slip on this chart.
    const [a,b,c] = gates.map(g => vector(g.position).addScaledVector(vector(g.axis),525).toArray());
    const north = [world([-1640,820,-2940]), world([-1420,190,-3420]), world([-620,-550,-3520]), a];
    const outer = [world([-3650,-720,1140]), world([-3650,-790,390]), world([-3400,-340,-300]), b];
    const south = [world([1470,-530,3400]), world([2310,40,3310]), world([2470,670,2770]), c];
    const fore = carrier.bay(-2.5,1.85);
    route('carrier','A',false, fore, a);
    const gateA = route('carrier','A',true, fore, carrier.crossing(.60), ...north);
    route('northwest','A',false, world([-1540,540,-3560]), a);
    route('northwest','A',true, ...north);
    route('northeast','A',false, world([2100,700,-3170]), a);
    route('west','B',false, west.bay(-.4,6,1), world([-3400,400,280]), b);
    const gateB = route('west','B',true, west.bay(-2.2,1.8), ...outer);
    route('northwest','B',false, world([-2920,1170,-1770]), b);
    route('southwest','B',false, world([-2540,60,780]), b);
    route('southwest','B',true, world([-3820,-1130,1960]), ...outer);
    route('battleship','C',false, world([460,380,1770]), world([1760,900,2260]), c);
    const gateC = route('battleship','C',true, battleship.bay(1.82,.3), battleship.crossing(.75,1), ...south);
    route('east','C',false, east.bay(0,1.2,6), world([2830,1160,455]), c);
    route('southeast','C',false, world([2390,-240,2640]), c);
    route('southeast','C',true, ...south);
    // A ship flying straight from the field centre would hit the armour
    // hiding each emergency ring. Its recorder learns the side approaches
    // together with the ring. These never enter the public route graph.
    function hidden(slip,from,side,...via){
        const mouth=vector(slip.position).addScaledVector(vector(slip.axis),side*600).toArray();
        (slip.lanes??=[]).push({from,to:slip.id,covered:true,points:[at[from],...via.map(p=>p.map(Math.round)),mouth.map(Math.round),slip.position]});
    }
    hidden(slips[0],'southwest',-1,world([-1920,-110,3650]));
    hidden(slips[0],'southeast',1,world([1850,-660,3890]));
    hidden(slips[0],'battleship',1,world([460,380,1770]),world([960,1170,2880]));
    hidden(slips[1],'northeast',1,world([3070,-120,-2540]));
    hidden(slips[1],'east',-1,east.bay(0,1.2,6),world([3440,-110,-790]));
    hidden(slips[1],'southeast',-1,world([2800,-1460,1170]));
    return { layout:{starts,gates,slips,sites,routes}, spine, upper, lower, nw, ne, sw, se, gateA, gateB, gateC };
}

// Keep the old fixed chart as a practice option. The incident props use
// clear space beside those same flight lanes, including on the fixed map.
function practice(plan) {
    const {layout}=plan;
    const bodies=graveyardCollidersFor().map(c=>box(vector(c.position),new Quaternion(...c.quaternion),vector(c.halfExtents)));
    bodies.push(...fitDriftCover([],plan,DRIFT_CENTER).map(pieceBox));
    const lanes=[];
    for(const {points} of [...layout.routes,...layout.slips.flatMap(s=>s.lanes)]) {
        for(let i=1;i<points.length;i++)lanes.push({a:vector(points[i-1]),b:vector(points[i]),r:70});
    }
    for(const {position,aim} of layout.starts)lanes.push({a:vector(position),b:vector(aim),r:110});
    const random=seededRandom('Drift:practice:fixtures');
    layout.compartment=outsideAnchor(vector(layout.sites[0].position),bodies,lanes,random,164,960,390);
    for(const s of layout.sites){
        s.access='intact';
        s.anchor=outsideAnchor(vector(s.position),bodies,lanes,random,138,700);
    }
    return plan;
}

function makePlan(match) {
    const plan=geography();
    if(match.settings?.driftPractice===true)return practice(plan);
    const key=match.seed+':'+(match.round??1)+':drift:';
    for(let i=0;i<12;i++){
        const field=assembleDrift(plan.layout,key+i);
        if(field)return field;
    }
    // Same vetted modules, checked by the same constraints. A bad draw
    // can't stall staging or publish a half-assembled field.
    return assembleDrift(plan.layout,'drift-reserve') ?? practice(plan);
}

function seats(layout,match) {
    const random=seededRandom(match.seed+':drift-seats');
    const first=Math.floor(random()*4), next=(first^2)^Number(random()<.5);
    layout.starts=[first,first^1,next,next^1,4,5,6,7].map(i=>layout.starts[i]);
    return layout;
}

// Finish before indexing, instancing or requesting a roadmap. The authority
// gets the selected poses and chart with the field, never rerolls them or
// receives a second copy of the large collision meshes.
export function prepareDriftField(session,match={seed:session.save?.world?.seed??1}) {
    if(session.driftField)return session.driftField.layout;
    const plan=makePlan(match);
    session.graveyard=plan.wrecks ? fitRaidDebris(session.graveyard,plan) : fitDriftCover(session.graveyard,plan,DRIFT_CENTER);
    session.wreckNodes=session.wreckNodes.filter(node=>(node.instanceId??'mourning-line')!=='mourning-line');
    session.obstacleGrid=session.fieldRoadmap=undefined;
    session.driftField={wrecks:plan.wrecks,layout:seats(plan.layout,match)};
    return session.driftField.layout;
}

export function createDriftLayout({session,match}) {
    return session ? prepareDriftField(session,match) : seats(makePlan(match).layout,match);
}
