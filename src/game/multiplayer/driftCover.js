import { angles, fits, fixedPiece, pieceBox } from './driftGeometry.js';
import { Euler, Line3, Matrix4, Quaternion, Vector3 } from '../../../vendor/three.module.min.js';
import { DEPLOYMENT_DISTANCE } from '../jumpArrival.js';
import { seededRandom } from '../random.js';

const vector = point => new Vector3(...point);
const up = new Vector3(0,1,0);

// Reserve pilot-sized lanes through the seeded loose fragments, including
// the full swept reach of each moving piece over the fifteen-minute raid.
// Attached fittings and the actual wreck hulls are fixed. The paths around
// those are authored and tested against the meshes, never cut out here.
function clearLanes(pieces, { layout:{ starts, gates, slips, sites, routes, compartment:niche }, spine }) {
    const lanes = [];
    function reserve(a, b, radius) {
        lanes.push({line:new Line3(vector(a),vector(b)), radius});
    }
    for (const { points } of [...routes,...slips.flatMap(s=>s.lanes)]) {
        for (let i=1; i<points.length; i++) reserve(points[i-1], points[i], 58);
    }
    for (const { position, slots } of sites) {
        for (const slot of slots) reserve(position,slot,85);
    }
    for (const { position, aim } of starts) {
        const back = vector(position).sub(vector(aim)).setLength(DEPLOYMENT_DISTANCE);
        reserve(vector(position).add(back).toArray(),aim,95);
    }
    // Two ways out beside the central turn and a dive behind the bow.
    for (const [i, offset] of [[4,[-600,0,0]], [4,[0,600,0]], [7,[0,-600,0]]]) {
        const p = spine.points[i];
        reserve(p,vector(p).add(vector(offset)).toArray(),58);
    }
    for (const { position, axis } of [...gates,...slips]) {
        const d = vector(axis).multiplyScalar(375);
        reserve(vector(position).sub(d).toArray(),vector(position).add(d).toArray(),175);
    }
    for (const {anchor} of sites) if(anchor) reserve(anchor.position,anchor.position,130);
    if(niche) reserve(niche.position,vector(niche.position).addScaledVector(vector(niche.normal),390).toArray(),158);
    const p = new Vector3(), nearby = new Vector3();
    return pieces.filter(piece => {
        if (piece.attachedWreckId && !piece.id.startsWith('command-break-scatter-')) return true;
        p.fromArray(piece.position);
        const reach = Math.hypot(...piece.halfExtents) + (piece.moving ? Math.hypot(...piece.drift)*900 : 0);
        for (const {line,radius} of lanes) {
            line.closestPointToPoint(p,true,nearby);
            if (nearby.distanceToSquared(p) < (reach+radius)**2) return false;
        }
        return true;
    });
}

// A torn belt of armour. Its local Z follows the wreckage, Y faces the
// exposed approach. The plates overlap at a broken beam, leaving the other
// faces open. These are ordinary graveyard instances with real triangle
// collision, including the chipped edges and gaps around the machinery.
export function belt(pieces, id, centre, along, facing, width, length, torn = false) {
    const z = along.clone().normalize(), x = facing.clone().cross(z).normalize();
    const y = z.clone().cross(x);
    const frame = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,z));
    function part(name, kind, offset, scale, tilt, finish = 'structure') {
        const position = vector(offset).applyQuaternion(frame).add(centre).toArray();
        const q = frame.clone().multiply(new Quaternion().setFromEuler(new Euler(...tilt)));
        pieces.push(fixedPiece(id+'-'+name,kind,position,angles(q),scale,finish));
    }
    // Keep a recognisable break at each location across raids. Alternate
    // exposed fuel lines with boxy drive machinery on the surviving ribs.
    const damage = seededRandom(id);
    const depth = width*.26, side = damage() < .5 ? 1 : -1;
    part('armour','panel', [0,0,-.17*length], [width,depth,.7*length], [.04,-.09,.025]);
    part('lip','panel', [.045*width,.02*width,.2*length], [.91*width,depth,.65*length], [-.08,.12,.14]);
    if (torn) return;
    part('beam','girder', [-.18*width*side,-.04*width,-.05*length], [.06*width,.08*width,1.08*length], [.025,-.04*side,.08]);
    if (damage() < .5) {
        part('drive','machinery', [.24*width*side,-.045*width,-.19*length], [.25*width,.13*width,.30*length], [.02,-.08,.04], 'machinery');
    } else {
        for (const [i,r] of [.08,.24].entries()) {
            part('tank-'+i,'vessel', [r*width*side,-.046*width,-.16*length], [.128*width,(.32+damage()*.18)*length,.128*width], [1.56,0,.03]);
        }
    }
    part('peel','shard', [-.38*width*side,.01*width,.27*length], [.35*width,depth,.46*length], [-.09,-.38*side,-.47*side], 'metal');
}

