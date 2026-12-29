// Shared pilot station. Hestia keeps its original pressure frame. Each of
// the other hulls supplies its own glazing, hardware and cabinet fittings.
import * as THREE from 'three';
import {finishStartupWork} from '../startupWork.js';
import {harnessSmokeSteps} from './cockpitSmoke.js';
import {deckPainter} from './deckPaint.js';
import {
    WIDTH, HEIGHT, FOCAL, CX, CY, MIRROR, rng, clamp,
    mix, rgb, dim, enamel, V, at, PAINT, PAINT_DARK, PAINT_DEEP,
    IVORY, IVORY_LIGHT, IVORY_DARK, STEEL, STEEL_DARK, BRASS, RUBBER, BLACK,
    RED, OCHRE, AMBER, TEAL, GREEN, plateTextureSteps, edgeTexture, ccw,
    inset, lift, circle, cut, box, Deck, panel, indicator,
    boxAt, switchPanel, receiver,
} from './flightDeckKit.js';

// ------------------------------------------------------------------ assemblies
const MONITORS = [
    {id: 'own', x0: 374, x1: 767, glass: [416, 625, 734, 809], corner: [26, 8, 6, 6]},
    {id: 'radar', x0: 769, x1: 1101, glass: [800, 627, 1070, 809], corner: [8, 8, 6, 6]},
    {id: 'target', x0: 1103, x1: 1480, glass: [1135, 625, 1439, 809], corner: [8, 26, 6, 6]},
];
const FRONT = 874;

function* monitorBank(k, style) {
    const loop = (x0, y0, x1, y1, c, d) => lift(cut(x0, y0, x1, y1, c).map(([x, y]) => { const p = at(x, 2 * CY - y, d); return [p.x, p.y]; }), -d);
    // cut() counts y upwards, so rows are mirrored about the view centre first.
    const rect = (x0, top, x1, bottom, c, d) => loop(x0, 2 * CY - bottom, x1, 2 * CY - top, c, d);
    const screens=k.screens={};
    for (const m of MONITORS) {
        yield;
        const [trim,high,low] = (style?.bezel ?? [IVORY,IVORY_LIGHT,IVORY_DARK]).map(c=>enamel(c,'bezel'));
        const [gx0, gy0, gx1, gy1] = m.glass, bezel = (grow, d, c) => rect(gx0 - grow, gy0 - grow, gx1 + grow, gy1 + grow, c, d);
        const seat = bezel(22.5, FRONT, 11);
        const screen=style?.screen(m);
        if(screen)screens[m.id]=screen;
        if(style)style.housing(k,m,rect,screen
            ?seat.map(p=>V(...p).applyMatrix4(screen.matrix).toArray()):seat);
        else{
            const c = m.corner, shell = i => c.map(v => Math.max(1, v - i * .55));
            const face = rect(m.x0 + 9, 592, m.x1 - 9, 836, shell(9), FRONT), lip = rect(m.x0, 584, m.x1, 846, c, FRONT + 11);
            const back = lip.map(p => [p[0], p[1], -1010]);
            k.offset = [k.random(), k.random()];
            k.loft('paint', back, lip, PAINT_DEEP, PAINT_DARK);
            k.loft('edge', lip, face, PAINT);
            k.loft('paint', face, seat, PAINT, PAINT_DARK);
        }
        const insert=()=>{
            // Bezel: black joint, bright outer bevel, worn flat, shaded inner bevel, gasket.
            k.loft('metal', seat, bezel(20, FRONT + 2, 10), BLACK);
            k.loft('metal', bezel(20, FRONT + 2, 10), bezel(16.5, FRONT - 9, 9), dim(trim, .62), high);
            k.loft('metal', bezel(16.5, FRONT - 9, 9), bezel(15.4, FRONT - 10, 8.6), high);
            k.loft('metal', bezel(15.4, FRONT - 10, 8.6), bezel(8.6, FRONT - 10, 6), trim, dim(trim, .9));
            k.loft('metal', bezel(8.6, FRONT - 10, 6), bezel(7.6, FRONT - 9, 5.6), dim(high, .9));
            k.loft('metal', bezel(7.6, FRONT - 9, 5.6), bezel(4.4, FRONT + 4, 4), low, dim(low, .35));
            k.loft('metal', bezel(4.4, FRONT + 4, 4), bezel(1, 899, 2), 0x171a22, BLACK);
            // The phosphor edge lights the recess, fading across the lip.
            const spill = m.id === 'target' ? [.082,.031,.003,0] : [.004,.057,.077,0];
            k.loft('veil', bezel(15, FRONT - 11, 8), bezel(2, FRONT - 11, 2), [0,0,0,0],spill);
            const g = bezel(4, 900, 1);
            k.loft('light', g, bezel(-26, 900, 1), 0x02040a, 0x040b14);
            k.cap('light', bezel(-26, 900, 1), 0x040b14);
            for (const [x, y] of [[gx0 - 8, gy0 - 8], [gx1 + 8, gy0 - 8], [gx0 - 8, gy1 + 8], [gx1 + 8, gy1 + 8]]) { const p = at(x, y, FRONT - 10); k.bolt(p.x, p.y, p.z, 2.7, 0xb8a88a); }
            // The paint is worn through around the cassette pulls.
            for (const fraction of [.22,.78]) {
                const p=at(mix(gx0,gx1,fraction),gy1+14,FRONT-12);
                k.move(p.x,p.y,p.z,()=>{
                    for(const s of [-1,1])k.cap('metal',lift(boxAt(s*18,s,6,1.3),0),dim(STEEL,.8));
                });
            }
            // Extraction lugs hold each display cassette in its bay.
            for (const t of [.22, .78]) for (const [y, s] of [[gy1 + 13, 1]]) {
                const p = at(mix(gx0, gx1, t), y, FRONT - 8);
                k.move(p.x, p.y, p.z, () => { k.plate(box(30, 9, 2.4), 5, {kind: 'metal', color: STEEL_DARK, bevel: 1.5, shadow: 3}); k.cap('metal', lift(box(17, 2.2, .4), 5.4), BLACK); });
            }
        };
        if(screen)k.within(screen.matrix,insert);
        else insert();
    }
    const front = (x, y, build, d = FRONT) => { const p = at(x, y, d); k.move(p.x, p.y, p.z, build); };
    // Outer shoulders and the ribbed heat sinks between the bays.
    for (const [x, y] of [[385, 632], [385, 716], [385, 804], [1470, 632], [1470, 716], [1470, 804]]) front(x, y, () => k.bolt(0, 0, 0, 3.7));
    if(style)style.link(k);
    else for (const x of [768, 1102]) {
        for (const y of [614, 820]) front(x, y, () => { k.plate(box(19, 17, 3), 4, {bevel: 1.6, shadow: 3}); k.bolt(0, 0, 4, 3.6); }, FRONT);
        for (let i = 0; i < 17; i++) front(x, 632 + i * 10.6, () => {
            k.plate(box(17, 6.4, 1.2), 5.5, {kind: 'metal', color: 0x42526f, bevel: 1.5, shadow: 0, line: .9});
        }, FRONT + 2);
    }
    front(533, 595, () => k.print(k.sheet.label('OWN SHIP'), 0, 0));
    front(935, 597, () => k.print(k.sheet.label('RADAR'), 0, 0));
    front(1321, 595, () => k.print(k.sheet.label('TRACK'), 0, 0));
    for (const x of [482, 584, 1270, 1372]) front(x, 595, () => k.rivet(0, 0));
    for (const x of [812, 868, 1002, 1058]) front(x, 598, () => k.rivet(0, 0));

    if(style?.split)return;
    // Lower crash rail, nearer to the pilot than the displays.
    const a = at(352, 844, 846), b = at(1502, 844, 846);
    k.beam(a, b, 26, 40, {seal: false, color: PAINT_DARK});
    const rail = (x, build) => { const p = at(x, 844, 845.5); k.move(p.x, p.y, p.z, build); };
    for (const x of [575, 1287]) rail(x, () => { k.plate(cut(-62, -13, 62, 11, 7), 5, {bevel: 2.5, shadow: 5}); k.lamp(-24, 2.5, 5, 24, 5, AMBER); k.lamp(24, 2.5, 5, 24, 5, TEAL); for (const s of [-1, 1]) k.bolt(s * 52, 0, 5, 3); });
    rail(935, () => { k.plate(cut(-46, -13, 46, 11, 7), 5, {bevel: 2.5, shadow: 5}); k.lamp(0, 2.5, 5, 28, 5, AMBER); for (const s of [-1, 1]) k.bolt(s * 34, 0, 5, 3); });
    for (const x of [410, 470, 690, 768, 830, 1040, 1102, 1170, 1392, 1450]) rail(x, () => k.bolt(0, 1, 0, 3.4));
}

