import * as THREE from 'three';
import {SYSTEMS} from './galaxy.js';
import {sunPositionForSystem} from './data.js';
import {seededRandom} from './random.js';
import {createFlightEffectMaterial} from './flightDepth.js';

// Every charted system has its own fixed sky. The flight view, the photographs
// in both wormhole mouths and Acheron's lens all dress their layers through
// dressSkyLayer, so a sky seen through a gate is the sky on the other side.
// Suns keep their charted bearings: they also aim the lights and the planets.
//
// The same few draws serve all fifty skies. A jump rewrites transforms, colours
// and two small point clouds. Nothing here runs per frame.

const UP=new THREE.Vector3(0,1,0), TAU=Math.PI*2, DEG=Math.PI/180;
const NEBULA_DISTANCE=880000, BAND_RADIUS=940000;
// Bearing of the bright galactic core in the band artwork (55% of its width).
const ARTWORK_CORE=new THREE.Vector3(-Math.cos(.55*TAU),0,Math.sin(.55*TAU));

// Painted cloud shapes, shared by all systems.
const BILLOW=0, VEIL=1, SHELL=2, PILLAR=3, WISP=4;

// The regional look. Band tints multiply the violet-blue artwork, so a warm
// tint has a high red gain. Star shares are [warm, white, blue, red].
const FAMILIES={
    // Helios March: a dusty, amber evening over the family's home lanes.
    dusk:{clear:0x0d1530,band:{width:[.95,1.15],opacity:.72,core:[1.32,1.04,.70],far:[1.15,.82,.74],patch:.35},
        stars:{belt:.38,spread:.17,shares:[.46,.40,.08,.06],size:.9,opacity:.8,guide:2.2,glow:.64}},
    // Meridian Core: the old, crowded middle of the chart.
    core:{clear:0x0b192b,band:{width:[1.12,1.3],opacity:.74,core:[1.18,1.08,.84],far:[.62,1.15,1.0],patch:.18},
        stars:{belt:.6,spread:.26,shares:[.34,.50,.13,.03],size:1.05,opacity:.92,guide:2.3,glow:.77}},
    // Redwake Expanse: a thin, torn band behind red gas and soot.
    ember:{clear:0x190e18,band:{width:[.6,.85],opacity:.62,core:[1.8,.66,.40],far:[1.35,.40,.42],patch:.75},
        stars:{belt:.3,spread:.12,shares:[.42,.20,.02,.36],size:.85,opacity:.72,guide:2.3,glow:.59}},
    // Pale Survey: a narrow, icy band in clear air.
    frost:{clear:0x0a1826,band:{width:[.42,.62],opacity:.82,core:[.95,1.35,1.12],far:[.55,1.05,1.12],patch:.12},
        stars:{belt:.5,spread:.07,shares:[.08,.44,.46,.02],size:.95,opacity:.92,guide:2.5,glow:.84}},
    // Acheron Reach: the sparse outer rim.
    rim:{clear:0x090f1b,band:{width:[.75,1.0],opacity:.42,core:[1.0,.86,1.05],far:[.45,.95,.72],patch:.6},
        stars:{belt:.22,spread:.2,shares:[.2,.48,.28,.04],size:.8,opacity:.7,guide:2.1,glow:.56}},
    // Young blue suns still sit among their brightest siblings.
    cluster:{clear:0x0b1734,band:{width:[.8,1.0],opacity:.58,core:[.9,1.1,1.1],far:[.6,.85,1.2],patch:.4},
        stars:{belt:.2,spread:.18,shares:[.05,.32,.62,.01],size:1,opacity:.9,guide:2.8,glow:1,knots:3,knotShare:.32}},
    // Old suns, with the shells they threw off.
    shell:{clear:0x0f1326,band:{width:[.7,.9],opacity:.5,core:[1.5,.9,.8],far:[.9,.7,.85],patch:.45},
        stars:{belt:.25,spread:.16,shares:[.42,.36,.14,.08],size:.85,opacity:.76,guide:2.2,glow:.59}},
    // Starless and failed-star space: soot, and very little behind it.
    void:{clear:0x060910,band:{width:[.8,1.05],opacity:.24,core:[1.0,.8,.85],far:[.45,.6,.8],patch:.85},
        stars:{belt:.1,spread:.3,shares:[.24,.42,.2,.14],size:.8,opacity:.6,guide:2.1,glow:.48}},
};

