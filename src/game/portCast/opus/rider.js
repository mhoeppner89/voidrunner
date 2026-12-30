// Port cast with portrait-fitted heads, painted
// skin, inked hair and tailored jackets on the bar's shared rigs. Hands, legs
// and working clothes come from the rebuilt cast next door.
import * as T from 'three';
import {loadCast as loadBase} from '../rider.js';
import {regularKey} from '../../barRegulars.js';
import {customerHair} from '../../barPortraits.js';
import {pilot,keeper} from '../../helixTailoring.js';
import {Build,K,paint,smooth} from '../../opusHelixKit.js';
import {loadHeads,buildHead,pinThroat} from './head.js';
import {rinHair,maraHair,maraSway} from './hair.js';
import {rinCoat,maraCoat,maraPatch} from './coats.js';

import {crowdHead} from './pedestrians.js';
import {visitors} from './visitors.js';
import {namedRegulars} from './regularCast.js';
import {contactProfile} from './contacts.js';

// Figure IDs describe the local pose, e.g. a mechanic reading a slate.
// A visitor can take that pose without changing their face or uniform.
const stock=['crew','stock-traffic','drifter','docker','lane-patron'];
const cuts=['coils','bun','watchcap','officer','braid','shaved','beret','crest','turban','bob'];
const skinTones=[0xaf6941,0x84472d,0xc38963,0x643822,0xb77a58,0xd3986b];
const hairTones=[0x251d1e,0x432820,0x69402b,0x171c24,0xb6aea1,0x743221];
function hash(key){
    let h=2166136261;
    for(const c of key)h=Math.imul(h^c.charCodeAt(0),16777619);
    return h>>>0;
}
function worker(rig,key,dress){
    const n=hash(key),female=rig==='crew'||rig==='stock-traffic';
    const style=cuts[(n>>>12)%cuts.length];
    return {id:key,rig,style,coat:dress?.sleeve??[0x475e71,0x7f4733,0x806344,0x46597a,0x4c5453][stock.indexOf(rig)],
        skin:skinTones[n%6],hair:hairTones[(n>>>6)%6],trim:dress?.headgear??0xc19453,
        face:(female?['woman','suki','cass','pearl']:['man','gage','amos'])[(n>>>18)%(female?4:3)],
        skinMap:female?'woman':'man'};
}

export async function loadCast(){
    const [base,heads]=await Promise.all([loadBase(),loadHeads()]);
    const factory=(person,context={})=>{
        const {contact,dress:uniform,slot}=context;
        const id=contact??person.id??person;
        const profile=context.background?undefined:Object.hasOwn(visitors,id)?visitors[id]:contactProfile(id);
        const subject=profile?{...profile,id}:typeof person==='object'?person:
            stock.includes(id)?worker(id,slot??id,uniform):id;
        const model=dressed(subject,base(subject),heads);
        model.identity=subject.id??subject;
        model.rig=profile?.rig;
        if(profile||subject.outfit&&!model.regular){
            // Preserve uniform colours even on sets that supply only a pose.
            const cloth=paint(subject.coat,K.cloth,.18);
            Object.assign(model.look,{coat:cloth,vest:paint(subject.trim,K.cloth,.2),headgear:subject.trim});
            if(subject.outfit==='flight')model.look.pant=cloth;
            if(profile?.dressBody){
                model.dress=b=>profile.dressBody(b,model.look.skin);
                model.badge=undefined;
            }
        }
        return model;
    };
    factory.forRoom=(port,room,people)=>{
        let i=0;
        return (person,pose)=>{
            const key=person.id??person;
            const contact=pose.contact??(people.includes(key)?key:undefined);
            const slot=port+'/'+room+'/'+key+'/'+i++;
            // Stock rigs double as background workers. Only the speaking
            // roles wear the corresponding broker or pilot costume.
            return factory(person,{...pose,contact,slot,background:!contact&&stock.includes(key)});
        };
    };
    factory.crowdHead=(b,kind,skin,hair)=>crowdHead(b,heads,kind,skin,hair);
    return factory;
}

