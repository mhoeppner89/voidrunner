import * as T from 'three';
import {createFlightEffectMaterial} from '../flightDepth.js';
import {seededRandom} from '../random.js';
import {clouds,cells,lifts,strikeRadius} from './thunderheadLayout.js';

// Paint one shared stamp at field creation. Its scalloped silhouette and light
// direction survive downsampling, including on the handset's shorter batch.
function cloudStamp(rng){
    const c=document.createElement('canvas');c.width=c.height=192;
    const g=c.getContext('2d'),image=g.createImageData(192,192);
    const noise=Float32Array.from({length:64*64},()=>rng());
    function grain(x,y){
        const i=Math.floor(x),j=Math.floor(y);
        let u=x-i,v=y-j;u*=u*(3-2*u);v*=v*(3-2*v);
        const row=(j&63)*64,next=((j+1)&63)*64,a=i&63,b=(i+1)&63;
        return (noise[row+a]*(1-u)+noise[row+b]*u)*(1-v)+(noise[next+a]*(1-u)+noise[next+b]*u)*v;
    }
    function billow(x,y){
        return grain(x,y)*.56+grain(x*2+9,y*2)*.26+grain(x*4,y*4+7)*.13+grain(x*8,y*8)*.05;
    }
    for(let y=0;y<192;y++)for(let x=0;x<192;x++){
        const u=(x-96)/92,v=(y-100)/87;
        const n=billow(x*.054,y*.054);
        const edge=1-u*u-v*v+(n-.55)*.76;
        const coverage=Math.max(0,Math.min(1,edge*4.5));
        const light=Math.max(0,Math.min(1,.37-v*.38-u*.11+
            (n-billow(x*.054-0.18,y*.054-.34))*1.6+n*.24));
        const k=(y*192+x)*4;
        image.data[k]=85+157*light;image.data[k+1]=80+140*light;
        image.data[k+2]=99+104*light;image.data[k+3]=255*coverage*coverage*(3-2*coverage);
    }
    g.putImageData(image,0,0);
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex;
}

