import * as T from 'three';
import {MineKit,paint as P} from './crucibleKit.js';
import {machinery,heads,DRILL,drillPose} from './crucibleLayout.js';
import {seededRandom} from '../random.js';

const rngFor=name=>seededRandom('coppercut:works:'+name);
function assembly(root,p){const g=new T.Group();g.position.fromArray(p);root.add(g);return g;}
function crusher(root,metal,sampler){
    const mount=assembly(root,machinery[0].position),k=new MineKit(mount,metal),rng=rngFor('crusher');
    k.cylinder([0,0,0],[138,111,138],P.iron);
    for(const y of [-57,-36,36,57])k.cylinder([0,y,0],[148,8,148],y>0?P.edge:P.steel);
    for(const y of [-63,63]){
        k.cylinder([0,y,0],[118,5,118],P.shadow);
        k.cylinder([0,y*1.04,0],[71,6,71],P.teal);
        k.cylinder([0,y*1.09,0],[29,7,29],P.ochre);
    }
    for(let i=0;i<24;i++){
        const a=i*Math.PI/12,s=Math.sin(a),c=Math.cos(a);
        for(const y of [-54,54])k.box([s*73,y,c*73],[8,11,10],i%4?P.steel:P.ochre,[0,a,.1]);
        for(let band=0;band<3;band++){
            const angle=a+band*.19,rr=70+2*(i%2),y=-23+band*23;
            k.box([rr*Math.sin(angle),y,rr*Math.cos(angle)],[10,12,10],i%3?P.rust:P.edge,[.25,angle,.24]);
        }
        k.cylinder([s*47,67,c*47],[4.5,2,4.5],P.edge);
    }
    k.finish();
    const fixed=new MineKit(root,metal);
    for(const x of [-55,55]){
        fixed.bar([x,-190,30],[x,-158,0],7,P.steel);
        fixed.bar([x,-190,-30],[x,-158,0],7,P.iron);
    }
    fixed.box([0,-161,0],[124,8,23],P.shadow);
    for(let i=0;i<42;i++){
        const x=45+rng()*84,z=-40+rng()*95;
        const floor=sampler.hit([x,-110,z],[0,-1,0],240);
        if(floor)fixed.ore([x,floor[1]+1,z],[5+rng()*9,3+rng()*6,3+rng()*8],i%5?P.slag:P.rust,[rng(),rng()*5,0]);
    }
    fixed.finish();return mount;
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
            k.bar([x,h,side*w],[x2,-h,side*w],1.3,P.iron);
            k.box([x+3,h+1.4,side*w],[7,1.2,3],j%4?P.ochre:P.ice,undefined,j%4===0);
        }
    }
    const cells=phone?17:31;
    for(let j=0;j<cells;j++)k.cylinder([-half+(j+.5)*length/cells,h-2,0],[5,w*1.7,5],P.edge,[Math.PI/2,0,0]);
    for(const side of [-1,1])k.box([side*(half-12),0,0],[20,h*2,2*w],P.teal);
    k.finish();
    const rng=rngFor('ore'+index),count=phone?13:27;
    const stones=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial({fog:false}),count);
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
        seeds.push([rng(),.32+rng()*.57,rng()*6.28,7+rng()*23,8+rng()*29]);
        colors.push(2.5,1.2,.37,.45,.065,.008);
    }
    const g=new T.BufferGeometry(),attr=new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage);
    g.setAttribute('position',attr);g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const streaks=new T.LineSegments(g,new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.94,depthWrite:false,blending:T.AdditiveBlending,fog:false}));
    streaks.frustumCulled=false;root.add(streaks);
    return (time,active,p,dx,dz)=>{
        streaks.visible=active;if(!active)return;
        streaks.position.fromArray(p);
        for(let i=0;i<count;i++){
            const [offset,life,a,spread,back]=seeds[i],age=(time+offset)%life;
            for(let j=0;j<2;j++){
                const t=Math.max(0,age-j*.07),k=i*6+j*3;
                positions[k]=t*(-dx*back+dz*Math.cos(a)*spread);
                positions[k+1]=t*(Math.sin(a)*spread+9)-31*t*t;
                positions[k+2]=t*(-dz*back-dx*Math.cos(a)*spread);
            }
        }
        attr.needsUpdate=true;
    };
}

