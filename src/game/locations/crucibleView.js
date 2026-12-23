import * as T from 'three';
import {paintTexture} from './crucibleKit.js';
import {mineStone,mineSurfaceSampler} from './crucibleStone.js';
import {buildMineWorks} from './crucibleWorks.js';
import {machineWorks} from './crucibleMachinery.js';

export function createCrucible(group,phone){
    const metal=new T.MeshBasicMaterial({vertexColors:true,map:paintTexture(),fog:false});
    const sampler=mineSurfaceSampler();
    const {lamps,gas,kit}=buildMineWorks(group,metal,sampler,phone);
    const impact=new T.Vector4(0,0,0,0);
    mineStone(group,lamps,impact);
    const animate=machineWorks(group,metal,sampler,phone,impact,kit);
    kit.finish();
    sampler.dispose();
    function update(time){
        animate(time);
        gas.material.opacity=.068+.019*Math.sin(time*1.4)+.007*Math.sin(time*3.1);
        gas.scale.x=76+7*Math.sin(time*.6);
    }
    update(0);return {update};
}
