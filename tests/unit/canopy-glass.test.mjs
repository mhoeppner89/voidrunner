import test from 'node:test';
import assert from 'node:assert/strict';
import {Color,CustomBlending,Group,PerspectiveCamera,Vector3,Vector4} from 'three';
import {SHIPS} from '../../src/game/data.js';
import {HestiaFlight} from '../../src/game/cockpits/hestiaFlight.js';
import {CanopyGlass,canopyPanes} from '../../src/game/cockpits/canopyGlass.js';
import {WIDTH,CX,at} from '../../src/game/cockpits/flightDeckKit.js';

const hulls=Object.values(SHIPS).filter(ship=>!ship.npcOnly).map(ship=>ship.id);
function seat(t){
    const deck=new HestiaFlight({},{root:new Group(),mountStick(){}});
    t.after(()=>deck.dispose());
    return deck;
}
const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
const triangles=panes=>panes.flatMap(({loop,centre})=>loop.map((p,i)=>[centre,p,loop[(i+1)%loop.length]]));

test('the glass fills every opening of all playable canopies without folds or gaps',async t=>{
    const deck=seat(t);
    for(const id of hulls){
        await deck.select('opus',id);
        const panes=canopyPanes(deck.current.userData.canopy);
        for(const {loop,centre} of panes){
            const turns=loop.map((p,i)=>cross(p,loop[(i+1)%loop.length],centre)).filter(v=>Math.abs(v)>1);
            assert.ok(turns.every(v=>v*turns[0]>0),id+' folds a pane at '+centre.map(Math.round));
        }
        const all=triangles(panes),missing=[];
        for(let y=4;y<560;y+=12)for(let x=4;x<WIDTH;x+=12){
            const p=[x+.31,y+.17];
            if(!all.some(([a,b,c])=>{
                const u=cross(a,b,p),v=cross(b,c,p),w=cross(c,a,p);
                return u>=0&&v>=0&&w>=0||u<=0&&v<=0&&w<=0;
            }))missing.push(p.map(Math.round));
        }
        assert.deepEqual(missing.slice(0,6),[],id+' leaves '+missing.length+' samples open');
    }
});

test('the film sits behind the frame, faces the pilot and never writes coverage',async t=>{
    const deck=seat(t),{glass}=deck;
    assert.equal(glass.mesh.visible,false);
    for(const id of hulls){
        await deck.select('opus',id);
        const {position,normal,pane}=glass.mesh.geometry.attributes,p=new Vector3(),n=new Vector3();
        assert.equal(glass.mesh.visible,true,id);
        assert.ok(position.count<320,id);
        for(let i=0;i<position.count;i++){
            p.fromBufferAttribute(position,i);n.fromBufferAttribute(normal,i);
            assert.ok(p.z<=-1200,id+' cuts through its struts');
            assert.ok(Math.abs(n.length()-1)<1e-4,id);
            assert.ok(pane.getX(i)>=0&&pane.getX(i)<=1,id);
        }
        // The front light faces aft. Its middle carries the clear weight.
        p.fromBufferAttribute(position,0);n.fromBufferAttribute(normal,0);
        assert.ok(n.dot(p)<0,id);
        assert.equal(pane.getX(0),1,id);
    }
    const {material}=glass;
    assert.equal(material.blending,CustomBlending);
    assert.equal(material.depthWrite,false);
    assert.match(material.fragmentShader,/gl_FragColor=vec4\(max\(light,0\.\),0\.\)/);
    await deck.select('paint','wayfarer');
    assert.equal(glass.mesh.visible,false);
});

test('reflections follow the ship and lamps without allocating or lingering',()=>{
    const glass=new CanopyGlass(),eye=new PerspectiveCamera(50,16/9,1,4000),camera=new PerspectiveCamera(70,16/9,1,4000);
    glass.fit({profile:[[497,531,1036],[22,172,652],[332,78,636],[CX,78,636]]});
    const sky={},glows=[{position:new Vector4(0,0,-40,90),light:new Color(2,1,.5)}];
    const view={camera,systemId:'helios',gateSkies:{targets:new Map([['helios',{texture:sky}]])},
        flightLighting:{sun:new Vector3(1,0,0)},sunLight:{color:new Color(1,.9,.8)},localOptics:{glows}};
    camera.rotation.y=-Math.PI/2;camera.updateMatrixWorld();camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    glass.update(view,eye,1,1/60);
    const u=glass.material.uniforms;
    assert.equal(u.sky.value,sky);
    // Looking straight at the sun after a quarter turn.
    assert.ok(u.sun.value.z<-.999);
    assert.equal(u.power.value.x,1);
    const lamp=u.lampAt.value[0];
    assert.ok(lamp.w>.9);
    glows.length=0;
    glass.update(view,eye,0,1/60);
    assert.ok(lamp.w>0&&lamp.w<.9,'the pane fades instead of dropping a frame');
    assert.ok(u.power.value.x>0&&u.power.value.x<1);
    for(let i=0;i<60;i++)glass.update(view,eye,0,1/60);
    assert.equal(lamp.w,0);
    glows.push({position:new Vector4(0,0,-40,90),light:new Color(2,1,.5)});
    glass.update({...view,reducedHyperdriveMotion:true},eye,0,1/60);
    assert.equal(lamp.w,0,'reduced effects keep the glass still');
    let released=0;
    glass.mesh.geometry.addEventListener('dispose',()=>released++);
    glass.material.addEventListener('dispose',()=>released++);
    glass.map.addEventListener('dispose',()=>released++);
    glass.dispose();
    assert.equal(released,3);
});

test('a lamp keeps its place on screen between the flight and seat lenses',()=>{
    const glass=new CanopyGlass(),eye=new PerspectiveCamera(42,16/9,1,4000),camera=new PerspectiveCamera(75,16/9,1,4000);
    const p=new Vector3(14,-6,-40),screen=p.clone().applyMatrix4(camera.projectionMatrix);
    const seen=glass.seat(p.x,p.y,p.z,{camera},eye).clone().multiplyScalar(100).applyMatrix4(eye.projectionMatrix);
    assert.ok(Math.abs(seen.x-screen.x)<1e-6&&Math.abs(seen.y-screen.y)<1e-6);
    assert.ok(at(CX,425,900).z<0);
    glass.dispose();
});
