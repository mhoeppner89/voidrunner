import assert from 'node:assert/strict';
import { InputManager } from '../../src/game/input.js';
import { rebindController } from '../../src/game/controllerBindings.js';

class FakeEventTarget {
    constructor() {
        this.listeners = new Map();
    }

    addEventListener(type, listener) {
        const listeners = this.listeners.get(type) ?? [];
        listeners.push(listener);
        this.listeners.set(type, listeners);
    }

    removeEventListener(type, listener) {
        const listeners = this.listeners.get(type) ?? [];
        this.listeners.set(type, listeners.filter((entry) => entry !== listener));
    }

    emit(type, event = {}) {
        for (const listener of [...(this.listeners.get(type) ?? [])])
            listener(event);
    }
}

class FakeClassList {
    values = new Set();

    add(value) {
        this.values.add(value);
    }

    remove(value) {
        this.values.delete(value);
    }

    contains(value) {
        return this.values.has(value);
    }
}

class FakeElement extends FakeEventTarget {
    constructor({ dataset = {}, rect = {}, offsetWidth = 0, offsetHeight = 0 } = {}) {
        super();
        this.dataset = dataset;
        this.rect = { left: 0, top: 0, width: 0, height: 0, ...rect };
        this.offsetWidth = offsetWidth;
        this.offsetHeight = offsetHeight;
        this.style = {};
        this.classList = new FakeClassList();
        this.capturedPointer = undefined;
    }

    getBoundingClientRect() {
        return this.rect;
    }

    setPointerCapture(pointerId) {
        this.capturedPointer = pointerId;
    }
}

class FakeRoot {
    constructor({ throttle, stick, stickKnob, touchButtons = [] } = {}) {
        this.elements = new Map([
            ['[data-touch-throttle]', throttle],
            ['[data-touch-stick]', stick],
            ['[data-touch-stick-knob]', stickKnob],
        ]);
        this.touchButtons = touchButtons;
    }

    querySelector(selector) {
        return this.elements.get(selector) ?? null;
    }

    querySelectorAll(selector) {
        return selector === '[data-touch-action]' ? this.touchButtons : [];
    }
}

const windowFake = new FakeEventTarget();
windowFake.orientation = 0;
const screenFake = { orientation: { angle: 0 } };
let gamepads = [];
const vibrationCalls = [];
const navigatorFake = {
    getGamepads: () => gamepads,
    vibrate: (duration) => vibrationCalls.push(duration),
};
class FakeDeviceOrientationEvent {}
FakeDeviceOrientationEvent.requestPermission = async () => 'granted';

Object.defineProperty(globalThis, 'window', { configurable: true, value: windowFake });
Object.defineProperty(globalThis, 'screen', { configurable: true, value: screenFake });
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: navigatorFake });
Object.defineProperty(globalThis, 'DeviceOrientationEvent', { configurable: true, value: FakeDeviceOrientationEvent });

const event = (extra = {}) => {
    let prevented = false;
    return {
        ...extra,
        get defaultPrevented() {
            return prevented;
        },
        preventDefault() {
            prevented = true;
        },
    };
};

const emitKey = (code, type = 'keydown') => {
    const next = event({ code });
    windowFake.emit(type, next);
    return next;
};

const makeTouchRoot = () => {
    const throttle = new FakeElement({ rect: { left: 10, top: 100, width: 40, height: 200 } });
    const fire = new FakeElement({ dataset: { touchAction: 'fire' } });
    const missile = new FakeElement({ dataset: { touchAction: 'missile' } });
    const launcher = new FakeElement({ dataset: { touchAction: 'launcherCycle' } });
    const scan = new FakeElement({ dataset: { touchAction: 'scan' } });
    const stick = new FakeElement({ rect: { left: 0, top: 0, width: 100, height: 100 }, offsetWidth: 100 });
    const stickKnob = new FakeElement({ offsetWidth: 20 });
    return {
        root: new FakeRoot({ throttle, stick, stickKnob, touchButtons: [fire, missile, launcher, scan] }),
        throttle,
        fire,
        missile,
        launcher,
        scan,
        stick,
        stickKnob,
    };
};

const makePad = ({ axes = [0, 0, 0, 0], pressed = [], connected = true } = {}) => ({
    connected,
    axes,
    buttons: Array.from({ length: 16 }, (_, index) => ({ pressed: pressed.includes(index) })),
});

const setScreenAngle = (angle) => {
    screenFake.orientation.angle = angle;
    windowFake.orientation = angle;
};

const tests = [];
const test = (name, callback) => tests.push([name, callback]);
const createdInputs = new Set();
const createInput = (root) => {
    const input = new InputManager(root);
    createdInputs.add(input);
    return input;
};

