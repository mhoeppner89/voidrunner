import { Matrix4, Quaternion, Vector3 } from '../../../vendor/three.module.min.js';
import { GRAVEYARD_MODEL_WRECKS } from '../graveyardLayout.js';
import { DEPLOYMENT_DISTANCE } from '../jumpArrival.js';
import { seededRandom, randomBetween as between } from '../random.js';
import { angles, box, center, DRIFT_RADIUS, fits, fixedPiece, intersects, pieceBox, rotation, screens, up, vec, wreckMotions } from './driftGeometry.js';
import { approachLanes } from './driftApproaches.js';
import { connectedChart } from './driftCourse.js';
import { bankDriftRoutes, belt } from './driftCover.js';

// Rigid modules. A port is a pilot-clear segment from the centre of the
// salvage bay out through a particular opening in the actual ship. Bounds
// enclose every torn section, attached rib and machine, in that same frame.
// The mesh sweep in drift-layout.test checks the entire library, including
// ports a given chart doesn't use.
export const HULLS = {
    carrier:{name:'carrier', min:[-1555,-340,-440],max:[1060,900,620],
        ports:[[-106,569,-815],[219,681,699],[-41,458,888],[-578,431,-693],[206,347,-915],[471,319,822],[-477,875,-84]]},
    battleship:{name:'battleship',min:[-1690,-705,-745],max:[1545,500,635],
        ports:[[169,97,981],[32,931,-365],[-626,736,258],[762,625,-168],[-106,569,-815],[5,-14,-1000],[-679,14,734],[671,-42,740]]},
    east:{name:'cruiser-alpha',min:[-665,-465,-325],max:[1025,540,365],
        ports:[[-29,321,621],[-334,613,-59],[209,496,-448],[330,224,576],[-263,165,627],[-197,554,-380]]},
    west:{name:'cruiser-beta',min:[-665,-410,-310],max:[655,475,370],
        ports:[[-29,321,621],[-147,671,135],[-104,574,387],[153,476,489],[330,224,576],[-263,165,627]]},
};
// The two rolled drive-loss variants have a fin 70.7 below their
// local origin. Keep the same conservative envelope for all escorts.
export const FRIGATE_HALF=[185,72,95];
const frigateMin=FRIGATE_HALF.map(v=>-v);
const escorts = {northwest:'gamma',northeast:'delta',southwest:'eta',southeast:'theta'};
const corners = [[-1,-1],[1,-1],[-1,1],[1,1]];
const X=new Vector3(1,0,0), Z=new Vector3(0,0,1);
const reach = 53;
const spin = (random,angle) => between(random,-angle,angle);
const normal = (a,b) => b.clone().sub(a).normalize();
const add = (p,axis,n) => p.clone().addScaledVector(axis,n);
const axes = q => [X,up,Z].map(a=>a.clone().applyQuaternion(q));
const inside = (p,pad=0) => p.distanceToSquared(center)<(DRIFT_RADIUS-pad)**2;
const length = ps => ps.reduce((d,p,i)=>i?d+p.distanceTo(ps[i-1]):0,0);

function separated(a,b) {
    const d=b.position.clone().sub(a.position);
    if(d.lengthSq()>(a.radius+b.radius+60)**2)return true;
    const project=(axis,o)=>o.axes.reduce((n,u,i)=>n+Math.abs(axis.dot(u))*o.size.getComponent(i),0);
    return [...a.axes,...b.axes].some(axis=>Math.abs(axis.dot(d))>project(axis,a)+project(axis,b)+60);
}

