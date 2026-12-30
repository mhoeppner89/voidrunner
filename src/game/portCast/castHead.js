import * as T from 'three';
import {customerHair} from '../barPortraits.js';
import {Build,K,paint,tint,smooth,random} from '../opusHelixKit.js';
const {cos,sin,abs,PI,exp,max,min}=Math;
const bell=(v,r)=>exp(-((v/r)**2));
const gold=paint(0xdfaa64,K.brass,.54),ink=paint(0x190f14,K.hair,.08);

export function readHeads(take){
    const [n,m]=take(2),ids=take(n),index=Uint16Array.from(take(m));
    const actions=['blink','brow','smile'].map(()=>take(3*n));
    const profiles={};
    for(const role of ['rin','mara','pilot','miner','officer','crew']){
        const leg=take(36),xyz=Float32Array.from(take(3*n),v=>v*.00001);
        const smile=actions[2].slice(),extra=take(take(1)[0]);
        for(let i=0;i<extra.length;i+=4)for(let k=0;k<3;k++)smile[extra[i]+k]+=extra[i+k+1];
        const surface=new T.BufferGeometry();
        surface.setIndex(new T.BufferAttribute(index,1));
        surface.setAttribute('position',new T.BufferAttribute(xyz,3));
        surface.computeVertexNormals();
        const normals=surface.attributes.normal.array;
        // Project eyebrows onto each new forehead, avoiding detached strips.
        function depth(x,y){
            let z=-1;
            for(let i=0;i<m;i+=3){
                const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3;
                if(xyz[a+2]<.025)continue;
                const dx=x-xyz[a],dy=y-xyz[a+1],bx=xyz[b]-xyz[a],by=xyz[b+1]-xyz[a+1],cx=xyz[c]-xyz[a],cy=xyz[c+1]-xyz[a+1];
                const det=bx*cy-cx*by;
                if(det<1e-10)continue;
                const u=(dx*cy-dy*cx)/det,v=(dy*bx-dx*by)/det;
                if(u>=0&&v>=0&&u+v<=1)z=max(z,xyz[a+2]*(1-u-v)+xyz[b+2]*u+xyz[c+2]*v);
            }
            return z;
        }
        profiles[role]={leg,xyz,index,ids,normals,depth,actions:[actions[0],actions[1],smile]};
    }
    return profiles;
}

// Sweep from the cropped temple across the crown. Each lock is a tapered
// section in head space. Keep the shaved side on the native scalp so the
// hairline and ear follow the actual skull at every camera angle.
function vekHair(b,hair,mara){
    const rand=random(mara?63:25);
    function lock(points,widths,light){
        b.tube(points.map(a=>a.map(x=>x*.001)),.01,7,tint(hair,light),widths.map(w=>w*.001),.79,3);
    }
    // Short, swept guard hairs soften the transition into the close crop.
    for(let i=0;i<17;i++){
        const t=i/16;
        lock([[32,47,45-103*t],[36,82+16*sin(PI*t)-33*t,48-115*t],
            [52,79-29*t,34-114*t],[53-23*t,54-53*t,21-105*t]],
            [3,11,8,.2],rand(.73,1.51));
    }
    for(let i=0;i<16;i++){
        const t=i/15,c=sin(PI*t),a=rand(-2,2);
        // From the front hairline through the part to the nape.
        const row=[[36+8*c,42-23*t,43-110*t],[27+10*c,86+18*c-28*t,61-143*t],
            [-7+17*t,104+30*c-23*t,77-158*t],[-46+15*t,80+28*c-32*t,69-156*t],
            [-66+12*t,53+29*c-43*t,51-124*t],[-68+12*t,12+12*c-53*t,34-89*t]];
        if(mara){
            row[3][0]-=9;
            row[4]=[-73-11*c,40-27*t,66-133*t];
            row[5]=[-82-11*c,-32-19*t,53-129*t];
            row.push([-77-17*c,-93+a,39-104*t],[-56-18*c,-134-15*c+20*t+3*a,53-101*t]);
        }
        lock(row,mara?[5,12,16,16,15,14,12,.3]:[5,12,15,14,12,.4],rand(.72,1.7));
    }
    // Smaller foreground curls break up the crest and taper towards the brow.
    for(let i=0;i<9;i++){
        const t=i/8,s=sin(t*PI),h=rand(-3,3);
        const row=[[38+2*t,44+2*t,45-41*t],[18+12*t,86+23*t,72-35*t],
            [-17,84+31*t,91-42*t],[-41-18*t,57+22*t+h,84-25*t],
            [-43-32*t,39+12*t+h,81-42*t]];
        if(mara){
            row[3]=[-39-28*t,49+34*t,90-30*t];
            row[4]=[-57-27*t,1+29*t+h,83-54*t];
            row.push([-90-7*s,-39+24*t,78-63*t],[-111+29*t,-30-35*t+h,67-57*t]);
        }else row.push([-36-44*t+6*s,26-18*t+h+5*sin(17*t),85-51*t+2*h]);
        lock(row,mara?[3,10,12,10,8,4,.2]:[2,9,10,8,4,.2],rand(.78,2.1));
    }
    for(let i=0;i<8;i++){
        const t=i/7;
        lock([[33+10*t,46,53-10*t],[18+18*t,69+12*t,76-18*t],[-16+20*t,83+20*t,84-16*t],
              [-36-7*t,62+27*t,85-10*t],[-42-18*t,31+24*t,81-15*t]],[1,8,7,5,.1],rand(.93,1.9));
    }
    // Wisps cross the heavier locks instead of ending in a straight line.
    for(let i=0;i<5;i++){
        const t=i/4;
        lock([[32,45,43],[10,90+9*t,77],[-33,78+22*t,94-13*t],[-54-13*t,53+7*t,80-13*t],
            mara?[-64-16*t,1+12*t,85-17*t]:[-56-9*t,19+19*t,69-9*t],
            mara?[-89-9*t,-24+9*t,61-22*t]:[-49-24*t,9+12*t,67-15*t]],
            [1,3,4,3,2,.1],rand(1.03,1.92));
    }
    if(mara)for(let i=0;i<6;i++){
        const t=i/5;
        lock([[-65,33,49-57*t],[-87,-15,49-48*t],[-99+14*t,-76,38-25*t],
              [-84+17*t,-117,61-47*t],[-61+23*t,-137-16*t,64-39*t]],[6,12,8,6,.2],rand(.82,1.5));
    }
}

