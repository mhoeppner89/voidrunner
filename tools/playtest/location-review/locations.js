import {makeCamera} from './acheron.js';

export const locations=[{
    name:'Acheron black hole',site:'acheron-horizon',captureDirectory:'black-hole',captureStages:['before','first-review','after'],scenario:'free-flight',makeCamera,
    paths:{
        'Far system view':['far','far'], 'Orbit from face-on to edge-on':['orbit','orbit'],
        'Close pass by the disk plane':['pass','pass'], 'Arena opening':['arena','arena'],
    },
    captures:{
        'System view':'far','Face-on':'face','45° above the disk':'inclined','Edge-on':'edge',
        'Close pass':'pass','Arena opening':'arena',
    },
}];
