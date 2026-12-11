import * as THREE from 'three';

// Top faces of the painted landing pads, in original image UVs (top left).
// These stay fixed to the artwork when a ship flies away or an editor moves it.
export const CONCOURSE_PADS=Object.freeze({
 'wardstone-wardstone-keep':[[.35,.68],[.63,.68],[.76,.86],[.06,.86]],
 'whitewater-loadout':[[.24,.55],[.65,.45],[.77,.47],[.74,.63],[.59,.75],[.2,.88],[.09,.83],[.11,.67]],
 'lumen-lumen-promenade':[[.31,.53],[.6,.51],[.94,.55],[.99,.73],[.95,.84],[.65,.9],[.32,.85],[.15,.67]],
 'braidwater-locks':[[.19,.77],[.82,.77],[.95,.81],[.84,.88],[.21,.88],[.05,.82]],
 'common-tank-pier':[[.23,.5],[.41,.42],[.76,.6],[.88,.71],[.39,.94],[.15,.7]],
 'beacon-hold':[[.26,.61],[.67,.6],[.98,.64],[.86,.88],[.69,.88],[.07,.75],[.04,.72]],
 'clean-berth':[[.13,.7],[.64,.69],[.72,.74],[.61,.81],[.17,.82],[.04,.77]],
 'harrow-range-office':[[.19,.62],[.4,.59],[.73,.59],[.99,.66],[.98,.71],[.32,.88],[.25,.86]],
 'injector-bank':[[.16,.65],[.55,.55],[.88,.55],[.94,.59],[.73,.88],[.58,.91],[.22,.82]],
 'lazaret-lazaret-annex':[[.32,.51],[.59,.46],[.85,.57],[.89,.65],[.81,.83],[.57,.85],[.27,.73],[.17,.64]],
 'reserve-collar':[[.14,.74],[.58,.7],[.8,.73],[.94,.78],[.91,.85],[.79,.89],[.31,.89],[.11,.86]],
 'triskel-triskel-annex':[[.29,.61],[.67,.59],[.84,.63],[.96,.71],[.96,.8],[.72,.9],[.22,.88],[.07,.75]],
 'ember-drift-ember-quarry':[[.15,.57],[.35,.51],[.56,.51],[.71,.56],[.74,.63],[.54,.79],[.37,.84],[.12,.71]],
 'ringflame-coldtrap-gasworks':[[.18,.69],[.76,.68],[.97,.7],[.95,.77],[.91,.82],[.63,.85],[.31,.85],[.09,.78]],
 'ringflame-ringflame-works':[[.1,.72],[.29,.62],[.61,.59],[.84,.59],[.94,.63],[.54,.89],[.14,.89],[.04,.85]],
 'sable-cut-sable-stockade':[[.11,.73],[.45,.65],[.76,.65],[.84,.7],[.8,.79],[.71,.84],[.16,.85],[.07,.79]],
 'farwatch-farwatch-observatory':[[.34,.55],[.57,.45],[.8,.5],[.86,.59],[.82,.74],[.74,.84],[.41,.91],[.22,.85]],
 'hushstep-torchwell':[[.2,.67],[.35,.6],[.88,.56],[.97,.61],[.96,.78],[.86,.84],[.59,.86],[.28,.78]],
 'morrow-morrow-gardens':[[.26,.53],[.56,.47],[.79,.51],[.83,.62],[.7,.81],[.42,.9],[.25,.79],[.13,.63]],
 'morrow-saffron-orchard':[[.11,.56],[.63,.5],[.92,.53],[.94,.62],[.82,.69],[.55,.81],[.16,.73],[.04,.63]],
 'parallax-parallax-observatory':[[.17,.74],[.49,.71],[.81,.73],[.94,.79],[.82,.86],[.27,.86],[.06,.81]],
 'unmoored-assembly':[[.35,.51],[.67,.51],[.81,.6],[.83,.68],[.82,.89],[.18,.91],[.09,.69]],
 'ironlock-ironlock-stockade':[[.28,.61],[.67,.61],[.74,.68],[.82,.81],[.78,.87],[.21,.87],[.18,.81]],
 'saltvault-saltvault-stockade':[[.14,.66],[.59,.63],[.79,.65],[.65,.86],[.18,.89],[.04,.84]],
 'truce-mooring':[[.24,.66],[.59,.6],[.87,.61],[.97,.65],[.94,.76],[.75,.79],[.24,.84],[.12,.79]],
 'last-light-observatory':[[.17,.71],[.8,.7],[.94,.75],[.92,.81],[.86,.84],[.27,.86],[.06,.8]],
 'millpond-storage':[[.19,.65],[.71,.63],[.96,.64],[.97,.7],[.93,.84],[.65,.91],[.14,.91],[.05,.83]],
 'verdant-verdant-reserve':[[.24,.57],[.57,.5],[.86,.57],[.93,.64],[.92,.84],[.8,.92],[.39,.85],[.09,.73]],
 'claim-step':[[.11,.61],[.43,.53],[.73,.51],[.91,.54],[.95,.57],[.7,.73],[.14,.79],[.05,.74]],
 'slatefall-slatefall-quarry':[[.31,.58],[.55,.64],[.72,.72],[.77,.82],[.72,.89],[.55,.93],[.19,.78],[.15,.7]],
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
 'anvil-anvil-assembly-yard':[[.215,.723],[.788,.723],[.931,.888],[.077,.888]],
 'gatehouse-twelve':[[.22,.61],[.6,.615],[.75,.71],[.51,.92],[.06,.78],[.04,.72]],
 'wardline-wardline-garrison':[[.223,.673],[.777,.673],[.955,.843],[.925,.9],[.075,.9],[.045,.847]],
 blackglass:[[.12,.69],[.49,.69],[.86,.865],[.73,.98],[.17,.98],[.035,.82]],
 cinder:[[.57,.65],[.85,.68],[.985,.84],[.785,.98],[.36,.8],[.36,.76]],
 'coppercut-coppercut-quarry':[[.34,.71],[.53,.677],[.95,.746],[.99,.793],[.756,1],[.32,.785]],
 'keelworks-twinlift-drydock':[[.128,.712],[.872,.712],[1,.776],[1,.882],[.927,.957],[.073,.957],[0,.882],[0,.776]],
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