test('keyboard axes, holds, edge actions, and browser-default prevention', () => {
    const input = createInput(new FakeRoot());
    assert.equal(emitKey('KeyD').defaultPrevented, true, 'WASD keys are reserved for flight');
    assert.equal(input.getActions().yaw, 1);
    emitKey('KeyA');
    assert.equal(input.getActions().yaw, 0, 'opposing yaw keys cancel');
    emitKey('KeyD', 'keyup');
    assert.equal(input.getActions().yaw, -1);
    emitKey('KeyA', 'keyup');

    for (const [code, expectedAxis] of [['KeyW', -1], ['KeyS', 1], ['KeyE', 1], ['KeyQ', -1]]) {
        const down = emitKey(code);
        assert.equal(down.defaultPrevented, ['KeyW', 'KeyS'].includes(code));
        const actions = input.getActions();
        const key = ['KeyW', 'KeyS'].includes(code) ? 'pitch' : 'roll';
        assert.equal(actions[key], expectedAxis, `${code} maps to ${key}`);
        emitKey(code, 'keyup');
    }
    emitKey('KeyT');
    emitKey('Tab');
    assert.equal(input.getActions().targetNext, true);
    assert.equal(input.getActions().targetNext, false, 'simultaneous target bindings only cycle once');
    emitKey('KeyT', 'keyup');
    emitKey('Tab', 'keyup');
    emitKey('KeyR');
    assert.equal(input.getActions().throttleDelta, 0.46);
    emitKey('KeyR', 'keyup');
    emitKey('KeyF');
    assert.equal(input.getActions().throttleDelta, -0.46);
    emitKey('KeyF', 'keyup');

    emitKey('Space');
    assert.equal(input.getActions().fire, true);
    assert.equal(input.getActions().fire, true, 'fire is held, not an edge');
    emitKey('Space', 'keyup');
    assert.equal(input.getActions().fire, false);
    emitKey('ShiftLeft');
    assert.equal(input.getActions().afterburner, true);
    emitKey('ShiftLeft', 'keyup');
    emitKey('KeyM');
    assert.equal(input.getActions().missile, true);
    assert.equal(input.getActions().utility, true, 'KeyM remains the legacy utility hold');
    assert.equal(input.getActions().missile, false, 'missile fires once per press');
    emitKey('KeyM', 'keyup');
    assert.equal(input.getActions().utility, false);

    const edges = [
        ['KeyX', 'weaponCycle'], ['KeyL', 'launcherCycle'], ['KeyY', 'wingOrder'], ['KeyZ', 'wingOrder'], ['KeyT', 'targetNext'], ['KeyH', 'targetNearestHostile'],
        ['KeyN', 'navNext'], ['KeyJ', 'autopilot'], ['KeyB', 'transponder'], ['KeyC', 'radarPulse'],
        ['KeyG', 'jettison'], ['Escape', 'pause'], ['KeyK', 'map'],
    ];
    for (const [code, action] of edges) {
        emitKey(code);
        assert.equal(input.getActions()[action], true, `${code} triggers ${action}`);
        assert.equal(input.getActions()[action], false, `${action} is consumed`);
        emitKey(code, 'keyup');
    }
    assert.equal(emitKey('Space').defaultPrevented, true);
    emitKey('Space', 'keyup');
    assert.equal(emitKey('ArrowUp').defaultPrevented, true);
    emitKey('ArrowUp', 'keyup');
    assert.equal(emitKey('Tab').defaultPrevented, true);
    emitKey('Tab', 'keyup');
    assert.equal(emitKey('KeyJ').defaultPrevented, false, 'navigation edge does not steal browser shortcuts');
    emitKey('KeyJ', 'keyup');
    input.dispose();
});

test('C no longer exposes a manual activity action',()=>{
    const input=createInput(new FakeRoot());
    emitKey('KeyC');const actions=input.getActions();
    assert.equal(Object.hasOwn(actions,'cycleMode'),false);
    assert.equal(actions.targetNext,false);assert.equal(actions.fire,false);
    emitKey('KeyC','keyup');input.dispose();
});

