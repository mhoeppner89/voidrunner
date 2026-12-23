import * as T from 'three';
import {MineKit,paint as P} from './crucibleKit.js';
import {machinery,heads,DRILL,drillPose} from './crucibleLayout.js';
import {seededRandom} from '../random.js';

const rngFor=name=>seededRandom('coppercut:works:'+name);
function assembly(root,p){const g=new T.Group();g.position.fromArray(p);root.add(g);return g;}
function crusher(root,metal,sampler,fixed){
    const mount=assembly(root,machinery[0].position),k=new MineKit(mount,metal),rng=rngFor('crusher');
    // A hot spindle behind staggered banks of replaceable cutting teeth.
    k.cylinder([0,0,0],[129,117,129],P.shadow);
    for(const sign of [-1,1]){
        k.cylinder([0,sign*50,0],[146,17,146],P.iron);
        k.band([0,sign*44,0],[148,3,148],P.amber,true);
        k.cylinder([0,sign*60,0],[132,5,132],P.steel);
        k.cylinder([0,sign*62,0],[102,3,102],P.shadow);
    }
    k.cylinder([0,64,0],[63,2,63],P.rust);
    k.cylinder([0,65,0],[49,1,49],P.iron);
    k.cylinder([0,65.6,0],[27,1,27],P.shadow);
    for(const y of [-12,12])k.band([0,y,0],[132,4,132],0xff6420,true);
    for(let i=0;i<24;i++){
        const a=i*Math.PI/12,s=Math.sin(a),c=Math.cos(a);
        k.box([s*69,53,c*69],[12,17,14],i%3?P.steel:P.ochre,[0,a,.13],false,i%3?1:2);
        k.box([s*43,63.6,c*43],[6,1,15],i%3?P.iron:P.amber,[0,a,0],i%3===0);
        k.box([s*22,66,c*22],[4,2,4],P.edge,[0,a,0]);
        for(let band=0;band<3;band++){
            const angle=a+band*.108,y=-25+band*25,sn=Math.sin(angle),cs=Math.cos(angle);
            k.box([68*sn,y,68*cs],[13,19,10],i%3?P.rust:P.steel,[.12,angle,.21],false,1);
            k.tooth([74*sn,y+2,74*cs],[12,14,9],i%3?P.steel:P.edge,[0,angle,.21]);
        }
    }
    k.finish();
    for(const x of [-55,55]){
        for(const z of [-35,35]){
            const foot=sampler.hit([x,-160,z],[0,-1,0],180);
            if(!foot)continue;
            fixed.bar(foot,[x,-158,0],9,P.steel);
            fixed.bar(foot,[x*.38,-161,0],4,P.iron);
            fixed.box(foot,[24,14,23],P.iron);
            fixed.box([x,foot[1]+8,z],[18,3,14],P.ochre,undefined,false,2);
        }
    }
    fixed.box([0,-161,0],[124,8,23],P.shadow);
    for(let i=0;i<42;i++){
        const x=45+rng()*84,z=-40+rng()*95;
        const floor=sampler.hit([x,-110,z],[0,-1,0],240);
        if(floor)fixed.ore([x,floor[1]+1,z],[5+rng()*9,3+rng()*6,3+rng()*8],i%5?P.slag:P.rust,[rng(),rng()*5,0]);
    }
    return mount;
}
function conveyor(root,metal,index,phone){
    const spec=machinery[index],length=spec.size[0],half=length/2,h=spec.size[1]/2,w=spec.size[2]/2;
    const mount=assembly(root,spec.position),k=new MineKit(mount,metal);
    k.box([0,h-2,0],[length,3,w*1.5],P.shadow);
    for(const side of [-1,1]){
        for(const y of [-h,h])k.box([0,y,side*w],[length,2.4,2.8],P.steel);
        for(let j=0;j<20;j++){
            const x=-half+length*j/20,x2=x+length/20;
            k.bar([x,-h,side*w],[x2,h,side*w],2.2,P.teal);
            if(j%2===0)k.bar([x,h,side*w],[x2,-h,side*w],1.5,P.steel);
            if(j%4===0)k.box([x+9,0,side*w],[17,2*h,4],P.ochre,undefined,false,2);
            k.box([x+3,h+1.4,side*w],[7,1.2,3],j%4?P.ochre:P.ice,undefined,j%4===0);
        }
    }
    const cells=phone?17:31;
    for(let j=0;j<cells;j++)k.roller([-half+(j+.5)*length/cells,h-2,0],[5,w*1.7,5],P.edge,[Math.PI/2,0,0]);
    for(const side of [-1,1])k.box([side*(half-12),0,0],[20,h*2,2*w],P.teal);
    k.finish();
    const rng=rngFor('ore'+index),count=phone?13:27;
    const stone=new T.IcosahedronGeometry(1,0),normals=stone.attributes.normal,shades=[];
    for(let i=0;i<normals.count;i++){
        const light=.56+.43*normals.getY(i)-.24*normals.getX(i);
        shades.push(light*1.25,light,light*.87);
    }
    stone.setAttribute('color',new T.Float32BufferAttribute(shades,3));
    const stones=new T.InstancedMesh(stone,new T.MeshBasicMaterial({vertexColors:true,fog:false}),count);
    const dummy=new T.Object3D(),colors=[P.slag,P.rust,0x966d50,0x67594b];
    const starts=new Float32Array(count);
    for(let i=0;i<count;i++){
        const size=2+rng()*3.5;starts[i]=(i+rng())*length/count;
        dummy.position.set(starts[i]-half,h+size*.6,(rng()-.5)*w*1.2);
        dummy.scale.set(size*(.6+rng()),size*.7,size);dummy.rotation.set(rng(),rng()*5,rng());dummy.updateMatrix();
        stones.setMatrixAt(i,dummy.matrix);stones.setColorAt(i,new T.Color(colors[i%4]));
    }
    stones.instanceMatrix.setUsage(T.DynamicDrawUsage);stones.frustumCulled=false;mount.add(stones);
    return time=>{
        mount.rotation.y=time*spec.rate;
        const offset=(time*(index===1?10:-8))%length,array=stones.instanceMatrix.array;
        for(let i=0;i<count;i++)array[i*16+12]=(starts[i]+offset+length)%length-half;
        stones.instanceMatrix.needsUpdate=true;
    };
}

