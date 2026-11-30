import * as THREE from 'three';
import {seededRandom} from './random.js';

// Tileable crushed mineral, branching joints and grain. RGBA stores frost variation,
// relief, sediment and fractures. The shader lights the resulting surface.
let source;
export function iceSurfaceTexture() {
    if(source)return source.clone();
    const size=256, cells=12, rng=seededRandom('Cantle alluvial ice');
    const data=new Uint8Array(size*size*4), sites=new Float32Array(cells*cells*3);
    for(let i=0;i<sites.length;i++)sites[i]=rng();
    const noiseGrid=new Float32Array(128*128);
    for(let i=0;i<noiseGrid.length;i++)noiseGrid[i]=rng();
    function noise(u,v,frequency) {
        const x=u*frequency,y=v*frequency,ix=Math.floor(x),iy=Math.floor(y);
        const mask=frequency-1;
        const a=noiseGrid[(iy&mask)*128+(ix&mask)],b=noiseGrid[(iy&mask)*128+((ix+1)&mask)];
        const c=noiseGrid[((iy+1)&mask)*128+(ix&mask)],d=noiseGrid[((iy+1)&mask)*128+((ix+1)&mask)];
        const fx=x-ix,fy=y-iy,s=fx*fx*(3-2*fx),t=fy*fy*(3-2*fy);
        return (a+(b-a)*s)*(1-t)+(c+(d-c)*s)*t;
    }
    const saturate=n=>Math.min(1,Math.max(0,n));
    for(let y=0;y<size;y++)for(let x=0;x<size;x++) {
        const u=x/size, v=y/size, a=u*Math.PI*2, b=v*Math.PI*2;
        const warp=noise(u,v,4)-.5,warpY=noise(v,u,8)-.5;
        const grain=noise(u+.08*warp,v+.06*warpY,32), speck=noise(u,v,128);
        const coarse=noise(u+.11*warpY,v+.09*warp,8);
        const px=u*cells+.88*warp+.26*grain;
        const py=v*cells+.76*warpY+.27*noise(v,u,16);
        const col=Math.floor(px), row=Math.floor(py);
        let closest=8, second=8, mineral=0;
        for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++) {
            const cx=col+i, cy=row+j, k=3*((cx+cells)%cells+cells*((cy+cells)%cells));
            const dx=px-cx-.12-.76*sites[k], dy=py-cy-.12-.76*sites[k+1];
            const d=dx*dx+dy*dy;
            if(d<closest){second=closest;closest=d;mineral=sites[k+2];}
            else if(d<second)second=d;
        }
        const scar=(1-saturate((second-closest)*14)) * saturate((coarse+.22*mineral-.39)*4);
        const strata=.5+.5*Math.sin(4*b+1.6*Math.sin(a)+5*warpY+1.2*grain);
        const rubble=saturate((coarse*.52+grain*.26+speck*.08+strata*.14-.46)*4.6);
        const height=.50*coarse+.20*grain+.07*speck+.18*strata-.14*scar;
        const k=(y*size+x)*4;
        data[k]=255*saturate(.6*coarse+.28*grain+.12*speck);
        data[k+1]=255*saturate(height);
        data[k+2]=255*rubble;
        data[k+3]=255*saturate(scar);
    }
    const texture=new THREE.DataTexture(data,size,size);
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
    texture.magFilter=THREE.LinearFilter;texture.minFilter=THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps=true;texture.needsUpdate=true;
    source=texture;return source.clone();
}

export const iceSurfaceFragment=`
    uniform sampler2D minerals;
    uniform vec3 sun;
    varying vec3 local,normalWorld,view,rock;
    varying vec2 grainUv;varying float reliefScale;
    void main() {
        vec3 n=normalize(normalWorld),v=normalize(view);
        vec4 grain=texture2D(minerals,grainUv);
        #ifdef ICE_COMPACT
            vec4 fine=grain;
        #else
            vec4 fine=texture2D(minerals,grainUv*3.77+vec2(.31,.67));
        #endif
        float height=(grain.g+.10*fine.g)*reliefScale;
        vec3 dx=dFdx(-view),dy=dFdy(-view);
        vec3 across=cross(dy,n),along=cross(n,dx);
        float det=dot(dx,across);
        vec3 slope=(across*dFdx(height)+along*dFdy(height))*(sign(det)/max(abs(det),.0000001));
        n=normalize(n-slope*inversesqrt(1.+1.55*dot(slope,slope)));
        float bed=local.y+.19*local.x-.12*local.z+.10*sin(local.z*3.9+local.x*2.1);
        float seam=abs(bed+.13+(grain.r-.5)*.24);
        float core=max(rock.r,.87*(1.-smoothstep(.015,.16,seam)));
        float dust=smoothstep(.22,.85,grain.b*.6+fine.b*.26+core*.52);
        float snow=smoothstep(.29,.80,grain.r*.47+rock.g*.43+fine.r*.10);
        vec3 fresh=mix(vec3(.105,.175,.195),vec3(.55,.58,.55),snow);
        vec3 stone=mix(vec3(.040,.034,.029),vec3(.18,.16,.13),grain.r);
        vec3 paint=mix(fresh,stone,dust*.91);
        float fracture=max(grain.a*.73,fine.a*.28);
        paint*=1.-.53*core-.28*fracture;
        float ndl=dot(n,sun);
        float light=smoothstep(-.075,.72,ndl)*(.44+.56*max(ndl,0.));
        vec3 colour=paint*(vec3(.036,.054,.079)+light*vec3(1.,.98,.92));
        float rim=pow(1.-max(0.,dot(n,v)),3.)*smoothstep(-.06,.40,ndl);
        float frost=(.05+.12*grain.b)*(1.-dust);
        colour+=vec3(.65,.83,.94)*rim*frost;
        float glint=pow(max(0.,dot(n,normalize(sun+v))),75.);
        colour+=glint*max(ndl,0.)*(1.-dust)*(.08+.62*grain.g);
        float haze=smoothstep(230.,3200.,length(view))*.77;
        colour=mix(colour,vec3(.081,.102,.122),haze);
        gl_FragColor=vec4(colour,1.);
    }`;

// Two oblique axes keep the cracks continuous around ledges. Small mineral
// flecks break up the bedding without repeating latitude stripes.
export const iceSurfaceVertex=`
    uniform vec3 sun;
    attribute vec3 geology;
    varying vec3 local,normalWorld,view,rock;
    varying vec2 grainUv;varying float reliefScale;
    void setIceSurface(mat3 basis,vec3 toEye) {
        local=position;rock=geology;view=toEye;
        reliefScale=.075*min(length(basis[0]),min(length(basis[1]),length(basis[2])));
        normalWorld=normalize(basis*(normal/vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]))));
        grainUv=vec2(dot(local,vec3(.81,.25,.58))+.16*local.z*local.y,
                     dot(local,vec3(-.31,.91,.29))+.18*local.x*local.z)*.82;
    }`;
