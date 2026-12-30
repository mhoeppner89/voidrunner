// The detailed station and the offline silhouette share the same breach,
// missing reflector panels and gallery. All are in the same local frame.
export const DISH_AT = [-146, 97, -30], DISH_LEAN = [-.3, -.14, 0], RIM = 92, FOCUS = 60, PETALS = 16;
export const bowl = r => r * r / (4 * FOCUS);
export const LOST = new Set(['1/2', '2/2', '3/2', '2/1', '3/1', '9/2', '12/1']);
export const RINGS = [[17, 43], [43, 68], [68, RIM]];
export const FRAMES = [-104, -68, -32, 32, 68, 104];

// Solid boxes of the Larkspur in its own frame, fitted to larkspurArt.js. Only
// wire, whips, feed legs and torn strut ends are left out. The bore stays clear
// for |x| < 56 and |y| < 40 along its whole length.
const box = (x0, y0, z0, x1, y1, z1) => ({ low: [x0, y0, z0], high: [x1, y1, z1] });
const reflector = (...bounds) => ({...box(...bounds), reflector:true});
export const LARKSPUR_SOLIDS = Object.freeze([
    // Gallery: two walls, two decks and a stepped collar round each mouth.
    box(-75, -56, -110, -56, 56, 110), box(56, -56, -110, 75, 56, 110), box(-56, 40, -110, 56, 56, 110),
    box(-56, -56, -110, 56, -40, 110), box(-79, 56, -111, 79, 66, -103), box(-79, -66, -111, 79, -56, -103),
    box(-82, -56, -111, -75, 56, -103), box(75, -56, -111, 82, 56, -103), box(-79, 56, 103, 79, 66, 111),
    box(-79, -66, 103, 79, -56, 111), box(-82, -56, 103, -75, 56, 111), box(75, -56, 103, 82, 56, 111),
    box(-33, 56, 40, -26, 62, 64), box(38, 56, 38, 44, 60, 56),
    // Lifted roof skin and the search aerial.
    box(24, 56, -78, 44, 61, -58), box(29, 61, -73, 39, 74, -63),
    // Dish pedestal, then the bowl, yoke and feed head in steps.
    box(-104, 6, -78, -74, 71, -15), reflector(-190, 113, -46, -137, 169, -29), reflector(-82, 72, 13, -58, 116, 26),
    reflector(-99, 6, -35, -83, 148, -17), reflector(-104, 71, -18, -89, 146, -2), reflector(-121, 82, -34, -99, 151, -17),
    reflector(-170, 54, -65, -120, 105, -56), reflector(-230, 27, 3, -104, 64, 14), reflector(-243, 69, -18, -220, 133, -4),
    reflector(-220, 45, -11, -104, 85, -4), reflector(-104, 51, -2, -81, 101, 14), reflector(-97, 6, -71, -80, 88, -36),
    reflector(-200, 16, 20, -126, 34, 33), reflector(-88, 136, -12, -67, 173, -2), reflector(-205, 110, -38, -190, 185, -24),
    reflector(-219, 73, -33, -190, 110, -17), reflector(-81, 75, 4, -58, 142, 14), reflector(-240, 93, -29, -219, 161, -17),
    reflector(-105, 50, 13, -67, 72, 31), reflector(-89, 86, -17, -73, 137, -2), reflector(-190, 73, -41, -120, 114, -25),
    reflector(-121, 65, -64, -97, 102, -37), reflector(-215, 21, 13, -126, 43, 20), reflector(-161, 63, -26, -120, 108, -17),
    reflector(-171, 72, -57, -120, 114, -41), reflector(-208, 36, -5, -146, 55, 3), reflector(-138, 113, -38, -120, 166, -26),
    reflector(-81, 89, -2, -62, 153, 5), reflector(-190, 168, -37, -147, 196, -24), reflector(-241, 56, -5, -225, 92, 3),
    reflector(-204, 51, -18, -123, 82, -11), reflector(-219, 110, -35, -204, 176, -22), reflector(-160, 101, 16, -143, 118, 36),
    reflector(-131, 45, -5, -104, 75, 3), reflector(-124, 64, -18, -104, 102, -11), reflector(-190, 58, -26, -160, 87, -17),
    reflector(-220, 65, -18, -203, 95, -11), reflector(-189, 168, -53, -169, 177, -40), reflector(-121, 38, -65, -104, 61, -58),
    reflector(-127, 22, 14, -104, 51, 34), reflector(-104, 34, 16, -82, 51, 33),
    // Boom, stepped along both broken lengths, and the receiver box.
    box(58, 55, -38, 89, 75, -8), box(89, 58, -31, 110, 79, -15), box(110, 62, -32, 131, 83, -14),
    box(131, 66, -32, 149, 88, -14), box(149, 50, -32, 162, 87, -12), box(162, 35, -31, 176, 66, -12),
    box(176, 22, -32, 192, 57, -13), box(192, -5, -41, 233, 31, 4), box(192, 31, -32, 206, 45, -13),
    // Crew quarters, the folded arrays and the collar to the gallery.
    box(78, -26, -77, 150, -2, 48), box(84, -36, -83, 144, 8, 54), box(92, -44, -83, 136, 16, 54),
    box(102, -50, -77, 126, 22, 48), box(88, -40, -83, 140, 12, 54), box(93, -35, -92, 135, 7, 61),
    box(99, 21, -39, 129, 39, 23), box(75, -41, -68, 87, 17, -32),
    // Lifeboat berth: spine, bulkhead, rails and open jaws. The cradle itself is clear.
    box(95, -64, -34, 133, -46, 75), box(85, -119, -8, 143, -62, 13), box(98, -106, 9, 130, -74, 18),
    box(90, -121, 9, 101, -110, 94), box(127, -121, 9, 138, -110, 94), box(88, -112, 9, 99, -96, 21),
    box(129, -112, 9, 140, -96, 21), box(102, -118, 27, 126, -114, 33), box(102, -118, 63, 126, -114, 69),
    box(87, -69, 24, 106, -58, 40), box(67, -82, 28, 87, -62, 36), box(65, -100, 27, 75, -82, 37),
    box(122, -69, 24, 141, -58, 40), box(141, -82, 28, 161, -62, 36), box(153, -100, 27, 163, -82, 37),
    box(87, -69, 54, 106, -58, 69), box(67, -82, 57, 87, -62, 66), box(65, -100, 57, 75, -82, 67),
    box(122, -69, 54, 141, -58, 69), box(141, -82, 57, 161, -62, 66), box(153, -100, 57, 163, -82, 67),
    box(91, -67, 41, 105, -60, 54), box(123, -67, 41, 137, -60, 54),
    // Radiators and tanks.
    box(-96, -76, -19, 62, -54, 19), box(-97, -144, -8, -59, -76, -2), box(-60, -197, 2, -20, -77, 8),
    box(-20, -174, -8, 18, -77, -2), box(19, -118, 2, 57, -77, 8), box(38, -136, -1, 59, -112, 8),
    box(-104, -22, -90, -73, 5, -6), box(-104, -49, -90, -73, -23, -6), box(-104, -35, -6, -73, -9, 68),
]);
