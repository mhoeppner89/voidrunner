import * as THREE from '../../../vendor/three.module.min.js';
import { shatteredArray } from './shatteredArray.js';

const V = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z);

function arrayRandom(seed) {
    return () => {
        seed = seed+0x6d2b79f5|0;
        let t = Math.imul(seed^seed>>>15,1|seed);
        t = t+Math.imul(t^t>>>7,61|t)^t;
        return ((t^t>>>14)>>>0)/4294967296;
    };
}

const PAINT = {
    girder:0x64717d, girderDark:0x333d48, rail:0x83909b, copper:0xa8683f, white:0xaab2b5, ochre:0xa87d42,
    rim:0x66747f, rib:0x424d58, hull:0x84412f, hullPale:0xb9b4a6, char:0x1b1a1c, ceramic:0xc9c7bf,
};
const AMBER = [1.9,.85,.2];
const SKIN = {cells:0,gold:1,silver:2,foil:3};

// Collects flat-shaded triangles in field coordinates.
function meshData(extra) {
    const data = {position:[],normal:[]};
    for (const [name,size] of Object.entries(extra)) data[name] = {size,values:[]};
    return data;
}
function toGeometry(data) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(data.position,3));
    g.setAttribute('normal',new THREE.Float32BufferAttribute(data.normal,3));
    for (const [name,part] of Object.entries(data)) if (part.size)
        g.setAttribute(name,new THREE.Float32BufferAttribute(part.values,part.size));
    g.computeBoundingSphere();
    return g;
}

function frameBuilder() {
    const data = meshData({color:3,plating:3,glow:3});
    const tint = new THREE.Color(), a = V(), b = V(), c = V(), n = V(), e = V();
    let matrix = new THREE.Matrix4(), offset = 0;
    const face = (points,hex,glow) => {
        a.fromArray(points[0]); b.fromArray(points[1]); c.fromArray(points[2]);
        n.subVectors(b,a).cross(e.subVectors(c,a)).normalize().transformDirection(matrix);
        tint.setHex(hex);
        for (let i=1;i<points.length-1;i++) for (const p of [points[0],points[i],points[i+1]]) {
            a.fromArray(p).applyMatrix4(matrix);
            data.position.push(a.x,a.y,a.z);
            data.normal.push(n.x,n.y,n.z);
            data.color.values.push(tint.r,tint.g,tint.b);
            data.plating.values.push(p[0]+offset,p[1],p[2]);
            data.glow.values.push(...glow);
        }
    };
    // A box about local (x,y,z) with its four X-parallel edges cut back.
    const block = (x,y,z,w,h,d,hex,cut=0,glow=[0,0,0]) => {
        const X = w/2, Y = h/2, Z = d/2;
        const ring = cut ? [[Y-cut,Z],[Y,Z-cut],[Y,cut-Z],[Y-cut,-Z],[cut-Y,-Z],[-Y,cut-Z],[-Y,Z-cut],[cut-Y,Z]]
            : [[Y,Z],[Y,-Z],[-Y,-Z],[-Y,Z]];
        const at = (side,[q,r]) => [x+side*X,y+q,z+r];
        ring.forEach((p,i) => {
            const next = ring[(i+1)%ring.length];
            face([at(-1,p),at(1,p),at(1,next),at(-1,next)],hex,glow);
        });
        face(ring.map(p=>at(1,p)).reverse(),hex,glow);
        face(ring.map(p=>at(-1,p)),hex,glow);
    };
    // Bent strips at a broken end. `side` is the direction of the break along X.
    const splinters = (x,side,h,d,count,rng,hex=PAINT.girderDark) => {
        for (let i=0;i<count;i++) {
            // Tears follow the skin around the edge of the section.
            const a = (i+rng()*.7)/count*Math.PI*2, k = .5/Math.max(Math.abs(Math.cos(a)),Math.abs(Math.sin(a)));
            const y = Math.cos(a)*k*h, z = Math.sin(a)*k*d, w = 3+rng()*4, reach = 7+rng()*7;
            const tip = [x+side*reach,y+(rng()-.5)*11,z+(rng()-.5)*11];
            const base = [[x,y-w,z],[x,y+w*.5,z+w],[x,y+w*.5,z-w]];
            for (let k=0;k<3;k++) {
                const p = base[k], q = base[(k+1)%3];
                face(side>0 ? [p,tip,q] : [q,tip,p],i%3?hex:PAINT.char,[0,0,0]);
            }
        }
    };
    return {
        data,block,face,splinters,
        place(m,shift=0) { matrix = m; offset = shift; },
    };
}

