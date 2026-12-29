import {hashString} from './random.js';

// Painted surfaces for the planets that fill a view. Every portrait is baked
// once into a 512-pixel tile in short slices and drawn by the ordinary
// material. The tile covers half the globe and repeats, which doubles the
// texel density: from any viewpoint the opposite half lies behind the limb.
export const PORTRAIT_SIZE = 512, PORTRAIT_REPEAT = 2;

const RAD = Math.PI/180, HALF = Math.PI/2;
const rgb = n => [n >> 16, (n >> 8) & 255, n & 255];
const clamp = (n, low = 0, high = 1) => n < low ? low : n > high ? high : n;
const step = (a, b, n) => { const t = clamp((n - a)/(b - a)); return t*t*(3 - 2*t); };
const mix = (a, b, t) => a + (b - a)*t;
const blend = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

// Colours lean cool and deep: the regional suns add their own warmth.
const GIANTS = {
    // A pale freight-lane giant. Two rust belts, slate festoons and a cream
    // storm that rolls along the edge of the broader belt.
    'crosswind:bale': {
        zone: 0xcfc3ab, belt: 0x96705a, deep: 0x583e3a, accent: 0x6d7b8c, pole: 0x566275,
        belts: [[52, 3, .5], [34, 3.4, .62], [15, 6.5, 1], [0, 1, .35], [-12, 4.6, .8], [-27, 2.4, .45], [-41, 5, .65]],
        storms: [
            {lat: 25, lon: 148, rx: 12.5, ry: 6.4, spin: 2.5, core: 0xead9bd, rim: 0x70402f},
            {lat: 39, lon: 166, rx: 3.4, ry: 2.1, spin: 2, core: 0xe9dcc4, rim: 0x8a654f},
            {lat: 40, lon: 154, rx: 2.8, ry: 1.8, spin: 2, core: 0xe9dcc4, rim: 0x8a654f},
            {lat: 39, lon: 141, rx: 3.1, ry: 1.9, spin: 2, core: 0xe9dcc4, rim: 0x8a654f},
            {lat: -21, lon: 60, rx: 8, ry: 4, spin: -2.6, core: 0xc98f6c, rim: 0x5f3b34},
        ],
        festoon: {lat: 6.5, waves: 9, size: 4.4}, turbulence: 1,
    },
};
const ROCKS = {
    'keelward:hinge': {window: 15, relief: 1.15, paint: 'hinge'},
    'farwatch:cowl': {window: -15, relief: 1.5, paint: 'cowl'},
};

const isGiant = kind => kind === 'gas-giant' || kind === 'ice-giant' || kind === 'rogue-giant';
export const hasPortrait = location => location.id in ROCKS || isGiant(location.bodyKind);

// The terrain is opaque. Reuse its alpha channel for a second, finer scale
// of the same rims, folds or vortices. A centred filter leaves the colour of
// broad regions alone. Mipmaps average the extra relief away in distant views.
export function* packPortraitDetail(data,location) {
    const n=PORTRAIT_SIZE, mask=n-1;
    const stone=location.id==='farwatch:cowl', giant=isGiant(location.bodyKind);
    const gain=stone ? 2.45 : giant ? 1.15 : 1.9;
    let seed=hashString(location.id);
    for (let y=0;y<n;y++) {
        const row=y*n, a=((y-4)&mask)*n, b=((y+4)&mask)*n;
        const fade=step(0,12,Math.min(y,n-1-y));
        for (let x=0;x<n;x++) {
            const offset=(row+x)*4;
            const low=(data[(row+((x-4)&mask))*4+1]+data[(row+((x+4)&mask))*4+1]
                +data[(a+x)*4+1]+data[(b+x)*4+1])*.25;
            seed=(Math.imul(seed,1664525)+1013904223)>>>0;
            const grain=((seed>>>24)-127.5)*(stone ? .32 : .09);
            data[offset+3]=127.5+fade*((data[offset+1]-low)*gain+grain);
        }
        if ((y&31)===31) yield;
    }
}

