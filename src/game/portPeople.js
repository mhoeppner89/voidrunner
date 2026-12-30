// Characters share the same poses and props across passenger concourses,
// public rooms and work benches. Only visiting customers consume roster slots.
import {K,paint} from './opusHelixKit.js';
import {P,stool} from './opusHelixProps.js';
import {barFigure} from './barCustomers.js';
import {TASKS,STANCES,castMember,taskHands} from './planetPortPeople.js';

export function placeFigure(stage,cast,who,x,z,yaw,job='talk',{stance,y=0,dress,phase,tag,table,bench,...o}={}){
    const task=TASKS[job],[legs,sink]=STANCES[stance??(job==='work'||job==='marshal'||job==='wrench'?'plant':'stand')];
    const hue=dress?.coat;
    const f=barFigure(stage.look,castMember(who),{phase:phase??cast.length*2.7+1,legs,hands:taskHands(task,!!stage.look.wardrobe),lean:task.lean,
        spine:{slouch:.08+.03*(cast.length%3)},attention:task.attention,move:task.move,...o,
        dress:dress?{...dress,...(typeof hue==='number'?{coat:paint(hue,K.cloth,.16),sleeve:dress.sleeve??hue}:{}),
            ...(typeof dress.vest==='number'?{vest:paint(dress.vest,K.cloth,.2)}:{})}:undefined});
    f.busy=0;f.stage=stage;f.table=table===undefined?undefined:table-sink+.02;f.bench=bench;f.tag=tag;
    f.prop=(task.props??[]).map(draw=>f.hold(draw,stage.look.surface));
    f.root.position.set(x,y+sink,z);f.root.rotation.y=yaw;f.floor=y;
    stage.scene.add(f.root);cast.push(f);
    return f;
}

export function portPerson(set,who,x,z,yaw,job,options={}){
    const {stance,contact}=options;
    const f=placeFigure(set,set.figures,who,x,z,yaw,job,options);
    if(stance==='perch'||stance==='sit')stool(set.b,x,z,stance==='perch'?.69:.38,set.interior?.shell??P.ox);
    set.shadows.push([x,0,z,.47,.42,.71]);
    if(contact){
        set.anchors[contact]=f.mark;
        f.contact=contact;
    }
    return f;
}
