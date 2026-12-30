// The same regular can occupy different places on different visits. Keep
// identity and wardrobe here, and the hands, props and eyelines in each set.
import {seededRandom} from './random.js';
import {K,paint} from './opusHelixKit.js';
import {customerPortrait} from './barPortraits.js';
import {Figure} from './opusHelixPeople.js';
import {CAPTAIN_RIGS,castSeats,regularKey} from './barRegulars.js';

// Rig controls the grip and posture. Outfit and hairstyle are independent.
// A null style retains the original sculpt for that part of the costume.
export const regulars=[
    // Callsign, name, rig, head, jacket, cloth, trim, complexion, hair
    ['ada','Ada Beck','crew','crest','flight',0xa43329,0xf2bb5e,0x985e41,0x291e25],
    ['teo','Teo Rusk','drifter','shaved','rigging',0x2d6871,0xc98d36,0x774632,0x201512],
    ['nell','Nell Tan','stock-traffic','bun','officer',0x283e66,0xfce6ae,0xb8784b,0x201920],
    ['ilya','Ilya Kerr','docker',null,null,0x3c4656,0xc96a28,0xc38963],
    ['joss','Joss Vale','lane-patron',null,null,0x36435a,0x4d6357],
    ['uma','Uma Bell','crew','coils','wrap',0x284944,0x49b6a1,0x794329,0x211821],
    ['otis','Otis Leung','docker','watchcap','flight',0x3e5852,0xd9752c,0x996043,0x352622],
    ['kit','Kit Sayer','stock-traffic',null,null,0x77362f,0x865039,0x7d4835],
    ['harlan','Harlan Moss','drifter',null,null,0x91512e,0xa5683f,0xc58458],
    ['sol','Sol Rhee','lane-patron','turban','wrap',0x673735,0xe8c288,0xa66c4e,0x39211d],
    ['bo','Bo Dyer','docker','shaved',null,0x3b5848,0xb5a179,0x663c28,0x643c2f],
    ['eda','Eda Voss','stock-traffic','bob','bomber',0x315070,0xcab791,0xd3986b,0xca542b],
    ['lucia','Lucia Santos','crew',null,null,0x475377,0x4e5e6e,0xc38359],
    ['amos','Amos Pike','drifter','officer','officer',0x373a43,0xe1ac4b,0x9b5938,0xcac1ab],
    ['jo','Jo Fen','lane-patron','braid','rigging',0x685338,0xd17e4b,0xb46949,0x35221a],
    ['maud','Maud Silva','crew','officer','bomber',0x6a2f26,0xe7d2ab,0xc68866,0xa8a496],
    ['cass','Cass Ward','crew','braid','flight',0xe8c69b,0x983620,0x643421,0x231e21],
    ['miko','Miko Ellis','crew','beret','officer',0xd3c5a6,0x952936,0x8b5136,0x151d27],
    ['lin','Lin Ives','crew','bun','rigging',0x317f80,0x503b30,0xdb9564,0x773925],
    ['gage','Gage Okoro','drifter','coils','bomber',0x4c3531,0xd9a97b,0x613528,0x242228],
    ['wolf','Wolf Hagen','drifter','crest','rigging',0x343338,0xaa5430,0xc58961,0xd7d1bb],
    ['avi','Avi Moran','drifter','turban',null,0x485345,0x395575,0x95512e,0x271c1b],
    ['rufus','Rufus Hart','drifter','watchcap','wrap',0x455b67,0x943529,0xb17b53,0xe3c7a2],
    ['suki','Suki Ahn','stock-traffic','crest','bomber',0x793b2b,0xdec89e,0xcf8e5e,0x1c242c],
    ['bea','Bea Drake','stock-traffic','coils','officer',0x225256,0xd2a04b,0xb9774e,0x8b422c],
    ['clove','Clove Phelps','stock-traffic','watchcap','rigging',0x4b5164,0xe8ad3d,0xc79578,0x753827],
    ['min','Min Park','stock-traffic','braid',null,0x33425a,0x9c6238,0xc5804f,0x171922],
    ['lev','Lev Walsh','docker','officer','flight',0x30516c,0xbfc6bf,0x76452e,0x241815],
    ['tom','Tom Ibarra','docker','beret','rigging',0xd19547,0x352829,0xb56d49,0x3c2921],
    ['wren','Wren Costa','docker','bun','wrap',0x252f44,0xb14629,0xa06339,0x251a19],
    ['samir','Samir Diaz','docker','turban','bomber',0x36544c,0xe6bb83,0x70391f,0x201c1c],
    ['pearl','Pearl Rowan','lane-patron','bob','wrap',0x502e36,0xaf7541,0x8a583e,0xd8d2bf],
    ['sid','Sid Bellamy','lane-patron','shaved','officer',0x323d49,0xd48337,0xca8963,0x43332a],
    ['lars','Lars Grey','lane-patron','beret','flight',0xc1642e,0x1d4149,0x8e4e31,0xbab9ad],
    ['fenna','Fenna Li','lane-patron','bun','bomber',0x47312d,0xded1b4,0xca895a,0x372522]
].map(([key,name,rig,style,outfit,coat,trim,skin,hair])=>({
    id:'regular-'+key,name,rig,style,outfit,coat,trim,skin,hair,masked:key==='kit'
}));