/** Glareshield between the display bank and the windscreen sill. */
function glareshield(k) {
    const near = 886, far = 1050, deck = panel(at(420, 586, near), at(1434, 586, near), at(935, 549, far));
    k.within(deck.matrix, () => {
        const P = deck.poly;
        k.cap('paint', ccw(P([[404, 590], [1450, 590], [1372, 541], [486, 541]])), PAINT_DEEP, 0);
        for (const m of [x => x, x => MIRROR - x]) {
            const L = points => P(points.map(([x, y]) => [m(x), y]));
            // The annunciator brackets bolt to the glare shield, clear of the display cassettes.
            k.plate(L([[548, 583], [770, 583], [776, 553], [566, 553]]), 5, {bevel: 3, color: PAINT_DARK});
            for (const x of [560, 759]) k.bolt(...deck.hit(m(x), 578), 5, 3.5);
            k.plate(L([[424, 585], [520, 585], [540, 552], [470, 556]]), 4, {bevel: 3, color: PAINT_DARK});
        }
    });
    // A braided loom crosses the shield behind the cowl and drops into each side.
    for (const [r, y, d, c] of [[4.2, 551, 1010, 0x8e4632], [3.8, 554.5, 1000, 0x3b4b6c]]) k.tube([at(548, y + 2, d), at(660, y - 1, d), at(800, y + 1.5, d), at(935, y, d), at(1070, y + 1.5, d), at(1196, y - 1, d), at(1306, y + 2, d)], r, c, {steps: 30, sides: 6, bands: 6});

    // Cowl that carries the hyperdrive plate.
    const c = at(935, 568, 880);
    k.move(c.x, c.y, c.z, () => {
        k.loft('paint', lift(cut(-152, -22, 152, 24, [22, 22, 2, 2]), -64), lift(cut(-152, -22, 152, 24, [22, 22, 2, 2]), -3), dim(PAINT_DARK, .5), PAINT_DARK);
        k.plate(cut(-152, -22, 152, 24, [22, 22, 2, 2]), 7, {z: -3, bevel: 4, shadow: 0});
        k.tray(cut(-131, -17, 131, 19, 6), 6, {z: 4, floor: 0x3a4256});
        for (let i = -5; i <= 5; i++) k.move(i * 21, 1, 4.8, () => k.plate(box(12, 22, 2), 2.5, {kind: 'metal', color: 0x222a3b, bevel: 1, shadow: 0, line: 0}));
        for (const s of [-1, 1]) { k.bolt(s * 141, -9, 4, 4); k.rivet(s * 138, 10, 4, 2); }
    });
}

