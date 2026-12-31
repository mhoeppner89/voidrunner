import { clamp } from './random.js';
import { FLIGHT_CONTROLLER_BINDINGS, normalizeControllerBindings } from './controllerBindings.js';
import { connectedGamepad, padAxis, padButton, padNeutral } from './gamepad.js';

const HOLD_ACTIONS = new Set(['fire', 'afterburner', 'utility']);
const TILT_DEADZONE = 2.5;
const TILT_FULL_RANGE = 15;
const wrapAngle = (value) => {
    while (value > 180)
        value -= 360;
    while (value < -180)
        value += 360;
    return value;
};
const normalizeScreenAngle = (value) => {
    const angle = Number(value);
    return Number.isFinite(angle) ? wrapAngle(angle) : 0;
};
const rotateTiltFrame = (beta, gamma, deltaAngle) => {
    const radians = (deltaAngle * Math.PI) / 180;
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    return {
        beta: beta * cos + gamma * sin,
        gamma: -beta * sin + gamma * cos,
    };
};

export class InputManager {
    root;
    keys = new Set();
    pressed = new Set();
    touchHeld = new Set();
    touchEdges = new Set();
    joystickX = 0;
    joystickY = 0;
    joystickKnob;
    throttleSet;
    activeThrottlePointer;
    touchBindings = [];
    gamepadButtons = new Map();
    gamepadConnected = false;
    gamepadActive = false;
    gamepadBlocked = false;
    gamepadNeedsNeutral = false;
    gamepadDeadzone = 0.13;
    gamepadSensitivity = 1;
    gamepadBindings = FLIGHT_CONTROLLER_BINDINGS;
    vibrationEnabled = true;
    gamepadIndex;
    gamepadId;
    tiltSupported = false;
    tiltEnabled = false;
    tiltSeen = false;
    tiltCalibrated = false;
    tiltBeta = 0;
    tiltGamma = 0;
    tiltFrameAngle = 0;
    tiltNeutralBeta = 0;
    tiltNeutralGamma = 0;
    tiltNeutralAngle = 0;
    tiltSensitivity = 1.35;
    tiltInvertPitch = false;
    tiltInvertYaw = false;
    tiltSampleWaiters = new Set();
    constructor(root) {
        this.root = root;
        window.addEventListener('keydown', this.onKeyDown, { passive: false });
        window.addEventListener('keyup', this.onKeyUp);
        window.addEventListener('blur', this.onBlur);
        root.addEventListener?.('pointerdown', this.onPointerInput, { passive: true });
        this.bindTouchControls();
        this.bindTilt();
    }
    dispose() {
        this.flightBack?.destroy();
        this.flightBack = undefined;
        window.removeEventListener('keydown', this.onKeyDown);
        window.removeEventListener('keyup', this.onKeyUp);
        window.removeEventListener('blur', this.onBlur);
        this.root.removeEventListener?.('pointerdown', this.onPointerInput);
        window.removeEventListener('deviceorientation', this.onDeviceOrientation);
        for (const [target, type, listener, options] of this.touchBindings)
            target.removeEventListener(type, listener, options);
        this.touchBindings.length = 0;
        this.resolveTiltSampleWaiters(false);
        this.onBlur();
    }
    onPointerInput = () => { this.gamepadActive = false; };
    onKeyDown = (event) => {
        this.gamepadActive = false;
        const code = event.code;
        if (!this.keys.has(code))
            this.pressed.add(code);
        this.keys.add(code);
        if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Tab'].includes(code)) {
            event.preventDefault();
        }
    };
    onKeyUp = (event) => {
        this.keys.delete(event.code);
    };
    onBlur = () => {
        this.haptics?.stop();
        this.gamepadNeedsNeutral = true;
        this.gamepadButtons.clear();
        this.cancelStick?.();
        this.cancelTargetHold?.();
        this.cancelFireSlide?.();
        this.cancelledTap=undefined;
        this.keys.clear();
        this.pressed.clear();
        this.touchHeld.clear();
        this.touchFire = this.touchSteering = false;
        this.touchEdges.clear();
        this.throttleSet = undefined;
        this.activeThrottlePointer = undefined;
        this.joystickX = 0;
        this.joystickY = 0;
        if (this.joystickKnob) {
            this.joystickKnob.style.left = '50%';
            this.joystickKnob.style.top = '50%';
        }
    };
    // ---- tilt (device orientation) steering ----
    bindTilt() {
        this.tiltSupported = typeof DeviceOrientationEvent !== 'undefined';
        if (this.tiltSupported)
            window.addEventListener('deviceorientation', this.onDeviceOrientation, { passive: true });
    }
    // Current screen orientation in degrees (0 = portrait, ±90 = landscape).
    // The deviceorientation event always reports tilt in the DEVICE frame
    // (portrait axes), so the screen frame — the frame the player actually
    // steers in — is a rotation of (beta, gamma) by this angle.
    screenOrientationAngle() {
        return normalizeScreenAngle(globalThis.screen?.orientation?.angle ?? globalThis.window?.orientation ?? 0);
    }
    rebaseTiltFrame(angle) {
        const nextAngle = normalizeScreenAngle(angle);
        const delta = wrapAngle(nextAngle - this.tiltFrameAngle);
        if (Math.abs(delta) > 0.001) {
            const current = rotateTiltFrame(this.tiltBeta, this.tiltGamma, delta);
            this.tiltBeta = current.beta;
            this.tiltGamma = current.gamma;
            const neutral = rotateTiltFrame(this.tiltNeutralBeta, this.tiltNeutralGamma, delta);
            this.tiltNeutralBeta = neutral.beta;
            this.tiltNeutralGamma = neutral.gamma;
        }
        this.tiltFrameAngle = nextAngle;
        this.tiltNeutralAngle = nextAngle;
    }
    onDeviceOrientation = (event) => {
        const rawBeta = Number(event.beta);
        const rawGamma = Number(event.gamma);
        if (!Number.isFinite(rawBeta) || !Number.isFinite(rawGamma))
            return;
        const firstSample = !this.tiltSeen;
        // Rotate the device-frame tilt into the screen frame so steering feels
        // identical in portrait, landscape-primary and landscape-secondary.
        // Without this, holding the phone sideways (the game locks landscape)
        // swaps the pitch/yaw axes: rolling steers the nose and tilting the
        // phone forward steers the wheel.
        const angle = this.screenOrientationAngle();
        this.rebaseTiltFrame(angle);
        const radians = (angle * Math.PI) / 180;
        const cos = Math.cos(radians);
        const sin = Math.sin(radians);
        const beta = rawBeta * cos + rawGamma * sin;
        const gamma = -rawBeta * sin + rawGamma * cos;
        // Do not ease from the constructor's zeroes into the first physical
        // reading. That produced a large false steering delta against a saved
        // neutral for several frames whenever a flight started or resumed.
        if (firstSample) {
            this.tiltBeta = beta;
            this.tiltGamma = gamma;
        }
        else {
            this.tiltBeta += (beta - this.tiltBeta) * 0.35;
            this.tiltGamma += (gamma - this.tiltGamma) * 0.35;
        }
        this.tiltSeen = true;
        this.resolveTiltSampleWaiters(true);
    };
    resolveTiltSampleWaiters(seen) {
        if (!this.tiltSampleWaiters.size) return;
        for (const resolve of this.tiltSampleWaiters)
            resolve(seen);
        this.tiltSampleWaiters.clear();
    }
    waitForTiltSample(timeoutMs = 1800) {
        if (this.tiltSeen)
            return Promise.resolve(true);
        if (!this.tiltSupported || !this.tiltEnabled)
            return Promise.resolve(false);
        return new Promise((resolve) => {
            const finish = (seen) => {
                clearTimeout(timeoutId);
                this.tiltSampleWaiters.delete(finish);
                resolve(seen);
            };
            const timeoutId = setTimeout(() => finish(false), timeoutMs);
            this.tiltSampleWaiters.add(finish);
        });
    }
    // alreadyGranted: the player granted gyroscope permission from the title
    // screen this session, so skip the (user-gesture-gated) re-request — the
    // permission call would otherwise fail outside a tap, e.g. at session start.
    async enableTilt(alreadyGranted = false) {
        if (!this.tiltSupported) {
            this.tiltEnabled = false;
            return false;
        }
        const request = DeviceOrientationEvent.requestPermission;
        if (typeof request === 'function' && !alreadyGranted) {
            try {
                const state = await request.call(DeviceOrientationEvent);
                if (state !== 'granted') {
                    this.tiltEnabled = false;
                    return false;
                }
            }
            catch {
                this.tiltEnabled = false;
                return false;
            }
        }
        this.tiltEnabled = true;
        return true;
    }
    disableTilt() {
        // Stops tilt from driving the ship without losing the stored neutral
        // and calibration, so re-enabling later is instant (no re-setup).
        this.tiltEnabled = false;
    }
    calibrateTilt() {
        // Permission may resolve before the browser delivers its first sensor
        // event. Capturing at that point would store {0, 0} as neutral and make
        // the ship lurch as soon as the real reading arrives.
        if (!this.tiltSeen)
            return undefined;
        this.rebaseTiltFrame(this.screenOrientationAngle());
        this.tiltNeutralBeta = this.tiltBeta;
        this.tiltNeutralGamma = this.tiltGamma;
        this.tiltNeutralAngle = this.tiltFrameAngle;
        this.tiltCalibrated = true;
        return { beta: this.tiltNeutralBeta, gamma: this.tiltNeutralGamma, angle: this.tiltNeutralAngle };
    }
    configureTilt(settings = {}) {
        if (settings.tiltSensitivity !== undefined)
            this.tiltSensitivity = Number(settings.tiltSensitivity);
        if (settings.tiltInvertPitch !== undefined)
            this.tiltInvertPitch = Boolean(settings.tiltInvertPitch);
        if (settings.tiltInvertYaw !== undefined)
            this.tiltInvertYaw = Boolean(settings.tiltInvertYaw);
        this.tiltFrameAngle = this.screenOrientationAngle();
        if (settings.tiltNeutral) {
            const beta = Number(settings.tiltNeutral.beta ?? 0);
            const gamma = Number(settings.tiltNeutral.gamma ?? 0);
            if (Number.isFinite(beta) && Number.isFinite(gamma)) {
                this.tiltNeutralBeta = beta;
                this.tiltNeutralGamma = gamma;
                const savedAngle = Number(settings.tiltNeutral.angle);
                this.tiltNeutralAngle = Number.isFinite(savedAngle) ? normalizeScreenAngle(savedAngle) : this.tiltFrameAngle;
                this.tiltFrameAngle = this.tiltNeutralAngle;
                this.tiltCalibrated = true;
                this.rebaseTiltFrame(this.screenOrientationAngle());
            }
        }
    }
    tiltSteering() {
        // Roll (gamma) steers yaw like a wheel, pitch (beta) steers the nose.
        // Beta/gamma are already screen-frame (see onDeviceOrientation), so the
        // wheel and nose stay on the physical axes the player perceives.
        const curve = (value) => {
            const magnitude = Math.abs(value);
            if (magnitude < TILT_DEADZONE)
                return 0;
            const t = clamp((magnitude - TILT_DEADZONE) / TILT_FULL_RANGE, 0, 1);
            return Math.sign(value) * t * this.tiltSensitivity;
        };
        const betaDelta = wrapAngle(this.tiltBeta - this.tiltNeutralBeta);
        const gammaDelta = wrapAngle(this.tiltGamma - this.tiltNeutralGamma);
        if (!Number.isFinite(betaDelta) || !Number.isFinite(gammaDelta))
            return undefined;
        // Keep the 0.4.5a default mapping: raw device tilt is inverted, while
        // the settings checkboxes remain opt-in overrides of that base mapping.
        let pitch = -curve(betaDelta);
        let yaw = -curve(gammaDelta);
        if (this.tiltInvertPitch)
            pitch = -pitch;
        if (this.tiltInvertYaw)
            yaw = -yaw;
        return { pitch: clamp(pitch, -1, 1), yaw: clamp(yaw, -1, 1) };
    }
    get tiltActive() {
        return this.tiltSupported && this.tiltEnabled && this.tiltSeen && this.tiltCalibrated;
    }
    addTouchListener(target, type, listener, options) {
        target.addEventListener(type, listener, options);
        this.touchBindings.push([target, type, listener, options]);
    }
    bindTouchControls() {
        const stick = this.root.querySelector('[data-touch-stick]');
        const throttle = this.root.querySelector('[data-touch-throttle]');
        // WebKit can start its text loupe on a held finger even when the
        // pointerdown was handled. All flight controls use Pointer Events.
        const preventNativeHold = event => {
            if (event.cancelable !== false) event.preventDefault();
        };
        for (const pad of [stick, throttle, this.root.querySelector('.touch-right')]) {
            if (!pad) continue;
            this.addTouchListener(pad, 'touchstart', preventNativeHold, { passive: false });
            this.addTouchListener(pad, 'selectstart', preventNativeHold);
            this.addTouchListener(pad, 'contextmenu', preventNativeHold);
        }
        // Layout can be dirty after every HUD update. Measure the pads on
        // contact, then only remeasure if the viewport changes mid-drag.
        let throttleRect, stickRect;
        const invalidatePads = () => { throttleRect = stickRect = undefined; };
        this.addTouchListener(window, 'resize', invalidatePads);
        if (window.visualViewport) this.addTouchListener(window.visualViewport, 'resize', invalidatePads);
        if (throttle) {
            // Capture on the glove. A touch alone never moves the throttle.
            // Lock the first deliberate axis until release, even over FIRE.
            let startX, startY, started, axis, value, lastY;
            const update = event => {
                if (event.pointerId !== this.activeThrottlePointer) return;
                const x = event.clientX, y = event.clientY;
                const dx = Math.abs(x - startX), dy = Math.abs(y - startY);
                if (!axis) {
                    if (Math.max(dx, dy) < 6) return;
                    if (dx > dy * 1.5) axis = 'flick';
                    else if (dy >= dx) axis = 'thrust';
                    else return;
                }
                if (axis === 'flick') {
                    if (dx >= 20 && dx > dy * 1.5 && event.timeStamp - started <= 300) {
                        axis = 'done';
                        if (throttle.dataset.coast === 'ready' && !this.touchEdges.has('coast')) {
                            this.throttleSet = undefined;
                            this.touchEdges.add('coast');
                            if (this.vibrationEnabled) navigator.vibrate?.(16);
                        }
                    }
                    return;
                }
                if (axis !== 'thrust' || y === lastY) return;
                const rect = throttleRect ??= throttle.getBoundingClientRect();
                // Full braking from the centre of a phone pad should finish
                // above the Home strip. Retain the longer throw on tablets.
                if (!rect.height) return;
                const travel = clamp(rect.height * .5, 32, 70);
                // Rebase at each sample so reversing at a stop responds immediately.
                const next = clamp(value + (lastY - y) / travel, 0, 1);
                lastY = y;
                if (next !== value && (next === 0 || next === 1) && this.vibrationEnabled)
                    navigator.vibrate?.(8);
                this.throttleSet = value = next;
            };
            this.addTouchListener(throttle, 'pointerdown', event => {
                if (this.activeThrottlePointer !== undefined) return;
                throttleRect = throttle.getBoundingClientRect();
                startX = event.clientX;
                startY = lastY = event.clientY;
                started = event.timeStamp;
                value = this.throttleSet ?? this.readThrottle?.() ?? 0;
                axis = undefined;
                this.activeThrottlePointer = event.pointerId;
                throttle.setPointerCapture(event.pointerId);
            });
            this.addTouchListener(throttle, 'pointermove', update);
            const release = event => {
                if (event.pointerId !== this.activeThrottlePointer) return;
                // A very quick swipe can arrive without a pointermove.
                if (event.type === 'pointerup') {
                    update(event);
                    if(!axis)this.onPadTap?.('throttle');
                }
                this.activeThrottlePointer = undefined;
            };
            this.addTouchListener(throttle, 'pointerup', release);
            this.addTouchListener(throttle, 'pointercancel', release);
            this.addTouchListener(throttle, 'lostpointercapture', release);
        }
        const boost=this.root.querySelector('.touch-boost-right');
        this.root.querySelectorAll('[data-touch-action]').forEach((button) => {
            // Commit a target tap on release so a hold never cycles first.
            let targetPointer, targetTimer;
            const cancelTarget = () => {
                clearTimeout(targetTimer);
                targetTimer=targetPointer=undefined;
                button.classList.remove('target-hold','is-active');
            };
            if(button.dataset.touchAction==='targetNext'){
                this.cancelTargetHold=cancelTarget;
                this.addTouchListener(button,'lostpointercapture',event=>{
                    if(event.pointerId===targetPointer)cancelTarget();
                });
            }
            // Only a gesture that began on FIRE can slide into boost.
            // Measure once at contact, ignoring the larger invisible hit
            // area. A separate finger can still hold the real boost key.
            let firePointer, boostBox;
            if(button.dataset.touchAction==='fire'){
                this.cancelFireSlide=()=>{
                    this.slideBoost=false;
                    firePointer=boostBox=undefined;
                    delete button._activeTouchAction;
                    button.classList.remove('is-active');
                };
                this.addTouchListener(button,'pointermove',event=>{
                    if(event.pointerId!==firePointer || !boostBox || !this.touchHeld.has('fire'))return;
                    const {left,right,top,bottom}=boostBox, margin=this.slideBoost?-3:10;
                    this.slideBoost=event.clientX>=left+margin && event.clientX<=right-margin &&
                        event.clientY>=top+margin && event.clientY<=bottom-margin;
                });
            }
            const press = (event) => {
                if(firePointer!==undefined)return;
                if(event.target?.closest?.('#capital-subtarget')||targetPointer!==undefined)return;
                event.preventDefault();
                const action = button.dataset.touchAction;
                if (!action)
                    return;
                this.cancelledTap=undefined;
                button._activeTouchAction = action;
                button.setPointerCapture(event.pointerId);
                button.classList.add('is-active');
                // A quick tap can end before the next paint. Keep only the
                // switch lamp on briefly, never the launch command.
                if (action==='missile') {
                    clearTimeout(button._missileLampTimer);
                    button.classList.add('is-tapped');
                    button._missileLampTimer=setTimeout(()=>button.classList.remove('is-tapped'),115);
                }
                if (action==='targetNext') {
                    targetPointer=event.pointerId;
                    button.classList.add('target-hold');
                    targetTimer=setTimeout(()=>{
                        targetTimer=undefined;
                        // A single hold must never retarget before the wing call.
                        this.touchEdges.add(this.squadCalls?'autopilot':'targetNearestHostile');
                        if(this.vibrationEnabled)navigator.vibrate?.(16);
                    },360);
                } else if (HOLD_ACTIONS.has(action)) {
                    this.touchHeld.add(action);
                    if (action === 'fire') {
                        firePointer=event.pointerId;
                        boostBox=boost?.getBoundingClientRect?.();
                        this.touchFire = event.pointerType === 'touch' || event.pointerType === 'pen';
                        this.touchEdges.add(action);
                    }
                }
                else {
                    if (action === 'autopilot') this.touchHeld.add(action);
                    this.touchEdges.add(action);
                }
                if (this.vibrationEnabled && navigator.vibrate && (navigator.userActivation?.hasBeenActive ?? true))
                    navigator.vibrate(8);
            };
            const release = (event) => {
                if(firePointer!==undefined && firePointer!==event.pointerId)return;
                event.preventDefault();
                // Mobile WebKit can deliver cancel then up for the same
                // quick tap, before any frame has read the press. Release
                // holds immediately. Only a matching up can restore an
                // unconsumed tap, and only until the next input sample.
                if(event.type==='pointercancel'&&event.pointerType==='touch'){
                    const action=button._activeTouchAction;
                    if(action==='fire'&&this.touchEdges.has('fire')||action==='targetNext'&&targetTimer!==undefined)
                        this.cancelledTap={button,id:event.pointerId,action};
                }else if(event.type==='pointerup'&&this.cancelledTap?.button===button&&this.cancelledTap.id===event.pointerId){
                    this.touchEdges.add(this.cancelledTap.action);
                    this.cancelledTap=undefined;
                }
                if(targetPointer!==undefined){
                    if(targetPointer!==event.pointerId)return;
                    if(event.type==='pointerup' && targetTimer!==undefined)this.touchEdges.add('targetNext');
                    cancelTarget();
                }
                const action = button._activeTouchAction ?? button.dataset.touchAction;
                button.classList.remove('is-active');
                if (button._activeTouchAction === 'fire') {
                    if(event.type!=='pointerup')this.touchEdges.delete('fire');
                    this.cancelFireSlide?.();
                }
                if (action)
                    this.touchHeld.delete(action);
                delete button._activeTouchAction;
            };
            this.addTouchListener(button, 'pointerdown', press);
            this.addTouchListener(button, 'pointerup', release);
            this.addTouchListener(button, 'pointercancel', release);
            this.addTouchListener(button, 'lostpointercapture', event=>{
                if(button._activeTouchAction)release(event);
            });
            this.addTouchListener(button, 'pointerleave', (event) => {
                if (event.buttons === 0)
                    release(event);
            });
        });
        const knob = this.root.querySelector('[data-touch-stick-knob]');
        if (stick && knob) {
            this.joystickKnob = knob;
            let stickPointer;
            const centerStick = () => {
                stickPointer = undefined;
                this.touchSteering = false;
                this.joystickX = 0;
                this.joystickY = 0;
                knob.style.left = '50%';
                knob.style.top = '50%';
            };
            this.cancelStick = centerStick;
            // The painted cockpit stick is a large invisible zone: the drag starts
            // where the thumb lands and travel comes from data-travel.
            let origin;
            const moveStick = (event) => {
                if (!stickRect) {
                    const rect = stick.getBoundingClientRect();
                    const width = stick.offsetWidth, travel = Number(stick.dataset.travel);
                    stickRect = {
                        scale: width > 0 && rect.width > 0 ? rect.width / width : 1,
                        cx: origin ? origin[0] : rect.left + rect.width / 2,
                        cy: origin ? origin[1] : rect.top + rect.height / 2,
                        halfTravel: travel > 0 ? travel : Math.max(1, Math.min(origin ? 32 : Infinity, (width - knob.offsetWidth) / 2)),
                    };
                }
                const { scale, cx, cy, halfTravel } = stickRect;
                let dx = (event.clientX - cx) / scale;
                let dy = (event.clientY - cy) / scale;
                const distance = Math.hypot(dx, dy);
                const travel = Math.min(distance, halfTravel);
                if (distance > 0) { dx *= travel / distance; dy *= travel / distance; }
                const strength = Math.max(0, (travel / halfTravel - 0.08) / 0.92);
                this.joystickX = travel ? dx / travel * strength : 0;
                this.joystickY = travel ? dy / travel * strength : 0;
                if (origin) return; // The painted hand supplies the feedback.
                knob.style.left = `calc(50% + ${dx}px)`;
                knob.style.top = `calc(50% + ${dy}px)`;
            };
            this.addTouchListener(stick, 'pointerdown', (event) => {
                if (stickPointer !== undefined) return;
                event.preventDefault();
                stickRect = undefined;
                stickPointer = event.pointerId;
                this.touchSteering = event.pointerType === 'touch' || event.pointerType === 'pen';
                origin = stick.dataset.origin === 'touch' ? [event.clientX, event.clientY] : undefined;
                stick.setPointerCapture(event.pointerId);
                moveStick(event);
            });
            this.addTouchListener(stick, 'pointermove', (event) => {
                if (event.pointerId === stickPointer)
                    moveStick(event);
            });
            const releaseStick = (event) => {
                if (event.pointerId === stickPointer){
                    if(event.type==='pointerup'&&origin&&Math.hypot(event.clientX-origin[0],event.clientY-origin[1])<6 && !this.joystickX&&!this.joystickY)
                        this.onPadTap?.('stick');
                    centerStick();
                }
            };
            this.addTouchListener(stick, 'pointerup', releaseStick);
            this.addTouchListener(stick, 'pointercancel', releaseStick);
            this.addTouchListener(stick, 'lostpointercapture', releaseStick);
        }
    }
    consumePressed(code, alternate) {
        if (!this.pressed.size) return false;
        const hit = this.pressed.delete(code);
        // Consume both bindings even when the first one was pressed.
        return alternate === undefined ? hit : this.pressed.delete(alternate) || hit;
    }
    consumeTouch(action) {
        return this.touchEdges.delete(action);
    }
    gamepadEdge(buttonIndex, pressed) {
        const previous = this.gamepadButtons.get(buttonIndex) ?? false;
        this.gamepadButtons.set(buttonIndex, pressed);
        return pressed && !previous;
    }
    configureGamepad(settings = {}) {
        const bindings=normalizeControllerBindings(settings.controllerBindings).flight;
        if (Object.keys(bindings).some(action=>bindings[action]!==this.gamepadBindings[action])) {
            this.gamepadNeedsNeutral=true;
            this.gamepadButtons.clear();
        }
        this.gamepadBindings=bindings;
        this.vibrationEnabled = settings.vibration !== false;
        const finite = (value, fallback, min, max) => Number.isFinite(Number(value)) ? clamp(Number(value), min, max) : fallback;
        this.gamepadDeadzone = finite(settings.controllerDeadzone, 0.13, 0.05, 0.35);
        this.gamepadSensitivity = finite(settings.controllerSensitivity, 1, 0.5, 1.8);
    }
    setGamepadBlocked(blocked) {
        if (blocked !== this.gamepadBlocked) {
            this.gamepadNeedsNeutral = true;
            // Both solo and network play signal entry to and exit from live
            // flight here. Handle one browser Back request like Escape, then
            // leave Back alone in menus. Never add browser history entries.
            if (blocked) {
                this.flightBack?.destroy();
                this.flightBack = undefined;
                this.haptics?.stop();
                this.cancelFireSlide?.();
                this.touchHeld.clear();
                this.touchEdges.clear();
                this.touchFire=false;
            } else if (navigator.maxTouchPoints > 0 && typeof window.CloseWatcher === 'function') {
                const watcher = this.flightBack = new window.CloseWatcher();
                watcher.onclose = () => {
                    if (this.flightBack !== watcher) return;
                    this.flightBack = undefined;
                    this.onBlur();
                    this.pressed.add('Escape');
                };
            }
        }
        this.gamepadBlocked = blocked;
    }
    readGamepad() {
        const pad = connectedGamepad(this.gamepadIndex);
        if (!pad) {
            const controllerDisconnected = this.gamepadConnected && this.gamepadActive;
            if (this.gamepadConnected) this.haptics?.stop();
            this.gamepadConnected = false;
            this.gamepadActive = false;
            this.gamepadButtons.clear();
            this.gamepadIndex = this.gamepadId = undefined;
            return { controllerDisconnected };
        }
        const changed = !this.gamepadConnected || this.gamepadIndex !== pad.index || this.gamepadId !== pad.id;
        const controllerDisconnected = this.gamepadConnected && this.gamepadActive && changed;
        if (changed) {
            this.haptics?.stop();
            this.gamepadButtons.clear();
            this.gamepadNeedsNeutral = true;
            this.gamepadActive = false;
        }
        this.gamepadConnected = true;
        this.gamepadIndex = pad.index;
        this.gamepadId = pad.id;
        if (!padNeutral(pad, this.gamepadDeadzone)) this.gamepadActive = true;
        // Poll while menus/loading own the controller. Require release on return
        // so menu confirmation cannot become a missile, shot or target command.
        if (this.gamepadBlocked || this.gamepadNeedsNeutral) {
            if (!this.gamepadBlocked && padNeutral(pad, this.gamepadDeadzone)) this.gamepadNeedsNeutral = false;
            this.gamepadButtons.clear();
            return { controllerDisconnected };
        }
        const axis = index => padAxis(pad, index, this.gamepadDeadzone, this.gamepadSensitivity);
        const B=this.gamepadBindings;
        const held = action => B[action] !== null && padButton(pad, B[action]);
        const edge = action => B[action] !== null && this.gamepadEdge(B[action], padButton(pad, B[action]));
        return {
            yaw: axis(0),
            pitch: axis(1),
            roll: (held('rollRight') ? 1 : 0) - (held('rollLeft') ? 1 : 0) || axis(2),
            throttleDelta: -axis(3) * 0.42,
            fire: held('fire'),
            missile: edge('secondary'),
            device: edge('device'),
            weaponCycle: edge('weaponCycle'),
            launcherCycle: edge('launcherCycle'),
            wingOrder: edge('wingOrder'),
            afterburner: held('afterburner'),
            utility: held('secondary'),
            targetNext: edge('targetNext'),
            capitalSubtarget: edge('capitalSubtarget'),
            autopilot: edge('autopilot'),
            autopilotHeld: held('autopilot'),
            coast: edge('coast'),
            radarPulse: edge('radarPulse'),
            transponder: edge('transponder'),
            jettison: edge('jettison'),
            shipMenu: edge('shipMenu'),
            targetNearestHostile: edge('targetNearestHostile'),
            navNext: edge('navNext'),
            pause: edge('pause'),
            map: edge('map'),
        };
    }
    getActions(docked = false, latchFire = false) {
        this.cancelledTap=undefined;
        if (docked) {
            // ControllerUI owns the pad at the station. Discard flight edges
            // here so a key pressed at the dock cannot fire on departure.
            const actions = this.dockActions ??= {map:false, pause:false};
            actions.map = this.pressed.has('KeyK') || this.touchEdges.has('map');
            actions.pause = this.pressed.has('Escape') || this.pressed.has('KeyP') || this.touchEdges.has('pause');
            if (this.pressed.size) this.pressed.clear();
            if (this.touchEdges.size) this.touchEdges.clear();
            this.throttleSet = undefined;
            this.gamepadActive = this.gamepadConnected = false;
            return actions;
        }
        // A whole tap can fit between two rendered frames. Consume both
        // edges even while held so a release never produces a second shot.
        const fireKey = this.pressed.delete('Space');
        const fireTouch = this.touchEdges.delete('fire');
        const touchMissile = this.touchEdges.delete('missile');
        const touchDevice = this.touchEdges.delete('device');
        const gamepad = this.readGamepad();
        const keys = this.keys;
        let yawKeyboard = 0, pitchKeyboard = 0, rollKeyboard = 0, throttleKeyboard = 0;
        if (keys.size) {
            yawKeyboard = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'));
            pitchKeyboard = Number(keys.has('KeyS') || keys.has('ArrowDown')) - Number(keys.has('KeyW') || keys.has('ArrowUp'));
            rollKeyboard = Number(keys.has('KeyE')) - Number(keys.has('KeyQ'));
            throttleKeyboard = Number(keys.has('KeyR') || keys.has('Equal') || keys.has('NumpadAdd'))
                - Number(keys.has('KeyF') || keys.has('Minus') || keys.has('NumpadSubtract'));
        }
        const tilt = this.tiltActive ? this.tiltSteering() : undefined;
        const tiltValid = Boolean(tilt && Number.isFinite(tilt.pitch) && Number.isFinite(tilt.yaw));
        const pitch = (this.joystickY || pitchKeyboard || gamepad.pitch || 0) * (this.tiltInvertPitch ? -1 : 1) || 0;
        const yaw = (this.joystickX || yawKeyboard || gamepad.yaw || 0) * (this.tiltInvertYaw ? -1 : 1) || 0;
        const throttleSet = this.throttleSet;
        this.throttleSet = undefined;
        return {
            touchAim: tiltValid || Boolean(!pitchKeyboard && !yawKeyboard && !gamepad.pitch && !gamepad.yaw &&
                (this.touchSteering || this.touchFire && (this.touchHeld.has('fire') || fireTouch))),
            pitch: clamp(tiltValid ? tilt.pitch : pitch, -1, 1),
            yaw: clamp(tiltValid ? tilt.yaw : yaw, -1, 1),
            roll: clamp((this.touchHeld.has('roll-right') ? 1 : 0) - (this.touchHeld.has('roll-left') ? 1 : 0) || rollKeyboard || gamepad.roll || 0, -1, 1),
            throttleDelta: throttleKeyboard * 0.46 + (gamepad.throttleDelta ?? 0),
            throttleSet,
            fire: this.keys.has('Space') || this.touchHeld.has('fire') || Boolean(gamepad.fire) || (latchFire && (fireKey || fireTouch)),
            // Weapon slots: Digit1–Digit6 map onto WEAPON_ORDER as guns land,
            // or the touch weapon chips. All sources consume in the same
            // frame so a stale chip edge cannot leak into the next tick.
            weaponSelect: (this.consumePressed('Digit1') ? 1 : 0) + (this.consumePressed('Digit2') ? 2 : 0)
                + (this.consumePressed('Digit3') ? 3 : 0) + (this.consumePressed('Digit4') ? 4 : 0)
                + (this.consumePressed('Digit5') ? 5 : 0) + (this.consumePressed('Digit6') ? 6 : 0)
                + (this.consumeTouch('weapon-1') ? 1 : 0) + (this.consumeTouch('weapon-2') ? 2 : 0),
            weaponCycle: this.consumePressed('KeyX') || this.consumeTouch('weaponCycle') || Boolean(gamepad.weaponCycle),
            launcherCycle: this.consumePressed('KeyL') || this.consumeTouch('launcherCycle') || Boolean(gamepad.launcherCycle),
            wingOrder: this.consumePressed('KeyY', 'KeyZ') || this.consumeTouch('wingOrder') || Boolean(gamepad.wingOrder),
            missile: this.consumePressed('KeyM') || touchMissile || Boolean(gamepad.missile),
            touchMissile,
            dropCharge:this.consumeTouch('dropCharge'),
            device:this.consumePressed('KeyU') || touchDevice || Boolean(gamepad.device),
            radarPulse: this.consumePressed('KeyC') || this.consumeTouch('radarPulse') || Boolean(gamepad.radarPulse),
            scan: this.consumeTouch('scan'),
            miningDrones: this.consumeTouch('miningDrones'),
            utility: this.keys.has('KeyM') || this.touchHeld.has('utility') || Boolean(gamepad.utility),
            afterburner: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchHeld.has('afterburner') || Boolean(this.slideBoost || gamepad.afterburner),
            capitalSubtarget: this.consumePressed('KeyV') || Boolean(gamepad.capitalSubtarget),
            targetNext: this.consumePressed('KeyT', 'Tab') || this.consumeTouch('targetNext') || Boolean(gamepad.targetNext),
            targetNearestHostile: this.consumePressed('KeyH') || this.consumeTouch('targetNearestHostile') || Boolean(gamepad.targetNearestHostile),
            navNext: this.consumePressed('KeyN') || this.consumeTouch('navNext') || Boolean(gamepad.navNext),
            coast: this.consumePressed('KeyI') || this.consumeTouch('coast') || Boolean(gamepad.coast),
            autopilotHeld: keys.has('KeyJ') || this.touchHeld.has('autopilot') || Boolean(gamepad.autopilotHeld),
            autopilot: this.consumePressed('KeyJ') || this.consumeTouch('autopilot') || Boolean(gamepad.autopilot) || Boolean(this.squadCalls && gamepad.navNext),
            squadForm: Boolean(this.squadCalls && (this.consumePressed('KeyO') || gamepad.transponder)),
            transponder: this.consumePressed('KeyB') || this.consumeTouch('transponder') || Boolean(gamepad.transponder),
            shipMenu: Boolean(gamepad.shipMenu),
            controllerDisconnected: Boolean(gamepad.controllerDisconnected),
            jettison: this.consumePressed('KeyG') || Boolean(gamepad.jettison),
            pause: this.consumePressed('Escape', 'KeyP') || this.consumeTouch('pause') || Boolean(gamepad.pause),
            map: this.consumePressed('KeyK') || this.consumeTouch('map') || Boolean(gamepad.map),
        };
    }
    get usingGamepad() {
        return this.gamepadActive;
    }
}
