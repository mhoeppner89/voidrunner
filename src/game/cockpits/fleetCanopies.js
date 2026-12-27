// Hard points, roof instruments and return frames on the measured glass.
import {
    CX,at,V,box,boxAt,cut,lift,STEEL,STEEL_DARK,IVORY,BLACK,AMBER,
    receiver,switchPanel,indicator,enamel,
} from './flightDeckKit.js';
import {point,place,station,paintBand,loom,handle,hub,rails,returnRib} from './flightGlazing.js';
import {morriganBooms} from './morriganBooms.js';

function stripe(k,a,b,start,end,width,color,offset=0){
    const length=a.distanceTo(b);
    station(k,a,b,0,()=>{
        k.cap('metal',lift(cut(length*start,offset-width/2,length*end,offset+width/2,1),.7),color.finish?color:enamel(color,'cover'));
    });
}

function ribbed(k,a,b,w,start,end,count,color){
    for(let i=0;i<count;i++){
        const t=start+(end-start)*i/(count-1);
        paintBand(k,a,b,t,7,w,color);
    }
}

// A cab's upper skin has thickness and a folded lip. Coordinates here
// describe the visible outer silhouette. It carries the radio and fuses.
function header(k,half,depth,thickness=12){
    const shape=half.concat(half.slice(0,-1).reverse().map(([x,y])=>[2*CX-x,y]));
    const poly=shape.map(([x,y])=>{const p=at(x,y,depth);return [p.x,p.y];});
    k.plate(poly,thickness,{z:-depth-thickness,bevel:4,shadow:0,line:1.6});
}

function crown(k,style,offset,y=40,depth=608,corner=7){
    const {cap,lamp}=style;
    receiver(k,lamp);
    for(const side of [-1,1]){
        switchPanel(k,side,{offset,y,depth,corner,tray:cap,tint:lamp});
    }
}

// Light aircraft bolt the switch pairs to their curved roof. The boxes
// face the seat rather than a fixed world direction.
function compact(k,s,side,x,y,depth,angle=0){
    const p=point([x,y,depth],side);
    k.move(p.x,p.y,p.z,()=>{
        k.plate(box(169,53,9),10,{z:-9,shadow:0,bevel:3});
        k.tray(box(151,46,6),4,{floor:0x20232b,kind:'metal'});
        for(const q of [-1,1]){
            const left=side<0;
            const key=left?q<0?'xpdr':'drive':q<0?'armed':'threat';
            const name=left?q<0?'XPDR':'DRIVE':q<0?'ARM':'ALERT';
            const cx=q*36;
            k.print(k.sheet.legend(name),cx,8,2.4,.91);
            if(key==='threat'){
                indicator(k,key,cx,-11,32,5,0xff4124,2.2);
            }else{
                indicator(k,key,cx+8,-11,22,5,key==='xpdr'?s.lamp:AMBER,2.2);
                // Short toggles leave the label clear throughout their throw.
                k.move(cx-15,-11,2.4,()=>{
                    k.cylinder(5,4,0,2.5,8,STEEL_DARK,{top:BLACK});
                    k.move(0,0,2.5,()=>{
                        const metal=k.parts.metal,start=metal.position.length;
                        k.cylinder(1.7,1.6,0,5,6,STEEL);
                        k.plate(box(6,4,1),3,{z:4,kind:'metal',color:IVORY,bevel:.65,shadow:0,line:0});
                        k.levers.push({key,start,pivot:k.matrix.clone(),position:metal.position.slice(start),normal:metal.normal.slice(start)});
                    });
                });
            }
            k.bolt(q*79,0,1.3,2.8);
        }
    },-side*angle);
}

// A recessed cluster of contactors, using the firing bus instead of a
// looping decorative animation. The bus drops as the trigger is released.
function contactors(k,s,p,n,step,angle=0){
    k.move(p.x,p.y,p.z,()=>{
        const w=n*step+20;
        k.plate(box(w,31,5),9,{z:-8,bevel:3,shadow:0});
        k.tray(box(w-14,24,4),3,{floor:0x212329,kind:'metal'});
        for(let i=0;i<n;i++){
            const x=(i-(n-1)*.5)*step;
            k.breaker(x-4,-1,2,false,.94);
            indicator(k,'firing',x+5,0,4,10,s.lamp,2);
        }
        for(const q of [-1,1])k.bolt(q*(w*.5-5),0,1,2.4);
    },angle);
}