// Gas palettes: broad body, lit edge, hot heart (sRGB).
const GAS={
    amber:[0x8a4a2c,0xffb25e,0xffe6b0], rose:[0x7c3150,0xff8d8f,0xffd6b8], honey:[0x7a5a2c,0xf2d27a,0xfff2c8],
    teal:[0x1c5f68,0x74e0cf,0xe2fff0], jade:[0x1f5a45,0x86e6a0,0xeaffd0], steel:[0x35527c,0x9cc6ee,0xf0f8ff],
    crimson:[0x7c1c26,0xff5a3c,0xffc48a], rust:[0x6c3320,0xe8834a,0xffd9a0], magenta:[0x74205c,0xff62a6,0xffc6dc],
    ice:[0x24608c,0x8fdcff,0xffffff], sapphire:[0x24409c,0x6fa6ff,0xe6f0ff], violet:[0x4c348c,0xa88cff,0xf0dcff],
    aurora:[0x36407c,0x6ce6b4,0xd8ffe8], oxygen:[0x145e70,0xff7e62,0xc8fff4], soot:[0x241c26,0x9c6450,0xe8b890],
};

// family, composition, palette, companion palette. No two systems share the
// first three.
const CHART={
    'helios-verge':['dusk','lane','rose','amber'],
    thalassa:['dusk','hero','teal','honey'], crosswind:['dusk','twin','amber','steel'],
    needlepoint:['dusk','curtain','rust','rose'], breakwater:['cluster','knots','steel','teal'],
    dovetail:['shell','halo','oxygen','ice'], siltbank:['dusk','dark','honey','rust'],
    'horizon-drift':['dusk','hero','rose','violet'], 'kestrel-gap':['dusk','dark','crimson','amber'],
    latchkey:['dusk','lane','jade','honey'],

    meridian:['core','lane','teal','honey'], argent:['core','curtain','steel','ice'],
    anvil:['core','dark','rust','amber'], bulwark:['core','twin','honey','teal'],
    keelworks:['core','hero','amber','rose'], spindle:['cluster','knots','ice','violet'],
    wardline:['core','dark','crimson','steel'], serein:['core','curtain','jade','teal'],
    'ash-register':['shell','halo','honey','rust'], crownlight:['core','hero','violet','honey'],

    acheron:['rim','lane','violet','amber'], verdant:['rim','curtain','jade','aurora'],
    morrow:['rim','dark','magenta','violet'], vireo:['rim','twin','aurora','rose'],
    lumen:['rim','hero','honey','jade'], keelward:['rim','dark','teal','steel'],
    harrowbank:['cluster','knots','violet','magenta'], braidwater:['rim','curtain','aurora','violet'],
    watchfire:['rim','hero','rust','crimson'], unmoored:['void','dark','soot','violet'],

    'pale-ring':['frost','lane','ice','sapphire'], boreal:['frost','curtain','aurora','ice'],
    farwatch:['frost','hero','steel','rose'], parallax:['frost','twin','sapphire','teal'],
    sidereal:['frost','far','teal','rust'], longwatch:['void','twin','violet','soot'],
    tripoint:['frost','triad','ice','amber'], triskel:['cluster','knots','sapphire','ice'],
    lazaret:['frost','dark','teal','ice'], wardstone:['frost','hero','sapphire','violet'],

    redwake:['ember','hero','crimson','magenta'], 'ember-drift':['shell','halo','crimson','amber'],
    slatefall:['ember','dark','soot','crimson'], coppercut:['ember','lane','rust','teal'],
    torchline:['ember','curtain','amber','crimson'], ringflame:['shell','halo','magenta','crimson'],
    saltvault:['cluster','knots','oxygen','ice'], ironlock:['ember','twin','crimson','soot'],
    'sable-cut':['ember','dark','magenta','soot'], hushstep:['void','far','crimson','soot'],
};

const direction=(azimuth,elevation)=>new THREE.Vector3(
    Math.sin(azimuth*DEG)*Math.cos(elevation*DEG),Math.sin(elevation*DEG),Math.cos(azimuth*DEG)*Math.cos(elevation*DEG));
// Clouds fade out well inside their quads. Their sizes below are the visible ones.
const span=angle=>2.5*NEBULA_DISTANCE*Math.tan(angle*DEG/2);
const linear=hex=>new THREE.Color(hex);