export function fitDriftCover(graveyard, plan, center) {
    const pieces = clearLanes(graveyard, plan);
    const { layout, spine, upper, lower, nw, ne, sw, se, gateA, gateB, gateC } = plan;
    const inward = position => vector(center).sub(vector(position)).normalize();
    for (const [i,{position}] of layout.starts.entries()) {
        const normal = inward(position);
        // The high patrol departs across the carrier's port quarter.
        if (i===4) normal.applyAxisAngle(up,-.62);
        const tangent = up.clone().cross(normal).applyAxisAngle(normal,(i%3-1)*.14);
        belt(pieces,'pocket-'+i,vector(position).addScaledVector(normal,i<4?208:160),tangent,normal,i<4?348:272,i<4?606:440);
    }
    for (const gate of [...layout.gates,...layout.slips]) {
        const axis = vector(gate.axis);
        const face = layout.slips.includes(gate) ? inward(gate.position) : axis.clone().cross(up).normalize().applyAxisAngle(axis,.38);
        const p = vector(gate.position);
        belt(pieces,gate.id+'-port',p.clone().addScaledVector(face,219),axis,face,354,504);
        face.applyAxisAngle(axis,2.52);
        belt(pieces,gate.id+'-keel',p.addScaledVector(face,268).addScaledVector(axis,125),axis,face,281,326);
    }

    // Stagger the armour around the outside of each bend. A pilot can
    // peel away between banks or dive under them to cut across open space.
    function bank(path, leg, side, width, length, fraction = .5, torn = false, fold = 0) {
        const a = vector(path.points[leg]), b = vector(path.points[leg+1]);
        const along = b.clone().sub(a).normalize();
        const face = vector(side).projectOnPlane(along).normalize();
        const mid = a.lerp(b,fraction);
        const centre = mid.clone().addScaledVector(face,torn ? 118 : 130);
        const id = path.from+'-'+path.to+'-'+leg+(torn ? '-skin' : '');
        belt(pieces,id,centre,along,face,width,length,torn);
        if (fold) {
            const flank = face.applyAxisAngle(along,fold);
            belt(pieces,id+'-flank',mid.addScaledVector(flank,135),along,flank,width*.92,length*.91,true);
        }
    }
    bank(spine,2,[1,1,.6],460,720);
    bank(spine,2,[-1,.3,0],446,545,.48,true);
    bank(spine,3,[1,.3,.2],392,516);
    bank(spine,3,[-.4,-1,-1],358,434,.59,true);
    bank(spine,4,[1,.6,0],505,715);
    bank(spine,4,[-1,.2,0],436,573,.65,true);
    bank(spine,5,[.3,1,.1],427,560);
    bank(spine,5,[.5,-1,-.2],487,610,.53,true);
    bank(spine,7,[0,1,-.2],397,567);
    bank(spine,8,[1,1,0],355,494,.34,true);
    bank(upper,2,[0,.2,1],356,410);
    bank(upper,4,[0,1,.3],465,774);
    bank(upper,4,[.15,-1,-.4],490,732,.56,true);
    bank(upper,5,[0,1,.3],451,790);
    bank(upper,5,[.2,-1,.3],424,637,.38,true);
    bank(upper,6,[0,-1,.3],340,525);
    bank(upper,6,[.2,0,-1],400,480,.46,true);
    bank(lower,2,[.2,.7,1],435,615);
    bank(lower,2,[0,.2,-1],412,549,.54,true);
    bank(lower,3,[0,1,.35],510,732);
    bank(lower,3,[0,-.7,-1],440,557,.35,true);
    bank(lower,4,[0,1,.55],422,518);
    bank(lower,5,[0,.45,-1],388,380);
    bank(nw,2,[0,-1,.2],425,770);
    bank(ne,2,[-1,0,.4],371,480);
    bank(sw,2,[0,1,.35],423,863);
    bank(se,2,[0,.7,-1],375,790);

    // Long strips of detached plating hide the run-in from two bearings.
    // Leave the last stretch exposed to anyone already at the ring.
    bank(gateA,3,[1,0,.2],486,765,.53,true,2.38);
    bank(gateA,4,[0,.5,1],517,935,.5,true,-2.62);
    bank(gateA,5,[0,-1,-1],446,507,.36,true);
    bank(gateB,2,[1,.6,0],479,690,.58,true,-2.56);
    bank(gateB,3,[1,.3,0],520,831,.5,true,2.34);
    bank(gateB,4,[.6,0,1],461,680,.38,true);
    bank(gateC,3,[0,1,-1],448,842,.5,true,2.6);
    bank(gateC,4,[.2,.7,-1],529,755,.5,true,-2.23);
    bank(gateC,5,[0,1,0],365,360,.32,true);
    return pieces;
}