function dialPod(k,p,s,paired=false,angle=0){
    k.move(p.x,p.y,p.z,()=>{
        k.plate(box(paired?90:53,48,13),10,{z:-8,bevel:4,shadow:0});
        if(paired){
            k.gauge(-20,0,2,18,'volts',.64);
            k.gauge(20,0,2,18,'pressure',.46);
        }else k.gauge(0,0,2,21,'pressure',.55);
        for(const q of [-1,1])k.rivet((paired?37:19)*q,-13,2,2,s.accent);
    },angle);
}

function latch(k,p,s,side){
    place(k,p,()=>{
        k.plate(box(66,38,10),14,{z:-9,bevel:4,shadow:0});
        k.tray(box(43,27,6),3,{z:5,kind:'metal',floor:BLACK});
        k.cylinder(11,10,6,9,10,STEEL_DARK);
        k.move(0,0,9,()=>{
            k.plate(box(34,8,2),5,{kind:'metal',color:s.accent,bevel:1.3,shadow:2});
            k.bolt(0,0,5,3);
        },side*.32);
        for(const q of [-1,1])k.bolt(q*27,0,5,3.8);
    });
}

// The lower ends either sit directly on the instrument coaming or return
// to the cockpit side walls. Both carry a master caution wired to damage.
function shoe(k,s,side,foot,x=407,endY=587){
    const base=point([x,endY,895],side);
    if(foot.distanceTo(base)>30){
        k.beam(foot,base,s.width[0]*.89,21,{wb:31,seal:false});
        if(foot.distanceTo(base)>140)k.sleeve(foot,base,.65,.76,s.width[0]+4,{bolts:2});
    }
    const p=foot.clone().multiplyScalar(.976);
    hub(k,p,Math.max(20,s.width[0]*.88),s.cap,true);
}

// Chipped pirate frame with a broad reinforcing doubler on the port
// weld, a safety pin, and four firing circuits on the salvaged rail.
function balor(k,s){
    header(k,[[360,-56],[445,47],[469,57],[CX,57]],701);
    crown(k,s,323,39,616,4);
    // The breaker box was retrofitted to a rail and a short conduit.
    const bracket=at(278,48,673);
    k.beam(bracket,at(447,38,684),19,15,{seal:false});
    k.tube([bracket,at(258,30,672),at(249,-18,661)],4,0x79301d,{steps:10,sides:6,bands:2});
    contactors(k,s,at(322,43,644),4,21,.14);
    return rails(k,s,(side,[foot,top,bevel])=>{
        shoe(k,s,side,foot,382,623);
        returnRib(k,top,point([299,-50,600],side),22,s.cap);
        returnRib(k,foot,point([-98,475,730],side),22,s.cap);
        stripe(k,foot,top,.09,.91,9,s.accent,3);
        if(side<0){
            loom(k,foot,top,.11,.43,30,0xcb702f,true);
            paintBand(k,foot,top,.5,39,36,s.accent);
            ribbed(k,foot,top,30,.8,.86,3,STEEL_DARK);
        }else{
            handle(k,foot,top,.64,133,s.accent,true);
            ribbed(k,foot,top,31,.1,.18,4,0xcbbca3);
            loom(k,foot,top,.8,.91,26,0x948070);
        }
        hub(k,top.clone().multiplyScalar(.976),24,s.cap);
        k.beam(bevel,point([410,-63,662],side),17,14);
    });
}

// Thin three-light needle. The two parallel stays run aft from the
// corners of the small trapezoidal roof, leaving sky above each shoulder.
function loki(k,s){
    header(k,[[663,-56],[736,64],[801,79],[CX,79]],664);
    receiver(k,s.lamp);
    return rails(k,s,(side,[foot,top,mid])=>{
        shoe(k,s,side,foot,378,652);
        returnRib(k,top,point([337,-64,575],side),17,s.cap);
        returnRib(k,foot,point([-102,383,708],side),16,s.cap);
        stripe(k,foot,top,.08,.92,3.6,s.accent);
        stripe(k,top,mid,.13,.86,3.7,s.accent);
        compact(k,s,side,614,103,676);
        hub(k,top.clone().multiplyScalar(.975),17,STEEL_DARK);
        for(const q of [.13,.51,.89])k.sleeve(foot,top,q-.012,q+.012,22,{bolts:1});
        ribbed(k,top,mid,16,.68,.78,3,STEEL_DARK);
        if(side<0)loom(k,foot,top,.25,.44,18,0xaaa593);
        else handle(k,foot,top,.67,96,s.accent);
        k.beam(point([874,67,667],side),point([847,131,735],side),12,13);
    });
}