export function createThunderhead(group,phone,sunPosition){
    const rng=seededRandom('Bellows upper atmosphere'),stamp=cloudStamp(rng);
    const geo=new T.PlaneGeometry(1,1),centres=[],corners=[],uv=[],indices=[];
    function puff(x,y,z,w,h){
        const i=centres.length/3;
        for(let k=0;k<4;k++){
            centres.push(x,y,z);corners.push(geo.attributes.position.getX(k)*w,geo.attributes.position.getY(k)*h);
            uv.push(geo.attributes.uv.getX(k),geo.attributes.uv.getY(k));
        }
        indices.push(i,i+2,i+1,i+2,i+3,i+1);
    }
    for(const [x,y,z,rx,ry,rz] of clouds){
        puff(x,y-ry*.25,z,rx*2.15,ry*2.15);
        for(let i=0;i<(phone?6:11);i++){
            const a=i*2.4,top=i%3!==0,size=.55+rng()*.22;
            puff(x+rx*Math.cos(a)*(top?.62:.35),y+ry*(top?.45+rng()*.2:-.44),
                z+rz*Math.sin(a)*.48,rx*(top?2.45:1.75)*size,ry*(top?1.12:1.62)*size);
        }
    }
    // A lower, distant second bank closes the skyline between the playable towers.
    for(let i=0;i<(phone?22:34);i++){
        const a=i*2.4,r=3200+rng()*2100;
        puff(Math.cos(a)*r,-330+rng()*130,Math.sin(a)*r,1200+rng()*1350,400+rng()*470);
    }
    geo.dispose();
    const batch=new T.BufferGeometry();
    batch.setAttribute('position',new T.Float32BufferAttribute(centres,3));
    batch.setAttribute('offset',new T.Float32BufferAttribute(corners,2));
    batch.setAttribute('uv',new T.Float32BufferAttribute(uv,2));batch.setIndex(indices);
    const material=createFlightEffectMaterial({transparent:true,depthWrite:false,uniforms:{
        stamp:{value:stamp},cells:{value:cells.map(()=>new T.Vector4())},
    },vertexShader:`attribute vec2 offset; varying vec2 vUV; varying float light,fade;
        uniform vec4 cells[3];
        void main(){vUV=uv;vec4 p=modelViewMatrix*vec4(position,1.);
        light=0.;for(int i=0;i<3;i++){light+=cells[i].w*max(0.,1.-distance(cells[i].xyz,position)/620.);}
        fade=smoothstep(0.,120.,-p.z);
        p.xy+=offset;gl_Position=projectionMatrix*p;}`,
    fragmentShader:`uniform sampler2D stamp;varying vec2 vUV;varying float light,fade;
        void main(){vec4 c=texture2D(stamp,vUV);if(c.a<.025)discard;
        gl_FragColor=vec4(c.rgb+light*vec3(.62,.54,.87),c.a*fade);
        #include <colorspace_fragment>
        }`});
    material.addEventListener('dispose',()=>stamp.dispose());
    const bank=new T.Mesh(batch,material);bank.frustumCulled=false;bank.raycast=()=>{};group.add(bank);
    const floor=new T.PlaneGeometry(17500,17500,phone?52:92,phone?52:92);
    floor.rotateX(-Math.PI/2);
    const colors=[],color=new T.Color(),shade=new T.Color(0x64596b),crest=new T.Color(0xc8ad91);
    for(let k=0;k<floor.attributes.position.count;k++){
        const x=floor.attributes.position.getX(k),z=floor.attributes.position.getZ(k);
        const drift=Math.sin(x*.0014+z*.0005)*.8+Math.sin(x*.0035-z*.001)*.32;
        const band=.5+.5*Math.sin(z*.0042+drift*2.35);
        const ripple=Math.cos(z*.009+drift+x*.0012);
        floor.attributes.position.setY(k,-330-(x*x+z*z)/45200+65*band+24*ripple);
        color.copy(shade).lerp(crest,band*.62+ripple*.08+.14);colors.push(color.r,color.g,color.b);
    }
    floor.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const deck=new T.Mesh(floor,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
    deck.raycast=()=>{};group.add(deck);
    // Warm haze toward the horizon, thinning above the cloud tops.
    const sky=new T.Mesh(new T.SphereGeometry(13000,28,16),createFlightEffectMaterial({
        side:T.BackSide,transparent:true,depthWrite:false,uniforms:{inside:{value:0},sunDir:{value:new T.Vector3(...sunPosition).sub(group.position).normalize()}},
        vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:`varying vec3 dir;uniform float inside;uniform vec3 sunDir;
        void main(){vec3 n=normalize(dir);float horizon=exp(-4.*abs(n.y+.02));float sun=max(0.,dot(n,sunDir));
        vec3 col=mix(vec3(.14,.16,.29),vec3(.69,.46,.32),horizon)+vec3(.74,.50,.23)*pow(sun,60.);
        col+=vec3(.95,.83,.62)*smoothstep(.9982,.9988,sun);
        gl_FragColor=vec4(mix(col,vec3(.3,.27,.33),inside),min(.98,.64+horizon*.30+inside*.3));
        #include <colorspace_fragment>
        }`}));
    sky.renderOrder=-5;sky.raycast=()=>{};group.add(sky);
    const veil=new T.Mesh(new T.PlaneGeometry(2,2),createFlightEffectMaterial({
        transparent:true,depthTest:false,depthWrite:false,uniforms:{alpha:{value:0},charge:{value:0}},
        vertexShader:'varying vec2 border;void main(){border=position.xy;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader:`varying vec2 border;uniform float alpha,charge;
            void main(){float glow=charge*smoothstep(.15,1.3,length(border));
            gl_FragColor=vec4(mix(vec3(.54,.51,.58),vec3(.85,.70,1.),glow),max(alpha,glow*.52));}`,
    }));
    veil.frustumCulled=false;veil.raycast=()=>{};veil.renderOrder=12;veil.visible=false;group.add(veil);
    const streamPositions=[];
    for(const [x,,z,r] of lifts)for(let k=0;k<(phone?4:7);k++)for(let j=0;j<20;j++){
        for(let end=0;end<2;end++){
            const h=(j+end)/20,a=h*4+k*2.4;
            streamPositions.push(x+r*.76*Math.cos(a),-260+h*695,z+r*.76*Math.sin(a));
        }
    }
    const lines=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(streamPositions,3));
    const drafts=new T.LineSegments(lines,new T.LineBasicMaterial({color:0xbce7df,transparent:true,opacity:.55,depthWrite:false}));
    group.add(drafts);
    const pts=[[12,345,0],[-45,210,-6],[2,156,3],[-38,74,0],[12,98,4],[-12,0,0],[36,-130,15]];
    const boltGeo=new T.BufferGeometry().setFromPoints(pts.map(p=>new T.Vector3(...p)));
    const bolts=[],warnings=[],anvils=[];
    for(const shape of cells){
        const bolt=new T.Line(boltGeo,new T.LineBasicMaterial({color:0xfff0cf}));
        const warning=new T.Sprite(new T.SpriteMaterial({map:stamp,color:0xdfb2ff,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
        const anvil=new T.Sprite(new T.SpriteMaterial({map:stamp,color:0x79738e,opacity:.46,transparent:true,depthWrite:false}));
        anvil.scale.set(shape[2]*1.05,480,1);
        bolt.visible=warning.visible=false;
        for(const mesh of [bolt,warning,anvil])mesh.raycast=()=>{};
        group.add(bolt,warning,anvil);bolts.push(bolt);warnings.push(warning);anvils.push(anvil);
    }
    const eye=new T.Vector3();
    return {updateView(camera){
        eye.copy(camera).sub(group.position);
        let charge=0;
        for(let i=0;i<warnings.length;i++){
            const light=material.uniforms.cells.value[i];
            if(light.w<=0)continue;
            const falloff=1-eye.distanceTo(warnings[i].position)/(strikeRadius*1.65);
            charge=Math.max(charge,falloff*light.w);
        }
        veil.material.uniforms.charge.value=charge;
        veil.visible=charge>0||veil.material.uniforms.alpha.value>.005;
        const distance=camera.distanceTo(group.position);
        sky.visible=distance<12000;
        drafts.visible=distance<6500;
        bank.visible=distance<32000;
    },
    setWeather(weather,density){
        const now=weather?.elapsed??0;
        for(let i=0;i<cells.length;i++){
            const cell=weather?.cells[i],bolt=bolts[i],warning=warnings[i],anvil=anvils[i];
            anvil.visible=!!cell;
            if(cell){
                anvil.position.fromArray(cell.centre);
                anvil.scale.x=cell.centre[3]*2.4;
            }
            const left=cell?cell.due-now:Infinity;
            const flash=cell && cell.flashUntil>now;
            bolt.visible=!!flash;
            warning.visible=left<=2||!!flash;
            const uniform=material.uniforms.cells.value[i];
            uniform.w=0;
            if(!warning.visible)continue;
            const power=flash?1.5:1-left*.35;
            warning.position.fromArray(cell.spot);warning.scale.setScalar(100+power*130);
            warning.material.opacity=power*(.8+.2*Math.cos(now*22));
            bolt.position.copy(warning.position);
            uniform.set(...cell.spot,power);
        }
        sky.material.uniforms.inside.value=density;veil.visible=density>.01;veil.material.uniforms.alpha.value=density*.58;
        drafts.position.y=8*Math.sin(now*2.7);
    }};
}
