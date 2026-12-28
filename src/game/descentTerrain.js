// One square, repeating landscape per landing. The shader and the flight path
// read the same bytes, so a hull that clears it here clears it on screen.
export const TILE=1280,SIZE=512;
export const clamp=x=>x<0?0:x>1?1:x;
export const smooth=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x);};

const HASH=new Float32Array(65536);
{let s=90731;for(let i=0;i<HASH.length;i++){s=Math.imul(s,1664525)+1013904223>>>0;HASH[i]=s/4294967296;}}
// Whole lattice counts repeat across the tile edge.
function octaves(u,v,base,count,offset){
    let sum=0,weight=0,w=1,n=base;
    for(let o=0;o<count;o++,n*=2,w*=.52){
        const x=u*n,y=v*n;let i=Math.floor(x),j=Math.floor(y);
        let a=x-i,b=y-j;a=a*a*(3-2*a);b=b*b*(3-2*b);
        i=(i%n+n)%n;j=(j%n+n)%n;
        const k=i+1===n?0:i+1,l=j+1===n?0:j+1,q=offset+o*7919;
        const e=HASH[(i+j*257+q)&65535],f=HASH[(k+j*257+q)&65535],g=HASH[(i+l*257+q)&65535],h=HASH[(k+l*257+q)&65535];
        sum+=w*(e+(f-e)*a+(g-e)*b+(e-f-g+h)*a*b);weight+=w;
    }
    // Averaging octaves gathers near one half. Open the range up again.
    return clamp(.5+(sum/weight-.5)*1.7);
}

// Bowl, raised lip and an ejecta apron. Radius in units, result about -1 to .4.
export function crater(x,z,cx,cz,r){
    const d=Math.hypot(x-cx,z-cz)/r;
    if(d>=2.2)return 0;
    const bowl=d<1?-(1-d*d)*.9:0;
    return bowl+.42*smooth(.62,1,d)*(1-smooth(1,2.2,d));
}
// Ease anything above the upper relief into the sampler's range. Mesas keep
// rolling ground instead of ending on a flat, clipped tabletop.
const settle=h=>h<=.7?Math.max(0,h):.7+.3*(1-Math.exp((.7-h)/.3));
function noiseField(size,base,count,offset){
    const field=new Float32Array(size*size);
    for(let j=0,i=0;j<size;j++)for(let k=0;k<size;k++,i++)field[i]=octaves((k+.5)/size,(j+.5)/size,base,count,offset);
    return field;
}
function stampImpacts(size,list){
    const field=new Float32Array(size*size),texel=TILE/size;
    for(const [x,z,r] of list){
        const reach=r*2.2,weight=Math.min(1,r/60),to=n=>Math.floor((n/TILE+.5)*size);
        for(let j=to(z-reach);j<=to(z+reach);j++)for(let k=to(x-reach);k<=to(x+reach);k++){
            const px=(k+.5)*texel-TILE/2,pz=(j+.5)*texel-TILE/2,h=crater(px,pz,x,z,r)*weight;
            if(h)field[((j%size+size)%size)*size+(k%size+size)%size]+=h;
        }
    }
    return field;
}
// Channels: height, square root of direct light, open sky, second material.
export function bakeLand({recipe,relief,noise=[3,13],impacts=[]},sun,size=SIZE){
    const texel=TILE/size,count=size*size,height=new Float32Array(count),pixels=new Uint8Array(count*4);
    // The broad field has no detail below ten units. Half the lattice carries it.
    const half=size/2,wide=noiseField(half,noise[0],5,137),fine=noiseField(size,noise[1],4,20148);
    const hits=impacts.length?stampImpacts(size,impacts):null;
    for(let j=0,i=0;j<size;j++){
        const v=j/2-.25,l=Math.floor(v),b=v-l,r0=(l+half)%half*half,r1=(l+1)%half*half;
        for(let k=0;k<size;k++,i++){
            const u=k/2-.25,m=Math.floor(u),a=u-m,c0=(m+half)%half,c1=(m+1)%half;
            const broad=(wide[r0+c0]*(1-a)+wide[r0+c1]*a)*(1-b)+(wide[r1+c0]*(1-a)+wide[r1+c1]*a)*b;
            const [h,mark]=recipe((k+.5)*texel-TILE/2,(j+.5)*texel-TILE/2,broad,fine[i],hits?hits[i]:0);
            height[i]=settle(h)*relief;pixels[i*4+3]=255*clamp(mark);
        }
    }
    const at=(x,y)=>height[((y+size)%size)*size+(x+size)%size];
    // Carry the shadow line away from the star, one texel at a time. Two laps
    // let hills beyond the seam shade the near side of the repeating tile.
    const flat=Math.hypot(sun.x,sun.z)||1,sx=sun.x/flat,sz=sun.z/flat,rows=Math.abs(sz)>=Math.abs(sx);
    const lead=rows?sz:sx,cross=(rows?sx:sz)/Math.abs(lead),drop=sun.y/flat*texel/Math.abs(lead),way=lead>0?-1:1;
    let previous=new Float32Array(size).fill(-1e4),line=new Float32Array(size);
    const shade=new Float32Array(count);
    for(let step=0,m=way>0?0:size-1;step<size*2;step++,m=(m+way+size)%size){
        for(let q=0;q<size;q++){
            let p=q+cross;const c=Math.floor(p);p-=c;
            const a=((c%size)+size)%size,b=a+1===size?0:a+1,cast=previous[a]+(previous[b]-previous[a])*p-drop;
            const i=rows?m*size+q:q*size+m;
            line[q]=Math.max(cast,height[i]);shade[i]=cast-height[i];
        }
        [previous,line]=[line,previous];
    }
    const reach=8;
    for(let j=0,i=0;j<size;j++)for(let k=0;k<size;k++,i++){
        const h=height[i],nx=(at(k-1,j)-at(k+1,j))/(2*texel),nz=(at(k,j-1)-at(k,j+1))/(2*texel);
        const facing=(nx*sun.x+sun.y+nz*sun.z)/Math.hypot(nx,1,nz);
        const around=(at(k-reach,j)+at(k+reach,j)+at(k,j-reach)+at(k,j+reach)+at(k-3,j-3)+at(k+3,j+3))/6;
        pixels[i*4]=255*clamp(h/relief);
        pixels[i*4+1]=255*Math.sqrt(clamp(facing*(1-smooth(0,1.6,shade[i]))));
        pixels[i*4+2]=255*clamp(.72+(h-around)*.11);
    }
    return {pixels,size,relief};
}
// Bilinear height in film units. Matches the sampler the shader marches.
export function landHeight(land,x,z){
    const {pixels,size,relief}=land,u=((x/TILE+.5)*size-.5),v=((z/TILE+.5)*size-.5);
    const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,wrap=n=>(n%size+size)%size;
    const at=(k,l)=>pixels[(wrap(l)*size+wrap(k))*4];
    return relief/255*((at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)+(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b);
}