// A corridor bends between two wreck mouths. Line both sides of the
// exposed legs with overlapping runs, then peel the metal away in the
// opposite direction on the next turn. Never cover another pilot's lane.
export function bankDriftRoutes(field,random) {
    const {layout,lanes,pieces}=field;
    for(const route of layout.routes) {
        if(!route.covered)continue;
        const {points,from,to}=route;
        const roll=random()*Math.PI*2;
        let banks=0;
        for(let i=1;i<points.length-2;i++){
            const start=vector(points[i]), end=vector(points[i+1]);
            const distance=start.distanceTo(end);
            const along=end.clone().sub(start).normalize();
            const face=along.clone().cross(up).normalize().applyAxisAngle(along,roll+i*.67);
            const n=Math.max(1,Math.ceil(distance/850));
            for(let k=0;k<n;k++) {
                const mid=start.clone().lerp(end,(k+.5)/n);
                const length=Math.max(270,Math.min(distance/n*(1+random()*.23),990));
                for(let j=0;j<2;j++) {
                    face.applyAxisAngle(along,2.4+random()*.61);
                    for(let attempt=0;attempt<5;attempt++) {
                        const centre=mid.clone().addScaledVector(face,119+attempt*10);
                        const group=[];
                        const width=(420+random()*110)*(attempt>=3?.75:1);
                        belt(group,from+'-'+to+'-'+i+'-'+k+'-'+j,centre,along,face,width,length,j===1 || k>0 || attempt>0);
                        const boxes=group.map(pieceBox);
                        if(boxes.every(b=>fits(b,lanes))){
                            field.bodies.push(...boxes);
                            pieces.push(...group);
                            banks++;
                            break;
                        }
                        face.applyAxisAngle(along,1.96);
                    }
                }
            }
        }
        if(banks<2)return false;
    }
    return true;
}

export function fitRaidDebris(graveyard,{motions,lanes,pieces}) {
    const retained=[];
    for(const source of graveyard) {
        let p=source;
        const motion=motions.get(source.attachedWreckId);
        if(motion) {
            p={...source,position:motion.point(source.position),rotation:motion.pose(source.rotation)};
            if(p.interiorPart || p.id.startsWith('structure-')){
                retained.push(p);
                continue;
            }
        }
        const radius=Math.hypot(...p.halfExtents)+(p.moving ? Math.hypot(...p.drift)*900 : 0);
        if(fits({position:vector(p.position),radius},lanes))retained.push(p);
    }
    return retained.concat(pieces);
}
