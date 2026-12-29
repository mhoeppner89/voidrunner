// The anchor sits in the mouth and the room runs back along -Z. The host
// collides with these boxes, so every surface stays inside them. Relief is cut
// into a wall and never stands proud of it.
export const BAY_TRAVEL = 76;
const wall = (x, y, z) => ({ low: [x[0], y[0], z[0]], high: [x[1], y[1], z[1]] });
export const BAY_SOLIDS = Object.freeze([
    wall([-71, -60], [-45, 45], [-90, 0]), wall([60, 71], [-45, 45], [-90, 0]),
    wall([-71, 71], [36, 45], [-90, 0]), wall([-71, 71], [-45, -36], [-90, 0]), wall([-71, 71], [-45, 45], [-90, -80]),
    wall([12, 62], [-36, 36], [-80, 0]), // The jammed half.
    wall([-71, 92], [38, 45], [0, 10]), wall([-71, 92], [-45, -38], [0, 10]), // Guide rails.
    wall([71, 92], [38, 45], [-16, 0]), wall([71, 92], [-45, -38], [-16, 0]),
]);
export const BAY_PLATE = Object.freeze(wall([-62, 12], [-38, 38], [0, 8])); // Shifted by progress * BAY_TRAVEL along X.