// Rescued captains in the clothes and hair of their cockpit portraits.
const captains=[
    ['watchcap','bomber',0x5a4331,0xa8482c,0xb17b53,0xb9b2a4],
    ['shaved','flight',0xc6b695,0x5a6238,0x8a5a3c,0x2b211c],
    ['coils','rigging',0x2f5558,0x6a6a3a,0xc08a5e,0x2a1d18],
    ['braid','flight',0x5f5646,0x8c8671,0xd09a76,0xa93c1c],
    ['turban','wrap',0x4d4b37,0x6b6a3b,0xa06a48,0xcfcac0],
    ['bun','bomber',0x2f3f60,0xd9c9a2,0xb9794f,0xb3221b],
].map(([style,outfit,coat,trim,skin,hair],i)=>({rig:CAPTAIN_RIGS[i],style,outfit,coat,trim,skin,hair,masked:false}));
function captainLook(id){
    const look=captains[/^captain-([0-5])-/.exec(id)?.[1]];
    return look&&{id,name:'',...look};
}

// Reserve service and campaign positions first. Paired activities are
// indivisible and no empty seat instantiates a rig or an animated prop.
export function barRoster(port,contacts,visit,level){
    // The six with their own stories appear only when they are really in port.
    const cast=regulars.filter(person=>regularKey(person.id)&&contacts.includes(person.id));
    // Promoting someone already here to a speaking role cannot displace them.
    const captain=captainLook(contacts.find(id=>id.startsWith('captain-')));
    contacts=contacts.filter(id=>id!==captain?.id&&!regulars.some(person=>person.id===id));
    const roll=seededRandom(port+':bar:'+visit);
    const held=castSeats(port,contacts,cast,person=>person.rig,captain);
    const tables={third:2,listener:2,dealer:1,opponent:1,storyteller:1,sheller:1,bettor:1};
    const busy=Math.max(level??Math.floor(roll()*3),...Object.keys(held).map(slot=>tables[slot]??0));
    const seats={},others=regulars.filter(person=>!regularKey(person.id));
    const pool=others.filter(person=>person.rig!==captain?.rig&&!cast.some(guest=>guest.rig===person.rig));
    function fill(slot,rigs,drinking=false){
        if(held[slot]){
            seats[slot]={...held[slot],slot};
            return;
        }
        // Two of the cast can leave a table without an unused silhouette.
        if(!pool.some(p=>rigs.includes(p.rig)&&(!drinking||!p.masked)))
            pool.push(...others.filter(p=>rigs.includes(p.rig)&&!Object.values(seats).some(g=>g.id===p.id)));
        const available=pool.filter(p=>rigs.includes(p.rig)&&(!drinking||!p.masked));
        const distinct=available.filter(p=>!contacts.includes(p.rig));
        const candidates=distinct.length?distinct:available;
        const fresh=candidates.filter(p=>!Object.values(seats).some(g=>
            (p.style&&p.style===g.style)||(p.outfit&&p.outfit===g.outfit)));
        const choices=fresh.length?fresh:candidates;
        const guest=choices[Math.floor(roll()*choices.length)];
        seats[slot]={...guest,slot};
        // Give each table distinct silhouettes, including headgear.
        for(let i=pool.length-1;i>=0;i--)if(pool[i].rig===guest.rig)pool.splice(i,1);
    }
    const all=['drifter','docker','stock-traffic','crew','lane-patron'];
    const table=all.slice(0,4);
    if(port==='helix'){
        if(busy){
            fill('dealer',['drifter','stock-traffic']);
            fill('opponent',['docker','crew']);
            if(busy===2)fill('third',table);
        }
        if(held.counter||!contacts.includes('lane-patron')&&busy!==1)fill('counter',all);
    }else if(port==='azure'){
        if(busy){
            fill('storyteller',['docker','drifter','stock-traffic']);
            fill('sheller',['crew']);
            if(busy===2)fill('listener',['drifter','stock-traffic','docker'],true);
        }
        if(held.counter||!contacts.includes('stock-traffic')&&busy!==1)fill('counter',['docker','drifter','stock-traffic'],true);
        if(!contacts.includes('lane-patron'))fill('rail',all);
    }else if(port==='vesper'){
        if(busy){
            fill('bettor',table);
            fill('opponent',table);
        }
        if(held.counter||!contacts.includes('lane-patron')&&busy!==1)fill('counter',all);
    }else{
        // The small lounges share four positions with the visiting contacts.
        const count=Math.min(4-contacts.length,Math.max(Object.keys(held).length,busy+(contacts.length<2?1:0)));
        for(let i=0;i<count;i++)fill('lounge'+(i+contacts.length),all);
    }
    return seats;
}

export function barFigure(look,person,pose){
    if(typeof person==='string')return new Figure(look,person,pose);
    const {rig,coat,skin,trim,style,outfit,masked,id}=person;
    const dress={coat:paint(coat,K.cloth,.18),sleeve:coat,headgear:trim,masked,
        outfit,vest:paint(trim,K.cloth,.20)};
    if(style)dress.portrait=(b,skin)=>customerPortrait(b,skin,person);
    if(outfit==='rigging')dress.roll=.59;
    if(outfit==='flight')dress.pant=dress.coat;
    if(skin) dress.skin=paint(skin,K.skin,.22);
    const actor=new Figure(look,rig,{...pose,dress,person});
    actor.id=id;
    // Named crew can also use a custom rig. Only roster customers
    // should count as additional, currently non-speaking visitors.
    if(person.slot)actor.root.userData.customerId=id;
    person.anchor=actor.mark;
    return actor;
}
