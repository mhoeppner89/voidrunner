import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {stationModel} from '../helpers/station-model.mjs';
import {LOCATIONS} from '../../src/game/data.js';
import {stationModelId} from '../../src/game/stationTemplates.js';
import {stationVisualSurfaceRadius} from '../../src/game/stationTraffic.js';
import {addPortLaunch,updatePortLaunch,PORT_LOCKS} from '../../src/game/portLaunch.js';
import {freezeStaticTransforms} from '../../src/game/renderWork.js';

const ports = Object.values(LOCATIONS).filter(l=>l.kind==='station' && PORT_LOCKS[stationModelId(l)]);
test('interterminal launches board at both ends, turn thrust around and remain on their assigned deck',()=>{
    for(const port of ports){
        const id=stationModelId(port),root=new T.Group();
        const line=addPortLaunch(root,id,stationVisualSurfaceRadius(port.id)/100);
        freezeStaticTransforms(root);
        const {car,base,s,left,right,y,z,run}=line;
        assert.ok(base.count<=base.instanceMatrix.count);
        base.computeBoundingBox();
        assert.ok(base.boundingBox.min.x>=left-3 && base.boundingBox.max.x<=right+3 && base.boundingBox.max.z<z+2 && base.boundingBox.min.z>z-10,id+' fixtures');
        // One rigid, opaque draw. Check actual extents against the dimensions
        // used by the swept-volume test, including the four thruster pods.
        assert.ok(car.isMesh && !car.isInstancedMesh && !car.children.length && !car.material.transparent);
        assert.ok(car.geometry.index.count/3<3000);
        car.geometry.computeBoundingBox();
        const {min,max}=car.geometry.boundingBox;
        assert.ok(min.x>=-1.85 && max.x<=1.85 && max.x-min.x>3.4);
        assert.ok(min.y===0 && max.y<=1.19 && min.z>=-.77 && max.z<=.77);
        assert.ok(car.scale.equals(new T.Vector3(s,s,s)));
        const lights=car.geometry.attributes.ferryLight;
        const ends=new Set();
        for(let i=0;i<lights.count;i++){
            const jet=lights.getY(i);
            if(!jet)continue;
            assert.equal(Math.sign(car.geometry.attributes.position.getX(i)),jet);
            ends.add(jet);
        }
        assert.equal(ends.size,2);
        const leg=run+5.5;
        for(const home of [false,true]){
            const from=home?right:left,to=home?left:right;
            const start=2*leg-line.phase+(home?leg:0);
            let last=from;
            for(let k=0;k<=180;k++){
                const t=k*leg/180;
                updatePortLaunch(line,start+t);
                const p=new T.Vector3().setFromMatrixPosition(car.matrix);
                assert.ok((p.x-last)*(to-from)>=-1e-8 && Math.abs(last-p.x)<2.1);
                last=p.x;
                if(t>run && k<180){
                    assert.equal(line.dock,home?0:1);
                    assert.equal(line.drive.value,0);
                    assert.ok(Math.abs(p.x-to)<1e-6 && Math.abs(p.y-y)<1e-6 && Math.abs(p.z-z)<1e-6);
                }
                if(t>run*.12 && t<run*.88 && Math.abs(t/run-.5)>.02){
                    assert.equal(Math.sign(line.drive.value),Math.sign((from-to)*(.5-t/run)),id+' thrust follows acceleration');
                }
                if(Math.abs(p.x-from)>1 && Math.abs(p.x-to)>1){
                    assert.ok(p.y>y+.42*s && p.z>z+.54*s,id+' lifted before crossing');
                }
            }
        }
    }
});

test('both passenger stops meet the actual hull and the swept passenger cabin clears the hull',()=>{
    const checked=new Set(),tri=new T.Triangle(),matrix=new T.Matrix4(),ray=new T.Raycaster();
    for(const port of ports){
        const id=stationModelId(port);
        if(checked.has(id))continue;
        checked.add(id);
        const hull=stationModel(port.id,{authored:true});
        hull.scale.setScalar(1);hull.position.setScalar(0);hull.updateMatrixWorld(true);
        const {base,left,right,y,z,s}=addPortLaunch(new T.Group(),id,stationVisualSurfaceRadius(port.id)/100);
        base.updateMatrix();const inverse=base.matrix.clone().invert();
        const [,,,a,b,,sill=y]=PORT_LOCKS[id];
        for(const [x,wall] of [[left,a],[right,b]]){
            ray.set(new T.Vector3(x,sill,z+1).applyMatrix4(base.matrix),new T.Vector3(0,0,-1).transformDirection(base.matrix));
            const depth=ray.intersectObject(hull,true)[0]?.point.applyMatrix4(inverse).z;
            assert.ok(Math.abs(depth-wall)<.24*s,id+' lock at '+wall+' vs surface '+depth);
        }
        const sweep=new T.Box3(new T.Vector3(left-1.85*s,y,z-.77*s),new T.Vector3(right+1.85*s,y+1.97*s,z+2.17*s));
        hull.traverse(o=>{
            if(!o.isMesh)return;
            matrix.multiplyMatrices(inverse,o.matrixWorld);
            const {index,attributes:{position:p}}=o.geometry;
            for(let j=0;j<(index?.count??p.count);j+=3){
                tri.a.fromBufferAttribute(p,index?index.getX(j):j).applyMatrix4(matrix);
                tri.b.fromBufferAttribute(p,index?index.getX(j+1):j+1).applyMatrix4(matrix);
                tri.c.fromBufferAttribute(p,index?index.getX(j+2):j+2).applyMatrix4(matrix);
                assert.ok(!sweep.intersectsTriangle(tri),id+' crosses '+o.parent.name);
            }
        });
    }
    assert.equal(checked.size,Object.keys(PORT_LOCKS).length);
});
