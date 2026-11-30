import * as T from 'three';
import {createFlightEffectMaterial} from '../flightDepth.js';
import {center, radius, eyeRadius, lanes, sheets, halfHeight, localRadius} from './veil.js';

// Bake turbulent bands onto one panoramic impostor. Flight shades each pixel
// with one texture lookup regardless of the path length through the pocket.
function cloudTexture(phone) {
    const w=phone?256:512,h=w/2, pixels=new Uint8Array(w*h*4);
    const lattice=new Float32Array(64*64);
    let seed=9182;
    for(let i=0;i<lattice.length;i++)lattice[i]=(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
    function noise(x,y) {
        const i=Math.floor(x),j=Math.floor(y);
        let u=x-i,v=y-j;u*=u*(3-2*u);v*=v*(3-2*v);
        const row=(j&63)*64,next=((j+1)&63)*64,a=i&63,b=(i+1)&63;
        return (lattice[row+a]*(1-u)+lattice[row+b]*u)*(1-v)+(lattice[next+a]*(1-u)+lattice[next+b]*u)*v;
    }
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
        const x=i/w*64,y=j/h*18, warp=noise(x,y+17)*2.5+noise(x*2,y*2)*.9;
        const f=noise(x,y+warp)*.5+noise(x*2,y*2+warp*3)*.28+noise(x*4,y*4)*.14+noise(x*8,y*8)*.08;
        const band=Math.exp(-((y-9+2.7*Math.sin(x*Math.PI/16)+warp-1.6)**2)/10);
        const light=band*(.2+1.1*f)+.28*f;
        const ridge=Math.max(0,1-Math.abs(f-.53)*11)**3*band;
        const mix=.5+.5*Math.sin(x*Math.PI/16+warp*.9);
        const p=4*(j*w+i);
        pixels[p]=11+light*(14+95*mix)+ridge*23;
        pixels[p+1]=12+light*(81-55*mix)+ridge*36;
        pixels[p+2]=29+light*(82+18*mix)+ridge*34;
        pixels[p+3]=255;
    }
    const texture=new T.DataTexture(pixels,w,h);
    texture.wrapS=T.RepeatWrapping;texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;
    texture.generateMipmaps=true;texture.colorSpace=T.SRGBColorSpace;texture.needsUpdate=true;
    return texture;
}
function wispTexture(){
    const c=document.createElement('canvas');c.width=128;c.height=64;
    const ctx=c.getContext('2d');
    for(let i=0;i<26;i++){
        const x=12+i*4,y=29+8*Math.sin(i*.27)+4*Math.cos(i*1.6),r=9+6*Math.sin(i*1.7)**2;
        const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(255,255,255,.32)');g.addColorStop(1,'rgba(255,255,255,0)');
        ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);
    }
    return new T.CanvasTexture(c);
}
export function createVeil(phone) {
    const root=new T.Group();
    const material=createFlightEffectMaterial({
        uniforms:{atlas:{value:cloudTexture(phone)},outside:{value:1},cover:{value:.96}},
        vertexShader:`varying vec2 tex; varying vec3 norm, sight;
        void main(){tex=uv;norm=normalMatrix*normal;vec4 p=modelViewMatrix*vec4(position,1.);sight=-p.xyz;gl_Position=projectionMatrix*p;}`,
        fragmentShader:`uniform sampler2D atlas;uniform float outside,cover;varying vec2 tex;varying vec3 norm,sight;
        void main(){float edge=abs(dot(normalize(norm),normalize(sight)));
        gl_FragColor=vec4(texture2D(atlas,tex).rgb,mix(cover,smoothstep(.03,.85,edge)*.87,outside));
        #include <colorspace_fragment>
        }`,transparent:true,depthWrite:false,side:T.DoubleSide});
    material.map=material.uniforms.atlas.value;
    material.forceSinglePass=true;
    const shell=new T.Mesh(new T.SphereGeometry(radius,40,24),material);
    shell.renderOrder=-5;root.add(shell);
    const wisp=wispTexture(), billows=[];
    for(const [x,y,z,sx,sy,color] of [
        [-660,150,-540,1250,520,0x40b8be],[710,100,300,1150,480,0xdd70b7],
        [-370,-290,560,780,380,0x5ba5ad],[330,290,-660,960,525,0x9256c5],
        [-1150,0,180,1200,480,0x805ac0],[60,-410,-660,810,450,0xcf759d]
    ].slice(0,phone?4:6)){
        const sprite=new T.Sprite(new T.SpriteMaterial({map:wisp,color,transparent:true,opacity:.67,depthWrite:false,fog:false}));
        sprite.position.set(x,y,z);sprite.scale.set(sx,sy,1);root.add(sprite);billows.push(sprite);
    }
    const dustGeo=new T.SphereGeometry(1,32,14);
    const dustMat=createFlightEffectMaterial({
        uniforms:{atlas:material.uniforms.atlas},
        vertexShader:`varying vec2 tex;varying vec3 norm,sight;
        void main(){tex=uv;norm=normalMatrix*normal;vec4 p=modelViewMatrix*vec4(position,1.);sight=-p.xyz;gl_Position=projectionMatrix*p;}`,
        fragmentShader:`uniform sampler2D atlas;varying vec2 tex;varying vec3 norm,sight;
        void main(){vec3 cloud=texture2D(atlas,tex).rgb;
        float column=abs(dot(normalize(norm),normalize(sight)));
        float density=smoothstep(.03,.46,column+cloud.b*.7);
        gl_FragColor=vec4(vec3(.006,.004,.012)+cloud*.13,density);
        #include <colorspace_fragment>
        }`,side:T.DoubleSide,transparent:true,depthWrite:false});
    dustMat.forceSinglePass=true;
    for(const lane of lanes){
        const dust=new T.Mesh(dustGeo,dustMat);
        dust.position.set(lane.x,lane.y,lane.z);dust.scale.set(lane.rx,lane.ry,lane.rz);root.add(dust);
    }
    const arcs=sheets.map(sheet=>{
        const points=[];
        for(const span of sheet.spans){
            const a=new T.Vector3(...span.a),b=new T.Vector3(...span.b);
            for(let i=points.length?1:0;i<=12;i++){
                const t=i/12,envelope=Math.sin(Math.PI*t),p=a.clone().lerp(b,t);
                p.y+=envelope*13*Math.sin(i*2.7);p.z+=envelope*8*Math.sin(i*1.9);points.push(p);
            }
        }
        const m=new T.MeshBasicMaterial({color:0x94d9ff,transparent:true,depthWrite:false,fog:false});
        root.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),40,2.4,4,false),m));
        const curtain=new T.MeshBasicMaterial({color:0x538bed,transparent:true,depthWrite:false,side:T.DoubleSide});
        curtain.forceSinglePass=true;
        const vertices=[];
        for(const span of sheet.spans){
            const {a,b}=span;
            for(const [p,sign] of [[a,1],[a,-1],[b,1],[b,1],[a,-1],[b,-1]])vertices.push(p[0],p[1]+sign*halfHeight,p[2]);
        }
        const face=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(vertices,3));
        root.add(new T.Mesh(face,curtain));
        const nodeGeo=new T.IcosahedronGeometry(9,0);
        for(const p of sheet.points){
            const node=new T.Mesh(nodeGeo,m);node.position.fromArray(p);root.add(node);
        }
        // A unit-length zigzag is oriented and stretched to the actual hit.
        const bolt=[],indices=[];
        for(let i=0;i<10;i++){
            const kink=i!==0 && i!==9;
            for(let j=0;j<4;j++){
                const angle=j*Math.PI/2;
                bolt.push((kink?Math.sin(i*8)*5:0)+1.55*Math.cos(angle),i/9,
                    (kink?Math.cos(i*5)*4:0)+1.55*Math.sin(angle));
                if(i<9){
                    const a=i*4+j,b=i*4+(j+1)%4;
                    indices.push(a,a+4,b,b,a+4,b+4);
                }
            }
        }
        const boltGeo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(bolt,3));
        boltGeo.setIndex(indices);
        const link=new T.Mesh(boltGeo,new T.MeshBasicMaterial({color:0xc2f4ff,transparent:true,fog:false,depthWrite:false}));
        link.frustumCulled=false;link.visible=false;root.add(link);
        return {strand:m,curtain,link};
    });
    const up=new T.Vector3(0,1,0),jump=new T.Vector3();
    root.traverse(o=>{o.raycast=()=>{};});
    const fogColor=new T.Color(0x282640),base=new T.Color();
    root.userData.update=(cam,time,fog,style,states)=>{
        const r=localRadius(cam);
        root.visible=r<35000;
        const gas=Math.min(1,Math.max(0,(radius-r)/220),Math.max(0,(r-eyeRadius)/110));
        base.setHex(style.fog);fog.color.copy(base).lerp(fogColor,gas);
        fog.density=style.density+gas*.00165;
        if(!root.visible)return;
        // Render just the entry face outside and just the far face inside.
        material.side=r<radius?T.BackSide:T.FrontSide;
        material.uniforms.outside.value=r<radius?0:1;
        material.uniforms.cover.value=.45+.51*Math.min(1,Math.max(0,(r-eyeRadius*.65)/220));
        for(let i=0;i<arcs.length;i++){
            const state=states?.[i],arc=arcs[i],flash=time<(state?.flashUntil??0);
            const warning=state?.warningUntil?Math.max(0,1-(state.warningUntil-time)/2):0;
            const charge=state?.charge??sheets[i].initial;
            arc.strand.opacity=flash?1:.08+.34*charge+.55*warning;
            arc.curtain.opacity=flash?.24:.012+.028*charge+.13*warning;
            arc.link.visible=flash && state.linked;
            if(arc.link.visible){
                arc.link.position.fromArray(state.source);
                jump.fromArray(state.hit).sub(arc.link.position);
                arc.link.scale.set(1,jump.length(),1);
                arc.link.quaternion.setFromUnitVectors(up,jump.normalize());
                arc.link.material.opacity=Math.min(1,(state.flashUntil-time)*4);
            }
        }
        for(const sprite of billows){
            const p=sprite.position;
            const distance=Math.hypot(cam.x-center[0]-p.x,cam.y-center[1]-p.y,cam.z-center[2]-p.z);
            sprite.material.opacity=.38*Math.min(1,distance/250);
        }
    };
    return root;
}
