import {t, getLanguage} from './i18n.js';
import {COMMODITIES, GUILD_NAMES, GUILD_RANK_NAMES, LOCATIONS, SHIPS} from './data.js';
import {getRoute, SYSTEMS} from './galaxy.js';
import {shipModel, shipNumber} from './shipInstances.js';
import {equipmentName, EQUIPMENT_RARITIES} from './equipmentCatalog.js';
import {BASE_OUTFIT_ITEMS} from './outfitting.js';
import {RACE_COURSES, raceRankLabel} from './racing.js';
import {formatCredits} from './random.js';
import {communityMemories, keepsake} from './sideStories.js';
import {independentFlight, localThanks} from './pilotLog.js';
import {NAMES} from './barRegulars.js';
import {regularNotes} from './barTales.js';

export function guildBenefit(id, rank) {
    if (!(rank>0)) return '';
    const credits = formatCredits(rank * (id==='bounty' ? 225 : 300));
    switch (id) {
        case 'merchant': return t('Freight base pay +{credits}', {credits});
        case 'mining': return t('Ore contracts · +{credits} base pay and +1 reputation', {credits});
        case 'salvage': return t('Recovery base pay +{credits} · claims up to {count} units', {credits,count:rank+2});
        case 'bounty': return t('Warrant base pay +{credits} · expect escorts', {credits});
        case 'syndicate': return t('Smuggling base pay +{credits} before the risk premium', {credits});
        default: return '';
    }
}

export function settlementDetail(entry, escape) {
    if (entry.rankedUp && entry.rankName) {
        const rank = GUILD_RANK_NAMES[entry.guild]?.indexOf?.(entry.rankName);
        if (rank>0) {
            const unlocks = Object.values(BASE_OUTFIT_ITEMS).filter(i=>i.requiredGuild===entry.guild && i.requiredRank===rank)
                .map(i=>equipmentName(i)+' · '+i.availability.map(port=>LOCATIONS[port].shortName).join(' / '));
            return `<p class="settlement-rank"><b>${t('NEW RANK')} · ${escape(t(entry.rankName))}</b>
                <span>${escape(guildBenefit(entry.guild,rank))}</span>
                ${unlocks.map(line=>`<span>${t('UNLOCKS')} · ${escape(line)}</span>`).join('')}</p>`;
        }
    }
    return '';
}

export function missedBonus(entry) {
    if (!entry.bonusMissed) return '';
    const reason = {early:t('Early delivery window missed'), fragile:t('Cargo damaged'),
        intercept:t('Launched with cargo on a warrant')}[entry.bonusKind];
    return reason ? `<small class="missed-bonus">${reason} · ${t('Bonus missed')} ${formatCredits(entry.bonusMissed)}</small>` : '';
}

export function dockReaction(save,port,escape) {
    const note=localThanks(save,port);
    if (!note) return '';
    const supply=note.kind==='supply';
    const sender=supply ? t('Receiving dock')+' · '+t(COMMODITIES[note.id].name) : note.name || t('Freighter crew');
    let words;
    if (note.shortage==='blockade') words=t('We saw your ship come through and called off the rationing.');
    else if (note.shortage==='strike') words=t('I’d just told the night shift to go home. Let me catch them before they leave.');
    else if (supply) words=t('We were down to our last crate. I’ve got two shifts back at work thanks to you.');
    else words=Math.floor(note.at)%2 ? t('My copilot saved the recording. He keeps playing the bit where you turned up.')
        : t('You should’ve heard the cheer on the bridge when you showed up.');
    return `<div class="dock-notice port-reaction"><b>${escape(sender)}</b><span>${words}</span></div>`;
}

