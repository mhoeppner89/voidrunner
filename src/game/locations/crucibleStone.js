import * as T from 'three';
import {rockSurfaceMaps} from '../asteroidSurface.js';
import {seededRandom} from '../random.js';
import {crucibleRock} from './crucibleRock.js';

// Keep the flight mesh intact. Smooth normals give the three projections
// continuous weights even along the ceiling where the old UVs collapsed.
export function mineStone(group,lamps,impact){
    const geometry=crucibleRock().geometry.clone(),p=geometry.attributes.position;
    const normal=geometry.attributes.normal,colors=new Float32Array(p.count*3);
    const pos=new T.Vector3(),n=new T.Vector3(),v=new T.Vector3(),base=new T.Color();
    const sunDir=new T.Vector3(-.72,.69,.32).normalize(),sun=new T.Color();
    const rng=seededRandom('coppercut:basalt');
    for(let i=0;i<p.count;i++){
        pos.fromBufferAttribute(p,i);n.fromBufferAttribute(normal,i);
        const {x,y,z}=pos,skin=Math.hypot(x/910,y/590,z/1430);
        const outer=T.MathUtils.smoothstep(skin,.86,1)*T.MathUtils.smoothstep(n.dot(pos),0,440);
        const direct=Math.max(0,n.dot(sunDir)),grain=.75+.52*rng();
        const band=.5+.5*Math.sin(.033*y+.011*z+1.6*Math.sin(.008*x-.01*z));
        const bounce=Math.max(0,-n.y)*Math.max(0,1-Math.hypot(x,z)/640);
        base.setRGB(.006+.011*band+.021*bounce,.011+.009*band+.005*bounce,.028+.013*band);
        sun.setRGB(.018+.48*direct,.028+.30*direct,.061+.21*direct);
        base.lerp(sun,outer).multiplyScalar(grain);
        for(const lamp of lamps){
            const reach=lamp.reach,dist=v.set(lamp.p[0]-x,lamp.p[1]-y,lamp.p[2]-z).length();
            if(dist>=reach)continue;
            const face=Math.max(.24,n.dot(v.multiplyScalar(1/Math.max(1,dist))));
            const pool=(1-dist/reach)**2*face*lamp.intensity;
            if(lamp.warm){
                base.r+=pool*1.1;base.g+=pool*.25;base.b+=pool*.036;
            }else{
                base.r+=pool*.19;base.g+=pool*.63;base.b+=pool*.91;
            }
        }
        // The underside of the drum occludes the high work lights.
        if(y < -160)base.multiplyScalar(.36+.64*T.MathUtils.smoothstep(x*x+z*z,45*45,127*127));
        base.toArray(colors,i*3);
    }
    geometry.setAttribute('color',new T.BufferAttribute(colors,3));
    const mat=new T.MeshBasicMaterial({vertexColors:true,fog:false});
    mat.onBeforeCompile=shader=>{
        shader.uniforms.uMineRock={value:rockSurfaceMaps().detail};
        shader.uniforms.uMineImpact={value:impact};
        const vary='varying vec3 vMineStone,vMineBlend;\n';
        shader.vertexShader=vary+'uniform vec4 uMineImpact;\n'+shader.vertexShader.replace('#include <color_vertex>',`
            #include <color_vertex>
            vMineStone=position;
            vec3 w=normal*normal;
            w*=w;
            vMineBlend=w/(w.x+w.y+w.z);
            vec3 offset=position-uMineImpact.xyz;
            float falloff=max(0.,1.-dot(offset,offset)/36000.);
            vColor.rgb+=vec3(1.7,.34,.042)*falloff*falloff*uMineImpact.w;
        `);
        shader.fragmentShader=vary+'uniform sampler2D uMineRock;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
            #include <color_fragment>
            vec3 p=vMineStone;
            vec3 q=p/237.;
            vec4 rock=texture2D(uMineRock,q.zy)*vMineBlend.x+
                      texture2D(uMineRock,q.xz)*vMineBlend.y+
                      texture2D(uMineRock,q.xy)*vMineBlend.z;
            float slope=rock.g-rock.b;
            float bed=p.y+.15*p.z+.08*p.x+20.*sin(.011*p.x+.007*p.z);
            float seam=abs(fract((bed+28.*rock.r)/143.)-.5)*143.;
            float pocket=smoothstep(.04,.82,sin(p.x*.008+p.z*.013)+.45*sin(p.z*.035-p.y*.011));
            float copper=(1.-smoothstep(1.,9.,seam))*pocket;
            float shade=clamp(.05+rock.r*1.85+1.9*slope,.18,2.)*(1.-.72*rock.a);
            diffuseColor.rgb*=shade;
            diffuseColor.rgb+=vec3(.69,.175,.023)*copper*(.11+rock.a+max(0.,slope*3.));
        `);
    };
    const mesh=new T.Mesh(geometry,mat);mesh.name='Basalt, copper seams and baked work lights';group.add(mesh);
}

export function mineSurfaceSampler(){
    const rock=new T.Mesh(crucibleRock().geometry,new T.MeshBasicMaterial({side:T.DoubleSide}));
    const ray=new T.Raycaster(),dir=new T.Vector3(),origin=new T.Vector3();
    return {
        hit(from,direction,max=2200){
            ray.set(origin.fromArray(from),dir.fromArray(direction).normalize());ray.far=max;
            return ray.intersectObject(rock,false)[0]?.point?.toArray();
        },
        dispose(){rock.material.dispose();}
    };
}