function seededNoise(id) {
    const grid = new Uint8Array(32768);
    let state = hashString(id);
    for (let i = 0; i < grid.length; i++) {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        grid[i] = state >>> 24;
    }
    const noise = (x, y, z) => {
        const fx = Math.floor(x), fy = Math.floor(y), fz = Math.floor(z);
        let u = x - fx, v = y - fy, w = z - fz;
        u = u*u*(3 - 2*u); v = v*v*(3 - 2*v); w = w*w*(3 - 2*w);
        const x0 = fx & 31, x1 = (fx + 1) & 31, y0 = (fy & 31) << 5, y1 = ((fy + 1) & 31) << 5;
        const z0 = (fz & 31) << 10, z1 = ((fz + 1) & 31) << 10;
        const a = grid[x0 + y0 + z0], b = grid[x0 + y1 + z0], c = grid[x0 + y0 + z1], d = grid[x0 + y1 + z1];
        const near = a + (grid[x1 + y0 + z0] - a)*u, far = c + (grid[x1 + y0 + z1] - c)*u;
        return (near + (b + (grid[x1 + y1 + z0] - b)*u - near)*v)*(1 - w)/255
             + (far + (d + (grid[x1 + y1 + z1] - d)*u - far)*v)*w/255;
    };
    let draw = hashString(id + ':portrait');
    const random = () => {
        draw = (Math.imul(draw, 1664525) + 1013904223) >>> 0;
        return (draw >>> 8)/16777216;
    };
    return {noise, random};
}

// Giants without their own palette lean toward one of these pairs.
const GAS_CASTS = [[0xd6b8a2, 0x7c4a44], [0xcfc7a0, 0x6d6046], [0xc9b9a6, 0x5d5358], [0xdcb98a, 0x85492f], [0xbfc0b2, 0x66594c]];
const ICE_CASTS = [[0xa5d3cf, 0x2f6f80], [0xa9bfdc, 0x3f5688], [0xbcbfd0, 0x5c5f86], [0xb4d2bd, 0x3f7568]];

// The other giants vary belts, weather and palette from their own seed.
function giantRecipe(location, low, high, random, shared) {
    const authored = GIANTS[location.id];
    if (authored) return authored;
    const ice = location.bodyKind === 'ice-giant', dark = location.bodyKind === 'rogue-giant';
    let zone = rgb(high), belt = rgb(low);
    const belts = [], storms = [];
    if (shared) {
        const casts = ice ? ICE_CASTS : GAS_CASTS, [light, shade] = casts[Math.floor(random()*casts.length)].map(rgb);
        zone = blend(zone, light, .55); belt = blend(belt, shade, .55);
    }
    // Cold haze veils the belts of an ice giant.
    if (ice) zone = blend(zone, belt, .24);
    let lat = 62 - random()*9;
    while (lat > -62) {
        const half = 2.2 + random()*(ice ? 7 : 5);
        belts.push([lat, half, (ice ? .22 + random()*.42 : .5 + random()*.5)]);
        lat -= half*2 + 5 + random()*(ice ? 15 : 9);
    }
    const deep = blend(belt, [18, 16, 26], ice ? .24 : .34);
    const accent = blend(blend(belt, zone, .4), ice ? [205, 225, 222] : [104, 118, 138], .55);
    const count = ice ? 1 : 2 + Math.floor(random()*3);
    for (let i = 0; i < count; i++) {
        const major = i === 0, rx = major ? 8 + random()*6 : 2.6 + random()*2.4;
        const barge = !major && random() < .4;
        storms.push({
            lat: (random() < .5 ? -1 : 1)*(14 + random()*24), lon: (i + .2 + random()*.6)*180/count,
            rx, ry: rx*(.46 + random()*.12), spin: (random() < .5 ? -1 : 1)*(2 + random()),
            core: barge || ice && major ? blend(deep, belt, .4) : blend(zone, [236, 230, 218], dark ? 0 : .35), rim: ice ? belt : deep,
        });
    }
    return {
        zone, belt, deep, accent, pole: blend(belt, [70, 82, 100], .4), belts, storms,
        festoon: {lat: (random() - .5)*14, waves: 5 + Math.floor(random()*5), size: ice ? 1.6 : 2 + random()*2},
        turbulence: ice ? .5 : dark ? .6 : .65 + random()*.3,
    };
}