function skinBuilder() {
    const data = meshData({sheet:2,skin:3,grain:3});
    const p = V(), n = V(), g = V();
    // Corners are [sheetX, sheetY] at local depth z. `back` turns the winding.
    return {data, face(matrix,corners,z,style,seed,wear,origin=[0,0],back=false) {
        n.set(0,0,back?-1:1).transformDirection(matrix);
        g.set(1,0,0).transformDirection(matrix);
        const order = back ? [...corners].reverse() : corners;
        for (let i=1;i<order.length-1;i++) for (const [x,y] of [order[0],order[i],order[i+1]]) {
            p.set(x,y,z).applyMatrix4(matrix);
            data.position.push(p.x,p.y,p.z);
            data.normal.push(n.x,n.y,n.z);
            data.sheet.values.push(x+origin[0],y+origin[1]);
            data.skin.values.push(style,seed,wear);
            data.grain.values.push(g.x,g.y,g.z);
        }
    }};
}

function drawPanel(box,matrix,frame,skin,rng) {
    const [w,h,d] = box.size, X = w/2, Y = h/2, [ox,oy] = box.sheet;
    const [left,right,bottom,top] = box.torn, style = SKIN[box.skin];
    const sheet = [[-X,-Y],[X,-Y],[X,Y],[-X,Y]];
    frame.place(matrix,ox);
    skin.face(matrix,sheet,d*.28,style,box.seed,box.wear,[ox,oy]);
    skin.face(matrix,sheet,-1,SKIN.foil,box.seed,box.wear,[ox,oy],true);
    // Rolled rim on intact edges. A torn edge shows its tiles and rib ends.
    if (!bottom) frame.block(0,-Y+4,0,w,8,d,PAINT.rim);
    if (!top) frame.block(0,Y-4,0,w,8,d,PAINT.rim);
    if (!left) frame.block(-X+4,0,0,8,h-16,d,PAINT.rim);
    if (!right) frame.block(X-4,0,0,8,h-16,d,PAINT.rim);
    const spine = Math.max(1,Math.round(w/130)), ribs = Math.max(2,Math.round(h/62));
    for (let i=0;i<spine;i++) frame.block(((i+.5)/spine-.5)*w,0,-d*.25,13,h-(top||bottom?0:14),d*.5,PAINT.girder);
    for (let i=0;i<ribs;i++) frame.block(0,((i+.5)/ribs-.5)*h,-d*.19,w-(left||right?0:14),5,d*.38,PAINT.rib);
    // Hinge arms reach across the narrow gap to the hoop or the inner tier.
    if (box.arms) for (const x of [-.3,.3]) {
        frame.block(x*w,-Y-box.arms/2+6,-d*.1,9,box.arms+12,d*.45,PAINT.rail);
        frame.block(x*w,-Y+9,-d*.1,24,12,d*.75,PAINT.girder);
    }
    const edges = [[left,-X,-Y,-X,Y,-1,0],[right,X,-Y,X,Y,1,0],[bottom,-X,-Y,X,-Y,0,-1],[top,-X,Y,X,Y,0,1]];
    for (const [torn,x0,y0,x1,y1,nx,ny] of edges) {
        if (!torn) continue;
        const length = Math.hypot(x1-x0,y1-y0), teeth = Math.ceil(length/13);
        const at = t => [x0+(x1-x0)*t,y0+(y1-y0)*t];
        for (let i=0;i<teeth;i++) {
            const reach = 3+rng()*11, a = at(i/teeth), b = at((i+1)/teeth), t = (i+.15+rng()*.7)/teeth;
            const tip = at(t); tip[0] += nx*reach; tip[1] += ny*reach;
            const tooth = nx>0||ny<0 ? [a,tip,b] : [b,tip,a];
            skin.face(matrix,tooth,d*.28,style,box.seed,box.wear,[ox,oy]);
            skin.face(matrix,tooth,-1,SKIN.foil,box.seed,box.wear,[ox,oy],true);
        }
        // Close the slab between its face and backing along the tear.
        const lower = [x0,y0,-d*.5], a = [x0,y0,d*.28], b = [x1,y1,d*.28], c = [x1,y1,-d*.5];
        frame.face(nx>0||ny<0 ? [a,lower,c,b] : [b,c,lower,a],PAINT.char,[0,0,0]);
    }
}

