import { LOCATIONS } from './data.js';

export function advanceAsteroids(nodes, dt) {
    for (const node of nodes) {
        node.position[0] += node.velocity[0] * dt;
        node.position[1] += node.velocity[1] * dt;
        node.position[2] += node.velocity[2] * dt;
        node.rotation[0] += node.rotationSpeed[0] * dt;
        node.rotation[1] += node.rotationSpeed[1] * dt;
        node.rotation[2] += node.rotationSpeed[2] * dt;
        const center = LOCATIONS.shardbelt.position;
        const dx = node.position[0] - center[0];
        const dy = node.position[1] - center[1];
        const dz = node.position[2] - center[2];
        if (dx * dx + dy * dy + dz * dz > (LOCATIONS.shardbelt.radius + 55) ** 2) {
            node.position[0] = center[0] - dx * 0.82;
            node.position[1] = center[1] - dy * 0.82;
            node.position[2] = center[2] - dz * 0.82;
        }
    }
}

export function advancePaleRocks(rocks, dt) {
    for(const rock of rocks) {
        rock.driftPhase+=dt*.004;
        rock.position[2]=rock.driftOrigin+120*Math.sin(rock.driftPhase);
        rock.rotation[1]+=rock.rotationSpeed[1]*dt;
    }
}

export function advanceDebris(pieces, dt) {
    for (const piece of pieces) {
        piece.position[0] += piece.drift[0] * dt;
        piece.position[1] += piece.drift[1] * dt;
        piece.position[2] += piece.drift[2] * dt;
        piece.rotation[0] += piece.spin[0] * dt;
        piece.rotation[1] += piece.spin[1] * dt;
        piece.rotation[2] += piece.spin[2] * dt;
    }
}