const silver=paint(0x8d9099,K.metal,.55),dark=paint(0x23262d,K.metal,.4),stud=paint(0xd9a24c,K.brass,.6);
// Half-rim glasses, worn low. The lenses follow one shallow curve.
function glasses(mesh,face,material){
    const frame=new Build(43),lens=new Build(44),side=.0745;
    const [,ey,ez]=face.eyes,at=(s,u,v)=>{
        const x=.0085+.0545*u,drop=mixv(.002,.0265-.004*u,v);
        return [s*x,ey-.0045+.0035*u-drop,ez+.0405-.0165*u*u-.004*v*(1-u)+.002*v];
    };
    const glass=paint(0xe08a1c,K.skin,.3),pts=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n));
    for(const s of [-1,1]){
        lens.sheet(12,6,(u,v)=>at(s,s>0?u:1-u,1-v),glass,true);
        frame.tube(pts(14,u=>at(s,u,0)),.00105,6,silver);
        frame.tube(pts(14,u=>at(s,u,1)),.0006,5,stud);
        for(const u of [0,1])frame.tube(pts(7,v=>at(s,u,v)),.0007,5,u?silver:stud);
        const h=at(s,1,.10);
        frame.box(h[0]+s*.002,h[1],h[2]-.002,.005,.010,.006,silver,.0015);
        frame.tube([[h[0]+s*.003,h[1],h[2]-.003],[s*side,ey+.006,.036],[s*(side+.003),ey+.013,-.002],[s*(side-.001),ey+.006,-.018]],.0019,6,dark,undefined,1,4);
        // Nose pads on short arms.
        const p=at(s,0,.42);frame.rod(p,[s*.0072,p[1]-.002,p[2]-.008],.0006,silver,4);frame.ball(s*.0072,p[1]-.003,p[2]-.009,.0017,.0036,.0020,silver,7);
    }
    const l=at(-1,0,.16),r=at(1,0,.16);
    frame.tube([l,[0,l[1]+.0035,l[2]+.002],r],.0011,6,silver,undefined,1,4);
    frame.mesh(material,mesh).name='reading-glasses';
    const amber=new T.MeshBasicMaterial({color:0xe88b12,transparent:true,opacity:.24,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
    lens.mesh(amber,mesh).name='amber-lenses';
    material.addEventListener('dispose',()=>amber.dispose());
}
const mixv=(a,b,t)=>a+(b-a)*t;

// The open collar shows the throat. Its lower edge joins the fitted chest.
function throat(rows){
    return (x,y,z)=>{
        const t=smooth(-.100,-.134,y);
        if(!t||z<-.03)return null;
        const Y=y+1.582;
        let j=0;
        while(j<rows.length-2&&rows[j+1][0]<Y)j++;
        const r=rows[j],q=rows[j+1],u=smooth(r[0],q[0],Y),w=mixv(r[1],q[1],u),d=mixv(r[2],q[2],u),o=mixv(r[3],q[3],u);
        const s=Math.max(-.97,Math.min(.97,x/w));
        // Tuck the outside of the chest behind the folded lapel.
        const tuck=.023*smooth(.048,.072,Math.abs(x));
        return [x,y,mixv(z,Math.sqrt(1-s*s)*d+o-.024-tuck,t)];
    };
}

const FACES={gage:'man',amos:'man',suki:'woman',pearl:'woman',cass:'woman',kit:'woman'};
function dressed(person,base,cast){
    const id=person.id??person,regular=regularKey(id);
    if(regular)person={...person,...namedRegulars[regular],masked:false};
    else if(person.masked)return base;
    if(id==='rin-vek'||id==='mara-vek')return lead(id,base,cast);
    const female=person.skinMap?person.skinMap==='woman':
        ['crew','stock-traffic'].includes(person.rig??id)||['regular-fenna','regular-jo','regular-min','regular-wren','regular-joss','regular-sol'].includes(id);
    const style=person.style??(female?'bun':'shaved');
    const skin=paint(person.skin??0xa76746,K.skin,.17),hair=paint(person.hair??0x1b1824,K.hair,.16),trim=paint(person.trim??0xe2be76,K.brass,.38);
    const n=hash(id);
    const o={skin,hair,phase:(n%1701)/81,slim:.46,lift:.25,inner:.30,hood:.12,...(regular?{face:regular==='kit'?'woman':regular,skinMap:FACES[regular],eye:1}:{face:person.face??(female?'woman':'man'),skinMap:person.skinMap??(female?'woman':'man'),eye:1+n%2,scalp:style==='shaved'?.15:.88,smirk:(n%5)*.07,raise:[.7+(n%7)*.09,.7+((n>>>8)%7)*.09]}),
        ...person.faceOptions,
        dress(b,shell,face){
            if(person.dressHead)return person.dressHead(b,shell,face,hair,trim);
            if(style!=='shaved')b.at(0,-.002,-.004,()=>customerHair(b,style,hair,trim),0,0,0,[.90,.89,.92]);
        }};
    const head=(parent,m,name,look,lowPower)=>{
        const face=buildHead(parent,m,name,cast,o,lowPower?.72:1);
        // Nobody sees Kit blink. Without lids the shared rig also skips the
        // sip, which would put a glass through the respirator.
        return regular==='kit'?{mesh:face.mesh}:face;
    };
    if(!regular)return {...base,head};
    // Kit's face stays covered, so only the hands keep the roster's skin.
    const look={...base.look,skin:regular==='kit'?base.look.skin:skin,sleeve:person.coat};
    return {...base,look,head,dress:b=>person.dressBody(b,look.skin),badge:undefined};
}

function lead(id,base,cast){
    const rin=id==='rin-vek',rows=(rin?pilot:keeper).rows;
    const o=rin?{
        face:'rin',skinMap:'rin',eye:0,low:-.236,bib:.135,fit:throat(rows),hood:.13,inner:.57,squint:.06,smirk:.19,warmth:.35,lift:.14,grin:.48,raise:[.85,1.05],tilt:.25,
        dress(b,shell){
            rinHair(b,shell);
            for(const s of [-1,1])b.ball(s*.0795,-.040,-.012,.0022,.0022,.0022,silver,7);
        }
    }:{
        face:'mara',skinMap:'mara',eye:0,low:-.150,hood:.16,squint:.16,warmth:.20,smirk:.30,grin:.66,raise:[1.15,.7],tilt:-.6,sway:maraSway,
        dress(b,shell){
            maraHair(b,shell);
            b.ball(.0795,-.036,-.012,.0024,.0024,.0024,stud,7);
        }
    };
    return {...base,
        look:{...base.look,skin:paint(rin?0xb06a34:0x9c5a2b,K.skin,.17),sleeve:rin?0x1b2a40:0x22252f},
        head(parent,m,name){
            const head=buildHead(parent,m,name,cast,o);
            if(!rin)glasses(head.mesh,cast.heads.mara,m);
            return head;
        },
        dress(b){
            (rin?rinCoat:maraCoat)(b,rows);
            if(o.fit)o.pin=pinThroat(b,cast,{...o,look:base.look.skin});
        },
        badge:rin?base.badge:maraPatch
    };
}