function drawGirder(box,matrix,frame,rng) {
    const [l,h,d] = box.size, torn = box.tornEnds ?? [false,false];
    frame.place(matrix);
    frame.block(0,0,0,l-2,h*.68,d*.68,PAINT.girderDark,h*.14);
    const bays = Math.max(2,Math.round(l/58));
    for (let i=0;i<=bays;i++) {
        const end = i===0 || i===bays;
        if (i===0 && torn[0] || i===bays && torn[1]) continue;
        const width = end?13:7;
        frame.block((i/bays-.5)*(l-width),0,0,width,h,d,end?PAINT.rail:PAINT.girder,h*.17);
    }
    // Four chords, an armoured raceway and one copper bus bar.
    for (const y of [-1,1]) for (const z of [-1,1]) frame.block(0,y*h*.39,z*d*.39,l-4,h*.13,d*.11,PAINT.rail);
    frame.block(0,0,d*.38,l-26,h*.34,d*.13,PAINT.white);
    frame.block(0,-h*.12,-d*.38,l-16,h*.13,d*.12,PAINT.copper);
    frame.block(0,h*.12,-d*.38,l-16,h*.13,d*.12,PAINT.ochre);
    if (torn[0]) frame.splinters(-l/2+2,-1,h*.8,d*.8,9,rng);
    if (torn[1]) frame.splinters(l/2-2,1,h*.8,d*.8,9,rng);
    if (box.lamp) frame.block(l*.31,0,d*.47,9,h*.2,d*.06,0x2b1c0c,0,AMBER);
}

function drawHub(box,matrix,frame) {
    const [w,h,d] = box.size;
    // Blocks chamfer their X edges, so turn the drum to lie along local X.
    frame.place(matrix.clone().multiply(new THREE.Matrix4().makeRotationY(-Math.PI/2)));
    frame.block(0,0,0,d*.86,h*.86,w*.86,PAINT.girderDark,16);
    for (const [x,l,hex] of [[-.44,.12,PAINT.rail],[-.13,.1,PAINT.girder],[.13,.1,PAINT.girder],[.385,.17,PAINT.white]])
        frame.block(x*d,0,0,l*d,h,w,hex,13);
    for (const s of [-1,1]) for (const y of [-.27,0,.27]) {
        frame.block(0,y*h,s*w*.44,d*.72,h*.12,w*.06,PAINT.ochre);
        frame.block(0,s*h*.44,y*w,d*.72,h*.06,w*.12,PAINT.rib);
    }
    frame.block(d*.475,0,0,d*.024,h*.66,w*.66,PAINT.girderDark,16);
    for (let i=0;i<8;i++) {
        const a = (i+.5)*Math.PI/4;
        frame.block(d*.48,Math.cos(a)*h*.42,Math.sin(a)*w*.42,d*.036,9,9,i===1?0x2b1c0c:PAINT.rib,2,i===1?AMBER:[0,0,0]);
    }
}

function drawReceiver(box,matrix,frame) {
    const [w,h,d] = box.size;
    frame.place(matrix.clone().multiply(new THREE.Matrix4().makeRotationY(-Math.PI/2)));
    frame.block(0,0,0,d*.9,h*.8,w*.8,PAINT.girderDark,14);
    frame.block(d*.38,0,0,d*.14,h,w,PAINT.ceramic,17);
    frame.block(-d*.42,0,0,d*.16,h,w,PAINT.rail,17);
    // The outer cap carries a stepped radiator and the pointing sight.
    frame.block(d*.44,0,0,d*.08,h*.74,w*.74,PAINT.girderDark,12);
    for (let i=0;i<7;i++) frame.block(d*.468,(i-3)*h*.095,0,d*.05,h*.035,w*(.68-.05*Math.abs(i-3)),i%3?PAINT.copper:PAINT.rail);
    frame.block(d*.48,0,0,d*.04,h*.2,w*.2,PAINT.ochre,4);
    // Heat-stained tubes face the dish.
    for (let i=0;i<6;i++) {
        const a = i*Math.PI/3;
        frame.block(0,Math.cos(a)*h*.39,Math.sin(a)*w*.39,d*.72,8,8,i%2?PAINT.copper:PAINT.ochre);
    }
}

