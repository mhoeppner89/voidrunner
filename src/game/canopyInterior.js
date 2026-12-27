// The early hulls have solid bulkheads immediately under their glazing.
// Project a small recessed cabin within the existing pane draw. The seat,
// pilot and coaming shift against the frame as the camera moves around it.
// Mesh-space helmet centre and radius, then the bow axis and stripe colour.
const seats = new Map([
    ['VR_Canopy_jackal',             [[0, .621, .500, .164], 'z', 0xca3828]],
    ['VR_Canopy_maul',               [[0, .746, 3.44, .182], 'z', 0xe9a741]],
    ['VR_Canopy_reaver',             [[0, .743, 1.608, .142], 'z', 0xc12d22]],
    ['VR_Canopy_longshot',           [[-4.149, .982, -2.21, .176], 'z', 0xeb8024]],
    ['VR_Canopy_demon',              [[0, -.006, .189, .027], 'z', 0x429e91]],
    ['VR_Canopy_mule',               [[0, .135, .133, .016], 'z', 0xe4ac4f]],
    ['Iris canopy glass',            [[0, .656, -1.183, .166], '-z', 0xda4125]],
    ['VR_Canopy_wayfarer original reflective glass', [[.811,.055,0,.026], 'x', 0xef8134]],
    ['VR_Canopy_talon original reflective glass',    [[.196,.003,0,.024], 'x', 0xe1b962]],
    ['Vanguard concept inset pressure glazing', [[.780, -.010, 0, .019], 'x', 0xe1ad5d]],
]);

export function canopySeat(material) {
    return seats.get(material.name);
}

// Set on the individual hull, even if ejection precedes its first draw.
// Material.clone copies userData, so a wreck never empties the living ship.
export function vacateCanopy(material) {
    if (canopySeat(material)) (material.userData.crew ??= {value:1}).value = 0;
}

