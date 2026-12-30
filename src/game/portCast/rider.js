// Shared port characters. Only the fitted surface data is loaded here.
// Characters share the room shader and the bar's contact and animation rigs.
import * as T from 'three';
import {regularKey} from '../barRegulars.js';
import {createVekHead,dress} from '../opusHelixPeople.js';
import {readHands} from './castHands.js';
import {readHeads,buildCastHead} from './castHead.js';
import {pilot,keeper,traveller} from '../helixTailoring.js';
import {K,paint,tint,smooth} from '../opusHelixKit.js';

const inkCoat=paint(0x10121a,K.leather,.18),leather=paint(0x192331,K.leather,.33), blue=paint(0x263344,K.leather,.34),
      edge=paint(0x112036,K.leather,.3),gold=paint(0xa86c2f,K.brass,.38),
      tape=paint(0xe4c69a,K.cloth,.25), lining=paint(0x161b23,K.leather,.35);
const mix=(x,y,t)=>x+(y-x)*t;
function readPanel(data,cursor){
    const w=data[cursor.i++],h=data[cursor.i++],start=cursor.i;
    cursor.i+=4*(w+1)*(h+1);
    return (u,v,lift=0)=>{
        const x=u*w,y=v*h,i=Math.min(w-1,Math.floor(x)),j=Math.min(h-1,Math.floor(y));
        const a=start+4*(i+j*(w+1)),b=a+4*(w+1);
        const at=k=>mix(mix(data[a+k],data[a+4+k],x-i),mix(data[b+k],data[b+4+k],x-i),y-j);
        // Tuck in the sides with the arms lowered and taper into the belt.
        const Y=at(1)/4000,waist=1-smooth(1.11,1.34,Y);
        const X=at(0)/4000*(.964-.133*waist),Z=at(2)/4000;
        return [X,Y,Z*(Z>0?.89:1.04)+lift,at(3)/255];
    };
}

export async function loadCast(){
    const response=await fetch(new URL('./cast.bin',import.meta.url));
    if(!response.ok)throw Error('Helix cast could not be loaded');
    return readCast(await response.arrayBuffer());
}

export function readCast(buffer){
    const data=new Int16Array(buffer),cursor={i:0};
    const panel=()=>readPanel(data,cursor);
    const sides=[-1,1].map(sign=>({sign,front:panel(),back:panel(),flap:panel(),stand:panel(),collar:panel()}));
    const take=n=>data.subarray(cursor.i,(cursor.i+=n));
    const profiles=readHeads(take),hand=readHands(take);
    if(cursor.i!==data.length)throw Error('Invalid character data');
    return person=>makeModel(person,profiles,sides,hand);
}