function describe(entry) {
    const place=LOCATIONS[entry.port]?.shortName ?? SYSTEMS[entry.system].name;
    switch (entry.kind) {
        case 'ship': return [t('New ship'),SHIPS[shipModel(entry.id)].name+shipNumber(entry.id),place];
        case 'rescue': return [t('Rescue'),entry.name || t('Freighter crew'),place];
        case 'promotion': return [t('NEW RANK'),t(GUILD_RANK_NAMES[entry.id][entry.rank]),t(GUILD_NAMES[entry.id])];
        case 'supply': return [t('Relief delivery'),t(COMMODITIES[entry.id].name),place];
        case 'mail': return [t('After the Tone'),t(entry.port==='rook'?'Radio log published':'Private delivery'),place];
        case 'passage': {
            const route=getRoute(entry.id);
            return [t('Passage charted'),SYSTEMS[route.fromSystemId].name+' ↔ '+SYSTEMS[route.toSystemId].name,''];
        }
        case 'find': {
            const item=Object.hasOwn(BASE_OUTFIT_ITEMS,entry.id) && BASE_OUTFIT_ITEMS[entry.id];
            return [t(EQUIPMENT_RARITIES[entry.level].name),item ? equipmentName({...item,baseId:entry.id,tier:entry.tier,rarity:entry.level}) : t('Equipment'),place];
        }
    }
}

export function raceClock(seconds) {
    const ticks=Math.round(seconds*100);
    return Math.floor(ticks/6000)+':'+String(Math.floor(ticks/100)%60).padStart(2,'0')+
        (getLanguage()==='de'?',':'.')+String(ticks%100).padStart(2,'0');
}

export function renderPilotLog(save,escape) {
    if (!independentFlight(save)) return '';
    const {player,world}=save;
    const hull=shipModel(player.shipId);
    const notes=world.pilotLog ?? [];
    const letters=communityMemories(save);
    const people=regularNotes(save);
    const courses=Object.values(RACE_COURSES).filter(course=>world.raceRecords?.[course.id]?.bestTime>0);
    const totals=[[t('Contracts'),player.stats.contracts],[t('Kills'),player.stats.kills],
        [t('Passages'),world.discoveredRouteIds?.length ?? 0],[t('Courses won'),courses.filter(c=>world.raceRecords[c.id].bestRank===1).length]];
    return `<div class="pilot-book">
        <header><img src="./art/dock/hulls/${hull}.webp" alt=""><div><small>${t('Pilot log')}</small><strong>${escape(SHIPS[hull].name+shipNumber(player.shipId))}</strong></div>
        ${totals.map(([key,value])=>`<div><small>${key}</small><strong>${value|0}</strong></div>`).join('')}</header>
        ${notes.length ? `<details><summary>${t('Milestones')}<span>${escape(describe(notes.at(-1))[1])}</span></summary>
        ${notes.slice().reverse().map(entry=>{
            const [label,what,where]=describe(entry);
            return `<div class="pilot-entry"><small style="color:${EQUIPMENT_RARITIES[entry.level]?.color ?? '#70e0ed'}">${escape(label)}</small><b>${escape(what)}</b><span>${escape(where)}</span></div>`;
        }).join('')}</details>` : ''}
        ${people.length ? `<details><summary>${t('People')}<span>${people.length}</span></summary>
        ${people.map(p=>`<div class="pilot-entry"><small>${escape(LOCATIONS[p.place].shortName)}</small><b>${escape(NAMES[p.key])}</b><span>${escape(p.text)}</span></div>`).join('')}</details>` : ''}
        ${courses.length ? `<details><summary>${t('Personal bests')}<span>${courses.length} / ${Object.keys(RACE_COURSES).length}</span></summary>
        ${courses.map(c=>{
            const record=world.raceRecords[c.id];
            return `<div class="pilot-entry"><small>${raceClock(record.bestTime)}</small><b>${escape(t(c.title))}</b><span>${record.bestRank?t('Best finish · {rank}',{rank:raceRankLabel(record.bestRank)}):''}</span></div>`;
        }).join('')}</details>` : ''}
        ${letters.length ? `<details class="pilot-letters"><summary>${t('Letters & keepsakes')}<span>${letters.length}</span></summary>
        ${letters.map(m=>`<details><summary>${keepsake(m.icon,m.visits>=2)}${escape(m.label)}<span>${escape(m.name)} · ${escape(LOCATIONS[m.port].shortName)}</span></summary>
          <blockquote>${escape(m.letter)}</blockquote>${m.visits>=2?`<p>${escape(m.text)}</p>`:''}</details>`).join('')}</details>` : ''}
    </div>`;
}
