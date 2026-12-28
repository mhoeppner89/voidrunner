// Lobby authority stays alive between waves. Each wave gets its own, fully
// disposable worker so a cleared field cannot retain a previous level's AI.
import { SquadRun, squadLoadout } from './squadRun.js';
import { getLanguage } from '../i18n.js';

export class SquadHost {
    constructor(onMessage,onFailure,test=false){
        this.emit=onMessage;
        this.fail=onFailure;
        this.round=0;
        this.test=test;
    }
    send(msg){
        if(this.closed)return;
        try{this.receive(msg);}
        catch(error){this.fail(error);}
    }
    receive(msg){
        const {id,type,round}=msg;
        if(type==='open'){
            if(this.run)return;
            this.run=new SquadRun(msg);
            this.publish();
            return;
        }
        const run=this.run;
        if(!run)return;
        const error=code=>this.emit({type:'error',id,code});
        if(type==='join'){
            if(!run.join(id,msg.name,msg.paint,msg.claim,msg.returningId))return error(run.phase==='lobby'?'lobby-full':'lobby-closed');
            run.updateDeadline(Date.now());
            this.emit({type:'assign',id});
            this.publish();
            // The new arrival may have missed the last wave boundary.
            // Everyone needs the same seats if the host now closes the room.
            if(run.wave>0)this.emit({type:'squad-checkpoint',round:this.round,checkpoint:run.checkpoint()});
            return;
        }
        if(type==='command'){
            if(msg.action==='rematch'&&id==='host'&&run.phase==='ended'){
                const [lead,...crew]=run.pilots;
                this.run=new SquadRun({seed:Math.floor(Math.random()*4294967296),name:lead.name,paint:lead.paint,hard:run.hard});
                for(const p of crew)if(!p.away)this.run.join(p.id,p.name,p.paint);
                return this.publish();
            }
            if(msg.action==='squad-start'&&id==='host'){
                if(!run.canStart)return error('loadouts-not-ready');
                return this.launch();
            }
            if(run.command(id,msg.action,msg.args))this.publish();
            else if(msg.action==='squad-run'&&['hull','wingman','fit'].includes(msg.args?.action))
                this.emit({type:'squad-pick-error',id,code:msg.args.action});
            return;
        }
        if(type==='disconnect'&&run.phase!=='playing'){
            run.disconnect(id);
            run.updateDeadline(Date.now());
            return this.publish();
        }
        if(run.phase!=='playing'||type!=='disconnect'&&round!==this.round)return;
        if(type==='rejoin' && run.pilot(id)?.away)return this.publish();
        if(type==='prepare'||type==='ready'){
            if(type==='prepare')this.waiting.delete('host');
            else this.waiting.delete(id);
            return this.tryStart();
        }
        if(type==='timeout'){
            const dropped=[...this.waiting].filter(id=>id!=='host');
            if(!this.simReady||this.waiting.has('host'))return this.fail('Squadron launch timed out.');
            this.emit({type:'timeout',ids:dropped});
            for(const id of dropped)this.send({type:'disconnect',id});
            return;
        }
        if(type==='handoff'||type==='disconnect'){
            const seat=run.pilot(id);
            if(!seat||id==='host')return;
            seat.away=type==='disconnect'||!!msg.away;
            this.waiting.delete(id);
            this.publish();
            this.post({type:'presence',id,away:seat.away,canRejoin:type==='handoff',wake:msg.wake});
            return this.tryStart();
        }
        if(type==='input'&&this.started&&run.pilot(id)&&!run.pilot(id).away){
            this.post({type:'input',id,input:msg.input,delay:msg.delay});
        }
        if(type==='clock'&&this.started)this.post({type:'clock'});
        if(type==='test'&&this.test&&this.started)this.post(msg);
    }
    publish(){
        const run=this.run;
        const state=run.state(this.round);
        const shops=Object.create(null);
        for(const p of run.pilots)shops[p.id]=squadLoadout(p.save);
        this.emit({type:'state',state,shops});
        clearTimeout(this.timer);
        this.scheduleClock();
    }
    scheduleClock(){
        const run=this.run;
        if(run.deadline===undefined||this.closed)return;
        // A countdown tick should never resend four inventories or rebuild
        // the equipment panel under a pilot's finger.
        const ms=Math.max(0,run.deadline-Date.now());
        this.timer=setTimeout(()=>{
            if(this.closed||run!==this.run||run.deadline===undefined)return;
            const now=Date.now();
            if(now>=run.deadline){
                if(run.timeout(now))this.launch();
                else this.publish();
                return;
            }
            this.emit({type:'squad-clock',round:this.round,seconds:Math.ceil((run.deadline-now)/1000)});
            this.scheduleClock();
        },Math.min(ms,ms%1000||1000));
    }
    launch(){
        const roster=this.run.launch();
        if(!roster)return;
        const round=++this.round;
        this.waiting=new Set(roster.filter(p=>!p.away).map(p=>p.id));
        this.pending=[];
        this.started=this.simReady=false;
        this.publish();
        const open={type:'open',seed:this.run.seed,roster,language:getLanguage(),test:this.test};
        const active=()=>!this.closed&&round===this.round&&this.run.phase==='playing';
        const receive=msg=>{
            if(!active())return;
            if(msg.type==='loaded'){
                this.simReady=true;
                return this.tryStart();
            }
            if(msg.type==='finished'){
                this.stop();
                this.run.finish(msg.result);
                this.emit({type:'squad-checkpoint',round,checkpoint:this.run.phase==='lobby'?this.run.checkpoint():null});
                return this.publish();
            }
            if(msg.type==='failure')return this.fail(msg.detail);
            this.emit({...msg,round});
        };
        // Browser source checkouts use the document import map. Module
        // workers have no import map. Packaged builds have rebased imports.
        const local=async()=>{
            try{
                const {SquadSimulation}=await import('./squadSimulation.js');
                if(!active())return;
                const wave=this.local=new SquadSimulation(msg=>receive(structuredClone(msg)));
                await wave.receive(open);
                if(!active())return;
                for(const msg of this.pending??[])void wave.receive(msg);
                this.pending=undefined;
            }catch(e){if(active())this.fail(e);}
        };
        if(!globalThis.document?.documentElement?.hasAttribute('data-packed-models'))return void local();
        try{
            const worker=this.worker=new Worker(new URL('./squadHostWorker.js',import.meta.url),{type:'module',name:'Squadron Run'});
            worker.onmessage=({data})=>{
                if(worker!==this.worker||!active())return;
                if(data.type!=='listening')return receive(data);
                if(!this.pending)return;
                worker.postMessage(open);
                for(const msg of this.pending)worker.postMessage(msg);
                this.pending=undefined;
            };
            worker.onerror=e=>{
                e.preventDefault();
                if(!active()||worker!==this.worker)return;
                if(this.simReady)return this.fail(e.message);
                worker.terminate();this.worker=undefined;
                void local();
            };
        }catch{void local();}
    }
    tryStart(){
        if(!this.started&&this.simReady&&!this.waiting.size){
            this.started=true;
            this.post({type:'begin'});
        }
    }
    post(msg){
        if(this.worker&&this.pending)this.pending.push(msg);
        else if(this.worker)this.worker.postMessage(msg);
        else if(this.local&&this.simReady)void this.local.receive(msg);
        else this.pending?.push(msg);
    }
    stop(){
        clearTimeout(this.timer);
        this.worker?.terminate();
        this.local?.close();
        this.worker=this.local=this.pending=undefined;
    }
    close(){this.closed=true;this.stop();}
}
