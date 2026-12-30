import {Euler, Quaternion, Vector3} from 'three';

// Solo recovery holds for six seconds after breakup. The server owns match respawns.
const CUT = .09, BREAK = .62;
export const PILOT_LOSS_SECONDS = BREAK + 6;
const smooth = t => t*t*(3-2*t);
const unit = t => Math.max(0, Math.min(1,t));
// Rear quarters, above and below, then forward if the tail is against a wall.
const ANGLES = [[1,-1,0],[-1,-1,0],[0,-1,0],[0,1,0],[1,-1,Math.PI],[-1,-1,Math.PI]];

// Only request the selected hull after the pilot commits to flying it.
// Some large player models skip the speculative traffic preload.
export function preparePilotExterior(session, variant) {
    const {renderer,save} = session;
    if (!save.settings.reducedDamageEffects && !renderer.motionPreference?.matches)
        renderer.ensureGlbShipModel?.(variant,true);
}

// Only the local death shot needs collision work. Sweep the actual path,
// including the ship's inherited velocity, across thin decks between frames.
export class PilotDebris {
    constructor(session) {
        this.session=session;
        this.end=new Vector3();
        this.next=new Vector3();
        this.inverse=new Quaternion();
    }

    hit(from,to) {
        const s=this.session;
        let t=s.firstObstacleHit(from,to,'player');
        if(s.driftBay)t=s.driftBay.trace(from,to,t??Infinity);
        for(const h of s.ships){
            if(!h.capitalClass || h.hull<=0)continue;
            const contact=s.shipSurfaceHit(h,from,to);
            if(contact!==undefined && (t===undefined || contact<t))t=contact;
        }
        return Number.isFinite(t)?t:undefined;
    }

    sweep(from,to,radius) {
        const distance=from.distanceTo(to);
        if(distance<1e-8)return false;
        this.end.subVectors(to,from).multiplyScalar(1+radius/distance).add(from);
        const t=this.hit(from,this.end);
        if(t===undefined)return false;
        to.lerpVectors(from,this.end,Math.max(0,t-radius/(distance+radius)));
        return true;
    }

    advance(root,velocity,dt) {
        this.next.copy(root.position).addScaledVector(velocity,dt);
        if(this.session && this.sweep(root.position,this.next,.35))velocity.setScalar(0);
        root.position.copy(this.next);
        this.inverse.copy(root.quaternion).invert();
    }

    // Fractured sections live in rotated model space. The small instanced
    // plates use an unrotated root. A landed piece stays put in world space
    // even while its siblings and their common parent keep drifting.
    place(root,part,local,radius,age) {
        const last=part.lastWorld??=root.position.clone();
        if(part.landedAt===undefined){
            this.next.copy(local).multiply(root.scale).applyQuaternion(root.quaternion).add(root.position);
            if(this.session && this.sweep(last,this.next,radius))part.landedAt=age;
            last.copy(this.next);
        }
        if(part.landedAt!==undefined)local.copy(last).sub(root.position).applyQuaternion(this.inverse).divide(root.scale);
        return part.landedAt??age;
    }
}

export class PilotLoss {
    constructor(ship, hull, half, online, time) {
        this.ship = {...ship, crippled:true, hull:0, maxHull:1, position:[...ship.position], rotation:[...ship.rotation], velocity:[...ship.velocity]};
        this.hull = hull;
        hull.userData.damageCrippled = false;
        this.age = 0;
        this.online = online;
        this.start = time;
        this.origin = new Vector3().fromArray(ship.position);
        this.velocity = new Vector3().fromArray(ship.velocity);
        this.rotation = new Quaternion().fromArray(ship.rotation);
        this.radius = Math.max(...half);
        this.scale = Math.max(1.25, Math.min(3.2, this.radius / 5));
        this.orbit = new Euler(0,0,0,'YXZ');
        this.turn = new Quaternion();
        this.offset = new Vector3();
        this.eye = new Vector3();
        this.centre = this.origin.clone();
    }

    aim(index, pull, coast) {
        const [side,vertical,base] = ANGLES[index];
        const sweep = .45 + smooth(pull) * .4 + .31 * coast + .36 * this.settle;
        this.orbit.set(vertical * (.44 + .16 * pull),base + side * sweep,0);
        this.turn.setFromEuler(this.orbit).premultiply(this.rotation);
        this.offset.set(0,0,1).applyQuaternion(this.turn);
    }

    clearance(session, distance) {
        this.eye.copy(this.centre).addScaledVector(this.offset,distance);
        const t = session.firstObstacleHit(this.centre,this.eye,'player');
        return t === undefined ? distance : Math.max(0,distance*t-.4);
    }

