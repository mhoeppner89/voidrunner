// Daylight for Azure Reach: a shadowed afternoon sun, the ringed sky and the
// tide under the platforms. The room surfaces keep the shared painterly shader.
import * as T from 'three';

const swap=(source,from,to)=>{
    if(typeof from==='string'?!source.includes(from):!from.test(source))throw new Error('Azure daylight no longer matches the room shader');
    return source.replace(from,()=>to);
};
const SUNLIGHT=`
uniform sampler2D tSunMap;uniform mat4 uSunMat;uniform vec4 uDay;uniform vec3 uDayC;uniform float uTexel,uShade;
float sunlit(vec3 p,vec3 n){
    vec3 s=(uSunMat*vec4(p+n*.09,1.)).xyz;
    if(s.x<.002||s.y<.002||s.x>.998||s.y>.998||s.z>1.)return 1.;
    float j=6.283*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))),lit=0.;
    vec2 a=vec2(cos(j),sin(j))*uTexel,b=vec2(-a.y,a.x);
    lit+=step(s.z,texture(tSunMap,s.xy+a*.6).r+.0012);lit+=step(s.z,texture(tSunMap,s.xy-a*1.3).r+.0012);
    lit+=step(s.z,texture(tSunMap,s.xy+b).r+.0012);lit+=step(s.z,texture(tSunMap,s.xy-b*1.6).r+.0012);
    return lit*.25;
}
vec3 lin(vec3 c)`;
function sunlight(material){
    let v=material.vertexShader,f=material.fragmentShader;
    v=swap(v,'void main(){','uniform float uTime;\nvoid main(){');
    v=swap(v,'vec4 w=modelMatrix*vec4(p,1.);',`#ifdef SWAY
    // Leaves and cloth carry their freedom to move in the animation channel.
    float loose=aM.y*.012;vec2 gust=vec2(sin(uTime*1.1+p.x*.55+p.z*.3),sin(uTime*1.7+p.z*.8+p.y));
    p.x+=loose*(gust.x+.45*gust.y);p.z+=loose*.6*gust.y;p.y-=loose*.25*abs(gust.x);
    #endif
    vec4 w=modelMatrix*vec4(p,1.);`);
    f=swap(f,'vec3 lin(vec3 c)',SUNLIGHT);
    f=swap(f,/vec3 sl=normalize[^\n]*\n/,`vec3 od=max(max(uLo-vP,vP-uLo-1./uInv),0.);
        if(od.x+od.y+od.z>.5){W=vec4(0.);C=vec4(0.,uShade*.55,uShade*.2,uShade);}
        float dayOn=uDay.w*sunlit(vP,N),lampOn=length(W.xyz)+W.a;
        vec3 warmC=mix(uWarm,uDayC,dayOn/(dayOn+lampOn+.001));
        W.xyz+=uDay.xyz*dayOn;W.a+=.10*dayOn;
`);
    const at=f.indexOf('vec3 warmC='),end=f.indexOf('// Light hanging in the air');
    if(at<0||end<at)throw new Error('Azure daylight no longer matches the room shader');
    const head=at+f.slice(at).indexOf('\n');
    f=f.slice(0,head)+f.slice(head,end).replaceAll('uWarm','warmC')+f.slice(end);
    f=swap(f,'else c*=mix(.26,1.35,smoothstep(.018,.36,key));','else c*=mix(.5,1.16,smoothstep(.012,.3,key));');
    material.vertexShader=v;material.fragmentShader=f;return material;
}