// Mara wears low reading glasses. Both the metal rims and the translucent
// lenses sample the same curved surface, below the pupils.
function readingGlasses(b){
    const brass=paint(0xa57234,K.brass,.39),glass=new Build(42);
    for(const s of [-1,1]){
        const point=(u,v)=>{
            const f=(2*v-1)**4;
            const x=.009+.053*u+.003*(1-2*u)*f+.002*v;
            return [s*x,-.028+.021*v+.005*u+.003*(1-v)*(1-u)**5,.110-.019*u-.007*u*u-.003*(1-v)];
        };
        glass.sheet(12,5,point,brass);
        for(const v of [0,1])b.tube(Array.from({length:13},(_,i)=>point(i/12,v)),.00085,5,brass);
        for(const u of [0,1])b.tube(Array.from({length:8},(_,i)=>point(u,i/7)),.001,5,brass);
        b.tube([point(1,.75),[s*.070,0,.066],[s*.078,.009,.009],[s*.076,-.004,-.009]],.0018,6,ink);
        b.rod(point(1,.75),[s*.070,0,.066],.0021,brass,6);
        b.rod(point(0,.60),[s*.005,-.014,.112],.00115,brass,6);
        // Long lozenge drops echo the triangular pilot's pendant.
        b.tube([[s*.077,-.041,-.002],[s*.083,-.055,0],[s*.078,-.068,.002],
            [s*.071,-.055,0],[s*.077,-.041,-.002]],.0013,5,brass);
        b.ball(s*.077,-.055,.001,.0026,.004,.0026,gold,7);
    }
    b.rod([-.005,-.014,.112],[.005,-.014,.112],.00115,brass,6);
    return glass;
}