const varyings = /* glsl */ `
    varying vec3 cabinPoint;
    varying vec3 cabinEye;
`;
export function fitCanopy(shader, [centre, bow, stripe], material) {
    shader.uniforms.occupied = material.userData.crew ??= {value:1};
    shader.uniforms.seat = {value:centre};
    shader.uniforms.bowAxis = {value:bow==='x' ? 0 : bow==='z' ? 1 : -1};
    shader.uniforms.crown = {value:[(stripe>>16)/255, (stripe>>8&255)/255, (stripe&255)/255]};
    // Hulls and parents use uniform scale. The transposed rotation brings
    // the eye vector back into model space. Normalize after interpolation.
    shader.vertexShader = varyings + 'uniform vec4 seat; uniform float bowAxis;\n' + shader.vertexShader.replace(
        '#include <project_vertex>', /* glsl */ `#include <project_vertex>
        {
            vec3 p = (position - seat.xyz) / seat.w;
            vec3 e = (isOrthographic ? vec3(0.,0.,1.) : -mvPosition.xyz) * mat3(modelViewMatrix);
            cabinPoint = bowAxis==0. ? p.zyx : vec3(p.xy,p.z*bowAxis);
            cabinEye = bowAxis==0. ? e.zyx : vec3(e.xy,e.z*bowAxis);
        }`);
    shader.fragmentShader = varyings + 'uniform vec3 crown; uniform float occupied;\n' + shader.fragmentShader.replace(
        '#include <opaque_fragment>', /* glsl */ `
        {
            vec3 p=cabinPoint, e=normalize(cabinEye);
            float aa=clamp(length(fwidth(p))*.38,.025,.78);
            float depth=dot(p,e);
            vec3 ray=p-e*depth;
            vec3 iron=vec3(.039,.065,.092);
            // Side bolsters and harness are on the seat, behind the helmet.
            vec3 back=ray+vec3(0.,.65,1.3);
            back-=e*dot(back,e);
            float rest=max(max(abs(back.x)*.69,abs(back.z)*1.2),max(back.y*.63,-back.y*.28)+.12*abs(back.x));
            vec3 cabin=mix(vec3(.006,.010,.018),iron,1.-smoothstep(.85,1.1,rest));
            cabin+=vec3(.070,.058,.040)*(1.-smoothstep(.04,.12+aa,abs(rest-.93)));
            vec3 body=ray+vec3(0.,2.15,.12);
            body-=e*dot(body,e);
            float shoulder=length(body.xz*vec2(.55,.93));
            float pad=max(shoulder,.67*body.y+.32*shoulder);
            float belts=1.-smoothstep(.09,.16+aa,abs(abs(body.x)-.81+.14*body.y));
            float seam=1.-smoothstep(.05,.13+aa,abs(body.y-.98+.33*shoulder));
            vec3 suit=vec3(.019,.032,.055)+vec3(.145,.097,.054)*max(seam,belts*abs(e.z));
            suit+=vec3(.053,.081,.099)*smoothstep(.35,1.3,body.y);
            cabin=mix(cabin,suit,occupied*(1.-smoothstep(.87,1.+aa,pad)));
            // First intersection with the pressure helmet. A smoked visor,
            // brow seal, radio earcups and twin enamel stripes.
            float d=dot(ray,ray);
            vec3 h=ray+e*sqrt(max(0.,1.-d));
            float light=clamp(.53+.50*h.y+.19*h.x,.11,1.);
            float stripe=1.-smoothstep(.045,.088+aa*.65,abs(abs(h.x)-.18));
            vec3 helmet=mix(vec3(.291,.314,.327),crown*crown*.57,stripe)*light;
            float visor=max(abs(h.y+.03)-.40,.27-h.z);
            vec3 mirror=vec3(.002,.006,.014)+vec3(.04,.143,.21)*
                (1.-smoothstep(.018,.11+aa,abs(h.y-.15+.07*h.x)));
            helmet=mix(helmet,vec3(.012,.019,.027),1.-smoothstep(.05,.13+aa,visor));
            helmet=mix(helmet,mirror,1.-smoothstep(-.05,.01+aa,visor));
            float ear=abs(h.x)-.9;
            helmet=mix(helmet,iron, smoothstep(-.06,.0,ear));
            helmet+=vec3(.125,.116,.107)*smoothstep(.035,.07,ear);
            helmet*=1.-.77*step(h.y,-.35)*step(abs(h.x),.39);
            cabin=mix(cabin,helmet,occupied*(1.-smoothstep(1.-aa,1.+aa,d))*step(.0,depth));
            // Sloped instrument hood, with pin lights along its near edge.
            // Distance to the box in screen space, shortened in profile.
            vec3 dash=ray-vec3(0.,-2.37,3.55);
            dash-=e*dot(dash,e);
            float hood=max(abs(dash.x)*.42, dash.y*.66+.085*abs(dash.x)+abs(dash.z)*.42);
            float lamps=(1.-smoothstep(.024,.068+aa*.62,abs(dash.y-.48)))*
                step(.66,fract(2.2*dash.x))*step(abs(dash.x),1.85)*(1.-smoothstep(.15,.55,aa));
            vec3 controls=mix(vec3(.008,.015,.029),iron,smoothstep(.70,.80,hood));
            controls+=mix(vec3(.10,.51,.48),vec3(.85,.37,.09),step(0.,dash.x))*lamps*occupied;
            cabin=mix(cabin,controls,(1.-smoothstep(.92,1.+aa,hood))*smoothstep(1.7,2.7,p.z));
            // Broken sky reflections stay on the glass as the cabin moves.
            float grazing=1.-abs(dot(normal,normalize(vViewPosition)));
            float sweep=abs(.31*p.y+.079*p.z+.15*p.x-.52+.39*e.y);
            float sky=.007+.022*smoothstep(-1.6,1.4,p.y)+.11*grazing*grazing;
            sky+=.059*(1.-smoothstep(.015,.107+aa*.2,sweep));
            vec3 reflected=min(outgoingLight,vec3(1.4));
            // Argo's bow windows share this material with the raised bridge.
            vec3 glass=cabin*.83+vec3(.23,.59,1.)*sky+reflected*.47;
            outgoingLight=mix(glass,outgoingLight,smoothstep(196.,256.,dot(p,p)));
        }
        #include <opaque_fragment>`);
}
