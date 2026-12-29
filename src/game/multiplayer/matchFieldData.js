// Only the active field crosses the thread boundary, once per round. Scaled
// per-node meshes can be rebuilt from their shape; the authored tunnel tiles
// are already polygonized and shared by every pilot in the round.
function shapes(nodes) {
    return nodes?.map(({_collisionMesh, ...node}) => node) ?? [];
}

export function matchFieldData(session) {
    const {systemId, position} = session.save.player;
    const id = session.activeInstanceId;
    const regional = session.regionalFields?.get(id);
    return {
        systemId, position, instanceId:id, entries:session.arenaStage?.entries ?? [],
        landscapeSite:session.arenaLandscape && session.arenaStage.siteId,
        cellSize:session.obstacleCellSize, roadmapCenter:session.fieldRoadmap?.center,
        asteroids:id === 'shardbelt' ? shapes(session.asteroids) : [],
        terrain:id === 'shardbelt' ? session.asteroidTerrainObstacles : undefined,
        graveyard:id === 'mourning-line' ? shapes(session.graveyard) : [],
        driftField:session.driftField,
        wreckNodes:shapes(session.wreckNodes?.filter(node => (node.instanceId ?? 'mourning-line') === id)),
        regional:session.arenaLandscape?.replacesField ? [] : shapes(regional),
        minefield:session.minefield && {obstacles:session.minefield.obstacles},
        drydock:session.drydock && {origin:session.drydock.origin, obstacles:session.drydock.obstacles},
        crucible:session.crucible && {origin:session.crucible.origin, obstacles:session.crucible.obstacles},
        derelicts:[...(session.renderer?.derelictCollisionObstacles?.values() ?? [])].filter(entry => entry.systemId === systemId)
            .map(({systemId, obstacles}) => ({systemId, obstacles})),
    };
}