// A thin tangent frame for the baked relief. Each tile column is lit for its
// day-side copy. `window` moves the seam past one terminator, and the relief
// fades there so its night-side copy never shows an inverted slope.
function columnLight(sun, window, width) {
    const azimuth = Math.atan2(sun[2], -sun[0]), level = Math.hypot(sun[0], sun[2]);
    const across = new Float32Array(width), along = new Float32Array(width), fade = new Float32Array(width);
    for (let x = 0; x < width; x++) {
        let angle = x/width*Math.PI - azimuth - window*RAD;
        angle -= Math.round(angle/Math.PI)*Math.PI;
        fade[x] = 1 - step(76*RAD, 89*RAD, Math.abs(angle));
        angle += window*RAD;
        across[x] = -Math.sin(angle)*level;
        along[x] = Math.cos(angle)*level;
    }
    return {across, along, fade, up: sun[1]};
}

// Shear can squeeze a belt edge below one texel. A light vertical filter keeps
// it from stepping where perspective stretches the tile.
function* settleEdges(data) {
    const row = PORTRAIT_SIZE*4, last = data.length - row;
    for (let i = row; i < last; i += row) {
        for (let n = i; n < i + row; n++) data[n] = data[n]*.56 + (data[n - row] + data[n + row])*.22;
        if (i % (row*64) === 0) yield;
    }
}

function* shadeRelief(data, height, sun, window, strength, rows) {
    const size = PORTRAIT_SIZE, light = columnLight(sun, window, size);
    for (let y = 0; y < size; y++) {
        const angle = HALF - (y + .5)/size*Math.PI, sine = Math.sin(angle), cosine = Math.cos(angle);
        const above = Math.max(0, y - 1)*size, below = Math.min(size - 1, y + 1)*size, row = y*size;
        const east = strength/Math.max(.22, cosine);
        for (let x = 0; x < size; x++) {
            const slopeEast = (height[row + ((x + 1) & 511)] - height[row + ((x + 511) & 511)])*east;
            const slopeNorth = (height[above + x] - height[below + x])*strength;
            const altitude = light.along[x]*cosine + light.up*sine;
            const north = light.up*cosine - light.along[x]*sine;
            const facing = -(slopeEast*light.across[x] + slopeNorth*north)/Math.max(.44, altitude + .2);
            const lit = 1 + clamp(facing, -.62, .8)*light.fade[x]*step(-.3, .02, altitude);
            const n = (row + x)*4;
            data[n] *= lit; data[n + 1] *= lit; data[n + 2] *= lit;
        }
        if (y % rows === rows - 1) yield;
    }
}