function groom(b,{profile,style,hair,role,regular,trim}){
    const {xyz:p}=profile,rand=random(153+style.length);
    if(role==='mara'||role==='rin')return vekHair(b,hair,role==='mara');
    if(regular){
        b.at(0,-.002,0,()=>customerHair(b,style,hair,trim),0,0,0,[.90,.89,.92]);
        if(regular==='gage'||regular==='amos')beard(b,hair);
        return;
    }
    const crop=style==='shaved',curly=style==='coils';
    let height=0;
    for(let i=1;i<p.length;i+=3)height=max(height,p[i]);
    // Soft roots are painted on the native scalp below the groom.
    if(crop)return;
    const hat=['watchcap','beret','officer'].includes(style);
    if(hat){
        const cap=paint(style==='watchcap'?0x815038:0x242c38,K.cloth,.16);
        b.ball(0,.065,-.010,.087,.078,.115,cap,18);
        b.sheet(32,6,(u,v)=>[.087*sin(2*PI*u),.023+.041*v,.107*cos(2*PI*u)-.007],tint(cap,1.35),true);
        b.tube(Array.from({length:25},(_,j)=>[.087*sin(j*PI/12),.027,.107*cos(j*PI/12)-.007]),.004,6,ink);
        if(style!=='watchcap'){
            b.ball(0,.035,.075,.078,.008,.047,ink,16);
            b.box(0,.057,.086,.032,.015,.006,gold,.002);
        }
        return;
    }
    if(curly){
        for(let i=0;i<124;i++){
            const t=i*2.39996,y=(i+.5)/124,r=Math.sqrt(1-y*y),d=rand(.013,.023);
            b.ball(.076*cos(t)*r,.042+.076*y,-.013+.089*sin(t)*r,d,d,d,tint(hair,rand(.7,1.45)),7);
        }
        return;
    }
    const tied=style==='bun'||style==='braid';
    const long=style==='bob';
    const guide=(a,v)=>{
        const c=cos(a),x=sin(a),z=c*(c>0?.097:.110)-.005;
        const low=-.065+.072*smooth(-.62,-.06,c)+.052*smooth(.17,.8,c)-.009*bell(c-.25,.12);
        const y=low+(height+.010-low)*v;
        const r=Math.sqrt(max(0,1-((y-.019)/(height-.009))**2));
        return [x*r*.080,y,z*r];
    };
    if(role!=='miner'||style!=='crop'){
        b.sheet(60,20,(u,v)=>[...guide(2*PI*u,v),tint(hair,.80+.15*sin(u*72+v*5))],hair,true);
        for(let i=0;i<36;i++){
            const a=(i/36)*2*PI;
            const path=Array.from({length:9},(_,j)=>{
                const v=j/8;
                const [x,y,z]=guide(a-.31*v,v);
                return [x-.01*v,y,z-.015*v];
            });
            b.tube(path,.006,6,tint(hair,rand(.82,1.35)),[.001,.005,.006,.007,.008,.009,.008,.007,.003],.65);
        }
    }
    if(tied){
        b.ball(0,.017,-.103,.054,.053,.049,hair,14);
        for(let i=0;i<11;i++)b.tube(Array.from({length:10},(_,j)=>{
            const a=j*.56,r=.048*(.86+.12*cos(i));
            return [r*cos(a+i*.11),.014+r*sin(a+i*.11),-.087-.005*i];
        }),.006,5,tint(hair,rand(.75,1.6)));
    }
    if(long){
        // A layered fringe sweeps away from the part. The outer strands
        // travel behind the ear, the shorter ones fall beside the brow.
        for(let i=0;i<19;i++){
            const a=i/18;
            const path=[[.053,.053,.048-.053*a],[.031,.083+.020*a,.078-.082*a],
                [-.032,.059+.061*a,.094-.08*a],[-.064,.023+.066*a,.075-.070*a],
                [-.081,-.024+.044*a,.054-.048*a],[-.089,-.070+.031*a,.051-.062*a],
                [-.088,-.106,.054-.085*a],[-.072,-.145+.024*a,.067-.100*a]];
            const color=(i<4||i===13)?paint(0xa6908a,K.hair,.23):tint(hair,rand(.80,1.72));
            b.tube(path,.008,7,color,[.003,.009,.012,.011,.009,.008,.006,.001],.71,4);
        }
    }
    if(role==='miner')beard(b,hair);
}

function beard(b,hair){
    // A short salt-and-pepper beard follows the jaw, including the
    // change of slope under the chin. Keep the lips free to move.
    b.sheet(46,12,(u,v)=>{
        const a=(u-.5)*2.97,c=cos(a),x=sin(a);
        const r=.063+.004*v+.0014*sin(85*a+3*v);
        const y=-.074-.049*c+v*(.059-.019*c+.011*sin(PI*c));
        const z=.012+c*(.059+.025*sin(2.19*v)+.002*cos(43*a));
        return [x*r*(.77+.23*v),y,z,tint(hair,.54+.21*v+.09*sin(40*a+v*3)+.21*x*x)];
    },hair,true);
    for(const k of [-1,1])b.tube([[0,-.055,.108],[k*.014,-.056,.105],[k*.026,-.061,.094],[k*.034,-.076,.084]],
        .007,7,tint(hair,.67),[.004,.008,.009,.006],1,3);
}

