# Equipment and two-thumb flight

## Playable in Pass C

Extended Missile Rack and Torpedo Magazine each use one utility slot. The rack adds 2, 3 or 4 rounds per compatible launcher at tiers I, II and III. One swarm canister counts as one round. The magazine adds 1, 2 or 3 torpedoes per tube. In career, pay for extra ammunition in Services. Removing the extension leaves any overflow with the physical launcher. Refit an extension to use it.

Fit one manually activated utility. Tap the icon beside Boost, press U or assign **Activate fitted device** in controller settings. Swapping the part does not reset its timer.

- Emergency Shield Capacitor diverts 1.5 energy per shield point. Common grades restore up to 30, 42 or 54 points, limited by available energy and shield damage. Recovery takes 20 seconds.
- Radar Decoy costs 35 energy and takes 35 seconds to recharge. Break away and hold fire while the beacon continues on your old course. A close pilot can see through the trick. Capital ships ignore it.
- Vector Thrusters use no extra button. With flight assist on, boost through a turn to correct sideways drift. The extra energy draw falls away as your velocity aligns with the nose.
- Proximity Charges occupy a launcher mount. Select PROX and tap the mine icon or press M in combat. A charge arms after a second, once clear of your ship. You can have three live charges. The blast can catch you. Mining controls still take precedence over a selected asteroid.

Career and Arena Run support all six. Custom multiplayer shops carry the magazines and Vector Thrusters. Quick Deathmatch and Team Deathmatch keep their fixed Tier II roles. Slide from Fire into Boost to hold both, then slide back to keep firing without boost.

## Original design notes

The pilot, Astra, Opus and Gemini Carbon discussed these options on 25 December 2026. The notes below include alternatives and future work.

## What should change in a fight

A Hestia pilot can fit more shots for a long sortie or spend a utility slot on a defensive burst. A Thor can specialise as a bomber. An Iris pilot can ambush a convoy, throw a false contact behind a rock and double back. Each choice should be visible to the pilot and readable to an opponent. Keep the existing utility limits. Power, drive, defence and utilities already compete for the same two to six slots.

## Phone controls

- Keep the left thumb on steering. A target loss, hidden ship or change in tracking must never change the meaning of the stick.
- Hold FIRE and slide into the visible Boost key to keep firing while burning. Slide back to FIRE to cut boost. Require deliberate entry about 10–12 CSS pixels inside the visible key. Add hysteresis at the edge. Release, cancel, lost capture, blur and a menu opening must stop both. Keep normal Boost presses. No new double taps or swipes across the floating stick.
- Allow at most one manually triggered special utility per ship across touch, keyboard and controller. It occupies an ordinary utility slot. Show its icon beside Boost only when fitted. Preserve a roughly 50 px target, trim the invisible Boost hit extension when necessary and check both landscape cutouts. Tap to activate. Test a slide from FIRE separately before allowing it to spend a charge. An accidental burn is reversible, a spent cooldown is costly.
- Keep the existing launcher selector and launch key for proximity charges. Pick a distinct icon and code such as PROX so it cannot be confused with asteroid mining. A tap drops one charge aft without a lock, remains on that rack, and can never include mines in a simultaneous or alternating missile volley. Give the player explicit control of mining versus dropping a charge. Never reinterpret a press mid-gesture.
- Preserve tap/hold on the radar and target monitor, the ship menu, weapon group selection and object selection. No combat wheel, mandatory third finger or pause in PvP. Review controller mapping before sharing a tap/hold with wing orders.
- Show a short use example and the actual icon in fitting. Preview the swap if another active device is installed. Briefly highlight a new control on the first launch. Reuse the equipment icon perimeter for cooldown, existing instruments for quantities, and short sounds and cockpit light for feedback. Vibration is optional. Feedback must work without it. Provide English and German wording.
- Add optional affordable one-tap multiplayer fits for interceptor, silent hunter, heavy ordnance and gunslinger roles, with manual editing retained.

## Proposed passes

