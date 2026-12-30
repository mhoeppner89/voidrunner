"""Fit the MPFB hand to Helix props in millimetres. Run through helix-cast.py."""
import numpy as np


def unit(v):
    return v / np.linalg.norm(v)


def ramp(a, b, x):
    t = np.clip((x-a)/(b-a), 0, 1)
    return t*t*(3-2*t)


def frame(forward, across):
    y = unit(forward)
    z = unit(np.cross(across, y))
    return np.array([np.cross(y, z), y, z])


def hands(base, faces, groups):
    def joint(name):
        return base[list(groups['joint-l-'+name])].mean(0)

    wrist = joint('hand')
    fingers = np.array([[joint(f'finger-{i}-{j}') for j in range(1, 5)]
                        for i in range(1, 6)]) - wrist
    # Local +Y along the middle metacarpal, +Z into the palm.
    axes = frame(fingers[2, 0], fingers[-1, 0]-fingers[1, 0])
    fingers = fingers @ axes.T
    points = (base-wrist) @ axes.T
    mask = (points[:, 1] > -24) & (np.abs(points[:, 0]) < 90) & (np.abs(points[:, 2]) < 80)
    quads = np.array(faces)
    quads = quads[mask[quads].all(1)]
    ids, inv = np.unique(quads.flatten(), return_inverse=True)
    p = points[ids]
    q = inv.reshape(-1, 4)
    src, dst = np.r_[q.ravel(), np.roll(q, 1, axis=1).ravel()], np.r_[np.roll(q, 1, axis=1).ravel(), q.ravel()]
    degree = np.bincount(dst)
    def relax(values, weight, iterations):
        for _ in range(iterations):
            total = np.zeros_like(values)
            np.add.at(total, dst, values[src])
            values += weight*(total / degree[:, None]-values)
        return values

    # Partition by the nearest phalanx, then propagate across the actual
    # surface. This keeps the webbing intact when adjacent fingers separate.
    distance = []
    for chain in fingers:
        d = []
        for a,b in zip(chain, chain[1:]):
            t = ((p-a) @ (b-a)) / np.dot(b-a, b-a)
            d.append(np.linalg.norm(p-a-np.clip(t,0,1)[:,None]*(b-a),axis=1))
        distance.append(np.min(d, axis=0))
    digit = np.argmin(distance,axis=0)
    weights = relax(np.eye(5)[digit], .68, 5)
    thumb = weights[:,0]
    # Nail beds and knuckles are painted on the same vertices as the skin.
    colors = np.zeros(len(p))
    for i,chain in enumerate(fingers):
        a,b = chain[2:]
        across = [1,0,0] if i else [.6,0,.8]
        x,y,z = ((p-b) @ frame(b-a,across).T).T
        nail = (abs(x)<(6 if i==0 else 4.7)) & (y>-13) & (z<-2.3)
        colors[nail & (digit==i)] = 1
        for knuckle in chain[:3]:
            near = np.linalg.norm(p-knuckle,axis=1)<12
            colors[near & (colors==0)] = 2
    # Reorder the last two fingers into contiguous ranges for Handcraft's
    # two motion curves. All grips share the same index and skin data.
    order = np.argsort(digit, kind='stable')
    index = np.argsort(order)[q[:,[0,1,2,0,2,3]]].ravel()
    sizes = np.bincount(digit)
    result = [len(p),len(index),*sizes,*index,*colors[order]]
    x,y,z = p.T
    wrist_ease = ramp(0,66,y)
    neutral = np.stack([x*.936-4*wrist_ease,y,z-8*(1-wrist_ease)],axis=1)
    def pose(palm, targets, across):
        out = np.zeros_like(p)
        for i,(chain,goal) in enumerate(zip(fingers,targets)):
            goal = np.asarray(goal,float)
            skin = palm.copy()
            for j in range(3):
                a,b = chain[j:j+2]
                u,v = goal[j:j+2]
                local = (p-a) @ frame(b-a, [1,0,0] if i else [.6,0,.8]).T
                local[:,1] *= np.linalg.norm(v-u)/np.linalg.norm(b-a)
                mapped = u + local @ frame(v-u,across[i])
                t = (p-a) @ unit((b-a) if not j else b-chain[j-1])
                k = ramp(-26 if j==0 else -8,12 if j==0 else 8,t)
                skin += k[:,None]*(mapped-skin)
            out += weights[:,i,None]*skin
        return relax(out, .37, 2)

    # Each grip is baked once. The thumb has its own opposition plane.
    def free(kind):
        palm = neutral.copy()
        goal = []
        for i,f in enumerate(fingers):
            if i==0:
                goal.append([[-21,32,12],[-37,50,17],[-52,78,22],[-54,98,24]] if kind=='rest'
                            else [[-21,32,12],[-34,50,24],[-40,75,42],[-29,90,54]])
                continue
            start = f[0]*[.936,1,1]-[4,0,0]
            chain = [start]
            angles = {'rest':[7,22,32], 'relax':[16,44,62], 'curl':[35,88,121],
                      'point':[6,13,19] if i==1 else [35,85,124]}[kind]
            for j,length in enumerate(np.linalg.norm(np.diff(f,axis=0),axis=1)):
                a = np.radians(angles[j]+(i-2)*2)
                spread = (i-2)*(.124 if kind=='rest' else .06)
                chain.append(chain[-1]+length*unit([spread,np.cos(a),np.sin(a)]))
            goal.append(chain)
        out = pose(palm,goal,[[.6,0,.8]]+[[1,0,0]]*4)
        if kind=='rest':
            out[:,2] = np.minimum(out[:,2],35-.095*out[:,1])
        return out

    def glass():
        # Wrist and finger centres relative to the glass. The middle
        # finger closes furthest, little finger sits low on the taper.
        origin = [78,-21,-73]
        palm = np.stack([78-.21*y-neutral[:,2],-21+.244*y-.92*x,-73+.902*y],axis=1)
        goal = [[[57,11,-46],[42,22,-49],[16,23,-54],[-5,21,-51]]]
        for i,(height,angles) in enumerate([(29,[17,48,72,93]),(8,[16,51,80,104]),
                                            (-12,[11,43,69,92]),(-29,[3,28,47,69])]):
            a = np.radians(angles)
            r = np.array([56,53,51,49])-i*.64
            goal.append(np.stack([r*np.cos(a),height+np.array([0,2,-1,-5+i]),r*np.sin(a)],axis=1))
        out = pose(palm,goal,[[0,-1,0]]*5)
        r = np.linalg.norm(out[:,[0,2]],axis=1)
        floor = 41+.037*out[:,1]
        out[:,[0,2]] *= np.maximum(1,floor/r)[:,None]
        return out-origin

    def cards():
        # Thumb against the printed faces, index and middle on the backs.
        origin = [26,-45,-73]
        palm = np.stack([26-.22*y-neutral[:,0],-45+.17*y+neutral[:,2],-73+.94*y],axis=1)
        goal = [[[40,-26,-44],[42,-4,-27],[28,15,-14],[12,26,-9]]]
        for i,(x0,h) in enumerate([(29,38),(8,46),(-12,36),(-31,18)]):
            goal.append([[x0,-29-i,17-i*2],[x0+2,-1-i*3,31-i],
                         [x0,h-17,23-i],[x0-4,h,17-i]])
        out = pose(palm,goal,[[0,1,-.5]]+[[-1,0,0]]*4)
        edge = ramp(-10,1,out[:,1])
        limit = np.where(thumb>.5,np.minimum(out[:,2],-1.6),np.maximum(out[:,2],10+.049*out[:,0]))
        out[:,2] += edge*(limit-out[:,2])
        return out-origin

    def tablet():
        # +Z is the screen normal. Four fingers carry the underside while
        # the thumb hooks around the right edge, clear of the brass band.
        origin = [120,87,-35]
        palm = np.stack([120-.37*y-neutral[:,0],87-.87*y,-35+.10*y+neutral[:,2]],axis=1)
        goal = [[[133,59,-23],[143,41,-5],[133,28,21],[112,23,22]]]
        for i,x0 in enumerate([110,88,68,49]):
            goal.append([[x0,5+i*4,-24],[x0-6,-26+i*6,-20],
                         [x0-11,-48+i*7,-18],[x0-17,-67+i*10,-15]])
        out = pose(palm,goal,[[0,-1,.3]]+[[-1,0,0]]*4)
        limit = np.where(abs(out[:,1])<17,24,16)
        edge = (out[:,0]<136) & (abs(out[:,2])<limit)
        wrap = edge & (thumb>.42)
        out[wrap,0] = np.maximum(136,out[wrap,0])
        out[edge & ~wrap,2] = -limit[edge & ~wrap]
        # Bring the pads together around the 16 mm case, with a little
        # more clearance on the front for the illuminated display.
        out[:,2] -= 10.4*ramp(-15,15,out[:,2])*ramp(141,122,out[:,0])
        return out-origin

    def tap():
        # Bake the pointing hand in the same frame and measure the actual
        # pad, so a press lands on the display rather than in the air.
        hand = free('point')
        forward = unit([.76,-.55,-.34])
        out = (hand*[-1,1,1]) @ frame(forward,[.55,.76,0])
        pad = out[digit==1]
        contact = pad[pad[:,2].argmin()]
        out[:,2] = np.maximum(out[:,2],contact[2]+np.where(digit==1,0,9))
        # Right hand is mirrored by the common loader.
        return out*[-1,1,1]

    for hand in [free('rest'),free('relax'),free('curl'),tap(),glass(),cards(),tablet()]:
        result.extend(np.round(hand[order]*100).ravel())
    return np.array(result,dtype='<i2').tobytes()