function mercury(k,s){
    receiver(k,s.lamp);
    return rails(k,s,(side,[foot,low,mid,high,roof])=>{
        shoe(k,s,side,foot,404,607);
        const ring=[foot,low,mid,high,roof];
        k.tube(ring,3.7,0x477f83,{steps:32,sides:7});
        for(let i=1;i<4;i++)hub(k,ring[i].clone().multiplyScalar(.982),13,s.cap);
        returnRib(k,mid,point([175,-22,595],side),13,s.cap);
        returnRib(k,foot,point([-70,394,662],side),14,s.cap);
        compact(k,s,side,628,70,681,.23);
        if(side<0)handle(k,foot,low,.5,72,IVORY);
        else loom(k,mid,high,.19,.72,20,0x70b6ab);
        k.sleeve(high,roof,.36,.45,21,{kind:'metal',color:IVORY});
    });
}

function iris(k,s){
    // Flat octagonal survey bow. Two protected optical heads look out
    // through the upper corners of the scout's canopy.
    header(k,[[387,-30],[475,73],[CX,73]],762);
    crown(k,s,304,34,670,11);
    return rails(k,s,(side,[foot,corner,top,mid])=>{
        shoe(k,s,side,foot,405,586);
        returnRib(k,foot,point([-103,481,680],side),20,s.cap);
        returnRib(k,corner,point([-90,108,590],side),15,s.cap);
        returnRib(k,top,point([361,-37,631],side),22,s.cap);
        for(const p of [corner,top])hub(k,p.clone().multiplyScalar(.98),17,s.accent);
        stripe(k,corner,top,.08,.92,6,IVORY);
        stripe(k,foot,corner,.08,.92,7,s.accent);
        stripe(k,top,mid,.07,.87,5,IVORY);
        for(const q of [.13,.81])paintBand(k,corner,top,q,19,21,s.accent);
        const p=point([420,86,667],side);
        place(k,p,()=>{
            k.cylinder(29,24,-16,1,12,STEEL_DARK,{top:s.cap});
            k.cylinder(19,15,1,7,12,0x28354a,{top:0x071624});
            k.cylinder(13,10,7,9,16,0x244556,{top:0x174759});
            k.lamp(3,3,9,7,4,s.lamp);
            for(const q of [-1,1])k.bolt(q*21,0,1,3);
        });
    });
}

function morrigan(k,s){
    morriganBooms(k);
    header(k,[[226,-63],[387,118],[455,90],[CX,90]],778);
    crown(k,s,436,52,621,12);
    for(const side of [-1,1])contactors(k,s,point([706,45,652],side),2,22);
    return rails(k,s,(side,[foot,corner,top,mid])=>{
        // The narrow glass pod sits between the two visible booms.
        shoe(k,s,side,foot,391,592);
        returnRib(k,corner,point([190,-23,633],side),24,s.cap);
        returnRib(k,foot,point([-98,351,728],side),24,s.cap);
        stripe(k,foot,corner,.06,.94,12,s.accent);
        stripe(k,top,mid,.04,.94,5,s.accent);
        k.sleeve(foot,corner,.46,.54,40,{color:STEEL_DARK,kind:'metal'});
        k.sleeve(top,mid,.22,.33,28,{bolts:2});
        hub(k,corner.clone().multiplyScalar(.972),23,s.accent);
        if(side>0)loom(k,foot,corner,.57,.87,28,0xca492a,true);
        else handle(k,foot,corner,.32,80,enamel(0xa53826,'accent'));
        ribbed(k,foot,point([391,592,895],side),27,.22,.57,5,enamel(0x9a3728,'accent'));
    });
}

