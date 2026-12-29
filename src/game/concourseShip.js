import {observeView, orientationNoticeVisible, releaseViewObserver} from './canvasSizeCache.js';
import {finishDisplayHull} from './battleScars.js';
import {stabilizeMaterialNormals as stabilizeConcourseNormals} from './materialNormals.js';
import {SPACE_EXPOSURE,createSpaceEnvironment} from './spaceLighting.js';
import * as THREE from 'three';
import {loadPreviewGlb,disposeObject} from './shipPreview.js';
import {GLB_SHIP_CONFIG,stationOccupantScale,flightRenderSize,isAppleTouchDevice} from './render.js';
import {createConcourseFinish} from './concourseFinish.js';
import {createPixelResolveMaterial,bindPixelResolve} from './pixelResolve.js';
import {FrameBudget} from './frameBudget.js';
import {createTransitExhaust} from './transitExhaust.js';
import {PlanetTransit} from './planetTransit.js';
import {StationTransit} from './stationTransit.js';
import {blurCanvas} from './canvasBlur.js';
import {ConcourseReflection} from './concourseReflection.js';
import {ConcourseDeck,concourseGroundFade} from './concourseDeck.js';
import {CONCOURSE_LAYOUTS} from './concourseLayouts.js';
import {pixelRenderSize} from './retroDisplay.js';
import {configureShaderDiagnostics,dockPowerPreference,FrameTextureUploads,prepareRenderScene,warmRenderBuffers,waitForRenderWork} from './renderWork.js';
import {LOCATIONS,dockArtId} from './data.js';