// Each layout lists its clouds by importance. Auto quality draws the first
// four and High all five. An entry is [shape, azimuth from the sun, elevation,
// width, height, roll, light, dust, companion palette?]. Angles are degrees.
function composition(name,rng,along) {
    const vary=(value,by)=>value+(rng()*2-1)*by, side=rng()<.5?-1:1;
    switch(name) {
    // Clouds strung along the galaxy, with soot across its core.
    case 'lane': return [
        [BILLOW,...along(-34),vary(46,5),vary(28,4),'band',.30,.25],
        [PILLAR,...along(24),vary(44,5),vary(24,3),'band',.24,.72,1],
        [VEIL,side*vary(152,8),vary(6,6),vary(50,5),vary(34,4),vary(0,60),.26,.05,1],
        [WISP,...along(-112),vary(54,5),vary(20,3),'band',.24,.05],
        [BILLOW,...along(112),vary(34,5),vary(24,4),'band',.24,.2,1],
    ];
    // One landmark cloud, a little off the sun, and quiet space behind.
    case 'hero': return [
        [BILLOW,side*vary(44,7),vary(9,7),vary(66,6),vary(46,4),vary(0,40),.36,.38],
        [PILLAR,side*vary(66,6),vary(-6,5),vary(40,5),vary(28,4),vary(70,25),.26,.75],
        [VEIL,-side*vary(128,14),vary(12,8),vary(44,6),vary(30,4),vary(0,60),.24,.05,1],
        [WISP,-side*vary(66,12),vary(-22,6),vary(40,5),vary(15,3),vary(0,30),.18,.05,1],
        [BILLOW,vary(180,14),vary(-24,8),vary(24,4),vary(18,3),vary(0,90),.22,.2,1],
    ];
    // Two unlike clouds face each other across the lanes.
    case 'twin': return [
        [BILLOW,side*vary(58,8),vary(12,7),vary(50,5),vary(34,4),vary(0,60),.34,.3],
        [VEIL,-side*vary(116,10),vary(8,8),vary(60,5),vary(42,4),vary(0,60),.32,.06,1],
        [PILLAR,side*vary(76,6),vary(-8,5),vary(32,4),vary(24,3),vary(60,30),.22,.7],
        [WISP,-side*vary(94,8),vary(-14,6),vary(44,5),vary(16,3),vary(0,30),.2,.05,1],
        [BILLOW,vary(180,16),vary(-30,6),vary(22,3),vary(16,3),vary(0,90),.18,.2],
    ];
    // Long parallel sheets hang across half of the horizon.
    case 'curtain': {
        const lean=vary(0,24);
        return [
            [WISP,side*vary(38,6),vary(15,5),vary(76,5),vary(30,3),lean,.38,.05],
            [WISP,side*vary(96,7),vary(6,5),vary(72,5),vary(28,3),lean+vary(6,5),.32,.05,1],
            [WISP,side*vary(66,6),vary(-15,5),vary(58,5),vary(20,3),lean-vary(5,5),.26,.08],
            [WISP,-side*vary(120,9),vary(20,6),vary(60,5),vary(22,3),-lean,.28,.05,1],
            [VEIL,-side*vary(60,9),vary(-22,6),vary(32,4),vary(20,3),vary(0,50),.18,.05],
        ];
    }
    // Soot stands in front of the galaxy. Only its edges catch light.
    case 'dark': return [
        [PILLAR,...along(0),vary(58,5),vary(36,4),vary(20,40),.24,.95],
        [PILLAR,side*vary(62,8),vary(4,6),vary(52,5),vary(38,4),vary(80,25),.27,.92],
        [PILLAR,...along(62),vary(46,5),vary(28,3),vary(-20,40),.22,.9,1],
        [BILLOW,-side*vary(112,10),vary(10,7),vary(38,5),vary(28,4),vary(0,60),.26,.55,1],
        [VEIL,vary(180,14),vary(-18,7),vary(32,4),vary(22,3),vary(0,60),.18,.1],
    ];
    // Discarded shells stand around the old sun itself.
    case 'halo': return [
        [SHELL,vary(0,2),vary(0,1.5),vary(37,3),vary(33,3),vary(0,90),.40,.10],
        [SHELL,vary(0,4),vary(0,3),vary(64,5),vary(54,5),vary(0,90),.17,.04,1],
        [VEIL,side*vary(98,10),vary(10,7),vary(50,5),vary(34,4),vary(0,60),.26,.05,1],
        [PILLAR,-side*vary(74,8),vary(-6,6),vary(38,4),vary(26,3),vary(60,40),.2,.75],
        [WISP,vary(180,14),vary(14,8),vary(48,5),vary(18,3),vary(0,30),.2,.05],
    ];
    // Reflection gas around three knots of bright young stars.
    case 'knots': return [
        [VEIL,side*52,14,vary(42,4),vary(34,3),vary(0,60),.36,.05],
        [BILLOW,side*52,14,vary(28,3),vary(24,3),vary(0,60),.34,.05],
        [BILLOW,-side*74,-4,vary(30,4),vary(24,3),vary(0,60),.30,.12,1],
        [WISP,side*150,18,vary(48,5),vary(20,3),vary(0,40),.26,.05],
        [PILLAR,side*78,-12,vary(34,4),vary(24,3),vary(70,30),.2,.7,1],
    ];
    // Three clouds, one for each sun.
    case 'triad': return [
        [BILLOW,vary(62,5),12,vary(40,3),vary(30,3),vary(0,60),.32,.2],
        [VEIL,vary(-62,5),16,vary(42,3),vary(30,3),vary(0,60),.32,.05,1],
        [WISP,vary(178,8),8,vary(56,4),vary(24,3),vary(0,30),.30,.05],
        [PILLAR,vary(116,7),-10,vary(36,4),vary(24,3),vary(60,30),.2,.8,1],
        [SHELL,vary(-122,7),-8,vary(18,3),vary(17,3),vary(0,90),.3,.08,1],
    ];
    // A painted landmark owns this sky. Leave it room.
    default: return [
        [VEIL,vary(20,8),vary(24,5),vary(36,4),vary(24,3),vary(0,60),.2,.05],
        [WISP,vary(-50,8),vary(-20,5),vary(42,4),vary(16,3),vary(0,30),.18,.05,1],
        [PILLAR,vary(-28,8),vary(8,5),vary(38,4),vary(26,3),vary(60,40),.16,.85],
        [BILLOW,vary(60,8),vary(-26,5),vary(22,3),vary(16,3),vary(0,90),.18,.2,1],
        [WISP,vary(5,8),vary(-32,5),vary(30,3),vary(12,2),vary(0,30),.14,.05],
    ];
    }
}

