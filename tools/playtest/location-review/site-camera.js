export async function makeSiteCamera(session, id, views) {
    const T = await import('three');
    const {LOCATIONS} = await import('/src/game/data.js');
    const center = new T.Vector3(...LOCATIONS[id].position);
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
