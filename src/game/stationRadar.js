import * as THREE from 'three';

// Roof contacts measured on the dressed, normalized station meshes, before
// system yaw. Last value is the available fraction of the full turn circle.
const roofs = {
    'helix': [0, 2.84, 50, 1],
    'rook': [0, 54.7, 49, 1],
    'haven': [0, 26.23, 66, 1],
    'league-yard': [18, 53.98, 37, 1],
    'cinderfall': [-30, 63.65, -25, 1],
    'cairn': [-53, 60.83, 0, 1],
    'gatehouse-twelve': [0, 60.35, -18, 1],
    'blackglass': [-35, 68.24, 2, 1],
    'cinder': [-25, 64.8, 9, 1],
    'nacre': [0, 13.33, 66, 1],
    'shepherd': [4, 27.88, -12, 0.72],
    'generic-trade-port-gamma': [31, 13.88, 24, 1],
    'generic-trade-port-alt': [-32, 9.46, 49, 1],
    'generic-trade-port': [-4, 9.26, 79, 1],
    'generic-resort-alt': [-57, 15.97, -19, 1],
    'generic-data-relay-alt': [-17, 43.57, -27, 0.72],
    'generic-fortress-alt': [42, 21.62, -40, 1],
    'generic-garrison-gamma': [-25, 40.52, 17, 1],
    'generic-refinery-alt': [0, 58.82, 4, 1],
    'generic-shipyard-alt': [27, 56.94, 38, 1],
    'generic-resort-gamma': [0, 5.33, 16, 1],
    'generic-garrison-alt': [56, 49.42, 36, 1],
    'generic-data-relay': [-15, 18.47, -25, 0.84],
    'argent': [0, 20.05, 86, 1],
    'generic-refinery-gamma': [-48, 52.26, 10, 1],
    'generic-shipyard': [47, 1.09, 74, 1],
    'generic-fortress': [56, 23.38, -43, 1],
    'generic-garrison': [17, 35.6, 0, 1],
    'generic-shipyard-gamma': [47, 1.09, -70, 1],
    'generic-quarantine-alt': [-10, 2.81, 43, 1],
    'generic-data-relay-gamma': [0, 24.22, 24, 0.84],
    'generic-biosphere': [9, 42.69, -9, 1],
    'generic-biosphere-gamma': [58, 12.66, -47, 1],
    'generic-biosphere-alt': [10, 59.67, 41, 1],
    'generic-quarantine': [-79, 8.08, 0, 1],
    'generic-resort': [0, 15.98, 60, 1],
    'generic-observatory-alt': [0, 3.67, -50, 1],
    'generic-gasworks-gamma': [32, 8.45, -33, 1],
    'generic-gasworks-alt': [0, 35.55, 38, 1],
    'generic-fortress-gamma': [-57, 39.56, 21, 1],
    'unmoored-concord-carrier': [19, 2.4, 38, 1],
    'generic-observatory': [33, 3.06, 77, 1],
    'generic-observatory-gamma': [-5, 21.67, -17, 1],
    'generic-quarantine-gamma': [0, 6.62, 67, 1],
    'generic-refinery': [19, 45.81, -5, 1],
    'generic-gasworks': [0, 35.55, 38, 1],
    'generic-stockade-gamma': [-18, 38.95, 65, 1],
    'generic-stockade-alt': [42, 26.62, 12, 1],
    'generic-stockade': [22, 26.84, 12, 1],
    'torchwell': [29, 11.19, -23, 1],
};

const steel = 0x536371, graphite = 0x293541, bone = 0xd8d7c8, ochre = 0xe69339;