function sparkSpray(root,index,count){
    const rng=rngFor('molten'+index),seeds=[],positions=new Float32Array(count*6),colors=[];
    for(let i=0;i<count;i++){
        seeds.push([rng(),.32+rng()*.57,rng()*6.28,16+rng()*46,18+rng()*42]);
        colors.push(5,2.4,.86,.61,.087,.009);
    }
    const g=new T.BufferGeometry(),attr=new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage);
    g.setAttribute('position',attr);g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const streaks=new T.LineSegments(g,new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.94,depthWrite:false,blending:T.AdditiveBlending,fog:false}));
    streaks.frustumCulled=false;root.add(streaks);
    return (time,active,p,dx,dz)=>{
        streaks.visible=active;if(!active)return;
        streaks.position.set(p[0]-dx*4,p[1],p[2]-dz*4);
        for(let i=0;i<count;i++){
            const [offset,life,a,spread,back]=seeds[i],age=(time+offset)%life;
            for(let j=0;j<2;j++){
                const t=Math.max(0,age-j*.12),k=i*6+j*3;
                positions[k]=t*(-dx*back+dz*Math.cos(a)*spread);
                positions[k+1]=t*(Math.sin(a)*spread+9)-31*t*t;
                positions[k+2]=t*(-dz*back-dx*Math.cos(a)*spread);
            }
        }
        attr.needsUpdate=true;
    };
}