function riderCoat(b,sides){
        const line=(n,point,r,mat)=>b.tube(Array.from({length:n+1},(_,i)=>point(i/n).slice(0,3)),r,5,mat);
        for(const {sign,front,back,flap,stand,collar} of sides){
            const shell=(p,rev,n)=>b.sheet(n,36,(u,v)=>{
                const q=p(rev?1-u:u,v);
                q[3]=tint(v>.805?blue:leather,1-.75*q[3]);
                return q;
            },leather);
            shell(front,sign<0,16);
            shell(back,sign>0,22);
            b.sheet(9,5,(u,v)=>stand(u,v).slice(0,3),edge,true);
            b.sheet(10,18,(u,v)=>flap(u,v,.003).slice(0,3),blue,true);
            b.sheet(11,10,(u,v)=>collar(u,v,.005).slice(0,3),lining,true);
            line(17,t=>front(0,t*.47),.006,edge);
            line(17,t=>front(0,t*.47,.004),.0035,gold);
            line(14,t=>flap(1,t,.007),.004,edge);
            line(12,t=>flap(1,t*.58,.010),.0025,gold);
            line(10,t=>collar(t,0,.006),.002,gold);
            line(10,t=>collar(1,t,.007),.002,gold);
            line(10,t=>collar(t,1,.007),.002,gold);
            line(12,t=>front(t,.014,.002),.007,edge);
            line(16,t=>back(t,.014,-.002),.007,edge);
            b.ball(...flap(.78,.575,.012).slice(0,3),.007,.007,.005,gold,7);
            const pocket=t=>front(.31+.37*t,.18+.18*t,.004);
            line(10,pocket,.01,edge);
            line(10,t=>front(.31+.37*t,.18+.18*t,.012),.0025,gold);
            if(sign<0){
                line(8,t=>front(.24+.27*t,.53+.11*t,.007),.007,edge);
                line(8,t=>front(.24+.27*t,.53+.11*t,.014),.003,gold);
            }else{
                line(12,t=>front(.18+.21*t,.055+.54*t,.007),.005,edge);
                line(12,t=>front(.18+.21*t,.055+.54*t,.012),.0025,gold);
            }
        }
}
const {cos,sin,PI}=Math,TAU=2*PI;
const work=paint(0x282c35,K.cloth,.12),belt=paint(0x4e2f26,K.leather,.33);
function makeModel(person,profiles,sides,hand){
    const id=person.id??person,rig=person.rig??id;
    const regular=regularKey(id);
    const role=regular==='pearl'?'crew':regular==='gage'?'pilot':
        id==='rin-vek'?'rin':id==='mara-vek'?'mara':id==='relief-pilot'?'pilot':
        rig==='drifter'?'miner':rig==='crew'||rig==='stock-traffic'?'crew':'officer';
    const rin=id==='rin-vek',mara=id==='mara-vek',female=person.skinMap?person.skinMap==='woman':rin||mara||role==='crew';
    // The head shape can be shared without inheriting the Vek hairstyle.
    const profile=profiles[regular==='pearl'?'mara':role],fit=rin?pilot:mara?keeper:female?pilot:traveller;
    const skin=paint(person.skin??(rin?0xa36136:mara?0x995730:0xa76746),K.skin,.17);
    const hair=paint(person.hair??(role==='miner'?0x755548:mara||rin?0x0c111d:0x1b1824),K.hair,.16);
    const style=person.style??(role==='miner'?'crop':'swept');
    const dye=person.coat??(mara?0x262935:rin?0x192332:0x41586c);
    const coat=paint(dye,K.cloth,.21),trim=paint(person.trim??0xe2be76,K.brass,.38);
    const model={profile,role,hair,style,hand,regular,trim,look:{skin,sleeve:dye,bulk:rin?.87:mara?.91:female?.94:1.04},
        head:(parent,m,id)=>buildCastHead(parent,m,id,model),
        dress(b,l,sit){
            const {rows}=fit;
            function at(a,y,lift=0){
                let j=0;
                while(j<rows.length-2&&rows[j+1][0]<y)j++;
                const r=rows[j],q=rows[j+1],u=smooth(r[0],q[0],y);
                const w=mix(r[1],q[1],u)+lift,d=mix(r[2],q[2],u)+lift;
                return [sin(a)*w,y,cos(a)*d+mix(r[3],q[3],u)];
            }
            const strip=(y,h,d,c)=>b.sheet(40,4,(u,v)=>at(u*TAU,y+h*v,d),c);
            const neckline=a=>1.456-(rin?.083:.034)*Math.max(0,cos(a))**4;
            const y0=.96;
            b.sheet(46,27,(u,v)=>{
                const a=u*TAU,y=mix(y0,neckline(a),v);
                const folds=(.004*sin(61*y+3*sin(a))+.003*sin(8*a+8*y))*smooth(1.28,1.02,y);
                const q=at(a,y,(rin?.002:.014)+folds);
                q[3]=tint(rin?work:coat,(1+folds*24)*(.8+.20*cos(a)));
                return q;
            },work);
            b.sheet(40,18,(u,v)=>{
                const y=mix(neckline(u*TAU)-.002,1.538,v);
                const q=at(u*TAU,y,-.007*smooth(1.43,1.49,y));
                q[3]=tint(skin,1-.48*smooth(1.423,1.523,y));
                return q;
            },skin);
            const seam=(path,r,c)=>b.tube(Array.from({length:25},(_,i)=>path(i/24)),r,6,c);
            seam(t=>at(TAU*t,neckline(TAU*t),rin?.003:.013),.006,rin||mara?edge:trim);
            strip(.955,.047,.021,belt);
            b.box(0,.978,.147,.059,.038,.009,gold,.004);
            b.box(0,.978,.153,.045,.025,.005,edge,.003);
            if(mara||rin){
                for(const k of [-1,1]){
                    // Stitched epaulettes spanning the shoulder seam.
                    b.at(k*.137,1.416,-.002,()=>{
                        b.box(0,0,0,.112,.025,.11,inkCoat,.012);
                        for(let i=-2;i<=2;i++)b.box(.02*i,.012,0,.018,.009,.094,leather,.004);
                        b.box(-k*.044,.006,0,.009,.023,.109,gold,.003);
                        b.ball(-k*.044,.009,.049,.006,.006,.007,gold,7);
                    },0,.1,-k*.32);
                }
            }
            if(rin){
                riderCoat(b,sides);
                for(const k of [-1,1])b.tube([[k*.059,1.464,-.016],[k*.078,1.446,.021],[k*.066,1.426,.061],[k*.050,1.407,.083],[k*.024,1.362,.104],[k*.012,1.327,.124]],.0017,5,belt,undefined,1,3);
                b.tube([[-.016,1.328,.125],[.016,1.328,.125],[-.005,1.296,.136],[-.016,1.328,.125]],.0023,5,gold);
            }else if(mara){
                // The keeper's zipped field jacket follows her own torso.
                // Keep the pockets below the roll of the raised collar.
                const facing=paint(0x252631,K.leather,.24),piping=paint(0x966632,K.brass,.32);
                const open=v=>.036+.54*smooth(.40,1,v);
                const lapel=(s,u,v)=>at(s*(open(v)+u*(.07+.43*v)),1.12+.317*v,.029+.004*u+.007*v);
                b.sheet(40,11,(u,v)=>at(u*TAU,1.376+.091*v,.017+.004*v),work);
                strip(1.461,.007,.020,inkCoat);
                seam(t=>at(0,1.270+.196*t,.023),.0025,inkCoat);
                for(const s of [-1,1]){
                    b.sheet(10,20,(u,v)=>lapel(s,u,v),facing,true);
                    seam(t=>lapel(s,.98,t),.002,piping);
                    seam(t=>lapel(s,0,t),.003,inkCoat);
                    seam(t=>at(s*.041,.992+.271*t,.028),.0026,piping);
                    const strap=(u,v)=>at(s*(.75+.27*v+.20*u),1.19+.246*v,.034);
                    b.sheet(7,15,strap,inkCoat,true);
                    b.at(...strap(.48,.71),()=>{
                        b.box(0,0,0,.041,.032,.011,piping,.003);
                        b.box(0,0,.006,.029,.020,.006,inkCoat,.001);
                    },s*.9,0,-s*.10);
                    const pocket=(u,v)=>at(s*(.37+.57*u),1.14+.14*v+.005*u,.039);
                    b.sheet(12,9,pocket,facing,true);
                    seam(t=>pocket(t,.99),.003,piping);
                    seam(t=>pocket(t,.86),.002,inkCoat);
                    seam(t=>pocket(.01,t),.002,inkCoat);
                    b.ball(...lapel(s,.70,.76),.006,.006,.006,gold,7);
                }
                const collar=(u,v)=>{
                    const gap=.65+.35*v,a=gap+(TAU-2*gap)*u;
                    const x=.116-.014*sin(PI*v);
                    return [x*sin(a),1.383+.122*v-.068*Math.max(0,cos(a)),(.093+.019*v)*cos(a)-.006];
                };
                b.sheet(35,10,collar,leather,true);
                seam(t=>collar(t,1),.0025,piping);
                for(const u of [0,1])seam(t=>collar(u,.52+.48*t),.0025,piping);
                for(const s of [-1,1]){
                    const side=s<0?1:0;
                    const fold=(u,v)=>{
                        const lo=lapel(s,u,.85+.15*u),hi=collar(side,.35+.65*u);
                        return lo.map((n,i)=>mix(n,hi[i],v)+(i===2?.013*sin(PI*v):0));
                    };
                    b.sheet(10,9,fold,facing,true);
                    seam(t=>fold(1,t),.002,piping);
                }
            }else{
                const harness=person.outfit==='rigging'||role==='miner'||role==='pilot';
                for(const side of [-1,1]){
                    if(harness){
                        const strap=(u,v)=>at(side*(.38+.43*v+.23*u),1.0+.435*v,.029);
                        b.sheet(7,22,strap,belt,true);
                        b.at(...strap(.5,.71),()=>{
                            b.box(0,0,0,.048,.045,.009,trim,.005);
                            b.box(0,0,.006,.034,.027,.006,edge,.003);
                        },side*.67);
                    }
                    b.sheet(9,8,(u,v)=>at(side*(.22+.46*u),1.19+.088*v,.041),tint(coat,.73),true);
                    seam(t=>at(side*(.22+.46*t),1.275,.043),.006,trim);
                }
                seam(t=>at(0,1+.42*t,.026),.006,edge);
                strip(1.411,.033,.028,edge);
                if(role==='crew'||role==='officer'){
                    const flash=person.outfit==='flight'?trim:tint(coat,1.53);
                    for(const k of [-1,1]){
                        b.sheet(18,6,(u,v)=>at(k*(.07+1.23*u),1.294+.045*v+.064*u,.025),flash,true);
                        seam(t=>at(k*(.07+1.23*t),1.287+.064*t,.026),.003,edge);
                    }
                }
            }
        },
        gauntlet(b){
            b.lathe(0,-.006,0,[[.025,0],[.045,.006],[.053,.053],[.047,.063]],18,belt);
            b.lathe(0,0,0,[[.047,.009],[.048,.014]],16,trim);
            b.box(0,.026,.049,.024,.021,.006,trim,.002);
        },
        rolledCuff(b,side,roll){
            // Anchor the folded cloth to the forearm, independent of the
            // wrist rotation as the dealer turns his cards.
            const y=.55*(1-roll);
            const c=mara?edge:tint(coat,.6);
            b.lathe(0,y,0,[[.036,-.024],[.054,-.02],[.062,-.01],[.065,.017],[.055,.024]],18,c);
            b.lathe(0,y,0,[[.057,-.017],[.06,-.013]],18,trim);
            if(side>0){
                b.lathe(0,.01,0,[[.025,-.014],[.032,-.01],[.033,.015],[.028,.018]],14,belt);
                b.lathe(0,.01,0,[[.033,-.006],[.034,-.002]],14,gold);
            }
        },
        badge(b){
            const r=.071*model.look.bulk;
            b.lathe(0,-.145,0,[[r-.011,0],[r,.005],[r+.003,.046],[r-.006,.05]],16,edge);
            b.lathe(0,-.14,0,[[r+.001,0],[r+.001,.005]],16,trim);
            b.at(0,-.117,r+.001,()=>{
                for(const k of [-1,1])b.rod([0,.012,.003],[k*.018,-.003,.002],.0035,tape,5);
            });
        },
        legs(b,pose,l){
            const seated=pose.left.knee[1]>.7;
            if(seated)b.sheet(38,14,(u,v)=>{
                const a=u*TAU,k=1-.70*(1-v)**3;
                return [k*(fit.hip+.076)*sin(a),.806+.178*v,k*.112*cos(a)];
            },l.pant,true);
            if(rin){
                b.at(-.155,.865,.065,()=>{
                    b.box(0,0,0,.08,.157,.052,belt,.013);
                    b.box(0,.045,.02,.086,.055,.024,tint(belt,1.35),.009);
                    b.box(0,.026,.034,.022,.015,.006,gold,.003);
                    for(const k of [-1,1])b.box(k*.023,.094,-.014,.016,.079,.018,belt,.002);
                },-.89,.11,-.09);
            }
            for(const side of [-1,1]){
                const {hip,knee,ankle,toe,tip}=pose[side>0?'left':'right'];
                const foot=new T.Vector3(...ankle);
                if(foot.y===.46||foot.y===.50)foot.y=.494;
                const H=new T.Vector3(fit.hip*side,hip[1],hip[2]),K=new T.Vector3(...knee);
                const radii=profile.leg;
                for(let i=0;i<2;i++){
                    const base=i?K:H,axis=(i?foot:K).clone().sub(base),normal=axis.clone().normalize();
                    const front=new T.Vector3(1,0,0).cross(normal).normalize();
                    const right=normal.clone().cross(front);
                    b.sheet(18,19,(u,v)=>{
                        const r=v*8,j=Math.min(7,Math.floor(r)),index=i*18+j*2;
                        const angle=TAU*u,tuck=.004*sin(v*37+3*cos(angle))+.009;
                        const radius=k=>(mix(radii[index+k],radii[index+k+2],r-j)*.0001+tuck)*(i?1:.79+.21*smooth(0,.36,v));
                        const point=base.clone().addScaledVector(axis,v*1.03-(i?.008:.002))
                            .addScaledVector(right,cos(angle)*radius(0)).addScaledVector(front,sin(angle)*radius(1));
                        // Stand and lean poses share a continuous waist. Blend
                        // each half of the belt ellipse into its own thigh.
                        if(!seated&&!i&&v<.43){
                            const k=smooth(.19,.42,v);
                            const a=side>0?angle:PI-angle;
                            const phi=Math.atan2(sin(a),cos(a));
                            const q=Math.max(-PI/2,Math.min(PI/2,phi));
                            point.x=mix(side*(fit.hip+.079)*cos(q),point.x,k);
                            point.y+=(.984-hip[1])*(1-k);
                            point.z=mix(-sin(phi)*(.114+.006*sin(PI*v/.43)),point.z,k);
                        }
                        return point.toArray();
                    },l.pant,true);
                }
                b.ball(...K.toArray(),.067,.07,.07,l.pant,12);
                b.tube([foot.toArray(),foot.clone().lerp(K,.43).toArray()],.066,12,l.boot,[.052,.07]);
                b.at(...foot.toArray(),()=>{
                    b.box(0,-.078,.049,.112,.026,.26,edge,.012);
                    b.box(0,-.04,.047,.112,.072,.247,l.boot,.022);
                    b.ball(0,-.011,.019,.053,.057,.089,l.boot,12);
                },toe,tip);
            }
        }};
    if(regular||person.outfit&&!person.dressBody){
        // Keep the seated rig and contact points, but fit the actual costume
        // worn in the dialogue portrait instead of the shared work jacket.
        model.look.frame={rows:fit.rows};
        model.look.outfit=person.outfit;
        model.dress=(b,l,sit)=>dress(b,rig,l,sit);
        model.badge=undefined;
        if(regular==='kit')model.head=(parent,m)=>createVekHead(parent,m,rig,{skin,masked:true,headgear:person.trim});
    }
    if(mara)model.badge=b=>{
        b.at(0,-.116,.061,()=>{
            b.box(0,0,0,.065,.074,.012,belt,.006);
            b.box(0,.001,.006,.056,.064,.006,gold,.003);
            b.box(0,.018,.010,.046,.017,.003,inkCoat,.001);
        });
    };
    if(role!=='miner')model.gauntlet=undefined;
    return model;
}