test('touch holds, touch edges, relative thrust, joystick, and vibration', () => {
    vibrationCalls.length = 0;
    const controls = makeTouchRoot();
    const input = createInput(controls.root);
    const fireDown = event({ pointerId: 1 });
    controls.fire.emit('pointerdown', fireDown);
    assert.equal(fireDown.defaultPrevented, true);
    assert.equal(controls.fire.capturedPointer, 1);
    assert.equal(controls.fire.classList.contains('is-active'), true);
    assert.equal(vibrationCalls.at(-1), 8);
    assert.equal(input.getActions().fire, true);
    controls.fire.emit('pointerup', event({ pointerId: 1 }));
    assert.equal(input.getActions().fire, false);

    controls.fire.emit('pointerdown', event({ pointerId: 20 }));
    controls.fire.emit('pointerup', event({ type:'pointerup', pointerId:20 }));
    controls.fire.emit('pointerleave', event({ type:'pointerleave', pointerId:20, buttons:0 }));
    assert.equal(input.getActions(false, true).fire, true, 'multiplayer captures a tap between frames');
    assert.equal(input.getActions(false, true).fire, false);
    emitKey('Space');
    emitKey('Space', 'keyup');
    assert.equal(input.getActions(false, true).fire, true);
    assert.equal(input.getActions(false, true).fire, false);
    controls.missile.emit('pointerdown', event({ pointerId: 2 }));
    assert.equal(input.getActions().missile, true);
    assert.equal(input.getActions().missile, false);
    controls.missile.emit('pointerup', event({ pointerId: 2 }));
    controls.launcher.emit('pointerdown', event({ pointerId: 5 }));
    assert.equal(input.getActions().launcherCycle, true);
    assert.equal(input.getActions().launcherCycle, false, 'launcher selector is an edge');
    controls.launcher.emit('pointerup', event({ pointerId: 5 }));
    controls.scan.emit('pointerdown', event({ pointerId: 3 }));
    assert.equal(input.getActions().scan, true);
    assert.equal(input.getActions().scan, false);
    controls.scan.emit('pointerleave', event({ pointerId: 3, buttons: 0 }));

    controls.fire.emit('pointerdown', event({ pointerId: 4 }));
    controls.fire.emit('pointerleave', event({ pointerId: 4, buttons: 0 }));
    assert.equal(input.getActions().fire, false, 'leaving with no buttons releases a held action');

    input.readThrottle=()=>.25;
    controls.throttle.emit('pointerdown', event({ pointerId: 10, clientX:20, clientY: 210 }));
    assert.equal(controls.throttle.capturedPointer, 10);
    assert.equal(input.throttleSet, undefined, 'touching the glove leaves thrust unchanged');
    controls.throttle.emit('pointermove', event({ pointerId: 10, clientX:20, clientY: 175 }));
    assert.equal(input.throttleSet, .75);
    controls.throttle.emit('pointermove', event({ pointerId: 99, clientX:20, clientY: 300 }));
    assert.equal(input.throttleSet, .75, 'another pointer cannot hijack throttle');
    controls.throttle.emit('pointermove', event({ pointerId: 10, clientX:60, clientY: 300 }));
    assert.equal(input.throttleSet, 0);
    assert.equal(input.getActions().throttleSet, 0);
    assert.equal(input.getActions().throttleSet, undefined, 'throttle set is an edge value');
    controls.throttle.emit('pointerup', event({ pointerId: 10 }));
    assert.equal(input.activeThrottlePointer, undefined);

    controls.stick.emit('pointerdown', event({ pointerId: 20, clientX: 100, clientY: 50 }));
    assert.equal(input.getActions().yaw, 1);
    assert.equal(controls.stickKnob.style.left, 'calc(50% + 40px)');
    controls.stick.emit('pointerup', event({ pointerId: 20 }));
    assert.equal(input.getActions().yaw, 0);
    assert.equal(controls.stickKnob.style.left, '50%');
    assert.equal(controls.stickKnob.style.top, '50%');
    input.dispose();
});

test('glove recognises quick horizontal flicks both ways and keeps a drag on its first axis', () => {
    const {root,throttle}=makeTouchRoot(),input=createInput(root);
    input.readThrottle=()=>.5;
    const send=(type,x,y,timeStamp=0)=>throttle.emit(type,event({type,clientX:x,clientY:y,pointerId:1,timeStamp}));
    throttle.dataset.coast='ready';
    vibrationCalls.length=0;
    for(const dx of [-32,32]){
        send('pointerdown',60,180);
        send('pointermove',61,182,12);
        send('pointermove',60+dx,184,80);
        assert.equal(input.getActions().coast,true);
        send('pointerup',60+dx,100,100);
        assert.equal(input.throttleSet,undefined);
        assert.equal(input.getActions().coast,false);
    }
    assert.deepEqual(vibrationCalls,[16,16]);
    for(const mode of ['off','active','ready']){
        throttle.dataset.coast=mode;
        send('pointerdown',60,180);
        send('pointerup',20,180,mode==='ready'?450:95);
        assert.equal(input.getActions().coast,false);
    }
    send('pointerdown',60,180);
    send('pointermove',61,164,50);
    send('pointermove',110,161,80);
    assert.equal(input.getActions().coast,false,'vertical drag cannot turn into coast');
    send('pointermove',110,90,120);
    assert.equal(input.getActions().throttleSet,1);
    send('pointermove',110,60,130);
    send('pointermove',110,220,170);
    assert.equal(input.getActions().throttleSet,0);
    assert.deepEqual(vibrationCalls,[16,16,8,8]);
    send('pointercancel',110,220,180);
    input.vibrationEnabled=false;
    send('pointerdown',60,180);
    send('pointerup',100,180,50);
    assert.equal(input.getActions().coast,true);
    assert.equal(vibrationCalls.length,4);
    input.dispose();
});