function drill(root,metal,sampler,index,phone,impact,kit){
    const h=heads[index],mount=assembly(root,h),fixed=kit.at(h),rotor=new T.Group();
    mount.add(rotor);
    const hw=DRILL.halfHeight;
    fixed.cylinder([0,-hw+3,0],[34,8,34],P.iron);
    fixed.cylinder([0,hw-5,0],[28,8,28],P.edge);
    fixed.box([0,0,-12],[24,hw*1.9,10],P.teal);
    for(const sign of [-1,1]){
        const hinge=[h[0],h[1]+sign*(hw-5),h[2]];
        const anchor=sampler.hit(hinge,[Math.sign(h[0]),sign*.42,0],230);
        if(anchor){
            kit.bar(hinge,anchor,5,P.steel);
            kit.box(anchor,[18,16,24],P.iron);
        }
    }

    const k=new MineKit(rotor,metal);
    for(let i=-2;i<=2;i++){
        const y=i*30;
        k.cylinder([-3,y,0],[23,21,23],P.iron,[0,0,Math.PI/2]);
        k.cylinder([6,y,0],[17,6,17],P.ochre,[0,0,Math.PI/2]);
        k.box([-5,y,0],[18,25,24],P.iron,undefined,false,1);
        for(const z of [-1,1]){
            k.box([-4,y,z*12],[17,19,4],i%2?P.ochre:P.steel,undefined,false,i%2?2:1);
            k.box([5,y,z*10],[9,21,7],P.rust);
            k.box([10,y,z*10],[4,13,5],P.edge);
            k.box([10,y+10,z*9],[3,4,6],P.shadow);
        }
    }
    for(const z of [-1,1]){
        k.box([-11,0,z*12],[5,2*hw-4,5],P.ochre);
        k.box([3,0,z*7],[7,2*hw-6,5],P.shadow);
        k.box([8,0,z*6],[3,2*hw-10,2],P.steel);
    }
    k.finish();
    const aperture=new T.Mesh(new T.BoxGeometry(2,2*hw-10,9),new T.MeshBasicMaterial({color:P.amber,fog:false}));
    aperture.position.x=9.5;rotor.add(aperture);
    const beacon=new T.Group();beacon.position.set(0,hw+4,0);mount.add(beacon);
    const light=new T.Mesh(new T.BoxGeometry(26,7,9),new T.MeshBasicMaterial({color:P.amber,fog:false}));beacon.add(light);
    const beam=new T.Group();root.add(beam);
    const glow=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:0xff7632,transparent:true,opacity:.12,depthWrite:false,blending:T.AdditiveBlending,fog:false}));
    const bands=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({color:0xffdfac,fog:false}),5);
    const rims=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({color:0xff893a,transparent:true,opacity:.54,depthWrite:false,blending:T.AdditiveBlending,fog:false}),5);
    const m=new T.Matrix4();
    for(let j=0;j<5;j++){
        bands.setMatrixAt(j,m.makeScale(1,.008,.28).setPosition(0,j*.242-.484,0));
        rims.setMatrixAt(j,m.makeScale(1,.038,.83).setPosition(0,j*.242-.484,0));
    }
    beam.add(glow,bands,rims);
    // Ripple the translucent sheath only; the white cutting lines stay sharp.
    glow.material.onBeforeCompile=shader=>{
        shader.uniforms.uMineTime=clock;
        shader.vertexShader='varying vec3 vSheath;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vSheath=position;');
        shader.fragmentShader='varying vec3 vSheath; uniform float uMineTime;\n'+shader.fragmentShader.replace('#include <alphamap_fragment>',`
            #include <alphamap_fragment>
            float wave=sin(vSheath.x*110.+sin(vSheath.y*29.-uMineTime*7.)*3.-uMineTime*11.);
            float rail=abs(fract(vSheath.y*4.132+.5)-.5);
            diffuseColor.a*=(.19+.55*abs(wave)+1.2*max(0.,1.-6.*rail));
        `);
    };
    const clock={value:0},pose={},contact=[0,0,0];
    const samples=64,depths=new Float32Array(samples+1),lip=90;
    let previous;
    for(let i=0;i<=samples;i++){
        drillPose(index*DRILL.period/2+DRILL.warning+DRILL.sweep*i/samples,index,pose);
        const dir=[pose.dx,0,pose.dz],p=sampler.hit(h,dir,1450);
        if(p)depths[i]=Math.hypot(p[0]-h[0],p[2]-h[2]);
        const groove=p&&[p[0]-dir[0]*2,p[1],p[2]-dir[2]*2];
        if(previous&&groove&&Math.abs(depths[i]-depths[i-1])<lip)
            kit.bar(previous,groove,4,0x251d1a,2);
        previous=groove;
    }

    // The thin optical trace continues beyond the cutting focus to the
    // actual rock face. It marks the groove and anchors the molten spray.
    const trace=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:0xffbd73,transparent:true,opacity:.83,fog:false,depthWrite:false}));
    root.add(trace);
    const flare=new T.Mesh(new T.IcosahedronGeometry(3,0),new T.MeshBasicMaterial({color:new T.Color(3,1.4,.46),fog:false}));
    root.add(flare);
    const sparks=sparkSpray(root,index,phone?14:32);
    return time=>{
        clock.value=time;drillPose(time,index,pose);
        const phase=pose.phase,warning=phase<DRILL.warning,active=!warning&&phase<DRILL.warning+DRILL.sweep;
        const yaw=-Math.atan2(pose.dz,pose.dx);
        rotor.rotation.y=yaw;beacon.rotation.y=time*(warning?7:1.6);
        beacon.visible=warning||active;
        const pulse=warning?.5-.5*Math.cos(phase*Math.PI*4):0;
        light.material.color.setRGB(1+3*pulse,.27+.83*pulse,.035);
        aperture.material.color.setRGB(warning?1+1.5*pulse:active?3:.28,warning?.26+.46*pulse:active?1.65:.11,active?.62:.04);
        beam.visible=warning||active;
        if(beam.visible){
            beam.scale.set(pose.length,2*hw,warning?3.5:DRILL.halfWidth*2);
            beam.position.set(h[0]+pose.length*.5*pose.dx,h[1],h[2]+pose.length*.5*pose.dz);beam.rotation.y=yaw;
            glow.visible=rims.visible=active;
            bands.material.color.setRGB(active?2.8:1+pulse,active?2.25:.28+.25*pulse,active?1.5:.04);
        }
        const u=Math.min(samples-.0001,Math.max(0,(phase-DRILL.warning)*samples/DRILL.sweep)),i=Math.floor(u),fraction=u-i,a=depths[i],b=depths[i+1];
        const striking=Boolean(active&&a&&b);
        trace.visible=flare.visible=striking;
        if(striking){
            // Across a gallery mouth the near lip and the far rock are
            // separate surfaces. Never draw sparks in the space between.
            const distance=Math.abs(b-a)<lip?a+(b-a)*fraction:(fraction<.5?a:b);
            contact[0]=h[0]+pose.dx*distance;contact[1]=h[1];contact[2]=h[2]+pose.dz*distance;
            trace.scale.set(Math.max(.1,distance-pose.length),1.35,1.35);trace.rotation.y=yaw;
            trace.position.set(h[0]+pose.dx*(pose.length+distance)/2,h[1],h[2]+pose.dz*(pose.length+distance)/2);
            flare.position.set(contact[0]-pose.dx*3,contact[1],contact[2]-pose.dz*3);
            impact.set(contact[0],contact[1],contact[2],.93+.07*Math.sin(time*47));
            flare.scale.setScalar(1+.25*Math.sin(time*47));
        }
        sparks(time,striking,contact,pose.dx,pose.dz);
    };
}
export function machineWorks(root,metal,sampler,phone,impact,kit){
    const drum=crusher(root,metal,sampler,kit),feed=conveyor(root,metal,1,phone),discharge=conveyor(root,metal,2,phone);
    const west=drill(root,metal,sampler,0,phone,impact,kit),east=drill(root,metal,sampler,1,phone,impact,kit);
    return time=>{impact.w=0;drum.rotation.y=time*machinery[0].rate;feed(time);discharge(time);west(time);east(time);};
}