// Two inward-facing annunciators. Build the lens and its live HUD surface
// from the same plane so the lettering follows the foreshortening of the case.
function annunciator(k, x) {
    const y = 551, depth = 900, w = 120, h = 34;
    const origin = at(x, y, depth);
    const mount = new THREE.Matrix4().lookAt(V(0, 0, 0), origin, V(0, 1, 0)).setPosition(origin);
    k.within(mount, () => {
        const caseFace = cut(-81, -26, 81, 26, [10, 10, 4, 4]);
        k.loft('paint', lift(caseFace, -54), lift(caseFace, -10), PAINT_DEEP, PAINT_DARK);
        k.plate(caseFace, 8, {z: -10, bevel: 4, shadow: 0});
        k.plate(box(134, 44, 5), 3, {z: -2, kind: 'metal', color: STEEL_DARK, bevel: 2, shadow: 3});
        k.tray(box(w + 6, h + 6, 3), 3, {z: 1, floor: BLACK, kind: 'metal', rim: 1.6});
        for (const side of [-1, 1]) {
            k.bolt(side * 73, 0, -2, 3.6);
            k.move(side * 54, -28, -24, () => k.plate(box(23, 16, 2), 19, {bevel: 2, shadow: 0}));
        }
    });
    // Map a CSS pixel from the centre of the lens onto the camera plane.
    // The fourth row supplies the perspective divide across the glass.
    const e = mount.elements;
    return (sx, sy) => {
        const dx = x - CX, dy = y - CY;
        const matrix = [
            (FOCAL*e[0] + dx*e[2])/depth, (dy*e[2] - FOCAL*e[1])*sy/(sx*depth), 0, -e[2]/(sx*depth),
            -(FOCAL*e[4] + dx*e[6])*sx/(sy*depth), (FOCAL*e[5] - dy*e[6])/depth, 0, e[6]/(sy*depth),
            0,0,1,0, 0,0,0,1,
        ];
        return {x:(x-w/2)*sx, y:(y-h/2)*sy, width:w*sx, height:h*sy, transform:'matrix3d('+matrix.join(',')+')'};
    };
}

/** Canopy: sill, corner castings, raked pillars, header and roof members. */
function* canopy(k) {
    const S = [x => x, x => MIRROR - x];
    k.beam(at(498, 543, 1062), at(1356, 543, 1062), 20, 20, {bevel: .32});
    for (const x of [640, 780, 935, 1090, 1230]) k.sleeve(at(498, 543, 1062), at(1356, 543, 1062), (x - 9 - 498) / 858, (x + 9 - 498) / 858, 18, {bolts: 1, height: 3});
    for(const [side,m] of S.entries()){
        yield;
        const foot = at(m(497), 531, 1036), knee = at(m(22), 172, 652), brow = at(m(332), 78, 636);
        // Castings stand on two legs bolted to the bank.
        k.beam(at(m(503), 538, 998), at(m(441), 588, 878), 25, 18, {seal: false, bevel: .34});
        k.beam(at(m(507), 538, 992), at(m(624), 586, 872), 22, 18, {seal: false, bevel: .34});
        for (const x of [441, 624]) { const p = at(m(x), 590, 868); k.move(p.x, p.y, p.z, () => { k.plate(box(44, 15, 4), 6, {bevel: 2.5}); k.bolt(-14, 0, 6, 3.6); k.bolt(14, 0, 6, 3.6); }); }
        // Pillar with a bonded wear strip.
        k.beam(foot, knee, 29, 26, {bevel: .3});
        k.beam(knee, brow, 27, 24, {bevel: .3});
        k.beam(knee, at(m(-90), 236, 520), 25, 22, {bevel: .3});
        k.beam(brow, at(m(236), -70, 520), 21, 20, {bevel: .3, low: PAINT_DEEP});
        const casting = at(m(496), 531, 986);
        k.move(casting.x, casting.y, casting.z, () => {
            k.loft('paint', lift(cut(-34, -26, 34, 27, 15), -30), lift(cut(-34, -26, 34, 27, 15), -2), PAINT_DEEP, PAINT_DARK);
            k.plate(cut(-34, -26, 34, 27, 15), 12, {z: -4, bevel: 7, shadow: 0});
            indicator(k,'caution',0,3,28,8,AMBER,8);
            for (const s of [-1, 1]) k.bolt(s * 16, -13, 8, 3.2);
        });
        for (const [t0, t1] of [[.17, .25], [.52, .56], [.86, .93]]) k.sleeve(foot, knee, t0, t1, 30, {height: 5, bolts: t1 - t0 < .05 ? side : 2}); // the oxygen line covers the left one
        k.sleeve(knee, brow, .02, .14, 31, {height: 6}); k.sleeve(knee, brow, .87, .99, 31, {height: 6}); k.sleeve(knee, brow, .48, .52, 28, {height: 4, bolts: 1});
        const joint = at(m(24), 172, 640);
        k.move(joint.x, joint.y, joint.z, () => { k.plate(box(48, 44, 13), 9, {bevel: 5, shadow: 0}); k.bolt(0, 0, 9, 6.5); for (const [x, y] of [[-13, 13], [13, 13], [-13, -13], [13, -13]]) k.rivet(x, y, 9, 2.2); });
        if (side === 0) {
            // Oxygen line clipped along the left pillar.
            k.within(k.axis(foot, knee), () => {
                const length = foot.distanceTo(knee), y = 3;
                const run = Array.from({length: 7}, (_, i) => V(length * (.27 + i * .097), y + (i % 2 ? 1.4 : -1), 5));
                k.tube(run, 3.8, 0xc3c6c4, {steps: 20, sides: 6});
                for (const t of [.27, .41, .62, .77, .85]) k.move(length * t, y, 0, () => { k.plate(box(11, 15, 2), 9.4, {kind: 'metal', color: STEEL_DARK, bevel: 2, shadow: 3}); k.bolt(0, -4, 9.4, 2); });
            });
        } else {
            // Grab handle and a plated repair on the right one.
            k.within(k.axis(foot, knee), () => {
                const length = foot.distanceTo(knee), h0 = length * .6, h1 = length * .82;
                k.tube([V(h0, 0, 0), V(h0 + 4, 0, 13), V(h0 + 16, 0, 19), V((h0 + h1) / 2, 0, 20), V(h1 - 16, 0, 19), V(h1 - 4, 0, 13), V(h1, 0, 0)], 4.6, enamel(OCHRE,'accent'), {steps: 22, sides: 8});
                for (const x of [h0, h1]) k.move(x, 0, 0, () => { k.plate(box(22, 20, 5), 4, {kind: 'metal', color: STEEL_DARK, bevel: 2, shadow: 3}); k.bolt(-7, 0, 4, 2.4); k.bolt(7, 0, 4, 2.4); });
                k.move(length * .39, 0, 0, () => {
                    k.plate(cut(-46, -11, 44, 12, [5, 8, 4, 6]), 3, {kind: 'metal', color: enamel(0x77808d,'cover'), bevel: 1.2, shadow: 3});
                    for (const [x, y] of [[-38, 6], [-38, -6], [-12, 7], [14, -7], [36, 6], [36, -5]]) k.rivet(x, y, 3, 2, STEEL);
                });
            });
        }
    }
    yield;
    // Header arch with the roof keel and two overhead panels behind it.
    const a = at(332, 78, 636), b = at(MIRROR - 332, 78, 636);
    k.beam(a, b, 24, 24, {bevel: .3});
    for (const t of [.12, .26, .74, .88]) k.sleeve(a, b, t - .012, t + .012, 26, {bolts: 1, height: 4});
    for(const side of [-1,1])switchPanel(k,side);
    receiver(k);
    windscreen(k);
}