function drill(root,metal,sampler,index,phone){
    const h=heads[index],mount=assembly(root,h),fixed=new MineKit(mount,metal),rotor=new T.Group();
    mount.add(rotor);
    const hw=DRILL.halfHeight;
    fixed.cylinder([0,-hw+3,0],[34,8,34],P.iron);
    fixed.cylinder([0,hw-5,0],[28,8,28],P.edge);
    fixed.box([0,0,-12],[24,hw*1.9,10],P.teal);
    fixed.finish();
    const k=new MineKit(rotor,metal);
    for(const y of [-hw+10,0,hw-10]){
        k.cylinder([-9,y,0],[25,28,25],P.iron,[0,0,Math.PI/2]);
        k.cylinder([3,y,0],[19,9,19],P.edge,[0,0,Math.PI/2]);
        k.box([-9,y+8,0],[25,4,22],P.ochre);
        for(const z of [-12,12])k.bar([-13,y-8,z],[7,y+6,z],3,P.steel);
    }
    for(const z of [-10,10]){
        k.box([-4,0,z],[14,2*hw-8,5],P.teal);
        for(let y=-hw+7;y<hw;y+=11)k.box([3,y,z],[4,4,6],P.edge);
    }
    k.finish();
    const aperture=new T.Mesh(new T.BoxGeometry(2,2*hw-10,9),new T.MeshBasicMaterial({color:P.amber,fog:false}));
    aperture.position.x=8;rotor.add(aperture);
    const beacon=new T.Group();beacon.position.set(0,hw+4,0);mount.add(beacon);
    const light=new T.Mesh(new T.BoxGeometry(23,5,5),new T.MeshBasicMaterial({color:P.amber,fog:false}));beacon.add(light);
    const beam=new T.Group();root.add(beam);
    const glow=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:0xff7632,transparent:true,opacity:.18,depthWrite:false,blending:T.AdditiveBlending,fog:false}));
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
            diffuseColor.a*=.35+.65*abs(wave);
        `);
    };
    const clock={value:0},pose={},points=[],contact=[0,0,0],scorch=new MineKit(root,metal);
    const samples=64;
    for(let i=0;i<=samples;i++){
        drillPose(index*6+2+4*i/samples,index,pose);
        const dir=[pose.dx,0,pose.dz],p=sampler.hit(h,dir,1450);
        points.push(p);
        if(i>0&&p&&points[i-1]&&Math.hypot(...p.map((n,k)=>n-points[i-1][k]))<90){
            const inset=point=>[point[0]-dir[0]*2,point[1],point[2]-dir[2]*2];
            const a=inset(points[i-1]),b=inset(p);
            scorch.bar(a,b,5.5,0x251d1a,3);
            a[1]-=1.6;b[1]-=1.6;scorch.bar(a,b,1.3,0xbd612e,1);
        }
    }
    scorch.finish();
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
        aperture.material.color.setRGB(warning?.5+phase*.6:active?3:.28,warning?.11+phase*.3:active?1.65:.11,active?.62:.04);
        beam.visible=warning||active;
        if(beam.visible){
            beam.scale.set(pose.length,2*hw,warning?1:DRILL.halfWidth*2);
            beam.position.set(h[0]+pose.length*.5*pose.dx,h[1],h[2]+pose.length*.5*pose.dz);beam.rotation.y=yaw;
            glow.visible=rims.visible=active;
            bands.material.color.setRGB(active?2.8:.61,active?2.25:.24,active?1.5:.06);
        }
        const u=Math.min(samples-.0001,Math.max(0,(phase-2)*samples/4)),i=Math.floor(u),fraction=u-i,a=points[i],b=points[i+1];
        const striking=Boolean(active&&a&&b);
        trace.visible=flare.visible=striking;
        if(striking){
            for(let j=0;j<3;j++)contact[j]=a[j]+(b[j]-a[j])*fraction;
            const distance=Math.hypot(contact[0]-h[0],contact[2]-h[2]);
            trace.scale.set(Math.max(.1,distance-pose.length),1.35,1.35);trace.rotation.y=yaw;
            trace.position.set(h[0]+pose.dx*(pose.length+distance)/2,h[1],h[2]+pose.dz*(pose.length+distance)/2);
            flare.position.set(contact[0]-pose.dx*3,contact[1],contact[2]-pose.dz*3);
            flare.scale.setScalar(1+.25*Math.sin(time*47));
        }
        sparks(time,striking,contact,pose.dx,pose.dz);
    };
}
export function machineWorks(root,metal,sampler,phone){
    const drum=crusher(root,metal,sampler),feed=conveyor(root,metal,1,phone),discharge=conveyor(root,metal,2,phone);
    const west=drill(root,metal,sampler,0,phone),east=drill(root,metal,sampler,1,phone);
    return time=>{drum.rotation.y=time*machinery[0].rate;feed(time);discharge(time);west(time);east(time);};
}
