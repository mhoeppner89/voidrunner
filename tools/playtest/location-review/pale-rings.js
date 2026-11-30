// Positions in flight units relative to the charted Pale Rings waypoint.
export const views = {
    'approach-20km': [[-10000,16000,6633],[ -18000,0,-6000]],
    'surface-3km': [[280,2600,1469],[-9000,0,-4200]],
    'skim-300': [[250,300,700],[-700,30,-1000]],
    'inside-along': [[680,14,500],[550,0,-1200]],
    'below-gap': [[-100,-510,-520],[320,45,-1400]],
    'berg-cover': [[674,113,315],[958,58,343]],
    'fragments-wide': [[547,114,790],[856,46,666]],
    'fragment-group': [[653,73,691],[858,52,664]],
    'berg-face': [[763,102,325],[949,92,336]],
    'fragment-crossing': [[924,67,826],[824,41,632]],
    'berg-pass': [[1200,35,-590],[1700,75,-1200]],
    'inside-through': [[680,12,500],[320,-520,-50]],
};
export const paths = {
    'Approach from 20 km': ['approach-20km','surface-3km'],
    'Skim the surface': ['surface-3km','skim-300'],
    'Dive through a gap': ['skim-300','below-gap'],
    'Berg cover position': ['berg-pass','berg-cover'],
    'Fragment group': ['fragments-wide','fragment-group'],
    'Approach the ice face': ['berg-cover','berg-face'],
    'Cross the fragments': ['fragment-crossing','fragment-group'],
    'Fight among the bergs': ['inside-along','berg-pass'],
};

export const makeCamera=session=>makeSiteCamera(session,'pale-rings',views);
export async function makeSiteCamera(session,site,views) {
    const T = await import('three');
    const {LOCATIONS} = await import('/src/game/data.js');
    const center = new T.Vector3(...LOCATIONS[site].position);
    const eye = new T.Vector3(), aim = new T.Vector3(), up = new T.Vector3(0,1,0);
    const rotation = new T.Quaternion(), matrix = new T.Matrix4(), end = new T.Vector3();
    return (from, to = from, fraction = 0) => {
        const a = views[from], b = views[to], p = session.save.player;
        eye.fromArray(a[0]).lerp(end.fromArray(b[0]),fraction).add(center);
        aim.fromArray(a[1]).lerp(end.fromArray(b[1]),fraction).add(center);
        eye.toArray(p.position);
        rotation.setFromRotationMatrix(matrix.lookAt(eye,aim,up)).toArray(p.rotation);
        p.velocity.fill(0);
        session.snapshotInterpolationState();
        session.syncRender(0,performance.now());
    };
}
