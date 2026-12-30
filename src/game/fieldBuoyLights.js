import * as THREE from 'three';
import {BUOY_CHARGE, BUOY_WINDOW} from './fieldLanes.js';
import {createFlightEffectMaterial} from './flightDepth.js';

// Keep the Nav atlas and faction enamel. Only these masts get a new lamp
// circuit. The lens, the collars along the shaft and the rim of the ballast
// are all shaded on the actual metal, including on a close fly-by.
function buoyPaint(source, lamps) {
    const paint = source.clone();
    paint.userData = {borrowedTextures:true};
    paint.customProgramCacheKey = () => 'field-buoys-' + lamps.length;
    paint.onBeforeCompile = shader => {
        source.onBeforeCompile(shader);
        shader.uniforms.beaconFlash = {value:0};
        shader.uniforms.lamps = {value:lamps};
        shader.vertexShader = `
            uniform vec4 lamps[${lamps.length}];
            varying vec4 lamp;
            varying vec3 mast;
        ` + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
            lamp = lamps[gl_InstanceID];
            mast = position;`);
        shader.fragmentShader = 'varying vec4 lamp; varying vec3 mast;\n' +
            shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
            float y = mast.y;
            float lens = float(vMapUv.x > .875 && vMapUv.y > .75);
            float light = 3.5*lens + .16*smoothstep(14.,16.8,y);
            if (lamp.w >= 0.) {
                // Six sections between the ferrules, lit from the base up.
                float section = (y + 11.55) / 3.85;
                float bar = 1. - smoothstep(.08,.15,abs(fract(section)-.19));
                if (section >= 0. && section < 6. && length(mast.xz) < 1.24)
                    light += bar * clamp(lamp.w*6. - floor(section),0.,1.) * 2.5;
                light += 1.8 * (1.-smoothstep(.15,.32,abs(y+13.18)));
            }
            totalEmissiveRadiance += light * lamp.rgb;`);
    };
    return paint;
}

// Integrate unresolved lights over a few pixels. The two samples per mast
// share the exact same power and colour as the lens and its lower repeater.
function glints(count, lamps) {
    return createFlightEffectMaterial({
        uniforms:{lamps:{value:lamps}, height:{value:1}},
        transparent:true, blending:THREE.AdditiveBlending, depthWrite:false,
        vertexShader:`
            uniform vec4 lamps[${count}];
            uniform float height;
            varying vec3 power;
            void main() {
                vec4 lamp = lamps[gl_VertexID / 2];
                bool tip = gl_VertexID % 2 == 0;
                vec3 p = (modelViewMatrix * vec4(position,1.)).xyz;
                float d = length(p);
                float scale = height * projectionMatrix[1][1] * .5 / max(1.,-p.z);
                float strength = tip ? 1. : (lamp.w < 0. ? 0. : .68);
                power = lamp.rgb * strength * (1.-smoothstep(3200.,6400.,d));
                // Keep the glow at the near surface, behind foreground objects.
                p *= 1. - min(.5,(tip ? 1.28 : 4.1)/max(1.,d));
                gl_Position = projectionMatrix * vec4(p,1.);
                gl_PointSize = min(80.,(tip ? 13. : 9.) + scale * 10.);
            }`,
        fragmentShader:`
            varying vec3 power;
            void main() {
                vec2 q = abs(gl_PointCoord-.5)*2.;
                float r = dot(q,q);
                float glow = .36*exp(-4.8*r) + 2.7*exp(-54.*r);
                float glint = max(0.,1.-q.y*13.) * max(0.,1.-q.x);
                gl_FragColor = vec4(power*(glow+.75*glint),1.);
                #include <colorspace_fragment>
            }`,
    });
}

const flash = t => Math.max(0, 1-Math.abs(t-.13)/.13);

export class FieldBuoyLights extends THREE.Points {
    constructor(routes, masts, beacons) {
        const lamps = masts.map(() => new THREE.Vector4());
        const geometry = new THREE.BufferGeometry();
        const positions = new THREE.BufferAttribute(new Float32Array(6*masts.length),3);
        // Store only short offsets in GPU floats, even in distant systems.
        const origin = masts[0].position.clone();
        const point = new THREE.Vector3();
        const poses = [];
        for (let i=0; i<masts.length; i++) {
            const mast = masts[i];
            const pose = new THREE.Matrix4().compose(point.subVectors(mast.position,origin),mast.quaternion,mast.scale);
            poses.push(pose);
            point.set(0,17.2,0).applyMatrix4(pose).toArray(positions.array,6*i);
            point.set(0,-13.18,0).applyMatrix4(pose).toArray(positions.array,6*i+3);
        }
        geometry.setAttribute('position',positions);
        super(geometry,glints(masts.length,lamps));
        this.name = 'Field buoy lamps';
        this.position.copy(origin);
        this.routes = routes;
        this.lamps = lamps;
        this.viewport = new THREE.Vector4();
        this.update(undefined,0);

        // Leave the normal collision-sized proxies in place until the GLB
        // arrives. BeaconModels owns its geometry and atlas for this flight.
        beacons.ready.then(() => {
            if (beacons.closed || !beacons.model) return;
            const nav = masts[0].getObjectByName('Nav').children[0];
            const batch = new THREE.InstancedMesh(nav.geometry,buoyPaint(nav.material,lamps),masts.length);
            batch.name = 'Field navigation masts';
            for (let i=0; i<masts.length; i++) {
                batch.setMatrixAt(i,poses[i]);
                masts[i].removeFromParent();
            }
            this.add(batch);
        });
    }
    raycast() {}
    onBeforeRender(renderer) {
        this.material.uniforms.height.value = renderer.getCurrentViewport(this.viewport).w;
    }
    update(charge, now) {
        let i=0;
        for (let r=0; r<this.routes.length; r++) {
            const route = this.routes[r];
            const active = charge?.id === route.id && now < charge.until;
            for (let j=0; j<route.marks.length; j++,i++) {
                const lamp = this.lamps[i];
                const delay = j < 2 ? 0 : .32;
                if (!active) {
                    const glow = route.secluded ? .018 : .19 + .85*flash((now+2.4-delay)%2.4);
                    lamp.set(glow,.42*glow,.095*glow,-1);
                } else if (now < charge.readyAt) {
                    const progress = 1-(charge.readyAt-now)/BUOY_CHARGE;
                    const glow = .92 + 1.65*flash((progress*BUOY_CHARGE+1-delay)%1);
                    lamp.set(glow,.285*glow,.018*glow,progress);
                } else {
                    const elapsed = now-charge.readyAt;
                    const t = (elapsed+2-delay)%2;
                    const glow = 1.15 + flash(t) + flash(t-.34) + 1.6*Math.max(0,1-elapsed*3);
                    lamp.set(.025*glow,.86*glow,glow,Math.min(1,(charge.until-now)/BUOY_WINDOW*6));
                }
            }
        }
    }
}