| Pass | Item | Behaviour and tuning questions |
| --- | --- | --- |
| A | Fire with boost | Trial the slide on its own first. Watch for unwanted activations during long bursts. |
| A | Extended missile and torpedo magazines | Passive, non-stackable. Preserve typed per-mount rounds, per-canister swarm counts and paid refills. Initial proposals were +2/4/6 missiles or +1/2/3 torpedoes per compatible rack. Compare a combined +50/75/100% magazine with dedicated models. Check three-launcher salvo balance and whether one ship-wide reserve is fairer. A swap must never mint ammo. |
| A | Active device and emergency shield capacitor | Start with a deliberate tap converting current weapon energy into shields. A brief cyan hull arc tells both pilots what happened. Compare an automatic one-shot safety net at shield collapse if the manual version is too demanding. |
| B | Vector thrusters | Prototype alongside A. Try a hard turn with Boost to pivot while carrying momentum. Centre the stick and burn to arrest the skid and accelerate on the new heading. Charge extra energy and heat. Compare Opus's sustained lateral counterthrust idea. Preserve unassisted drift and manual override. Avoid a sudden switch to strafing on lock. |
| B | Afterburner reserve | A few seconds of auxiliary boost before draining the main capacitor, recharged off boost. Use a segment of the existing energy gauge. Consider a short launch kick from low speed. Check overlap with capacitors. |
| B | Signature dampener | Reduce passive signature while dark, starting at 15/25/35%. Firing, pulsing or burning should still betray the ship. Indicate exposure on the radar rim. |
| C | Electronic jammer | Short, deliberate interruption of hostile locks. Try 5 seconds with about 25 seconds of recovery, a conspicuous emission and loss of own missile lock. Signal interference on the attacker's lock chevrons. Keep close-range counterplay. |
| C | Advanced decoys | A manual lure creates a brief false contact and spoofs incoming guidance. Keep the current automatic flares as a low-attention alternative. A lone missile can bait those flares, while manual timing lets a pilot save a charge for the salvo. |
| C | Proximity charges | Use a launcher hardpoint. Arm after about a second, warn with the Wardline lamp and a chirp, allow pilots to shoot them down. Start with three live per pilot and a short lifetime. Decide friendly and self damage. |
| C | Weapon overcharger | Temporary fire-rate and impact surge at a high capacitor cost. Give an audible and amber warning before vent lockout. Compare a passive charged first volley after a firing break. |
| D | Rapid reload | Faster launcher cycles at a cost in energy or capacity. Test separately from magazines before allowing both on one hull. |
| D | Shield regulator | Shorter recovery delay in exchange for less capacity or more drain. Compare the existing generator and test chip damage. |
| D | Targeting processor | Improve missile acquisition and brief lock retention only. Keep the role distinct from gun Fire Control and steering via the Combat Flight Computer. |
| D | Quick fits | Between lives, show the cost, replacements and role for each hull. Let players decline or adjust the fit. |

## Other ideas to keep

- Passive sensors for dark contacts, a pulse direction/range analyser and shielded cargo for smugglers.
- Retro thrusters for braking and reverse, reactive armour against individual heavy impacts.
- Prospecting scanner, refinery, salvage and recon drones, field repair kits using spare parts and a fleet sensor link.
- Rare rewards from side stories, capital salvage and special loot. Ghost Drive masks a brief burn. Blackout Generator disrupts all nearby electronics, including allies. Last Stand Reactor increases output at low hull. Reclaimer returns some absorbed damage to the capacitor. Twin-Link synchronises compatible launchers. Phase-Lock extrapolates the last observed track through brief cover without reading hidden positions. Check overlap with existing salvo modes and sensor memory.

## Acceptance checks

Test landscape iPhone 11 and Pixel 8a, with and without browser chrome, both cutout sides, desktop and controller. Check that pilots can steer, fire and burn together, cancel easily and see a cooldown under their thumb. Try a multiple-rack bomber, a single-rack fighter, asteroid selection, mining, salvage, stealth, an Arena checkpoint and an extraction escape. Compare opponents with and without Target tracking and Fire Control. Check ammo on refit, hull change, save/load, repair, death and respawn.

Use the same host-authoritative ammo, triggers, emissions, cooldowns and damage for all input devices. Send a one-shot edge for an activation, a held state only if needed. Predict movement through the shared fixed-step flight code. Budget transient objects, particle counts, scene time and network traffic. Check underdog scores, costs and loot. Give rivals a visible cue and time to react to every new effect.