test('simultaneous painted stick and throttle drags measure once, then follow a resize', () => {
    const {root,stick,stickKnob,throttle} = makeTouchRoot();
    const input = createInput(root);
    let reads = 0;
    for (const pad of [stick, throttle]) pad.getBoundingClientRect = () => { reads++; return {...pad.rect}; };
    stick.dataset.origin = 'touch';
    stick.dataset.travel = '40';
    const drag = (target, type, id, x, y) => target.emit(type,event({pointerId:id, pointerType:'touch',clientX:x,clientY:y}));
    drag(stick,'pointerdown',1,21,31);
    assert.equal(input.joystickX,0);
    input.readThrottle=()=>1;
    drag(throttle,'pointerdown',2,0,165);
    drag(throttle,'pointerdown',3,0,200);
    for(let i=0;i<120;i++){
        drag(stick,'pointermove',1,41,31);
        drag(throttle,'pointermove',2,0,200);
    }
    assert.equal(reads,2);
    assert.equal(input.throttleSet,.5);
    assert.ok(input.joystickX>0 && input.joystickX<.5);
    assert.ok(!stickKnob.style.left?.includes('calc'));
    stick.rect.width=50;
    throttle.rect.height=75;
    windowFake.emit('resize');
    drag(stick,'pointermove',1,41,31);
    drag(throttle,'pointermove',2,0,185);
    assert.equal(reads,4);
    assert.equal(input.throttleSet,.9); // 15 px back on the resized 37.5 px throw
    assert.equal(input.joystickX,1);
    drag(throttle,'lostpointercapture',2,0,200);
    drag(stick,'pointercancel',1,41,31);
    assert.equal(input.activeThrottlePointer,undefined);
    assert.equal(input.joystickX,0);
    input.dispose();
});

test('mouse and touch both cycle on release and reserve a hold for the nearest hostile',()=>{
    gamepads=[];
    const {root}=makeTouchRoot();
    const target=new FakeElement({dataset:{touchAction:'targetNext'}});
    root.touchButtons.push(target);
    const input=createInput(root);
    for(const pointerType of ['mouse','touch']){
        const dispatch=type=>target.emit(type,event({pointerId:1,type,pointerType}));
        dispatch('pointerdown');
        assert.equal(input.getActions(false,true).targetNext,false);
        dispatch('pointerup');
        assert.equal(input.getActions(false,true).targetNext,true);
        const timer=globalThis.setTimeout;
        let hold;
        try{
            globalThis.setTimeout=fn=>{hold=fn;return 1;};
            dispatch('pointerdown');
        }finally{globalThis.setTimeout=timer;}
        hold();
        dispatch('pointerup');
        const actions=input.getActions(false,true);
        assert.equal(actions.targetNearestHostile,true);
        assert.equal(actions.targetNext,false);
    }
    input.dispose();
});

test('a same-frame WebKit cancel followed by up commits a quick tap once, never a cancelled hold',()=>{
    gamepads=[];
    const {fire,root}=makeTouchRoot();
    const target=new FakeElement({dataset:{touchAction:'targetNext'}});
    root.touchButtons.push(target);
    const input=createInput(root);
    input.squadCalls=true;
    const dispatch=(button,type,pointerId=0)=>button.emit(type,event({pointerId,type,pointerType:'touch'}));
    for(const [button,key] of [[fire,'fire'],[target,'targetNext']]){
        for(const type of ['pointerdown','pointercancel','pointerup','lostpointercapture','pointerleave'])dispatch(button,type);
        assert.equal(input.getActions(false,true)[key],true);
        assert.equal(input.getActions(false,true)[key],false);
        for(const type of ['pointerdown','pointercancel'])dispatch(button,type);
        dispatch(button,'pointerup',15);
        assert.equal(input.getActions(false,true)[key],false);
        dispatch(button,'pointerup');
        assert.equal(input.getActions(false,true)[key],false);
        for(const type of ['pointerdown','pointercancel'])dispatch(button,type);
        input.onBlur();
        dispatch(button,'pointerup');
        assert.equal(input.getActions(false,true)[key],false);
    }
    dispatch(fire,'pointerdown');
    assert.equal(input.getActions(false,true).fire,true);
    dispatch(fire,'pointercancel');dispatch(fire,'pointerup');
    assert.equal(input.getActions(false,true).fire,false);
    input.dispose();
});

test('sliding fire onto boost holds both, never the active device, and clears on interruption', () => {
    gamepads = [];
    const {fire,root} = makeTouchRoot();
    const boost = new FakeElement({dataset:{touchAction:'afterburner'},rect:{left:60,top:10,right:114,bottom:64}});
    const device = new FakeElement({dataset:{touchAction:'device'}});
    root.elements.set('.touch-boost-right',boost);
    root.touchButtons.push(boost,device);
    const input=createInput(root);
    const drag=(type,x=80)=>fire.emit(type,event({pointerId:8,pointerType:'touch',clientX:x,clientY:38}));
    drag('pointerdown');drag('pointermove',63);
    assert.equal(input.getActions().afterburner,false);
    drag('pointermove');
    let actions=input.getActions();
    assert.ok(actions.fire && actions.afterburner && !actions.device);
    drag('pointermove',22);
    actions=input.getActions();
    assert.ok(actions.fire && !actions.afterburner && !actions.device);
    drag('pointermove');drag('lostpointercapture');
    actions=input.getActions();
    assert.ok(!actions.fire && !actions.afterburner);
    device.emit('pointerdown',event({pointerId:9,pointerType:'touch'}));
    device.emit('pointerup',event({pointerId:9,pointerType:'touch'}));
    assert.equal(input.getActions().device,true);
    assert.equal(input.getActions().device,false);
    drag('pointerdown');drag('pointermove');input.onBlur();
    assert.equal(input.getActions().afterburner,false);
    input.dispose();
});

