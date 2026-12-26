import {AdditiveBlending,Mesh,PlaneGeometry,ShaderMaterial,Vector3,Vector4} from 'three';

// One depth-tested sheet in the actual opening. The centre is almost clear
// at rest. The hull occludes the wave until it passes behind the threshold.
export function dockShield(scene,{x,z,w,h,cut=0,sill=0,arch,open=false}){
    const height=h-sill;
    const crossing=new Vector3();
    const material=new ShaderMaterial({
        transparent:true,depthWrite:false,blending:AdditiveBlending,
        uniforms:{
            aperture:{value:new Vector4(w/2,height/2,cut,.56*cut)},
            profile:{value:new Vector3(arch?h*arch[0]:0,arch?h*arch[1]:0,open?1:0)},
            crossing:{value:crossing}
        },
        vertexShader:`
            varying vec2 p;
            void main(){
                p=position.xy;
                gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
            }`,
        fragmentShader:`
            uniform vec4 aperture;
            uniform vec3 crossing,profile;
            varying vec2 p;
            void main(){
                // Helix has clipped corners and a shallower bevel at the sill.
                vec2 d=aperture.xy-abs(p);
                float bevel=p.y>0.?aperture.z:aperture.w;
                float edge=min(min(d.x,d.y),.7071*(d.x+d.y-bevel));
                float y=p.y+aperture.y;
                if(profile.y>0.&&y>profile.x){
                    // Above the spring line the field follows the arch.
                    vec2 q=vec2(p.x/aperture.x,(y-profile.x)/profile.y);
                    edge=min(edge,(1.-length(q))*profile.y);
                }
                if(edge<0.)discard;
                float rim=1.-smoothstep(0.,1.35,edge);
                float light=.009+.115*rim*rim+.42*(1.-smoothstep(.02,.16,edge));
                // A freestanding emitter has no upper jamb.
                if(profile.z>0.)light*=1.-smoothstep(2.4,5.2,y);
                if(crossing.z>0.){
                    float t=crossing.z;
                    float r=length((p-crossing.xy)*vec2(.92,1.14));
                    float front=r-t*9.;
                    float crest=1.-smoothstep(.035,.38,abs(front));
                    float wake=1.-smoothstep(.0,1.3,abs(front+.82));
                    light+=(.34*crest+.13*wake)*smoothstep(0.,.16,t)*(1.-smoothstep(.5,1.,t));
                }
                gl_FragColor=vec4(.16,.71,1.,light);
            }`
    });
    const field=new Mesh(new PlaneGeometry(w,height),material);
    field.name='atmospheric-shield';
    field.position.set(x,sill+height/2,z);
    scene.add(field);

    // Advance from bow contact to the fading wake in either direction.
    // Deriving this from distance also handles paused or skipped frames.
    return (position,tall,long,inbound)=>{
        if(!position){crossing.z=0;return;}
        const travel=(position.z-z)*(inbound?1:-1);
        const t=(travel+long*.5)/(long*.5+(inbound?Math.min(-z-2,14):19));
        crossing.set(position.x-x,position.y+tall*.5-field.position.y,t>0&&t<1?t:0);
    };
}
