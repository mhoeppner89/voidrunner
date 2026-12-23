import * as THREE from 'three';
import {COMMODITIES} from './data.js';
import {EQUIPMENT_RARITIES,RARITY_ORDER} from './equipmentCatalog.js';
import {hashString} from './random.js';

const QUALITIES=RARITY_ORDER;
// Rare and better crates sit in a pulsing sphere of their rarity colour, so
// good drops read from a distance (owner: a sphere, not a light beam).
const HALO_FROM=QUALITIES.indexOf('rare');
const haloTime={value:0};
// A soft ball of light (owner: soft glow, not a bubble): brightest through
// its middle, fading to nothing at the edge, so it has no visible rim.
// It breathes in the vertex shader; every grade shares one program.
function haloMaterial(color,rank){
    const epic=rank>=QUALITIES.indexOf('epic'), named=QUALITIES[rank]==='named';
    return new THREE.ShaderMaterial({
        uniforms:{time:haloTime,color:{value:new THREE.Color(color)},
            pulse:{value:new THREE.Vector3(named?3.4:epic?2.4:1.6, epic?.09:.06, named?1.35:epic?1.2:rank>=HALO_FROM?1.05:.8)}},
        vertexShader:`
            uniform float time; uniform vec3 pulse;
            varying vec3 vNormal, vView; varying float vBeat;
            void main(){
                float beat=.5+.5*sin(time*pulse.x);
                vBeat=beat;
                vec4 world=modelViewMatrix*vec4(position*(1.+pulse.y*beat),1.);
                vNormal=normalize(normalMatrix*normal);
                vView=normalize(-world.xyz);
                gl_Position=projectionMatrix*world;
            }`,
        fragmentShader:`
            uniform vec3 color; uniform vec3 pulse;
            varying vec3 vNormal, vView; varying float vBeat;
            void main(){
                float facing=clamp(dot(normalize(vNormal),normalize(vView)),0.,1.);
                // Path length through a sphere is proportional to facing; the
                // square keeps a wide, gentle falloff toward the edge.
                float glow=(.6*facing*facing+.4*facing*facing*facing*facing)*(.62+.38*vBeat)*pulse.z*.34;
                gl_FragColor=vec4(color*glow,1.);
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
    const qualities=new Map(QUALITIES.map((rarity,rank)=>[rarity,{
        frame:new THREE.LineBasicMaterial({color:EQUIPMENT_RARITIES[rarity].color,toneMapped:false}),
        halo:haloMaterial(EQUIPMENT_RARITIES[rarity].color,rank),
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
        halo.material=quality.halo;halo.visible=true;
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
export function pulseLootHalos(resources,time){
    haloTime.value=time;
}
export function disposeLootVisualResources(resources){
    if(!resources)return;
    for(const resource of [...Object.values(resources.boxes),resources.rock,resources.edges,resources.hull,resources.stone,resources.halo,...[...resources.qualities.values()].flatMap(q=>[q.frame,q.halo])])resource?.dispose();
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