// Arrange two heavily broken capital ships on opposite sides of the
// centre. Cross their long axes, exchange the high and low decks and vary
// the offset of each wing independently. Preserve the compass names.
function flotilla(random,base) {
    const wrecks=[...GRAVEYARD_MODEL_WRECKS], bodies=[], sites=[];
    const north=random()<.5?1:-1, high=random()<.5?1:-1;
    function put(name,p,q,min,max,origin=p) {
        const i=wrecks.findIndex(w=>w.id===name+'-wreck');
        const b=box(vec(min).lerp(vec(max),.5).applyQuaternion(q).add(p),q,vec(max).sub(vec(min)).multiplyScalar(.5));
        b.axes=axes(q);
        if(!bodies.every(o=>separated(o,b)))return;
        bodies.push(b);
        wrecks[i]={...wrecks[i],local:origin.clone().sub(center).toArray(),rotation:angles(q)};
        return b;
    }
    for(const [i,[id,h]] of Object.entries(HULLS).entries()) {
        const sign=i%2?-1:1;
        const p= i<2 ? new Vector3(spin(random,740),sign*high*between(random,540,1180),-north*sign*between(random,1420,2190))
            : new Vector3(sign*between(random,2160,2780),sign*high*between(random,360,1220),spin(random,710));
        p.add(center);
        const q=rotation([spin(random,.52),spin(random,Math.PI),spin(random,.56)]);
        const model=GRAVEYARD_MODEL_WRECKS.find(w=>w.id==='concord-'+h.name+'-wreck');
        const origin=p.clone().sub(vec(model.interior.center).multiplyScalar(model.scale).applyQuaternion(q));
        const body=put('concord-'+h.name,p,q,h.min,h.max,origin);
        if(!body)return;
        const ports=h.ports.map(a=>vec(a).applyQuaternion(q).add(p));
        sites.push({id,p,ports,body,wreck:model.id});
    }
    for(const [i,[id,name]] of Object.entries(escorts).entries()) {
        const [x,z]=corners[i];
        const p=new Vector3(x*between(random,2090,2710),spin(random,580),z*between(random,2080,2720)).add(center);
        const q=rotation([spin(random,.45),spin(random,Math.PI),spin(random,.55)]);
        const [u,v,w]=axes(q);
        const origin=add(p,w,-405);
        if(!put('concord-frigate-'+name,origin,q,frigateMin,FRIGATE_HALF))return;
        const sister=add(add(p,w,-820),u,380);
        if(!put('concord-frigate-'+['alpha','beta','epsilon','zeta'][i],sister,
            rotation([spin(random,.8),spin(random,.65),spin(random,.5)]).premultiply(q),frigateMin,FRIGATE_HALF))return;
        const slots=[add(add(p,w,25),v,15),add(p,u,190),add(p,u,-195)];
        sites.push({id,p,slots,ports:[add(p,w,410),add(p,v,365),add(p,v,-365),add(add(p,w,260),u,365),add(add(p,w,260),u,-365)]});
    }
    for(const [i,name] of ['wayfarer','talon'].entries()) {
        const p=new Vector3(spin(random,1200),i===0?1780:-1780,spin(random,950)).add(center);
        if(!put(name+'-fighter',p,rotation([random(),random()*4,random()]),[-32,-22,-28],[32,22,28]))return;
    }
    const motions=wreckMotions(wrecks);
    for(const [i,s] of sites.entries())if(s.wreck) {
        s.slots=base.sites[i].slots.map(p=>vec(motions.get(s.wreck).point(p)));
    }
    return {wrecks,bodies,sites,motions};
}