function* paintGiant(data, recipe, {noise}, location, height) {
    const size = PORTRAIT_SIZE, entries = 2048, {turbulence, festoon} = recipe;
    const asRgb = c => typeof c === 'number' ? rgb(c) : c;
    const [zone, belt, deep, accent, pole] = ['zone', 'belt', 'deep', 'accent', 'pole'].map(k => asRgb(recipe[k]));
    // Latitude carries the belts and their fine lanes. The flow below bends
    // the lookup, so one table yields crisp eddies along every belt edge.
    const lanes = new Float32Array(entries*4);
    for (let i = 0; i < entries; i++) {
        const lat = 90 - i/(entries - 1)*180;
        const lane = noise(lat*.42 + 9, 3.5, 1.5) - .5, thread = noise(lat*1.35 + 40, 7.5, 2.5) - .5;
        let depth = .10 + .30*(noise(lat*.13 + 21, 5.5, 8.5) - .3) + .20*lane + .13*thread, edge = 0;
        for (let j = 0; j < recipe.belts.length; j++) {
            const band = recipe.belts[j], half = band[1], weight = band[2];
            const d = Math.abs(lat - band[0]);
            depth += weight*(1 - step(half - 1, half + 1, d))*(.74 + .8*lane + .4*thread);
            edge = Math.max(edge, weight*(1 - step(0, 5, Math.abs(d - half))));
        }
        depth = clamp(depth);
        const tint = .42*step(.56, .78, noise(lat*.22 + 60, 1.5, 4.5));
        const frost = .78*step(50, 74, Math.abs(lat));
        for (let c = 0; c < 3; c++) {
            const base = depth < .62 ? mix(zone[c], belt[c], depth/.62) : mix(belt[c], deep[c], (depth - .62)/.38);
            lanes[i*4 + c] = mix(mix(base, accent[c], tint), pole[c], frost);
        }
        lanes[i*4 + 3] = edge;
        // A newly selected gate starts its first slice on the drive input frame.
        if ((i & 127) === 127) yield;
    }
    const storms = recipe.storms.map(s => ({...s, core: asRgb(s.core), rim: asRgb(s.rim), shrink: Math.cos(s.lat*RAD)}));
    const aurora = location.id === 'bulwark:ward', bellows = location.id === 'torchline:bellows';
    // Keep the pixel loop out of the generator's saved state.
    function paintRow(y) {
        const lat = 90 - (y + .5)/size*180, sine = Math.sin(lat*RAD), ring = Math.cos(lat*RAD)*.5;
        const active = storms.filter(s => Math.abs(lat - s.lat) < s.ry*3);
        const waveBand = Math.exp(-(((lat - festoon.lat)/(festoon.size*1.3))**2));
        const calm = 1 - .55*step(48, 70, Math.abs(lat));
        for (let x = 0; x < size; x++) {
            const lon = x/size*180, angle = lon*2*RAD;
            let bentLat = lat, bentAngle = angle, stormTone = 0, stormRim = 0, swirl = 0, strength = 0, core = null, rim = null;
            for (let j = 0; j < active.length; j++) {
                const s = active[j];
                let dx = lon - s.lon;
                dx = (dx - Math.round(dx/180)*180)*s.shrink/s.rx;
                const dy = (lat - s.lat)/s.ry, r = Math.sqrt(dx*dx + dy*dy);
                if (r > 3) continue;
                // Turn the surrounding cloud around the eye, then compress it
                // into the lanes that part around an oval storm.
                const turn = s.spin*Math.exp(-r*r*.62), c = Math.cos(turn), q = Math.sin(turn);
                bentLat += ((dx*q + dy*c) - dy)*s.ry + dy/Math.hypot(dy, .7)*s.ry*.5*Math.exp(-((r - 1.25)**2)*2);
                bentAngle += ((dx*c - dy*q) - dx)*s.rx*2*RAD/s.shrink;
                const wobble = .15*(noise(dx*1.7 + 5, dy*1.7 + 3, s.lon) - .5);
                const tone = 1 - step(.74, 1.02, r + wobble), edge = Math.exp(-((r + wobble - 1.05)**2)*26);
                if (tone + edge > stormTone + stormRim) {
                    stormTone = tone; stormRim = edge; core = s.core; rim = s.rim; strength = s.rx > 6 ? .78 : .4;
                    swirl = Math.cos(r*9.5 - Math.atan2(dy, dx)*Math.sign(s.spin)*2);
                }
            }
            const px = ring*Math.cos(bentAngle), pz = ring*Math.sin(bentAngle), py = Math.sin(bentLat*RAD);
            const broad = noise(px*7 + 8, py*7 + 1, pz*7 + 6) - .5;
            const eddy = noise(px*13 + broad*2.6, py*31 + broad*2, pz*13 + 3) - .5;
            const index = clamp((90 - bentLat)/180)*(entries - 1) | 0, edge = lanes[index*4 + 3];
            // Belt edges shear into curls. Quiet zones keep long smooth lanes.
            const churn = turbulence*calm*(.32 + edge);
            const curl = noise(px*30 + eddy*4.2, py*66 + eddy*3, pz*30 + broad*4) - .5;
            const wave = waveBand*festoon.size*Math.sin(angle*festoon.waves + (lat - festoon.lat)*.42 + broad*5);
            const flow = bentLat + broad*3.6*turbulence*calm + eddy*5.2*churn + curl*3*churn + wave*.55;
            const n = clamp((90 - flow)/180)*(entries - 1) | 0, k = n*4;
            const streak = noise(px*11 + eddy*1.6, flow*.95, pz*11 + broad) - .5;
            let tone = 1 + .22*streak + .20*curl*(.3 + edge) + .10*eddy;
            let r = lanes[k], g = lanes[k + 1], b = lanes[k + 2];
            // Slate hollows open on the trailing side of each festoon.
            const hollow = waveBand*step(.25, .95, Math.sin(angle*festoon.waves + (lat - festoon.lat)*.42 + broad*5 + 1.1))*.62;
            r = mix(r, accent[0], hollow); g = mix(g, accent[1], hollow); b = mix(b, accent[2], hollow);
            if (core) {
                const bodyTone = stormTone*(.86 + .06*swirl), edgeTone = clamp(stormRim*strength);
                r = mix(mix(r, core[0], bodyTone), rim[0], edgeTone);
                g = mix(mix(g, core[1], bodyTone), rim[1], edgeTone);
                b = mix(mix(b, core[2], bodyTone), rim[2], edgeTone);
                tone += .05*swirl*stormTone;
            }
            if (bellows) {
                const crest = Math.abs(sine - .13*Math.sin(angle + .5*Math.sin(angle*2)) - .10*broad - .05*eddy);
                const cloud = .74*step(0, 1, 1 - crest/.10)*(1 + .5*curl);
                r = mix(r, 218, cloud); g = mix(g, 232, cloud); b = mix(b, 229, cloud);
            } else if (aurora) {
                const cloud = .8*clamp(1 - Math.abs(Math.abs(sine) - .89 - .045*Math.sin(angle*3 + broad))/.038);
                r = mix(r, 107, cloud); g = mix(g, 225, cloud); b = mix(b, 173, cloud);
            }
            const i = y*size + x;
            data[i*4] = r*tone; data[i*4 + 1] = g*tone; data[i*4 + 2] = b*tone;
            height[i] = .5*curl*(.35 + edge) + .5*eddy + .3*streak + .35*stormTone + .04*swirl*stormTone;
        }
    }
    for (let y = 0; y < size; y++) {
        paintRow(y);
        if (y & 1) yield;
    }
}

