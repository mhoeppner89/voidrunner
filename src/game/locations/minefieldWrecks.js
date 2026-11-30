import * as T from 'three';
import {getGraveyardGeometry,GRAVEYARD_MODEL_COLLIDERS,GRAVEYARD_MODEL_WRECKS} from '../worldData.js';
import {createGraveyardPlating} from '../graveyardArt.js';
import {seededRandom} from '../random.js';
import {fixtures} from './minefieldLayout.js';
import {createFlightEffectMaterial} from '../flightDepth.js';
import {surfaceBatch} from './minefieldPaint.js';

// The three pickets are dressed on their existing flight solids. The bridge
// on Nine and the open break before each drive keep their surveyed locations.
export function dressWardline(group,clock,phone){
    const plating=createGraveyardPlating(),batch=surfaceBatch(),rng=seededRandom('wardline hulks');
    const steel=0x6a7372,blue=0x515f66,bone=0xa9a499,soot=0x363837,oxide=0x826455;
    function put(g,tint,x,y,z,rx=0,ry=0,rz=0){
        g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);batch.add(g,tint,'plate');
    }
    function box(x,y,z,w,h,d,tint,rx=0,ry=0,rz=0){
        put(new T.BoxGeometry(w,h,d),tint,x,y,z,rx,ry,rz);
    }
    // Mourning Line already ships the torn hull, engine and command meshes
    // in its field profiles. Bake those sections into the local static draw.
    const sections=new Map();
    function wreckSection(id,name){
        const key=id+name;
        if(!sections.has(key)){
            const config=GRAVEYARD_MODEL_WRECKS.find(w=>w.id===id);
            const c=GRAVEYARD_MODEL_COLLIDERS.find(o=>o.modelWreckId===id && o.sectionName===name);
            const g=new T.BufferGeometry();
            g.setAttribute('position',new T.Float32BufferAttribute(c.meshVerts,3));
            g.setIndex(new T.BufferAttribute(c.meshIndices instanceof Uint32Array?c.meshIndices:new Uint32Array(c.meshIndices),1));
            const unpose=new T.Quaternion().setFromEuler(new T.Euler(...config.rotation)).invert();
            g.applyQuaternion(unpose.multiply(new T.Quaternion().fromArray(c.quaternion))).rotateY(-Math.PI/2);
            g.computeVertexNormals();sections.set(key,g);
        }
        return sections.get(key);
    }
    function kit(kind,x,y,z,w,h,d,tint,rx=0,ry=0,rz=0){
        const g=(typeof kind==='string'?getGraveyardGeometry(kind):kind).clone();
        g.center();const size=g.boundingBox.getSize(new T.Vector3());
        g.scale(w/size.x,h/size.y,d/size.z);put(g,tint,x,y,z,rx,ry,rz);
    }
    function strut(ax,ay,az,bx,by,bz,width,tint){
        const v=new T.Vector3(bx-ax,by-ay,bz-az),g=new T.CylinderGeometry(width,width,v.length(),4);
        g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()));
        put(g,tint,(ax+bx)/2,(ay+by)/2,(az+bz)/2);
    }
    for(let n=0;n<3;n++){
        const f=fixtures[n*8], [x,y,z]=f.local,side=n===1?-1:1;
        const source='concord-frigate-alpha-wreck';
        kit(wreckSection(source,'Frigate wreck forward section'),x,y,z,49,32,175,n===1?0x747565:blue);
        kit(wreckSection(source,'Frigate wreck command tower'),x,y+21,z-12,31,16,68,bone);
        kit('bridge',x,y+34,z-28,14,16,26,steel,0,Math.PI);
        kit(wreckSection(source,'Frigate wreck ejected structure 1'),x+side*35,y-3,z+46,27,17,68,oxide,.04,.05*side,-.06);
        for(let louvre=0;louvre<5;louvre++){
            box(x+side*44,y+2,z+24+6*louvre,5,1.3,3.8,soot,0,.07,side*.4);
        }
        kit('bridge',x-side*30,y,z-52,16,14,43,steel,-.06,-.07*side);
        // Missing side panels expose the longitudinal rail, ribs and cables.
        for(const sign of [-1,1]){
            strut(x+sign*21,y-6,z-55,x+sign*23,y-6,z+83,1.4,soot);
            for(let i=0;i<8;i++){
                const along=-54+i*18;
                if((i+n+(sign>0?1:0))%5!==2){
                    kit('panel',x+sign*(18+Math.min(i,3)),y+5,z+along,17,2,16,
                        i>5?soot:i%3===0?bone:steel,0,0,sign*-1.12);
                }
                strut(x+sign*19,y+11,z+along-5,x+sign*24,y-10,z+along+3,1.15,i>4?oxide:blue);
            }
            box(x+sign*10,y+16,z+12,3,2,36,bone);
            for(let i=0;i<4;i++)box(x+sign*13,y+24,z-28+i*8,2,3.8,5.5,0x26373c);
        }
        // Charred, uneven frames stop at the torn aft face.
        for(let i=0;i<7;i++){
            const xx=x-17+i*5.7,tip=83+rng()*14;
            strut(xx,y-8,z+69,xx+(rng()-.5)*8,y+5-rng()*17,z+tip,1.1,oxide);
        }
        // A charred bulkhead, three dark pressure tubes and crooked cross
        // braces face the detached engine cradle across the open break.
        box(x,y,z+86,36,21,1.3,0x262b2c);
        for(let bay=0;bay<3;bay++){
            const cx=x-11+bay*11;
            kit('engine',cx,y,z+88,8,3,8,0x676056,Math.PI/2);
            strut(cx-4,y-8,z+89,cx+4,y+8,z+89,.5,oxide);
        }
        for(const sign of [-1,1]){
            strut(x+sign*20,y+11,z+73,x+sign*17,y+14,z+92,1,steel);
            for(let bay=0;bay<3;bay++){
                const along=-10+bay*19;
                box(x+sign*16,y+17,z+along,2.4,1.4,17,0x3d4441);
            }
        }
        const lean=n===1?-1:1;
        strut(x,y+30,z+8,x+lean*2,y+48,z+13,1.25,steel);
        strut(x+lean*2,y+48,z+13,x+lean*13,y+50,z+20,.82,oxide);
        strut(x-7,y+44,z+13,x+8,y+43,z+13,.7,bone);
        kit(wreckSection(source,'Frigate wreck engine section'),x,y-6,z+151,56,41,58,steel,.07,.07*side);
        for(const sign of [-1,1]){
            kit('engine',x+sign*16,y-8,z+181,17,23,17,oxide,Math.PI/2,.10*sign);
            for(let j=0;j<4;j++)box(x+sign*21,y+6,z+130+j*8,8,2.4,3.2,steel,0,0,sign*.38);
        }
    }

    // Survey heads sit inside the lamp solid. Guard hoops and a ballast keel
    // distinguish the green heads from the old, dark military warning buoys.
    const markers=fixtures.filter(f=>f.lit);
    for(const f of markers){
        const [x,y,z]=f.local;
        put(new T.CylinderGeometry(3.9,2,6,6),steel,x,y-5.2,z);
        put(new T.CylinderGeometry(3.25,1.3,4,6),0x897e62,x,y-9.9,z);
        put(new T.CylinderGeometry(3.2,4.4,1.2,8),bone,x,y+1.6,z);
        for(const sign of [-1,1]){
            box(x+sign*3.15,y-.2,z,.65,4.8,1.2,blue);
            strut(x+sign*3.4,y-4,z,x+sign*4.25,y+2,z,.25,steel);
        }
        put(new T.CylinderGeometry(3.55,3.55,.33,8),steel,x,y-.5,z);
        box(x,y-6,z+3.3,2.5,2.2,.7,bone);
        box(x+.4,y-6,z+3.75,.65,1.6,.18,0x354c49);
        strut(x,y-11,z,x+.65,y-16,z,.42,steel);
    }
    for(const f of fixtures.slice(-8))box(...f.local,...f.size,0x5e584b);

    for(let i=0;i<(phone?30:62);i++){
        const x=(rng()<.5?-1:1)*(380+rng()*1040),y=(rng()-.5)*870,z=(rng()-.5)*3280;
        if(i%3===0)kit('panel',x,y,z,3+rng()*7,.7,5+rng()*9,steel,rng()*3,rng()*3);
        else if(i%3===1){
            box(x,y,z,1.3,1.1,8+rng()*10,oxide,rng()*3,rng()*3);
        }else put(new T.CylinderGeometry(.8,1.3,4,5),0x776a51,x,y,z,rng()*3,rng()*3);
    }
    // A gutted carrier and a broken battle line ship below the far belt.
    // These are background silhouettes beyond the field's navigable extent.
    kit(wreckSection('concord-carrier-wreck','Carrier wreck flight deck'),-1990,335,-5190,280,98,610,0x55595b,.28,-.85,.30);
    kit('bridge',-2010,405,-5230,72,60,184,0x62615b,.28,-.85,.30);
    kit('carrierHull',-2320,316,-4940,230,78,180,0x484d50,.52,-.96,.21);
    for(let j=0;j<5;j++)box(-2190+j*30,350+j*2,-5100-j*25,58,12,16,0x62645f,.23,-.88,.23);
    kit(wreckSection('concord-battleship-wreck','Battleship wreck midsection'),2690,-465,-5650,230,122,545,0x5f5e54,-.22,.96,-.41);
    kit('bridge',2760,-397,-5610,90,90,156,0x535751,-.22,.96,-.41);
    kit('engine',2430,-510,-5855,130,165,130,0x484c4b,1.47,.85,.14);

    for(const g of sections.values())g.dispose();
    const skin=new T.MeshStandardMaterial({map:plating,vertexColors:true,metalness:.18,roughness:.89});
    skin.onBeforeCompile=shader=>{
        shader.vertexShader='varying vec3 wardHull;\n'+shader.vertexShader.replace('#include <begin_vertex>',
            `#include <begin_vertex>
            vec3 centre=position.x>0.?vec3(455.,56.,-545.):(position.z>0.?vec3(-440.,-35.,860.):vec3(-850.,105.,-1190.));
            wardHull=position-centre;`);
        shader.fragmentShader='varying vec3 wardHull;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
            if(abs(wardHull.x)<57. && abs(wardHull.y)<53. && abs(wardHull.z-45.)<159.){
                float grain=texture2D(map,wardHull.xz*.011+wardHull.y*.008).a;
                float aft=1.-smoothstep(8.,34.,abs(wardHull.z-84.)+grain*9.);
                float breach=1.-smoothstep(.15,1.,length((wardHull-vec3(18.,12.,16.))*vec3(.047,.075,.028))+.27*grain);
                float damage=max(aft,breach);
                float paint=1.-smoothstep(2.4,3.4,abs(wardHull.z+36.+wardHull.y*.28));
                diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.18,.085)*(.6+grain),paint*.72);
                diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.094,.063,.045),damage*.7);
                diffuseColor.rgb*=1.-damage*damage*.85;
            }`);
    };
    group.add(new T.Mesh(batch.geometry(),skin));
    addHullNumbers(group);
    // One small lens per buoy and a single failing lamp on the recorder bridge.
    const lens=new T.InstancedMesh(new T.CylinderGeometry(3.05,3.5,2.8,8),
        new T.MeshBasicMaterial({color:0xffffff}),markers.length+1),pose=new T.Object3D();
    lens.material.onBeforeCompile=shader=>{
        shader.uniforms.wardTime=clock;
        shader.vertexShader='uniform float wardTime; varying float pulse;\n'+shader.vertexShader.replace('#include <begin_vertex>',
            `#include <begin_vertex>
            float t=wardTime+float(gl_InstanceID)*.29;
            pulse=gl_InstanceID==${markers.length}?(.14+.86*step(.22,sin(t*4.1)+.46*sin(t*24.))):(.74+.26*sin(t*1.6));`);
        shader.fragmentShader='varying float pulse;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=pulse;');
    };
    for(let i=0;i<lens.count;i++){
        const emergency=i===markers.length;
        pose.position.fromArray(emergency?[462,88,-565]:markers[i].local);
        pose.scale.setScalar(emergency?.53:1);pose.updateMatrix();
        lens.setMatrixAt(i,pose.matrix);lens.setColorAt(i,new T.Color(emergency?0xe29253:0x9ec9a6));
    }
    group.add(lens);
    // A soft optical glint keeps both shoulders visible down the lane. Close
    // up, the glass and its protective cage supply the whole signal.
    const head=new T.BufferGeometry();
    head.setAttribute('position',new T.Float32BufferAttribute(markers.flatMap(f=>f.local),3));
    const glints=new T.Points(head,createFlightEffectMaterial({uniforms:{time:clock},transparent:true,
        depthWrite:false,blending:T.AdditiveBlending,
        vertexShader:`uniform float time;varying float strength;void main(){
            vec4 p=modelViewMatrix*vec4(position,1.);float d=length(p.xyz);
            strength=smoothstep(50.,110.,d)*(1.-smoothstep(1100.,2150.,d))*(.78+.22*sin(time*1.6+float(gl_VertexID)*.29));
            gl_Position=projectionMatrix*p;gl_PointSize=clamp(1700./max(1.,d),3.7,8.);
        }`,fragmentShader:`varying float strength;void main(){
            float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;
            float core=exp(-d*d*5.);gl_FragColor=vec4(.26,.65,.38,core*strength*.85);
        }`}));
    glints.raycast=()=>undefined;group.add(glints);
    addDust(group,rng,phone);
}

function addHullNumbers(group){
    const c=document.createElement('canvas');c.width=256;c.height=192;
    const g=c.getContext('2d'),rng=seededRandom('picket serials');
    for(let i=0;i<3;i++){
        const y=i*64;
        g.fillStyle='#babcb0';g.font='bold 34px monospace';g.fillText(['P–09','P–14','P–03'][i],8,y+39);
        g.font='bold 12px monospace';g.fillText(i===1?'LEAGUE  /  PATROL':'CONCORD  /  PICKET',8,y+55);
        for(let j=0;j<175;j++)g.clearRect(rng()*160,y+rng()*64,1+rng()*5,1+rng()*1.5);
    }
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
    const marks=surfaceBatch();
    for(let i=0;i<3;i++){
        const [x,y,z]=fixtures[i*8+1].local;
        for(const side of [-1,1]){
            const plane=new T.PlaneGeometry(38,9);
            const uv=plane.attributes.uv;
            for(let k=0;k<uv.count;k++)uv.setY(k,(2-i+uv.getY(k))/3);
            marks.add(plane.rotateY(side*Math.PI/2).translate(x+side*15.65,y+1,z-2),0xffffff);
        }
    }
    group.add(new T.Mesh(marks.geometry(),new T.MeshBasicMaterial({map,transparent:true,opacity:.66,depthWrite:false})));
}

function addDust(group,rng,phone){
    const canvas=document.createElement('canvas');canvas.width=192;canvas.height=96;
    const c=canvas.getContext('2d');
    for(let i=0;i<95;i++){
        const x=22+rng()*148,y=36+rng()*24+9*Math.sin(x*.038),r=6+rng()*19;
        const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(161,151,121,.12)');g.addColorStop(1,'rgba(115,119,124,0)');
        c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
    }
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    const material=new T.MeshBasicMaterial({map,transparent:true,opacity:.043,depthWrite:false,side:T.DoubleSide});
    const cloud=new T.InstancedMesh(new T.PlaneGeometry(1,1),material,phone?4:8),pose=new T.Object3D();
    for(let i=0;i<cloud.count;i++){
        pose.position.set((i%2?1:-1)*(330+rng()*1060),(rng()-.5)*620,-1650+rng()*2200);
        pose.scale.set(800+rng()*1000,100+rng()*160,1);pose.rotation.set(.1,.55*(rng()-.5),.26*(rng()-.5));
        pose.updateMatrix();cloud.setMatrixAt(i,pose.matrix);
    }
    cloud.renderOrder=-2;group.add(cloud);
}
