import { Vector3 } from '../../../vendor/three.module.min.js';
import { ArenaStagingMethods } from '../arenaStaging.js';
import { FieldCollision } from '../fieldCollision.js';
import { advanceAsteroids, advanceDebris, advancePaleRocks } from '../fieldMotion.js';
import { requestFieldRoadmap } from '../fieldRoadmap.js';
import { arenaSite } from '../arenaSites.js';
import { arenaLandscape } from '../locations/arenaLandscape.js';

export class MatchField extends FieldCollision {
    constructor(data) {
        super();
        this.save = {player:{position:data.position, systemId:data.systemId}, world:{time:0}};
        this.activeInstanceId = data.instanceId;
        // Rebuild deterministic triangles locally instead of cloning a moon.
        if (data.landscapeSite) this.arenaLandscape = arenaLandscape(arenaSite(data.landscapeSite));
        this.arenaStage = {entries:data.entries};
        this.obstacleCellSize = data.cellSize ?? 256;
        this.obstacleQueryStamp = 0;
        this.asteroids = data.asteroids;
        this.asteroidTerrainObstacles = data.terrain;
        this.graveyard = data.graveyard;
        this.driftField = data.driftField;
        this.wreckNodes = data.wreckNodes;
        this.regionalFields = new Map();
        if (data.regional.length) this.regionalFields.set(data.instanceId, data.regional);
        this.minefield = data.minefield;
        this.drydock = data.drydock;
        this.crucible = data.crucible;
        this.tmpF = new Vector3();
        this.tmpG = new Vector3();
        const rocks = this.asteroids.filter(node => node.moving);
        const debris = this.graveyard.filter(node => node.moving);
        const pale = data.regional.filter(node => node.moving && data.instanceId === 'pale-rings');
        this.renderer = {
            derelictCollisionObstacles:data.derelicts,
            updateWorld(dt) {
                advanceAsteroids(rocks, dt);
                advanceDebris(debris, dt);
                advancePaleRocks(pale, dt);
            },
        };
        // Query stamps from the staging session have no meaning in this grid.
        for (const list of [data.terrain, data.drydock?.obstacles, data.minefield?.obstacles, data.crucible?.obstacles,
            ...data.derelicts.map(entry => entry.obstacles)]) {
            for (const obstacle of list ?? []) delete obstacle._queryStamp;
        }
        if (data.roadmapCenter) requestFieldRoadmap(this, data.roadmapCenter);
    }

    activeDockObstacle() { return undefined; }
}
MatchField.prototype.siteSpotClear = ArenaStagingMethods.siteSpotClear;