const specs=new Map(), sectorCounts={};
function buildSky(id,order) {
    const [familyId,layout,palette,companion]=CHART[id];
    const family=FAMILIES[familyId], rng=seededRandom('system-sky:'+id+':a');
    const sun=new THREE.Vector3(...sunPositionForSystem(id));
    if(!sun.lengthSq())sun.set(-.36,.14,.8); // Unmoored orbits no star.
    sun.normalize();
    const sunAzimuth=Math.atan2(sun.x,sun.z)/DEG, sunElevation=Math.asin(sun.y)/DEG;

    // Golden-angle steps through a sector keep successive horizons unlike.
    // The tilt runs from a level river of stars to a wall across the lanes.
    const node=(sunAzimuth+35+order*137.5+(rng()-.5)*18)*DEG;
    const tilt=(22+((order*.382+.13)%1)*62)*DEG;
    const horizon=new THREE.Vector3(Math.sin(node),0,Math.cos(node));
    const normal=UP.clone().applyAxisAngle(horizon,tilt*(rng()<.5?-1:1));
    const core=horizon.clone();
    if(id==='helios-verge') {
        // The opening sky keeps its established galaxy.
        normal.set(.38,.79,-.48).normalize();
        core.copy(ARTWORK_CORE).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP,normal));
    } else if(id==='acheron') {
        // Only the quiet end of the band passes behind the lens. The hole keeps
        // the darkest part of its sky, with the core rising well to one side.
        core.copy(sun).applyAxisAngle(UP,1.15);
        normal.crossVectors(sun,core).applyAxisAngle(core,.3).normalize();
    } else if(id==='redwake') {
        // The belt runs along -Z. Set the core off the nose so the dust
        // lane frames incoming ships without brightening the gunsight.
        core.set(.38,.115,-1).normalize();
        normal.set(.77,1,.77*.38+.115).normalize();
    } else core.applyAxisAngle(normal,(rng()-.5)*.5); // near the flight plane
    const across=new THREE.Vector3().crossVectors(normal,core);
    const mirror=id!=='helios-verge' && rng()<.5 ? -1 : 1;
    const quaternion=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(core,normal,across.clone().negate()))
        .multiply(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
            new THREE.Vector3(ARTWORK_CORE.x,0,mirror*ARTWORK_CORE.z),UP,
            new THREE.Vector3(-mirror*ARTWORK_CORE.z,0,ARTWORK_CORE.x))).invert());
    const [narrow,wide]=family.band.width;
    const home=id==='helios-verge';
    const band={normal,core,across,quaternion,opacity:family.band.opacity,phase:rng()*TAU,
        scale:new THREE.Vector3(1,narrow+(wide-narrow)*rng(),mirror),
        patch:home ? .1 : family.band.patch,
        tints:home ? [[1.12,1.04,.94],[1,1,1]] : [family.band.core,family.band.far]};

    const bearing=new THREE.Vector3();
    const along=degrees=>{
        bearing.copy(core).applyAxisAngle(normal,degrees*DEG);
        return [Math.atan2(bearing.x,bearing.z)/DEG-sunAzimuth,Math.asin(bearing.y)/DEG];
    };
    const clouds=composition(layout,rng,along).map(([shape,azimuth,elevation,width,height,roll,light,dust,second])=>{
        const facing=direction(sunAzimuth+azimuth,elevation+(layout==='halo'&&shape===SHELL?sunElevation:0));
        const back=facing.clone().negate();
        const right=roll==='band' ? new THREE.Vector3().crossVectors(normal,back).normalize()
            : new THREE.Vector3().crossVectors(UP,back).normalize().applyAxisAngle(back,roll*DEG);
        const above=new THREE.Vector3().crossVectors(back,right);
        return {shape,light,dust,
            position:facing.multiplyScalar(NEBULA_DISTANCE),
            quaternion:new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right,above,back)),
            scale:new THREE.Vector3((rng()<.5?-1:1)*span(width),span(height),1),
            detail:new THREE.Vector3(2.3+rng()*1.4,rng(),rng()),
            colours:GAS[second?companion:palette].map(linear)};
    });
    const stars={...family.stars};
    if(stars.knots)stars.centres=[clouds[0].position,clouds[2].position,clouds[3].position].map(p=>p.clone().normalize());
    // Soot hides the galaxy but stays a little lighter than a hole in the sky.
    const shade=linear(family.clear).multiplyScalar(.62);
    return {id,family:familyId,layout,palette,clear:family.clear,shade,band,clouds,stars};
}
export function systemSky(id) {
    if(!CHART[id])id='helios-verge';
    if(!specs.size)for(const system of Object.keys(CHART)) {
        const sector=SYSTEMS[system].sectorId, order=sectorCounts[sector]??=0;
        sectorCounts[sector]++;
        specs.set(system,buildSky(system,order));
    }
    return specs.get(id);
}