// A static tower and a balanced rotating head. One draw apiece, including
// the ribs, truss, counterweight and drive rings. No individual moving slats.
export function addStationRadar(root, id) {
    const roof = roofs[id];
    if (!roof) return;
    // Both batches retire with this station. A global geometry would keep
    // the disposal listeners of every previous flight renderer alive.
    const cube = new THREE.BoxGeometry();
    const [x,y,z,scale] = roof;
    const panel = /fortress|garrison|stockade|rook|gatehouse|carrier|league-yard/.test(id);
    const paint = new THREE.MeshStandardMaterial({roughness:.65, metalness:.26});
    const pieces = [];
    function part(color, x,y,z, w,h,d, pitch=0, yaw=0, roll=0) {
        const transform = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch,yaw,roll,'YXZ'));
        transform.scale(new THREE.Vector3(w,h,d)).setPosition(x,y,z);
        pieces.push({color, transform});
    }
    function batch(name) {
        const mesh = new THREE.InstancedMesh(cube,paint,pieces.length);
        const color = new THREE.Color();
        mesh.name = name;
        pieces.forEach((p,i) => {
            mesh.setMatrixAt(i,p.transform);
            mesh.setColorAt(i,color.setHex(p.color));
        });
        pieces.length = 0;
        return mesh;
    }
    part(graphite,0,.24,0, 3.2,.84,3.2);
    part(steel,0,.81,0, 2.8,.34,2.8);
    part(graphite,0,2.49,0, 1.36,3.2,1.36);
    for (const side of [-1,1]) {
        for (const end of [-1,1]) part(bone,side*.92,2.4,end*.92, .33,3.05,.33,0,0,side*.13);
        part(ochre,side*.83,2.2,0, .28,1.88,1.35);
    }
    part(steel,0,4,0, 2.9,.45,2.9);
    part(ochre,0,4.35,0, 2.5,.28,2.5);
    const base = batch('Traffic radar mast');
    base.position.set(x,y,z);
    base.scale.setScalar(scale);
    root.add(base);

    part(graphite,0,.36,0, 2.36,.8,2.36);
    part(steel,0,2.14,0, 1.4,3.24,1.42);
    part(ochre,0,3.44,-.65, 3.62,2.46,1.78);
    part(graphite,0,3.44,-1.62, 3.1,1.85,.22);
    for (let i=-2; i<=2; i++) part(steel,0,3.44+i*.34,-1.8, 2.86,.13,.24);
    for (const side of [-1,1]) {
        part(steel,side*3.1,2.16,0, 6,.32,.42,0,0,side*.41);
        part(graphite,side*3.4,3.64,0, 6.35,.61,.54);
        if (!panel) part(steel,side*5.93,3.62,.99, .32,.41,2.4,0,side*.44);
        part(ochre,side*2.35,3.64,-.3, .32,.65,.14);
    }
    // Civil ports use a shallow curved reflector. Patrol stations use a
    // longer flat search array with a second antenna above it.
    for (let i=-5; i<=5; i++) {
        const yaw = panel ? 0 : -i*.118;
        const x = panel ? i*1.48 : 11.6*Math.sin(-yaw);
        const z = .48 + 11.6*(1-Math.cos(yaw));
        const height = panel ? 3.35 : 5.34-.115*i*i;
        part(steel,x,3.63,z, 1.36,height,.41,0,yaw);
        part(i%2 ? 0xb9c6c7 : bone,x+.24*Math.sin(yaw),3.63,z+.24*Math.cos(yaw),
            1.24,height-.38,.14,0,yaw);
        part(Math.abs(i)===5 ? ochre : graphite,x,3.63,z-.29, .22,height+.08,.28,0,yaw);
    }
    if (panel) {
        part(graphite,0,5.86,0, .67,2.2,.58);
        part(ochre,0,6.74,0, 9.3,.57,.53);
    } else {
        for (const side of [-1,1]) part(steel,0,3.63+side*1.23,2.76, .2,.2,4.96,side*.53);
        part(ochre,0,3.63,5, .92,.92,1.3);
        part(graphite,0,3.63,5.77, .72,.72,.24);
    }
    const rotor = batch('Sweeping traffic radar');
    rotor.position.y = 4.49;
    base.add(rotor);
    return {rotor, speed:panel ? .47 : .28};
}
