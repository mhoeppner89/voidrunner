import {makeCamera,paths} from './pale-rings.js';

export const locations=[{
    name:'Pale Rings',comparison:[['second-pass','Previous ice and haze'],['after','Revised ring']],environment:'asteroid-field',simulationPaths:['Fight among the bergs'],site:'pale-rings',makeCamera,paths,
    captures:{
        'Level 8 opening':'level-8-start','20 km':'approach-20km','3 km':'surface-3km',
        '300 units':'skim-300','Along the band':'inside-along','Through the band':'inside-through',
        'Cover position':'berg-cover','Fragment group':'fragment-group',
        'Berg face detail':'berg-face','Crossing the fragments':'fragment-crossing',
    },
}];
