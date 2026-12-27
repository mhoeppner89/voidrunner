// The last two transverse sections of demon.glb visible to the pilot.
// The game model is only a few triangles here. Retain the exact folds but
// add close-range armour panels, inspection covers and slotted radiators.
// Native +Z forward. Match the approved spread of the boom tips on screen.
import {V,rgb,enamel,BLACK} from './flightDeckKit.js';

const sections=[
    [.7989,[[.4532,-.0746],[.3247,-.0746],[.2971,-.1116],[.2971,-.1903],[.3247,-.2289]]],
    [.9908,[[.4443,-.1218],[.3336,-.1218],[.3099,-.1469],[.3099,-.2002],[.3336,-.2264]]],
];

// Bilinear coordinates on the rolled skin. A small inward displacement
// seats each plate on its parent fold, including at the knuckle.
function armour(k,side,front,aft){
    function surface(index){
        const position=(u,v,rise)=>{
            const a=aft[index].clone().lerp(front[index],u);
            const b=aft[index+1].clone().lerp(front[index+1],u);
            return a.lerp(b,v).multiplyScalar(1-(rise+12)/5000).toArray();
        };
        return (u0,v0,u1,v1,colour,rise=0,edge=colour)=>{
            const corners=[position(u0,v0,rise),position(u1,v0,rise),position(u1,v1,rise),position(u0,v1,rise)];
            const shades=[rgb(edge),rgb(edge),rgb(colour),rgb(colour)];
            if(side<0){corners.reverse();shades.reverse();}
            k.facet('metal',corners,shades);
        };
    }
    const roof=surface(0),chine=surface(1),wall=surface(2),skirt=surface(3);
    const skin=hex=>enamel(hex,'boom');
    roof(0,0,1,1,skin(0x762422),0,skin(0xb73329));
    chine(0,0,1,1,skin(0x863829),0,skin(0xd95136));
    wall(0,0,1,1,0x242935,0,0x535961);
    skirt(0,0,1,1,0x11151c,0,0x282e39);
    for(const [a,b] of [[.01,.31],[.32,.82],[.83,.99]]){
        chine(a,.04,b,.94,skin(0x571917),5);
        chine(a+.009,.064,b-.009,.87,skin(0x9d3029),8,skin(0xda4837));
        chine(a+.009,.065,b-.009,.09,enamel(0xe29b74,'accent'),12);
        wall(a,.045,b,.955,BLACK,6);
        wall(a+.009,.067,b-.009,.91,0x323845,12,0x48515b);
        wall(a+.009,.071,b-.009,.09,0x91695a,16);
        wall(a+.009,.836,b-.009,.875,0x1b2029,16);
        for(const x of [a+.03,b-.03]){
            wall(x-.006,.12,x+.006,.16,0xa7a29c,20);
            wall(x-.006,.72,x+.006,.76,0x716c62,20);
            chine(x-.006,.67,x+.006,.72,0xcc907e,12);
        }
    }
    wall(.393,.18,.747,.76,0x111520,16);
    for(let i=0;i<8;i++){
        const x=.4+i*.043;
        wall(x,.205,x+.031,.72,0x242834,21,0x474552);
        wall(x,.211,x+.006,.702,0x898581,25);
    }
    chine(.675,.15,.761,.8,0x312c32,12);
    for(const t of [.22,.43,.65])chine(.68,t,.756,t+.065,0x79655c,17);
    roof(.842,.13,.966,.9,skin(0x4a2224),6);
    roof(.862,.15,.965,.88,0x2d303c,9);
    wall(.86,.21,.954,.31,0xc58244,19);
    wall(.86,.34,.954,.4,0x9f4b24,19);
}

export function morriganBooms(k){
    for(const side of [-1,1]){
        const [aft,front]=sections.map(([z,row])=>row.map(([x,y])=>V(side*x*2.04,y+.015,.18-z).multiplyScalar(6800)));
        armour(k,side,front,aft);
    }
}