// Stamp round craters straight into the height map. Longitude is measured on
// the globe, so they stay circular away from the equator.
function* stampCraters(height, tint, craters) {
    const size = PORTRAIT_SIZE;
    for (const {lat, lon, radius, depth, rays, phase} of craters) {
        const reach = radius*(rays ? 7 : 1.7), top = Math.max(0, Math.floor((90 - lat - reach)/180*size));
        const bottom = Math.min(size - 1, Math.ceil((90 - lat + reach)/180*size));
        const shrink = Math.cos(lat*RAD), half = Math.min(size/2 - 1, Math.ceil(reach/shrink/180*size*1.12));
        const middle = Math.round(lon/180*size);
        for (let y = top; y <= bottom; y++) {
            const dy = 90 - (y + .5)/size*180 - lat, narrow = Math.cos((lat + dy)*RAD);
            for (let i = -half; i <= half; i++) {
                const dx = (middle + i)/size*180 - lon, across = dx*Math.sqrt(shrink*narrow);
                const d = Math.sqrt(across*across + dy*dy)/radius;
                if (d > reach/radius) continue;
                const n = y*size + ((middle + i) & 511);
                if (d < 1.7) {
                    const bowl = 1 - step(.35, .95, d), rim = Math.exp(-((d - 1)**2)*24);
                    const peak = radius > 3 ? .42*Math.exp(-d*d*34) : 0;
                    height[n] = mix(height[n], height[n]*.3, bowl) + depth*(rim*.62 - bowl*.8 + peak);
                    tint[n] += rim*.17 - bowl*.13;
                }
                if (rays && d > .8) {
                    const angle = Math.atan2(dy, across);
                    const spoke = Math.max(0, Math.sin(angle*5 + phase)*Math.sin(angle*13 + phase*3) + .45*Math.sin(angle*23 + phase) - .1);
                    tint[n] += rays*spoke*(1 - step(1, 7, d))**2;
                }
            }
        }
        yield;
    }
}