function drawHull(box,matrix,frame,rng) {
    const [w,h,d] = box.size;
    // Local X runs from the bow (+) to the stern (-); the box has its bow at -Z.
    frame.place(matrix.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI/2)));
    if (box.part==='pod') {
        frame.block(d*.03,0,0,d*.88,h*.86,w*.86,PAINT.hullPale,9);
        for (let i=0;i<4;i++) frame.block((-.24+i*.235)*d,0,0,d*.05,h,w,i%2?PAINT.rib:PAINT.ochre,11);
        frame.block(-d*.415,0,0,d*.02,h*.74,w*.74,PAINT.char,8);
        frame.splinters(-d*.4,-1,h*.82,w*.82,14,rng,PAINT.hullPale);
        return;
    }
    const bow = box.part==='bow', broken = bow?-1:1;
    frame.block(broken*d*.01,0,0,d*.84,h*.8,w*.8,PAINT.hull,12);
    for (const s of [-1,1]) {
        frame.block(-d*.05,0,s*w*.44,d*.6,h*.42,w*.1,PAINT.hullPale,4);
        frame.block(-d*.12,s*h*.43,0,d*.55,h*.12,w*.46,bow?PAINT.hullPale:PAINT.rib,2);
    }
    for (let i=0;i<4;i++) frame.block((-.36+i*.2)*d,0,0,5,h*.93,w*.9,PAINT.girderDark,13);
    if (bow) {
        frame.block(d*.42,0,0,d*.15,h*.62,w*.62,PAINT.hullPale,9);
        frame.block(d*.24,h*.41,0,d*.13,h*.16,w*.5,0x14202a);
    } else {
        for (const s of [-1,1]) {
            frame.block(-d*.42,0,s*w*.24,d*.15,h*.62,w*.4,PAINT.rib,10);
            frame.block(-d*.49,0,s*w*.24,d*.015,h*.42,w*.27,0x0e0f12,6);
        }
    }
    // Burnt bulkhead, sheared decks and the skin peeled back around them.
    frame.block(broken*d*.435,0,0,d*.016,h*.7,w*.7,PAINT.char,9);
    for (const y of [-.2,0,.2]) frame.block(broken*d*.46,y*h,(y*31%1-.1)*w*.2,d*.06,h*.035,w*(.5-y*y*3),PAINT.rib);
    frame.block(broken*d*.465,h*.04,-w*.12,d*.07,h*.52,w*.05,PAINT.girder);
    frame.splinters(broken*(d*.43),broken,h*.76,w*.76,18,rng,PAINT.hull);
}

// Chips too small to matter to a hull. They trail from the wound along the
// freighter's course and gather around the loose petals.
function drawChips(layout,frame,skin,rng) {
    const pieces = layout.boxes.filter(box=>box.kind==='panel' && box.wear>.36);
    const matrix = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = V(1,1,1);
    for (let i=0;i<150;i++) {
        const at = i%2 ? V(...pieces[(i>>1)%pieces.length].position)
            : layout.wound.clone().addScaledVector(layout.course,Math.pow(rng(),1.3)*1100-90);
        const spread = i%2 ? 190 : 110;
        at.add(V(rng()-.5,rng()-.5,rng()-.5).multiplyScalar(2*spread));
        q.setFromEuler(e.set(rng()*6.3,rng()*6.3,rng()*6.3));
        matrix.compose(at,q,one);
        const s = 2+rng()*rng()*7;
        if (i%5<3) {
            const chip = [[-s,-s*.6],[s*.8,-s],[s,s*.5],[-s*.3,s]], style = i%3;
            skin.face(matrix,chip,0,style,.5,.2,[i*31,i*17]);
            skin.face(matrix,chip,0,SKIN.foil,.5,.2,[0,0],true);
        } else {
            frame.place(matrix);
            frame.block(0,0,0,s*2,s*.5,s*.8,i%4?PAINT.girderDark:PAINT.rail);
        }
    }
}