function starGeometry(sky,rng,count,radius,guide) {
    const positions=new Float32Array(count*3),colors=new Float32Array(count*3);
    const {normal,core,across}=sky.band,{belt,spread,shares,centres,knotShare=0}=sky.stars;
    const color=new THREE.Color(),point=new THREE.Vector3();
    const gaussian=()=>Math.sqrt(-2*Math.log(1-rng()))*Math.cos(TAU*rng());
    for(let i=0;i<count;i++) {
        const group=rng();
        let bright=0;
        if(centres && group<knotShare*(guide?1.6:1)) {
            const centre=centres[Math.floor(rng()*centres.length)], size=.045+.05*rng();
            point.set(gaussian(),gaussian(),gaussian()).multiplyScalar(size).add(centre).normalize();
            bright=.22;
        } else if(group>1-belt) {
            // The belt thickens and brightens toward the core.
            const angle=gaussian()*1.25, latitude=gaussian()*spread*(.65+.55*Math.exp(-angle*angle));
            point.copy(core).multiplyScalar(Math.cos(angle)).addScaledVector(across,Math.sin(angle))
                .multiplyScalar(Math.cos(latitude)).addScaledVector(normal,Math.sin(latitude));
        } else {
            const y=2*rng()-1,theta=TAU*rng(),flat=Math.sqrt(1-y*y);
            point.set(flat*Math.cos(theta),y,flat*Math.sin(theta));
        }
        point.multiplyScalar(radius*(.94+.06*rng())).toArray(positions,i*3);
        // A real sky has many faint stars for each bright one.
        const magnitude=Math.min(1,.34+bright+.62*rng()**(guide?1.2:2.6)), kind=rng(), tone=rng();
        if(kind<shares[0])color.setHSL(.06+.07*tone,.35+.35*rng(),.62);
        else if(kind<shares[0]+shares[1])color.setHSL(.58+.06*tone,.08+.14*rng(),.72);
        else if(kind<1-shares[3])color.setHSL(.56+.07*tone,.55+.35*rng(),.70);
        else color.setHSL(.995+.03*tone,.6+.3*rng(),.58);
        color.multiplyScalar(magnitude*1.25).toArray(colors,i*3);
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
    geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
    return geometry;
}
// Tint and tear the shared galaxy artwork along its length. The vertex colours
// change over tens of degrees, well above the belt's 3.75 degree segments.
function bandGeometry(source,sky) {
    const geometry=source.clone(),{position}=geometry.attributes,{tints:[core,far],patch,phase,scale}=sky.band;
    const colors=new Float32Array(position.count*4);
    for(let i=0;i<position.count;i++) {
        const x=position.getX(i),z=position.getZ(i),length=Math.hypot(x,z);
        const near=Math.max(0,(x*ARTWORK_CORE.x+z*ARTWORK_CORE.z)/length)**1.5;
        const angle=Math.atan2(z,x), height=position.getY(i)/BAND_RADIUS;
        const wave=.5+.27*Math.sin(2*angle+phase+height*5)+.23*Math.sin(5*angle-1.7*phase-height*7);
        for(let c=0;c<3;c++)colors[i*4+c]=far[c]+(core[c]-far[c])*near;
        colors[i*4+3]=1-patch*(1-.45*near)*(1-wave*wave*(3-2*wave));
    }
    geometry.setAttribute('color',new THREE.BufferAttribute(colors,4));
    return geometry;
}

// Keep the current sky and the last two photographed ones.
export class SkyGeometries {
    constructor(seed) { this.seed=seed;this.counts=[];this.sets=new Map(); }
    get(id) {
        let set=this.sets.get(id);
        if(set)this.sets.delete(id);
        else {
            const sky=systemSky(id);
            set={stars:this.counts.map((count,i)=>starGeometry(sky,
                seededRandom(`${this.seed}:stars:${id}:${i}`),count,i?790000:900000,i>0)),
                band:this.belt && bandGeometry(this.belt,sky)};
        }
        this.sets.set(id,set);
        for(const old of this.sets.keys()) {
            if(this.sets.size<=3)break;
            if(old!==this.active && old!==id)this.release(old);
        }
        return set;
    }
    release(id) {
        const set=this.sets.get(id);
        this.sets.delete(id);
        for(const geometry of set.stars)geometry.dispose();
        set.band?.dispose();
    }
    dispose() {
        for(const id of [...this.sets.keys()])this.release(id);
        // The paintings outlive a session. Let go of its GPU copies.
        for(const paint of paints)paint?.dispose();
    }
}

// Twelve sides around the painted circle skip the empty corners of a quad.
export const createNebulaGeometry=()=>new THREE.CircleGeometry(.5,12);

// Dress one layer as it looks in the named system. `photographed` layers belong
// to a gate's cube map, whose coarser texels already make a star larger.
export function dressSkyLayer(object,id,geometries,photographed=false) {
    const {kind,index}=object.userData.sky,sky=systemSky(id),material=object.material;
    if(kind==='band') {
        object.geometry=geometries.get(id).band;
        object.quaternion.copy(sky.band.quaternion);
        object.scale.copy(sky.band.scale);
        material.opacity=sky.band.opacity;
    } else if(kind==='stars') {
        object.geometry=geometries.get(id).stars[index];
        material.size=index?sky.stars.guide:sky.stars.size;
        material.userData.baseOpacity=index?sky.stars.glow:sky.stars.opacity;
        material.opacity=material.userData.baseOpacity*(photographed?.74:1);
    } else {
        const cloud=sky.clouds[index],u=material.uniforms;
        object.position.copy(cloud.position);
        object.quaternion.copy(cloud.quaternion);
        object.scale.copy(cloud.scale);
        u.paint.value=nebulaPaint(cloud.shape);
        // Material clones share uniform arrays. Replace the array, never its colours.
        u.gas.value=cloud.colours;u.shade.value=sky.shade;
        u.light.value=cloud.light;u.dust.value=cloud.dust;u.detail.value.copy(cloud.detail);
    }
    object.updateMatrix();
}

// One draw paints glowing gas and the soot in front of it. The first three
// texture channels hold the body, lit edges and hot heart. The fourth is a
// repeating grain that restores detail when a cloud fills the canopy.
export function createNebulaMaterial() {
    return createFlightEffectMaterial({
        uniforms:{paint:{value:null},gas:{value:[new THREE.Color(),new THREE.Color(),new THREE.Color()]},
            light:{value:0},dust:{value:0},shade:{value:new THREE.Color()},detail:{value:new THREE.Vector3(3,0,0)}},
        transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,
        vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:`
            uniform sampler2D paint;
            uniform vec3 gas[3],detail,shade;
            uniform float light,dust;
            varying vec2 vUv;
            void main(){
                vec3 cloud=texture2D(paint,vUv).rgb;
                float grain=texture2D(paint,vUv*detail.x+detail.yz).a;
                vec3 glow=light*(gas[0]*cloud.r*(1.-.8*dust)*(.45+1.1*grain)+gas[1]*cloud.g*(.25+1.5*grain)+gas[2]*cloud.b);
                float soot=dust*smoothstep(.12,.62,cloud.r*(.62+.76*grain));
                float bright=min(1.,max(glow.r,max(glow.g,glow.b)));
                float cover=1.-(1.-bright)*(1.-soot);
                gl_FragColor=vec4((glow+shade*soot)/max(cover,.001),cover);
                #include <colorspace_fragment>
            }`,
    });
}

const smooth=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x);};
const SIZE=256, MASK=SIZE-1;
let grain, ridges;
const paints=[];
// Paint the shapes behind the loading veil, one per slice. A jump then only
// swaps textures that are already on the GPU.
export function* prepareNebulaPaints(renderer) {
    if(!ridges){noiseFields();yield;}
    for(const shape of [BILLOW,VEIL,SHELL,PILLAR,WISP]) {
        const paint=nebulaPaint(shape);
        renderer?.initTexture?.(paint);yield;
    }
}
// Repeating noise fields, built once from integer lattices.
function noiseFields() {
    const rng=seededRandom('system-sky:grain'), lattice=Float32Array.from({length:4096},rng);
    const fill=(cells,octaves,ridged)=>{
        const field=new Float32Array(SIZE*SIZE);
        for(let octave=0,period=cells,gain=.5;octave<octaves;octave++,period*=2,gain*=.52) {
            const step=period/SIZE;
            for(let y=0;y<SIZE;y++) {
                const fy=y*step,iy=Math.floor(fy),ty=smooth(0,1,fy-iy);
                const row=iy*67+octave*911,next=((iy+1)%period)*67+octave*911;
                for(let x=0;x<SIZE;x++) {
                    const fx=x*step,ix=Math.floor(fx),tx=smooth(0,1,fx-ix),right=(ix+1)%period;
                    const a=lattice[row+ix*13&4095],b=lattice[row+right*13&4095];
                    const c=lattice[next+ix*13&4095],d=lattice[next+right*13&4095];
                    const value=(a+(b-a)*tx)*(1-ty)+(c+(d-c)*tx)*ty;
                    field[y*SIZE+x]+=gain*(ridged?1-Math.abs(value*2-1):value);
                }
            }
        }
        let low=Infinity,high=-Infinity;
        for(const value of field){low=Math.min(low,value);high=Math.max(high,value);}
        return field.map(value=>(value-low)/(high-low));
    };
    grain=fill(4,6,false);ridges=fill(4,5,true);
}
export function nebulaPaint(shape) {
    if(paints[shape])return paints[shape];
    if(!ridges)noiseFields();
    const data=new Uint8Array(SIZE*SIZE*4), shift=shape*53;
    const at=(field,x,y)=>field[((Math.round((y+4)*SIZE)&MASK)*SIZE)+(Math.round((x+4)*SIZE)&MASK)];
    for(let py=0;py<SIZE;py++)for(let px=0;px<SIZE;px++) {
        const u=(px+.5)/SIZE,v=(py+.5)/SIZE;
        // Bend the coordinates with the noise before drawing the shape.
        const bend=shape===SHELL?.30:.52;
        const wx=at(grain,u*.7+shift/97,v*.7)-.5,wy=at(grain,u*.7,v*.7+shift/71)-.5;
        const x=u*2-1+wx*bend,y=v*2-1+wy*bend,r=Math.hypot(x,y);
        const soft=at(grain,u+wx*.35+.31,v+wy*.35),line=at(ridges,u*1.2+wx*.5,v*1.2+wy*.5+.17);
        // Starlight reaches a cloud from one side, so no outline closes.
        const lit=smooth(.38,.72,at(grain,u*.6+.13+shift/61,v*.6+.57));
        let body=0,edge=0,heart=0;
        if(shape===BILLOW) {
            const reach=Math.exp(-((r/.50)**2)),density=reach*(.30+1.25*soft);
            const hollow=smooth(.22,.62,at(grain,u*1.4+wx*.6+.7,v*1.4+wy*.6));
            body=density**1.25*(.38+.74*hollow);
            edge=line**5*reach**.55*(.25+.9*lit)+Math.exp(-(((density-.46)/.12)**2))*lit*.34;
            heart=Math.exp(-((x-.14)**2+(y+.08)**2)/.035)*smooth(.25,.8,soft)*.75;
        } else if(shape===VEIL) {
            // Two broken arcs of a remnant, thin where the sheet is seen flat.
            const arc=Math.exp(-(((Math.hypot(x*.82,y+.75)-.95)/.25)**2)), second=Math.exp(-(((Math.hypot(x+.3,y-1.1)-1.02)/.16)**2));
            const sheet=Math.max(arc,.8*second)*Math.exp(-r*r/.34)*(.45+.95*soft);
            body=sheet*(.10+.5*soft);edge=sheet*(line**5*1.5*(.35+.9*lit)+.05);heart=sheet*line**13*lit;
        } else if(shape===SHELL) {
            const thick=.75+.7*soft,rim=Math.exp(-(((r-.55)/((r>.55?.07:.17)*thick))**2));
            body=Math.exp(-((r/.50)**4))*(.16+.30*soft)+rim*.30+Math.exp(-((r/.72)**4))*.07;
            edge=rim*(.18+.62*soft)*(.35+.75*line*(.5+lit));heart=Math.exp(-(((r-.40)/.07)**2))*line**4*lit*.7;
        } else if(shape===PILLAR) {
            // Columns rise from a ragged bank. Light comes from above.
            const column=Math.max(0,at(grain,u*.9+.4,v*.16+.2)*1.7-.45), top=y+.12-column*.95+(line-.5)*.10;
            const fade=Math.exp(-((x/.66)**4))*Math.exp(-(((y+.12)/.62)**4));
            body=(1-smooth(-.30,.12,top))*fade*(.35+.85*soft);
            edge=Math.exp(-(((top-.01)/(top>.01?.13:.055))**2))*fade*(.06+.62*lit)*(.4+.6*line);
            heart=Math.exp(-(((top-.16)/.24)**2))*Math.exp(-((x/.5)**2))*(.05+.08*soft);
        } else {
            // Long strands, folded a little and frayed along their lower side.
            const fold=y+.22*Math.sin(x*2.3+.6)+.1*Math.sin(x*5.1), strand=at(ridges,u*.55+wx*.2,fold*1.5+.5);
            const sheet=Math.exp(-((fold/(fold<0?.46:.22))**2))*Math.exp(-((x/.62)**4))*(.45+.75*soft);
            body=sheet*(.18+.55*strand);edge=sheet*strand**4*(.35+.6*lit);heart=sheet*Math.exp(-(((fold-.06)/.07)**2))*lit*soft*.3;
        }
        // Reach zero before the round proxy ends, so it never shows an outline.
        const frame=smooth(.98,.70,Math.hypot(u*2-1,v*2-1)), i=(py*SIZE+px)*4;
        // Ease into full density. A hard clip draws a contour inside the cloud.
        data[i]=255*(1-Math.exp(-1.4*body*frame));data[i+1]=255*(1-Math.exp(-1.4*edge*frame));
        data[i+2]=255*(1-Math.exp(-1.4*heart*frame));data[i+3]=255*grain[py*SIZE+px];
    }
    const texture=new THREE.DataTexture(data,SIZE,SIZE);
    texture.name='nebula-paint-'+shape;
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
    texture.magFilter=THREE.LinearFilter;texture.minFilter=THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps=true;texture.needsUpdate=true;texture.userData.shared=true;
    return paints[shape]=texture;
}