test('joystick axes honor the pitch and yaw inversion options', () => {
    gamepads = [];
    const controls = makeTouchRoot();
    const input = createInput(controls.root);

    controls.stick.emit('pointerdown', event({ pointerId: 21, clientX: 50, clientY: 0 }));
    assert.equal(input.getActions().pitch, -1);
    assert.equal(input.getActions().yaw, 0);
    controls.stick.emit('pointerup', event({ pointerId: 21 }));

    controls.stick.emit('pointerdown', event({ pointerId: 22, clientX: 100, clientY: 50 }));
    assert.equal(input.getActions().pitch, 0);
    assert.equal(input.getActions().yaw, 1);
    controls.stick.emit('pointerup', event({ pointerId: 22 }));

    input.configureTilt({ tiltInvertPitch: true, tiltInvertYaw: true });

    controls.stick.emit('pointerdown', event({ pointerId: 23, clientX: 50, clientY: 0 }));
    assert.equal(input.getActions().pitch, 1);
    assert.equal(input.getActions().yaw, 0);
    controls.stick.emit('pointerup', event({ pointerId: 23 }));

    controls.stick.emit('pointerdown', event({ pointerId: 24, clientX: 100, clientY: 50 }));
    assert.equal(input.getActions().pitch, 0);
    assert.equal(input.getActions().yaw, -1);
    controls.stick.emit('pointerup', event({ pointerId: 24 }));

    input.dispose();
});

test('inversion applies to keyboard and gamepad steering too', () => {
    gamepads = [];
    const input = createInput(new FakeRoot());
    input.configureTilt({tiltInvertPitch:true,tiltInvertYaw:true});
    emitKey('KeyW');emitKey('KeyD');
    assert.equal(input.getActions().pitch,1);assert.equal(input.getActions().yaw,-1);
    emitKey('KeyW','keyup');emitKey('KeyD','keyup');
    gamepads=[makePad()]; input.getActions();
    gamepads=[makePad({axes:[.6,-.7,0,0]})];
    assert.equal(input.getActions().pitch,(.7-.13)/.87);assert.equal(input.getActions().yaw,-(.6-.13)/.87);
    input.dispose();gamepads=[];
});

test('docked input consumes menu keys once and discards flight edges before launch', () => {
    const input = createInput(new FakeRoot());
    input.setGamepadBlocked(true);
    emitKey('KeyK');
    emitKey('KeyT');
    input.touchEdges.add('pause');
    input.touchEdges.add('missile');
    input.throttleSet = 0.9;
    assert.deepEqual(input.getActions(true), {map:true, pause:true});
    assert.deepEqual(input.getActions(true), {map:false, pause:false});
    input.setGamepadBlocked(false);
    const flight = input.getActions();
    assert.equal(flight.targetNext, false);
    assert.equal(flight.missile, false);
    assert.equal(flight.throttleSet, undefined);
    input.dispose();
});

test('touch aim follows active touch input and releases on cancellation or keyboard steering', () => {
    gamepads = [];
    const controls = makeTouchRoot();
    const input = createInput(controls.root);
    assert.equal(input.getActions().touchAim, false);
    controls.stick.emit('pointerdown', event({ pointerId: 20, pointerType:'touch', clientX: 80, clientY: 50 }));
    assert.equal(input.getActions().touchAim, true);
    controls.stick.emit('pointercancel', event({pointerId:20}));
    assert.equal(input.getActions().touchAim, false);
    controls.fire.emit('pointerdown', event({pointerId:21,pointerType:'touch'}));
    assert.equal(input.getActions().touchAim, true);
    emitKey('KeyD');
    assert.equal(input.getActions().touchAim, false);
    windowFake.emit('blur');
    assert.equal(input.getActions().touchAim, false);
    input.dispose();
});

test('blur clears held and pending input state', () => {
    const controls = makeTouchRoot();
    const input = createInput(controls.root);
    emitKey('Space');
    emitKey('KeyT');
    controls.fire.emit('pointerdown', event({ pointerId: 31 }));
    controls.scan.emit('pointerdown', event({ pointerId: 32 }));
    controls.throttle.emit('pointerdown', event({ pointerId: 33, clientY: 120 }));
    controls.stick.emit('pointerdown', event({ pointerId: 34, clientX: 100, clientY: 50 }));
    windowFake.emit('blur');
    const actions = input.getActions();
    assert.equal(actions.pitch, 0);
    assert.equal(actions.yaw, 0);
    assert.equal(actions.fire, false);
    assert.equal(actions.scan, false);
    assert.equal(actions.targetNext, false);
    assert.equal(actions.throttleSet, undefined);
    assert.equal(input.activeThrottlePointer, undefined);
    assert.equal(controls.stickKnob.style.left, '50%');
    assert.equal(controls.stickKnob.style.top, '50%');
    input.dispose();
});