const SKY=`
uniform sampler2D tGrit;uniform vec3 uSun,uDayC,uRing;uniform float uTime,uLite;
float mist(vec2 p){return texture2D(tGrit,p).r;}
vec3 azureSky(vec3 d,float full){
    float h=max(d.y,0.),s=max(dot(d,uSun),0.);
    vec3 horizon=vec3(.44,.71,.79);
    vec3 c=mix(horizon,vec3(.060,.275,.58),smoothstep(0.,.18,h));c=mix(c,vec3(.013,.092,.35),smoothstep(.12,.62,h));
    c+=uDayC*(pow(s,5.)*.13+pow(s,48.)*.34);
    // Azure's flight ring profile: faint C ring, bright B ring, dark Cassini
    // division, A ring with Encke gap, and fine ice ringlets across 1.3..2.74 R.
    float dn=dot(d,uRing),t=-uRing.y/dn;
    if(t>0.){
        float k=(length(vec3(0.,1.,0.)+d*t)-1.3)/1.44;
        if(k>0.&&k<1.){
            float cRing=.28*smoothstep(0.,.035,k)*(1.-smoothstep(.085,.10,k));
            float bRing=.94*smoothstep(.095,.12,k)*(1.-smoothstep(.432,.448,k));
            float aRing=.70*smoothstep(.482,.50,k)*(1.-smoothstep(.79,.83,k));
            float fEdge=.22*smoothstep(.82,.85,k)*(1.-smoothstep(.90,.96,k));
            float encke=1.-.85*smoothstep(.016,.004,abs(k-.725));
            float fine=texture2D(tGrit,vec2(.31,k*1.35)).g,wide=texture2D(tGrit,vec2(.77,k*.31)).g;
            float macro=(cRing+bRing+aRing*encke+fEdge)*(.58+.52*smoothstep(.24,.72,fine)*(.45+.55*wide));
            vec3 ice=mix(vec3(.76,.88,.95),vec3(.98,.95,.88),.24+.34*s);
            c=mix(c,ice,clamp(macro*.46,0.,.62)*smoothstep(-.005,.14,d.y));
        }
    }
    if(full>.5)c+=uDayC*smoothstep(.99945,.9998,s)*14.;
    if(h<.46){
        // Maritime cumulus stacked along the horizon with sweeping high cirrus.
        float u=atan(d.x,-d.z)*.42+uTime*.00045;vec2 q=vec2(u,d.y*.62);
        float bank=texture2D(tGrit,vec2(u*.61+.13,.27)).a,top=.014+.225*smoothstep(.40,.68,bank);
        float f=mist(q*1.15)*.46+mist(q*2.9+.37)*.32+mist(q*7.3)*.22;
        float body=(f-.5)*.34+(top-d.y)*(d.y<top?.55:1.5);
        float dens=smoothstep(.0,.034,body)*smoothstep(-.005,.02,d.y);
        if(dens>0.){
            vec2 o=q+vec2(sign(dot(uSun.xz,vec2(-d.z,d.x)))*.011,.013);
            float g=mist(o*1.15)*.46+mist(o*2.9+.37)*.32+(full>.5?mist(o*7.3):.5)*.22;
            float lit=clamp(.52+(f-g)*4.6+(d.y-top*.45)*2.2,0.,1.);
            vec3 cloud=mix(vec3(.36,.54,.69),vec3(1.06,1.01,.93),lit*lit*(3.-2.*lit));
            c=mix(c,mix(cloud,horizon,smoothstep(.085,.0,d.y)*.62),dens*.94);
        }
        float wisp=smoothstep(.50,.74,mist(vec2(u*.46+.4+d.y*.4,d.y*2.4))*.6+mist(vec2(u*2.2,d.y*6.8))*.4);
        c=mix(c,vec3(.86,.93,.96),wisp*.34*smoothstep(.09,.28,d.y)*(1.-smoothstep(.34,.46,d.y)));
    }
    return c;
}
vec4 radiance(vec3 c){c=max(c,vec3(0.));return uLite>.5?vec4(sqrt(min(c,vec3(4.))*.25),1.):vec4(c,1.);}`;

