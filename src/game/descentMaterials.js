// The port never moves against the sun. Rasterise the actual buildings once,
// looking along the light. Terrain, water and roofs share this 144 KiB map.
// No per-frame shadow pass, depth readback or additional scene lights.
import * as THREE from 'three';

const SIDE=384,SPAN=176,CEILING=64;
export function bakePortShadow({position,index},sun,ground,uniforms){
    const scale=SIDE/SPAN,dx=sun.x/sun.y,dz=sun.z/sun.y;
    uniforms.uPortLight.value.set(dx,ground,dz);
    const points=new Float32Array(position.length),pixels=new Uint8Array(SIDE*SIDE);
    for(let i=0;i<points.length;i+=3){
        const y=position[i+1];
        points[i]=(position[i]-(y-ground)*dx)*scale+SIDE/2-.5;
        points[i+1]=(position[i+2]-(y-ground)*dz)*scale+SIDE/2-.5;
        points[i+2]=Math.min(255,Math.max(0,y*255/CEILING));
    }
    for(let i=0;i<index.length;i+=3){
        const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3;
        const x=points[a],y=points[a+1],z=points[a+2];
        const bx=points[b]-x,by=points[b+1]-y,cx=points[c]-x,cy=points[c+1]-y;
        const area=bx*cy-cx*by;
        if(Math.abs(area)<.001)continue;
        const x0=Math.max(0,Math.ceil(x+Math.min(0,bx,cx))),x1=Math.min(SIDE-1,Math.floor(x+Math.max(0,bx,cx)));
        const y0=Math.max(0,Math.ceil(y+Math.min(0,by,cy))),y1=Math.min(SIDE-1,Math.floor(y+Math.max(0,by,cy)));
        // Solve each row for the pixels inside. A long, slanted shadow fills only
        // a sliver of its bounds.
        const lu=cy/area,mu=-by/area,hu=(points[b+2]-z)*lu+(points[c+2]-z)*mu;
        for(let v=y0;v<=y1;v++){
            const l0=(-x*cy-(v-y)*cx)/area,m0=(bx*(v-y)+by*x)/area;let from=x0,to=x1;
            for(const [k,base] of [[lu,l0],[mu,m0],[-lu-mu,1-l0-m0]]){
                if(k>1e-9)from=Math.max(from,Math.ceil(-base/k-1e-6));
                else if(k<-1e-9)to=Math.min(to,Math.floor(-base/k+1e-6));
                else if(base<-1e-6)to=-1;
            }
            const h0=z+(points[b+2]-z)*l0+(points[c+2]-z)*m0;
            for(let u=from,i=v*SIDE+from;u<=to;u++,i++){const h=h0+hu*u;if(h>pixels[i])pixels[i]=Math.round(h);}
        }
    }
    const texture=new THREE.DataTexture(pixels,SIDE,SIDE,THREE.RedFormat);
    texture.name='Port solar depth';
    texture.minFilter=texture.magFilter=THREE.LinearFilter;
    texture.needsUpdate=true;
    uniforms.uPortShadow.value=texture;
}

export const PORT_SHADOW=`
uniform sampler2D uPortShadow;
uniform vec3 uPortLight;
float portShade(vec3 p){
    vec2 uv=(p.xz-(p.y-uPortLight.y)*uPortLight.xz)/${SPAN.toFixed(1)};
    float edge=max(abs(uv.x),abs(uv.y));
    if(edge>=.5)return 0.;
    // Filter coverage, never the height of a roof with the empty sky.
    vec2 grid=(uv+.5)*${SIDE.toFixed(1)}-.5,v=fract(grid);
    ivec2 ij=ivec2(clamp(floor(grid),vec2(0.),vec2(${(SIDE-2).toFixed(1)})));
    vec4 depth=vec4(texelFetch(uPortShadow,ij,0).r,texelFetch(uPortShadow,ij+ivec2(1,0),0).r,
                    texelFetch(uPortShadow,ij+ivec2(0,1),0).r,texelFetch(uPortShadow,ij+ivec2(1,1),0).r);
    vec4 mask=smoothstep(.15,.55,depth*${CEILING.toFixed(1)}-p.y);
    vec2 row=mix(mask.xz,mask.yw,v.x);
    return mix(row.x,row.y,v.y)*(1.-smoothstep(.42,.5,edge));
}
`;