const SHARED_GLSL = `
float arrayHash(vec2 p) { vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float arrayNoise(vec2 p) {
    vec2 i=floor(p),f=fract(p); f*=f*(3.-2.*f);
    return mix(mix(arrayHash(i),arrayHash(i+vec2(1,0)),f.x),mix(arrayHash(i+vec2(0,1)),arrayHash(i+vec2(1,1)),f.x),f.y);
}
// Coverage of a line of the given half width at every integer. It settles on
// the line's average once a period is narrower than a pixel.
float arrayLine(float x,float width,float px) {
    float d=.5-abs(fract(x)-.5);
    return mix(clamp((width-d)/max(px,1e-4)+.5,0.,1.),2.*width,smoothstep(.35,.9,px));
}`;

function skinMaterial(layout) {
    const material = new THREE.MeshStandardMaterial({name:'shattered-array-skin',color:0xffffff,metalness:1,roughness:.2,fog:false});
    material.customProgramCacheKey = () => 'shattered-array-skin-1';
    material.onBeforeCompile = shader => {
        shader.uniforms.uWoundAt = {value:layout.wound};
        shader.uniforms.uWoundCourse = {value:layout.course};
        shader.uniforms.uSunward = {value:V(-478,168,550).normalize()};
        // Cowl in the same field coordinates, for its reflection.
        shader.uniforms.uCowl = {value:new THREE.Vector4(-12000,-4000,-10000,12200)};
        shader.vertexShader = shader.vertexShader.replace('#include <common>',`#include <common>
attribute vec2 sheet; attribute vec3 skin; attribute vec3 grain;
varying vec2 vSheet; varying vec3 vSkin; varying vec3 vGrain; varying vec3 vField;`)
            .replace('#include <begin_vertex>',`#include <begin_vertex>
vSheet=sheet; vSkin=skin; vGrain=normalMatrix*grain; vField=position;`);
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>',`#include <common>
varying vec2 vSheet; varying vec3 vSkin; varying vec3 vGrain; varying vec3 vField;
uniform vec3 uWoundAt,uWoundCourse,uSunward; uniform vec4 uCowl;
float arrayRough,arrayMetal; vec2 arrayTilt;
${SHARED_GLSL}`)
            .replace('#include <color_fragment>',`#include <color_fragment>
{
    bool cells=vSkin.x<.5, foil=vSkin.x>2.5;
    float pitch=cells?31.:foil?64.:29.;
    vec2 at=vSheet/pitch+vSkin.y*17., tile=floor(at), in_=fract(at), px=fwidth(at);
    float grainy=max(px.x,px.y), detail=1.-smoothstep(.12,.5,grainy);
    float h1=arrayHash(tile), h2=arrayHash(tile+71.3), h3=arrayHash(tile+137.9);
    float cloud=arrayNoise(vSheet*.021+vSkin.y*40.), fine=arrayNoise(vSheet*.13);
    // Heat and torn tiles follow the freighter's path through the dish.
    vec3 off=vField-uWoundAt; off-=uWoundCourse*dot(off,uWoundCourse);
    float scorch=(1.0-smoothstep(120.,380.,length(off)+130.*(cloud-.5)))*.85;
    float hurt=max(vSkin.z,scorch);
    float gone=step(1.-hurt*hurt*.62,h3);
    float seam=max(arrayLine(at.x,.022,px.x),arrayLine(at.y,.022,px.y));
    vec3 toEye=normalize(vViewPosition);
    float facing=abs(dot(toEye,normalize(vNormal)));
    vec3 paint; arrayTilt=(vec2(h1,h2)-.5)*.075;
    if (cells) {
        vec2 cell=at*4.; vec2 cpx=px*4.;
        float grid=max(arrayLine(cell.x,.035,cpx.x),arrayLine(cell.y,.035,cpx.y));
        float bus=max(arrayLine(at.x*2.+.5,.024,px.x*2.),arrayLine(cell.y*5.,.09,cpx.y*5.)*.3);
        float ch=arrayHash(floor(cell)+9.1);
        // Thin film: blue at rest, sliding to teal and violet with the angle.
        float phase=.44+.36*sin(6.2832*(1.1*(1.-facing)+.55*cloud+.10*h1+.05*ch));
        paint=mix(vec3(.055,.10,.62),vec3(.02,.30,.86),smoothstep(.0,.55,phase));
        paint=mix(paint,vec3(.05,.58,.84),smoothstep(.5,.85,phase)*.62);
        paint=mix(paint,vec3(.22,.12,.76),(1.0-smoothstep(.06,.24,phase))*.55);
        paint*=.78+.36*mix(.5,ch,detail)+.10*(h2-.5);
        paint=mix(paint,vec3(.50,.66,.82),bus*.55);
        paint=mix(paint,vec3(.010,.018,.045),grid*.80);
        paint=mix(paint,vec3(.40,.47,.55),seam*.8);
        arrayRough=.27+.10*ch; arrayMetal=.86;
        arrayTilt+=(in_-.5)*.05*detail;
    } else if (foil) {
        // Crinkled blanket: long soft creases with a finer fold across them.
        float fold=arrayNoise(vSheet*vec2(.045,.075)+vSkin.y*9.);
        paint=mix(vec3(.56,.31,.13),vec3(.80,.52,.24),fold);
        paint*=.66+.34*cloud;
        paint=mix(paint,vec3(.16,.13,.11),seam*.8);
        arrayRough=.42; arrayMetal=.9;
        arrayTilt=(vec2(fold,arrayNoise(vSheet*vec2(.08,.05)+31.))-.5)*.5+(fine-.5)*.10*detail;
    } else {
        paint=vSkin.x<1.5?vec3(1.,.655,.27):vec3(.80,.85,.89);
        paint*=.90+.14*h1;
        paint=mix(paint,paint*vec3(.60,.52,.46),smoothstep(.52,.86,cloud)*.55);
        paint=mix(paint,vec3(.10,.09,.085),seam);
        vec2 bolt=abs(in_-.5)-.40;
        paint*=1.-.55*detail*(1.-smoothstep(.02,.034,length(bolt)));
        arrayRough=.17+.07*fine; arrayMetal=1.;
        // Each tile is a shallow mirror and carries its own small sun.
        arrayTilt+=(in_-.5)*.17*detail;
    }
    if (!foil) {
        // Missing tiles leave the honeycomb core and its adhesive visible.
        vec2 core=at*4.; vec2 kpx=px*4.;
        float comb=max(arrayLine(core.x+.5*core.y,.09,kpx.x+.5*kpx.y),arrayLine(core.y,.09,kpx.y));
        float hole=gone*(1.-seam);
        paint=mix(paint,mix(vec3(.030,.029,.033),vec3(.20,.17,.14),comb),hole);
        arrayRough=mix(arrayRough,.82,hole); arrayMetal=mix(arrayMetal,.35,hole); arrayTilt*=1.-hole;
        // Impact stars in the tiles that held.
        vec2 star=in_-vec2(h2,h1); float r=length(star), turn=atan(star.y,star.x);
        turn+=.5*sin(turn*3.+h3*40.); float ray=abs(fract(turn*.955+h1*5.)-.5);
        float crack=step(1.-hurt*.3,arrayHash(tile+211.7))*(1.-hole)*detail
            *(1.-smoothstep(.0,.016,ray*max(r,.2)))*(1.-smoothstep(.15,.5+.3*h3,r))*(1.0-smoothstep(.03,.09,grainy));
        paint=mix(paint,vec3(.60,.65,.68),crack*.5); arrayRough+=crack*.4;
    }
    float soot=scorch*smoothstep(.18,.75,cloud*.6+fine*.4+scorch*.35);
    paint*=1.-.86*soot; arrayRough=mix(arrayRough,.75,soot);
    // Tiles that shrink below a pixel keep their spread of angles as gloss.
    arrayRough+=.12*(1.-detail);
    diffuseColor.rgb=paint;
}`)
            .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(arrayRough,.08,1.);')
            .replace('#include <metalnessmap_fragment>','float metalnessFactor=arrayMetal;')
            .replace('#include <normal_fragment_maps>',`vec3 arrayX=normalize(vGrain);
normal=normalize(normal+arrayX*arrayTilt.x+cross(normal,arrayX)*arrayTilt.y);`)
            .replace('#include <lights_fragment_maps>',`#include <lights_fragment_maps>
#ifdef RE_IndirectSpecular
{
    // Cowl fills a quarter of this sky, so the mirrors have to show it.
    vec3 ray=inverseTransformDirection(reflect(-geometryViewDir,geometryNormal),viewMatrix);
    vec3 away=uCowl.xyz-vField;
    float along=dot(ray,away), miss=sqrt(max(dot(away,away)-along*along,0.)), blur=uCowl.w*(.03+.5*material.roughness*material.roughness);
    float cover=step(0.,along)*(1.-smoothstep(uCowl.w-blur,uCowl.w+blur,miss));
    float depth=along-sqrt(max(uCowl.w*uCowl.w-miss*miss,0.));
    vec3 ground=normalize(ray*depth-away);
    vec3 basalt=mix(vec3(.05,.052,.062),vec3(.25,.24,.235),arrayNoise(ground.xy*7.+ground.z*5.));
    radiance=mix(radiance,basalt*(.12+3.*max(dot(ground,uSunward),0.)),cover);
}
#endif`);
    };
    return material;
}