// Thin facets just inside the panes, with the centre of the gunsight
// completely open. Their alpha stays below the HUD obstruction threshold.
function windscreen(k){
    const random=rng(508);
    for(const sign of [-1,1]){
        const pixel=(x,y)=>{const a=at(sign<0?x:MIRROR-x,y,470);return [a.x,a.y,a.z];};
        function strip(x,y,X,Y,w,a,b=a){
            const len=Math.hypot(X-x,Y-y),u=(y-Y)*w/len,v=(X-x)*w/len;
            const points=[pixel(x,y),pixel(x+u,y+v),pixel(X+u,Y+v),pixel(X,Y)];
            if(sign*w>0)points.reverse();
            k.facet('veil',points,[a,b,b,a]);
        }
        const clear=[0,0,0,0];
        // Cool laminated edge just above the side post, and a faint
        // reflected bank of phosphor bars leaning with each outer pane.
        strip(63,165,514,506,-37,[.001,.0035,.006,.064],clear);
        strip(60,162,514,505,-2,[.002,.005,.008,.035],clear);
        strip(355,102,920,102,27,[.001,.002,.004,.046],clear);
        const tint=sign<0?[.0004,.005,.006,0]:[.005,.002,.0004,0];
        for(let i=0;i<3;i++){
            const x=195+i*16,y=389+i*10;
            strip(x,y,x+62-i*11,y-15+i*3,3,tint,clear);
        }
        strip(158,376,305,464,1.8,[.003,.004,.005,0],clear);
        // The gasket and the pinstripe on the edge of the laminated glass.
        strip(366,101,919,101,1,[.003,.006,.009,0]);
        strip(92,185,481,480,-8,[.001,.0035,.006,.045],clear);
        // Each scuff is a short broken arc, visible only in grazing sun.
        const start=k.parts.veil.color.length;
        for(let i=0;i<21;i++){
            const t=random(),x=109+t*398,y=173+t*291-random()*64;
            const dx=6+random()*21,dy=dx*(.18+random()*.65),c=.003+random()*.016;
            const lit=[c,c*.87,c*.64,0];
            strip(x,y,x+dx,y+dy,.65,lit,clear);
            if(i%3===0)strip(x+dx+2,y+dy+1,x+dx*1.6,y+dy*1.4,.65,lit,clear);
        }
        k.glints.push({start,sign,colors:k.parts.veil.color.slice(start),gain:0});
    }
}

// Pick a face from the same three points that locate each canopy member.
// Intersect the eye ray with that face, walk the glass in millimetres and
// project back through the fixed eye. The side lights sweep back towards
// the seat, while the central windscreen slopes away towards the nose.
function paneProjection(x,y,w,h){
    const px=x*WIDTH/w,py=y*HEIGHT/h,port=px<CX;
    const u=port?px:MIRROR-px;
    const point=(sx,sy,d)=>at(port?sx:MIRROR-sx,sy,d);
    const foot=point(497,531,1036),knee=point(22,172,652),brow=point(332,78,636);
    const roof=py<Math.max(78,172-(u-22)*94/310);
    const side=py>172+(u-22)*(531-172)/(497-22);
    const corner=u<332+(py-78)*(497-332)/(531-78);
    const a=side?knee:brow;
    const b=roof?point(236,-70,520):side?point(-90,236,520):corner?knee:point(MIRROR-332,78,636);
    const axis=b.clone().sub(a).normalize();
    const normal=axis.clone().cross((roof?knee:foot).clone().sub(a)).normalize();
    const across=normal.clone().cross(axis);
    const ray=at(px,py,FOCAL);
    const centre=ray.multiplyScalar(normal.dot(a)/normal.dot(ray));
    // Keep an equal physical scale across the three panes. The projective
    // denominator changes along each spoke, even within a single strike.
    axis.multiplyScalar(4.5);
    across.multiplyScalar(4.5);
    return (dx,dy,out)=>{
        const k=-FOCAL/(centre.z+dx*axis.z+dy*across.z);
        out[0]=(CX+k*(centre.x+dx*axis.x+dy*across.x))*w/WIDTH;
        out[1]=(CY-k*(centre.y+dx*axis.y+dy*across.y))*h/HEIGHT;
        return out;
    };
}

