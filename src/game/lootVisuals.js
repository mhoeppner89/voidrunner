import * as THREE from 'three';
import {COMMODITIES} from './data.js';
import {EQUIPMENT_RARITIES,RARITY_ORDER} from './equipmentCatalog.js';
import {hashString} from './random.js';

const QUALITIES=RARITY_ORDER;
const HALO_FROM=QUALITIES.indexOf('uncommon');
// Speed, radial swell, light strength and minimum diameter in CSS pixels.
// Common is used only for explicitly marked cargo. Its reach stays physical.
const HALOS={
    common:   [1.6, .06, .80,  0],
    uncommon:[1.4, .05, .62, 14],
    rare:     [1.8, .07, 1.05,19],
    epic:     [2.4, .09, 1.20,24],
    named:    [3.4, .12, 1.45,30],
};
const haloTime={value:0}, haloHeight={value:560};
function haloMaterial(rarity,local=false){
    const pulse=new THREE.Vector4(...HALOS[rarity]);
    if(local)pulse.w=0;
    return new THREE.ShaderMaterial({
        uniforms:{time:haloTime,viewHeight:haloHeight,color:{value:new THREE.Color(EQUIPMENT_RARITIES[rarity].color)},
            pulse:{value:pulse},doubleBeat:{value:rarity==='named'}},
        vertexShader:`
            uniform float time, viewHeight;
            uniform vec4 pulse;
            uniform bool doubleBeat;
            varying vec3 vNormal, vView;
            varying float vLight, vReach;
            void main(){
                float phase=time*pulse.x;
                float beat=.5+.5*sin(phase);
                if(doubleBeat){
                    // Two soft flashes, then a pause. Keep the amber core lit.
                    float second=.5+.5*sin(phase-1.95);
                    beat=max(pow(beat,8.),.72*pow(second,8.));
                }
                vec3 center=modelViewMatrix[3].xyz;
                vec3 offset=mat3(modelViewMatrix)*position;
                float radius=length(modelViewMatrix[0].xyz);
                float diameter=pulse.w*clamp(viewHeight/560.,1.,1.5);
                float floorRadius=diameter*max(0.,-center.z)/(viewHeight*projectionMatrix[1][1]);
                float reach=1.-smoothstep(2000.,3200.,length(center));
                // Widen the existing light in the image plane only. Its depth
                // stays at the crate, so cover still blocks the distant glow.
                float scale=1.+reach*max(0.,floorRadius/max(.001,radius)-1.);
                vReach=1.-1./scale;
                offset.xy*=scale;
                vec3 world=center+offset*(1.+pulse.y*beat);
                vNormal=normalize(normalMatrix*normal);
                // An expanded halo faces the screen. Keep the brightest point
                // over the crate even at the edge of a wide cockpit.
                vView=mix(normalize(-world),vec3(0.,0.,1.),vReach);
                vLight=(.62+.38*beat)*pulse.z;
                gl_Position=projectionMatrix*vec4(world,1.);
            }`,
        fragmentShader:`
            uniform vec3 color;
            varying vec3 vNormal, vView;
            varying float vLight, vReach;
            void main(){
                float facing=clamp(dot(normalize(vNormal),normalize(vView)),0.,1.);
                float f2=facing*facing;
                float body=.34*(.6*f2+.4*f2*f2);
                float soft=f2*f2, core=soft*soft*soft;
                float glow=mix(body,.34*soft+.94*core,vReach);
                gl_FragColor=vec4(color*glow*vLight,1.);
            }`,
        transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false,
    });
}
export function highestLootRarity(contents=[]){
    let best=0;
    for(const entry of contents)best=Math.max(best,QUALITIES.indexOf(entry.item?.rarity));
    return QUALITIES[best];
}
const sizes = {CargoS:[3,3,3], CargoM:[6,3,3], CargoL:[12,4,4]};
export const containerRadius=Object.fromEntries(Object.entries(sizes).map(([kind,size])=>[kind,Math.hypot(...size)*.5]));
const plain = new THREE.Color(0,0,0);
const tan = new THREE.Color(-1.07,-.83,-.57);
const sage = new THREE.Color(-.49,-.64,-.51);
const slate = new THREE.Color(-.48,-.55,-.64);