export function buildCastHead(parent,material,id,model){
    const {profile,role,hair,style}=model;
    const {xyz:p,index,ids,normals:n,depth,actions}=profile;
    const b=new Build(73),skin=model.look.skin,old=role==='mara'||role==='miner';
    const changes=[],brows=[],eyes=[];
    const mouth=p[3*ids.indexOf(474)+1];
    const female=['rin','mara','crew'].includes(role),vek=role==='rin'||role==='mara';
    for(let i=0;i<p.length;i+=3){
        const x=abs(p[i]),y=p[i+1],z=p[i+2],front=z>.045;
        const orbit=bell(x-.031,.021)*bell(y-.004,.013);
        const lip=bell(x,.022)*bell(y-mouth,.009);
        const chin=role==='miner'||model.regular==='gage'?smooth(.041,.062,x)*smooth(-.011,-.042,y)+smooth(-.070,-.086,y):0;
        const shade=front?1-.33*orbit-.18*bell(y+.043,.004)*bell(x,.015)-.14*bell(y+.081,.006)*bell(x,.019)
            -.19*bell(y-mouth,.0025)*bell(x,.023)-.22*smooth(.055,.078,x):.86;
        const col=tint(skin,shade*(1-.58*min(1,chin))*(1-.32*smooth(-.075,-.12,y)));
        if(front){
            col.r+=14*bell(x-.042,.017)*bell(y+.029,.018);
            if(z>.077){
                col.g*=1-(female?.52:.32)*lip;
                col.b*=1-.15*lip;
                col.r*=1-.16*lip;
            }
            if(vek){
                const cheek=bell(x-.047,.015)*bell(y+.043,.016);
                const contour=1-.13*cheek-.13*orbit-.55*bell(x-.008,.004)*bell(y+.040,.003)
                    -.24*bell(x-.014,.005)*bell(y+.036,.007)
                    -.12*bell(x-.011,.004)*bell(y+.010,.018);
                const stain=smooth(.027,.016,x)*smooth(.011,.005,abs(y-mouth+.001+.005*(x/.023)**2));
                const line=bell(y-mouth-.002*(x/.023)**2,.0016)*smooth(.023,.014,x);
                col.r*=contour*(1-.12*stain-.39*line);
                col.g*=contour*(1-.37*stain-.30*line);
                col.b*=contour*(1-.31*stain-.29*line);
            }
            if(old){
                // Under-eye hollow and laugh line merging towards the jaw.
                const fold=.16*bell(y+.015,.004)*bell(x-.031,.021)
                    +.14*bell(x-.017+.57*(y+.038),.004)*bell(y+.055,.02);
                col.r*=1-fold;col.g*=1-fold;col.b*=1-fold;
            }
        }
        const key=ids[i/3]%6784;
        const lash=[0,1,6,9,12,15,18,54,57,60,63,66].includes(key);
        const root=smooth(-.067,-.058,y-.070*smooth(-.062,.003,z)-.057*smooth(.025,.076,z));
        const scalp=style==='shaved'?.56:1;
        const neck=smooth(-.069,-.111,y)*smooth(.065,.037,z);
        const fade=smooth(-.084,-.057,y-.060*smooth(-.062,.003,z)-.077*smooth(.018,.070,z));
        const stubble=.68+.045*sin(1634*y+311*z)+.045*cos(2041*z+229*p[i]);
        const shadeHair=vek?fade*(stubble+(.99-stubble)*smooth(.014,.064,y)):(role==='miner'?.93:.92)*root*scalp;
        for(const c of ['r','g','b'])col[c]+=(hair[c]-col[c])*shadeHair;
        b.v(p[i]*(1-.45*neck),y,z*(1-.46*neck),n[i],n[i+1],n[i+2],p[i],y,lash?tint(skin,vek?.07:.22):col);
        if(actions.some(a=>a[i]||a[i+1]||a[i+2]))changes.push(i);
    }
    for(let i=0;i<index.length;i+=3)b.addFace(index[i],index[i+1],index[i+2]);
    for(const side of [-1,1]){
        const lid=3*ids.indexOf(1),under=3*ids.indexOf(44);
        const x=side*abs(p[lid]),y=(p[lid+1]+p[under+1])*.5+(vek?.00135:.0014),z=(p[lid+2]+p[under+2])*.5-.00185;
        const white=paint(vek?0x89715c:0xab9987,K.skin,.14),iris=paint(role==='miner'?0x456372:vek?0x63380f:0x573021,K.skin,.34);
        b.ball(x,y,z-.0179,.0188,.0188,.0188,white,20);
        const begin=b.count*3;
        for(const [r,d,c] of [[.00675,.001,ink],[.00575,.00125,iris],[.0039,.00155,ink]]){
            b.sheet(16,3,(u,v)=>[x+cos(u*2*PI)*r*v,y+sin(u*2*PI)*r*v,z+d-.0012*v*v],c,true);
        }
        b.ball(x-.0016,y+.002,z+.0017,.00098,.00096,.00045,paint(0xffedc8,K.glow,.5,.75),6);
        eyes.push([begin,b.count*3]);
        const brow=b.count*3,points=[];
        for(let j=0;j<=16;j++){
            const t=j/16,X=side*(.011+.044*t);
            const Y=vek?y+.013+(role==='mara'?.008:.006)*sin(2.94*t)-.0007*cos(5*t)+.001*side
                :y+.015+.007*sin(t*2.8)+.002*side;
            points.push([X,Y,depth(X,Y)+.0015]);
        }
        const split=role==='rin'&&side===1;
        const widths=points.map((_,j)=>(female?.0034:.0045)*(.6+.4*sin(j*.27))*(1-.7*(j/16)**3));
        if(vek)widths[0]=.0007;
        if(split){
            b.tube(points.slice(0,10),.003,6,hair,widths.slice(0,10),.57);
            b.tube(points.slice(10),.003,6,hair,widths.slice(10),.57);
            const [x,y,z]=points[10];
            b.tube([[x-.003,y+.007,z],[x-.001,y,z+.003],[x+.002,y-.007,z+.002]],
                .001,5,tint(skin,1.31),[.0001,.0011,.0001]);
        }else b.tube(points,.003,6,tint(hair,model.regular==='pearl'?.19:.8),widths,.57,1);
        brows.push([brow,b.count*3,side]);
        if(role==='mara'||role==='rin')b.ball(.076*side,-.037,-.004,.004,.006,.004,gold,9);
    }
    const glass=role==='mara'?readingGlasses(b):null;
    groom(b,model);
    const mesh=b.mesh(material,parent);mesh.name=id+'-head';
    if(glass)glass.mesh(new T.MeshBasicMaterial({
        color:0xee8209,transparent:true,opacity:.27,depthWrite:false,side:T.DoubleSide,forceSinglePass:true
    }),mesh).name='amber-lenses';
    const g=mesh.geometry,pos=g.attributes.position,rest=pos.array.slice(0,brows.at(-1)[1]);
    pos.setUsage(T.DynamicDrawUsage);
    const moving=g.userData.expressionVertices=new Uint8Array(pos.count);
    moving.fill(1,0,rest.length/3);
    let lastBlink,lastGaze,lastBrow,lastSmile;
    function updateLids(t,gaze=0,brow=0,smile=0,close=0){
        const phase=(t+.4*sin(t*.31))%4.3;
        const blink=max(vek?.095:0,close,smooth(0,.085,phase)*(1-smooth(.11,.23,phase)));
        // Quantize sub-pixel gaze shifts. A glance alone changes only the
        // iris vertices, so it needn't upload a whole expression.
        gaze=Math.round(gaze*24)/24;
        brow=Math.round(brow*48)/48;
        const amount=Math.round(smile*48)*((vek?.54:.95)/48);
        if(lastBlink===blink&&lastGaze===gaze&&lastSmile===amount&&lastBrow===brow)return;
        const dst=pos.array;
        if(lastBlink!==blink||lastSmile!==amount||lastBrow!==brow){
            for(const i of changes)for(let k=i;k<i+3;k++)
                dst[k]=rest[k]+.00001*(actions[0][k]*blink+actions[1][k]*brow*.48+actions[2][k]*amount);
            pos.addUpdateRange(0,p.length);
        }
        if(lastGaze!==gaze)for(const [a,end] of eyes){
            for(let i=a;i<end;i+=3)dst[i]=rest[i]+gaze*.0021;
            pos.addUpdateRange(a,end-a);
        }
        if(lastBrow!==brow)for(const [a,end,s] of brows){
            for(let i=a;i<end;i+=3)dst[i+1]=rest[i+1]+brow*(s>0?.004:.0025);
            pos.addUpdateRange(a,end-a);
        }
        pos.needsUpdate=true;
        lastBlink=blink;lastGaze=gaze;lastSmile=amount;lastBrow=brow;
    }
    return {mesh,updateLids};
}
