// The flight itself, without any rendering. The ship keeps close to the scene
// origin and the world slides beneath it. Every angle follows from the actual
// velocity, so the hull, its exhaust, the shock layer and the ground agree.
import {clamp,smooth} from './descentTerrain.js';

export const DESCENT_DURATION={entry:7600,exit:6200};
// Monotone cubic through authored [time, value] keys. No key is overshot, which
// keeps a descent descending and never dips the hull below its lowest key.
function track(keys){
    const n=keys.length,slope=[],tangent=[];
    for(let i=0;i<n-1;i++)slope.push((keys[i+1][1]-keys[i][1])/(keys[i+1][0]-keys[i][0]));
    for(let i=0;i<n;i++){
        const a=slope[i-1],b=slope[i];
        tangent.push(a===undefined?b:b===undefined?a:a*b<=0?0:2*a*b/(a+b));
    }
    return t=>{
        let i=0;while(i<n-2&&t>keys[i+1][0])i++;
        const [t0,a]=keys[i],[t1,b]=keys[i+1],w=t1-t0,x=clamp((t-t0)/w),y=x*x,z=y*x;
        return a*(2*z-3*y+1)+w*tangent[i]*(z-2*y+x)+b*(3*y-2*z)+w*tangent[i+1]*(z-y);
    };
}
const tracks=set=>Object.fromEntries(Object.entries(set).map(([name,keys])=>[name,track(keys)]));
const pulse=(t,at,width)=>{const x=(t-at)/width;return x>-1&&x<1?(1-x*x)**2:0;};