test('gamepad axes, deadzones, held buttons, and edge buttons', () => {
    const input = createInput(new FakeRoot());
    gamepads = [makePad()]; input.getActions();
    gamepads = [null, makePad({
        axes: [0.12, -0.12, 0.13, -1],
        pressed: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    })];
    const first = input.getActions();
    assert.equal(input.usingGamepad, true);
    assert.equal(first.yaw, 0, 'sub-deadzone yaw is neutral');
    assert.equal(first.pitch, 0, 'sub-deadzone pitch is neutral');
    assert.equal(first.roll, 0, 'button roll is unbound; the stick deadzone remains neutral');
    assert.equal(first.throttleDelta, 0.42);
    assert.equal(first.fire, true);
    assert.equal(first.missile, true);
    assert.equal(first.weaponCycle, true);
    assert.equal(first.launcherCycle, true);
    assert.equal(first.wingOrder, true, 'right bumper orders the wing');
    assert.equal(first.targetNext, true);
    assert.equal(Object.hasOwn(first,'cycleMode'),false,'manual context action was removed');
    assert.equal(first.autopilot, true);
    assert.equal(first.transponder, true, 'D-pad left toggles the transponder');
    assert.equal(first.afterburner, true, 'right trigger boosts');
    assert.equal(first.shipMenu, true);
    assert.equal(first.targetNearestHostile, true);
    assert.equal(first.navNext, true);
    assert.equal(first.pause, true);
    assert.equal(first.map, true);
    assert.equal(first.utility, true, 'X is the contextual secondary button');
    assert.equal(input.getActions().missile, false, 'gamepad missile is an edge');
    assert.equal(input.getActions().fire, true, 'gamepad fire is held');

    gamepads = [makePad({ axes: [0, 0, 0, 0], pressed: [] })];
    assert.equal(input.getActions().fire, false);
    assert.equal(input.usingGamepad, true);
    gamepads = [];
    assert.equal(input.getActions().fire, false);
    assert.equal(input.usingGamepad, false);
    gamepads = [makePad({ pressed: [2] })];
    assert.equal(input.getActions().missile, false, 'reconnection requires release before flight commands');
    gamepads = [makePad()]; input.getActions();
    gamepads = [makePad({pressed:[2]})];
    assert.equal(input.getActions().missile, true);
    input.dispose();
    gamepads = [];
});

test('haptic setting applies to touch buttons and rumble stops on input handoff',()=>{
    const {root,fire}=makeTouchRoot();
    const input=createInput(root);vibrationCalls.length=0;
    input.configureGamepad({vibration:false});fire.emit('pointerdown',event());
    assert.equal(vibrationCalls.length,0);fire.emit('pointerup',event());
    let stopped=0;input.haptics={stop(){stopped++;}};
    input.setGamepadBlocked(true);assert.equal(stopped,1);
    input.setGamepadBlocked(true);assert.equal(stopped,1);
    input.onBlur();assert.equal(stopped,2);
    gamepads=[makePad()];input.getActions();const before=stopped;
    gamepads=[];input.getActions();assert.equal(stopped,before+1);
    input.dispose();gamepads=[];
});

test('default flight controls map both stick clicks without triggering other actions',()=>{
    const input=createInput(new FakeRoot());gamepads=[makePad()];input.getActions();
    const expected=[[0,'fire'],[1,'targetNext'],[2,'missile'],[3,'autopilot'],[4,'launcherCycle'],[5,'wingOrder'],[6,'weaponCycle'],[7,'afterburner'],[8,'map'],[9,'pause'],[10,'radarPulse'],[11,'capitalSubtarget'],[12,'shipMenu'],[13,'targetNearestHostile'],[14,'transponder'],[15,'navNext']];
    for(const [button,action] of expected){
        gamepads=[makePad()];input.getActions();gamepads=[makePad({pressed:[button]})];
        const actions=input.getActions();
        for(const [,other] of expected)assert.equal(actions[other],other===action,`${button}: ${other}`);
        assert.equal(Object.hasOwn(actions,'cycleMode'),false);assert.equal(actions.roll,0);
        assert.equal(actions.utility,button===2);
    }
    gamepads=[makePad({axes:[0,0,.13,1]})];
    const actions=input.getActions();assert.equal(actions.roll,0);assert.equal(actions.throttleDelta,-.42);
    gamepads=[makePad({axes:[0,0,0,-1]})];assert.equal(input.getActions().throttleDelta,.42);
    input.dispose();gamepads=[];
});

test('squad wing calls use the two free navigation directions and fire on edges only',()=>{
    const input=createInput(new FakeRoot());
    gamepads=[makePad()];input.getActions();
    input.squadCalls=true;
    for(const [button,action] of [[15,'autopilot'],[14,'squadForm']]){
        gamepads=[makePad()];input.getActions();
        gamepads=[makePad({pressed:[button]})];
        assert.equal(input.getActions()[action],true);
        assert.equal(input.getActions()[action],false);
    }
    input.onKeyDown({code:'KeyO'});
    assert.equal(input.getActions().squadForm,true);
    assert.equal(input.getActions().squadForm,false);
    input.dispose();gamepads=[];
});

