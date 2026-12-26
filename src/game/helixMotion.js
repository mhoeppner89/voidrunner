// Each job runs on room time, so pausing or revisiting a room doesn't
// require replaying frames. Distances are in metres.
const {PI,sin,cos,hypot,atan2,floor,min,max}=Math;
const wrap=x=>x-floor(x);
const smooth=x=>x*x*(3-2*x);
export function progress(t,start,duration){
    return smooth(max(0,min(1,(t-start)/duration)));
}

// Travel to a particular spot, brake, then turn to face the desk or person.
// Only give a route a departure when there's somewhere else to go.
export function visit(x,z,endX,endZ,speed,start,face,y=0){
    const dx=endX-x,dz=endZ-z,length=hypot(dx,dz);
    const ramp=min(.72,length/speed*.4),travel=length/speed+ramp;
    const yaw=atan2(dx,dz);
    return {x,z,y,yaw,route:{dx,dz,length,speed,start,ramp,travel,turn:atan2(sin(face-yaw),cos(face-yaw))}};
}

// Begin a second leg from the last stop. Turn towards it before moving.
export function onward(person,next){
    const r=person.route;
    const facing=person.yaw+r.turn,delta=next.yaw-facing;
    person.next=next;
    person.turn=atan2(sin(delta),cos(delta));
    return person;
}

// Airlock centreline, then a soft bend around the people talking by the
// stairs. The other end is below the frame, beyond the tug crossing.
const path=[];
let length=0;
function point(x,z,yaw){
    const prev=path.at(-1);
    if(prev)length+=hypot(x-prev.x,z-prev.z);
    path.push({x,z,yaw,length});
}
const sx=sin(.6),sz=cos(.6);
point(-11.3-sx,-5.6-sz,.6);
const bendX=-11.3+sx*9.91,bendZ=-5.6+sz*9.91;
for(let i=0;i<=16;i++){
    const u=i/16,v=1-u;
    point(bendX-3*sx*v*v,bendZ-3*sz*v*v+3*u*u,atan2(sx*v,sz*v+u));
}
point(bendX,19,0);

// Vary the gap and walking speed for each booking. The single-file
// passage is always clear before another passenger is admitted.
function passenger(t,out){
    let n=floor(t/34);
    if(t<34*n+4*sin(2.37*n))n--;
    else if(t>=34*(n+1)+4*sin(2.37*(n+1)))n++;
    const speed=1.14+.105*sin(n*1.61),elapsed=t-34*n-4*sin(2.37*n);
    const inbound=n%2!==0;
    const travelled=min(length,speed*elapsed);
    const d=inbound?length-travelled:travelled;
    let i=1;
    while(path[i].length<d)i++;
    const a=path[i-1],b=path[i],f=(d-a.length)/(b.length-a.length);
    out.x=a.x+(b.x-a.x)*f;
    out.z=a.z+(b.z-a.z)*f;
    out.y=.28*(1-progress(d,3.52,1.06));
    out.yaw=a.yaw+f*(b.yaw-a.yaw)+(inbound?PI:0);
    out.distance=travelled;
    out.walk=travelled<length?1:0;
    out.door=progress(d,.05,.74)*(1-progress(d,2.38,.86));
    out.booking=n;
}

export function portPeople(){
    return [
        {airlock:true},
        // One customer joins the end of the line. Another leaves the desk
        // down the rail side of the aisle, clear of the stair traffic.
        onward(visit(-5.06,4.2,-5.25,-6.68,1.06,-.6,3.04),
            visit(-5.25,-6.68,-4.05,-8.13,.77,23.5,3.36)),
        visit(-4.04,-6.24,-4.08,19,1.22,-1.9,0),
        // A pilot stops at the rail to watch the berth.
        visit(-2.51,19,-4.25,2.24,1.12,26,1.92),
        visit(-4.12,-8.04,-4.22,18.05,1.31,15,.05),
        visit(-2.51,-8.47,-2.51,-12.84,.89,2.6,2.86),
        visit(-4.28,-12.7,-8.68,-13.6,1.1,8.5,-1.74),
        visit(-3.79,-15.95,-3.3,-20.4,1.08,-1,2.75),
        visit(-5.96,-19.94,-5.52,-23.53,.85,15.2,3.02),
        visit(-15,-39,-4.1,-39,1.28,5,.25),
        visit(-3.13,-44,-14,-44,1.06,22,-.15),
        ...[[-5.55,-7.76,2.6],[-3.43,-13.3,2.8],[-4.99,-14.96,-2.65],
            [-6.4,-15.02,2.54],[-4.26,-21.81,1.95],[-4.78,-24.14,-2.95],
            [12.4,-5.2,-2.2],[13.6,-4.6,2.6]].map(([x,z,yaw])=>({x,z,yaw}))
    ];
}

