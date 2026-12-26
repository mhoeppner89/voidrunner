// Recessed guide lights. All markings share the room mesh and the last
// contact shadow tracks lift-off and touchdown in the berth controller.
import {K,A,paint} from './opusHelixKit.js';
import {P} from './opusHelixProps.js';
const tau=2*Math.PI,both=[-1,1];
export const chasing=paint(0xbdeeff,K.glow,.53,1.95,A.chase);

export function apron({b,interior,stock,shadows,port},x){
    const d=interior??stock;
    const round=stock?stock.roundPad:['nacre','gatehouse-twelve','argent-argent','shepherd'].includes(port);
    b.ghost(()=>b.at(x,.008,0,()=>{
        for(const k of both){
            for(let i=0;i<9;i++){
                b.box(k*5.82,.012,-6.8-i*1.72,.13,.012,1.23,d.edge,0);
                b.box(k*5.55,.013,-6.8-i*1.72,.064,.013,.87,chasing,0);
            }
            b.box(6.7*k,.006,2,.07,.009,14,P.bone,0);
            for(let i=0;i<17;i++)b.box(k*6.86,.008,i*.62-3,.12,.012,.34,i%3?d.edge:P.bone,0);
        }
        if(round){
            for(let i=0;i<12;i++)b.at(0,0,0,()=>{
                for(const [r,w,p] of [[6.4,.065,d.trim],[6.02,.16,d.edge],[5.74,.026,P.bone]])
                    b.lathe(0,.01,0,[[r,0],[r-w,0]],8,p,tau/12-.028);
                b.box(0,.016,6.21,.47,.02,.082,i%3?d.lamp:P.black,0);
                if(i%3===0)for(let j=-2;j<=2;j++)b.box(j*.29,.014,5.12,.13,.01,j===0?1:.4,d.trim,0);
            },i*tau/12);
        }else for(const k of both){
            b.box(0,.009,k*5.96,12.4,.012,.09,d.edge,0);
            for(const h of both){
                b.box(5.96*k,.009,h*4.38,.22,.01,2.9,P.bone,0);
                b.box(4.39*k,.009,h*5.72,2.9,.01,.21,P.bone,0);
                for(let j=0;j<7;j++)b.at((j*.45+.49)*k,.011,5.55*h,()=>b.box(0,0,0,.24,.011,.64,d.edge,0),-.4*k);
            }
        }
        for(const k of both)for(let i=0;i<7;i++){
            const t=k*(.91+i*.78);
            b.box(t,.012,7.36,.71,.023,.34,P.black,0);
            b.box(t,.025,7.36,.47,.017,.089,i%2?P.iron:d.lamp,0);
        }
    }));
    shadows.push([x,0,0,5.65,4.4,.74]);
}
