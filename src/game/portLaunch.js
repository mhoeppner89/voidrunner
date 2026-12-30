import * as T from 'three';
import {portFerry} from './portFerry.js';
import {STATION_TEMPLATES} from './stationTemplates.js';

// Two passenger locks and the clear lane under the landing apron. Coordinates
// are in the station's 100-unit frame, viewed from the player approach. Only
// install a service where both ends can meet a solid wall. The shuttle is a
// double-ended lift with thrusters, independent of the cargo and fighter pads.
// [left, right, platform level, left wall, right wall, outermost relief, sill]
export const PORT_LOCKS = {
    helix: [-12,12,-19.8,51.52,51.52,51.8,-16.9],
    rook: [-21,21,-24,59.54,59.54,59.54],
    haven: [-20,20,-24,66.37,66.37,69.33],
    'league-yard': [-21,21,-20,75.33,75.33,75.33],
    cinderfall: [-16,16,-37,52.32,52.32,54.72],
    cairn: [-21,21,-28,72.13,72.13,72.53],
    'gatehouse-twelve': [-21,21,-30,62.16,62.16,62.16],
    blackglass: [-21,21,-22,53.11,53.11,53.11],
    cinder: [-21,21,-35,47.32,47.32,47.32],
    nacre: [-7,7,-22.5,94.01,94.01,95.38],
    shepherd: [-21,21,-23,32.67,32.67,32.67],
    torchwell: [-11,21,-25,42.79,43.92,44.04],
    'generic-fortress-alt': [-48,-16,-9.5,62.92,63.34,64.16],
    'generic-fortress-gamma': [32,60,-11,37.88,37.88,38.48],
    'generic-shipyard': [-53,-29,-13,66.04,66.04,67.49],
    'generic-shipyard-alt': [-53,-29,-13,66.04,66.04,67.49],
    'generic-shipyard-gamma': [-53,-29,-13,65.8,65.8,67.31],
    'generic-observatory-gamma': [-49,-16,-12,77.26,77.26,77.34],
    'generic-stockade-gamma': [-13,13,-30,86.09,86.09,86.42],
    'generic-stockade': [-52,-33,-19,49.95,49.82,51.6],
};