function fittings(field,random) {
    const {sites,bodies,lanes,clear}=field;
    for(const s of sites) {
        for(const [i,p] of s.slots.entries()) {
            const r=i===2&&!s.body ? 72 : 60;
            if(!clear(s.p,p,r,s.body))return false;
            lanes.push({a:s.p,b:p,r:87});
            if(i)bodies.push({position:p,radius:i===2&&!s.body ? 48 : 17});
        }
    }
    // A real hatch at a secondary exit. Closed leaves force travel through
    // other breaks. A torn leaf still admits a pilot along the centreline.
    const first=Math.floor(random()*3);
    for(const [i,s] of sites.entries()) {
        const access=['intact','damaged','sealed'][(first+(i<3?i:Math.floor(random()*3)))%3];
        s.ports=s.ports.filter(p=>clear(s.p,p,36,s.body) && clear(p,p,reach) && inside(p,260));
        if(s.ports.length<2)return false;
        const mouth=s.ports.shift(),axis=normal(s.p,mouth),side=up.clone().cross(axis).normalize();
        const roof=axis.clone().cross(side);
        const q=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(side,roof,axis));
        const origin=add(mouth,axis,90);
        const pieces=[];
        function panel(name,x,y,z,width,depth,span,turn) {
            const pos=new Vector3(x,y,z).applyQuaternion(q).add(origin);
            const rot=q.clone().multiply(rotation(turn));
            pieces.push(fixedPiece('bay-'+s.id+'-'+name,'panel',pos.toArray(),angles(rot),[width,depth,span]));
        }
        for(const sign of [-1,1]) {
            panel('rail'+sign,sign*111,0,0,230,62,345,[0,0,sign*1.57]);
            panel('deck'+sign,0,sign*105,sign*25,259,76,360,[.035*sign,-.05,0]);
        }
        if(access==='sealed')panel('door',0,0,0,312,87,315,[1.57,0,0]);
        if(access==='damaged')panel('door',132,0,-20,136,68,285,[1.36,-.18,.08]);
        const walls=pieces.map(pieceBox);
        const end=add(mouth,axis,365);
        if(!inside(end,50) || !clear(mouth,end,50) || walls.some(b=>!fits(b,lanes)))return false;
        if(access!=='sealed') {
            if(walls.some(b=>intersects(s.p,end,b,35)))return false;
            s.ports.push(end);
        }
        // Keep the passage navigable even if this raid's quickest courses
        // all happen to use another opening. A shut door is approachable
        // from the outside and the cargo deck remains accessible inside.
        lanes.push({a:s.p,b:end,r:42});
        field.pieces.push(...pieces);
        bodies.push(...walls);
        s.access=access;
        s.passage={position:origin.toArray(),normal:axis.toArray()};
    }
    return true;
}

// A reserve of air outside each wreck for signals, incident hardware and
// the optional sliding door. Keep the primary graph out of this space even
// while the equipment is inactive, or the pilot hasn't learnt about it.
export function outsideAnchor(p,bodies,lanes,random,radius,distance,depth=260) {
    const start=random()*Math.PI*2;
    for(let i=0;i<96;i++){
        const y=1-2*((i*37%96)+.5)/96, t=start+i*2.39996323, w=Math.sqrt(1-y*y);
        const normal=new Vector3(w*Math.cos(t),y,w*Math.sin(t));
        const position=add(p,normal,distance+(i>>5)*180), end=add(position,normal,depth);
        if(!inside(end,radius+20) || bodies.some(b=>intersects(position,end,b,radius)))continue;
        if(!fits({position,radius:radius+5},lanes) || !fits({position:end,radius:radius+5},lanes))continue;
        lanes.push({a:position,b:end,r:radius});
        bodies.push({position,radius:radius+5,hardware:35},{position:end,radius:radius+5,standoff:true});
        return {position:position.toArray(),normal:normal.toArray(),side:up.clone().cross(normal).normalize().toArray()};
    }
}

// Mount the machinery against the carrier’s surviving lower plating. The
// nose of this unit meets the back wall of the separate sliding-door prop.
// Keep room for the rails and the entire opening stroke on the right.
function carrierNiche({sites,clear,bodies,lanes,pieces}) {
    const {p,body}=sites[0];
    const [x,y,z]=body.axes;
    const normal=z.clone().negate(), side=x.clone().negate();
    for(const across of [-200,210,0,350,-350]){
        const position=add(add(add(p,x,across),y,-132),z,-620);
        const end=add(position,normal,390);
        if(!clear(position,end,164,body)||!fits({position,radius:170},lanes)||!fits({position:end,radius:170},lanes))continue;
        const support=fixedPiece('bay-foundation','machinery',add(position,z,205).toArray(),
            angles(body.inverse.clone().invert()),[200,139,220],'machinery');
        const mount=pieceBox(support);
        if(!fits(mount,lanes))continue;
        pieces.push(support);
        bodies.push(mount,{position,radius:170,hardware:130},{position:end,radius:170,standoff:true});
        lanes.push({a:position,b:end,r:164});
        return {position:position.toArray(),normal:normal.toArray(),side:side.toArray()};
    }
}