// Append damage to the metal batch in repair order. The clean shell draws
// only its original vertices. Each broken wire supplies its own projected
// spark origin to the cockpit's existing burst pool.
function* damagedHarness(k,mounts){
    // Draw ranges count indices. Lever and paint spans still address vertices.
    const count=()=>k.parts.metal.indices.length,ends=[count()],seams=[];
    const foot=at(MIRROR-497,531,1036),knee=at(MIRROR-22,172,652);
    const port=at(22,172,652),brow=at(332,78,636);
    const mount=(a,b,t,build)=>k.within(k.axis(a,b),()=>k.move(a.distanceTo(b)*t,0,0,build));
    const jacket=(points,r,color,bands=0)=>k.tube(points,r,color,{sides:6,steps:8,bands,bandColor:0x393133});
    // Jagged tracks across the finish. A charred lip runs along one side,
    // a narrow silver edge catches the light on the other.
    const random=rng(903);
    function gouge(x,y,w,h,angle,depth=FRONT-12){
        const pane=k.screens[x<760?'own':x>1107?'target':'radar'];
        const draw=()=>score(x,y,w,h,angle,depth);
        if(pane)k.within(pane.matrix,draw);
        else draw();
    }
    function score(x,y,w,h,angle,depth){
        const p=at(x,y,depth);
        k.move(p.x,p.y,p.z,()=>{
            for(let i=0;i<8;i++){
                const start=(random()*.5-.55)*w,t=(random()-.5)*h;
                const end=start+w*(.18+random()*.54),r=(.06+random()*.12)*h;
                k.cap('metal',[[start,t],[start+4,t-r],[end,t+1],[start+9,t+r]],0x110e12,i*.08);
                k.cap('metal',[[start,t],[start+4,t-r],[end,t+1]],i%2?0xa66940:0xd9c298,.75+i*.08);
            }
        },angle);
    }
    const vents=[];
    function vent(stage,size){
        const p=V(0,0,5).applyMatrix4(k.matrix);
        vents.push({x:(CX-FOCAL*p.x/p.z)/WIDTH,y:(CY+FOCAL*p.y/p.z)/HEIGHT,position:p,stage,size});
    }
    function rupture(x,y,angle,stage){
        const p=at(x,y,FRONT-13);
        k.move(p.x,p.y,p.z,()=>{
            tornPanel();
            jacket([V(-32,0,2),V(-20,6,9),V(-9,6,13),V(4,-8,8),V(27,1,2)],2.3,0xd3652c,1);
            jacket([V(-26,-2,2),V(-7,-6,9),V(13,0,13),V(27,1,3)],1.9,0x537a94);
            vent(stage,stage===3?11:13);
        },angle);
    }
    function tornPanel(){
        // Sheared edge, heat-discoloured lip and black backing plate.
        const cutout=[[-42,2],[-29,-6],[-24,-4],[-14,-10],[9,-8],[20,-11],[37,-2],[27,3],[32,7],[14,5],[2,11],[-16,6],[-28,8]];
        k.cap('metal',cutout,0x76513a,1);
        k.cap('metal',cutout.map(([x,y])=>[x*.91,y*.81]),0x100e13,1.5);
        for(const [x,y,h] of [[-25,5,8],[13,6,12],[23,-5,7],[-13,-7,4]]){
            const sign=Math.sign(y);
            const flap=[[x-8,y,2],[x,y-sign*3,h],[x+6,y,3],[x+2,y+sign*5,1]];
            if(sign<0)flap.reverse();
            k.facet('metal',flap,[rgb(0x573e34),rgb(0xffcc89),rgb(0x81796a),rgb(0x28222a)]);
        }
        for(const [x,y,w] of [[-55,1,16],[32,4,26],[-47,-4,9],[39,-5,10]])
            k.cap('metal',[[x,y],[x+w,y+2],[x+2,y+2.5]],0xbd9870,1.2);
    }
    function severed(tip,dir){
        const end=tip.clone().add(V(7*dir,-6,2));
        for(const spread of [-2,1.5])jacket([tip,V(tip.x+dir*4,tip.y-1+spread,tip.z+2),end.clone().add(V(0,spread,0))],.8,0xffad59);
        end.applyMatrix4(k.matrix);
        seams.push([(CX-FOCAL*end.x/end.z)/WIDTH,(CY+FOCAL*end.y/end.z)/HEIGHT,dir,.7]);
    }
    // Seat the tear on top of the pillar's bolted repair plate.
    const plate=build=>mounts ? mounts.starboard(build) : mount(foot,knee,.39,()=>k.move(0,0,3.8,build));
    plate(tornPanel);
    gouge(443,608,64,10,.12);
    gouge(1435,766,43,9,1.56);
    ends.push(count());
    plate(()=>{
        vent(2,13);
        jacket([V(-32,0,2),V(-18,-5,11),V(3,-16,14),V(18,-12,9),V(28,0,2)],2.3,0x56baca,2);
        jacket([V(-30,1,2),V(-19,3,7),V(-2,-5,10),V(25,-3,2)],2,0xed9b33);
    });
    ends.push(count());
    yield;
    gouge(715,815,59,12,-.22);
    gouge(1364,606,88,10,-.04);
    gouge(396,690,68,13,1.61);
    rupture(460,597,.045,3);
    plate(()=>{
        const tip=V(-9,-32,23);
        jacket([V(28,1,2),V(20,-4,15),V(14,-22,27),V(5,-33,28),tip],2.7,0xf35422,2);
        jacket([V(-30,-1,2),V(-28,-7,9),V(-23,-19,16)],2.5,0xa63821);
        severed(tip,-1);
    });
    ends.push(count());
    yield;
    rupture(1382,597,-.05,4);
    gouge(1160,813,115,13,-.09);
    gouge(806,651,55,9,1.59);
    gouge(378,760,59,13,1.38);
    const overhead=mounts?.port ?? (build=>mount(port,brow,.32,build));
    overhead(()=>{
        tornPanel();
        vent(4,10);
        const tip=V(7,-43,18);
        jacket([V(-28,0,2),V(-17,-18,12),V(-20,-32,24),V(-10,-39,23),tip],2.5,0xffab2f,2);
        jacket([V(-23,-1,2),V(-7,-8,8),V(13,-22,14),V(24,-14,9),V(30,0,2)],2.2,0xb44a2b);
        severed(tip,1);
    });
    ends.push(count());
    return {ends,seams,vents};
}