export function marketPeople(){
    return [
        // Window lookout, freight shutter inspection and a gallery meeting.
        onward(visit(-3,-11,-9.6,-11,1.1,-1.2,PI),
            visit(-9.6,-11,-5.24,-10.53,1.04,19,.49)),
        onward(visit(.08,-8.85,5,-10.48,.88,4.2,PI),
            visit(5,-10.48,7.55,-10.04,.94,37,PI)),
        onward(visit(.63,-10.98,6.12,-10.98,.83,1.4,1.42,4.26),
            visit(6.12,-10.98,2.11,-10.98,1.06,52,.16,4.26)),
        {x:7.25,y:4.26,z:-10.82,yaw:-1.73},
        {x:-4.7,z:-9.46,yaw:2.1},{x:-3.86,z:-9.8,yaw:-1.3},
        {x:2.93,z:-4.3,yaw:-1.9},{x:-2.94,z:-4.7,yaw:-1.5},
        {x:8.51,z:-5.82,yaw:.71},{x:9.19,z:-4.89,yaw:-2.5}
    ];
}

export const porterTrip=onward(visit(-1.44,1.4,-3.75,1.43,.51,.5,-PI),
    visit(-3.75,1.43,-1.62,1.19,.56,13,PI));

export function samplePerson(person,time,out){
    if(person.next&&time>=person.next.route.start-1.25){
        samplePerson(person.next,time,out);
        const turn=progress(time,person.next.route.start-1.25,1.25);
        out.yaw-=person.turn*(1-turn);
        out.turn+=sin(PI*turn)*min(1,Math.abs(person.turn));
        out.pivot+=turn;
        return;
    }
    const r=person.route;
    out.turn=out.pivot=out.look=out.door=0;
    if(person.airlock)return passenger(time,out);
    out.x=person.x;out.z=person.z;out.y=person.y??0;out.yaw=person.yaw;
    out.walk=out.distance=0;
    if(!r)return;
    const t=max(0,time-r.start),left=max(0,r.travel-t),edge=min(t,left);
    const speed=min(1,edge/r.ramp);
    const rampDistance=.5*edge*speed*r.speed;
    const d=edge>=r.ramp ? (t-.5*r.ramp)*r.speed :
        t<r.ramp ? rampDistance : r.length-rampDistance;
    const turn=progress(t,r.travel,.4+Math.abs(r.turn)*.32);
    out.x+=r.dx*(d/r.length);
    out.z+=r.dz*(d/r.length);
    out.yaw+=r.turn*turn;
    out.look=.24*sin(r.turn)*sin(PI*progress(t,r.travel-.85,1.55));
    out.turn=sin(PI*turn)*min(1,Math.abs(r.turn));
    out.pivot=turn;
    out.walk=speed;
    out.distance=d;
}

// The train clears the crossing before the first traveller reaches it.
export function tugX(time){
    return min(17.5,-16.5+time*2.35);
}
export const TUG_Z=10.72;

// Independent lift calls. Hold at the selected floor between trips.
export function liftHeight(time,i){
    const t=time+6.8*i,slot=floor(t/17);
    const from=floor(2.5+2.49*sin(slot*2.37+i));
    const to=floor(2.5+2.49*sin((slot+1)*2.37+i));
    return 5.2+4*(from+(to-from)*progress(t-slot*17,2+i,2+Math.abs(to-from)*1.95));
}

// Solve each ankle and knee once per walker. On the support half of
// the stride, backwards foot travel cancels forward motion on the deck.
// All offsets are in model metres, before instance height scaling.
export function legPose(buffer,index,phase,walk,turn,bob){
    const u=wrap(phase),s=max(0,2*u-1);
    const reach=walk*1.16*(u<.5?.25-u:.5*smooth(s)-.25);
    const lift=(walk*.127+turn*.09)*16*s*s*(1-s)*(1-s);
    // A small bend remains in the planted knee even at full extension.
    const flex=Math.sqrt(max(0,.419**2-((.815+bob-lift)**2+reach*reach)*.25))-.0975;
    buffer.setXYZW(index,reach,lift,reach*.5+flex,(lift+bob)*.5);
}
