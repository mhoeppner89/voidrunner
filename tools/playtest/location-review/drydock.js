import {makeSiteCamera} from './site-camera.js';

export const views={
    approach:[[1150,660,1340],[0,20,25]], exterior:[[725,405,850],[0,0,-45]],
    gallery:[[255,70,825],[250,15,-510]], galleryEnd:[[240,33,-405],[235,-10,-740]],
    ribs:[[12,27,742],[-23,13,-115]], ribsEnd:[[-16,22,-65],[-78,3,-250]],
    keel:[[50,-137,820],[0,-95,50]], keelEnd:[[-20,-143,-350],[65,-76,-550]],
    crane:[[241,240,705],[85,182,170]], craneEnd:[[201,208,-195],[-85,233,-465]],
};
export const paths={'Approach':['approach','exterior'],'Along the frame':['gallery','galleryEnd'],
    'Through the rib section':['ribs','ribsEnd'],'Under the keel':['keel','keelEnd'],'Crane lane':['crane','craneEnd']};
export const makeCamera=session=>makeSiteCamera(session,'keelworks:battleship-berth',views);