function launches(field,random) {
    const {sites,bodies,clear,lanes}=field, starts=[];
    for(let i=0;i<8;i++){
        const site=sites[[4,7,5,6][i]];
        for(let attempt=0;attempt<24;attempt++){
            let position,aim;
            if(site) {
                aim=site.p;
                const inward=normal(aim,center);inward.y=0;inward.normalize();
                const forward=up.clone().applyAxisAngle(inward,spin(random,.59)).multiplyScalar(random()<.5?1:-1);
                position=add(aim,forward,between(random,1570,2000));
                if(sites.some(s=>s!==site&&s.p.distanceTo(position)<position.distanceTo(aim)+120))continue;
                if(sites.some(s=>s.slots.some(p=>p.distanceTo(position)<1250)))continue;
            }else{
                const angle=(i-4)*Math.PI/2+spin(random,.46);
                const offset=new Vector3(Math.sin(angle),0,Math.cos(angle)).multiplyScalar(between(random,1370,2350));
                offset.y=(i%2?1:-1)*between(random,1560,2320);
                position=offset.add(center);
                aim=add(position,new Vector3(Math.cos(angle),spin(random,.35),-Math.sin(angle)),960);
            }
            if(!inside(position,290) || !inside(aim,130))continue;
            if(starts.some(s=>s.p.distanceTo(position)<(site?3260:1800)))continue;
            const back=add(position,normal(aim,position),DEPLOYMENT_DISTANCE);
            if(!clear(back,aim,site?66:92))continue;
            lanes.push({a:back,b:aim,r:95});
            starts.push({p:position,aim});
            bodies.push({position,radius:130});
            break;
        }
        if(starts.length<=i)return;
    }

    // Centre an actual plate across each otherwise exposed sightline. Let
    // adjoining pairs share the same screen when the ray passes through
    // its solid centre. Never cut the deployment run or block a cache.
    const shields=[];
    for(let i=0;i<starts.length;i++)for(let j=i+1;j<starts.length;j++) {
        const a=starts[i].p,b=starts[j].p,dir=normal(a,b);
        if(shields.some(s=>{
            const t=s.position.clone().sub(a).dot(s.face)/dir.dot(s.face);
            return t>0 && t<a.distanceTo(b) && add(a,dir,t).distanceTo(s.position)<s.r && screens(s.pieces,a,b);
        }))continue;
        let placed=false;
        for(const t of [.069,.931,.145,.855,.26,.74,.39,.61,.5]) {
            const position=a.clone().lerp(b,t);
            if(!inside(position,180) || !clear(position,position,130))continue;
            const along=dir.clone().cross(up).normalize().applyAxisAngle(dir,spin(random,1.3));
            const width=between(random,300,448);
            const pieces=[];
            belt(pieces,'pocket-'+i+'-'+j,position,along,dir,width,width*1.52,true);
            const boxes=pieces.map(pieceBox);
            if(boxes.some(o=>!fits(o,lanes)) || !screens(pieces,a,b))continue;
            field.pieces.push(...pieces);
            shields.push({position,face:dir,r:width*.22,pieces});
            bodies.push(...boxes);
            placed=true;
            break;
        }
        if(!placed)return;
    }
    return starts.map(s=>({position:s.p.toArray(),aim:s.aim.toArray()}));
}