    place(view, session, age) {
        const pull = unit((age-CUT)/.56);
        const coast = unit((age-BREAK)/1.45);
        this.settle = this.remnant ? smooth(unit((age-BREAK-1.45)/4.55)) : 0;
        const distance = this.radius * (1.28 + 1.04 * (1-(1-pull)**3) + (this.remnant ? 1.65 : 2.26) * (1-(1-coast)**2) - 1.95 * this.settle);
        // Shorten the boom first. Change sides only if it would enter the hull.
        // On the first frame test beyond the starting point to allow for pullback.
        this.aim(this.angle ?? 0,pull,coast);
        let room = this.clearance(session,this.angle === undefined ? 3*this.radius : distance);
        if (room < (this.angle === undefined ? 3 : 1.2)*this.radius) {
            for (let i=0; i<ANGLES.length; i++) {
                if (i === (this.angle ?? 0)) continue;
                this.aim(i,pull,coast);
                const candidate = this.clearance(session,3*this.radius);
                if (candidate > room) {
                    room = candidate;
                    this.angle = i;
                    if (room >= 3*this.radius) break;
                }
            }
            this.aim(this.angle ?? 0,pull,coast);
        }
        this.angle ??= 0;
        view.camera.quaternion.copy(this.turn);
        view.camera.position.copy(this.centre).addScaledVector(this.offset,Math.min(distance,room));
        view.skyRoot.position.copy(view.camera.position);
    }

    updateHull(view, session, dt) {
        // Network snapshots arrive less often than we draw the ship.
        const age = this.age = this.online ? this.age + dt : view.skyTime - this.start;
        if (age < CUT) return;
        const {ship,hull} = this;
        if (hull) {
            this.debris??=new PilotDebris(session);
            // Fly with the real drift until fracture. In a match the server
            // has already removed the victim, so coast from the final packet.
            if (!this.stopped) {
                if (this.online) this.eye.copy(this.origin).addScaledVector(this.velocity,age);
                else this.eye.copy(view.camera.position);
                // Keep the visual wreck on this side of the impact surface.
                // The simulation's drone recall and recovery positions stay untouched.
                if (this.debris.sweep(this.centre,this.eye,this.radius)) {
                    this.centre.copy(this.eye);
                    this.stopped = true;
                    ship.velocity = [0,0,0];
                } else {
                    this.centre.copy(this.eye);
                    if (!this.online) ship.velocity = session.save.player.velocity;
                }
            }
            hull.position.copy(this.centre);
            hull.quaternion.copy(this.rotation);
            hull.rotateZ(.18 * age);
            hull.rotateX(-.11 * age);
            this.centre.toArray(ship.position);
            hull.quaternion.toArray(ship.rotation);
            if (!this.outside) {
                this.outside = true;
                view.shell?.classList.add('pilot-loss');
                view.setCockpitVisible(false);
                view.scene.add(hull);
            }
        }
    }

    draw(view, session) {
        if (!this.outside) return;
        const {ship,hull,age} = this;
        if (hull && age >= BREAK) {
            const blast = view.spawnExplosion(ship.position,false,this.scale,ship.velocity,{
                variant:'chain',rotation:ship.rotation,length:this.radius
            });
            this.anchor = view.spawnShipWreck(ship,ship.variant,this.scale,[],hull,this.debris);
            blast.followObject = this.anchor;
            if (!this.online) {
                // Keep the tumbling pieces together in the shot without changing
                // the inherited flight velocity or the shared multiplayer wreck.
                for (const piece of this.anchor.userData.wreckSections ?? []) {
                    piece.velocity.multiplyScalar(.32);
                    piece.spinRate *= .42;
                    if (!this.remnant || piece.mass > this.remnant.mass) this.remnant = piece;
                }
            }
            this.releaseHull(view);
            session.audio.play('explosion',1.6);
        }
        if (this.anchor) {
            this.centre.copy(this.anchor.position);
            // Follow the largest surviving hull section as the fireball clears.
            if (this.remnant) {
                const focus = smooth(unit((age-BREAK-1.6)/3.7));
                this.remnant.group.getWorldPosition(this.eye);
                this.centre.lerp(this.eye,focus);
            }
        }
        this.place(view,session,age);
    }

    releaseHull(view) {
        this.hull.removeFromParent();
        view.disposeGlbShip(this.hull);
        this.hull = undefined;
    }

    dispose(view) {
        if(this.debris)this.debris.session=undefined;
        if (this.hull) this.releaseHull(view);
        if (this.outside) {
            view.shell?.classList.remove('pilot-loss');
            view.shell?.removeAttribute('data-relaunch');
            view.setCockpitVisible(true);
        }
    }
}
