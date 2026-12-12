// Local chart positions and port offsets are in thousands of flight units.
const bodyPoses = {
    'redwake:fleck':[39,2,-69,6800], 'redwake:carmine':[-139,-18,120,17500],
    'redwake:blackglass':[-178,-26,142,4500], 'redwake:redwake-belt':[118,18,-62,3420],
    'ember-drift:ferrum':[117,-8,70,7400], 'ember-drift:ember-belt':[-81,5,-92,4600],
    'ember-drift:kiln':[-76,7,-94,2400],
    'slatefall:gable':[-121,8,-76,7800], 'slatefall:weft':[-98,15,-66,3300],
    'slatefall:slatefall-group':[76,-7,102,4100], 'slatefall:slategate':[82,-6,102,2200],
    'coppercut:vitria':[-116,6,-108,8200], 'coppercut:main-belt':[63,-3,79,4500],
    'coppercut:talus':[69,-2,79,2600], 'coppercut:garnet':[146,-12,-100,18200], 'coppercut:talc':[114,1,-122,4600],
    'torchline:bellows':[83,-5,81,22000], 'torchline:lacuna':[-147,13,-114,8200],
    'ringflame:crucible':[-81,5,-88,20100], 'ringflame:crucible-rings':[-42,5,-88,3600],
    'ringflame:cinderice':[-125,8,-102,5100],
    'saltvault:saltern':[91,2,-78,11400], 'saltvault:shackle':[119,14,-61,4900],
    'ironlock:gaol':[-76,1,94,10800], 'ironlock:pardon':[-94,28,112,4200],
    'ironlock:outer-debris-belt':[131,-17,-103,4300],
    'sable-cut:pike':[129,8,-81,8100], 'sable-cut:inclined-belt':[-76,-12,99,4400],
    'sable-cut:fang':[-71,-8,100,2200], 'sable-cut:cleft':[-69,-6.7,103.5,2300],
    'hushstep:hush':[91,-11,107,5800], 'hushstep:anchor':[74,-4,94,3300],
    'hushstep:ember-veil':[-181,54,-158,40],
};
const portOffsets = {
    blackglass:[0,0,0], cinder:[70,-4,-98], 'ember-quarry':[3.4,1.9,-1.8],
    'slatefall-quarry':[-3.8,2.3,1.1], 'claim-step':[3.2,2.1,-2.5],
    'coppercut-quarry':[3.9,2.2,-1.5], 'torchline-gasworks':[12,22,-7],
    'ringflame-works':[43,8,6], 'coldtrap-gasworks':[-6,6,-4],
    'saltvault-stockade':[-7,4,3], 'ironlock-stockade':[-4.4,5.2,4.7], 'truce-mooring':[5.3,-3.4,3.9],
    'sable-stockade':[4.1,2.6,1.4], torchwell:[4.8,3.3,2.3],
};
const markets = {
    blackglass:{arms:1.48, food:1.25, medicine:1.26, ore:.86},
    cinder:{ore:.79, scrap:.83, food:1.30, machinery:1.28, water:1.22},
    'ember-quarry':{ore:1.44, scrap:1.35, machinery:1.31, water:1.21},
    'slatefall-quarry':{scrap:.62, ore:.82, machinery:1.29, food:1.25},
    'claim-step':{scrap:.72, machinery:1.26, food:1.28},
    'coppercut-quarry':{ore:.60, machinery:1.36, food:1.28, water:1.24},
    'torchline-gasworks':{machinery:1.37, electronics:1.21, water:1.18, food:1.17},
    'ringflame-works':{machinery:1.29, electronics:1.24, food:1.12},
    'coldtrap-gasworks':{machinery:1.25, electronics:1.16, water:.85},
    'saltvault-stockade':{machinery:1.37, electronics:1.24, food:1.18, scrap:.89},
    'ironlock-stockade':{water:1.35, food:1.36, medicine:1.40, electronics:.80},
    'truce-mooring':{water:1, food:1, medicine:.80, electronics:1.35},
    'sable-stockade':{arms:1.44, machinery:1.26, food:1.24},
    torchwell:{machinery:1.43, electronics:1.27, food:1.23, scrap:.80},
};
const portPaint = {
    blackglass:['#b35346','#514b4c'], cinder:['#daac7d','#56534f'],
    'ember-quarry':['#d7784e','#42454b'], 'slatefall-quarry':['#b6796a','#54565c'],
    'claim-step':['#95c7c2','#727375'], 'coppercut-quarry':['#c6795e','#44484c'],
    'torchline-gasworks':['#e58b4d','#474f5a'], 'ringflame-works':['#e9dfcf','#ac6a50'],
    'coldtrap-gasworks':['#a4c7d7','#767a7d'], 'saltvault-stockade':['#e5dfd0','#773f42'],
    'ironlock-stockade':['#d15f4b','#37363c'], 'truce-mooring':['#a2c7ab','#d9d4b6'],
    'sable-stockade':['#a3584e','#36383e'], torchwell:['#cc9759','#51585d'],
};
const fix=(id,name,anchorId,offset,description,scanRouteId)=>({id,name,anchorId,offset,description,scanRouteId});
const fixes = [
    fix('redwake:loading-ledge','Blackglass Loading Ledge','redwake:blackglass',[4.6,.7,2.3],'Tender pallets wait on an old ledge outside the crater wall. The protected Cinder convoy follows a different line out of the belt.'),
    fix('ember-drift:kiln-mouth','Kiln Mouth','ember-drift:kiln',[0,.88,.30],'Two slag guides mark the open excavation. Beyond the disposal track a wrecked miner lies below the working rim.'),
    fix('slatefall:work-grey-chute-workface','Grey Chute Workface','slatefall:slategate',[0,.81,.10],'Parallel cuts expose the firm rock beneath the tailings. The low gallery separates ore cutters from the loaded haulers.'),
    {...fix('coppercut:crucible','The Crucible','coppercut:main-belt',[16,8,-12],'Red Talon crews hold the old consortium crusher. Amber lights mark the main shaft. The vent opens on the far side.'),kind:'field',radius:3000},
    fix('coppercut:work-scale-run-deep-cut','Scale Run Deep Cut','coppercut:talus',[0,.16,0],'Two opposing weigh decks reach into the canyon at different heights. The outbound loader clears the outer scales before turning up toward the quarry.'),
    fix('torchline:work-high-draw-collection-loop','High Draw Collection Loop','torchline:bellows',[9,21,4],'Paired collectors hand the storm draw over above the cloud tops. One transfer line hangs loose outside the returning tanker’s coupling.'),
    fix('ringflame:coldtrap-seam','Coldtrap Shadow Seam','ringflame:crucible-rings',[-1,2,-1.2],'Follow the service markers above the dark break in the rings. Tankers pass from warm sun into shadow on the way to storage.'),
    fix('saltvault:transfer-hollow','Transfer Hollow','saltvault:shackle',[-4,4.7,2.5],'Two guarded cargo cages sit across the transfer hollow from the passenger platform. The lien owner waits on the open side.'),
    fix('ironlock:truce-gap','Truce Gap','ironlock:pardon',[4.3,-3.2,2.8],'The lower neutral marker overlooks the handoff. A released shuttle has cleared the upper approach and cast off its distress pod.'),
    fix('ironlock:distress-pod','Released Shuttle Distress Pod','ironlock:pardon',[4.57,-3.29,2.94],'Scan the relief pilot’s abandoned pod to read the return bearing for Watchfire.','ironlock--watchfire'),
    fix('sable-cut:the-fork','The Fork','sable-cut:fang',[1,.70,1.55],'Fang and Cleft overlap from the gate. A narrow sightline between the lookout rocks reveals the ships guarding each end.'),
    fix('hushstep:work-deadwater-service-drift','Deadwater Service Drift','hushstep:anchor',[-3.5,1.3,-1.4],'The unlit service drift passes behind Anchor, opposite Torchwell. A passive marker survives beyond the repair cradle.'),
    fix('hushstep:passive-marker','Deadwater Passive Marker','hushstep:anchor',[-3.71,1.36,-1.65],'Scan the old passive marker in Anchor’s shadow. Its maintenance log holds a quiet bearing to Ember Drift.','ember-drift--hushstep'),
];
const contacts = {
    'coppercut-quarry':{id:'vitti-dall',name:'Vitti Dall',role:'Weigh operator',portraitFaction:'pirates',marketTipster:true,lines:['Go down the deep cut to see both scales. We sell ore straight off the upper deck. The furnaces at Ember Quarry buy raw loads.']},
    'truce-mooring':{id:'lis-aru',name:'Lis Aru',role:'Release pilot',portraitFaction:'independents',lines:['A released shuttle left a distress pod just past the neutral marker. Its pilot flew relief into Watchfire. The backup recorder still holds the route.']},
    torchwell:{id:'orin-mae',name:'Orin Mae',role:'Repair pilot',portraitFaction:'independents',lines:['Follow Deadwater on the far side of Anchor. The old passive marker carries our return from Ember Drift. Leave the lit approach to the tug.']},
};
export const REDWAKE_EXPANSE_LAYOUT = {
    bodyPoses, portOffsets, markets, portPaint, fixes, contacts,
    bodyAliases:{'redwake:blackglass':'blackglass','redwake:redwake-belt':'redwake-belt'},
    sunPositions:{redwake:[-680000,-60000,590000], 'ember-drift':[650000,140000,570000], slatefall:[-630000,125000,-610000],
        coppercut:[625000,160000,-610000], torchline:[-610000,94000,640000], ringflame:[650000,60000,580000],
        saltvault:[610000,215000,-610000], ironlock:[-630000,130000,-610000], 'sable-cut':[655000,-80000,-580000], hushstep:[590000,90000,660000]},
    gatePositions:{
        'ember-drift--hushstep-point':[-81700,8800,-99000], 'hushstep--ember-drift-point':[66800,3300,90300],
        'ironlock--watchfire-point':[-83700,21000,121000], 'torchline--triskel-point':[103000,19900,61500],
        'ember-drift--coppercut-point':[-104000,22600,-117000], 'coppercut--ember-drift-point':[97900,15700,119000],
    },
};