// One bounded renderer, reused between dock screens, draws the owned hull,
// exhaust, shadow and floor reflection over the painted plate.
export const CONCOURSE_HULL_SCALE={atlas:1.48,mule:1.3,torsas:1.28,andromeda:1.17,astra:1.08,prospector:1.08,speedster:.9};
// Bring the rim and contact shadow up together on polished decks. Keep
// dry floors matte and respect each painting's authored light direction.
const staging=(id,options)=> {
 const finish={key:0xcbdcef,sky:0x809bb8,ground:0x263448,rim:0x82b4df,keyIntensity:2.4,fill:.75,rimIntensity:.45,environment:.7,exposure:1,shadow:.34,reflection:.06,elevation:5,position:[-2,8,-5],rimPosition:[4,3,5],...options,...CONCOURSE_LAYOUTS[id]};
 finish.shadow=finish.reflection>=.05?.55:.46;
 finish.rimIntensity*=1.45;
 finish.reflection*=1.3;
 if(id==='helix')Object.assign(finish,{shadow:.65,reflection:.17,rimPosition:[-5,3,5],rimIntensity:2.1,keyIntensity:3.1});
 return Object.freeze(finish);
};
// Match the light sources and floor finish painted into each individual plate.
export const CONCOURSE_STAGING=Object.freeze({
 'wardstone-wardstone-keep':staging('wardstone-wardstone-keep',{key:0xffc48a,sky:0x778295,ground:0x444546,rim:0x8e9ba8,reflection:0.018,keyIntensity:2.2,fill:0.73,position:[-4,8,-5]}),
 'whitewater-loadout':staging('whitewater-loadout',{key:0xffd097,sky:0x5b829e,ground:0x555961,rim:0x99aabd,reflection:0.018,keyIntensity:2.2,fill:0.73,position:[-4,8,-5]}),
 'lumen-lumen-promenade':staging('lumen-lumen-promenade',{key:0xffc890,sky:0x706584,ground:0x584b4d,rim:0xc69b86,reflection:0.018,keyIntensity:2.2,fill:0.73,position:[-4,8,-5]}),
 'braidwater-locks':staging('braidwater-locks',{key:0xffc380,sky:0x657b91,ground:0x454b5c,rim:0x9da5ad,reflection:0.018,keyIntensity:2.2,fill:0.73,position:[0,8,-5]}),
 'common-tank-pier':staging('common-tank-pier',{key:0xffd093,sky:0x607c87,ground:0x4e5353,rim:0x9f9e85,reflection:0.018,keyIntensity:2.2,fill:0.73,position:[-4,8,-5]}),
 'beacon-hold':staging('beacon-hold',{key:0xffc787,sky:0x7b8498,ground:0x5a5352,rim:0xa28971,reflection:0.018,keyIntensity:2.2,fill:0.73,position:[-4,8,-5]}),
 'clean-berth':staging('clean-berth',{key:0xffe0b0,sky:0x729a97,ground:0x434e55,rim:0xb7acc0,reflection:0.018,keyIntensity:2.2,fill:0.73,position:[4,8,-5]}),
 'harrow-range-office':staging('harrow-range-office',{key:0xffc380,sky:0x5f7690,ground:0x5e5251,rim:0xb5a3a2,reflection:0.018,keyIntensity:2.2,fill:0.73,position:[-4,8,-5]}),
 'injector-bank':staging('injector-bank',{key:0xffc08d,sky:0x757d91,ground:0x524850,rim:0x9193a0,reflection:0.018,keyIntensity:2.2,fill:0.73,position:[0,8,-5]}),
 'lazaret-lazaret-annex':staging('lazaret-lazaret-annex',{key:0xffce96,sky:0x737c85,ground:0x585454,rim:0xb4a597,reflection:0.018,keyIntensity:2.2,fill:0.73,position:[4,8,-5]}),
 'reserve-collar':staging('reserve-collar',{key:0xffd193,sky:0x747a89,ground:0x4c4346,rim:0xa49384,reflection:0.018,keyIntensity:2.2,fill:0.73,position:[0,8,-5]}),
 'triskel-triskel-annex':staging('triskel-triskel-annex',{key:0xffd4a8,sky:0x7e6a90,ground:0x4e455d,rim:0xa99cbd,reflection:0.018,keyIntensity:2.2,fill:0.73,position:[4,8,-5]}),
 'ember-drift-ember-quarry':staging('ember-drift-ember-quarry',{key:0xffbb80,sky:0x626d84,ground:0x514849,rim:0xb39985,reflection:0.018,keyIntensity:2.2,fill:0.73,position:[-4,8,-5]}),
 'ringflame-coldtrap-gasworks':staging('ringflame-coldtrap-gasworks',{key:0xffcca3,sky:0x657890,ground:0x454b5e,rim:0x8ca1b8,reflection:0.018,keyIntensity:2.2,fill:0.73,position:[-4,8,-5]}),
 'ringflame-ringflame-works':staging('ringflame-ringflame-works',{key:0xffca90,sky:0x78636f,ground:0x574647,rim:0xc2856f,reflection:0.018,keyIntensity:2.2,fill:0.73,position:[-4,8,-5]}),
 'sable-cut-sable-stockade':staging('sable-cut-sable-stockade',{key:0xffc58c,sky:0x66798d,ground:0x4d4750,rim:0x9e8d92,reflection:0.018,keyIntensity:2.2,fill:0.73,position:[-4,8,-5]}),
 'farwatch-farwatch-observatory':staging('farwatch-farwatch-observatory',{key:0xbad8ff,sky:0x6279a4,ground:0x404c64,rim:0x96aec9,reflection:0.018,keyIntensity:2.2,fill:0.73,position:[4,8,-5]}),
 'hushstep-torchwell':staging('hushstep-torchwell',{key:0xffc48a,sky:0x5f758f,ground:0x4d4946,rim:0xa6a18e,reflection:0.018,keyIntensity:2.2,fill:0.73,position:[-4,8,-5]}),
 'morrow-morrow-gardens':staging('morrow-morrow-gardens',{key:0xffcb92,sky:0x586b78,ground:0x555750,rim:0x9f957c,reflection:0.018,keyIntensity:2.2,fill:0.73,position:[-4,8,-5]}),
 'morrow-saffron-orchard':staging('morrow-saffron-orchard',{key:0xffd094,sky:0x6b6890,ground:0x59535e,rim:0xb4a085,reflection:0.018,keyIntensity:2.2,fill:0.73,position:[4,8,-5]}),
 'parallax-parallax-observatory':staging('parallax-parallax-observatory',{key:0xffd099,sky:0x818692,ground:0x585457,rim:0xb4a199,reflection:0.018,keyIntensity:2.2,fill:0.73,position:[-4,8,-5]}),
 'unmoored-assembly':staging('unmoored-assembly',{key:0xffc686,sky:0x6d7f91,ground:0x565258,rim:0xa6917e,reflection:0.018,keyIntensity:2.2,fill:0.73,position:[-4,8,-5]}),
 'ironlock-ironlock-stockade':staging('ironlock-ironlock-stockade',{key:0xffd0a2,sky:0x777b86,ground:0x484750,rim:0xaa9692,reflection:0.018,keyIntensity:2.2,fill:0.73,position:[-4,8,-5]}),
 'saltvault-saltvault-stockade':staging('saltvault-saltvault-stockade',{key:0xffd4a0,sky:0x687688,ground:0x5a5352,rim:0xa89b91,reflection:0.018,keyIntensity:2.2,fill:0.73,position:[-4,8,-5]}),
 'truce-mooring':staging('truce-mooring',{key:0xffd7a6,sky:0x697f94,ground:0x555555,rim:0xb79f88,reflection:0.018,keyIntensity:2.2,fill:0.73,position:[4,8,-5]}),
 'last-light-observatory':staging('last-light-observatory',{key:0xcdb0ec,sky:0x655783,ground:0x4d4159,rim:0x9f7bb1,reflection:0.018,keyIntensity:2.2,fill:0.73,position:[4,8,-5]}),
 'millpond-storage':staging('millpond-storage',{key:0xffd4a2,sky:0x6c807d,ground:0x48514e,rim:0x97ad9b,reflection:0.018,keyIntensity:2.2,fill:0.73,position:[-4,8,-5]}),
 'verdant-verdant-reserve':staging('verdant-verdant-reserve',{key:0xffcd97,sky:0x6c8594,ground:0x505c64,rim:0x98afbb,reflection:0.018,keyIntensity:2.2,fill:0.73,position:[-4,8,-5]}),
 'claim-step':staging('claim-step',{key:0xffd09c,sky:0x618590,ground:0x4c5358,rim:0x9fa7a3,reflection:0.018,keyIntensity:2.2,fill:0.73,position:[-4,8,-5]}),
 'slatefall-slatefall-quarry':staging('slatefall-slatefall-quarry',{key:0xffc98a,sky:0x67758b,ground:0x545050,rim:0x9d9baa,reflection:0.018,keyIntensity:2.2,fill:0.73,position:[4,8,-5]}),
 'oath-quay':staging('oath-quay',{key:0xffd69f,sky:0x6a829b,ground:0x665238,rim:0xdfbd7d,reflection:0.022,keyIntensity:2.2,fill:0.73}),
 'stringer-freight-pier':staging('stringer-freight-pier',{key:0xffca93,sky:0x6e8399,ground:0x4c4949,rim:0xc8bba6,reflection:0.022,keyIntensity:2.2,fill:0.73}),
 'handshake-pier':staging('handshake-pier',{key:0xffd18e,sky:0x7d9e91,ground:0x5c5140,rim:0xcbb276,reflection:0.022,keyIntensity:2.2,fill:0.73}),
 'tripoint-tripoint-relay':staging('tripoint-tripoint-relay',{key:0xffdfa8,sky:0x819891,ground:0x545851,rim:0xc3bb99,reflection:0.022,keyIntensity:2.2,fill:0.73}),
 'baseline-depot':staging('baseline-depot',{key:0xffcea0,sky:0x7d9bb8,ground:0x535961,rim:0xb0c3ce,reflection:0.022,keyIntensity:2.2,fill:0.73}),
 'boreal-boreal':staging('boreal-boreal',{key:0xffcd93,sky:0x628aab,ground:0x57524d,rim:0x91bdcb,reflection:0.022,keyIntensity:2.2,fill:0.73}),
 'dovetail-cooperative-plant':staging('dovetail-cooperative-plant',{key:0xffcb8b,sky:0x7c877b,ground:0x5e5840,rim:0xc2cb76,reflection:0.022,keyIntensity:2.2,fill:0.73}),
 'rivet-yard':staging('rivet-yard',{key:0xffb678,sky:0x6d8396,ground:0x5f4c48,rim:0xf39860,reflection:0.022,keyIntensity:2.2,fill:0.73}),
 'sawline-depot':staging('sawline-depot',{key:0xffbc8e,sky:0x837a94,ground:0x5c494c,rim:0xdd9080,reflection:0.022,keyIntensity:2.2,fill:0.73}),
 'shorecall-clinic':staging('shorecall-clinic',{key:0xffe1b4,sky:0x7d9cb7,ground:0x536477,rim:0xb7c9d2,reflection:0.022,keyIntensity:2.2,fill:0.73}),
 'towline-exchange':staging('towline-exchange',{key:0xffd49a,sky:0x778478,ground:0x535945,rim:0xc4b887,reflection:0.022,keyIntensity:2.2,fill:0.73}),
 'vireo-vireo-quarantine-annex':staging('vireo-vireo-quarantine-annex',{key:0xffdcad,sky:0x7c9ea4,ground:0x535c65,rim:0xa2cbc6,reflection:0.022,keyIntensity:2.2,fill:0.73}),
 'netloft-workshop':staging('netloft-workshop',{key:0xffd49f,sky:0x6c7d9d,ground:0x645347,rim:0xc0ad8e,reflection:0.022,keyIntensity:2.2,fill:0.73}),
 'siltbank-colony':staging('siltbank-colony',{key:0xffc391,sky:0x697285,ground:0x67423b,rim:0xec9e7b,reflection:0.022,keyIntensity:2.2,fill:0.73}),
 'tideglass-cooperative':staging('tideglass-cooperative',{key:0xe5edbf,sky:0x7d93ae,ground:0x4f6050,rim:0xadcbac,reflection:0.022,keyIntensity:2.2,fill:0.73}),
 'weir-exchange':staging('weir-exchange',{key:0xffd19b,sky:0x6786aa,ground:0x4e565d,rim:0x8dbbd7,reflection:0.022,keyIntensity:2.2,fill:0.73}),
 'bonded-pier':staging('bonded-pier',{key:0xe8e8d5,sky:0x7f91ad,ground:0x505054,rim:0xb6c8d1,reflection:0.022,keyIntensity:2.2,fill:0.73}),
 'kestrel-shelter':staging('kestrel-shelter',{key:0xffd7a4,sky:0x6e88a5,ground:0x524d49,rim:0xf7a167,reflection:0.022,keyIntensity:2.2,fill:0.73}),
 'march-cipher-relay':staging('march-cipher-relay',{key:0xf0dda8,sky:0x739ab7,ground:0x384551,rim:0xd3c880,reflection:0.022,keyIntensity:2.2,fill:0.73}),
 'spindle-spindle-exchange':staging('spindle-spindle-exchange',{key:0xffc990,sky:0x718493,ground:0x5c4c44,rim:0xf0a36d,reflection:0.022,keyIntensity:2.2,fill:0.73}),
 'march-needlepoint-relay':staging('march-needlepoint-relay',{key:0xf1c8a9,sky:0x737f9d,ground:0x544849,rim:0xd19a81,reflection:0.022,keyIntensity:2.2,fill:0.73}),
 'keelworks-keelworks-yard':staging('keelworks-keelworks-yard',{key:0xffd39b,sky:0x697d9f,ground:0x424e60,rim:0xd7b180,reflection:0.022,keyIntensity:2.2,fill:0.73}),
 'march-resolute-garrison':staging('march-resolute-garrison',{key:0xffd9a8,sky:0x7690ae,ground:0x3e4a5a,rim:0xb0c3e1,keyIntensity:2.2,fill:.75,reflection:.024,position:[-4,9,-5]}),
 'argent-argent':staging('argent-argent',{key:0xe0e7f2,sky:0x7d8ca6,ground:0x5d5652,rim:0xf8bd8b,keyIntensity:2.28,fill:.77,reflection:.031,position:[-4,9,-5]}),
 'foundry-exchange':staging('foundry-exchange',{key:0xffce97,sky:0x687d96,ground:0x574b43,rim:0xfea961,keyIntensity:2.12,fill:.72,reflection:.021,position:[-4,8,-4]}),
 'bulwark-bulwark-garrison':staging('bulwark-bulwark-garrison',{key:0xffd0a6,sky:0x5c7696,ground:0x3e4655,rim:0xffa07f,keyIntensity:2.2,fill:.70,reflection:.028,position:[-2,9,-5]}),
 'bulwark-sentinel-anchorage':staging('bulwark-sentinel-anchorage',{key:0xffdab0,sky:0x5280a8,ground:0x41494b,rim:0x80c7c1,keyIntensity:2.17,fill:.76,reflection:.027,position:[-4,9,-4]}),
 'drifthead-terminal':staging('drifthead-terminal',{key:0xffd5a5,sky:0x6891b2,ground:0x3e4e63,rim:0xa7c6de,keyIntensity:2.25,fill:.74,reflection:.028,position:[-4,9,-5]}),
 'highglass-gallery':staging('highglass-gallery',{key:0xffce9b,sky:0x7183a6,ground:0x53463f,rim:0xe2a289,keyIntensity:2.16,fill:.74,reflection:.029,position:[-4,8,-4]}),
 'march-horizon-terraces':staging('march-horizon-terraces',{key:0xffd49b,sky:0x5c8799,ground:0x49453d,rim:0xa3cebe,keyIntensity:2.14,fill:.72,reflection:.03,position:[-4,8,-5]}),
 'aperture-exchange':staging('aperture-exchange',{key:0xffdab0,sky:0x557191,ground:0x354352,rim:0x78a994,keyIntensity:2.2,fill:.70,reflection:.028,position:[-4,9,-5]}),
 'march-crosswind-exchange':staging('march-crosswind-exchange',{key:0xffd49e,sky:0x6a8299,ground:0x56493a,rim:0xd7ae76,keyIntensity:2.16,fill:.72,reflection:.031,position:[-5,8,-4]}),
 'march-lantern-promenade':staging('march-lantern-promenade',{key:0xffcb95,sky:0x7d8298,ground:0x59423d,rim:0xe8936c,keyIntensity:2.1,fill:.73,reflection:.036,position:[-4,8,-4]}),
 'turntable-mooring':staging('turntable-mooring',{key:0xffcb82,sky:0x536e91,ground:0x413b32,rim:0xa7b7cc,keyIntensity:2.06,fill:.65,reflection:.029,position:[-4,8,-5]}),
 'march-breakwater-bastion':staging('march-breakwater-bastion',{key:0xd6e5f5,sky:0x627b9a,ground:0x374458,rim:0xffc28a,keyIntensity:2.3,fill:.75,reflection:.026,position:[-5,9,-5]}),
 helix:staging('helix',{key:0xc9ddf5,sky:0x536f91,ground:0x1e3654,rim:0xffc079,position:[-1,9,-5]}),
 rook:staging('rook',{key:0xd7e6f2,sky:0x6d88a7,ground:0x25354c,rim:0x6ca9ec,fill:.7,environment:.6,position:[2,9,-3],rimIntensity:.6}),
 vesper:staging('vesper',{key:0xffebc7,sky:0xa2c9e6,ground:0x94643e,rim:0xa5d4ed,keyIntensity:3.5,fill:1.1,rimIntensity:.25,exposure:1.04,environment:.8,reflection:0,position:[-3,10,-7],elevation:5.3}),
 azure:staging('azure',{key:0xf4f6e8,sky:0x8cc9df,ground:0x658b96,rim:0xb4e3eb,keyIntensity:3.6,fill:1.3,rimIntensity:.25,exposure:1.06,environment:.85,reflection:.025,position:[-3,11,-7],elevation:5.4}),
 haven:staging('haven',{key:0xffe4bf,sky:0xb8c8cf,ground:0x626361,rim:0xc3d4e6,keyIntensity:2.6,fill:1,environment:.75,reflection:.025}),
 'league-yard':staging('league-yard',{key:0xdde3e7,sky:0x9aaabd,ground:0x4b5054,rim:0xffd49e,fill:.95,rimIntensity:.35,reflection:.02}),
 cinderfall:staging('cinderfall',{key:0xffb575,sky:0x647e97,ground:0x48372e,rim:0xff8e4f,keyIntensity:2.2,fill:.6,rimIntensity:1.05,position:[-2,7,4],reflection:.1}),
 cairn:staging('cairn',{key:0xffd19b,sky:0x7f9ebd,ground:0x65513e,rim:0x89bae2,keyIntensity:2.8,fill:.65,rimIntensity:.65,exposure:.98,environment:.85,reflection:.12,position:[-3,7,-5]}),
 'meridian-prime':staging('meridian-prime',{key:0xe6eef1,sky:0x94bcda,ground:0x58666f,rim:0x9ccbef,keyIntensity:2.8,fill:1.05,reflection:.045,position:[-2,9,-4]}),
 'crownlight-city':staging('crownlight-city',{key:0xcfdbef,sky:0x5c769a,ground:0x293949,rim:0xffbf79,keyIntensity:1.95,fill:.75,rimIntensity:.48,reflection:.03,position:[-4,9,-5]}),
 'serein-colony':staging('serein-colony',{key:0xd9d9f0,sky:0x667ca4,ground:0x585160,rim:0xffb77d,keyIntensity:1.95,fill:.77,rimIntensity:.55,reflection:.028,position:[-5,8,-5]}),
 'glass-wash-clinic':staging('glass-wash-clinic',{key:0xe9f2ee,sky:0x6688a0,ground:0x384849,rim:0xa7d7c5,keyIntensity:2.28,fill:.76,rimIntensity:.52,reflection:.034,position:[-5,8,-5]}),
 'anvil-anvil-assembly-yard':staging('anvil-anvil-assembly-yard',{key:0xe3e9f2,sky:0x6d87a8,ground:0x343e4c,rim:0xffbd80,keyIntensity:2.22,fill:.72,rimIntensity:.54,reflection:.034,position:[-4,9,-5]}),
 'gatehouse-twelve':staging('gatehouse-twelve',{key:0xbfd7eb,sky:0x6989aa,ground:0x29374a,rim:0x68acdf,fill:.7,rimIntensity:.55,reflection:.07,position:[-3,7,-5]}),
 'wardline-wardline-garrison':staging('wardline-wardline-garrison',{key:0xd9e7f2,sky:0x678098,ground:0x273c4d,rim:0x8edea3,keyIntensity:2.35,fill:.72,rimIntensity:.42,reflection:.035,position:[-3,8,-5]}),
 blackglass:staging('blackglass',{key:0xb6d1e8,sky:0x3e5a7b,ground:0x293447,rim:0xffc288,keyIntensity:2,fill:.45,rimIntensity:.3,environment:.5,exposure:.98,reflection:.025,position:[-2,8,-5]}),
 cinder:staging('cinder',{key:0xffcf92,sky:0x6b88a4,ground:0x5c4935,rim:0x82b2d8,keyIntensity:2.35,fill:.6,reflection:.12,position:[-1,8,-5]}),
 'coppercut-coppercut-quarry':staging('coppercut-coppercut-quarry',{key:0xffbb79,sky:0x637b98,ground:0x523c2b,rim:0x7d9bb1,keyIntensity:2.15,fill:.62,reflection:.045,position:[-4,7,-4]}),
 'keelworks-twinlift-drydock':staging('keelworks-twinlift-drydock',{key:0xffca93,sky:0x7087a0,ground:0x2d3747,rim:0xffb779,keyIntensity:2,fill:.65,rimIntensity:.67,reflection:.025,position:[-5,6,-3]}),
 'torchline-torchline-gasworks':staging('torchline-torchline-gasworks',{key:0xffba82,sky:0x8f799c,ground:0x553829,rim:0xbda0af,keyIntensity:2.15,fill:.65,rimIntensity:.55,reflection:.035,position:[-5,7,-4]}),
 nacre:staging('nacre',{key:0xe2edf3,sky:0x9db6ce,ground:0x526276,rim:0xa4cbe2,keyIntensity:2.2,fill:1,rimIntensity:.25,environment:.8,reflection:.05}),
 'sidereal-sidereal-laboratory':staging('sidereal-sidereal-laboratory',{key:0xe3effb,sky:0x8a9bc7,ground:0x48566a,rim:0x9ebeed,keyIntensity:2.35,fill:1,rimIntensity:.4,environment:.8,reflection:.035,position:[-5,9,-4]}),
 shepherd:staging('shepherd',{key:0x9cbddd,sky:0x3d5479,ground:0x1b2b45,rim:0x6b91bf,keyIntensity:1.9,fill:.48,rimIntensity:.55,environment:.55,exposure:.98,reflection:.04}),
 'ash-register-vault':staging('ash-register-vault',{key:0xffdfb8,sky:0x526783,ground:0x333746,rim:0x9cb5d3,keyIntensity:2,fill:.67,rimIntensity:.58,reflection:.032,position:[-5,7,-4]}),
});
export const concourseLighting=id=>CONCOURSE_STAGING[dockArtId(id)]??CONCOURSE_STAGING.helix;
const smooth=t=>t*t*(3-2*t);
export function concoursePose(phase,t,time=0,path){
 t=THREE.MathUtils.clamp(t,0,1);
 if(phase==='landing'){
  const settle=smooth(Math.min(1,t/.8)),end=1-settle;
  const entry=path?.entry??{x:-5,y:3,z:2.5};
  return {x:entry.x*end,y:.14+entry.y*end+.48*(1-smooth(Math.max(0,(t-.52)/.48))),z:entry.z*end,yaw:-.55*end,pitch:.12*end+.065*Math.sin(Math.PI*settle),roll:-.13*end,scale:1,thrust:.08+end*.72};
 }
 if(phase==='takeoff'){
  const lift=smooth(Math.min(1,t/.46)),go=smooth(Math.max(0,(t-.32)/.68));
  const exit=path?.exit??{x:-1.8,y:3,z:-15};
  return {x:exit.x*go,y:.14+1.2*lift+exit.y*go,z:exit.z*go,yaw:.55*lift,pitch:-.18*go,roll:-.12*Math.sin(t*Math.PI),scale:1,thrust:.08+lift*1.2};
 }
 return hoverPose(time,{x:0,y:0,z:0,yaw:0,pitch:0,roll:0,scale:1,thrust:.08});
}
function hoverPose(time,pose){
 pose.y=.14+Math.sin(time*1.1)*.025;
 pose.pitch=Math.sin(time*.7)*.004;
 pose.roll=Math.sin(time*.9)*.006;
 return pose;
}
// Preserve the virtual stage's framing while expanding the visible frustum to
// the whole painted plate. Moving ships can then cross the actual screen edge.
export function frameConcourseCamera(camera,width,height,x,y,fullWidth,fullHeight,out){
 out.copy(camera);const sx=(camera.right-camera.left)/camera.zoom,sy=(camera.top-camera.bottom)/camera.zoom;
 out.left=(camera.left+camera.right-sx)/2-x/width*sx;out.right=out.left+fullWidth/width*sx;
 out.top=(camera.top+camera.bottom+sy)/2+y/height*sy;out.bottom=out.top-fullHeight/height*sy;
 out.zoom=1;out.updateProjectionMatrix();out.updateMatrixWorld();return out;
}
export {stabilizeMaterialNormals as stabilizeConcourseNormals} from './materialNormals.js';
export class ConcourseShip {
 constructor(){
  this.touchDevice=matchMedia('(pointer:coarse)').matches;
  this.motionQuery=matchMedia('(prefers-reduced-motion: reduce)');this.reducedMotion=this.motionQuery.matches;
  this.onMotion=()=>{this.reducedMotion=this.motionQuery.matches;if(!this.paused)this.resume();};this.motionQuery.addEventListener('change',this.onMotion);
  // The canvas receives only the final full-screen quad. The HDR scene and
  // reflection targets own their depth buffers; the canvas needs colour only.
  this.renderer=new THREE.WebGLRenderer({alpha:true,antialias:false,depth:false,stencil:false,powerPreference:dockPowerPreference()});
  configureShaderDiagnostics(this.renderer);
  this.renderer.setPixelRatio(1);this.renderer.setClearColor(0,0);this.renderer.outputColorSpace=THREE.SRGBColorSpace;
  this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFShadowMap;this.renderer.shadowMap.autoUpdate=false;
  this.canvas=this.renderer.domElement;this.canvas.className='concourse-ship-canvas';this.canvas.setAttribute('aria-hidden','true');
  this.scene=new THREE.Scene();this.pivot=new THREE.Group();this.scene.add(this.pivot);
  this.scene.matrixAutoUpdate=false;
  this.camera=new THREE.OrthographicCamera(-6,6,4.5,-4.5,.1,80);this.camera.position.set(7,5,-9);this.camera.lookAt(0,0,0);this.renderCamera=new THREE.OrthographicCamera();
  this.hemi=new THREE.HemisphereLight(0xb6ceef,0x263443,2);this.scene.add(this.hemi);
  this.sun=new THREE.DirectionalLight(0xe6efff,3.1);this.sun.position.set(-3.5,7,-4.5);this.sun.castShadow=true;
  Object.assign(this.sun.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:.1,far:25});this.sun.shadow.mapSize.set(512,512);this.sun.shadow.bias=-.0008;this.sun.shadow.normalBias=.025;this.sun.shadow.radius=3;
  this.scene.add(this.sun,this.sun.target);
  this.rim=new THREE.DirectionalLight(0x65bbff,1.2);this.rim.position.set(4,2,4);this.scene.add(this.rim);
  this.ground=new THREE.Mesh(new THREE.PlaneGeometry(60,60),new THREE.ShadowMaterial({color:0x08101b,opacity:.45}));this.ground.rotation.x=-Math.PI/2;this.ground.receiveShadow=true;this.scene.add(this.ground);
  this.finish=createConcourseFinish();this.deck=new ConcourseDeck(this.finish.uniforms.uBackdropUV);this.deck.clipShadow(this.ground.material);
  this.reflection=new ConcourseReflection(this.deck.uniforms);this.scene.add(this.reflection.plane);
  this.deck.boundPlane(this.ground);this.deck.boundPlane(this.reflection.plane);
  this.target=new THREE.WebGLRenderTarget(1,1,{depthBuffer:true,stencilBuffer:false,type:THREE.HalfFloatType});
  this.target.depthTexture=new THREE.DepthTexture(1,1,THREE.UnsignedIntType);
  this.transitFinish=createPixelResolveMaterial();
  this.finish.uniforms.tScene.value=this.target.texture;
  this.quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),this.finish);this.quadCamera=new THREE.Camera();
  this.hover=concoursePose('idle',0);
  this.quadCamera.matrixWorldAutoUpdate=false;
  this.sceneViewport=new THREE.Vector4();this.budget=new FrameBudget();this.bounds=new THREE.Box3();this.point=new THREE.Vector3();this.phase='idle';this.elapsed=0;this.glows=[];this.generation=0;this.paused=true;
  this.resizeObserver=observeView(()=>this.resize());
  // Mobile WebKit can report the old fixed-position box during rotation's
  // first observer delivery. Recheck after the visual viewport has settled.
  this.onViewportResize=()=>{if(this.resizeFrame)cancelAnimationFrame(this.resizeFrame);this.resizeFrame=requestAnimationFrame(()=>{this.resizeFrame=requestAnimationFrame(()=>{this.resizeFrame=0;this.resize();if(this.transit&&window.innerHeight>window.innerWidth)this.stop();else if(!this.paused)this.resume();});});};
  window.addEventListener('resize',this.onViewportResize);window.visualViewport?.addEventListener('resize',this.onViewportResize);
  this.onVisibility=()=>{if(document.hidden)this.stop();else if(!this.paused&&this.host?.isConnected)this.resume();};document.addEventListener('visibilitychange',this.onVisibility);
  this.onLost=e=>{e.preventDefault();this.contextLost=true;this.stop();this.finishAnimation(false);this.endAtmosphere();this.host?.classList.remove('has-model');this.outputHost?.classList.remove('has-concourse-composite');};
  this.onRestored=()=>{this.contextLost=false;this.host?.classList.toggle('has-model',!!this.model);this.renderer.shadowMap.needsUpdate=true;this.resize();if(!this.paused)this.resume();};
  this.canvas.addEventListener('webglcontextlost',this.onLost);this.canvas.addEventListener('webglcontextrestored',this.onRestored);
 }
 attach(host,button){
  this.pendingDockAttach=undefined;
  // Moving the reused canvas also moves its last pixels. Keep those hidden
  // until a complete frame for the new host has actually been drawn.
  this.canvas.style.visibility='hidden';
  if(this.host!==host){if(this.host)this.resizeObserver.unobserve(this.host);this.host=host;this.resizeObserver.observe(host);}
  this.outputHost=this.transit?host:host.closest('#dock-screen')?.querySelector('.dock-backdrop')??host;
  this.outputHost.classList.toggle('uses-native-backdrop',this.touchDevice&&this.outputHost!==host);
  this.outputHost.append(this.canvas);this.canvas.classList.toggle('is-concourse-composite',this.outputHost!==host);
  if(this.button!==button)this.hitLeft=this.hitTop=this.hitWidth=this.hitHeight=undefined;
  this.button=button;host.classList.toggle('has-model',!!this.model);this.resize();
 }
 async configure(shipId,variant,options,location){
  const locationChanged=this.location!==location;
  this.setLocation(location);
  if(this.profile&&LOCATIONS[location]?.kind==='station')void this.prepareStation(location,options.worldSeed).catch(()=>{});
  const key=JSON.stringify([shipId,options.paint,options.fit,options.fleet,options.damage]);
  if(this.key===key){const ready=await this.ready;if(ready&&locationChanged&&!this.transit)return this.prepareDockScene();return ready;}
  this.key=key;const generation=++this.generation;this.host?.classList.remove('has-model');
  this.ready=(async()=>{
   const model=await loadPreviewGlb(variant,options,this.renderer);
   if(this.disposed||generation!==this.generation){if(model)disposeObject(model);return false;}
   if(!model)return false;
   this.jets?.dispose();this.pivot.clear();for(const glow of this.glows)glow.material.dispose();if(this.model)disposeObject(this.model);this.model=model;
   const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
   const scale=4*(CONCOURSE_HULL_SCALE[shipId]??1)/Math.max(size.x,size.y,size.z);
   const assembly=new THREE.Group();assembly.add(model);model.position.sub(center);assembly.scale.setScalar(scale);assembly.position.y=size.y*scale*.5;
   this.modelBounds=new THREE.Box3().setFromObject(assembly);this.glows=[];
   model.traverse(o=>{if(!o.isMesh)return;o.castShadow=true;o.receiveShadow=true;
    for(const m of Array.isArray(o.material)?o.material:[o.material]){
     if(m.roughness!==undefined)m.roughness=Math.max(.4,m.roughness);
     for(const value of Object.values(m))if(value?.isTexture){value.magFilter=THREE.NearestFilter;value.minFilter=THREE.LinearMipmapLinearFilter;value.anisotropy=2;}
    }});
   finishDisplayHull(model,options.damage);
   // Exhaust belongs to the authored engine sockets, so it rotates with the hull.
   const hull=model.children[0],config=GLB_SHIP_CONFIG[variant];
   this.exhaustTexture??=this.makeGlow();
   const rear=new THREE.Vector3(-Math.sin(config?.yaw??0)*.035,0,Math.cos(config?.yaw??0)*.035);
   for(const port of config?.enginePorts??[]){const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:this.exhaustTexture,color:0x6bcbff,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));glow.position.fromArray(port).add(rear);glow.scale.setScalar(.13);hull.add(glow);this.glows.push(glow);}
   // Include socket glows in screen fitting, but use the solid hull alone
   // for deck clearance so the approved resting height stays unchanged.
   this.framingBounds=new THREE.Box3().setFromObject(assembly);this.setLayout(this.profile);
   this.jets=createTransitExhaust(this.glows,4*(CONCOURSE_HULL_SCALE[shipId]??1));
   this.pivot.add(assembly);
   if(this.jets)this.pivot.add(this.jets.mesh);
   this.loadedShipId=shipId;this.loadedVariant=variant;this.host?.classList.add('has-model');this.renderer.shadowMap.needsUpdate=true;this.reflection.dirty=true;this.resetPose();
   await this.prepareDockScene();if(!this.paused)this.resume();
   // A cancelled warmup does not discard the loaded model or poison the
   // reusable model promise for a later dock visit.
   return !this.disposed&&generation===this.generation&&!!this.model;
  })();return this.ready;
 }
 async prepareDockScene(){
  // Helix owns its own camera and lighting. Keep the model and exterior
  // transit, but skip compiling the hidden painting, reflector and floor.
  if(this.host?.closest('.helix-preparing'))return true;
  const token=this.dockPreparing={},generation=this.transitGeneration;
  try{
   // Use the final painted plate's reflected light before compiling the hull,
   // floor and mirror programs. Resize must not draw a partially prepared view.
   const image=this.host?.closest('#dock-screen')?.querySelector('.dock-backdrop img');
   this.setBackdrop(image);this.resize();
   await prepareRenderScene(this.renderer,this.scene,this.renderCamera,this.target,{shouldCancel:()=>this.disposed||this.contextLost||this.dockPreparing!==token||this.transitGeneration!==generation});
   if(this.disposed||this.contextLost||this.dockPreparing!==token||this.transitGeneration!==generation)return false;
  }finally{if(this.dockPreparing===token)this.dockPreparing=undefined;}
  this.render();return true;
 }
 makeGlow(){const c=document.createElement('canvas');c.width=c.height=32;const ctx=c.getContext('2d'),g=ctx.createRadialGradient(16,16,0,16,16,16);g.addColorStop(0,'white');g.addColorStop(.15,'#c0f6ff');g.addColorStop(.4,'#408bdc');g.addColorStop(1,'transparent');ctx.fillStyle=g;ctx.fillRect(0,0,32,32);const t=new THREE.CanvasTexture(c);t.userData.shared=true;return t;}
 setLocation(id){
  if(this.location===id)return;this.location=id;this.backdropKey=undefined;this.finish.uniforms.uHasBackdrop.value=0;this.outputHost?.classList.remove('has-concourse-composite');this.profile=concourseLighting(id);this.deck.setLocation(dockArtId(id));const l=this.profile;
  this.hemi.color.setHex(l.sky);this.hemi.groundColor.setHex(l.ground);this.hemi.intensity=l.fill*1.2;this.sun.color.setHex(l.key);this.sun.position.fromArray(l.position);this.sun.intensity=l.keyIntensity;this.rim.color.setHex(l.rim);this.rim.position.fromArray(l.rimPosition);this.rim.intensity=l.rimIntensity;this.ground.material.opacity=l.shadow;this.finish.uniforms.uExposure.value=l.exposure;
  this.scene.environmentIntensity=l.environment*2.5;this.reflection.configure(l.reflection);this.setLayout(l);if(this.model&&!this.transit)this.resetPose();
  // Small reflected sky/deck gradient gives metallic hulls their local colour.
  this.environmentCanvas??=document.createElement('canvas');const c=this.environmentCanvas;c.width=64;c.height=32;const ctx=c.getContext('2d'),g=ctx.createLinearGradient(0,0,0,32);
  g.addColorStop(0,new THREE.Color(l.sky).getStyle());g.addColorStop(.45,new THREE.Color(l.key).multiplyScalar(.65).getStyle());g.addColorStop(1,new THREE.Color(l.ground).getStyle());ctx.fillStyle=g;ctx.fillRect(0,0,64,32);
  // Three caches PMREM for image textures by identity. Dispose the old map
  // when changing ports, or the reflected light would stay at the previous dock.
  this.replaceEnvironment(c);
  this.renderer.shadowMap.needsUpdate=true;
 }
 replaceEnvironment(canvas){this.scene.environment?.dispose();const t=new THREE.CanvasTexture(canvas);t.mapping=THREE.EquirectangularReflectionMapping;t.colorSpace=THREE.SRGBColorSpace;this.scene.environment=t;this.reflection.dirty=true;}
 setBackdrop(image){
  if(!image?.complete||!image.naturalWidth)return;
  if(this.transit){this.pendingBackdrop=image;return;}
  const key=this.location+':'+(image.currentSrc||image.src);if(this.backdropKey===key)return;
  const c=document.createElement('canvas');c.width=128;c.height=64;const ctx=c.getContext('2d');
  ctx.drawImage(this.environmentCanvas,0,0,128,64);ctx.globalAlpha=.78;
  // Keep the blur's spill across the join when the rear hemisphere mirrors
  // the front. Only the backdrop is softened over the port's lighting.
  const half=document.createElement('canvas');half.width=70;half.height=64;
  const walls=half.getContext('2d');walls.drawImage(image,0,0,64,64);blurCanvas(walls,2);
  ctx.drawImage(half,0,0);
  ctx.save();ctx.translate(128,0);ctx.scale(-1,1);ctx.drawImage(half,0,0);ctx.restore();
  this.backdropKey=key;this.replaceEnvironment(c);
  // The phone compositor already has the full painted plate at the correct
  // crop. Only the transparent hull and its deck lighting need WebGL pixels.
  if(!this.touchDevice){
   this.backdropTexture?.dispose();
   this.backdropTexture=new THREE.Texture(image);this.backdropTexture.magFilter=THREE.NearestFilter;this.backdropTexture.minFilter=THREE.NearestFilter;this.backdropTexture.generateMipmaps=false;this.backdropTexture.needsUpdate=true;
   this.finish.uniforms.tBackdrop.value=this.backdropTexture;this.finish.uniforms.uHasBackdrop.value=1;
  }
  if(!this.paused)this.render();
 }
 resizeOutput(width,height,scale){
  // Keep the default drawing buffer through dock/film switches. Changing its
  // dimensions can block the driver even when queued work has already ended.
  // Only the active viewport is drawn; CSS places its top edge at the host's
  // top edge, retaining the exact old integer pixel scale and crop.
  const capacityWidth=Math.max(width,this.touchDevice?768:960),capacityHeight=Math.max(height,this.touchDevice?480:600);
  if(this.canvas.width!==capacityWidth||this.canvas.height!==capacityHeight)this.renderer.setSize(capacityWidth,capacityHeight,false);
  this.target.setSize(width,height);
  this.finish.uniforms.uSceneResolution.value.set(width,height);
  this.canvas.style.width=`${capacityWidth*scale}px`;this.canvas.style.height=`${capacityHeight*scale}px`;
  this.canvas.style.transform=`translateY(${(height-capacityHeight)*scale}px)`;this.canvas.dataset.pixelScale=String(scale);
 }
 resize(){
  if(!this.host?.isConnected||this.disposed||!this.host.clientWidth||!this.host.clientHeight||(this.transit&&window.innerHeight>window.innerWidth))return;
  const width=Math.max(1,this.host.clientWidth),height=Math.max(1,this.host.clientHeight),r=this.host.getBoundingClientRect(),parent=this.host.parentElement.getBoundingClientRect();
  const composite=!this.transit&&this.outputHost!==this.host,output=composite?this.outputHost.getBoundingClientRect():r;
  const qualityMode=this.flightPresentation?.qualityMode??'auto',qualityScale=this.flightPresentation?.qualityScale??1;
  const dockWidth=Math.min(this.touchDevice?768:960,output.width*(this.touchDevice?432:600)/output.height);
  const {width:w,height:h,scale}=this.transit
   ?flightRenderSize(output.width,output.height,qualityMode,qualityScale,this.touchDevice||isAppleTouchDevice())
   :pixelRenderSize(output.width,output.height,dockWidth,this.touchDevice&&composite,1.2);
  this.resizeOutput(w,h,scale);
  this.sceneViewport.set(0,0,w,h);this.deck.uniforms.uDeckResolution.value.set(w,h);
  const aspect=width/height;if(this.transit)this.transit.resize(aspect);else{this.camera.left=-4.5*aspect;this.camera.right=4.5*aspect;this.camera.zoom=this.placementZoom??1;this.camera.updateProjectionMatrix();}
  this.originX=r.left-parent.left;this.originY=r.top-parent.top;this.cssWidth=width;this.cssHeight=height;this.clipWidth=parent.width;this.clipHeight=parent.height;
  if(!this.transit&&this.restBounds&&this.placementZoom===undefined){
   // Larger ships keep their hull scale, but never lose a nose/engine to the
   // viewport edge when a painted landing pad sits near a phone's bezel.
   this.camera.updateMatrixWorld();let fit=1;const cx=this.originX+width*.5,cy=this.originY+height*.5;
   for(let i=0;i<8;i++){
    const b=this.restBounds;this.point.set(i&1?b.max.x:b.min.x,(i&2?b.max.y:b.min.y)+.2,i&4?b.max.z:b.min.z).project(this.camera);
    const dx=this.point.x*width*.5,dy=-this.point.y*height*.5;
    if(dx>0)fit=Math.min(fit,(parent.width-cx-14)/dx);else if(dx<0)fit=Math.min(fit,(cx-14)/-dx);
    if(dy>0)fit=Math.min(fit,(parent.height-cy-14)/dy);else if(dy<0)fit=Math.min(fit,(cy-14)/-dy);
   }
   this.camera.zoom=THREE.MathUtils.clamp(fit,.2,1);this.camera.updateProjectionMatrix();this.reflection.dirty=true;
  }
  if(!this.transit){
   this.camera.updateMatrixWorld();
   frameConcourseCamera(this.camera,width,height,r.left-output.left,r.top-output.top,output.width,output.height,this.renderCamera);
   this.renderCamera.matrixWorldAutoUpdate=false;
   this.reflection.dirty=true;
   this.refreshFlightPath();
  }
  // Mounting the next dock starts paused: its old hull, lighting and backdrop
  // need not be redrawn before configure/prepareDockScene replaces them.
  if(this.model&&!this.paused)this.render();
 }
 refreshFlightPath(){
  if(!this.framingBounds||!this.renderCamera)return;
  const camera=this.renderCamera;
  this.flightPath??={entry:new THREE.Vector3(),exit:new THREE.Vector3()};
  this.motionRight??=new THREE.Vector3();this.motionUp??=new THREE.Vector3();this.motionDirection??=new THREE.Vector3();this.motionForward??=new THREE.Vector3();
  this.motionBounds??=new THREE.Box3();this.motionMatrix??=new THREE.Matrix4();this.motionEuler??=new THREE.Euler();this.motionQuaternion??=new THREE.Quaternion();this.motionOffset??=new THREE.Vector3();this.motionUnit??=new THREE.Vector3(1,1,1);
  this.motionRight.setFromMatrixColumn(camera.matrixWorld,0);this.motionUp.setFromMatrixColumn(camera.matrixWorld,1);
  for(const phase of ['landing','takeoff']){
   const p=concoursePose(phase,phase==='landing'?0:1),r=this.dockRotation,sign=phase==='landing'?-1:1;
   this.motionForward.set(-Math.sin(r.y+p.yaw),0,-Math.cos(r.y+p.yaw));
   let dx=this.motionForward.dot(this.motionRight)*sign;if(Math.abs(dx)<.25)dx=dx<0?-.25:.25;
   const dy=Math.max(.3,this.motionForward.dot(this.motionUp)*sign+.25);
   this.motionDirection.copy(this.motionRight).multiplyScalar(dx).addScaledVector(this.motionUp,dy).normalize();
   this.motionEuler.set(r.x+p.pitch,r.y+p.yaw,r.z+p.roll);this.motionQuaternion.setFromEuler(this.motionEuler);
   const height=this.dockHeight(.14)+(phase==='takeoff'?1.2:0);
   this.motionMatrix.compose(this.motionOffset.set(0,height+this.deckLift,0),this.motionQuaternion,this.motionUnit);
   this.motionBounds.copy(this.framingBounds).applyMatrix4(this.motionMatrix);
   let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
   for(let i=0;i<8;i++){const b=this.motionBounds;this.point.set(i&1?b.max.x:b.min.x,i&2?b.max.y:b.min.y,i&4?b.max.z:b.min.z).project(camera);x0=Math.min(x0,this.point.x);x1=Math.max(x1,this.point.x);y0=Math.min(y0,this.point.y);y1=Math.max(y1,this.point.y);}
   this.point.set(0,0,0).project(camera);const ox=this.point.x,oy=this.point.y;this.point.copy(this.motionDirection).project(camera);
   const vx=this.point.x-ox,vy=this.point.y-oy,margin=.12;
   const tx=Math.abs(vx)<1e-8?Infinity:(vx>0?1+margin-x0:-1-margin-x1)/vx;
   const ty=Math.abs(vy)<1e-8?Infinity:(vy>0?1+margin-y0:-1-margin-y1)/vy;
   const distance=Math.max(.5,Math.min(tx,ty));this.motionOffset.copy(this.motionDirection).multiplyScalar(distance);
   const dest=this.flightPath[phase==='landing'?'entry':'exit'],v=this.motionOffset;
   dest.set(v.x*this.dockCos-v.z*this.dockSin,v.y,v.x*this.dockSin+v.z*this.dockCos);
  }
 }
 setBackdropFraming(x,y,w,h){this.finish.uniforms.uBackdropUV.value.set(x,y,w,h);}
 setLayout(layout){
  const r=layout.rotationDeg;this.dockRotation??=new THREE.Euler();this.dockRotation.set(r.pitch*Math.PI/180,r.yaw*Math.PI/180,r.roll*Math.PI/180);
  this.parkOnDeck=layout.deckAligned;
  if(this.camera){
   this.camera.position.set(7,layout.elevation??5,-9);this.camera.up.set(0,1,0);
   if(layout.deckAligned){
    // Apply the painted deck's tilt to the view. In scene coordinates the
    // hull, shadow receiver and reflection still share a level floor.
    this.deckView??=new THREE.Quaternion();
    this.deckYaw??=new THREE.Quaternion();
    this.deckHeading??=new THREE.Euler();
    this.deckHeading.set(0,this.dockRotation.y,0);
    this.deckView.setFromEuler(this.dockRotation).invert();
    this.deckYaw.setFromEuler(this.deckHeading);
    this.deckView.premultiply(this.deckYaw);
    this.camera.position.applyQuaternion(this.deckView);
    this.camera.up.applyQuaternion(this.deckView);
    this.dockRotation.copy(this.deckHeading);
   }
   this.camera.lookAt(0,0,0);
   this.camera.updateMatrixWorld();
  }
  this.dockSin=Math.sin(this.dockRotation.y);this.dockCos=Math.cos(this.dockRotation.y);this.deckLift=0;
  if(this.modelBounds){
   this.layoutMatrix??=new THREE.Matrix4();this.layoutMatrix.makeRotationFromEuler(this.dockRotation);
   this.restBounds??=new THREE.Box3();this.restBounds.copy(this.modelBounds).applyMatrix4(this.layoutMatrix);
   this.deckLift=Math.max(0,-this.restBounds.min.y);
   this.restBounds.copy(this.framingBounds??this.modelBounds).applyMatrix4(this.layoutMatrix);this.restBounds.min.y+=this.deckLift;this.restBounds.max.y+=this.deckLift;
  }
 }
 resetPose(){this.applyPose(concoursePose('idle',0));}
 dockHeight(height){return this.parkOnDeck?Math.max(.02,height-.12):height;}
 applyPose(p){
  this.deckClearance=p.y;
  if(this.transit){this.pivot.position.set(p.x,p.y,p.z);this.pivot.rotation.set(p.pitch,p.yaw,p.roll);}
  else{const r=this.dockRotation;this.deckClearance=this.dockHeight(p.y);this.pivot.position.set(p.x*this.dockCos+p.z*this.dockSin,this.deckClearance+this.deckLift*p.scale,p.z*this.dockCos-p.x*this.dockSin);this.pivot.rotation.set(p.pitch+r.x,p.yaw+r.y,p.roll+r.z);}
  this.pivot.scale.setScalar(p.scale);
  this.jets?.set(p.thrust,(this.transit?this.transit.progress*this.transit.duration:this.elapsed)/1000);
  for(const glow of this.glows){
   glow.material.opacity=Math.min(1,p.thrust*1.36);
   glow.scale.setScalar(.1+p.thrust*.25);
  }
 }
 render(){
  if(this.helixScene&&!this.transit)return;
  if(this.disposed||this.contextLost||!this.model||this.dockPreparing||this.transitPreparing)return;
  const view=this.transit??this;
  const waiting=!this.transit&&this.waitingArrival;
  if(!this.transit&&!waiting){
   const fade=concourseGroundFade(this.deckClearance??.14);
   this.ground.material.opacity=this.profile.shadow*fade;
   // Wider, lighter penumbra at height; no detached floor effects in flight.
   this.sun.shadow.intensity=fade>.005?1:0;
   this.sun.shadow.radius=2+Math.max(0,(this.deckClearance??.14)-.14)*5;
   this.reflection.setHeight(fade);
   // Reflections must not consume a shadow refresh intended for the main view.
   this.renderer.shadowMap.needsUpdate=false;
   this.reflection.update(this,performance.now());
   this.renderer.shadowMap.needsUpdate=fade>.005&&this.ground.visible&&this.pivot.visible&&this.model.visible;
  }
  this.finish.uniforms.uConcourse.value=this.transit?0:1;
  // Keep scenery visible during model preparation, without flashing a settled
  // hull before its arrival starts. Atmosphere shots keep their separate poses.
  const pivotVisible=this.pivot.visible,groundVisible=this.ground.visible,reflectionVisible=this.reflection.plane.visible;
  if(waiting){this.pivot.visible=false;this.ground.visible=false;this.reflection.plane.visible=false;}
  else if(!this.transit&&this.ground.material.opacity<=.001)this.ground.visible=false;
  this.target.viewport.copy(this.sceneViewport);this.renderer.setRenderTarget(this.target);
  try{this.renderer.render(view.scene,this.transit?view.camera:this.renderCamera);}
  finally{this.pivot.visible=pivotVisible;this.ground.visible=groundVisible;this.reflection.plane.visible=reflectionVisible;}
  if(this.transit){bindPixelResolve(this.transitFinish,this.target.texture,this.target,view.camera,SPACE_EXPOSURE);this.transitFinish.uniforms.uFade.value=this.finish.uniforms.uFade.value;}
  this.quad.material=this.transit?this.transitFinish:this.finish;
  this.renderer.setRenderTarget(null);this.renderer.setViewport(0,0,this.sceneViewport.z,this.sceneViewport.w);this.renderer.render(this.quad,this.quadCamera);
  if(this.canvas.style.visibility)this.canvas.style.visibility='';
  if(!this.transit&&this.outputHost!==this.host&&this.outputHost.classList.contains('has-concourse-composite')!==Boolean(this.backdropKey))
   this.outputHost.classList.toggle('has-concourse-composite',Boolean(this.backdropKey));
  this.renderCount=(this.renderCount??0)+1;
  if(!this.transit&&this.button&&this.phase!=='takeoff'){
   this.bounds.setFromObject(this.pivot);let x0=1,y0=1,x1=-1,y1=-1;
   for(let i=0;i<8;i++){this.point.set(i&1?this.bounds.max.x:this.bounds.min.x,i&2?this.bounds.max.y:this.bounds.min.y,i&4?this.bounds.max.z:this.bounds.min.z).project(this.camera);x0=Math.min(x0,this.point.x);x1=Math.max(x1,this.point.x);y0=Math.min(y0,this.point.y);y1=Math.max(y1,this.point.y);}
   const rawLeft=this.originX+(x0*.5+.5)*this.cssWidth,rawTop=this.originY+(-y1*.5+.5)*this.cssHeight;
   // Authored placements can put empty corners of the projected 3D box beyond
   // the scene. Keep the launch hit area inside the usable screen without
   // changing the approved hull position or scale.
   const left=Math.max(0,Math.min(rawLeft,this.clipWidth-44)),top=Math.max(0,Math.min(rawTop,this.clipHeight-44));
   const width=Math.min(this.clipWidth-left,Math.max(44,this.originX+(x1*.5+.5)*this.cssWidth-left));
   const height=Math.min(this.clipHeight-top,Math.max(44,this.originY+(-y0*.5+.5)*this.cssHeight-top));
   // The hit area follows the hover and landing to the nearest CSS pixel.
   const x=Math.round(left),y=Math.round(top),w=Math.round(left+width)-x,h=Math.round(top+height)-y;
   const style=this.button.style;
   if(x!==this.hitLeft){this.hitLeft=x;style.left=x+'px';}
   if(y!==this.hitTop){this.hitTop=y;style.top=y+'px';}
   if(w!==this.hitWidth){this.hitWidth=w;style.width=w+'px';}
   if(h!==this.hitHeight){this.hitHeight=h;style.height=h+'px';}
  }
 }
 prepareStation(location,worldSeed){this.stationView??=new StationTransit(stabilizeConcourseNormals,stationOccupantScale,this.renderer);return this.stationView.prepare(location,worldSeed);}
 async warmStationExit(){
  const shot=this.stationView,generation=this.transitGeneration;
  if(!this.touchDevice||!this.helixScene||!shot?.ready||shot.id!==this.location)return;
  // The room animates takeoff on its own canvas. The dock renderer can
  // already link the exterior's lights and hull without moving the ship,
  // borrowing the room's camera or asking for any extra models.
  const stopped=()=>this.disposed||this.contextLost||this.phase!=='takeoff'||this.transitGeneration!==generation||
   !this.helixScene||this.stationView!==shot||this.location!==shot.id||document.hidden;
  if(!await shot.ready||stopped())return;
  const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
  const options={shouldCancel:stopped,lightingScene:shot.scene,nextFrame:frame,uploads:new FrameTextureUploads()};
  await frame();
  if(stopped())return;
  this.exteriorEnvironment=createSpaceEnvironment(LOCATIONS[this.location].systemId,this.exteriorEnvironment);
  shot.scene.environment=this.exteriorEnvironment;
  this.transitWarmupTarget??=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType});
  for(const root of [shot.scene,this.pivot]){
   if(!await prepareRenderScene(this.renderer,root,shot.camera,this.transitWarmupTarget,options))return;
   await frame();
   if(stopped())return;
  }
  const quad=new THREE.Mesh(this.quad.geometry,this.transitFinish);
  await prepareRenderScene(this.renderer,quad,this.quadCamera,null,{shouldCancel:stopped});
 }
 async playAtmosphere(host,direction,location,canStart,surface){return this.playExterior(host,direction,location,canStart,surface,false);}
 async playStation(host,direction,location,canStart,data){return this.playExterior(host,direction,location,canStart,data,true);}
 async playExterior(host,direction,location,canStart,data,station){
  this.stop();this.finishAnimation(false);this.endAtmosphere();
  const origin={host:this.host,button:this.button},generation=this.transitGeneration=(this.transitGeneration??0)+1;
  let shot;
  this.exteriorEnvironment=createSpaceEnvironment(LOCATIONS[location].systemId,this.exteriorEnvironment);
  if(station){
   if(!await this.prepareStation(location,data?.worldSeed)||this.disposed||this.contextLost||this.transitGeneration!==generation)return false;
   shot=this.stationView;
   const cancelled=()=>this.disposed||this.contextLost||this.transitGeneration!==generation;
   await shot.prepareTraffic(location,data?.traffic,cancelled);
   if(cancelled())return false;
   const size=this.modelBounds.getSize(this.point);
   shot.configure(this.pivot,this.exteriorEnvironment,location,direction,{...data,hullLength:Math.max(size.x,size.y,size.z),hullHeight:size.y});
  }else{
   shot=this.atmosphereView??=new PlanetTransit(this.pivot,this.exteriorEnvironment,location,direction,data);
   shot.configure(this.pivot,this.exteriorEnvironment,location,direction,data);
  }
  shot.origin=origin;this.transit=shot;
  const preparing=this.transitPreparing={skipped:false};
  let completed=false;
  try{
   // Resizing the drawing buffer can otherwise wait synchronously for the
   // previous dock frame. Drain that queue without blocking input first.
   await waitForRenderWork(this.renderer,{shouldCancel:()=>this.disposed||this.contextLost||this.transitGeneration!==generation||preparing.skipped});
   if(this.disposed||this.contextLost||this.transitGeneration!==generation)return false;
   if(preparing.skipped){completed=true;return true;}
   this.renderer.shadowMap.enabled=false;this.finish.uniforms.uExposure.value=SPACE_EXPOSURE;this.attach(host,null);
   await prepareRenderScene(this.renderer,shot.scene,shot.camera,this.target,{shouldCancel:()=>this.disposed||this.contextLost||this.transitGeneration!==generation||preparing.skipped});
   if(this.disposed||this.contextLost||this.transitGeneration!==generation)return false;
   if(preparing.skipped){completed=true;return true;}
   if(this.transitFinish&&this.quad){
    const previous=this.quad.material;this.quad.material=this.transitFinish;
    try{await prepareRenderScene(this.renderer,this.quad,this.quadCamera,null,{shouldCancel:()=>this.disposed||this.contextLost||this.transitGeneration!==generation||preparing.skipped});}
    finally{this.quad.material=previous;}
    if(this.disposed||this.contextLost||this.transitGeneration!==generation)return false;
    if(preparing.skipped){completed=true;return true;}
   }
   this.transitWarmupTarget??=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType});
   warmRenderBuffers(this.renderer,shot.scene,shot.camera,this.transitWarmupTarget);
   await waitForRenderWork(this.renderer,{shouldCancel:()=>this.disposed||this.contextLost||this.transitGeneration!==generation||preparing.skipped});
   if(this.disposed||this.contextLost||this.transitGeneration!==generation)return false;
   if(preparing.skipped){completed=true;return true;}
   this.transitPreparing=undefined;
   completed=await this.animate(direction,canStart);
   if(completed&&direction==='entry'){
    // Returning to the dock changes the buffer size too. The final film draw
    // must finish before that resize, just like the dock draw on the way in.
    this.transitPreparing=preparing;
    await waitForRenderWork(this.renderer,{shouldCancel:()=>this.disposed||this.contextLost||this.transitGeneration!==generation||preparing.skipped});
    if(this.disposed||this.contextLost||this.transitGeneration!==generation)return false;
   }
   return completed;
  }
  finally{if(this.transitPreparing===preparing)this.transitPreparing=undefined;if(this.transit===shot&&this.transitGeneration===generation){this.stop();this.endAtmosphere({deferDock:direction==='exit'&&completed});}}
 }
 endAtmosphere({deferDock=false}={}){
  const shot=this.transit;if(!shot)return;this.transit=undefined;this.transitGeneration++;
  this.scene.add(this.pivot);shot.release();this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.needsUpdate=true;
  this.finish.uniforms.uExposure.value=concourseLighting(this.location).exposure;this.finish.uniforms.uFade.value=1;
  this.resetPose();
  const pending=this.pendingBackdrop;this.pendingBackdrop=undefined;
  if(deferDock&&!this.disposed)this.pendingDockAttach={...shot.origin,backdrop:pending};
  else{
   if(!this.disposed&&shot.origin.host?.isConnected)this.attach(shot.origin.host,shot.origin.button);
   if(pending?.isConnected&&!this.disposed)this.setBackdrop(pending);
  }
 }
 skipAtmosphere(){if(this.transit){if(this.transitPreparing)this.transitPreparing.skipped=true;this.stop();this.finishAnimation(true);}}
 skipLanding(){if(!this.transit&&this.phase==='landing'){this.resetPose();this.finish.uniforms.uFade.value=1;this.render();this.finishAnimation(true);}}
 animate(phase,canStart){this.finishAnimation(false);this.phase=phase;this.phaseStart=undefined;this.elapsed=0;this.canStart=canStart;if(!this.transit){this.waitingArrival=false;this.reflection.dirty=true;this.renderer.shadowMap.needsUpdate=true;}const pose=this.transit?this.transit.update(0):concoursePose(phase,0,0,this.flightPath);this.applyPose(pose);this.finish.uniforms.uFade.value=pose.fade??1;this.render();this.resume();return new Promise(resolve=>{this.animationResolve=resolve;});}
 finishAnimation(result){this.stopAnimationSound();const resolve=this.animationResolve;this.animationResolve=undefined;if(resolve)resolve(result);this.phase='idle';this.phaseStart=undefined;}
 resume(){this.paused=false;if(this.disposed||this.contextLost||document.hidden||this.raf)return;
  // A completed exit goes straight to the cockpit. Restore the dock only if
  // a refused launch or another explicit resume actually needs that view.
  const pending=this.pendingDockAttach;
  if(pending){this.pendingDockAttach=undefined;if(pending.host?.isConnected){this.attach(pending.host,pending.button);if(pending.backdrop?.isConnected)this.setBackdrop(pending.backdrop);}}
  this.budget.reset();this.raf=requestAnimationFrame(this.tick);}
 stopAnimationSound(){if(this.soundActive){this.onAnimationSound?.('stop');this.soundActive=false;}}
 stop(){if(this.raf)cancelAnimationFrame(this.raf);this.raf=0;this.stopAnimationSound();}
 pause(){this.paused=true;this.transitGeneration=(this.transitGeneration??0)+1;this.stop();this.finishAnimation(false);this.endAtmosphere();}
 tick=now=>{
  this.raf=0;if(this.paused||this.disposed||!this.host?.isConnected||document.hidden||this.contextLost||!this.model||!this.host.classList.contains('has-model')||(this.transit&&window.innerHeight>window.innerWidth)){this.stopAnimationSound();return;}
  if(this.phase==='idle'&&(this.mapOpen||this.helixScene))return;
  if(orientationNoticeVisible()){
   // Keep the crossing pending. Do not complete or restart the film while
   // the pilot is holding the phone upright.
   this.stopAnimationSound();this.budget.reset();
   this.raf=requestAnimationFrame(this.tick);return;
  }
  const fps=this.phase==='idle'?(this.touchDevice?20:24):30;
  const dt=this.budget.take(now,fps);if(dt!==null){
   if(this.phaseStart===undefined&&(!this.canStart||this.canStart()))this.phaseStart=now;
   if(this.phaseStart!==undefined)this.elapsed+=dt*1000;
   const duration=this.transit?.duration??(this.phase==='takeoff'?1650:2600),t=this.reducedMotion?1:Math.min(1,this.elapsed/duration);
   const pose=this.transit ? this.transit.update(t)
    : this.phase==='idle' ? hoverPose(this.reducedMotion?0:now/1000,this.hover)
    : concoursePose(this.phase,t,0,this.flightPath);
   this.applyPose(pose);this.finish.uniforms.uFade.value=pose.fade??1;
   if(this.phase!=='idle'&&this.phaseStart!==undefined&&t<1){
    const kind=this.transit?(this.transit===this.stationView?'station':this.transit.soundKind):(this.soundEnvironment==='planet'?'planet-pad':'station-pad');
    this.point.copy(this.pivot.position).project(this.transit?.camera??this.renderCamera);
    if(!this.soundActive){this.soundActive=true;this.onAnimationSound?.('start',this.phase,kind,t,this.point.x*.65);}
    this.onAnimationSound?.('update',this.phase,kind,t,this.point.x*.65);
   }
   this.render();if(this.phase!=='idle'&&t>=1){const departed=this.phase==='takeoff'||!!this.transit;this.finishAnimation(true);if(departed)return;}
   if(this.reducedMotion&&this.phase==='idle')return;
  }this.raf=requestAnimationFrame(this.tick);
 };
 dispose(){if(this.disposed)return;this.disposed=true;this.pause();this.outputHost?.classList.remove('has-concourse-composite');this.generation++;releaseViewObserver(this.resizeObserver);this.resizeObserver=undefined;if(this.resizeFrame)cancelAnimationFrame(this.resizeFrame);window.removeEventListener('resize',this.onViewportResize);window.visualViewport?.removeEventListener('resize',this.onViewportResize);document.removeEventListener('visibilitychange',this.onVisibility);this.motionQuery.removeEventListener('change',this.onMotion);this.canvas.removeEventListener('webglcontextlost',this.onLost);this.canvas.removeEventListener('webglcontextrestored',this.onRestored);
  this.inspectionEnvironment?.dispose();
  this.jets?.dispose();this.atmosphereView?.dispose();this.stationView?.dispose();this.exteriorEnvironment?.dispose();this.transitWarmupTarget?.dispose();this.reflection.dispose();for(const glow of this.glows)glow.material.dispose();if(this.model)disposeObject(this.model);this.ground.geometry.dispose();this.ground.material.dispose();this.sun.shadow.map?.dispose();this.scene.environment?.dispose();this.exhaustTexture?.dispose();this.backdropTexture?.dispose();this.target.dispose();this.finish.dispose();this.transitFinish.dispose();this.quad.geometry.dispose();this.renderer.dispose();this.canvas.remove();
 }
}