test('gamepad settings, menu handoff, disconnect, and fallback are safe', () => {
    const input = createInput(new FakeRoot());
    gamepads = [makePad()]; input.getActions();
    input.configureGamepad({controllerDeadzone:.2,controllerSensitivity:1.5,controllerLayout:'roll'});
    gamepads = [makePad({axes:[.6,-1,-.4,0],pressed:[2]})];
    let actions = input.getActions();
    assert.ok(Math.abs(actions.yaw-.75)<1e-9, 'old alternate-layout settings are ignored');
    assert.ok(Math.abs(actions.roll+.375)<1e-9);
    assert.equal(actions.pitch,-1);
    assert.equal(actions.throttleDelta,0, 'secondary does not alter throttle');
    assert.equal(actions.utility,true);
    input.setGamepadBlocked(true);
    gamepads = [makePad({pressed:[2,0,1]})];
    assert.equal(input.getActions().fire,false);
    input.setGamepadBlocked(false);
    actions=input.getActions();
    assert.equal(actions.missile,false);assert.equal(actions.targetNext,false);
    gamepads=[makePad()];input.getActions();
    gamepads=[makePad({pressed:[0]})];assert.equal(input.getActions().fire,true);
    gamepads=[];assert.equal(input.getActions().controllerDisconnected,true);
    assert.equal(input.getActions().controllerDisconnected,false);
    emitKey('KeyD');assert.equal(input.getActions().yaw,1);emitKey('KeyD','keyup');
    gamepads=[makePad()];input.getActions();
    gamepads=[makePad({pressed:[0]})];input.getActions();
    emitKey('KeyD');input.getActions();emitKey('KeyD','keyup');
    // A held pad still supplies input; a neutral pad yields to keyboard/touch.
    gamepads=[makePad()];emitKey('KeyD');input.getActions();emitKey('KeyD','keyup');
    gamepads=[];assert.equal(input.getActions().controllerDisconnected,false);
    input.dispose();
});

test('custom flight bindings apply with release protection and support extra buttons',()=>{
    const input=createInput(new FakeRoot());gamepads=[makePad()];input.getActions();
    const custom=rebindController(undefined,'flight','fire',42).bindings;
    input.configureGamepad({controllerBindings:custom});
    const pad=makePad();pad.buttons=Array.from({length:64},(_,i)=>({pressed:i===42}));gamepads=[pad];
    assert.equal(input.getActions().fire,false,'a held newly assigned button must be released');
    pad.buttons[42].pressed=false;input.getActions();pad.buttons[42].pressed=true;
    assert.equal(input.getActions().fire,true);
    pad.buttons[42].pressed=false;pad.buttons[0].pressed=true;
    assert.equal(input.getActions().fire,false,'old primary button no longer fires');
    input.dispose();gamepads=[];
});

test('sparse gamepad lists, API denial, analog buttons, and active pad replacement', () => {
    const input = createInput(new FakeRoot());
    const original = navigatorFake.getGamepads;
    try {
        const pad = {...makePad(), index:1, id:'first'};
        navigatorFake.getGamepads = () => ({1:pad,length:2});
        input.getActions();
        pad.buttons[0]={value:1,pressed:false};
        assert.equal(input.getActions().fire,true);
        const replacement = {...makePad(),index:0,id:'second'};
        navigatorFake.getGamepads = () => [replacement];
        assert.equal(input.getActions().controllerDisconnected,true,'losing active pad pauses even with another pad connected');
        assert.equal(input.getActions().controllerDisconnected,false);
        navigatorFake.getGamepads = () => { throw new Error('SecurityError'); };
        assert.doesNotThrow(()=>input.getActions());
    } finally {navigatorFake.getGamepads=original;input.dispose();gamepads=[];}
});

test('a connected gamepad without axes or buttons fails safely', () => {
    const input = createInput(new FakeRoot());
    gamepads = [{ connected: true }];
    assert.doesNotThrow(() => input.getActions(), 'a connected pad without axes must be ignored safely');
    gamepads = [{ connected: true, axes: [] }];
    assert.doesNotThrow(() => input.getActions(), 'a connected pad without buttons must be ignored safely');
    input.dispose();
    gamepads = [];
});

test('non-finite gamepad axes fall back to finite neutral controls', () => {
    const input = createInput(new FakeRoot());
    gamepads = [makePad({ axes: [NaN, 'not-a-number', null, Infinity] })];
    const actions = input.getActions();
    assert.equal(Number.isFinite(actions.yaw), true);
    assert.equal(Number.isFinite(actions.pitch), true);
    assert.equal(Number.isFinite(actions.roll), true);
    assert.equal(Number.isFinite(actions.throttleDelta), true);
    input.dispose();
    gamepads = [];
});

