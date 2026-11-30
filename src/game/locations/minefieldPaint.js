import * as T from 'three';
import {seededRandom} from '../random.js';

// Two wraps on one sheet. Write the serials before the scratches so the
// exposed primer and impact scars interrupt the lettering as well as the paint.
export function makeCasingPaint(){
    const canvas=document.createElement('canvas');
    canvas.width=1024;canvas.height=512;
    const g=canvas.getContext('2d'),rng=seededRandom('wardline ordnance markings');
    for(let side=0;side<2;side++){
        g.save();g.translate(side*512,0);g.beginPath();g.rect(0,0,512,512);g.clip();
        g.fillStyle=side?'#555946':'#4b565a';g.fillRect(0,0,512,512);
        for(let y=0;y<512;y+=64)for(let x=-32*(y%128===0);x<512;x+=64){
            g.fillStyle=rng()>.48?'rgba(208,206,173,.075)':'rgba(13,17,17,.11)';
            g.fillRect(x+1,y+1,63,63);
            g.fillStyle='#363e39';g.fillRect(x,y,1,64);g.fillRect(x,y,64,1);
            g.fillStyle='#939385';g.fillRect(x+3,y+3,2,2);
        }
        g.fillStyle='#292d29';g.fillRect(0,238,512,34);
        g.fillStyle='#ad9254';
        for(let x=-32;x<512;x+=35){
            g.beginPath();g.moveTo(x,243);g.lineTo(x+17,243);g.lineTo(x+36,265);g.lineTo(x+19,265);g.fill();
        }
        for(const x of [126,382]){
            g.fillStyle=side?'#bc8c5c':'#b8b29a';g.textAlign='center';
            g.font='bold 22px monospace';g.fillText(side?'LEAGUE':'CONCORD',x,211);
            g.font='bold 13px monospace';g.fillText(side?'WL // 17':'PICKET 09',x,228);
            g.fillRect(x-50,188,100,2);
            // Old fleet recognition mark above the stencilled name.
            g.beginPath();g.moveTo(x-23,172);g.lineTo(x,155);g.lineTo(x+23,172);
            g.lineTo(x,side?166:180);g.closePath();g.fill();
            g.fillStyle='#454a42';g.fillRect(x-2,154,3,28);
        }
        for(let i=0;i<16;i++){
            const x=rng()*512,y=rng()*512,r=8+rng()*38;
            const scar=g.createRadialGradient(x,y,0,x,y,r);scar.addColorStop(0,'rgba(24,22,18,.48)');scar.addColorStop(1,'rgba(24,22,18,0)');
            g.fillStyle=scar;g.fillRect(x-r,y-r,2*r,2*r);
        }
        for(let i=0;i<1900;i++){
            const x=rng()*512,y=rng()*512;
            g.fillStyle=i%4?'rgba(28,32,28,.46)':'rgba(193,186,159,.6)';
            g.fillRect(x,y,1+Math.pow(rng(),4)*9,.6+rng()*1.7);
        }
        g.fillStyle='#ffffff';g.fillRect(0,0,12,12);
        g.restore();
    }
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    return map;
}

// Combine the small fixed fittings into one draw and retain their face normals.
export function surfaceBatch(){
    const positions=[],normals=[],colors=[],uvs=[],tint=new T.Color();
    return {
        add(geometry,color,uvMode='source'){
            const flat=geometry.index?geometry.toNonIndexed():geometry;
            const {position,normal,uv}=flat.attributes;
            tint.set(color);
            for(let i=0;i<position.count;i++){
                positions.push(position.getX(i),position.getY(i),position.getZ(i));
                normals.push(normal.getX(i),normal.getY(i),normal.getZ(i));
                colors.push(tint.r,tint.g,tint.b);
                if(uvMode==='metal')uvs.push(.01,.99);
                else if(uvMode==='plate'){
                    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
                    const nx=Math.abs(normal.getX(i)),ny=Math.abs(normal.getY(i)),nz=Math.abs(normal.getZ(i));
                    uvs.push((nx>ny&&nx>nz?z:x)/48,(ny>nx&&ny>nz?z:y)/48);
                }else uvs.push(uv.getX(i),uv.getY(i));
            }
            geometry.dispose();if(flat!==geometry)flat.dispose();
        },
        geometry(){
            const g=new T.BufferGeometry();
            for(const [name,data,size] of [['position',positions,3],['normal',normals,3],['color',colors,3],['uv',uvs,2]])
                g.setAttribute(name,new T.Float32BufferAttribute(data,size));
            return g;
        },
    };
}