function panelDriver({levers,indicators,glints},batches,metal,ends){
    let stage=0;
    metal.setDrawRange(0,ends[0]);
    const {position,normal}=batches.metal,color=batches.light.color,veil=batches.veil.color;
    const point=V(0,0,0),turn=new THREE.Matrix4(),matrix=new THREE.Matrix4();
    for(const lever of levers)lever.inverse=lever.pivot.clone().invert();
    function write(attr,start,base,gain){
        const arr=attr.array;
        for(let i=0;i<base.length;i++)arr[start+i]=base[i]*gain;
        attr.addUpdateRange(start,base.length);
        attr.needsUpdate=true;
    }
    return (systems,dt,sun,day,quiet)=>{
        if(stage!==systems.damage){
            stage=systems.damage;
            metal.setDrawRange(0,ends[stage]);
        }
        for(const lamp of indicators){
            const on=systems[lamp.key];
            if(on===lamp.on)continue;
            lamp.on=on;
            // The two amber casting lamps turn red on structural damage.
            if(lamp.key==='caution'&&on===2){
                lamp.red??=lamp.lit.map((v,i)=>i%3===0?v*1.35:v*.09);
                lamp.redHalo??=lamp.halo.map((v,i)=>i%4===0?v*2:v*.1);
                write(color,lamp.lens,lamp.red,1);
                write(veil,lamp.glow,lamp.redHalo,1);
                continue;
            }
            write(color,lamp.lens,lamp.lit,on ? 1 : lamp.halo ? .035 : 0);
            if(lamp.halo)write(veil,lamp.glow,lamp.halo,on?1:0);
        }
        for(const lever of levers){
            const target=systems[lever.key]?-.46:1.04;
            if(lever.angle===target)continue;
            const a=lever.angle;
            lever.angle=a===undefined||quiet||Math.abs(a-target)<.01?target:mix(a,target,1-Math.exp(-dt*29));
            matrix.copy(lever.pivot).multiply(turn.makeRotationX(lever.angle)).multiply(lever.inverse);
            for(let i=0;i<lever.position.length;i+=3){
                point.fromArray(lever.position,i).applyMatrix4(matrix).toArray(position.array,lever.start+i);
                point.fromArray(lever.normal,i).transformDirection(matrix).toArray(normal.array,lever.start+i);
            }
            position.addUpdateRange(lever.start,lever.position.length);
            normal.addUpdateRange(lever.start,lever.normal.length);
            position.needsUpdate=normal.needsUpdate=true;
        }
        for(const glint of glints){
            const strength=quiet?0:day*clamp((sun.x*glint.sign*.72+sun.y*.22-sun.z*.65-.33)*1.8);
            glint.gain=mix(glint.gain,strength,1-Math.exp(-dt*5));
            const step=Math.round(glint.gain*32);
            if(step===glint.step)continue;
            glint.step=step;
            write(veil,glint.start,glint.colors,step/32);
        }
    };
}

/** Brass horseshoe, open end up to hold the luck in. */
function horseshoe(k) {
    const arc = (r, z) => Array.from({length: 13}, (_, i) => {
        if (i % 12 === 0) return [(i ? -1 : 1) * r * .74, 14, z]; // heels draw in slightly
        const a = -(i - 1) / 10 * Math.PI;
        return [Math.cos(a) * r * .95, Math.sin(a) * r - 1, z];
    });
    const outer = arc(16, 1), ridge = arc(12.4, 5), inner = arc(8.4, 1);
    k.halo(cut(-15, -16, 15, 14, [2, 2, 12, 12]), 7, .9, [0, 0, 0, .45]);
    for (let i = 0; i < 12; i++) {
        k.facet('metal', [outer[i + 1], outer[i], ridge[i], ridge[i + 1]], [dim(BRASS, .75), dim(BRASS, .75), dim(BRASS, 1.5), dim(BRASS, 1.5)]);
        k.facet('metal', [ridge[i + 1], ridge[i], inner[i], inner[i + 1]], [dim(BRASS, 1.5), dim(BRASS, 1.5), dim(BRASS, .5), dim(BRASS, .5)]);
    }
    for (const [x, y] of [[-11.6, 1], [11.6, 1], [-8.4, -9.5], [8.4, -9.5]]) k.move(x, y, 4.4, () => k.cap('metal', circle(1.6, 6, .9), BLACK));
}

/** Side consoles: raked wings behind the pilot's hands, with their own cheeks. */
function wing(k, side, style) {
    const m = side < 0 ? x => x : x => MIRROR - x, inner = at(m(372), 660, 905), outer = at(m(-40), 744, 905), near = at(m(314), 870, 716);
    const deck = side < 0 ? panel(outer, inner, near) : panel(inner, outer, near);
    const P = points => deck.poly(points.map(([x, y]) => [m(x), y]));
    const place = (x, y, build, z = 0, turn = 0) => k.move(...deck.hit(m(x), y), z, build, turn);

    // Dark return beside the displays, with the services that feed the bank.
    const wall = (points, color) => k.facet('paint', side < 0 ? points : points.slice().reverse(), [rgb(color)]);
    wall([[288, 900], [392, 900], [392, 652], [362, 652]].map(([x, y]) => { const p = at(m(x), y, 936); return [p.x, p.y, p.z]; }), dim(PAINT_DEEP, .55));
    for (const [dx, color, r] of [[0, style?.accent ?? RED, 4.4], [10, 0x4a6390, 4.4], [19, 0x3a3f4b, 3.8]]) k.tube([at(m(371), 664, 900), at(m(367 - dx * .35), 706, 852), at(m(363 - dx * .85), 760, 806), at(m(358 - dx * 1.15), 812, 770), at(m(353 - dx * 1.35), 884, 728)], r, color, {steps: 16, sides: 7});
    for (const [x, y, d, w] of [[355, 758, 800, 30], [345, 824, 738, 38]]) { const p = at(m(x), y, d); k.move(p.x, p.y, p.z, () => { k.plate(box(w, 10, 2.5), 5, {kind: 'metal', color: STEEL, bevel: 2, shadow: 0}); for (const t of [-1, 1]) k.bolt(t * w * .32, 0, 5, 2.3); }); }
    if(style)k.within(deck.matrix,()=>style.wing(k,side,P,place));
    else k.within(deck.matrix, () => {
        const slab = ccw(P([[371, 660], [314, 872], [-60, 872], [-60, 748]]));
        k.loft('paint', lift(slab, -22), lift(slab, -4), dim(PAINT_DEEP, .4), PAINT_DEEP);
        k.loft('edge', lift(slab, -4), lift(inset(slab, 5), 0), PAINT);
        k.cap('paint', inset(slab, 5), PAINT_DARK, 0);
        // Raised avionics shelf along the sill.
        k.plate(P([[361, 671], [345, 727], [120, 773], [-60, 806], [-60, 757]]), 9, {bevel: 4});
        k.plate(P([[338, 742], [309, 850], [309, 880], [120, 880], [104, 790]]), 5, {bevel: 3.5, color: PAINT});
        k.plate(P([[92, 794], [106, 880], [-60, 880], [-60, 824]]), 5, {bevel: 3.5, color: side < 0 ? PAINT : PAINT_DARK});
        for (const [x, y] of [[329, 750], [306, 838], [116, 800]]) place(x, y, () => k.bolt(0, 0, 0, 4), 5);
        for (const [x, y] of [[350, 682], [336, 720], [204, 746], [196, 708]]) place(x, y, () => k.bolt(0, 0, 0, 3.8), 9);
        for (const [x, y] of [[80, 804], [6, 818]]) place(x, y, () => k.bolt(0, 0, 0, 4), 5);
    });
    // Rounded coaming along the sill, on short stanchions.
    const r0 = at(m(394), 649, 918), r1 = style?.split ? at(m(184), 702, 918) : at(m(-70), 744, 918);
    k.beam(r0, r1, 17, 22, {seal: false, bevel: .34, color: PAINT});
    for (const t of [.08, .34, .6, .84]) k.sleeve(r0, r1, t - .014, t + .014, 19, {bolts: 1, height: 4, kind: 'metal', color: STEEL_DARK});
    k.within(deck.matrix, () => (side < 0 ? leftControls : rightControls)(k, place, style));
}