test('tilt permission, rotation, calibration, sensitivity, inversion, and malformed readings', async () => {
    setScreenAngle(0);
    FakeDeviceOrientationEvent.requestPermission = async () => 'granted';
    const input = createInput(new FakeRoot());
    assert.equal(input.tiltSupported, true);
    assert.equal(input.tiltActive, false);
    assert.equal(await input.enableTilt(), true);
    assert.equal(input.calibrateTilt(), undefined, 'neutral cannot be captured before the first real sensor sample');
    windowFake.emit('deviceorientation', { beta: Infinity, gamma: 2 });
    windowFake.emit('deviceorientation', { beta: 2, gamma: undefined });
    assert.equal(input.tiltSeen, false, 'non-finite device readings are ignored');
    const firstSample = input.waitForTiltSample(50);
    windowFake.emit('deviceorientation', { beta: 8, gamma: -4 });
    assert.equal(await firstSample, true, 'activation can wait for the first usable sensor sample');
    assert.equal(input.tiltSeen, true);
    assert.equal(input.tiltBeta, 8, 'the first beta sample is used directly instead of smoothing from zero');
    assert.equal(input.tiltGamma, -4, 'the first gamma sample is used directly instead of smoothing from zero');
    assert.equal(input.tiltActive, false, 'tilt needs calibration before steering');
    const neutral = input.calibrateTilt();
    assert.equal(input.tiltActive, true);
    assert.equal(input.getActions().touchAim, true);
    assert.deepEqual(neutral, { beta: input.tiltNeutralBeta, gamma: input.tiltNeutralGamma, angle: 0 });

    input.configureTilt({ tiltSensitivity: 1.2, tiltInvertPitch: false, tiltInvertYaw: false });
    input.tiltBeta = input.tiltNeutralBeta + 10;
    input.tiltGamma = input.tiltNeutralGamma - 10;
    const steering = input.tiltSteering();
    assert.ok(Math.abs(steering.pitch + 0.6) < 1e-9);
    assert.ok(Math.abs(steering.yaw - 0.6) < 1e-9);
    input.tiltBeta = input.tiltNeutralBeta + 2;
    input.tiltGamma = input.tiltNeutralGamma - 2;
    const deadzone = input.tiltSteering();
    assert.ok(Math.abs(deadzone.pitch) < 1e-9, 'small pitch tilt stays inside the deadzone');
    assert.ok(Math.abs(deadzone.yaw) < 1e-9, 'small yaw tilt stays inside the deadzone');

    input.configureTilt({ tiltSensitivity: 2, tiltInvertPitch: true, tiltInvertYaw: true });
    input.tiltBeta = input.tiltNeutralBeta + 20;
    input.tiltGamma = input.tiltNeutralGamma - 20;
    assert.deepEqual(input.tiltSteering(), { pitch: 1, yaw: -1 }, 'inversion flips and sensitivity clamps');
    emitKey('KeyD');
    emitKey('KeyS');
    const actions = input.getActions();
    assert.equal(actions.yaw, -1, 'tilt yaw takes priority over keyboard yaw');
    assert.equal(actions.pitch, 1, 'tilt pitch takes priority over keyboard pitch');
    emitKey('KeyD', 'keyup');
    emitKey('KeyS', 'keyup');
    input.dispose();

    const rotated = createInput(new FakeRoot());
    setScreenAngle(90);
    windowFake.emit('deviceorientation', { beta: 10, gamma: 0 });
    assert.ok(Math.abs(rotated.tiltBeta) < 1e-8, 'landscape rotation maps raw beta away from screen beta');
    assert.ok(rotated.tiltGamma < 0, 'landscape rotation preserves the expected screen yaw sign');
    rotated.dispose();
    setScreenAngle(0);

    FakeDeviceOrientationEvent.requestPermission = async () => 'denied';
    const denied = createInput(new FakeRoot());
    assert.equal(await denied.enableTilt(), false);
    assert.equal(denied.tiltEnabled, false);
    denied.dispose();
    FakeDeviceOrientationEvent.requestPermission = async () => 'granted';
});

test('tilt gracefully falls back when the device API is absent', async () => {
    const previous = globalThis.DeviceOrientationEvent;
    Object.defineProperty(globalThis, 'DeviceOrientationEvent', { configurable: true, value: undefined });
    const input = createInput(new FakeRoot());
    assert.equal(input.tiltSupported, false);
    assert.equal(await input.enableTilt(), false);
    assert.equal(input.tiltActive, false);
    input.dispose();
    Object.defineProperty(globalThis, 'DeviceOrientationEvent', { configurable: true, value: previous });
});

let failures = 0;
for (const [name, callback] of tests) {
    try {
        await callback();
        console.log(`ok - ${name}`);
    }
    catch (error) {
        failures += 1;
        console.error(`FAIL - ${name}`);
        console.error(error);
    }
    for (const input of createdInputs)
        input.dispose();
    createdInputs.clear();
    gamepads = [];
    setScreenAngle(0);
}
if (failures > 0) {
    console.error(`${failures} input test group(s) failed`);
    process.exitCode = 1;
}
else {
    console.log(`all input assertions passed (${tests.length} groups)`);
}