function frameMaterial() {
    const material = new THREE.MeshStandardMaterial({name:'shattered-array-frame',vertexColors:true,metalness:.7,roughness:.5,fog:false});
    material.customProgramCacheKey = () => 'shattered-array-frame-1';
    material.onBeforeCompile = shader => {
        shader.vertexShader = shader.vertexShader.replace('#include <common>',`#include <common>
attribute vec3 plating; attribute vec3 glow; varying vec3 vPlating,vGlow;`)
            .replace('#include <begin_vertex>','#include <begin_vertex>\nvPlating=plating; vGlow=glow;');
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vPlating,vGlow; float frameGrime;
${SHARED_GLSL}
float frameNoise(vec3 p) {
    float i=floor(p.z),f=fract(p.z); f*=f*(3.-2.*f);
    return mix(arrayNoise(p.xy+i*37.),arrayNoise(p.xy+(i+1.)*37.),f);
}`)
            .replace('#include <color_fragment>',`#include <color_fragment>
{
    vec3 px=fwidth(vPlating); float close=1.-smoothstep(1.,5.,max(px.x,max(px.y,px.z)));
    float plate=arrayLine(vPlating.x/27.,.022,px.x/27.);
    float tone=arrayHash(vec2(floor(vPlating.x/27.),floor((vPlating.y+vPlating.z)/31.)));
    frameGrime=frameNoise(vPlating*vec3(.06,.13,.13))*.6+frameNoise(vPlating*.47)*.4;
    diffuseColor.rgb*=(.80+.26*tone)*(1.-.30*smoothstep(.40,.85,frameGrime))*(1.-.6*plate*close);
}`)
            .replace('#include <roughnessmap_fragment>','float roughnessFactor=roughness-.12+.34*frameGrime;')
            .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vGlow;');
    };
    return material;
}

export function createShatteredArray(layout=shatteredArray()) {
    const frame = frameBuilder(), skin = skinBuilder(), rng = arrayRandom(718);
    const matrix = new THREE.Matrix4(), position = V(), rotation = new THREE.Euler(), q = new THREE.Quaternion(), one = V(1,1,1);
    const draw = {panel:(box,m)=>drawPanel(box,m,frame,skin,rng),girder:(box,m)=>drawGirder(box,m,frame,rng),
        hub:(box,m)=>drawHub(box,m,frame),receiver:(box,m)=>drawReceiver(box,m,frame),hull:(box,m)=>drawHull(box,m,frame,rng)};
    for (const box of layout.boxes) {
        q.setFromEuler(rotation.set(...box.rotation));
        draw[box.kind](box,matrix.compose(position.fromArray(box.position),q,one).clone());
    }
    drawChips(layout,frame,skin,rng);
    const root = new THREE.Group();
    root.name = 'shattered-array';
    for (const [name,data,material] of [['frame',frame.data,frameMaterial()],['skin',skin.data,skinMaterial(layout)]]) {
        const mesh = new THREE.Mesh(toGeometry(data),material);
        mesh.name = 'shattered-array-'+name;
        mesh.raycast = () => {};
        mesh.matrixAutoUpdate = false;
        root.add(mesh);
    }
    return root;
}
