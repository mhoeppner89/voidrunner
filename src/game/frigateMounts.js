// Surface seats and conservative 5-degree hull clearance, fitted to the rebuilt patrol frigate.
export const FRIGATE_MOUNTS = [
  {
    "size": "M",
    "pedestal": 0,
    "hullHalfLength": 18,
    "position": [
      -0.5563741053608223,
      -0.12022727106897722,
      -0.6397327054803407
    ],
    "axis": 0,
    "side": -1,
    "forwardCone": 0,
    "kind": "battery",
    "label": "MAIN BATTERY",
    "normal": [
      -0.8310254812240601,
      0.5541472434997559,
      -0.04814191162586212
    ]
  },
  {
    "size": "M",
    "pedestal": 0,
    "hullHalfLength": 18,
    "position": [
      -0.7020590334605611,
      0,
      0.3503100020997391
    ],
    "axis": 0,
    "side": -1,
    "forwardCone": 0,
    "kind": "battery",
    "label": "MAIN BATTERY"
  },
  {
    "size": "M",
    "pedestal": 0,
    "hullHalfLength": 18,
    "position": [
      0.5566722749709064,
      -0.12022727106897722,
      -0.6397327054803407
    ],
    "axis": 0,
    "side": 1,
    "forwardCone": 0,
    "kind": "battery",
    "label": "MAIN BATTERY",
    "normal": [
      0.8310254812240601,
      0.5541472434997559,
      -0.04814191162586212
    ]
  },
  {
    "size": "M",
    "pedestal": 0,
    "hullHalfLength": 18,
    "position": [
      0.7037502905931692,
      0,
      0.3503100020997391
    ],
    "axis": 0,
    "side": 1,
    "forwardCone": 0,
    "kind": "battery",
    "label": "MAIN BATTERY"
  },
  {
    "size": "S",
    "pedestal": 0,
    "hullHalfLength": 22,
    "position": [
      0,
      0.12976757034274583,
      -0.6505757037045367
    ],
    "axis": 1,
    "side": 1,
    "forwardCone": 0,
    "kind": "pdc",
    "label": "PDC",
    "rearBias": true
  },
  {
    "size": "S",
    "pedestal": 0,
    "hullHalfLength": 22,
    "position": [
      0,
      0.25618861853174085,
      0.5504871702912215
    ],
    "axis": 1,
    "side": 1,
    "forwardCone": 0,
    "kind": "pdc",
    "label": "PDC",
    "rearBias": true
  },
  {
    "size": "S",
    "pedestal": 0,
    "hullHalfLength": 22,
    "position": [
      0,
      -0.9671978937762185,
      -0.5504871702912215
    ],
    "axis": 1,
    "side": -1,
    "forwardCone": 0,
    "kind": "pdc",
    "label": "PDC",
    "rearBias": true
  },
  {
    "size": "S",
    "pedestal": 0,
    "hullHalfLength": 22,
    "position": [
      0,
      -0.8908400871025486,
      0.45039856930133826
    ],
    "axis": 1,
    "side": -1,
    "forwardCone": 0,
    "kind": "pdc",
    "label": "PDC",
    "rearBias": true
  }
];

// Visible systems use the same centers and envelopes as projectile hits.
const system=(world,axis,side,label,hull,radius,kind)=>({position:world.map((v,i)=>v/[37.46,44.92,112.9][i]),axis,side,label,hull,radius,kind});
FRIGATE_MOUNTS.push(
 Object.assign(system([0,-10.099375,112.7175],2,1,'CENTER ENGINE',160,10.1,'engine'),{hitShape:'cylinder',hitRadius:10.1,hitHalfLength:9.57,hitCenterOffset:[0,0,-9.57]}),
 system([0,5.8,6],1,1,'UPPER SHIELD GENERATOR',95,7.5,'generator'),
 system([0,-41.1,0],1,-1,'LOWER SHIELD GENERATOR',95,7.5,'generator'),
 Object.assign(system([0,-2.35,-28],1,1,'TORPEDO LAUNCHER',90,8.2,'torpedo'),{hitOffset:1.1,hitHalfExtents:[6.2,1.6,8.2]}),
 Object.assign(system([-24.506875,-18.574375,112.7175],2,1,'PORT ENGINE',160,10.45,'engine'),{hitShape:'cylinder',hitRadius:10.45,hitHalfLength:9.57,hitCenterOffset:[0,0,-9.57]}),
 Object.assign(system([24.506875,-18.574375,112.7175],2,1,'STARBOARD ENGINE',160,10.45,'engine'),{hitShape:'cylinder',hitRadius:10.45,hitHalfLength:9.57,hitCenterOffset:[0,0,-9.57]})
);
export const FRIGATE_ENGINE_MOUNTS=[13,8,12]; // Matches the GLB exhaust order.
export const FRIGATE_TORPEDO_MOUNTS=FRIGATE_MOUNTS.flatMap((m,i)=>m.kind==='torpedo'?[i]:[]);
export const FRIGATE_TORPEDO_LAYOUT=Object.freeze({width:12,depth:16,capHeight:2.25,rimHeight:2.65,cellX:2.65,cellZ:4.1,cellOuter:1.8,cellInner:1.4,muzzleHeight:3.9});
for(const mount of FRIGATE_MOUNTS)if(mount.kind==='pdc')mount.rearBias=true;