// The corona leaves the limb and falls off exponentially, measured in radii of
// that star. Small, dense stars keep a long needle-like fall. Giants have a deep, soft
// atmosphere. Each sprite reaches zero with no slope, so none shows its rim.
export function starGlint(profile) {
    const giant=smooth(20000,42000,profile.radius), dwarf=1-smooth(5000,14000,profile.radius);
    const reach=[4.6+4*dwarf-.8*giant, 9+11*dwarf-2.6*giant, 15+17*dwarf-5*giant];
    const height=[.34+.12*giant,.9+.9*dwarf+.1*giant,2+2.6*dwarf];
    const strength=[.62,.60,.62];
    return profile.corona.map(([inner,outer,,opacity],i)=>({inner,outer,
        size:profile.radius*reach[i],opacity:Math.min(.6,opacity*strength[i]*(1+.35*dwarf)),
        limb:2/reach[i],fall:2*height[i]/reach[i]}));
}
// A companion has one halo, between the main star's first two in width.
export const companionGlint=profile=>{
    const [near,wide]=starGlint(profile);
    return {...wide,opacity:near.opacity*.95,fall:wide.fall*.62};
};
// Half floats keep the faint tail free of 8-bit steps, which read as rings.
export function glintTexture(inner,outer,limb=0,fall=.2) {
    const size=128,data=new Uint16Array(size*size*4),from=new THREE.Color(inner),to=new THREE.Color(outer);
    // The corona is round, so one radius serves every texel around it.
    const steps=1023,line=new Uint16Array((steps+1)*4),half=THREE.DataUtils.toHalfFloat;
    for(let i=0;i<=steps;i++) {
        const r=i/steps, beyond=Math.max(0,r-limb);
        const window=Math.max(0,1-r*r);
        // Hollow behind the disc. A gate photographs the sky without depth.
        const light=Math.exp(-beyond/fall)*window*window*(limb?smooth(limb*.72,limb*.96,r):1);
        const blend=1-Math.exp(-beyond/(fall*1.5));
        line.set([from.r+(to.r-from.r)*blend,from.g+(to.g-from.g)*blend,from.b+(to.b-from.b)*blend,light].map(half),i*4);
    }
    for(let y=0,i=0;y<size;y++)for(let x=0;x<size;x++) {
        const at=Math.min(steps,Math.round(steps*Math.hypot((x+.5)/size*2-1,(y+.5)/size*2-1)))*4;
        for(let c=0;c<4;c++)data[i++]=line[at+c];
    }
    const texture=new THREE.DataTexture(data,size,size,THREE.RGBAFormat,THREE.HalfFloatType);
    texture.magFilter=texture.minFilter=THREE.LinearFilter;
    texture.needsUpdate=true;texture.userData.shared=true;
    return texture;
}

// The photosphere darkens and reddens toward its limb, more so on cool stars.
// A subclass keeps the shader on the copies drawn for companions and gates.
export class StarSurfaceMaterial extends THREE.MeshBasicMaterial {
    onBeforeCompile(shader) {
        shader.vertexShader=shader.vertexShader.replace('void main() {','varying vec3 vLimb,vSight;\nvoid main() {')
            .replace('#include <project_vertex>','#include <project_vertex>\nvLimb=normalMatrix*normal;vSight=-mvPosition.xyz;');
        shader.fragmentShader=shader.fragmentShader.replace('void main() {','varying vec3 vLimb,vSight;\nvoid main() {')
            .replace('#include <color_fragment>',`#include <color_fragment>
                float facing=clamp(dot(normalize(vLimb),normalize(vSight)),0.,1.);
                float cool=clamp(1.-diffuse.b/max(diffuse.r,.001),0.,1.);
                float disc=1.-(.34+.34*cool)*(1.-facing);
                diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.),.42*facing*facing*(1.-.55*cool))*pow(vec3(disc),vec3(.8,1.15,1.5))*1.12;`);
    }
    customProgramCacheKey() { return 'star-surface'; }
}