// height above the pad, ground speed in units a second, turn left of the final
// course, attack is the nose above the velocity, side and rise and back place
// the camera in the ship's heading frame, aim shifts what it looks at.
const FLIGHT={
    entry:{
        // Belly to the stream, bank to bleed speed, dive through the weather
        // and flare over the approach lights.
        aero:{...tracks({
            height:[[0,292],[.16,248],[.32,186],[.46,122],[.58,68],[.68,36],[.78,20],[.90,11],[1,7.5]],
            speed:[[0,150],[.25,156],[.44,124],[.60,82],[.76,44],[.90,20],[1,7]],
            turn:[[0,.62],[.26,.70],[.52,.40],[.74,.05],[.86,0],[1,0]],
            attack:[[0,.10],[.13,.52],[.40,.60],[.54,.34],[.66,.20],[.82,.13],[.93,.26],[1,.16]],
            thrust:[[0,.16],[.10,.06],[.55,.06],[.66,.34],[.84,.52],[1,.40]],
            side:[[0,5.4],[.30,8.2],[.52,8.0],[.74,5.4],[1,4.6]],
            rise:[[0,2.7],[.28,1.7],[.52,2.4],[.76,2.9],[1,3.5]],
            back:[[0,-6.8],[.20,-4.2],[.38,.6],[.56,5.0],[.78,8.6],[1,9.4]],
            aimSide:[[0,-.2],[.4,-.5],[.7,-.6],[1,-.8]],
            aimRise:[[0,-.45],[.3,-.5],[.52,-.35],[.78,0],[1,-.75]],
            aimBack:[[0,1.1],[.35,1.4],[.6,-.3],[1,-1.8]]}),
            heat:t=>smooth(.09,.27,t)*(1-smooth(.43,.60,t)),
            vapour:t=>smooth(.60,.68,t)*(1-smooth(.86,.97,t))},
        // Too little air to stop in: a short violet glow, then the drive.
        thin:{...tracks({
            height:[[0,276],[.18,226],[.36,154],[.52,90],[.66,46],[.78,24],[.90,12],[1,7.5]],
            speed:[[0,150],[.28,142],[.50,96],[.70,50],[.86,22],[1,7]],
            turn:[[0,.46],[.30,.52],[.58,.26],[.78,.03],[.88,0],[1,0]],
            attack:[[0,.12],[.14,.56],[.42,.66],[.60,.52],[.76,.34],[.92,.30],[1,.16]],
            thrust:[[0,.14],[.14,.06],[.36,.10],[.48,.70],[.70,.86],[.88,.60],[1,.42]],
            side:[[0,5.4],[.30,8.0],[.55,7.6],[.76,5.4],[1,4.6]],
            rise:[[0,2.7],[.30,1.8],[.55,2.4],[.78,2.9],[1,3.4]],
            back:[[0,-6.6],[.20,-3.8],[.40,1.4],[.60,5.8],[.80,8.8],[1,9.4]],
            aimSide:[[0,-.2],[.4,-.5],[1,-.8]],
            aimRise:[[0,-.45],[.3,-.5],[.55,-.3],[.78,-.1],[1,-.75]],
            aimBack:[[0,1.1],[.4,1.0],[.65,-.4],[1,-1.8]]}),
            heat:t=>.72*smooth(.11,.28,t)*(1-smooth(.40,.56,t)),vapour:()=>0},
        // Nothing to brake on. Fly tail first on the main drive, pitch the
        // nose over the top, then settle on the lift jets.
        vacuum:{...tracks({
            height:[[0,268],[.18,214],[.36,146],[.52,86],[.66,46],[.78,25],[.90,12.5],[1,7.5]],
            speed:[[0,156],[.18,140],[.36,104],[.54,62],[.70,32],[.86,15],[1,6]],
            turn:[[0,.34],[.40,.22],[.70,.03],[.80,0],[1,0]],
            attack:[[0,3.1416],[.44,3.1416],[.52,2.90],[.64,1.42],[.75,.40],[.86,.26],[1,.12]],
            thrust:[[0,.10],[.05,.12],[.10,1.12],[.42,1.18],[.49,.10],[.74,.10],[.84,.30],[1,.30]],
            side:[[0,6.4],[.26,8.2],[.55,8.0],[.78,5.8],[1,4.8]],
            rise:[[0,3.3],[.30,2.8],[.60,2.8],[1,3.4]],
            back:[[0,-5.6],[.22,-2.6],[.44,1.8],[.64,5.8],[.82,8.8],[1,9.4]],
            aimSide:[[0,-.3],[.5,-.5],[1,-.8]],
            aimRise:[[0,-.55],[.5,-.35],[.8,0],[1,-.75]],
            aimBack:[[0,-.9],[.40,-.5],[.7,-.2],[1,-1.8]]}),
            heat:()=>0,vapour:()=>0,
            jets:t=>Math.max(pulse(t,.49,.035),pulse(t,.735,.045)*.9,pulse(t,.045,.03)*.6)},
    },
    exit:{
        // Clear the port, pitch into a gravity turn and let the sky go black.
        aero:{...tracks({
            height:[[0,4.5],[.10,8],[.22,22],[.34,50],[.48,96],[.64,164],[.82,240],[1,304]],
            speed:[[0,5],[.12,18],[.28,50],[.46,92],[.66,136],[1,178]],
            turn:[[0,0],[.20,.02],[.50,-.24],[.80,-.36],[1,-.38]],
            attack:[[0,.10],[.16,.20],[.40,.12],[.70,.06],[1,.05]],
            thrust:[[0,.62],[.10,1.05],[.24,1.24],[.72,1.20],[.82,.36],[1,.18]],
            side:[[0,6.0],[.30,7.0],[.65,6.8],[1,6.2]],
            rise:[[0,2.8],[.24,3.0],[.60,3.8],[1,4.0]],
            back:[[0,-7.4],[.35,-7.0],[.70,-8.2],[1,-9.6]],
            aimSide:[[0,-.4],[.5,-.7],[1,-.9]],
            aimRise:[[0,-.5],[.30,-.35],[.6,-.7],[1,-.5]],
            aimBack:[[0,1.2],[.4,1.0],[1,1.6]]}),
            heat:()=>0,vapour:t=>.9*pulse(t,.33,.13)},
        thin:{...tracks({
            height:[[0,4.5],[.10,9],[.22,26],[.36,62],[.52,118],[.70,188],[1,296]],
            speed:[[0,5],[.12,24],[.28,62],[.46,106],[.70,150],[1,182]],
            turn:[[0,0],[.20,.02],[.52,-.20],[1,-.32]],
            attack:[[0,.10],[.16,.18],[.45,.08],[1,.04]],
            thrust:[[0,.62],[.10,1.05],[.24,1.22],[.70,1.18],[.80,.30],[1,.18]],
            side:[[0,6.0],[.30,7.0],[.65,6.8],[1,6.2]],
            rise:[[0,2.8],[.24,3.0],[.60,3.7],[1,4.0]],
            back:[[0,-7.4],[.35,-7.0],[.70,-8.2],[1,-9.6]],
            aimSide:[[0,-.4],[.5,-.7],[1,-.9]],
            aimRise:[[0,-.5],[.30,-.35],[.6,-.6],[1,-.5]],
            aimBack:[[0,1.2],[.4,1.0],[1,1.6]]}),
            heat:()=>0,vapour:()=>0},
        // No air to climb out of. Pitch over early and burn along the ground.
        vacuum:{...tracks({
            height:[[0,4.5],[.10,11],[.20,28],[.34,64],[.50,112],[.70,182],[1,286]],
            speed:[[0,5],[.10,24],[.24,72],[.44,122],[.70,166],[1,194]],
            turn:[[0,0],[.22,.02],[.55,-.18],[1,-.28]],
            attack:[[0,.10],[.14,.12],[.40,.03],[1,.02]],
            thrust:[[0,.60],[.08,1.10],[.20,1.24],[.74,1.20],[.82,.20],[1,.14]],
            side:[[0,6.0],[.30,7.0],[.65,6.9],[1,6.4]],
            rise:[[0,2.8],[.24,3.0],[.60,3.6],[1,4.0]],
            back:[[0,-7.4],[.35,-6.8],[.70,-8.0],[1,-9.4]],
            aimSide:[[0,-.4],[.5,-.7],[1,-.9]],
            aimRise:[[0,-.5],[.30,-.35],[.6,-.6],[1,-.5]],
            aimBack:[[0,1.2],[.4,1.0],[1,1.6]]}),
            heat:()=>0,vapour:()=>0,jets:t=>pulse(t,.80,.035)*.8+pulse(t,.90,.03)*.5},
    },
};
// One compiled set per plan. A port is usually entered and left once.
const compiled=new WeakMap();
function planned(flight,keys){
    if(!keys)return flight;
    let set=compiled.get(keys);
    if(!set)compiled.set(keys,set={...flight,...tracks(keys)});
    return set;
}
const STEPS=240;
// course: scene yaw of the final approach, or of the first seconds of a launch.
// floor: datum height of the pad's deck.
export class DescentPath{
    constructor(){this.x=new Float32Array(STEPS+1);this.z=new Float32Array(STEPS+1);}
    // plan: the port's own tracks and the side it is passed on.
    configure(direction,air,course,floor,plan){
        this.direction=direction;this.flight=planned(FLIGHT[direction][air],plan?.[direction]);this.course=course;this.floor=floor;
        const hand=this.hand=plan?.side??1;
        this.seconds=DESCENT_DURATION[direction]/1000;
        const {speed,turn}=this.flight,dt=this.seconds/STEPS,{x,z}=this;x[0]=z[0]=0;
        for(let i=1;i<=STEPS;i++){
            const t=(i-.5)/STEPS,yaw=course+hand*turn(t),s=speed(t)*dt;
            x[i]=x[i-1]-Math.sin(yaw)*s;z[i]=z[i-1]-Math.cos(yaw)*s;
        }
        // Arrivals stop short of the pad. Departures begin straight above it.
        const short=direction==='entry'?13:0,ox=direction==='entry'?Math.sin(course)*short-x[STEPS]:0,oz=direction==='entry'?Math.cos(course)*short-z[STEPS]:0;
        for(let i=0;i<=STEPS;i++){x[i]+=ox;z[i]+=oz;}
        return this;
    }
    sample(t,out={}){
        t=clamp(t);
        const f=this.flight,e=.004,a=Math.max(0,t-e),b=Math.min(1,t+e),span=(b-a)*this.seconds;
        const i=Math.min(STEPS-1,Math.floor(t*STEPS)),w=t*STEPS-i;
        out.t=t;out.x=this.x[i]+(this.x[i+1]-this.x[i])*w;out.z=this.z[i]+(this.z[i+1]-this.z[i])*w;
        out.height=f.height(t);out.altitude=this.floor+out.height;
        out.speed=f.speed(t);out.climb=(f.height(b)-f.height(a))/span;
        out.heading=this.course+this.hand*f.turn(t);
        const rate=this.hand*(f.turn(b)-f.turn(a))/span;
        out.slope=Math.atan2(out.climb,out.speed);
        // Slow, level hulls hang on their lift jets. Above that they fly their nose.
        const attack=f.attack(t);
        out.lift=(1-smooth(16,46,out.speed))*(1-smooth(.5,1.2,attack));
        out.nose=(out.slope+attack)*(1-out.lift)+out.lift*(this.direction==='entry'?.02+attack*.4:.06);
        // A coordinated turn banks into itself. Roll with the hull upright only.
        const upright=Math.cos(Math.min(Math.PI,Math.abs(out.nose)));
        out.bank=Math.max(-.78,Math.min(.78,rate*2.5))*Math.max(0,upright);
        out.thrust=f.thrust(t);out.heat=f.heat(t);out.vapour=f.vapour(t);out.jets=f.jets?.(t)??0;
        out.side=this.hand*f.side(t);out.rise=f.rise(t);out.back=f.back(t);
        out.aimSide=this.hand*f.aimSide(t);out.aimRise=f.aimRise(t);out.aimBack=f.aimBack(t);
        out.fade=Math.min(1,t/.055,(1-t)/.075);
        return out;
    }
}