function argo(k,s){
    // Six freight cab lights. Recess the cases inside the low horizontal
    // brow. The cyan strip continues round the corner like its exterior.
    header(k,[[234,-83],[545,133],[CX,149]],920,23);
    crown(k,s,334,55,648,3);
    return rails(k,s,(side,[foot,top,knee,inner,mid])=>{
        shoe(k,s,side,foot,353,625);
        const base=point(s.jamb.sill,side);
        returnRib(k,knee,base,22,s.cap);
        returnRib(k,foot,point([-126,332,566],side),28,s.cap);
        stripe(k,top,knee,.14,.94,7,s.accent);
        stripe(k,inner,mid,.04,.96,8,s.accent);
        station(k,inner,mid,.5,()=>{
            const span=inner.distanceTo(mid);
            for(const t of [-.16,.19])k.cap('light',lift(boxAt(t*span,0,span*.21,2.25),1.2),0x6bbccc);
        });
        for(const t of [.18,.52,.86])k.sleeve(inner,mid,t-.025,t+.025,34,{bolts:1});
        hub(k,knee.clone().multiplyScalar(.978),24,s.cap);
        const p=point([658,110,786],side);
        place(k,p,()=>{
            k.plate(box(165,28,5),10,{z:-8,bevel:3,shadow:0});
            k.vent([[-75,-8],[75,-8],[75,8],[-75,8]],2,3,{frame:2});
        });
        if(side<0)loom(k,foot,top,.09,.64,30,0x597e8a,true);
        else handle(k,knee,base,.51,96,s.accent);
    });
}

function gaia(k,s){
    // The ring is the collar of the nose sensor. Twin return struts,
    // a bolted pressure line and a yellow steel service grip flank it.
    header(k,[[363,-66],[478,53],[621,70],[712,45],[CX,45]],682);
    crown(k,s,318,37,613,5);
    return rails(k,s,(side,[foot,top])=>{
        const shoePos=point([206,548,1046],side);
        k.beam(foot,shoePos,29,25);
        shoe(k,s,side,shoePos,389,616);
        const brace=point([123,470,981],side);
        returnRib(k,brace,point([-108,260,598],side),28,s.cap);
        stripe(k,foot,top,.1,.91,18,s.accent,-3);
        for(const [a,b] of [[.205,.27],[.51,.555],[.81,.86]])
            ribbed(k,foot,top,32,a,b,4,0x373936);
        if(side<0){
            loom(k,foot,top,.32,.49,34,0xe89d24,true);
            handle(k,foot,top,.77,91,IVORY);
        }else{
            handle(k,foot,top,.67,162,s.accent,true);
            loom(k,foot,top,.29,.35,30,0x958163);
        }
        latch(k,brace,s,side);
        dialPod(k,point([467,71,623],side),s,true,-side*.19);
        k.beam(point([470,42,688],side),top,21,17);
    });
}

function tyr(k,s){
    header(k,[[521,-30],[645,94],[CX,94]],776);
    receiver(k,s.lamp);
    return rails(k,s,(side,[foot,top,mid])=>{
        shoe(k,s,side,foot,381,619);
        // Framed quarter-lights, with the paired roof rails disappearing
        // over the pilot's shoulders. Leave the gun line down the centre.
        const joint=point([428,275,885],side);
        returnRib(k,joint,point([141,-30,580],side),18,s.cap);
        returnRib(k,foot,point([-113,390,660],side),23,s.cap);
        returnRib(k,top,point([527,-98,618],side),25,s.cap);
        stripe(k,foot,top,.14,.83,4.6,s.accent,-4);
        paintBand(k,foot,top,.19,32,28,s.accent);
        hub(k,joint.clone().multiplyScalar(.979),16,STEEL_DARK);
        latch(k,top.clone().multiplyScalar(.96),s,side);
        compact(k,s,side,535,152,665,.64);
        k.sleeve(top,mid,.31,.39,28,{bolts:1});
        if(side<0)handle(k,foot,top,.3,73,s.accent);
        else loom(k,foot,top,.57,.72,24,0x9ca08d,true);
    });
}