function exits(field,starts,random) {
    const {sites,bodies,clear,lanes}=field, gates=[];
    const turn=random()*2*Math.PI;
    for(const [i,id] of ['A','D','B','E','C'].entries()){
        const slip=id==='D'||id==='E';
        for(let trial=0;trial<54;trial++) {
            const t=turn+i*2*Math.PI/5+spin(random,trial<25?.48:2.8);
            const p=new Vector3(Math.sin(t),spin(random,.6),Math.cos(t)).setLength(between(random,4000,4360)).add(center);
            if(sites.some(s=>s.slots.some(slot=>slot.distanceTo(p)<1830)))continue;
            if(starts.some(s=>vec(s.position).distanceTo(p)<1800) || gates.some(g=>p.distanceTo(g.p)<2250))continue;
            const inward=normal(p,center);
            const axis=slip?inward.clone().cross(up).normalize().applyAxisAngle(inward,spin(random,.65)):inward;
            const a=add(p,axis,-(slip?630:390)), b=add(p,axis,630);
            if(!inside(a,30)||!inside(b,30)||!clear(a,b,203)||!fits({position:p,radius:245},lanes))continue;
            const pieces=[];
            const face=slip?inward:axis.clone().cross(up).normalize().applyAxisAngle(axis,spin(random,Math.PI));
            belt(pieces,id+'-port',add(p,face,228),axis,face,375,535);
            face.applyAxisAngle(axis,between(random,2.1,3.8));
            belt(pieces,id+'-keel',add(add(p,face,265),axis,95),axis,face,318,370);
            const boxes=pieces.map(pieceBox);
            // Project the full box onto the outward radial direction.
            // Unlike expanding every local half extent by the aperture
            // radius this also fits the sharply rolled, torn corners.
            if(boxes.some(o=>{
                const radial=o.position.clone().sub(p).projectOnPlane(axis);
                const r=radial.length(), local=radial.normalize().applyQuaternion(o.inverse);
                const h=o.size;
                return r-Math.abs(local.x)*h.x-Math.abs(local.y)*h.y-Math.abs(local.z)*h.z<160 || !fits(o,lanes);
            }))continue;
            if(slip && !screens(pieces,center,p))continue;
            bodies.push(...boxes,{position:p,radius:200});
            field.pieces.push(...pieces);
            lanes.push({a,b,r:180});
            gates.push({id,p,axis:axis.toArray(),ports:slip?[a,b]:[b],slip});
            break;
        }
        if(gates.length<=i)return;
    }
    return gates;
}

function connect(field,from,to,random,open) {
    const {clear,lanes}=field, covered=Boolean(open);
    const pairs=[];
    for(const a of from.ports)for(const b of to.ports) {
        const d=from.p.distanceTo(a)+a.distanceTo(b)+b.distanceTo(to.p);
        pairs.push({a,b,d});
    }
    pairs.sort((a,b)=>a.d-b.d);
    const limit=open ? length(open)*1.61 : from.p.distanceTo(to.p)*2.12;
    let best,distance=limit;
    for(const {a,b,d} of pairs){
        if(d>distance)break;
        if(covered && a.distanceTo(b)<1180)continue;
        const path=[from.p,a,b,to.p];
        if(!covered && clear(a,b,reach)) {best=path;break;}
        const axis=normal(a,b), side=axis.clone().cross(up).normalize().applyAxisAngle(axis,random()*Math.PI*2);
        for(let i=0;i<10;i++){
            const offset=Math.min(1930,Math.max(620,a.distanceTo(b))*(covered?.48:.23)*(i<5?1:1.55));
            side.applyAxisAngle(axis,2.39996323);
            const c=add(a.clone().lerp(b,.33),side,offset);
            const e=add(a.clone().lerp(b,.68),side,offset*.86);
            if(!inside(c,90)||!inside(e,90))continue;
            const via=[from.p,a,c,e,b,to.p], size=length(via);
            if(size>distance || (covered && size<length(open)*1.10))continue;
            if(!clear(a,c,reach) || !clear(c,e,reach) || !clear(e,b,reach))continue;
            best=via;
            distance=size;
            break;
        }
    }
    if(!best)return;
    for(let i=1;i<best.length;i++)lanes.push({a:best[i-1],b:best[i],r:reach});
    return best;
}