function scatterCraters(random, count, largest) {
    const craters = [];
    for (let i = 0; i < count; i++) {
        const radius = .8 + (largest - .8)*random()**3.4;
        craters.push({lat: Math.asin((random()*2 - 1)*.88)/RAD, lon: random()*180, radius, depth: .10 + .035*radius});
    }
    // Large, old impacts first. Small ones overprint them.
    return craters.sort((a, b) => b.radius - a.radius);
}

// Hinge: a pale and a slate crust meet along one global rift. White cloud
// spirals out of both cold poles and frays over the tan highlands.
function* paintHinge(data, {noise, random}, height) {
    const size = PORTRAIT_SIZE, tint = new Float32Array(size*size), cover = new Float32Array(size*size), seam = new Float32Array(size*size), billow = new Float32Array(size*size);
    const cyclones = [{lat: 25, lon: 163, radius: 14, spin: -1}, {lat: -27, lon: 172, radius: 15, spin: 1}, {lat: 28, lon: 72, radius: 12, spin: -1}];
    for (let y = 0; y < size; y++) {
        const lat = 90 - (y + .5)/size*180, py = Math.sin(lat*RAD), ring = Math.cos(lat*RAD)*.5, cold = Math.abs(lat);
        const active = cyclones.filter(c => Math.abs(lat - c.lat) < c.radius*1.6);
        for (let x = 0; x < size; x++) {
            const lon = x/size*180, angle = lon*2*RAD, px = ring*Math.cos(angle), pz = ring*Math.sin(angle), i = y*size + x;
            const broad = noise(px*5 + 8, py*5 + 1, pz*5 + 6) - .5;
            const mid = noise(px*14 + broad*2, py*14 + 2, pz*14 + 3) - .5;
            const fine = noise(px*37 + mid*3, py*37 + broad*2, pz*37 + 1) - .5;
            // Long folded ranges lie across one tectonic strike.
            const fold = noise((px*.8 + py*.6)*7 + mid*1.4, (py*.8 - px*.6)*34 + broad*5, pz*9 + 5) - .5;
            const line = 7*Math.sin(angle + 1.1) + 3*Math.sin(angle*2 + .5) + broad*15 + mid*6;
            const d = lat + 5 - line, wide = 2.3 + 2.6*(noise(px*8 + 20, 4.5, pz*8) + .2);
            const canyon = 1 - step(wide*.5, wide, Math.abs(d)), shoulder = Math.exp(-((Math.abs(d) - wide*1.4)**2)/4);
            const branch = step(.10, .34, -fold)*(1 - step(4, 17, Math.abs(d)))*(1 - canyon);
            seam[i] = clamp(.5 + d/6 + mid*.9);
            height[i] = broad*.8 + mid*.5 + fine*.26 + fold*.62 + shoulder*.26 - canyon*.95 - branch*.30;
            tint[i] = broad*.9 + mid*.7 + fine*.35 + shoulder*.24 - canyon*.62 - branch*.26 + fold*.38;
            // Polar fronts trail along spirals instead of circling the pole.
            const wound = angle + Math.sign(lat)*(90 - cold)*.052, wx = ring*Math.cos(wound), wz = ring*Math.sin(wound);
            const front = noise(wx*6 + 3, py*13 + broad*2, wz*6 + 11) - .5;
            const wisp = noise(wx*19 + front*4, py*44 + broad*4, wz*19 + mid*2) - .5;
            const arm = Math.sin(wound*3 + cold*.16 + broad*3);
            let cloud = step(-.25, 1.05, (cold - 32)/17 + front*2 + wisp*.75 + arm*.24 + mid*.4);
            for (const c of active) {
                let dx = lon - c.lon;
                dx = (dx - Math.round(dx/180)*180)*Math.cos(c.lat*RAD)/c.radius;
                const dy = (lat - c.lat)/c.radius, r = Math.sqrt(dx*dx + dy*dy) + mid*.16;
                if (r > 1.6) continue;
                const spiral = .5 + .5*Math.cos(Math.atan2(dy, dx)*2*c.spin + Math.log(r + .06)*4.2 + front*2);
                const veil = spiral*1.15 + wisp*.9 + .34 - r*.62;
                cloud = Math.max(cloud, step(.02, .16, r)*step(0, 1.05, veil)*(1 - step(.95, 1.55, r)));
            }
            cover[i] = clamp(cloud);
            billow[i] = clamp(.56 + front*1.25 + wisp*.85 + arm*.14 + mid*.25);
        }
        if ((y & 3) === 3) yield;
    }
    yield* stampCraters(height, tint, scatterCraters(random, 130, 6.5));
    const north = [rgb(0x574641), rgb(0xa98a70)], south = [rgb(0x33383f), rgb(0x838079)], frost = rgb(0xe3ecef), shade = rgb(0x73879f);
    for (let y = 0; y < size; y++) {
        const cold = Math.abs(90 - (y + .5)/size*180);
        for (let x = 0; x < size; x++) {
            const i = y*size + x, side = seam[i], tone = clamp(.48 + tint[i]*.9), cloud = cover[i];
            const rime = .55*step(.12, .6, height[i])*step(30, 50, cold);
            const thick = clamp(cloud*(.25 + billow[i]*.95)), fade = cloud*.96;
            for (let c = 0; c < 3; c++) {
                let ground = mix(mix(south[0][c], south[1][c], tone), mix(north[0][c], north[1][c], tone), side);
                ground = mix(ground, frost[c], rime);
                data[i*4 + c] = mix(ground, mix(shade[c], frost[c], thick), fade);
            }
            height[i] = mix(height[i], .25 + cloud*.30 + billow[i]*.55, cloud);
        }
        if ((y & 15) === 15) yield;
    }
}

