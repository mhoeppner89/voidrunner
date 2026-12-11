import * as THREE from 'three';

// Top faces of the painted landing pads, in original image UVs (top left).
// These stay fixed to the artwork when a ship flies away or an editor moves it.
export const CONCOURSE_PADS=Object.freeze({
 'wardstone-wardstone-keep':[[.29,.72],[.72,.72],[.83,.85],[.175,.85]],
 'whitewater-loadout':[[.162,.752],[.83,.752],[.968,.919],[.032,.919]],
 'lumen-lumen-promenade':[[.176,.696],[.825,.696],[.971,.906],[.03,.906]],
 'braidwater-locks':[[.2,.712],[.8,.712],[.968,.911],[.032,.911]],
 'common-tank-pier':[[.179,.732],[.82,.732],[.981,.92],[.019,.92]],
 'beacon-hold':[[.163,.704],[.836,.704],[.978,.909],[.023,.909]],
 'clean-berth':[[.182,.695],[.821,.695],[.97,.891],[.026,.891]],
 'harrow-range-office':[[.175,.712],[.824,.712],[.972,.896],[.029,.896]],
 'injector-bank':[[.186,.735],[.812,.735],[.971,.924],[.029,.924]],
 'lazaret-lazaret-annex':[[.19,.693],[.814,.693],[.97,.897],[.027,.897]],
 'reserve-collar':[[.171,.725],[.814,.725],[.919,.886],[.052,.886]],
 'triskel-triskel-annex':[[.175,.715],[.821,.715],[.97,.912],[.036,.912]],
 'ember-drift-ember-quarry':[[.164,.7],[.823,.7],[.947,.899],[.038,.899]],
 'ringflame-coldtrap-gasworks':[[.174,.709],[.821,.709],[.975,.903],[.032,.903]],
 'ringflame-ringflame-works':[[.16,.68],[.835,.68],[.968,.897],[.032,.897]],
 'oath-quay':[[.19,.71],[.82,.71],[.966,.925],[.035,.925]],
 'stringer-freight-pier':[[.248,.739],[.755,.739],[.945,.931],[.047,.931]],
 'handshake-pier':[[.186,.721],[.81,.721],[.956,.923],[.036,.923]],
 'tripoint-tripoint-relay':[[.194,.758],[.82,.758],[.956,.935],[.028,.935]],
 'baseline-depot':[[.197,.715],[.798,.715],[.969,.918],[.03,.918]],
 'boreal-boreal':[[.192,.712],[.81,.712],[.959,.924],[.039,.924]],
 'dovetail-cooperative-plant':[[.173,.719],[.804,.719],[.964,.922],[.035,.922]],
 'rivet-yard':[[.203,.701],[.8,.701],[.953,.933],[.036,.933]],
 'sawline-depot':[[.235,.717],[.755,.717],[.947,.933],[.035,.933]],
 'shorecall-clinic':[[.21,.67],[.803,.67],[.959,.92],[.04,.92]],
 'towline-exchange':[[.193,.705],[.815,.705],[.956,.924],[.037,.924]],
 'vireo-vireo-quarantine-annex':[[.213,.716],[.8,.716],[.97,.926],[.025,.926]],
 'netloft-workshop':[[.226,.659],[.768,.659],[.975,.925],[.031,.925]],
 'siltbank-colony':[[.267,.659],[.734,.659],[.938,.91],[.063,.91]],
 'tideglass-cooperative':[[.192,.657],[.798,.657],[.982,.916],[.024,.916]],
 'weir-exchange':[[.24,.686],[.736,.686],[.927,.907],[.057,.907]],
 'bonded-pier':[[.23,.657],[.773,.657],[.979,.924],[.026,.924]],
 'kestrel-shelter':[[.22,.714],[.775,.714],[.966,.919],[.027,.919]],
 'march-cipher-relay':[[.209,.713],[.772,.713],[.954,.916],[.041,.916]],
 'spindle-spindle-exchange':[[.241,.676],[.752,.676],[.967,.912],[.029,.912]],
 'march-needlepoint-relay':[[.211,.71],[.785,.71],[.981,.92],[.016,.92]],
 'keelworks-keelworks-yard':[[.259,.684],[.745,.684],[.958,.917],[.052,.917]],
 'march-resolute-garrison':[[.24,.708],[.756,.708],[.948,.931],[.044,.931]],
 'argent-argent':[[.198,.719],[.765,.719],[.958,.926],[.033,.926]],
 'foundry-exchange':[[.199,.696],[.791,.696],[.965,.901],[.019,.901]],
 'bulwark-bulwark-garrison':[[.21,.671],[.796,.671],[.976,.934],[.011,.934]],
 'bulwark-sentinel-anchorage':[[.195,.701],[.766,.701],[.963,.919],[.035,.919]],
 'drifthead-terminal':[[.212,.738],[.785,.738],[.961,.931],[.038,.931]],
 'highglass-gallery':[[.211,.701],[.774,.701],[.96,.925],[.031,.925]],
 'march-horizon-terraces':[[.177,.703],[.819,.703],[.971,.936],[.033,.936]],
 'aperture-exchange':[[.227,.666],[.77,.666],[.926,.879],[.067,.879]],
 'march-crosswind-exchange':[[.171,.742],[.827,.742],[.952,.925],[.043,.925]],
 'march-lantern-promenade':[[.229,.715],[.768,.715],[.933,.923],[.057,.923]],
 'turntable-mooring':[[.155,.666],[.815,.666],[.986,.895],[.013,.895]],
 'march-breakwater-bastion':[[.156,.714],[.84,.714],[.982,.917],[.01,.917]],
 helix:[[.67,.615],[1,.675],[1,.84],[.86,.925],[.54,.735],[.54,.695]],
 rook:[[.37,.685],[.68,.68],[.85,.77],[.73,.865],[.27,.865],[.2,.79]],
 vesper:[[.375,.57],[.64,.57],[.79,.645],[.79,.705],[.625,.75],[.37,.75],[.21,.69],[.22,.645]],
 azure:[[.235,.57],[.48,.57],[.58,.635],[.53,.72],[.28,.805],[.165,.715],[.1,.65]],
 haven:[[.16,.68],[.75,.68],[.88,.775],[.81,.99],[.08,.99],[.055,.775]],
 'league-yard':[[.33,.75],[.74,.75],[.96,1],[.055,1]],
 cinderfall:[[.25,.79],[.77,.79],[.98,.99],[.04,.99]],
 cairn:[[.34,.595],[.67,.63],[.85,.775],[.53,.91],[.2,.795],[.17,.745]],
 'meridian-prime':[[.045,.71],[.57,.68],[.83,.81],[.63,.99],[.21,.99]],
 'crownlight-city':[[.08,.697],[.578,.625],[.882,.71],[.883,.73],[.281,.922]],
 'serein-colony':[[.21,.68],[.5,.652],[.79,.68],[.886,.743],[.79,.805],[.50,.843],[.21,.805],[.108,.743]],
 'glass-wash-clinic':[[.117,.725],[.9,.725],[.982,.802],[.994,.827],[.980,.847],[.021,.847],[.006,.831],[.022,.806]],
 argent:[[.24,.665],[.75,.66],[.91,.76],[.56,.95],[.19,.8],[.12,.74]],
 'anvil-anvil-assembly-yard':[[.215,.723],[.788,.723],[.931,.888],[.077,.888]],
 'gatehouse-twelve':[[.22,.61],[.6,.615],[.75,.71],[.51,.92],[.06,.78],[.04,.72]],
 'wardline-wardline-garrison':[[.223,.673],[.777,.673],[.955,.843],[.925,.9],[.075,.9],[.045,.847]],
 blackglass:[[.12,.69],[.49,.69],[.86,.865],[.73,.98],[.17,.98],[.035,.82]],
 cinder:[[.57,.65],[.85,.68],[.985,.84],[.785,.98],[.36,.8],[.36,.76]],
 'coppercut-coppercut-quarry':[[.34,.71],[.53,.677],[.95,.746],[.99,.793],[.756,1],[.32,.785]],
 'keelworks-twinlift-drydock':[[.128,.712],[.872,.712],[1,.776],[1,.882],[.927,.957],[.073,.957],[0,.882],[0,.776]],
 torchwell:[[.36,.66],[.75,.68],[.945,.765],[.8,.865],[.49,.86],[.23,.755]],
 'torchline-torchline-gasworks':[[.3,.65],[.478,.64],[.825,.739],[.815,.766],[.433,.835],[.385,.837],[.208,.706]],
 nacre:[[0,.69],[.46,.66],[.625,.76],[.6,.82],[.35,.88],[0,.9]],
 'sidereal-sidereal-laboratory':[[.19,.647],[.81,.647],[.919,.719],[.897,.756],[.686,.803],[.305,.803],[.10,.756],[.079,.719]],
 shepherd:[[.105,.69],[.33,.685],[.585,.79],[.35,.91],[.09,.81],[.025,.76]],
 'ash-register-vault':[[.20,.711],[.82,.711],[.972,.862],[.953,.931],[.042,.931],[.028,.867]],
});
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
// Small hover clearance keeps a distinct contact shadow. As the hull rises,
// its penumbra spreads and its contrast fades completely before open flight.
export const concourseGroundFade=height=>Math.exp(-Math.max(0,height-.14)*1.35)*(1-smooth((height-.55)/1.65));
export const DECK_MASK_GLSL=`
uniform vec3 uDeckEdges[8];uniform int uDeckEdgeCount;uniform vec2 uDeckResolution;uniform vec4 uDeckUV;
float deckMask(){
 vec2 uv=uDeckUV.xy+(gl_FragCoord.xy/uDeckResolution)*uDeckUV.zw;
 vec2 p=vec2(uv.x*1.77777778,1.-uv.y);float distance=100.;
 for(int i=0;i<8;i++){if(i>=uDeckEdgeCount)break;distance=min(distance,dot(uDeckEdges[i].xy,p)+uDeckEdges[i].z);}
 return smoothstep(0.,.008,distance);
}`;
export class ConcourseDeck {
 constructor(backdropUV){
  this.uniforms={uDeckEdges:{value:Array.from({length:8},()=>new THREE.Vector3())},uDeckEdgeCount:{value:0},uDeckResolution:{value:new THREE.Vector2(1,1)},uDeckUV:backdropUV};
 }
 setLocation(id){
  const points=CONCOURSE_PADS[id]??CONCOURSE_PADS.helix,edges=this.uniforms.uDeckEdges.value;
  this.uniforms.uDeckEdgeCount.value=points.length;
  for(let i=0;i<points.length;i++){
   const a=points[i],b=points[(i+1)%points.length],dx=(b[0]-a[0])*16/9,dy=b[1]-a[1],length=Math.hypot(dx,dy);
   edges[i].set(-dy/length,dx/length,(dy*a[0]*16/9-dx*a[1])/length);
  }
 }
 clipShadow(material){
  material.depthWrite=false;
  material.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,this.uniforms);
   shader.fragmentShader=DECK_MASK_GLSL+shader.fragmentShader.replace('void main() {','void main() {\nfloat deckCoverage=deckMask();if(deckCoverage<=0.)discard;').replace('#include <fog_fragment>','#include <fog_fragment>\ngl_FragColor.a *= deckCoverage;');
  };
  material.customProgramCacheKey=()=> 'concourse-pad-shadow-v1';
 }
}