function courses(field,gates,random) {
    const {sites,clear}=field, routes=[];
    // Only the pre-swept spokes may enter their own hull's envelope.
    for(const s of sites) {
        s.ports=s.ports.filter(p=>clear(s.p,p,36,s.body) && clear(p,p,reach));
        if(!s.ports.length)return;
    }
    const addRoute=(from,to,points,covered=false)=>{
        const list=to.slip?(to.lanes??=[]):routes;
        list.push({from:from.id,to:to.id,points,covered:covered||!!to.slip});
    };
    function pair(from,to,second=false){
        const fast=connect(field,from,to,random);
        if(!fast)return false;
        const sheltered=second&&connect(field,from,to,random,fast);
        if(second&&!sheltered)return false;
        addRoute(from,to,fast);
        if(sheltered)addRoute(from,to,sheltered,true);
        return true;
    }
    for(const [a,b,covered] of [[0,1,true],[0,2,true],[1,3,true],[0,3],[1,2]]) {
        if(!pair(sites[a],sites[b],covered))return;
    }
    pair(sites[2],sites[3]);
    for(const s of sites.slice(4)){
        let n=0;
        const byRange=(a,b)=>a.p.distanceToSquared(s.p)-b.p.distanceToSquared(s.p);
        for(const target of sites.slice(0,4).sort(byRange)){
            if(pair(target,s)&&++n===2)break;
        }
        if(n<2)return;
    }
    // A ridge line or a short hop along an escort wing changes which
    // wrecks can be bypassed altogether.
    for(const [a,b] of [[4,5],[4,6],[5,7],[6,7]])if(random()<.52)pair(sites[a],sites[b]);
    for(const g of gates){
        let n=0;
        const byRange=(a,b)=>a.p.distanceToSquared(g.p)-b.p.distanceToSquared(g.p);
        for(const s of [...sites].sort(byRange)) {
            if(pair(s,g,!g.slip&&n<2)&&++n===3)break;
        }
        if(n<3)return;
    }
    for(const path of [...routes,...gates.flatMap(g=>g.lanes??[])]) {
        path.points=path.points.map(p=>p.toArray());
    }
    return routes;
}

export function assembleDrift(base,seed,reason) {
    const random=seededRandom(seed), fail=why=>{if(reason)reason[why]=(reason[why]??0)+1;};
    const field=flotilla(random,base);
    if(!field)return fail('placement');
    const {bodies,sites}=field;
    const lanes=field.lanes=[];
    field.pieces=[];
    field.clear=(a,b,r,skip)=>{
        for(const body of bodies)if(body!==skip && intersects(a,b,body,r))return false;
        return true;
    };
    if(!fittings(field,random))return fail('fittings');
    const starts=launches(field,random);
    if(!starts)return fail('launches');
    const gates=exits(field,starts,random);
    if(!gates)return fail('gates');
    const compartment=carrierNiche(field);
    if(!compartment)return fail('compartment');
    for(const s of sites) {
        s.anchor=outsideAnchor(s.p,bodies,lanes,random,138,s.body?880:500);
        if(!s.anchor)return fail('anchor');
    }
    const routes=courses(field,gates,random);
    if(!routes)return fail('routes');
    const exit=g=>({id:g.id,position:g.p.toArray(),axis:g.axis,...(g.slip?{lanes:g.lanes}:{})});
    field.layout={starts,compartment,
        sites:sites.map(({id,p,slots,access,anchor,passage})=>({id,position:p.toArray(),slots:slots.map(v=>v.toArray()),access,anchor,passage})),
        gates:gates.filter(g=>!g.slip).map(exit),slips:gates.filter(g=>g.slip).map(exit),routes};
    if(!connectedChart(field.layout))return fail('detour');
    // Two guaranteed ways to break off the central run, from
    // different turns and in different planes.
    const spine=routes.find(r=>r.covered && r.from==='carrier' && r.to==='battleship');
    const escapes=field.layout.escapes=[];
    for(const i of [2,3]){
        const a=vec(spine.points[i]), along=normal(vec(spine.points[i-1]),vec(spine.points[i+1]));
        const dir=up.clone().projectOnPlane(along).normalize().multiplyScalar(i===2?1:-1);
        for(let t=0;t<12;t++){
            const b=add(a,dir,600);
            if(field.clear(a,b,reach) && inside(b,70)){
                lanes.push({a,b,r:reach});
                escapes.push([a.toArray(),b.toArray()]);
                break;
            }
            dir.applyAxisAngle(along,2.4);
        }
    }
    if(escapes.length!==2)return fail('escapes');
    if(!bankDriftRoutes(field,random))return fail('cover');
    if(!approachLanes(field))return fail('approaches');
    return field;
}
