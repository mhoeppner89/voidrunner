// Approved angles, scales and desktop/phone placements (2026-10-19).
// Positions use the station scene below the header; rotations are XYZ degrees.
const freeze=value=>{for(const child of Object.values(value))if(child&&typeof child==='object')freeze(child);return Object.freeze(value);};
export const CONCOURSE_LAYOUTS=freeze({
 "wardstone-wardstone-keep": {
  scale: 1.05,
  rotationDeg: { yaw: -11.0, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .418, y: .78, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .42, y: .79, zoom: 1 }, buttons: {} }
  }
 },
 "whitewater-loadout": {
  scale: 1.04,
  rotationDeg: { yaw: 25.0, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .387, y: .68, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .39, y: .78, zoom: 1 }, buttons: {} }
  }
 },
 "lumen-lumen-promenade": {
  scale: 1.21,
  rotationDeg: { yaw: -3.0, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .551, y: .71, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .55, y: .79, zoom: 1 }, buttons: {} }
  }
 },
 "braidwater-locks": {
  scale: 1.04,
  rotationDeg: { yaw: 1.0, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .49, y: .83, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .49, y: .79, zoom: 1 }, buttons: {} }
  }
 },
 "common-tank-pier": {
  scale: 1.09,
  rotationDeg: { yaw: -29.0, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .49, y: .68, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .49, y: .78, zoom: 1 }, buttons: {} }
  }
 },
 "beacon-hold": {
  scale: 1.16,
  rotationDeg: { yaw: -18.0, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .51, y: .71, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .51, y: .79, zoom: 1 }, buttons: {} }
  }
 },
 "clean-berth": {
  scale: 1.07,
  rotationDeg: { yaw: 12.0, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .346, y: .75, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .35, y: .79, zoom: 1 }, buttons: {} }
  }
 },
 "harrow-range-office": {
  scale: 1.08,
  rotationDeg: { yaw: 26.0, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .562, y: .7, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .56, y: .79, zoom: 1 }, buttons: {} }
  }
 },
 "injector-bank": {
  scale: 1.16,
  rotationDeg: { yaw: 20.0, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .531, y: .73, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .53, y: .79, zoom: 1 }, buttons: {} }
  }
 },
 "lazaret-lazaret-annex": {
  scale: 1.14,
  rotationDeg: { yaw: -14.0, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .551, y: .66, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .55, y: .749, zoom: 1 }, buttons: {} }
  }
 },
 "reserve-collar": {
  scale: 1.08,
  rotationDeg: { yaw: 3.0, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .459, y: .8, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .46, y: .79, zoom: 1 }, buttons: {} }
  }
 },
 "triskel-triskel-annex": {
  scale: 1.18,
  rotationDeg: { yaw: -5.0, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .521, y: .72, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .52, y: .79, zoom: 1 }, buttons: {} }
  }
 },
 "ember-drift-ember-quarry": {
  scale: 1.06,
  rotationDeg: { yaw: -16.0, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .428, y: .67, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .43, y: .765, zoom: 1 }, buttons: {} }
  }
 },
 "ringflame-coldtrap-gasworks": {
  scale: 1.12,
  rotationDeg: { yaw: 5.0, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .49, y: .77, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .49, y: .79, zoom: 1 }, buttons: {} }
  }
 },
 "ringflame-ringflame-works": {
  scale: 1.16,
  rotationDeg: { yaw: 16.0, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .51, y: .72, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .51, y: .79, zoom: 1 }, buttons: {} }
  }
 },
 "sable-cut-sable-stockade": {
  scale: 1.16,
  rotationDeg: { yaw: 7.0, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .469, y: .76, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .47, y: .79, zoom: 1 }, buttons: {} }
  }
 },
 "farwatch-farwatch-observatory": {
  scale: 1.08,
  rotationDeg: { yaw: -14.0, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .551, y: .67, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .55, y: .765, zoom: 1 }, buttons: {} }
  }
 },
 "hushstep-torchwell": {
  scale: 1.15,
  rotationDeg: { yaw: 11.0, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .541, y: .73, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .54, y: .79, zoom: 1 }, buttons: {} }
  }
 },
 "morrow-morrow-gardens": {
  scale: 1.08,
  rotationDeg: { yaw: -21.0, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .479, y: .66, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .48, y: .749, zoom: 1 }, buttons: {} }
  }
 },
 "morrow-saffron-orchard": {
  scale: 1.15,
  rotationDeg: { yaw: 21.0, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .51, y: .64, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .51, y: .718, zoom: 1 }, buttons: {} }
  }
 },
 "parallax-parallax-observatory": {
  scale: 1.15,
  rotationDeg: { yaw: 0.0, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .5, y: .78, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .5, y: .79, zoom: 1 }, buttons: {} }
  }
 },
 "unmoored-assembly": {
  scale: 1.2,
  rotationDeg: { yaw: -2.0, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .459, y: .72, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .46, y: .79, zoom: 1 }, buttons: {} }
  }
 },
 "ironlock-ironlock-stockade": {
  scale: 1.04,
  rotationDeg: { yaw: 0.0, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .5, y: .75, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .5, y: .79, zoom: 1 }, buttons: {} }
  }
 },
 "saltvault-saltvault-stockade": {
  scale: 1.14,
  rotationDeg: { yaw: 16.0, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .438, y: .73, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .44, y: .79, zoom: 1 }, buttons: {} }
  }
 },
 "truce-mooring": {
  scale: 1.16,
  rotationDeg: { yaw: -18.0, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .582, y: .72, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .58, y: .79, zoom: 1 }, buttons: {} }
  }
 },
 "last-light-observatory": {
  scale: 1.02,
  rotationDeg: { yaw: -8.0, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .479, y: .78, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .48, y: .79, zoom: 1 }, buttons: {} }
  }
 },
 "millpond-storage": {
  scale: 1.16,
  rotationDeg: { yaw: 5.0, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .479, y: .76, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .48, y: .79, zoom: 1 }, buttons: {} }
  }
 },
 "verdant-verdant-reserve": {
  scale: 1.14,
  rotationDeg: { yaw: -17.0, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .521, y: .72, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .52, y: .79, zoom: 1 }, buttons: {} }
  }
 },
 "claim-step": {
  scale: 1.01,
  rotationDeg: { yaw: 18.0, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .449, y: .65, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .45, y: .734, zoom: 1 }, buttons: {} }
  }
 },
 "slatefall-slatefall-quarry": {
  scale: 1.01,
  rotationDeg: { yaw: -25.0, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .428, y: .75, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .43, y: .79, zoom: 1 }, buttons: {} }
  }
 },
 "oath-quay": {
  scale: 1.18,
  rotationDeg: { yaw: -9, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .5, y: .817, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .5, y: .817, zoom: 1 }, buttons: {} }
  }
 },
 "stringer-freight-pier": {
  scale: 1.18,
  rotationDeg: { yaw: 9, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .5, y: .825, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .5, y: .825, zoom: 1 }, buttons: {} }
  }
 },
 "handshake-pier": {
  scale: 1.18,
  rotationDeg: { yaw: 10, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .5, y: .813, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .5, y: .813, zoom: 1 }, buttons: {} }
  }
 },
 "tripoint-tripoint-relay": {
  scale: 1.18,
  rotationDeg: { yaw: -9, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .5, y: .836, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .5, y: .836, zoom: 1 }, buttons: {} }
  }
 },
 "baseline-depot": {
  scale: 1.18,
  rotationDeg: { yaw: 9, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .5, y: .817, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .5, y: .817, zoom: 1 }, buttons: {} }
  }
 },
 "boreal-boreal": {
  scale: 1.18,
  rotationDeg: { yaw: 9, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .5, y: .817, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .5, y: .817, zoom: 1 }, buttons: {} }
  }
 },
 "dovetail-cooperative-plant": {
  scale: 1.18,
  rotationDeg: { yaw: -9, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .5, y: .82, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .5, y: .82, zoom: 1 }, buttons: {} }
  }
 },
 "rivet-yard": {
  scale: 1.18,
  rotationDeg: { yaw: 10, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .5, y: .813, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .5, y: .813, zoom: 1 }, buttons: {} }
  }
 },
 "sawline-depot": {
  scale: 1.18,
  rotationDeg: { yaw: -9, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .5, y: .823, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .5, y: .823, zoom: 1 }, buttons: {} }
  }
 },
 "shorecall-clinic": {
  scale: 1.18,
  rotationDeg: { yaw: 9, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .5, y: .8, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .5, y: .8, zoom: 1 }, buttons: {} }
  }
 },
 "towline-exchange": {
  scale: 1.18,
  rotationDeg: { yaw: -9, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .5, y: .813, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .5, y: .813, zoom: 1 }, buttons: {} }
  }
 },
 "vireo-vireo-quarantine-annex": {
  scale: 1.18,
  rotationDeg: { yaw: 10, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .5, y: .818, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .5, y: .818, zoom: 1 }, buttons: {} }
  }
 },
 "netloft-workshop": {
  scale: 1.2,
  rotationDeg: { yaw: -9, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .5, y: .806, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .5, y: .805, zoom: 1 }, buttons: {} }
  }
 },
 "siltbank-colony": {
  scale: 1.2,
  rotationDeg: { yaw: -9, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .5, y: .794, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .5, y: .805, zoom: 1 }, buttons: {} }
  }
 },
 "tideglass-cooperative": {
  scale: 1.2,
  rotationDeg: { yaw: 9, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .495, y: .799, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .495, y: .805, zoom: 1 }, buttons: {} }
  }
 },
 "weir-exchange": {
  scale: 1.2,
  rotationDeg: { yaw: 9, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .494, y: .807, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .494, y: .805, zoom: 1 }, buttons: {} }
  }
 },
 "bonded-pier": {
  scale: 1.2,
  rotationDeg: { yaw: -9, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .494, y: .806, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .494, y: .805, zoom: 1 }, buttons: {} }
  }
 },
 "kestrel-shelter": {
  scale: 1.2,
  rotationDeg: { yaw: 9, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .495, y: .823, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .495, y: .805, zoom: 1 }, buttons: {} }
  }
 },
 "march-cipher-relay": {
  scale: 1.2,
  rotationDeg: { yaw: -9, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .49, y: .814, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .49, y: .805, zoom: 1 }, buttons: {} }
  }
 },
 "spindle-spindle-exchange": {
  scale: 1.2,
  rotationDeg: { yaw: 10, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .499, y: .813, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .499, y: .805, zoom: 1 }, buttons: {} }
  }
 },
 "march-needlepoint-relay": {
  scale: 1.2,
  rotationDeg: { yaw: -9, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .497, y: .816, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .497, y: .805, zoom: 1 }, buttons: {} }
  }
 },
 "keelworks-keelworks-yard": {
  scale: 1.2,
  rotationDeg: { yaw: 10, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .502, y: .806, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .502, y: .805, zoom: 1 }, buttons: {} }
  }
 },
 "march-resolute-garrison": {
  scale: 1.22,
  rotationDeg: { yaw: -8, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .5, y: .822, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .5, y: .813, zoom: 1 }, buttons: {} }
  }
 },
 "argent-argent": {
  scale: 1.22,
  rotationDeg: { yaw: 11, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .49, y: .82, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .49, y: .815, zoom: 1 }, buttons: {} }
  }
 },
 "foundry-exchange": {
  scale: 1.17,
  rotationDeg: { yaw: -10, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .495, y: .803, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .495, y: .801, zoom: 1 }, buttons: {} }
  }
 },
 "bulwark-bulwark-garrison": {
  scale: 1.22,
  rotationDeg: { yaw: -9, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .49, y: .81, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .49, y: .804, zoom: 1 }, buttons: {} }
  }
 },
 "bulwark-sentinel-anchorage": {
  scale: 1.22,
  rotationDeg: { yaw: 10, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .497, y: .813, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .497, y: .81, zoom: 1 }, buttons: {} }
  }
 },
 "drifthead-terminal": {
  scale: 1.21,
  rotationDeg: { yaw: -10, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .5, y: .833, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .5, y: .821, zoom: 1 }, buttons: {} }
  }
 },
 "highglass-gallery": {
  scale: 1.22,
  rotationDeg: { yaw: 10, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .495, y: .814, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .495, y: .813, zoom: 1 }, buttons: {} }
  }
 },
 "march-horizon-terraces": {
  scale: 1.22,
  rotationDeg: { yaw: -10, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .5, y: .824, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .5, y: .814, zoom: 1 }, buttons: {} }
  }
 },
 "aperture-exchange": {
  scale: 1.24,
  rotationDeg: { yaw: -8, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .5, y: .78, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .5, y: .79, zoom: 1 }, buttons: {} }
  }
 },
 "march-crosswind-exchange": {
  scale: 1.22,
  rotationDeg: { yaw: 11, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .5, y: .829, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .5, y: .83, zoom: 1 }, buttons: {} }
  }
 },
 "march-lantern-promenade": {
  scale: 1.21,
  rotationDeg: { yaw: -12, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .5, y: .819, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .5, y: .82, zoom: 1 }, buttons: {} }
  }
 },
 "turntable-mooring": {
  scale: 1.22,
  rotationDeg: { yaw: 9, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .49, y: .779, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .49, y: .79, zoom: 1 }, buttons: {} }
  }
 },
 "march-breakwater-bastion": {
  scale: 1.22,
  rotationDeg: { yaw: -9, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .5, y: .827, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .5, y: .83, zoom: 1 }, buttons: {} }
  }
 },
 "helix": {
  "scale": 1.5444,
  "rotationDeg": {
   "yaw": 30,
   "pitch": 3,
   "roll": 6
  },
  "placements": {
   "desktop": {
    "ship": {
     "x": 0.75492,
     "y": 0.70402,
     "zoom": 1
    },
    "buttons": {
     "services": {
      "x": 0.53243,
      "y": 0.34419
     },
     "market": {
      "x": 0.28991,
      "y": 0.33897
     },
     "bar": {
      "x": 0.1183,
      "y": 0.65243
     },
     "den": {
      "x": 0.3771,
      "y": 0.75217
     }
    }
   },
   "phone": {
    "ship": {
     "x": 0.74105,
     "y": 0.73968,
     "zoom": 1
    },
    "buttons": {
     "services": {
      "x": 0.4158767772511848,
      "y": 0.40963855421686746
     },
     "market": {
      "x": 0.19137848045023698,
      "y": 0.45745481927710846
     },
     "bar": {
      "x": 0.16745964158767773,
      "y": 0.18392319277108435
     },
     "den": {
      "x": 0.3927725118483412,
      "y": 0.8192771084337349
     }
    }
   }
  }
 },
 "rook": {
  "scale": 1.3696,
  "rotationDeg": {
   "yaw": -104,
   "pitch": 0,
   "roll": -4
  },
  "placements": {
   "desktop": {
    "ship": {
     "x": 0.5056,
     "y": 0.74535,
     "zoom": 1
    },
    "buttons": {
     "services": {
      "x": 0.65668,
      "y": 0.52426
     },
     "market": {
      "x": 0.11804,
      "y": 0.65906
     },
     "bar": {
      "x": 0.14919,
      "y": 0.29132
     },
     "den": {
      "x": 0.79833,
      "y": 0.82636
     }
    }
   },
   "phone": {
    "ship": {
     "x": 0.50338,
     "y": 0.80881,
     "zoom": 1
    },
    "buttons": {
     "services": {
      "x": 0.5609,
      "y": 0.15584
     },
     "market": {
      "x": 0.07962,
      "y": 0.75624
     },
     "bar": {
      "x": 0.18336,
      "y": 0.10006
     },
     "den": {
      "x": 0.73704,
      "y": 0.71461
     }
    }
   }
  }
 },
 "vesper": {
  "scale": 1.254,
  "rotationDeg": {
   "yaw": 34,
   "pitch": 0,
   "roll": 8
  },
  "placements": {
   "phone": {
    "ship": {
     "x": 0.53071,
     "y": 0.63552,
     "zoom": 1
    },
    "buttons": {
     "services": {
      "x": 0.32011,
      "y": 0.77676
     },
     "market": {
      "x": 0.07494,
      "y": 0.52688
     },
     "bar": {
      "x": 0.73692,
      "y": 0.58213
     },
     "den": {
      "x": 0.7855450236966824,
      "y": 0.8192771084337349
     }
    }
   },
   "desktop": {
    "ship": {
     "x": 0.52147,
     "y": 0.62537,
     "zoom": 1
    },
    "buttons": {
     "services": {
      "x": 0.26976,
      "y": 0.77883
     },
     "market": {
      "x": 0.07928,
      "y": 0.55246
     },
     "bar": {
      "x": 0.77378,
      "y": 0.57838
     },
     "den": {
      "x": 0.82943,
      "y": 0.88589
     }
    }
   }
  }
 },
 "azure": {
  "scale": 1.104,
  "rotationDeg": {
   "yaw": 42,
   "pitch": 0,
   "roll": 6
  },
  "placements": {
   "phone": {
    "ship": {
     "x": 0.35286,
     "y": 0.63357,
     "zoom": 1
    },
    "buttons": {
     "services": {
      "x": 0.53576,
      "y": 0.74101
     },
     "market": {
      "x": 0.7715214010663507,
      "y": 0.22952748493975902
     },
     "bar": {
      "x": 0.21037,
      "y": 0.06464
     },
     "den": {
      "x": 0.06655,
      "y": 0.73974
     }
    }
   },
   "desktop": {
    "ship": {
     "x": 0.345,
     "y": 0.62634,
     "zoom": 1
    },
    "buttons": {
     "services": {
      "x": 0.61001,
      "y": 0.67729
     },
     "market": {
      "x": 0.78356,
      "y": 0.32713
     },
     "bar": {
      "x": 0.17655,
      "y": 0.25974
     },
     "den": {
      "x": 0.21798,
      "y": 0.77401
     }
    }
   }
  }
 },
 "haven": {
  "scale": 1.7152,
  "rotationDeg": {
   "yaw": -108,
   "pitch": 0,
   "roll": -6
  },
  "placements": {
   "phone": {
    "ship": {
     "x": 0.5071738003554502,
     "y": 0.7899802334337349,
     "zoom": 1
    },
    "buttons": {
     "services": {
      "x": 0.59351,
      "y": 0.80204
     },
     "market": {
      "x": 0.07727,
      "y": 0.56376
     },
     "bar": {
      "x": 0.52781,
      "y": 0.20748
     },
     "den": {
      "x": 0.79477,
      "y": 0.56719
     }
    }
   },
   "desktop": {
    "ship": {
     "x": 0.5079698350694445,
     "y": 0.7693223468976443,
     "zoom": 1
    },
    "buttons": {
     "services": {
      "x": 0.64568,
      "y": 0.75825
     },
     "market": {
      "x": 0.09232,
      "y": 0.60244
     },
     "bar": {
      "x": 0.55181,
      "y": 0.3305
     },
     "den": {
      "x": 0.82719,
      "y": 0.60161
     }
    }
   }
  }
 },
 "league-yard": {
  "scale": 1.7484,
  "rotationDeg": {
   "yaw": -8,
   "pitch": 4,
   "roll": 0
  },
  "placements": {
   "phone": {
    "ship": {
     "x": 0.47861,
     "y": 0.92763,
     "zoom": 1.34
    },
    "buttons": {
     "services": {
      "x": 0.14484,
      "y": 0.71651
     },
     "market": {
      "x": 0.4185,
      "y": 0.1027
     },
     "bar": {
      "x": 0.77072,
      "y": 0.28789
     },
     "den": {
      "x": 0.7855450236966824,
      "y": 0.8192771084337349
     }
    }
   },
   "desktop": {
    "ship": {
     "x": 0.45793,
     "y": 0.94652,
     "zoom": 1.37
    },
    "buttons": {
     "services": {
      "x": 0.09144,
      "y": 0.79749
     },
     "market": {
      "x": 0.32559,
      "y": 0.36923
     },
     "bar": {
      "x": 0.81387,
      "y": 0.38611
     },
     "den": {
      "x": 0.80429,
      "y": 0.81581
     }
    }
   }
  }
 },
 "cinderfall": {
  "scale": 1.7952,
  "rotationDeg": {
   "yaw": -111,
   "pitch": 0,
   "roll": -4
  },
  "placements": {
   "phone": {
    "ship": {
     "x": 0.5083678909952607,
     "y": 0.7899802334337349,
     "zoom": 1
    },
    "buttons": {
     "services": {
      "x": 0.69102,
      "y": 0.75312
     },
     "market": {
      "x": 0.09903,
      "y": 0.62942
     },
     "bar": {
      "x": 0.79921,
      "y": 0.1823
     },
     "den": {
      "x": 0.24775,
      "y": 0.03398
     }
    }
   },
   "desktop": {
    "ship": {
     "x": 0.5093044704861112,
     "y": 0.8381844258837425,
     "zoom": 1
    },
    "buttons": {
     "services": {
      "x": 0.71302,
      "y": 0.82795
     },
     "market": {
      "x": 0.12531,
      "y": 0.67659
     },
     "bar": {
      "x": 0.66234,
      "y": 0.3545
     },
     "den": {
      "x": 0.29515,
      "y": 0.2552
     }
    }
   }
  }
 },
 "cairn": {
  "scale": 2.5456,
  "rotationDeg": {
   "yaw": -93,
   "pitch": 0,
   "roll": 0
  },
  "placements": {
   "phone": {
    "ship": {
     "x": 0.4605209567535545,
     "y": 0.7899802334337349,
     "zoom": 1
    },
    "buttons": {
     "services": {
      "x": 0.74215,
      "y": 0.54938
     },
     "bar": {
      "x": 0.26056,
      "y": 0.10722
     },
     "den": {
      "x": 0.03885,
      "y": 0.69803
     }
    }
   },
   "desktop": {
    "ship": {
     "x": 0.4561360677083333,
     "y": 0.7463745699635348,
     "zoom": 1
    },
    "buttons": {
     "services": {
      "x": 0.75333,
      "y": 0.56099
     },
     "bar": {
      "x": 0.14088,
      "y": 0.12448
     },
     "den": {
      "x": 0.03196,
      "y": 0.60368
     }
    }
   }
  }
 },
 "meridian-prime": {
  "scale": 2.324,
  "rotationDeg": {
   "yaw": 75,
   "pitch": 0,
   "roll": 5
  },
  "placements": {
   "phone": {
    "ship": {
     "x": 0.26886,
     "y": 0.85632,
     "zoom": 1
    },
    "buttons": {
     "services": {
      "x": 0.43126,
      "y": 0.76645
     },
     "market": {
      "x": 0.76746,
      "y": 0.17643
     },
     "bar": {
      "x": 0.27714,
      "y": 0.11408
     },
     "den": {
      "x": 0.75565,
      "y": 0.73411
     }
    }
   },
   "desktop": {
    "ship": {
     "x": 0.25984,
     "y": 0.80899,
     "zoom": 0.9095106229990207
    },
    "buttons": {
     "services": {
      "x": 0.36357,
      "y": 0.78525
     },
     "market": {
      "x": 0.8047,
      "y": 0.32124
     },
     "bar": {
      "x": 0.27693,
      "y": 0.32224
     },
     "den": {
      "x": 0.78749,
      "y": 0.70934
     }
    }
   }
  }
 },
 "gatehouse-twelve": {
  "scale": 2.288,
  "rotationDeg": {
   "yaw": 89,
   "pitch": 0,
   "roll": 3
  },
  "placements": {
   "phone": {
    "ship": {
     "x": 0.34464,
     "y": 0.8233,
     "zoom": 1
    },
    "buttons": {
     "services": {
      "x": 0.49805,
      "y": 0.76018
     },
     "bar": {
      "x": 0.63605,
      "y": 0.03159
     },
     "den": {
      "x": 0.7797,
      "y": 0.62041
     }
    }
   },
   "desktop": {
    "ship": {
     "x": 0.32634,
     "y": 0.78339,
     "zoom": 1
    },
    "buttons": {
     "services": {
      "x": 0.50724,
      "y": 0.74145
     },
     "bar": {
      "x": 0.67897,
      "y": 0.20705
     },
     "den": {
      "x": 0.82861,
      "y": 0.63995
     }
    }
   }
  }
 },
 "blackglass": {
  "scale": 1.8875,
  "rotationDeg": {
   "yaw": 71,
   "pitch": 0,
   "roll": 1
  },
  "placements": {
   "phone": {
    "ship": {
     "x": 0.25085,
     "y": 0.88491,
     "zoom": 1
    },
    "buttons": {
     "services": {
      "x": 0.04448,
      "y": 0.41554
     },
     "market": {
      "x": 0.58419,
      "y": 0.60608
     },
     "bar": {
      "x": 0.41285,
      "y": 0.05625
     },
     "den": {
      "x": 0.81085,
      "y": 0.43314
     }
    }
   },
   "desktop": {
    "ship": {
     "x": 0.2301,
     "y": 0.83073,
     "zoom": 0.8619206323253693
    },
    "buttons": {
     "services": {
      "x": 0.02428,
      "y": 0.55472
     },
     "market": {
      "x": 0.65416,
      "y": 0.62436
     },
     "bar": {
      "x": 0.40248,
      "y": 0.15495
     },
     "den": {
      "x": 0.82652,
      "y": 0.85003
     }
    }
   }
  }
 },
 "cinder": {
  "scale": 1.54,
  "rotationDeg": {
   "yaw": 85,
   "pitch": 0,
   "roll": 3
  },
  "placements": {
   "phone": {
    "ship": {
     "x": 0.6288,
     "y": 0.82441,
     "zoom": 1
    },
    "buttons": {
     "services": {
      "x": 0.76839,
      "y": 0.73159
     },
     "market": {
      "x": 0.08448,
      "y": 0.80982
     },
     "bar": {
      "x": 0.28843,
      "y": 0.26861
     },
     "den": {
      "x": 0.50946,
      "y": 0.26848
     }
    }
   },
   "desktop": {
    "ship": {
     "x": 0.64582,
     "y": 0.77348,
     "zoom": 1
    },
    "buttons": {
     "services": {
      "x": 0.78236,
      "y": 0.69412
     },
     "market": {
      "x": 0.04461,
      "y": 0.79171
     },
     "bar": {
      "x": 0.28999,
      "y": 0.35554
     },
     "den": {
      "x": 0.50154,
      "y": 0.41807
     }
    }
   }
  }
 },
 "coppercut-coppercut-quarry": {
  scale: 1.35,
  rotationDeg: { yaw: 80, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .64, y: .805, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .627, y: .79, zoom: 1 }, buttons: {} }
  }
 },
 "keelworks-twinlift-drydock": {
  scale: 1.3,
  rotationDeg: { yaw: -8, pitch: 2, roll: 0 },
  placements: {
   desktop: { ship: { x: .5, y: .83, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .5, y: .79, zoom: 1 }, buttons: {} }
  }
 },
 "torchline-torchline-gasworks": {
  scale: 1.22,
  rotationDeg: { yaw: -42, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .51, y: .735, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .51, y: .79, zoom: 1 }, buttons: {} }
  }
 },
 "sidereal-sidereal-laboratory": {
  scale: 1.18,
  rotationDeg: { yaw: 16, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .5, y: .715, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .5, y: .78, zoom: 1 }, buttons: {} }
  }
 },
 "crownlight-city": {
  scale: 1.24,
  rotationDeg: { yaw: 17, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .46, y: .73, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .46, y: .78, zoom: 1 }, buttons: {} }
  }
 },
 "wardline-wardline-garrison": {
  scale: 1.3,
  rotationDeg: { yaw: -6, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .5, y: .786, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .5, y: .79, zoom: 1 }, buttons: {} }
  }
 },
 "ash-register-vault": {
  scale: 1.24,
  rotationDeg: { yaw: -14, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .5, y: .795, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .5, y: .79, zoom: 1 }, buttons: {} }
  }
 },
 "serein-colony": {
  scale: 1.22,
  rotationDeg: { yaw: 16, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .5, y: .754, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .5, y: .79, zoom: 1 }, buttons: {} }
  }
 },
 "glass-wash-clinic": {
  scale: 1.24,
  rotationDeg: { yaw: -10, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .5, y: .792, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .5, y: .79, zoom: 1 }, buttons: {} }
  }
 },
 "anvil-anvil-assembly-yard": {
  scale: 1.28,
  rotationDeg: { yaw: 16, pitch: 0, roll: 0 },
  placements: {
   desktop: { ship: { x: .5, y: .795, zoom: 1 }, buttons: {} },
   phone: { ship: { x: .5, y: .79, zoom: 1 }, buttons: {} }
  }
 },
 "nacre": {
  "scale": 1.6632,
  "rotationDeg": {
   "yaw": 81,
   "pitch": 0,
   "roll": 3
  },
  "placements": {
   "phone": {
    "ship": {
     "x": 0.26763,
     "y": 0.77657,
     "zoom": 1
    },
    "buttons": {
     "services": {
      "x": 0.38018,
      "y": 0.74212
     },
     "market": {
      "x": 0.12071,
      "y": 0.02471
     },
     "bar": {
      "x": 0.65204,
      "y": 0.4625
     },
     "den": {
      "x": 0.73706,
      "y": 0.77341
     }
    }
   },
   "desktop": {
    "ship": {
     "x": 0.24325,
     "y": 0.72576,
     "zoom": 0.9347047579139812
    },
    "buttons": {
     "services": {
      "x": 0.36568,
      "y": 0.70854
     },
     "market": {
      "x": 0.08987,
      "y": 0.18651
     },
     "bar": {
      "x": 0.64497,
      "y": 0.53716
     },
     "den": {
      "x": 0.29216,
      "y": 0.90058
     }
    }
   }
  }
 },
 "shepherd": {
  "scale": 1.1016,
  "rotationDeg": {
   "yaw": 88,
   "pitch": 0,
   "roll": 0
  },
  "placements": {
   "phone": {
    "ship": {
     "x": 0.30322,
     "y": 0.75198,
     "zoom": 1
    },
    "buttons": {
     "services": {
      "x": 0.03264,
      "y": 0.72042
     },
     "bar": {
      "x": 0.30438,
      "y": 0.10541
     },
     "den": {
      "x": 0.4702,
      "y": 0.5789
     }
    }
   },
   "desktop": {
    "ship": {
     "x": 0.29196,
     "y": 0.7093,
     "zoom": 1
    },
    "buttons": {
     "services": {
      "x": 0.37643,
      "y": 0.72393
     },
     "bar": {
      "x": 0.27913,
      "y": 0.25169
     },
     "den": {
      "x": 0.45587,
      "y": 0.49855
     }
    }
   }
  }
 }
});