export function containerSize(units, trade=false) {
    return units>=8 ? 'CargoL' : units>1 || trade ? 'CargoM' : 'CargoS';
}
export function tradeCommodity(wreck) {
    const trade=wreck.id?.startsWith('wreck-jettison-') || wreck.distressEventId && !wreck.derelict && wreck.id?.startsWith('wreck-distress-');
    return trade ? wreck.contents[0]?.commodity : undefined;
}
// Derived from the current manifest, including after a partial collection.
export function wreckContainer(wreck) {
    let units=0;
    for(const entry of wreck.contents)
        if(entry.kind==='cargo' && Object.hasOwn(COMMODITIES,entry.commodity))units+=entry.quantity;
    return containerSize(units,!!tradeCommodity(wreck));
}
export function pickupContainer(pickup) {
    if(pickup.source==='practice')return 'CargoL';
    if(pickup.source==='evidence')return 'CargoM';
    if (!Object.hasOwn(COMMODITIES,pickup.commodity)) return 'CargoS';
    // Mounted combat cargo is a detached pod or stack. The courier key
    // and credit chips are deliberately excluded by the commodity check.
    return pickup.source==='combat' ? 'CargoL' : containerSize(pickup.amount,pickup.source==='jettison');
}
function commodityPaint(commodity) {
    switch (commodity) {
        case 'food': case 'medicine': case 'water': return sage;
        case 'electronics': case 'machinery': case 'arms': return slate;
        default: return tan;
    }
}
export function createLootVisualResources(){
    // The solid proxies are used only while streaming, or offline on a first visit.
    const boxes=Object.fromEntries(Object.entries(sizes).map(([name,size])=>[name,new THREE.BoxGeometry(...size)]));
    const edges=new THREE.EdgesGeometry(new THREE.BoxGeometry());
    const rock=new THREE.IcosahedronGeometry(1.19);
    const hull=new THREE.MeshStandardMaterial({color:0x283846,roughness:.7,metalness:.65});
    const stone=new THREE.MeshStandardMaterial({color:0x72695d,roughness:.96});
    const halo=new THREE.IcosahedronGeometry(1,3);
    const qualities=new Map(QUALITIES.map(rarity=>[rarity,{
        frame:new THREE.LineBasicMaterial({color:EQUIPMENT_RARITIES[rarity].color,toneMapped:false}),
        halo:haloMaterial(rarity),
    }]));
    const materials=[...qualities.values()].flatMap(q=>[q.frame,q.halo]);
    for(const resource of [...Object.values(boxes),rock,edges,hull,stone,halo,...materials])resource.userData.shared=true;
    return {boxes,rock,edges,hull,stone,halo,qualities};
}
export function setLootVisualRarity(root,resources,rarity){
    const quality=resources.qualities.get(rarity)??resources.qualities.get('common');
    root.userData.lootFrame.material=quality.frame;
    root.userData.lootRarity=resources.qualities.has(rarity)?rarity:'common';
    root.userData.ink=root.userData.lootNode.commodity ? commodityPaint(root.userData.lootNode.commodity)
        : root.userData.lootRarity==='common' ? plain : quality.frame.color;
    let halo=root.userData.lootHalo;
    if(resources.halo && (root.userData.lootNode?.prize || QUALITIES.indexOf(rarity)>=HALO_FROM)){
        if(!halo){
            halo=new THREE.Mesh(resources.halo,quality.halo);halo.raycast=()=>{};halo.renderOrder=2;
            root.add(halo);root.userData.lootHalo=halo;sizeHalo(root);
        }
        // Discovery-limited wrecks must not advertise their location.
        if(root.userData.lootNode.sensorRange && quality.halo.uniforms.pulse.value.w){
            quality.localHalo??=haloMaterial(rarity,true);
            quality.localHalo.userData.shared=true;
            halo.material=quality.localHalo;
        }else halo.material=quality.halo;
        halo.visible=true;
    }else if(halo)halo.visible=false;
}
// The glow reaches well past the crate's corners.
function sizeHalo(root){
    const halo=root.userData.lootHalo;
    if(!halo)return;
    halo.userData.radius=containerRadius[root.userData.container??'CargoS']*1.8;
    halo.scale.setScalar(halo.userData.radius);
}
export function setContainer(root,kind) {
    const data=root.userData;
    data.container=kind;
    data.lootBody.geometry=data.lootPaint.boxes[kind];
    data.lootFrame.scale.fromArray(sizes[kind]);
    sizeHalo(root);
}
export function createLootVisual(node,resources){
    const root=new THREE.Group(),body=new THREE.Mesh(resources.boxes.CargoS,resources.hull);
    const frame=new THREE.LineSegments(resources.edges,resources.qualities.get('common').frame);
    frame.raycast=()=>{};
    body.add(frame);
    body.rotation.set(.2,.35,.15);root.add(body);root.position.fromArray(node.position);
    Object.assign(root.userData,{lootNode:node,lootBody:body,lootPaint:resources,lootFrame:frame});
    setContainer(root,node.container??'CargoS');
    setLootVisualRarity(root,resources,node.lootRarity);
    return root;
}
// Every grade's shell shares one clock. Epic and legendary pulse faster.
export function pulseLootHalos(resources,time,height=560){
    haloTime.value=time;
    haloHeight.value=Math.max(240,height);
}
export function disposeLootVisualResources(resources){
    if(!resources)return;
    for(const resource of [...Object.values(resources.boxes),resources.rock,resources.edges,resources.hull,resources.stone,resources.halo,...[...resources.qualities.values()].flatMap(q=>[q.frame,q.halo,q.localHalo])])resource?.dispose();
    resources.qualities.clear();
}

