// Orthographic review plates generated from the same world-space obstacles and
// staging points used by the sortie. Called inside the live capture page.
export async function dockPlan(top) {
    const {staging,lampsAt,beamAcross,beamDown,beamLength,beamSlope}=await import('/src/game/locations/drydockLayout.js');
    const T=await import('three');
    const {origin,obstacles}=__VOID_PRIVATEER__.getRuntime().drydock;
    const canvas=document.createElement('canvas');canvas.width=1440;canvas.height=850;
    const g=canvas.getContext('2d');
    const point=(p)=>[480+p[2]*.49,510-p[top?0:1]*.49];
    const label=(s,x,y,size,color='#d2e0e5')=>{g.fillStyle=color;g.font=size+'px system-ui';g.fillText(s,x,y);};
    const polygon=(points,fill,stroke)=>{
        g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();
        g.fillStyle=fill;g.fill();if(stroke){g.strokeStyle=stroke;g.stroke();}
    };
    const dot=([x,y],color,r)=>{g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=color;g.fill();};
    function outline(points) {
        const sorted=points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
        function chain(list){
            const result=[];
            for(const p of list){
                while(result.length>=2){
                    const b=result.at(-1),a=result.at(-2);
                    if((b[0]-a[0])*(p[1]-a[1])>(b[1]-a[1])*(p[0]-a[0]))break;
                    result.pop();
                }
                result.push(p);
            }
            result.pop();return result;
        }
        return chain(sorted).concat(chain(sorted.reverse()));
    }
    const blue='#718994',plate='#d9e6ea',gold='#deac63',green='#80e1bd',red='#ff9979',violet='#aebdfa';
    g.fillStyle='#14232c';g.fillRect(0,0,1440,850);
    label('Twinlift Drydock',45,70,42);label(top?'Top view · starboard up':'Starboard view · dorsal up',47,108,23);
    const sorted=[...obstacles].sort((a,b)=>a[top?'y':'x']-b[top?'y':'x']);
    const v=new T.Vector3(),q=new T.Quaternion();
    for(const o of sorted){
        const {hx,hy,hz,qx,qy,qz,qw}=o.box;
        q.set(qx,qy,qz,qw);
        const vertices=[];
        function vertex(x,y,z){
            v.set(x,y,z).applyQuaternion(q);
            vertices.push(point([v.x+o.x-origin[0],v.y+o.y-origin[1],v.z+o.z-origin[2]]));
        }
        if(o.meshVerts)for(let i=0;i<o.meshVerts.length;i+=3)vertex(...o.meshVerts.slice(i,i+3));
        else for(const x of [-hx,hx])for(const y of [-hy,hy])for(const z of [-hz,hz])vertex(x,y,z);
        const armor=hy===76 && hz===91.5;
        polygon(outline(vertices),o.moving?gold:armor?plate:o.meshVerts?'#a2b3ba':blue,'#344e5b');
    }
    // Project the whole cone including its circular rim.
    for(const z of lampsAt)for(const side of [-1,1]){
        const cone=[point([315*side,249,z])];
        for(let i=0;i<24;i++){
            const angle=i*Math.PI/12,cos=Math.cos(angle)*beamLength*beamSlope;
            cone.push(point([side*(315-beamAcross*beamLength+beamDown*cos),
                249-beamDown*beamLength-beamAcross*cos,z+Math.sin(angle)*beamLength*beamSlope]));
        }
        polygon(outline(cone),'rgba(255,215,119,.12)','rgba(255,215,119,.46)');
    }
    function shadow(z0,z1,bottom,upper,width){
        const corners=[];
        for(const z of [z0,z1])for(const y of [bottom,upper])for(const x of [-width,width])corners.push(point([x,y,z]));
        polygon(outline(corners),'rgba(105,128,231,.12)','#899fdf');
    }
    shadow(-620,690,-175,-70,155);shadow(-170,690,-84,70,130);
    for(const [group,color] of [[staging.stern,red],[staging.overhead,violet]])for(const p of group)dot(point(p),color,6);
    label('BOW',132,680,16);label('OPEN STERN',755,680,16);
    const ix=975,iy=205,iw=420,ih=417;
    g.strokeStyle='#496470';g.strokeRect(ix,iy,iw,ih);
    label('Deployment',ix,iy-17,24);
    const eye=new T.Vector3(...staging.pilot),aim=new T.Vector3(...staging.aim);
    const begin=eye.clone().addScaledVector(eye.clone().sub(aim).normalize(),1200);
    const scale=Math.min((iw-44)/(Math.max(1000,begin.z)+880),(ih-44)/(Math.max(780,begin.getComponent(top?0:1))+400));
    const inset=p=>[ix+18+(p[2]+850)*scale,iy+ih-22-(p[top?0:1]+360)*scale];
    polygon([[-315,-194,-770],[-315,-194,770],[315,263,770],[315,263,-770]].map(inset),blue);
    const [ex,ey]=inset(staging.pilot),[bx,by]=inset(begin.toArray());
    g.beginPath();g.moveTo(ex,ey);g.lineTo(bx,by);g.setLineDash([6,4]);g.strokeStyle=green;g.stroke();g.setLineDash([]);
    dot([ex,ey],green,6);dot([bx,by],green,3);
    for(const [group,color] of [[staging.stern,red],[staging.overhead,violet]])for(const p of group)dot(inset(p),color,4);
    for(const [i,[name,color]] of [['Pilot drop · 1,200-unit fly-in',green],['Stern patrol',red],['Overhead relief',violet]].entries()){
        dot([ix+8,655+i*31],color,5);label(name,ix+25,661+i*31,18);
    }
    for(const [i,[name,color]] of [['Armour plate',plate],['Floodlight cone','#f5d485'],['Hull shadow','#899fdf'],['Moving crane',gold]].entries()){
        g.fillStyle=color;g.fillRect(48+i*220,765,20,7);label(name,78+i*220,775,18);
    }
    g.fillStyle=plate;g.fillRect(1170,787,.49*250,3);label('250 units · main view',1140,820,16);
    return canvas.toDataURL('image/png').split(',')[1];
}