// Cowl: smooth basalt seas inside a broken, dusty highland. Overlapping flows
// keep their pale fronts, and one young impact throws rays across the plains.
function* paintCowl(data, {noise, random}, height) {
    const size = PORTRAIT_SIZE, tint = new Float32Array(size*size), flood = new Float32Array(size*size), rust = new Float32Array(size*size);
    const basins = [[41, 126, 13], [21, 160, 13], [4, 121, 14], [55, 166, 11], [-19, 146, 14], [24, 108, 7], [12, 62, 19], [-26, 48, 15], [48, 60, 13], [-14, 96, 11]];
    for (let y = 0; y < size; y++) {
        const lat = 90 - (y + .5)/size*180, py = Math.sin(lat*RAD), ring = Math.cos(lat*RAD)*.5;
        for (let x = 0; x < size; x++) {
            const lon = x/size*180, angle = lon*2*RAD, px = ring*Math.cos(angle), pz = ring*Math.sin(angle), i = y*size + x;
            const broad = noise(px*5 + 8, py*5 + 1, pz*5 + 6) - .5;
            const mid = noise(px*13 + broad*2, py*13 + 2, pz*13 + 3) - .5;
            const fine = noise(px*35 + mid*3, py*35 + broad*2, pz*35 + 1) - .5;
            const grain = noise(px*78 + fine*2, py*78, pz*78 + mid*2) - .5;
            const crag = noise(px*25 + fine*2, py*25 + 9, pz*25 + mid*4) - .5;
            let lake = 0;
            for (const [blat, blon, radius] of basins) {
                const dy = lat - blat;
                if (Math.abs(dy) > radius*1.6) continue;
                let dx = lon - blon;
                dx = (dx - Math.round(dx/180)*180)*Math.cos((lat + blat)*.5*RAD);
                const d = (dx*dx + dy*dy)/(radius*radius);
                lake += Math.exp(-d*1.1);
            }
            // Smooth union of the basins with ragged shores and drowned ridges.
            const shore = lake + broad*.75 + mid*.42 + fine*.13 - .36;
            const sea = step(0, .045, shore), scarp = Math.exp(-((shore + .10)**2)*90);
            // Two generations of flows overlap, each with a crisp lobed front.
            const young = noise(px*6 + mid*1.3 + 5, py*6 + 14, pz*6 + broad*3) + fine*.07 - .53;
            const late = noise(px*9 + broad*3 + 17, py*9 + 4, pz*9 + mid*1.6) + fine*.08 - .60;
            const layer = .30*step(0, .02, young) - .34*step(0, .02, late) + .02;
            const lobe = Math.exp(-((young - .015)**2)*3500) + Math.exp(-((late - .015)**2)*3500);
            const wrinkle = step(.93, .99, 1 - Math.abs(noise(px*4 + 30 + mid*.5, py*4, pz*7 + broad) - .5)*2);
            const land = 1 - sea;
            flood[i] = sea;
            rust[i] = clamp(broad*1.3 + mid*.8 + .42)*land;
            height[i] = land*(.40 + broad*.6 + crag*.24 + fine*.16 + grain*.06 + scarp*.30) + sea*(.05*layer + lobe*.05 + wrinkle*.10 + fine*.04);
            tint[i] = land*(broad*.7 + mid*.6 + fine*.26 + crag*.14 + grain*.12 + scarp*.2) + sea*(layer*.55 + lobe*.14 + wrinkle*.18 + mid*.25 + grain*.16);
        }
        if ((y & 3) === 3) yield;
    }
    const craters = scatterCraters(random, 190, 6);
    // A readable cluster on the ridge that faces the shattered array.
    for (const [lat, lon, radius] of [[12, 144, 5.6], [29, 139, 3], [9, 131, 2.5], [14, 137, 1.7], [25, 123, 2.7], [31, 131, 1.6], [17, 121, 1.9], [48, 150, 4.6]])
        craters.push({lat, lon, radius, depth: .24 + radius*.03});
    craters.push({lat: 21, lon: 131, radius: 3.4, depth: .4, rays: .5, phase: 1.7}, {lat: -34, lon: 62, radius: 2.2, depth: .26, rays: .5, phase: 4});
    yield* stampCraters(height, tint, craters);
    const sea = [rgb(0x0a0e15), rgb(0x434b57)], land = [rgb(0x2e3138), rgb(0x90908e)], iron = [rgb(0x37292a), rgb(0x87604f)];
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const i = y*size + x, tone = clamp(.42 + tint[i]*.95), dust = rust[i]*.32;
            for (let c = 0; c < 3; c++) {
                const dry = mix(mix(land[0][c], land[1][c], tone), mix(iron[0][c], iron[1][c], tone), dust);
                data[i*4 + c] = mix(dry, mix(sea[0][c], sea[1][c], tone*.92), flood[i]);
            }
        }
        if ((y & 15) === 15) yield;
    }
}

// `sun` points from the planet to its star. Yields every few rows and returns
// the finished RGBA pixels, north at the top.
export function* paintPortrait(location, low, high, sun, shared = false, metadata) {
    const size = PORTRAIT_SIZE, data = new Uint8ClampedArray(size*size*4).fill(255), height = new Float32Array(size*size);
    const length = Math.hypot(...sun) || 1, light = sun.map(n => n/length), field = seededNoise(location.id);
    const rock = ROCKS[location.id];
    if (rock) {
        yield* rock.paint === 'hinge' ? paintHinge(data, field, height) : paintCowl(data, field, height);
        yield* shadeRelief(data, height, light, rock.window, rock.relief, 16);
    } else {
        const recipe=giantRecipe(location, low, high, field.random, shared);
        if(metadata)metadata.jet={...recipe.storms[0],ice:location.bodyKind==='ice-giant'};
        yield* paintGiant(data, recipe, field, location, height);
        yield* shadeRelief(data, height, light, 0, .55, 16);
        yield* settleEdges(data);
    }
    return data;
}
