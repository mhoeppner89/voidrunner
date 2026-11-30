import {makeSiteCamera} from './site-camera.js';

export const views={
    approach:[[1150,660,1340],[0,20,25]], exterior:[[725,405,850],[0,0,-45]],
    gallery:[[590,95,665],[308,55,216]], galleryEnd:[[420,60,35],[300,45,-325]],
    ribs:[[12,27,742],[-23,13,-115]], ribsEnd:[[-16,22,-65],[-78,3,-250]],
    keel:[[50,-137,820],[0,-95,50]], keelEnd:[[-20,-143,-350],[65,-76,-550]],
    crane:[[223,228,655],[80,210,232]], craneEnd:[[201,208,-195],[-85,233,-465]],
};
export const paths={'Approach':['approach','exterior'],'Middle galleries and armour plates':['gallery','galleryEnd'],
    'Through the rib section':['ribs','ribsEnd'],'Under the keel':['keel','keelEnd'],'Floodlit crane lane':['crane','craneEnd']};
export const makeCamera=session=>makeSiteCamera(session,'keelworks:battleship-berth',views);