function leftControls(k, place, style) {
    // Attitude and power switches ahead of the stick.
    place(279, 706, () => {
        k.tray(box(132, 46, 6), 4, {floor: 0x59627a});
        k.guard(-49, 1, 1, 1.05); for (let i = 0; i < 3; i++) k.toggle(-22 + i * 19, 4, 1, i !== 1, 1.12);
        k.lamp(42, 9, 1, 17, 7, AMBER); k.lamp(42, -7, 1, 17, 7, TEAL);
        k.print(k.sheet.label('RCS TRIM'), -2, -15, 1, 1.05);
    }, 9, .02);
    // Socket plate below the stick.
    place(252, 794, () => {
        // The centre of the ball is also the origin of the moving shaft.
        k.stickPivot = V(0, 0, 12).applyMatrix4(k.matrix);
        k.halo(circle(50, 24), 14, .9, [0, 0, 0, .55]);
        k.cylinder(50, 45, -9, 6, 24, STEEL_DARK, {top: null});
        k.loft('metal', circle(45, 24, 6), circle(35, 24, 6.4), 0x4b5667, 0x3a4353);
        k.loft('metal', circle(35, 24, 6.4), circle(30, 24, 1), BLACK);
        k.loft('metal', circle(30, 24, 1), circle(24, 24, 8), RUBBER, BLACK);
        k.loft('metal', circle(24, 24, 8), circle(19, 24, 10), STEEL_DARK, BLACK);
        // Spherical bearing inside the rubber seal.
        const ring = i => circle(19 * Math.cos(i * .22), 24, 12 + 19 * Math.sin(i * .22));
        for (let i = -1; i < 6; i++) k.loft('metal', ring(i), ring(i + 1), 0x515e72, 0x727d94);
        k.cap('metal', ring(6), 0x727d94);
        for (let i = 0; i < 8; i++) k.bolt(Math.cos(i * .785) * 40, Math.sin(i * .785) * 40, 6, 3.4);
    }, 10);
    if(style)return style.endPanel(k,-1,place);
    place(112, 745, () => {
        k.tray(box(92, 40, 6), 4, {floor: 0x59627a});
        for (let i = 0; i < 4; i++) k.breaker(-34 + i * 15, 7, 1, i === 1, 1.3);
        k.print(k.sheet.label('PUMP'), -22, -10, 1); k.print(k.sheet.label('GEN'), 8, -10, 1);
        k.lamp(34, 0, 1, 11, 16, GREEN);
    }, 9, .02);
    place(20, 767, () => k.vent(box(66, 34, 5), 0, 5), 9, .02);
    // Checklist held by a spring clip.
    place(36, 838, () => { k.print(k.card ??= k.sheet.card(), 0, -6, 0, 1.7); k.move(0, 34, 1, () => { k.plate(box(36, 12, 3), 5, {kind: 'metal', color: STEEL, bevel: 2}); k.rivet(-10, 0, 5, 2, STEEL); k.rivet(10, 0, 5, 2, STEEL); }); }, 5, .11);
    place(322, 786, () => { k.lamp(0, 0, 0, 9, 24, AMBER); }, 5, -.1);
}

function rightControls(k, place, style) {
    // Mixture of rotary trims and a gauge ahead of the throttle.
    place(279, 706, () => {
        k.tray(box(132, 46, 6), 4, {floor: 0x59627a});
        k.lamp(-44, 9, 1, 17, 7, TEAL); k.lamp(-44, -7, 1, 17, 7, AMBER);
        k.knob(-14, 5, 1, 8.5, .5); k.knob(13, 5, 1, 8.5, -.7); k.knob(43, 2, 1, 11, 1.4);
        k.print(k.sheet.label('GAIN'), -14, -15, 1); k.print(k.sheet.label('BAL'), 14, -15, 1);
    }, 9, -.02);
    // Throttle gate: slotted plate, stops and graduations.
    place(244, 784, () => {
        k.plate(box(98, 104, 12), 6, {kind: 'metal', color: 0x4b5667, bevel: 4, shadow: 12});
        k.loft('metal', lift(box(20, 90, 7), 6.3), lift(box(14, 84, 5), 8.4), STEEL_DARK, STEEL); k.loft('metal', lift(box(14, 84, 5), 8.4), lift(box(10, 80, 3), 6.6), dim(STEEL_DARK, .5), BLACK); k.cap('metal', lift(box(10, 80, 3), 6.6), BLACK);
        k.print(k.scale ??= k.sheet.scale(), -34, 0, 6, 1.25); k.print(k.scale, 34, 0, 6, 1.25);
        for (const x of [-40, 40]) for (const y of [-44, 44]) k.bolt(x, y, 6, 3.6);
    }, 9);
    if(style)return style.endPanel(k,1,place);
    place(170, 734, () => horseshoe(k), 9, .12);
    place(116, 748, () => k.gauge(0, 0, 0, 22, 'pressure', .46), 9);
    place(62, 760, () => k.gauge(0, 0, 0, 22, 'volts', .68), 9);
    place(12, 771, () => { k.lamp(0, 8, 0, 18, 7, GREEN); k.lamp(0, -8, 0, 18, 7, AMBER, false); }, 9);
    place(36, 846, () => {
        k.plate(box(84, 40, 5), 3, {kind: 'metal', color: enamel(OCHRE,'accent'), bevel: 1.5}); // salvaged access cover
        for (const [x, y] of [[-34, 13], [34, 13], [-34, -13], [34, -13]]) k.bolt(x, y, 3, 3.2);
        k.print(k.sheet.label('HELIX YARD', 0x2b2418, 0xb98a3c, 0xe0b663), 0, 4, 3, 1.1);
        k.print(k.sheet.label('0417-6', 0xf0e7cf, 0x15171c), 0, -9, 3, 1.1);
    }, 5, -.05);
    place(322, 786, () => { k.lamp(0, 0, 0, 9, 24, AMBER); }, 5, .1);
}