function thor(k,s){
    header(k,[[57,-48],[108,97],[CX,97]],718);
    crown(k,s,369,46,621);
    return rails(k,s,(side,[foot,top,mid])=>{
        shoe(k,s,side,foot,450,582);
        returnRib(k,foot,point([-158,397,700],side),24,s.cap);
        returnRib(k,top,point([-170,87,554],side),27,s.cap);
        stripe(k,top,mid,.11,.95,6,s.accent,2);
        // Four engine instruments sit over the wide inverted windscreen.
        dialPod(k,point([300,55,603],side),s,true);
        for(const t of [.12,.4,.64,.85])k.sleeve(top,mid,t-.014,t+.014,32,{bolts:1});
        k.sleeve(foot,top,.46,.54,39,{kind:'metal',color:s.cap});
        if(side<0)handle(k,foot,top,.32,137,s.accent,true);
        else loom(k,foot,top,.57,.82,32,0xc0ad90,true);
        ribbed(k,foot,top,33,.08,.14,3,s.accent);
        hub(k,top.clone().multiplyScalar(.969),25,STEEL_DARK);
    });
}

function freya(k,s){
    // Recessed transport bridge with a flat lintel and two oblong side
    // windows. Leave generous service space under the high central pane.
    header(k,[[139,-51],[222,48],[508,48],[576,93],[CX,93]],712);
    crown(k,s,273,48,624,3);
    return rails(k,s,(side,[foot,top,mid])=>{
        shoe(k,s,side,foot,426,582);
        returnRib(k,foot,point([-68,478,667],side),36,s.cap);
        returnRib(k,top,point([-61,126,551],side),30,s.cap);
        stripe(k,foot,top,.085,.91,16,0xbaaa92,6);
        for(const f of [.18,.52,.84])k.sleeve(foot,top,f-.034,f+.034,50,{color:s.cap,kind:'metal'});
        latch(k,top.clone().multiplyScalar(.975),s,side);
        if(side<0)loom(k,foot,top,.26,.45,37,0x974836,true);
        else handle(k,foot,top,.68,133,s.accent,true);
        const head=point([411,32,655],side);
        place(k,head,()=>{
            k.plate(box(154,49,9),9,{z:-8,bevel:3,shadow:0});
            k.vent([[-65,-17],[65,-17],[65,17],[-65,17]],1,5);
        });
    });
}

function bellona(k,s){
    // An armour box rather than the centre fighter's open greenhouse.
    // The pilots look under a second, transverse protection rib.
    header(k,[[-38,-47],[-38,56],[197,128],[CX,128]],717,23);
    crown(k,s,313,45,614,5);
    return rails(k,s,(side,[foot,top,mid])=>{
        shoe(k,s,side,foot,492,584);
        const arm=point([241,143,710],side);
        returnRib(k,arm,point([-90,4,604],side),34,s.cap);
        returnRib(k,foot,point([-67,491,759],side),27,s.cap);
        k.beam(top,point([205,-74,606],side),39,33);
        for(const t of [.14,.5,.82])k.sleeve(foot,top,t-.032,t+.032,47,{kind:'metal',color:s.cap});
        stripe(k,foot,top,.18,.79,9,0xc4bda9,3);
        stripe(k,top,mid,.06,.94,5,IVORY);
        ribbed(k,top,mid,32,.13,.24,5,s.accent);
        hub(k,top.clone().multiplyScalar(.964),31,STEEL_DARK);
        if(side<0)handle(k,foot,top,.35,136,s.accent,true);
        else loom(k,foot,top,.56,.75,33,0x95a3b4,true);
        contactors(k,s,point([334,64,617],side),3,24);
        for(const t of [.39,.73])k.sleeve(top,mid,t-.023,t+.023,37);
    });
}

function artemis(k,s){
    header(k,[[687,-72],[781,65],[CX,65]],664);
    receiver(k,s.lamp);
    return rails(k,s,(side,[foot,top,mid])=>{
        shoe(k,s,side,foot,418,594);
        returnRib(k,foot,point([-98,306,647],side),13,s.cap);
        returnRib(k,top,point([484,-45,609],side),16,s.cap);
        stripe(k,foot,top,.09,.91,5,IVORY);
        stripe(k,top,mid,.03,.87,4,s.accent);
        compact(k,s,side,657,68,682);
        hub(k,top.clone().multiplyScalar(.978),14,s.cap);
        for(const f of [.14,.48,.86])k.sleeve(foot,top,f-.017,f+.017,21,{bolts:1,kind:'metal',color:s.cap});
        k.beam(point([838,62,665],side),point([827,92,740],side),10,11);
    });
}

