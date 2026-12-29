import {dist2} from './driftRules.js';

const FRESH=180*60;

// A cut wreck can tell a late arrival which way a drive burned. Keep just
// the departure, never the pilot's ID, exact course or current coordinates,
// in a receiver packet. A dark ship drifting away leaves no such clue.
export class DriftWake {
    constructor(raid){
        this.raid=raid;
        this.sources=new Map();
        this.marks=new Map();
        this.places=[...raid.chart.sites,...raid.sector.gates];
    }

    pickup(crate,actor){
        if(!crate.site || !this.raid.chart.sites.some(s=>s.id===crate.site))return;
        this.sources.set(actor.id,{site:crate.site,origin:[...crate.position],tick:this.raid.world.tick});
    }

    step(){
        const {tick,match}=this.raid.world;
        for(const [id,source] of this.sources){
            const actor=match.players.get(id)?.actor;
            if(!actor || actor.hull<=0 || tick-source.tick>90*60){this.sources.delete(id);continue;}
            const {origin,site}=source;
            const distance=dist2(origin,actor.position);
            if(distance<360**2)continue;
            this.sources.delete(id);
            if(distance>700**2 || actor.dark && !actor.afterburning && !(actor.driveHeat>=120))continue;
            // Match the observed departure bearing to a *public* landmark.
            // If it points well off the chart, there is no useful lead.
            const [x,y,z]=actor.position, dx=x-origin[0],dy=y-origin[1],dz=z-origin[2];
            let best=Math.cos(Math.PI/6), toward;
            for(const place of this.places){
                if(place.id===site || place.closed)continue;
                const p=place.position;
                const score=((p[0]-origin[0])*dx+(p[1]-origin[1])*dy+(p[2]-origin[2])*dz)/
                    Math.sqrt(dist2(origin,p)*distance);
                if(score>best){best=score;toward=place.id;}
            }
            if(toward)this.marks.set(site,{id,origin,report:{site,toward,tick}});
        }
        for(const [site,mark] of this.marks)if(tick-mark.report.tick>FRESH)this.marks.delete(site);
    }

    read(survey,position,range,clear){
        const {tick}=this.raid.world;
        if(survey.wake && tick-survey.wake.tick>FRESH){
            survey.wake=undefined;
            survey.dirty=true;
        }
        let latest=survey.wake;
        for(const {id,origin,report} of this.marks.values()){
            if(id===survey.id || latest && latest.tick>=report.tick || tick-report.tick>FRESH)continue;
            if(dist2(position,origin)<range*range && clear(origin))latest=report;
        }
        if(latest!==survey.wake){
            survey.wake=latest;
            survey.dirty=true;
            this.raid.notify(survey.id,'trail');
        }
    }
}