// The last seconds of the approach resolve individual panels, glasshouse
// frames, floodlit office bands and the paint of the landing deck. Filter the
// thin marks at screen scale to keep them from sparkling during the turn.
export const PORT_FINISH=`
float stripe(float d,float halfWidth,float px){
    return 1.-smoothstep(max(0.,halfWidth-px),halfWidth+px,abs(d));
}
vec3 runway(vec2 p,float px,vec3 base){
    float r=length(p);
    vec2 a=abs(p);
    float axis=min(a.x,a.y),side=max(a.x,a.y);
    // Flat sides parallel to the actual edge of the pad.
    float shell=max(side,.8660254*side+.5*axis);
    vec2 seams=abs(fract(p*vec2(.65,1.3)+.5)-.5);
    float fine=1.-smoothstep(.055,.20,px);
    vec3 paint=base*(.79+.30*hash(floor(p*vec2(.65,1.3)+.5)));
    paint*=1.-fine*.32*stripe(min(seams.x,seams.y),.016,px);
    paint*=1.-.44*smoothstep(3.88-px,3.88+px,shell);
    paint*=1.-.36*stripe(r-2.27,.063,px);
    float dashes=step(.16,fract(axis*1.7));
    vec3 white=vec3(.77,.77,.62),gold=vec3(1.,.51,.07);
    float mask=stripe(r-1.80,.11,px)*smoothstep(.18,.22,axis);
    mask=max(mask,stripe(axis,.14,px)*stripe(side-2.53,.68,px));
    mask=max(mask,stripe(shell-3.52,.053,px)*mix(.4,dashes,fine));
    paint=mix(paint,gold,mask);
    float band=stripe(shell-3.82,.047,px);
    band=max(band,stripe(a.x-1.19,.095,px)*stripe(a.y-2.45,.42,px));
    band=max(band,stripe(abs(p.x)*.59+p.y-2.90,.102,px)*step(a.x,.65));
    paint=mix(paint,white,band);
    // Heat staining and wear along the touchdown axis.
    float wear=grain(p*.53,0.);
    return paint*(.72+.40*wear)*(.58+.42*smoothstep(.15,1.65,r+wear*.48));
}
vec3 cladding(vec3 n,vec3 view,float sun,float px){
    vec3 paint=vPaint.rgb,light=vec3(0.);
    float shadow=portShade(vPlace+n*.18);
    float sky=.80+.57*n.y;
    float spec=pow(max(0.,dot(n,normalize(uSun-view))),21.);
    vec2 uv=vSurface.xy;
    if(vSurface.z>3.5){
        vec2 joint=abs(fract(uv*vec2(4.,2.)+.5)-.5);
        float glint=max(dot(uSun,reflect(view,n)),0.);
        float silver=1.-.69*stripe(min(joint.x,joint.y),.016,px*.4);
        light=silver*(vec3(.11,.23,.32)+vec3(.38,.57,.72)*uv.y+uGroundSun*pow(glint,26.));
        paint*=silver*.24;
    }else if(vSurface.z>2.5){
        paint=runway(uv,px,paint);
        spec*=.25;
    }else if(vSurface.z>1.5){
        // Insulated glass and shell panels separated by meridian ribs.
        vec2 d=abs(fract(uv+.5)-.5);
        vec2 w=max(fwidth(uv),vec2(.002));
        float upright=stripe(d.x,.036,w.x*.55)*(1.-smoothstep(.28,.65,w.x));
        float rib=max(upright,stripe(d.y,.041,w.y*.55)*(1.-smoothstep(.34,.85,w.y)));
        float glancing=pow(1.-clamp(-dot(view,n),0.,1.),3.);
        paint*=.86+.25*hash(floor(uv));
        paint=mix(paint,paint*.21,rib);
        light+=(.07+glancing)*uGroundSky*(1.-rib);
        light+=uLampColour*vPaint.a*.4*step(.70,hash(floor(uv)))*stripe(uv.y-.82,.07,w.y)*(1.-upright);
        spec*=1.6*(1.-rib);
    }else if(vSurface.z>.5){
        // Lower wall recesses, eaves, edge plates and window strips.
        vec2 edge=min(uv,1.-uv);
        vec2 fw=max(fwidth(uv),vec2(.001));
        float trim=max(stripe(edge.x,.046,fw.x*.52),stripe(edge.y,.081,fw.y*.52));
        paint*=.74+.26*smoothstep(.0,.32,edge.y);
        paint*=1.-.37*trim*(1.-smoothstep(.20,.65,max(fw.x,fw.y)));
        if(vPaint.a>0.&&abs(n.y)<.65){
            vec2 q=vec2(dot(vPlace.xz,normalize(vec2(n.z,-n.x)+.0001))/.53,vPlace.y/.75);
            vec2 id=floor(q),w=fwidth(q),f=abs(fract(q)-.5);
            float far=smoothstep(.39,1.20,max(w.x,w.y));
            float row=stripe(f.y,.235,w.y*.46);
            float pane=row*stripe(f.x,.33,w.x*.46);
            float on=step(.54,hash(id+floor(dot(n.xz,vec2(3.,7.))*2.)));
            float visible=smoothstep(.02,.075,min(edge.x,edge.y));
            paint*=1.-visible*mix(row*.34+pane*.44,.30,far);
            vec3 lamp=mix(uLampColour,vec3(.39,.75,.98),.65*step(.74,hash(vec2(floor(q.y*.5),floor(vPlace.x*.12)))));
            light+=lamp*vPaint.a*visible*mix(pane*on*(.64+.88*hash(id+5.)),.155,far)*1.14;
        }
    }
    return paint*(uGroundSun*sun*.49*(1.-.94*shadow)+uGroundSky*sky*(1.-.23*shadow))
        +uGroundSun*.21*spec*sun*(1.-shadow)+light;
}
`;