// Every drop tumbles from its own starting attitude about its own axes, so
// a spill never drifts in lockstep (owner). The id seeds it, so the pose is
// stable across frames and reloads. A reused mesh reseeds on a new id.
function tumbleFor(data,key){
    if(data.tumble && data.tumbleKey===key) return data.tumble;
    let h=hashString(String(key))>>>0;
    const next=()=>{h=Math.imul(h^(h>>>15),2246822507)>>>0;h=Math.imul(h^(h>>>13),3266489909)>>>0;h^=h>>>16;return (h>>>0)/4294967296;};
    // Uniform random rotation (Shoemake).
    const u1=next(),u2=next()*Math.PI*2,u3=next()*Math.PI*2,a=Math.sqrt(1-u1),b=Math.sqrt(u1);
    const rate=base=>(next()<.5?-1:1)*base*(.6+next());
    data.tumbleKey=key;
    data.tumble={start:new THREE.Quaternion(a*Math.sin(u2),a*Math.cos(u2),b*Math.sin(u3),b*Math.cos(u3)),
        x:rate(.055),y:rate(.085),z:rate(.025),spin:.75+.5*next()};
    return data.tumble;
}
// Plain pickups without a crate body (ore lumps) use the same seeded drift.
export function tumbleObject(object,key,time){
    const t=tumbleFor(object.userData,key);
    object.quaternion.copy(t.start);
    object.rotateX(time*t.x);object.rotateY(time*t.y);object.rotateZ(time*t.z);
}

// Tumble the box inside the marker. Materials are shared by rarity, so
// switch and grow the shell on its own mesh.
export function poseLoot(root,time,launch,blast=false) {
    const {lootFrame,lootHalo,lootBody,lootNode,lootRarity}=root.userData;
    if (lootNode.container && root.userData.container!==lootNode.container) setContainer(root,lootNode.container);
    const t=tumbleFor(root.userData,lootNode.id??root.userData.targetId??root.id);
    if(!launch){
        tumbleObject(root,root.userData.tumbleKey,time);
        return;
    }
    root.rotation.set(0,0,0);
    const age=Math.max(0,launch.age);
    if(blast)lootBody.scale.setScalar(THREE.MathUtils.smoothstep(age,.085,.16));
    const spin=(blast?4.6:1.55)*(1-Math.exp(-1.6*age))*t.spin;
    if(launch.rotation)lootBody.quaternion.fromArray(launch.rotation);
    else lootBody.quaternion.copy(t.start);
    lootBody.rotateX(time*t.x+spin);
    lootBody.rotateY(time*t.y+spin*.32);
    lootBody.rotateZ(time*t.z-spin*.65);
    const onset=age-(blast?1.8:1.05);
    const lit=onset>=0 && !(onset>.055 && onset<.12 || onset>.2 && onset<.24);
    lootFrame.visible=lit;
    if(lootHalo){
        lootHalo.visible=lit && (lootNode.prize || QUALITIES.indexOf(lootRarity)>=HALO_FROM);
        // The glow swells out of the crate as its lights come on.
        const grow=Math.min(1,Math.max(0,onset*3.4));
        lootHalo.scale.setScalar(lootHalo.userData.radius*(.35+.65*grow*(2-grow)));
    }
}
