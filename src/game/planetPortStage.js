// The common stage behind the seven surface ports: static batches, daylight,
// people, the player's pad and the lanes above it. The ports themselves only
// describe what stands on it.
import * as T from 'three';
import {Build,Glows,Mirror,A,random,smooth,contacts} from './opusHelixKit.js';
import {placeFigure} from './portPeople.js';
import {Crowd} from './dockCrowd.js';
import {setDockPower,fitDockHull,flyAlong} from './dockHulls.js';
import {dockShield} from './dockShield.js';
import {Climate} from './planetPortSky.js';

const {sin,cos,PI,max,hypot,atan2}=Math,TAU=PI*2;
export class Stage {
    constructor(params,seed,over={}){
        Object.assign(this,params);const {look,port,room}=params;this.guests=params.seats??{};
        look.lightKey=port+':'+room+':'+look.lowPower;
        this.lite=look.lowPower;const d=this.d=this.lite?.7:1;this.u=look.uniforms;
        this.r=random(seed);this.b=new Build(seed,d);
        this.t=new Build(seed+1,d);this.t.occlude=false;       // markings and small fixed detail
        this.deck=new Build(seed+2);this.pane=new Build(seed+3,d);this.city=new Build(seed+4,d);
        this.soft=new Build(seed+5,d);this.soft.occlude=false;   // cloth; the anim channel is freedom to move
        this.beam=new Build(seed+6,1);this.glow=new Glows();
        this.climate=new Climate(look,port,over);
        this.lamps=[];this.cast=[];this.anchors={};this.moving=[];this.walk=[];this.spots=[];this.blobs=[];this.hidden=[];
        this.aloft=0;this.seed=seed;
    }
    lamp(p,i,r,soft=.6){this.lamps.push({p,i,r,soft});}
    cool(p,i,r,soft=3){this.lamps.push({cool:1,p,i,r,soft});}
    mark(id,p){const o=new T.Object3D();o.position.set(...p);this.scene.add(o);this.anchors[id]=o;return o;}
    blob(...q){this.blobs.push(q);}
    // A separate piece that moves every frame.
    prop(draw,{name,cull=false,cast=false,mirror=true,parent}={}){
        const b=new Build(++this.seed+60,this.d);b.ghost(draw);const m=b.mesh(this.look.surface,parent??this.scene);
        m.frustumCulled=cull;if(name)m.name=name;if(cast)this.climate.cast(m);if(!mirror)this.hidden.push(m);return m;
    }
    every(fn){this.moving.push(fn);}
    person(who,x,z,yaw,job,options){
        return placeFigure(this,this.cast,who,x,z,yaw,job,options);
    }
    // Contacts first, then this visit's customers, in the best free places.
    *company(spots,jobs={}){
        const {people,guests}=this,own=people.filter(id=>!this.anchors[id]);let rin;
        const seat=(who,i)=>{
            const q=spots[i%spots.length],n=Math.floor(i/spots.length),id=typeof who==='string'?who:who.id;
            const f=this.person(who,q.x+n*.62,q.z+n*.5,q.yaw,jobs[id]??q.job??'sip',{...q,phase:i*2.7+2});
            if(id==='rin-vek')rin=f;this.anchors[id]=f.mark;return f;
        };
        for(const [i,id] of own.entries()){seat(id,i);yield;}
        for(const [slot,who] of Object.entries(guests)){seat(who,Math.max(+slot.replace(/\D/g,'')||0,0));yield;}
        return rin;
    }
    // Lanes run between two points in room metres and wrap out of sight.
    lanes(...list){this.routes=list.map(q=>{const d=q.to.map((v,i)=>v-q.from[i]);return {...q,d,length:hypot(...d)};});}
    // pad: {at:[x,z], park, rest, leave:[dx,dy,dz], lift, floor, first}
    berth(pad){
        const {scene,look,ship,climate}=this,[x,z]=pad.at,rest=pad.rest??.42,park=pad.park??0,lift=pad.lift??4.4;
        const berth=new T.Group();berth.rotation.y=park;berth.position.set(x,rest,z);scene.add(berth);
        let tall=3,long=9;if(ship){const fit=fitDockHull(ship);berth.add(fit.mount);tall=fit.tall;long=fit.long;if(pad.shadow!==false)climate.castHull(ship,this.floor,x,z);}
        const flare=new Glows();for(let i=0;i<2;i++)flare.add(0,0,0,1.5,0x6fd8ff,1.1,A.flame);const burn=flare.mesh(look,scene);burn.visible=false;
        const dust=new Glows(),r=this.r,wash=pad.wash??0xb9b4a8;for(let i=0;i<(this.lite?16:26);i++){const a=i*TAU/26*(this.lite?1.6:1);dust.drift(x+sin(a)*r(3,6.5),.1,z+cos(a)*r(3,6.5),r(.7,1.5),wash,pad.power??.22,r(1.0,2.0),2.6,1.1);}const mist=dust.mesh(look,scene);mist.visible=false;
        const [dx,dy,dz]=pad.leave,head=atan2(-dx,-dz),nose=atan2(dy,hypot(dx,dz)),tail=new T.Vector3(),turnBy=atan2(sin(head-park),cos(head-park));
        const field=pad.shield&&dockShield(scene,pad.shield);let inbound=false;
        this.sway=t=>{if(!this.aloft){berth.position.set(x,rest+sin(t*.8)*.02,z);berth.rotation.set(0,park,sin(t*.55)*.003);}};
        this.hull={x,z,tall,rest,shadow:()=>.5*max(0,1-this.aloft*3),park};
        const power=pad.power2??2.1,first=pad.first??.34;
        this.flight=(f,landing)=>{
            if(landing!==undefined)inbound=landing;else if(f>=.999)inbound=true;else if(f<=0)inbound=false;
            if(climate.hull&&f!==this.aloft&&(f<.8||this.aloft<.8))climate.hull.dirty=true;
            // Arrival and departure cut to the other camera while the hull
            // is still in view, particularly through Siltbank’s throat.
            this.aloft=f;
            setDockPower(burn,1.1*smooth(.06,.18,f));
            setDockPower(mist,(pad.power??.22)*smooth(.01,.12,f)*(1-smooth(.3,.55,f)));
            if(this.contact){this.contact.size.setZ(this.shadeAt,this.hull.shadow());this.contact.size.needsUpdate=true;}
            const s=(a,c)=>smooth(a,c,f),up=s(0,first+.02),turn=s(.05,first),go=max(0,(f-first)/(1-first))**power;
            berth.position.set(x+go*dx,rest+up*(lift-tall*(pad.squat??.3))+go*dy,z+go*dz);
            berth.rotation.set((inbound?-1:1)*smooth(first*.7,.75,f)*nose,park+turn*(turnBy+(inbound?(turnBy>0?-PI:PI):0)),(inbound?-.14:.17)*sin(PI*turn)*Math.sign(turnBy||1),'YXZ');
            field?.(f>0?berth.position:null,tall,long,inbound);
            if(!burn.visible)return;
            berth.updateMatrixWorld();const e=burn.geometry.attributes.iA;for(const [i,q] of [.70,.28].entries()){tail.set(0,tall*q,long*.5+.25).applyMatrix4(berth.matrixWorld);e.setXYZ(i,tail.x,tail.y,tail.z);}e.needsUpdate=true;
        };
    }
    *open(q){
        const {scene,look,climate,camera,u}=this;
        const set=this.b.mesh(look.surface,scene);set.name='architecture';set.frustumCulled=false;yield;
        if(this.t.triangles){const m=this.t.mesh(look.surface,scene);m.frustumCulled=false;m.name='fittings';if(q.castFittings)climate.cast(m);yield;}
        if(this.soft.triangles){const m=this.soft.mesh(climate.leaves,scene);m.frustumCulled=false;m.name='cloth';climate.cast(m);}
        yield;
        this.floor=this.deck.mesh(look.surface,scene);this.floor.frustumCulled=false;
        const mirror=this.mirror=new Mirror(look,this.floor,{scale:this.lite?.28:.44,wet:q.wet??.9});
        if(q.level!==false)climate.outdoors(scene,q.level??-7);
        yield;
        if(this.city.triangles){climate.skyline(this.city,scene,q.city);yield;}
        if(this.pane.triangles)climate.panes(this.pane,scene,q.glass,q.dirt);
        if(this.beam.triangles)climate.beams(this.beam,scene,q.beams);
        for(const builder of [this.t,this.soft,this.deck,this.city,this.pane,this.beam])builder.finishRoom();
        yield;
        yield* look.lightSteps({min:q.volume[0],max:q.volume[1],cell:(q.cell??.9)*(this.lite?1.22:1)},this.b.finishRoom(),this.lamps,{bounce:q.bounce??.4,ambient:q.ambient??[.01,.32]});
        if(q.gain)u.uGain.value=q.gain;if(q.haze!==undefined)u.uHaze.value=q.haze;if(q.fogFar!==undefined)u.uFar.value=q.fogFar;
        if(q.warm)u.uWarm.value.setRGB(...q.warm);if(q.cool)u.uCool.value.setRGB(...q.cool);
        if(this.glow.items.length)this.glow.mesh(look,scene);
        yield;
        const crowd=this.walk.length?new Crowd(look,scene,this.walk):null;yield;
        climate.lampShips(scene);if(q.pad)this.berth(q.pad);
        climate.cast(set);if(q.castPeople)for(const f of this.cast)f.root.traverse(o=>{if(o.isMesh)climate.cast(o);});
        climate.cover(scene,q.sunAt,q.sunHalf,q.sunDepth??130);
        const n=crowd?.shades.length??0,h=this.hull;this.shadeAt=n;
        const blobs=[...Array.from({length:n},()=>[0,0,0,.36,.36,.6]),...(h?[[h.x,0,h.z,3.2,5,.5,h.park]]:[]),
            ...this.cast.map(f=>[f.root.position.x,f.floor,f.root.position.z,.42,.42,.64]),...this.blobs];
        const shade=this.contact=blobs.length?contacts(scene,blobs):null;
        mirror.hidden=[...this.cast.flatMap(f=>f.trifles),...this.hidden];
        const eye=new T.Vector3(...q.eye),aim=new T.Vector3(...q.aim),room=this.room;
        const swayX=room==='concourse'?.2:room==='bar'?.045:.11,reach=room==='concourse'?.75:room==='bar'?.28:.5;
        const half=Math.tan(T.MathUtils.degToRad(q.fov??(room==='concourse'?66:room==='bar'?57:72))/2);
        const {anchors,cast}=this,routes=this.routes??[];
        const fly=(craft,lane,t)=>{
            const s=((t*lane.speed+(lane.start??0))%lane.length+lane.length)%lane.length/lane.length;
            const [x,y,z]=lane.from,[dx,dy,dz]=lane.d,wave=lane.wave??0;
            flyAlong(craft,x+dx*s,y+dy*s+wave*sin(s*TAU),z+dz*s,dx,dy+wave*TAU*cos(s*TAU),dz,lane.bank??0);
        };
        return {anchors,mirror,rin:q.rin,display:q.display,
            resize(aspect){camera.fov=T.MathUtils.clamp(T.MathUtils.radToDeg(2*Math.atan(half/max(.4,aspect))),q.min??29,q.max??60);camera.aspect=aspect;camera.updateProjectionMatrix();},
            update:(t,hovered,pan=0)=>{
                u.uTime.value=t;camera.position.set(eye.x+sin(t*.1)*swayX+pan*reach,eye.y+sin(t*.077+1)*(room==='concourse'?.05:.015),eye.z);camera.up.set(0,1,0);camera.lookAt(aim);
                this.sway?.(t);crowd?.update(t);
                for(const f of cast)f.update(t,hovered!==undefined&&(f.id===hovered||f.tag===hovered||anchors[hovered]===f.mark));
                for(const fn of this.moving)fn(t);
                if(n){for(const [i,p] of crowd.shades.entries())shade.at.setXYZ(i,p.x,p.y,p.z);shade.at.needsUpdate=true;}
            },
            ...(this.flight?{flight:this.flight}:{}),
            // A market lane carries one freighter. Its other hull is the sale.
            traffic(t,hauler,escort){
                if(routes[0]&&hauler)fly(hauler,routes[0],t);if(room!=='market'&&routes[1]&&escort)fly(escort,routes[1],t);},
            dispose(){climate.dispose();}};
    }
}
export const still=(list)=>list.map(([x,z,yaw,y])=>({x,z,yaw,...(y?{y}:{})}));
