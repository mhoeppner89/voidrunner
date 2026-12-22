import * as THREE from 'three';
import {seededRandom} from './random.js';

// Filtered relief slopes in RG, ice grain in B and sparse fracture lines in A.
// Interpolating slopes keeps the reflected light smooth even at touching distance.
let source;
export function iceSurfaceTexture() {
    if(source)return source.clone();
    const size=256, cells=12, rng=seededRandom('Cantle alluvial ice');
    const data=new Uint8Array(size*size*4), sites=new Float32Array(cells*cells*3);
    for(let i=0;i<sites.length;i++)sites[i]=rng();
    const relief=new Float32Array(size*size);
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
        const frost=coarse*.48+grain*.30+speck*.08+strata*.14;
        const height=.50*coarse+.20*grain+.07*speck+.18*strata-.14*scar;
        const k=(y*size+x)*4;
        relief[y*size+x]=height;
        data[k+2]=255*frost;
        data[k+3]=255*saturate(scar);
    }
    const last=size-1;
    for(let y=0;y<size;y++)for(let x=0;x<size;x++) {
        const du=relief[y*size+((x+1)&last)]-relief[y*size+((x-1)&last)];
        const dv=relief[((y+1)&last)*size+x]-relief[((y-1)&last)*size+x];
        const k=4*(y*size+x);
        data[k]=Math.round(127.5+127*Math.tanh(du*8));
        data[k+1]=Math.round(127.5+127*Math.tanh(dv*8));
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
    #ifdef RING_FLECK
        uniform vec3 mistTint,lightTint;
    #endif
    varying vec3 local,normalWorld,view,rock,slopeU,slopeV;
    varying vec2 grainUv;
    void main() {
        vec3 n=normalize(normalWorld),v=normalize(view);
        vec4 grain=texture2D(minerals,grainUv);
        #ifdef ICE_COMPACT
            vec4 fine=grain;
        #else
            // Fine frost is a separately filtered layer. Its wavelength on a
            // landmark berg is a few metres, down to centimetres per texel.
            vec4 fine=texture2D(minerals,grainUv*15.3+vec2(.31,.67));
        #endif
        #ifdef RING_FLECK
            // The shared rock tile stores slopes in GB and tone in R.
            grain=grain.gbra;
            fine=fine.gbra;
        #endif
        vec2 slopes=(grain.rg-.5)*.81+(fine.rg-.5)*.21;
        vec3 wrinkle=slopeU*slopes.x+slopeV*slopes.y;
        n=normalize(n-wrinkle+n*dot(n,wrinkle));

        float bed=local.y+.19*local.x-.12*local.z+.10*sin(local.z*3.9+local.x*2.1);
        float seam=abs(bed+.13+(grain.b-.5)*.25);
        float core=max(rock.r,.75*(1.-smoothstep(.018,.15,seam)));
        // Silicate is confined to the narrow centre of a bedding joint and
        // isolated fracture veins. The broad exposed core is blue glacial ice.
        float dust=max((1.-smoothstep(.028,.093,seam))*smoothstep(.23,.46,grain.b),
                        smoothstep(.44,.77,grain.a)*smoothstep(.54,.65,grain.b));
        float shelf=smoothstep(.35,.76,rock.g*.52+grain.b*.40+fine.b*.08);
        float frost=clamp(.24+.78*shelf-.59*core,0.,1.);
        vec3 crust=mix(vec3(.20,.50,.70),vec3(.94,.98,1.),frost);
        crust=mix(crust,vec3(.07,.24,.39),core*.67);
        crust=mix(crust,vec3(.18,.15,.13),dust*.86);
        crust*=1.-.16*core-.30*grain.a;
        float ndl=dot(n,sun);
        float direct=smoothstep(-.075,.72,ndl)*(.44+.56*max(ndl,0.));
        vec3 shade=mix(vec3(.005,.023,.049),vec3(.019,.074,.125),frost);
        vec3 colour=mix(shade*(1.-.43*dust-.20*core)*(.67+.33*smoothstep(-1.,0.,ndl)),crust,direct);
        float edge=pow(1.-clamp(dot(n,v),0.,1.),3.);
        float scatter=edge*(.22+.78*smoothstep(-.54,.34,ndl))*(1.-dust);
        colour+=vec3(.085,.35,.55)*scatter;
        float glint=pow(max(0.,dot(n,normalize(sun+v))),100.);
        colour+=vec3(.89,.97,1.)*glint*max(ndl,0.)*(.25+.78*fine.b)*(1.-dust);
        float haze=smoothstep(230.,3200.,length(view))*.73;
        colour=mix(colour,vec3(.145,.245,.31),haze);
        #ifdef RING_FLECK
            colour=mix(mistTint,lightTint,frost)*dot(colour,vec3(.29,.55,.16));
        #endif
        gl_FragColor=vec4(colour,1.);
    }`;

// These oblique coordinates wrap continuously over shelves and fractured faces.
export const iceSurfaceVertex=`
    attribute vec3 geology;
    varying vec3 local,normalWorld,view,rock,slopeU,slopeV;
    varying vec2 grainUv;
    void setIceSurface(mat3 basis,vec3 toEye) {
        local=position;rock=geology;view=toEye;
        vec3 squared=vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
        normalWorld=normalize(basis*(normal/squared));
        vec3 u=vec3(.81,.25,.58),w=vec3(-.31,.91,.29);
        grainUv=vec2(dot(local,u)+.16*local.z*local.y,dot(local,w)+.18*local.x*local.z)*.82;
        slopeU=normalize(basis*((u+.16*vec3(0.,local.z,local.y))/squared));
        slopeV=normalize(basis*((w+.18*vec3(local.z,0.,local.x))/squared));
    }`;