// Farm rows: [x,z,half width,half length,yaw]. Foam: [x,z,radius].
const slots=(list,n)=>Array.from({length:n},(_,i)=>{const [x=0,y=0,z=0,w=0]=list[i]??[];return new T.Vector4(x,y,z,w);});
export class Day {
    constructor(look,{sun=[.72,.47,-.36],colour=[1,.86,.64],power=1.65,sky=.5,ring=[-.30,.74,.60],size=1536}={}){
        this.look=look;this.materials=[];
        const s=look.lowPower?1024:size,u=look.uniforms;
        this.dir=new T.Vector3(...sun).normalize();
        this.target=new T.WebGLRenderTarget(s,s,{depthBuffer:true,stencilBuffer:false});
        this.target.texture.generateMipmaps=false;
        this.target.depthTexture=new T.DepthTexture(s,s,T.UnsignedIntType);
        this.target.depthTexture.minFilter=this.target.depthTexture.magFilter=T.NearestFilter;
        Object.assign(u,{tSunMap:{value:this.target.depthTexture},uSunMat:{value:new T.Matrix4()},uDay:{value:new T.Vector4(this.dir.x,this.dir.y,this.dir.z,power)},
            uDayC:{value:new T.Color().setRGB(...colour)},uTexel:{value:1.25/s},uShade:{value:sky},uRing:{value:new T.Vector3(...ring).normalize()}});
        Object.assign(look.surface.uniforms,u);u.uSun.value.copy(this.dir);
        sunlight(look.surface);
        const make=look.material.bind(look);look.material=(...a)=>sunlight(make(...a));
        // The two faces of a frond share every vertex. Flip its normal
        // in the fragment shader instead of duplicating the whole grove.
        this.leaves=look.material({SWAY:1});
        this.leaves.side=T.DoubleSide;
        this.leaves.fragmentShader=swap(this.leaves.fragmentShader,'vec3 N=normalize(vN);',
            'vec3 N=normalize(vN)*(gl_FrontFacing?1.:-1.);');
        this.stage=new T.Scene();this.camera=new T.OrthographicCamera();
        this.ink=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide});
        this.linked=[];this.dirty=true;
    }
    // The port only needs one sun pass per visit. Keep the ship out of
    // that pass so a launch only redraws the silhouette on the apron.
    cast(mesh){
        const copy=new T.Mesh(mesh.geometry,this.ink),count=mesh.geometry.index?.count??mesh.geometry.attributes.position.count;
        copy.frustumCulled=false;copy.matrixAutoUpdate=false;
        // Room visibility packs view-specific indices behind the original list.
        copy.onBeforeRender=()=>mesh.geometry.setDrawRange(0,count);
        this.stage.add(copy);this.linked.push([copy,mesh]);
    }
    castHull(ship,floor,x,z){
        const scene=new T.Scene(),camera=new T.OrthographicCamera(-12,12,12,-12,.1,100);
        camera.position.set(x,0,z).addScaledVector(this.dir,50);
        camera.lookAt(x,0,z);camera.updateMatrixWorld();
        const projection=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
        const size=this.look.lowPower?256:512;
        const target=new T.WebGLRenderTarget(size,size,{depthBuffer:false});
        scene.background=new T.Color(0);
        const ink=new T.MeshBasicMaterial({side:T.DoubleSide}),parts=[];
        ship.traverse(o=>{
            if(!o.isMesh||o.isSkinnedMesh||o.isInstancedMesh)return;
            const copy=new T.Mesh(o.geometry,ink);
            copy.matrixAutoUpdate=false;scene.add(copy);parts.push([copy,o]);
        });
        this.hull={scene,camera,parts,ink,target,dirty:true};
        const material=floor.material;
        material.uniforms.tHull={value:target.texture};
        material.uniforms.uHull={value:projection};
        material.fragmentShader=swap(material.fragmentShader,'void main(){',
            'uniform sampler2D tHull;uniform mat4 uHull;\nvoid main(){');
        material.fragmentShader=swap(material.fragmentShader,'float dayOn=uDay.w*sunlit(vP,N)',`
            vec2 uvHull=(uHull*vec4(vP,1.)).xy;
            float cover=texture(tHull,uvHull*.5+.5).r*(1.-smoothstep(.88,1.,max(abs(uvHull.x),abs(uvHull.y))));
            float dayOn=uDay.w*sunlit(vP,N)*(1.-cover)`);
    }
    cover(scene,[x,y,z],half,depth=140){
        const c=this.camera;c.left=c.bottom=-half;c.right=c.top=half;c.near=1;c.far=depth;
        c.position.set(x,y,z).addScaledVector(this.dir,depth*.55);c.lookAt(x,y,z);c.updateProjectionMatrix();c.updateMatrixWorld();
        this.look.uniforms.uSunMat.value.makeTranslation(.5,.5,.5).scale(new T.Vector3(.5,.5,.5)).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
        const mirror=scene.onBeforeRender;
        scene.onBeforeRender=(renderer,stage,camera,...rest)=>{this.refresh(renderer);mirror.call(scene,renderer,stage,camera,...rest);};
    }
    refresh(renderer){
        const h=this.hull,context=renderer.getContext();
        const bake=this.dirty||this.seen!==context||!renderer.properties.get(this.target).__webglFramebuffer;
        if(!bake&&!h?.dirty)return;
        this.dirty=false;this.seen=context;
        const active=renderer.getRenderTarget(),auto=renderer.autoClear,shadows=renderer.shadowMap.autoUpdate;
        const draw=(pairs,target,scene,camera)=>{
            for(const [copy,mesh] of pairs){
                let shown=mesh.visible;
                mesh.traverseAncestors(o=>{shown&&=o.visible;});
                copy.visible=shown;copy.matrix.copy(mesh.matrixWorld);copy.matrixWorldNeedsUpdate=true;
            }
            renderer.setRenderTarget(target);renderer.render(scene,camera);
        };
        renderer.autoClear=true;renderer.shadowMap.autoUpdate=false;
        try{
            if(bake)draw(this.linked,this.target,this.stage,this.camera);
            if(h){h.dirty=false;draw(h.parts,h.target,h.scene,h.camera);}
        }finally{renderer.setRenderTarget(active);renderer.autoClear=auto;renderer.shadowMap.autoUpdate=shadows;}
    }
    own(options){const m=new T.ShaderMaterial({uniforms:{...this.look.uniforms,...options.uniforms},...options.settings,vertexShader:options.vertexShader,fragmentShader:options.fragmentShader});this.look.materials.push(m);return m;}
    horizon(scene,{level=-7,farms=[],foam=[],lagoon=[0,-20,90]}={}){
        const sky=new T.Mesh(new T.SphereGeometry(900,24,14),this.own({settings:{side:T.BackSide,depthWrite:false},
            vertexShader:'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);gl_Position=p.xyww;}',
            fragmentShader:'varying vec3 vD;'+SKY+'void main(){gl_FragColor=radiance(azureSky(normalize(vD),1.)*1.02);}'}));
        sky.name='azure-sky';sky.frustumCulled=false;sky.renderOrder=5;scene.add(sky);
        const plane=new T.PlaneGeometry(9000,9000);plane.rotateX(-Math.PI/2);
        // Keep sea depthWrite off so pixelResolve leaves the distant horizon
        // un-inked while foreground pilings, hulls and islands stay crisp.
        const sea=new T.Mesh(plane,this.own({settings:{depthWrite:false},uniforms:{uFarm:{value:slots(farms,4)},uTurn:{value:Array.from({length:4},(_,i)=>farms[i]?.[4]??0)},uFoam:{value:slots(foam,8)},uLagoon:{value:new T.Vector3(...lagoon)}},
            vertexShader:'varying vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
            fragmentShader:`varying vec3 vP;uniform vec4 uFarm[4],uFoam[8];uniform float uTurn[4];uniform vec3 uLagoon;${SKY}
            void main(){
                vec3 V=vP-cameraPosition;float D=length(V);V/=D;vec2 p=vP.xz;float near=1./(1.+D*.011);
                vec4 a=texture2D(tGrit,p*.021+uTime*vec2(.0051,.0032)),b=texture2D(tGrit,p*.067+a.r*.06-uTime*vec2(.0083,-.0061)),e=texture2D(tGrit,p*.19+b.r*.08+uTime*vec2(.017,.011));
                float swell=a.r*.45+b.r*.35+e.r*.2;
                vec2 g=vec2(a.r-a.a+b.r-b.a,b.r-a.r+e.r-e.a)*(.30+.5*near)+vec2(e.r-.5,b.a-.5)*.45*near;
                vec3 N=normalize(vec3(g.x*.42,1.,g.y*.42));
                float F=.025+.975*pow(1.-max(dot(N,-V),0.),5.);F=min(F,.56);
                vec3 R=reflect(V,N);R.y=abs(R.y)+.03;
                float shoal=smoothstep(uLagoon.z,uLagoon.z*.12,length(p-uLagoon.xy)+60.*(a.a-.5));
                vec3 body=mix(vec3(.009,.122,.275),vec3(.016,.37,.42),clamp(shoal+.32*(swell-.5),0.,1.));
                body+=vec3(.028,.16,.15)*smoothstep(.50,.72,swell)*(.4+shoal);
                body*=.82+.36*smoothstep(.35,.65,b.r);
                float froth=0.;
                for(int i=0;i<4;i++){
                    vec2 half2=uFarm[i].zw;if(half2.x<=0.)continue;
                    vec2 q=p-uFarm[i].xy;float c=cos(uTurn[i]),s=sin(uTurn[i]);q=vec2(q.x*c-q.y*s,q.x*s+q.y*c);
                    vec2 k=half2-abs(q);if(min(k.x,k.y)<0.)continue;
                    float row=abs(fract(q.x/3.2+(b.r-.5)*.10)-.5),plant=smoothstep(.40,.16,row+(e.r-.5)*.38);
                    body=mix(body,mix(vec3(.05,.12,.025),vec3(.21,.30,.05),e.r),plant*.86);F*=1.-plant*.55;
                    vec2 buoy=vec2((fract(q.x/3.2+.5)-.5)*3.2,(fract(q.y/5.)-.5)*5.);
                    body+=vec3(1.3,.62,.16)*smoothstep(.46,.28,length(buoy))*step(D,260.);
                    froth+=.35*smoothstep(.5,.0,min(k.x,k.y));
                }
                for(int i=0;i<8;i++){
                    if(uFoam[i].z<=0.)continue;float r=length(p-uFoam[i].xy)-uFoam[i].z;
                    froth+=smoothstep(1.7,0.,r)*smoothstep(.34,.6,e.r+.16*sin(uTime*1.1+r*3.1+b.r*7.));
                }
                froth+=smoothstep(.69,.80,swell+.10*e.g)*near*.7;
                vec3 c=mix(body,azureSky(R,0.),F);
                float s=max(dot(R,uSun),0.);c+=uDayC*(pow(s,260.)*9.+pow(s,28.)*.34)*(.35+1.3*step(.53,e.r));
                c=mix(c,vec3(.82,.92,.90),clamp(froth,0.,1.)*.8);
                c=mix(c,vec3(.44,.71,.79)*1.02,1.-exp(-D*.00105));
                gl_FragColor=radiance(c);
            }`}));
        sea.name='azure-sea';sea.position.y=level;sea.frustumCulled=false;sea.renderOrder=6;scene.add(sea);
        return {sky,sea};
    }
    // Clear panes: reflections and salt streaks over whatever is behind them.
    panes(build,scene,tint=[.30,.62,.62]){
        const mesh=build.mesh(this.own({uniforms:{uGlass:{value:new T.Color().setRGB(...tint)}},settings:{transparent:true,depthWrite:false,side:T.DoubleSide},
            vertexShader:'attribute vec3 aUv;varying vec3 vP,vN,vU;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;vU=aUv;gl_Position=projectionMatrix*viewMatrix*w;}',
            fragmentShader:`varying vec3 vP,vN,vU;uniform vec3 uGlass;${SKY}
            void main(){vec3 V=normalize(vP-cameraPosition),N=normalize(vN);if(dot(N,V)>0.)N=-N;
                float f=pow(1.-max(0.,dot(N,-V)),4.),salt=smoothstep(.48,.78,texture2D(tGrit,vU.xy*.23+vU.z).a)*texture2D(tGrit,vU.xy*vec2(.9,.16)+vU.z).g;
                vec3 R=reflect(V,N);R.y=abs(R.y);float s=max(dot(R,uSun),0.);
                vec3 c=uGlass*.55+azureSky(R,0.)*(.2+f)+uDayC*pow(s,180.)*5.;float a=.085+.62*f+.24*salt+.7*pow(s,180.);
                if(uLite>.5){gl_FragColor=vec4(sqrt(min(c,vec3(4.))*.25),a*.6);return;}gl_FragColor=vec4(c,min(.8,a));}`}),scene);
        mesh.name='azure-glass';mesh.renderOrder=12;return mesh;
    }
    // The player's hull and the traffic use their authored flight materials.
    lampShips(scene,key=3.4){
        const sun=new T.DirectionalLight(0xffe3b4,key),rim=new T.DirectionalLight(0x9fe2f2,1.1);
        sun.position.copy(this.dir).multiplyScalar(40);rim.position.set(-this.dir.x*20,7,14);
        scene.add(sun,rim,new T.HemisphereLight(0xb5dcf2,0x35767c,1.9));
        const W=64,H=32,px=new Uint8Array(W*H*4);
        for(let y=0;y<H;y++)for(let x=0;x<W;x++){
            const e=y/H*2-1,o=(x+y*W)*4,c=e<0?[20+30*(1+e),92+50*(1+e),104+44*(1+e)]:[172-150*e**.6,206-122*e**.6,222-60*e**.6];
            c.forEach((v,i)=>{px[o+i]=v;});px[o+3]=255;
        }
        const env=new T.DataTexture(px,W,H);env.mapping=T.EquirectangularReflectionMapping;env.colorSpace=T.SRGBColorSpace;env.magFilter=T.LinearFilter;env.needsUpdate=true;
        scene.environment=env;scene.environmentIntensity=.75;this.env=env;this.scene=scene;
    }
    dispose(){this.hull?.target.dispose();this.hull?.ink.dispose();this.target.depthTexture.dispose();this.target.dispose();this.ink.dispose();this.env?.dispose();if(this.scene)this.scene.environment=null;}
}
