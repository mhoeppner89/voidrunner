// Local coordinates use thousands of units. Radii and jump endpoints use flight units.
const bodyPoses = {
    'pale-ring:clast':[-122,-9,-84,7600], 'pale-ring:cantle':[86,0,92,18300],
    'pale-ring:pale-rings':[120,0,92,3650], 'pale-ring:chalk':[119,9,69,5100], 'pale-ring:rooklet':[58,-13,111,3100],
    'boreal:sinter':[-132,-4,74,8600], 'boreal:skeld':[78,6,-107,19300],
    'boreal:boreal':[110,15,-85,7400], 'boreal:rauk':[52,-8,-131,4300],
    'farwatch:cowl':[-74,8,95,12200], 'farwatch:dead-transit':[-62,12,105,4100], 'farwatch:thorn':[138,-16,-94,17500],
    'parallax:aster':[-119,6,79,10400], 'parallax:stylus':[-94,16,92,4700], 'parallax:skein':[126,-16,-86,13500],
    'sidereal:dimbit':[119,-10,89,6900], 'sidereal:merit':[-72,3,-91,18400],
    'sidereal:ilex':[-109,7,-98,3900], 'sidereal:vernier':[-47,18,-71,4600],
    'sidereal:reference-pulsar':[182,81,165,40],
    'longwatch:cusp':[94,11,-89,13000], 'longwatch:outer-dust-belt':[-147,-13,111,4400],
    'tripoint:confluence':[-78,6,102,11200], 'tripoint:notch':[-110,2,120,4100], 'tripoint:emissary':[153,-17,-88,7500],
    'triskel:thane':[71,2,93,21400], 'triskel:brim':[43,8,75,5000],
    'triskel:petrel':[94,15,119,4850], 'triskel:gull':[118,-7,74,3900],
    'lazaret:hemlock':[-81,6,-102,11900], 'lazaret:bleach':[-112,13,-83,4900], 'lazaret:angel':[137,-16,88,18100],
    'wardstone:slatecap':[119,-5,-125,7900], 'wardstone:aft':[-91,5,76,18800],
    'wardstone:hail':[-61,11,94,4700], 'wardstone:outer-ice-shelf':[-135,22,103,4500],
};
const portOffsets = {
    nacre:[89,17,-245], shepherd:[-138,10,111], boreal:[2.4,6.9,2.3], 'whitewater-loadout':[10.1,3.1,1.8],
    'farwatch-observatory':[-9,11,-6], 'parallax-observatory':[8.2,7,6], 'sidereal-laboratory':[5.4,5.8,1],
    'last-light-observatory':[-9,5.5,-11], 'tripoint-relay':[-2.8,13,3], 'handshake-pier':[-5,5.3,7],
    'triskel-annex':[7,6,3], 'clean-berth':[-5.8,4.1,2], 'lazaret-annex':[-5,4,4.5],
    'wardstone-keep':[5.2,3.6,4], 'baseline-depot':[-23,11,10],
};
const markets = {
    nacre:{electronics:1.34, machinery:1.21, water:1.13}, shepherd:{electronics:1.29, machinery:1.19, food:1.12},
    boreal:{water:.62, machinery:1.36, food:1.18}, 'whitewater-loadout':{water:.65, machinery:1.31, electronics:1.20},
    'farwatch-observatory':{electronics:1.35, food:1.16, machinery:1.14}, 'parallax-observatory':{electronics:1.40, machinery:1.22},
    'sidereal-laboratory':{electronics:1.32, machinery:1.17, food:1.11},
    'last-light-observatory':{electronics:1.42, food:1.38, water:1.22, machinery:1.23},
    'tripoint-relay':{electronics:1.39, food:1.15, machinery:1.16}, 'handshake-pier':{water:1.23, electronics:1.29, machinery:.89},
    'triskel-annex':{medicine:1.36, machinery:1.29, electronics:1.18}, 'clean-berth':{medicine:1.29, machinery:1.35, water:1.18},
    'lazaret-annex':{scrap:.74, machinery:1.28, medicine:1.26, water:1.19},
    'wardstone-keep':{food:1.34, machinery:1.27, electronics:1.19}, 'baseline-depot':{machinery:1.31, food:1.28, water:1.25},
};
const portPaint = {
    nacre:['#d3e3e7','#536a83'], shepherd:['#b4d2df','#5f738c'], boreal:['#d6e8eb','#48525a'],
    'whitewater-loadout':['#dcbd68','#739eb9'], 'farwatch-observatory':['#dddccb','#415c83'],
    'parallax-observatory':['#ede9d6','#b8a36d'], 'sidereal-laboratory':['#d2d2d8','#86739e'],
    'last-light-observatory':['#a18da8','#454651'], 'tripoint-relay':['#c1d3af','#d8d7c5'],
    'handshake-pier':['#eec489','#70958d'], 'triskel-annex':['#d2d5d3','#998aa5'],
    'clean-berth':['#e6e7db','#6bafa9'], 'lazaret-annex':['#e1c86b','#d4c4a7'],
    'wardstone-keep':['#ba6d68','#344862'], 'baseline-depot':['#a9c6d4','#53595c'],
};
const fix=(id,name,anchorId,offset,description,scanRouteId)=>({id,name,anchorId,offset,description,scanRouteId});
const fixes = [
    fix('pale-ring:outer-transect','Outer Transect','pale-ring:pale-rings',[.6,2.1,-.8],'Follow three forecast sensors along the diagonal shadow crossing. Tankers stay above the survey line.'),
    fix('boreal:whitewater-ascent','Whitewater Ascent','boreal:boreal',[3.7,7.5,2.1],'Pallets of ice leave the upper end of the great blue fracture. An equatorial tanker coupling stands off the ascent lane.'),
    fix('farwatch:dead-transit-pass','Dead Transit Flyby','farwatch:dead-transit',[.7,2.2,-1.1],'The dead relay sails catch sunlight in sequence. Their different angles identify the source of an unexpected ranging signal.'),
    fix('parallax:aster-baseline','Aster Baseline','parallax:aster',[6.2,9.1,4.1],'The staffed baseline sights across the two stellar districts to the gold-lit reflector at Skein.'),
    fix('parallax:skein-reflector','Skein Reflector','parallax:skein',[-8,11,-5],'A single reflecting panel faces Aster across the binary. The outer receiver is unstaffed.'),
    fix('sidereal:the-veil','The Veil','sidereal:dimbit',[-22,7,12],'A silent research beacon marks the clear eye. Dust lanes hide smugglers. Charged filaments drain shields.'),
    fix('sidereal:vernier-range','Vernier Range','sidereal:vernier',[3.2,4.2,.8],'Two timing buoys bracket a failed reference clock. Scan all three to reconstruct the Longwatch transfer bearing.'),
    fix('sidereal:timing-buoy-one','Vernier Timing Buoy One','sidereal:vernier',[3.03,4.28,.64],'Read the first fixed timing reference. The second buoy and loose clock are on the same baseline.','sidereal--longwatch'),
    fix('sidereal:timing-buoy-two','Vernier Timing Buoy Two','sidereal:vernier',[3.31,4.39,1.08],'Read the second reference time near the far end of the Vernier baseline.','sidereal--longwatch'),
    fix('sidereal:failed-clock','Drifting Reference Clock','sidereal:vernier',[3.46,4.54,.83],'The backup log records the missing phase difference. Compare it with both range buoys.','sidereal--longwatch'),
    fix('longwatch:cusp-receiver','Cusp Outer Receiver','longwatch:cusp',[-8,5,-10.7],'A listening array sits in Cusp’s radio shadow. Its paired receiver is visible beyond the far end of the boom.'),
    fix('tripoint:receiving-arms','Three Receiving Arms','tripoint:confluence',[-2,14.3,3.2],'Three independent receiving arms face the waiting traffic. A separate witnessed handover berth keeps the main approach clear.'),
    fix('triskel:petrel-plumes','Petrel Plumes','triskel:petrel',[1.1,5.5,1.1],'A backlit ice curtain rises from the fissure. The sample buoy has drifted outboard of the crest, clear of the densest ice.'),
    fix('triskel:sample-buoy','Loose Petrel Sample Buoy','triskel:petrel',[1.46,5.71,1.33],'Scan the detached sampler for its previous flight log and the natural opening toward Torchline.','triskel--torchline'),
    fix('lazaret:vented-arms','Vented Cleaning Arms','lazaret:bleach',[-3.8,4.2,2.9],'Incoming tenders keep the vented wash arms on one side until their exposed equipment has been cleared.'),
    fix('wardstone:last-baseline','Last Baseline','wardstone:outer-ice-shelf',[1.4,2.4,1.3],'Beyond the white fin, rescue lamps mark the last insured approach. Each carries its own sequence number.'),
];
const contacts = {
    'whitewater-loadout':{id:'oss-perrin',name:'Oss Perrin',role:'Pump foreman',portraitFaction:'independents',marketTipster:true,lines:['Full tanks leave our high couplings for Handshake Pier. Buy water at Whitewater if you can find a tanker slot. The empties come back with pump spares.']},
    'sidereal-laboratory':{id:'rae-gonto',name:'Rae Gonto',role:'Timing metrologist',portraitFaction:'independents',lines:['One range clock came loose. Its log and the two timing buoys still agree on a Longwatch bearing. All three are on the sky side of Vernier.']},
    'triskel-annex':{id:'mei-val',name:'Mei Val',role:'Sample registrar',portraitFaction:'independents',lines:['One sampler drifted clear of the Petrel ice. Scan its recorder on the outside of the plume. It came in on an unlisted bearing from Torchline.']},
    'last-light-observatory':{id:'jules-kell',name:'Jules Kell',role:'Receiver watch',portraitFaction:'independents',marketTipster:true,lines:['Our receivers need new Electronics. Bring provisions on the same run. We keep the outer boom quiet when a courier comes in.']},
};
export const PALE_SURVEY_LAYOUT = {
    bodyPoses, portOffsets, markets, portPaint, fixes, contacts,
    bodyAliases:{'pale-ring:pale-rings':'pale-rings'},
    sunPositions:{'pale-ring':[130000,260000,830000], boreal:[680000,120000,-540000], farwatch:[-540000,180000,655000],
        parallax:[-585000,215000,570000], sidereal:[540000,245000,-650000], longwatch:[590000,-82000,650000],
        tripoint:[650000,185000,-570000], triskel:[-540000,82000,-670000], lazaret:[-580000,150000,650000], wardstone:[650000,172000,-570000]},
    gatePositions:{'sidereal--longwatch-point':[-38400,27800,-66600], 'longwatch--sidereal-point':[75400,19900,-109600],
        'triskel--torchline-point':[103500,28200,125000], 'boreal--tripoint-point':[154000,29500,-78600],
        'tripoint--braidwater-point':[-143000,27200,146000], 'tripoint--redwake-point':[-156000,18500,107000]},
};