const ease=t=>t*t*(3-2*t);
const clamp=t=>Math.max(0,Math.min(1,t));
const steel=0x465269, graphite=0x162233, trim=0xbfc6bf, glass=0x112237, amber=0xffac40;
export function addPortLaunch(model,design,scale) {
    const locks=PORT_LOCKS[design];
    if(!locks)return;
    const [left,right,y,a,b,front,sill=y]=locks;
    const axis=STATION_TEMPLATES[design]?.bays[0].outward??[0,0,1];
    // The platforms share one batch. The ferry moves as one rigid mesh.
    const box=new T.BoxGeometry(),normal=box.attributes.normal,face=[];
    for(let i=0;i<normal.count;i++){
        const l=.63+.37*normal.getY(i)+.13*normal.getX(i);
        face.push(l,l,l);
    }
    box.setAttribute('color',new T.Float32BufferAttribute(face,3));
    const paint=new T.MeshBasicMaterial({vertexColors:true});
    const base=new T.InstancedMesh(box,paint,90);
    const drive={value:0},car=portFerry(design==='rook'||design.startsWith('generic-fortress')?0x4ab3c2:0xe37a29,drive);
    base.count=0;
    base.name='Interterminal platforms'; car.name='Passenger launch';
    base.rotation.y=Math.atan2(axis[0],axis[2]);
    base.add(car);
    model.add(base);
    const m=new T.Matrix4(),c=new T.Color();
    function part(x,y,z,w,h,d,tint,gain=1) {
        const i=base.count++;
        m.makeScale(w,h,d).setPosition(x,y,z);
        base.setMatrixAt(i,m);
        base.setColorAt(i,c.setHex(tint).multiplyScalar(gain));
        return i;
    }
    const s=Math.min(1,Math.max(.58,6.6/scale)),z=front+1.6*s;
    const lamps=[];
    for(const [x,wall] of [[left,a],[right,b]]) {
        const span=z-wall;
        part(x,y-.21*s,wall+span/2,4.2*s,.4*s,span+1.8*s,steel);
        part(x,y-.18*s,z+.94*s,4.3*s,.33*s,.11*s,graphite);
        part(x,sill,wall,2*s,.94*s,.46*s,steel);
        part(x,(sill+y)/2+.36*s,wall+.33*s,1.66*s,sill-y+1.25*s,.42*s,graphite);
        if(sill>y){
            for(const sign of [-1,1])part(x+sign*.69*s,(sill+y)/2+.36*s,wall+.58*s,.18*s,sill-y+1.25*s,.14*s,steel);
            for(let j=0;j<3;j++)part(x,y+1.46*s+j*.66*s,wall+.58*s,1.3*s,.09*s,.11*s,steel);
            part(x,sill+.67*s,wall+.56*s,.55*s,.15*s,.16*s,amber,2.1);
        }
        // A covered pressure bridge follows the different setbacks of the
        // two terminals. Its seal meets the rear door at z - .61 * s.
        const end=z-.61*s;
        part(x,y+.55*s,(end+wall)/2-.14*s,1.42*s,1.08*s,span-.89*s,steel);
        part(x,y+.55*s,end-.20*s,1.48*s,1.15*s,.28*s,trim);
        part(x,y+.55*s,end-.035*s,1.10*s,.89*s,.07*s,glass);
        part(x,y+1.15*s,end-.21*s,.67*s,.06*s,.18*s,0xafffff,2);
        for(const sign of [-1,1]){
            part(x+sign*1.65*s,y-.5*s,wall+span/2,.27*s,.35*s,span+.85*s,graphite);
            part(x+sign*1.6*s,y+.08*s,wall+span*.4,.13*s,.17*s,span*.78,amber);
            part(x+sign*1.86*s,y-.14*s,z+1.01*s,.36*s,.15*s,.08*s,amber,2.4);
        }
        // Pads meet the two landing shoes exactly at y. Keep the guidance
        // marks outside the shoe contact patches and inset from the jets.
        for(const sign of [-1,1]){
            part(x+sign*.61*s,y-.005*s,z,.55*s,.01*s,.79*s,graphite);
            part(x+sign*.61*s,y,z+.48*s,.55*s,.015*s,.045*s,amber);
            part(x+sign*.94*s,y,z,.04*s,.015*s,.99*s,trim);
            part(x+sign*1.98*s,y,z,.07*s,.012*s,1.58*s,trim);
            part(x+sign*1.24*s,y-.16*s,z+1.01*s,.55*s,.11*s,.07*s,steel);
        }
        part(x,y,z+.84*s,3.8*s,.01*s,.056*s,amber);
        lamps.push(part(x,y-.14*s,z+1.01*s,1.7*s,.11*s,.07*s,amber));
    }
    car.scale.setScalar(s);
    const line={base,car,lamps,drive,c,left,right,y,z,s,run:4+(right-left)*.13,phase:design.length*.39};
    updatePortLaunch(line,0);
    return line;
}

export function updatePortLaunch(line,time){
    if(!line)return;
    const {base,car,lamps,drive,c,left,right,y,z,s,run,phase}=line;
    const leg=run+5.5,elapsed=(time+phase)%(leg*2),home=elapsed>=leg;
    const t=Math.min(1,(elapsed%leg)/run);
    const along=ease(clamp((t-.1)/.8));
    const lift=ease(clamp(Math.min(t,1-t)*6));
    const x=home ? right-(right-left)*along : left+(right-left)*along;
    car.position.set(x,y+lift*.78*s,z+lift*1.4*s);
    car.updateMatrix();
    // Draw the doors' green boarding strips only while the cabin is seated.
    const dock=t===1?(home?0:1):-1;

    if(dock!==line.dock){
        for(let i=0;i<2;i++)base.setColorAt(lamps[i],c.setHex(i===dock?0x61ffb2:amber).multiplyScalar(3));
        base.instanceColor.needsUpdate=true;
        line.dock=dock;
    }
    // Signed acceleration of the smoothstep crossing. Light the opposing
    // pair under braking, cutting out at coast and during lift/settle.
    drive.value=along>0 && along<1 ? (home?-1:1)*(t-.5)*2.5 : 0;
}