function atlas(k,s){
    // Three upper bridge windows. Their inner jambs splay out from the
    // measured junctions and terminate in the workbench, clear of the sight.
    header(k,[[13,-48],[85,87],[727,127],[CX,127]],816);
    crown(k,s,406,51,678,3);
    return rails(k,s,(side,[foot,top,inner])=>{
        shoe(k,s,side,foot,350,568);
        returnRib(k,foot,point([-76,398,662],side),32,s.cap);
        const base=point(s.jamb.sill,side);
        k.beam(inner,base,27,30,{wb:36});
        loom(k,inner,base,.22,.74,26,0x9e865e,true);
        for(const t of [.18,.5,.79])k.sleeve(inner,base,t-.024,t+.024,36);
        hub(k,inner.clone().multiplyScalar(.984),23,s.cap);
        latch(k,base.clone().multiplyScalar(.981),s,side);
        stripe(k,top,inner,.05,.96,8,s.accent);
        hub(k,top.clone().multiplyScalar(.978),25,s.cap);
        for(const t of [.12,.54,.88])k.sleeve(top,inner,t-.02,t+.02,40);
        if(side<0)handle(k,foot,top,.52,115,s.accent,true);
        else loom(k,foot,top,.61,.8,30,0x667474);
        dialPod(k,point([291,48,639],side),s,true);
    });
}

function victoria(k,s){
    header(k,[[430,-37],[509,81],[CX,81]],746);
    receiver(k,s.lamp);
    return rails(k,s,(side,[foot,top,mid])=>{
        shoe(k,s,side,foot,side<0?403:363,side<0?593:547);
        returnRib(k,foot,point([-90,363,714],side),20,s.cap);
        returnRib(k,top,point([341,-38,607],side),26,s.cap);
        k.beam(top,point([528,-60,582],side),14,17);
        stripe(k,foot,top,.06,.94,8,s.accent,1);
        for(const t of [.13,.48,.83])paintBand(k,foot,top,t,22,32,s.cap);
        stripe(k,top,mid,.07,.9,4,s.accent);
        latch(k,top.clone().multiplyScalar(.971),s,side);
        // The wing roots carry paired banks of launch tubes.
        k.beam(point([390,51,683],side),top,19,15,{seal:false});
        contactors(k,s,point([401,60,650],side),3,22,-side*.6);
        compact(k,s,side,664,43,692);
    });
}

function odin(k,s){
    header(k,[[620,-49],[751,52],[CX,52]],664);
    receiver(k,s.lamp);
    return rails(k,s,(side,ring)=>{
        // Form a continuous rolled section around the forward sight line.
        k.tube(ring,12.5,0xaab3b7,{sides:10,steps:46});
        k.tube(ring.map(p=>p.clone().multiplyScalar(1.012).add(V(0,-14,0))),4.7,0x454954,{sides:6,steps:47});
        const lock=ring[4].clone().multiplyScalar(.969);
        hub(k,lock,26,s.cap,true);
        returnRib(k,ring[4],point([50,-74,595],side),18,s.cap);
        compact(k,s,side,552,65,608,.17);
        for(const i of [3,5,6])hub(k,ring[i].clone().multiplyScalar(.984),15,s.cap);
        // Pressure stays bottom out on the rounded console pedestals.
        const base=point([377,588,961],side);
        const returnArc=[point([-110,421,762],side),point([101,476,840],side),point([282,543,907],side),base];
        k.tube(returnArc,13.4,s.cap,{sides:9,steps:23,bands:4});
        hub(k,base.clone().multiplyScalar(.974),26,s.accent);
    });
}

const builders={scrapper:balor,speedster:loki,talon:mercury,iris,demon:morrigan,
    mule:argo,prospector:gaia,legionary:tyr,andromeda:thor,torsas:freya,
    vanguard:bellona,lancer:artemis,atlas,blade:victoria,astra:odin};

export function frameHull(k,style){
    return builders[style.id](k,style);
}