// ---------------------------------------------------------------------- export
// All hulls use the same bare metal. Only the immutable pixels are shared.
// Each shell owns its own texture object and can release it independently.
let metalPlate;
function* bareMetal(){
    metalPlate ??= yield* plateTextureSteps(77, [226, 226, 226], {chips: 16, scratches: 46, chip: [150, 128, 104]});
    return metalPlate.clone();
}

/** Complete static interior. All geometry, materials and textures belong to the caller. */
export function createShell(style) {
    return finishStartupWork(createShellSteps(style));
}

// The first plate and frame are expensive on phones. Keep the same assembly
// order for offline tools while the live picker can yield between sections.
export function* createShellSteps(style) {
    const k = new Deck();
    const canopyData=yield* (style ? style.build(k) : canopy(k));
    yield;
    glareshield(k);
    k.finish='cabinet';
    yield* monitorBank(k,style);
    yield;
    k.finish='console';
    wing(k, -1,style);
    yield;
    wing(k, 1,style);
    yield;
    style?.dress(k);
    yield;
    k.finish='cabinet';
    const transponder = annunciator(k, 661), warning = annunciator(k, 1209);
    const paint = style?.paint ?? [77, 95, 126];
    const materials = {
        paint: new THREE.MeshStandardMaterial({map: yield* plateTextureSteps(31, paint, style?.wear), vertexColors: true, roughness: .68, metalness: .12}),
        edge: new THREE.MeshStandardMaterial({map: edgeTexture(paint), vertexColors: true, roughness: .5, metalness: .16}),
        metal: new THREE.MeshStandardMaterial({map: yield* bareMetal(), vertexColors: true, roughness: .44, metalness: .23}),
        print: new THREE.MeshBasicMaterial({map: k.sheet.texture(), vertexColors: true}),
        light: new THREE.MeshBasicMaterial({vertexColors: true, toneMapped: false}),
        // Premultiplied overlay: alpha darkens (contact shadow), colour adds (lamp glow).
        veil: new THREE.MeshBasicMaterial({vertexColors: true, toneMapped: false, transparent: true, depthWrite: false,
            blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1}),
    };
    const group = new THREE.Group();
    group.name = (style?.id ?? 'hestia') + '-cockpit-opus';
    group.userData.stickPivot = k.stickPivot;
    // The openings between the members of this frame, for the canopy glass.
    group.userData.canopy = style ? {...style,shoe:k.shoe,ribs:k.ribs} :
        {profile:[[497,531,1036],[22,172,652],[332,78,636],[CX,78,636]],shoe:[441,588,878],
            ribs:[[at(22,172,652),at(-90,236,520)],[at(332,78,636),at(236,-70,520)]]};
    const planes=k.screens,legends=k.legends;
    group.userData.layoutHardware = (width, height) => {
        const sx=width/WIDTH, sy=height/HEIGHT;
        const xpdr=transponder(sx,sy), lock=warning(sx,sy);
        // Include the projected outer corners on large desktop canvases too.
        const w=Math.max(44,xpdr.width+12,136*sx), h=Math.max(44,xpdr.height+10,46*sy);
        // Keep the hold target clear of the glass, including on short phones.
        const hit={x:xpdr.x+(xpdr.width-w)/2, y:Math.min(xpdr.y+(xpdr.height-h)/2,584*sy-h), width:w, height:h};
        const screens={};
        for(const [id,panel] of Object.entries(planes))screens[id]=panel.transform(sx,sy);
        return {xpdr,lock,hit,screens,legends};
    };
    yield;
    const {ends,seams,vents}=yield* damagedHarness(k,canopyData?.mounts);
    yield;
    // Cracks are composited above WebGL. Reserve the full travel of
    // both grips even if the mask was sampled at neutral.
    const smoke=yield* harnessSmokeSteps(vents);
    group.userData.damageModel={seams,vents,smoke,paneProjection:canopyData?.project ?? paneProjection,clearance:[
        {x:0,y:442,width:405,height:408},
        {x:1446,y:442,width:405,height:408},
        {x:405,y:515,width:1041,height:335},
    ]};
    const batches = {};
    let triangles = 0;
    for (const [kind, part] of Object.entries(k.parts)) {
        yield;
        const geometry = new THREE.BufferGeometry(), size = kind === 'veil' ? 4 : 3;
        geometry.setIndex(part.indices);
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(part.position, 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(part.color, size));
        if (part.lit) { geometry.setAttribute('normal', new THREE.Float32BufferAttribute(part.normal, 3)); geometry.setAttribute('uv', new THREE.Float32BufferAttribute(part.uv, 2)); }
        batches[kind] = geometry.attributes;
        geometry.computeBoundingSphere();
        const mesh = new THREE.Mesh(geometry, materials[kind]);
        mesh.name = `hestia-${kind}`; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
        // The leaks blend over the glow. Repaired hulls still draw six batches.
        if (kind === 'veil') { mesh.renderOrder = 1; mesh.add(smoke.mesh); }
        triangles += part.indices.length / 3;
        group.add(mesh);
    }
    // The panel keeps the typed attributes. Its lever callbacks also hold
    // the builder, so release the much larger source arrays here.
    k.parts = undefined;
    group.userData.triangles = triangles;
    group.userData.setPaint = deckPainter(k.finishes,batches,paint,materials,style?.id??'wayfarer');
    const drivePanel = panelDriver(k,batches,group.getObjectByName('hestia-metal').geometry,ends);
    group.userData.updatePanel = (systems,dt,sun,day,quiet) => {
        drivePanel(systems,dt,sun,day,quiet);
        smoke.update(dt,sun,day);
    };
    return group;
}
