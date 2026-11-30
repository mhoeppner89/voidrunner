import {makeCamera as dockCamera,paths as dockPaths,settleArrival} from './drydock.js';
import {makeCamera as veilCamera, paths as veilPaths} from './veil.js';
import {makeCamera as paleRingsCamera,paths as paleRingsPaths} from './pale-rings.js';
import {makeCamera as acheronCamera} from './acheron.js';

import {makeCamera as crucibleCamera,paths as cruciblePaths} from './crucible.js';

export const locations=[{
    name:'Pale Rings',comparison:[['second-pass','Previous ice and haze'],['after','Revised ring']],environment:'asteroid-field',simulationPaths:['Fight among the bergs'],site:'pale-rings',makeCamera:paleRingsCamera,paths:paleRingsPaths,
    captures:{
        'Level 8 opening':'level-8-start','20 km':'approach-20km','3 km':'surface-3km',
        '300 units':'skim-300','Along the band':'inside-along','Through the band':'inside-through',
        'Cover position':'berg-cover','Fragment group':'fragment-group',
        'Berg face detail':'berg-face','Crossing the fragments':'fragment-crossing',
    },
},{
    name:'Acheron black hole',site:'acheron-horizon',captureDirectory:'black-hole',comparison:[['before','Original'],['first-review','First review'],['after','Current']],scenario:'free-flight',makeCamera:acheronCamera,
    paths:{
        'Far system view':['far','far'], 'Orbit from face-on to edge-on':['orbit','orbit'],
        'Close pass by the disk plane':['pass','pass'], 'Arena opening':['arena','arena'],
    },
    captures:{
        'System view':'far','Face-on':'face','45° above the disk':'inclined','Edge-on':'edge',
        'Close pass':'pass','Arena opening':'arena',
    },
},{
    name:'The Crucible',site:'crucible',environment:'asteroid-field',scenario:'free-flight',
    comparison:[['blockout','Approved block-out'],['art','Art pass']],makeCamera:crucibleCamera,paths:cruciblePaths,
    captures:{'Approach':'approach','Main shaft':'mouth','Cavern':'cavern','Tunnel flank':'flank','Beam sweep':'sweep','Lower bypass':'lower-bypass','Drill head':'head','Beam on rock':'impact','Crusher drum':'crusher','Gallery bracing':'gallery','Venting gas':'vent','Pirate pad':'pad','Plan at shaft level':'layout'},
},{
    name:'Twinlift Drydock',site:'twinlift-drydock',environment:'debris-field',scenario:'free-flight',captureDirectory:'drydock',
    comparison:[['blockout-flight','Approved block-out'],['art','Art pass']],prepare:settleArrival,makeCamera:dockCamera,paths:dockPaths,simulationPaths:Object.keys(dockPaths),
    captures:{'Level 16 drop':'drop','Approach':'approach','Middle gallery cover':'gallery','Through the ribs':'ribs','Under the keel':'keel',
        'Floodlit crane lane':'crane','Plated bay':'plated','Open bay':'open','Sodium cone':'sodium','Keel shadow':'shadow','Rib maze':'ribMaze','Crane bridge':'bridge','Bow and bridge':'bow','Engine delivery':'engines','View toward Twinlift port':'port','Top layout':'top','Side layout':'side'},
},{
    name:'The Veil',site:'the-veil',captureDirectory:'veil',comparison:[['blockout','First block-out'],['blockout-2','Reactive sheets']],
    scenario:'free-flight',makeCamera:veilCamera,paths:veilPaths,pathSeconds:{'Arc discharge':2.35},
    captures:{'Approach from outside':'approach','Entering the murk':'murk','Dust lane ambush':'lane','Arc discharge':'arc','The eye':'eye','Layout':'layout'},
}];
