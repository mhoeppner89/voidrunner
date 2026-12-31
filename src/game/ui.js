import {independentFlight} from './pilotLog.js';
import {renderPilotLog, dockReaction, guildBenefit, settlementDetail, missedBonus, raceClock} from './pilotLogView.js';
import {capitalWarning, lossReport} from './combatFeedback.js';
import {communityStory,endingText,storyDecision,keepsake} from './sideStories.js';
import {barPortrait} from './barPortraitArt.js';
import {CAST,castAt,regularId,regularKey,NAMES,ROLES} from './barRegulars.js';
import {chooseRegular,meetRegular,regularConversation} from './barTales.js';
import {frontierReports} from './frontierReports.js';
import {isSurfaceHost, locationCharted, locationTargetable} from './locationTargets.js';
import {warrantRisk} from './warrantPlan.js';
import {shipModel,shipNumber} from './shipInstances.js';
import {marketReport, marketLine} from './marketEvents.js';
import {captainContact, captainConversation} from './captainVisits.js';
import {barStory} from './worldDeeds.js';
import { passageRumour, signalDetails, sitesByRoute } from './passageDiscovery.js';
import {CAPITAL_MARKER_COUNT, ORDNANCE_MARKER_LIMIT} from './capitalMarkerCount.js';
import {cockpitDesignFor,getCockpitDefinition} from './cockpitDefinitions.js';
import { CONTROLLER_ACTIONS, CONTROLLER_BUTTON_LABELS, defaultControllerBindings, normalizeControllerBindings, rebindController, requiredMenuBinding } from './controllerBindings.js';
import {UI_TERMS,socialVenueKey,missionBoardKey} from './interfaceTerms.js';
import {explorationDialogue,explorationJournal,explorationText} from './explorationData.js';
import {distressDialogue,distressJournal,distressText} from './distressData.js';
import {installRetroDisplay,monitorRasterRatio} from './retroDisplay.js';
import {RACE_HULLS} from './raceHulls.js';
import {EQUIPMENT_RARITIES,equipmentName,modifiedWeapon,equipmentBaseId,rarityRank} from './equipmentCatalog.js';
import {equipmentInstallMount, inventoryMounts, normalizeEquipmentInventory} from './equipmentInventory.js';
import {renderEquipmentInventory,bindEquipmentInventory,renderJunkKey,handleJunkSale} from './equipmentUi.js';
import {renderArenaRun} from './arenaRunView.js';
import {FLEET_PAINTS,fleetHullId} from './fleetPaintCatalog.js';
import {PAINT_LAYOUTS,paintPatternsForHull,PAINT_PALETTES,editablePaint,normalizePaintDesign,samePaint,piratePortrait} from './paintDesign.js';
import {SHIP_PAINT_MASKS} from './shipPaintMaskCatalog.js';
import {GUILD_SHIP_PREFERENCES,HOSTILE_REPUTATION,ALLIED_REPUTATION,factionStanding} from './factions.js';
import { CanvasSizeCache, observeView, releaseViewObserver } from './canvasSizeCache.js';
import {cockpitDamageMarkup,CANOPY_APERTURES} from './cockpitDamage.js';
import {RUN_EQUIPMENT_RARITY,RUN_WAVES,OPENING_GUNS,HULL_STAGES,DECISION_STAGES,isPendingDecision,waveAct,readArenaRun,arenaRecord,runScore,runRewardPlan,runHullOffers,runWingmanOffers,WING_ORDERS,WING_ORDER_LABEL,WING_ORDER_SHORT,normalizeWingOrder,wingmanOrder} from './arenaRun.js';
import {MAX_RUN_WINGMEN,PLAYER_FLYABLE_HULLS} from './shipPool.js';
import { dealerOpen, dealerPrice, COMMODITIES, CONCORD_CAPITAL_CLASSES, DOCK_LOCATION_IDS, EQUIPMENT, FACTION_NAMES, GUILD_NAMES, GUILD_RANK_NAMES, guildStanding, dockArtId, LOCATIONS, SHIPS, SYSTEM_MAP_EXTENT, commodityIds, displaySpeed, navLocationIdsForSystem, routeDistanceBetween, ROUTE_DISTANCE_SCALE } from './data.js';
import { GALAXY_SECTORS, JUMP_ROUTES, SYSTEMS, planRoute, routeAvailable } from './galaxy.js';
import { radarWarpFraction } from './radarScope.js';
import { drawRadarMarks } from './radarMarks.js';
export { radarAltitudeTick } from './radarMarks.js';
import { baseSignatureForVariant, ECHO_SECONDS, PULSE_COOLDOWN } from './sensors.js';
import { cargoCapacity, cargoFree, cargoMass, currentProfitableRoutes, denPrice, knownMarketQuotes, liveBid, marketLists, quoteCommodityTrade, SYNDICATE_DEN_FAVOR } from './economy.js';
import { clamp, formatCredits, formatDuration, formatNumber } from './random.js';
import { equipmentUnlocked, getEffectiveShipStats, dockServiceQuote, repaintCost } from './shipStats.js';
import { AMMO_CAPACITY, WEAPON_ORDER, WEAPONS, TRACKING_LASER, LAUNCHERS, weaponForOutfit, launcherForOutfit, weaponRange, weaponShotDamage, weaponIdForOutfit, launcherMagazineEntries, weaponOwned } from './weapons.js';
import {portLife} from './portLife.js';
import {waitingLetter,crewLetter} from './crewStories.js';
import {portWire,patrolCorrespondence} from './portWire.js';
import {answerPatrolLetter} from './patrolRecords.js';
import {crewAvailable, crewShare, crewOffers, wingSeats, eligibleHulls, deductible, wingPurchase} from './careerCrew.js';
import { TIER_LABELS, TEMPERAMENT_LABELS } from './pilots.js';
import {equipmentIcon, dockEquipmentIcon, commodityIcon} from './itemIcons.js';
import {FullscreenUI, installStripMarkup, updateStripMarkup, careerFileKeys} from './fullscreenUi.js';
import {uiIcon,hiddenTouchIcon} from './uiIcons.js';
import {magazineLabel,equipmentStatChanges} from './equipmentStatPresentation.js';
import { shipTopDownProfile, shipProfilePath } from './shipTopDownProfile.js';
import { aimAssistMode, defaultSettings, saveGame } from './save.js';
import { getLanguage, t } from './i18n.js';
import { PaintedCockpit, hasPaintedCockpit, paintedCockpitAssets } from './cockpitArtwork.js';
import {storyPeople,storyConversation,storyObjective,finishStoryScene,COPY,storyCargo} from './storyCampaign.js';
import { BAR_MESSAGES, CAIRN_LEAD, LOCAL_CONTRACT_CATALOG } from './localContracts.js';
import { ADVENTURE_DIALOGUES, dialogueText } from './adventureDialogues.js';
import { HULL_TRADE_IN_RATE, quoteShipTrade } from './shipTrade.js';
import { LOADOUT_KEYS, HARDPOINT_SPECS, OUTFIT_ITEMS, OUTFIT_ITEM_IDS, fittingBudget, resaleValue, itemAvailable, itemFitsMount, loadoutFor, quoteOutfitting } from './outfitting.js';
import { careerNetWorth, playerStrengthValue, storyReadiness } from './playerStrength.js';
import { dangerLabel, liveRegion } from './careerDanger.js';
import { barMessagesAt, hearBarMessage, contractRegionDanger, guildJoinCost, guildWork, warrantFormation, missionAvailableThroughGate, missionBriefing, missionTargetId, missionTitle } from './missions.js';
import { getTutorialQuest, isTutorialActive, tutorialCampaignSummary, tutorialCardContent, tutorialGuide, tutorialDialogue, tutorialPeople, tutorialConversation, tutorialContentUnlocked, tutorialGateOpen, tutorialTradePrice, tutorialLaunchBlock, TUTORIAL_MINING_CONTRACT_ID, TUTORIAL_MARA_CALL_MIN_COMBAT_VALUE, SURVEY_MIN_NET_WORTH } from './tutorialCampaign.js';
import { canMineWithHull, DRONE_BAY_CAPACITY, DRONE_TYPES, droneBayLayoutFor } from './droneData.js';
function dockHullDamage(player) {
    const missing = getEffectiveShipStats(player).hull - player.hull;
    return missing > .001 ? {missing, fraction: missing / (player.hull + missing), impacts: player.hullImpacts, id: player.shipId} : null;
}
const WARM_IMAGE_TIMEOUT_MS = 5000;
const cockpitPolygonContains=(points,x,y)=>{
    let inside=false;
    for(let i=0,j=points.length-1;i<points.length;j=i++){
        const a=points[i],b=points[j];
        if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;
    }
    return inside;
};
// Match the existing CSS cutout that removes Lancer's inner painted struts.
const LANCER_CANOPY_OPENING=[[10,49],[15,27],[43,7],[47,6],[50,12],[53,6],[57,7],[85,27],[90,49],[82,63],[66,68],[50,64],[34,68],[18,63]];
const settleWarmupPromise = (promise, fallback = false, timeoutMs = WARM_IMAGE_TIMEOUT_MS) => new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
        if (settled)
            return;
        settled = true;
        resolve(fallback);
    }, timeoutMs);
    Promise.resolve(promise).then((value) => {
        if (settled)
            return;
        settled = true;
        clearTimeout(timer);
        resolve(value);
    }, () => {
        if (settled)
            return;
        settled = true;
        clearTimeout(timer);
        resolve(fallback);
    });
});
const loadoutGroupDemand=(loadout,mountId)=>{
    const group=loadout.fireGroups?.assignments?.[mountId] ?? 'A';
    const hull=Object.values(HARDPOINT_SPECS).find(spec=>spec.guns.some(m=>m.id===mountId));
    return (hull?.guns ?? []).reduce((sum,m,i)=>{
        const w=WEAPONS[weaponIdForOutfit(loadout.guns[i])];
        return sum+(w && (loadout.fireGroups?.assignments?.[m.id] ?? 'A')===group?w.energyCost/w.cooldown:0);
    },0);
};
const storyPriceNote = job => t('Includes {amount} premium',{amount:formatCredits(job.storyPremium)});
const escapeHtml = (value) => value.replace(/[&<>'"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[char]);
const percent = (value, max) => (max <= 0 ? 0 : Math.max(0, Math.min(100, (value / max) * 100)));
// Assigning the same textContent still replaces its text node. Reflected
// attributes likewise notify the browser even when a monitor hasn't changed.
const setHudBar = (element, value) => {
    if (!element) return;
    const percent = Math.max(0, Math.min(100, value));
    if (element.hudBarPercent !== percent) {
        element.style.width = `${percent}%`;
        element.hudBarPercent = percent;
    }
};
// Write into the text node already on screen. Replacing it is a child-list
// change, and the page's :has() rules then restyle the whole cockpit.
const setHudText = (element, value) => {
    if (!element) return;
    const text = element.firstChild;
    if (value && typeof value === 'string' && text?.nodeType === 3 && text.data && !text.nextSibling) {
        if (text.data !== value) text.data = value;
    }
    else if (element.textContent !== value) element.textContent = value;
};
const setHudAttribute = (element, name, value) => {
    if (element && element.getAttribute(name) !== value) element.setAttribute(name, value);
};
const setHudTitle = (element, value) => {
    if (element && element.title !== value) element.title = value;
};
// A claim counts cuts. Rin waits for the cargo to reach the ship. Only
// shade the portion of a load that belongs to the selected deposit.
export function miningInstrument(model,drones) {
    const target=model.target,rock=target?.mining;
    // On approach the meaningful number is distance. Only show extraction
    // controls and yield once the deposit is resolved and the drive is off.
    const action=drones.action??{},code=action.code;
    const driving=model.autopilot || code==='hyperdrive';
    if (rock && (!target.scanned || driving)) {
        const status=target.distance>rock.scanRange && !target.scanned
            ? t('SCAN AT {range} km',{range:rock.scanRange}) : driving?t('HYPERDRIVE'):t('SCANNING…');
        return {approach:true,title:rock.marker || (target.scanned ? t(rock.gold?'GOLD VEIN':'ORE') : t('MINERAL SCAN')),
            value:formatNumber(target.distance)+' km',status,hold:'',total:0,complete:false,full:false};
    }
    const inbound=rock && drones.targetId!==rock.id ? 0 : drones.inboundCargo??0;
    const total=rock?.total??0;
    const delivered=total ? Math.min(total,rock.delivered??Math.max(0,rock.cut-inbound)) : 0;
    const pending=total ? Math.min(inbound,total-delivered) : 0;
    const cargo=Math.round(model.cargo??0),capacity=model.cargoCapacity??0;
    const full=code==='cargo-full'||capacity>0 && cargo>=capacity;
    const low=capacity>0 && (cargo>=capacity*.9 || capacity-cargo<total-delivered);
    const complete=total>0 && delivered>=total;
    const running=drones.phase==='running';
    let status;
    if(drones.phase==='recalling')status=t('RETURNING');
    else if(full)status=t('CARGO FULL');
    else if(complete)status=t('QUOTA MET');
    else if(!running && ['no-stock','no-miners','no-bay','no-mining-bay'].includes(code))status=t('NO MINERS');
    else if(code==='out-of-range')status=t('CLOSE TO {range} km',{range:action.range});
    else if(inbound && !drones.running)status=t('IN TRANSIT');
    else if(running)status=t('MINING');
    else if(action.ok)status=t('START MINING');
    else status=action.label??'';
    return {total,delivered,pending,status,full,complete,
        title:!rock?t('IN TRANSIT'):rock.gold?t('GOLD VEIN'):t(total?'ORE':'ORE LEFT'),
        value:String(total?delivered:rock?.remaining??inbound),
        hold:low&&!full&&status.length<=11?cargo+'/'+capacity:''};
}

const sortieImpactMarkup = (item, before = {}, after = {}) => {
    if (!item || item.category === 'gun' || item.category === 'launcher' || item.category === 'turret')
        return '';
    const value = (key, digits = 0) => {
        const number = key === 'maxSpeed' ? displaySpeed(after[key]) : Number(after[key]);
        return Number.isFinite(number) ? number.toFixed(digits) : '—';
    };
    const previous = (key, digits = 0) => {
        const number = key === 'maxSpeed' ? displaySpeed(before[key]) : Number(before[key]);
        return Number.isFinite(number) ? number.toFixed(digits) : '—';
    };
    const lines = {
        'capacitor-bank': t('Longer firing window: capacitor {before} → {after}; reactor output {output}%', { before: previous('energyCapacity'), after: value('energyCapacity'), output: Math.round((after.reactorOutput / Math.max(0.001, before.reactorOutput || after.reactorOutput)) * 100) }),
        'sustained-reactor': t('More sustained fire: reactor output {before} → {after}; capacitor reserve stays {reserve}.', { before: previous('reactorOutput'), after: value('reactorOutput'), reserve: value('energyCapacity') }),
        'recovery-shield': t('Shorter recovery windows: shield capacity {before} → {after}; recharge {multiplier}×.', { before: previous('shield'), after: value('shield'), multiplier: (after.shieldRechargeMultiplier ?? 1).toFixed(2) }),
        'shield-mk2': t('More damage buffered before a repair: shield {before} → {after}.', { before: previous('shield'), after: value('shield') }),
        'armor-mk2': t('More damage survives after shields fail: hull {before} → {after}.', { before: previous('hull'), after: value('hull') }),
        'engine-mk2': t('Longer attack passes: speed {before} → {after}; boost energy {energy}×.', { before: previous('maxSpeed'), after: value('maxSpeed'), energy: (after.burnEnergyMultiplier ?? 1).toFixed(2) }),
        'thrusters-mk2': t('Tighter evasion: turning {before} → {after}; speed {speed} km/s.', { before: previous('angularAcceleration', 2), after: value('angularAcceleration', 2), speed: value('maxSpeed') }),
        'radar-mk2': t('Earlier contact and safer scans: radar {before} → {after} km; scan {scanBefore} → {scanAfter} km.', { before: previous('radarRange'), after: value('radarRange'), scanBefore: previous('scanRange'), scanAfter: value('scanRange') }),
        'cargo-pods': t('More earning capacity per run: cargo {before} → {after} mass.', { before: previous('cargo'), after: value('cargo') }),
        'salvage-mk2': t('Break wreckage faster: salvage impact {beforeRate} → {rate}×; drone recovery range {beforeRange} → {range} km.', { beforeRange: previous('salvageRange'), range: value('salvageRange'), beforeRate: (before.salvageRate ?? 1).toFixed(2), rate: (after.salvageRate ?? 1).toFixed(2) }),
    }[item.id];
    return lines ? `<aside class="fit-impact"><b>${t('SORTIE IMPACT')}</b><span>${escapeHtml(lines)}</span></aside>` : '';
};
const observerTime = (seconds) => {
    const total = Math.max(0, Number(seconds) || 0);
    let minutes = Math.floor(total / 60);
    let remaining = total - minutes * 60;
    if (remaining >= 59.95) {
        minutes += 1;
        remaining = 0;
    }
    return `${String(minutes).padStart(2, '0')}:${remaining.toFixed(1).padStart(4, '0')}`;
};
// Every dock screen resolves through one explicit art record. This keeps minor
// ports on their dedicated mission terminals and prevents a missing plate from
// silently falling back to an unrelated concourse image.

const DOCK_ART_BY_LOCATION = Object.freeze({
    'wardstone-wardstone-keep': Object.freeze({
        concourse: './art/locations/simplified/concourse-wardstone-hd-clean-v16.webp',
        bar: './art/locations/simplified/mission-wardstone-hd-clean-v15.webp',
        market: './art/locations/simplified/market-wardstone-hd-clean-v16.webp',
    }),
    'whitewater-loadout': Object.freeze({
        concourse: './art/locations/simplified/concourse-whitewater-hd-clean-v16.webp',
        bar: './art/locations/simplified/bar-whitewater-hd-clean-v15.webp',
        market: './art/locations/simplified/market-whitewater-hd-clean-v16.webp',
    }),
    'lumen-lumen-promenade': Object.freeze({
        concourse: './art/locations/simplified/concourse-lumen-hd-clean-v15.webp',
        bar: './art/locations/simplified/bar-lumen-hd-clean-v15.webp',
        market: './art/locations/simplified/market-lumen-hd-clean-v16.webp',
    }),
    'braidwater-locks': Object.freeze({
        concourse: './art/locations/simplified/concourse-braidwater-hd-clean-v15.webp',
        bar: './art/locations/simplified/mission-braidwater-hd-clean-v16.webp',
        market: './art/locations/simplified/market-braidwater-hd-clean-v16.webp',
    }),
    'common-tank-pier': Object.freeze({
        concourse: './art/locations/simplified/concourse-common-tank-hd-clean-v16.webp',
        bar: './art/locations/simplified/mission-common-tank-hd-clean-v15.webp',
        market: './art/locations/simplified/market-common-tank-hd-clean-v16.webp',
    }),
    'beacon-hold': Object.freeze({
        concourse: './art/locations/simplified/concourse-beacon-hd-clean-v15.webp',
        bar: './art/locations/simplified/mission-beacon-hd-clean-v15.webp',
        market: './art/locations/simplified/market-beacon-hd-clean-v16.webp',
    }),
    'clean-berth': Object.freeze({
        concourse: './art/locations/simplified/concourse-clean-berth-hd-clean-v15.webp',
        bar: './art/locations/simplified/mission-clean-berth-hd-clean-v15.webp',
        market: './art/locations/simplified/market-clean-berth-hd-clean-v16.webp',
    }),
    'harrow-range-office': Object.freeze({
        concourse: './art/locations/simplified/concourse-harrow-range-hd-clean-v16.webp',
        bar: './art/locations/simplified/bar-harrow-range-hd-clean-v15.webp',
        market: './art/locations/simplified/market-harrow-range-hd-clean-v15.webp',
    }),
    'injector-bank': Object.freeze({
        concourse: './art/locations/simplified/concourse-injector-hd-clean-v16.webp',
        bar: './art/locations/simplified/mission-injector-hd-clean-v16.webp',
        market: './art/locations/simplified/market-injector-hd-clean-v16.webp',
    }),
    'lazaret-lazaret-annex': Object.freeze({
        concourse: './art/locations/simplified/concourse-lazaret-hd-clean-v16.webp',
        bar: './art/locations/simplified/mission-lazaret-hd-clean-v15.webp',
        market: './art/locations/simplified/market-lazaret-hd-clean-v16.webp',
    }),
    'reserve-collar': Object.freeze({
        concourse: './art/locations/simplified/concourse-reserve-collar-hd-clean-v15.webp',
        bar: './art/locations/simplified/mission-reserve-collar-hd-clean-v15.webp',
        market: './art/locations/simplified/market-reserve-collar-hd-clean-v16.webp',
    }),
    'triskel-triskel-annex': Object.freeze({
        concourse: './art/locations/simplified/concourse-triskel-hd-clean-v15.webp',
        bar: './art/locations/simplified/bar-triskel-hd-clean-v15.webp',
        market: './art/locations/simplified/market-triskel-hd-clean-v16.webp',
    }),
    'ember-drift-ember-quarry': Object.freeze({
        concourse: './art/locations/simplified/concourse-ember-hd-clean-v16.webp',
        bar: './art/locations/simplified/mission-ember-hd-clean-v15.webp',
        market: './art/locations/simplified/market-ember-hd-clean-v16.webp',
    }),
    'ringflame-coldtrap-gasworks': Object.freeze({
        concourse: './art/locations/simplified/concourse-coldtrap-hd-clean-v15.webp',
        bar: './art/locations/simplified/mission-coldtrap-hd-clean-v15.webp',
        market: './art/locations/simplified/market-coldtrap-hd-clean-v16.webp',
    }),
    'ringflame-ringflame-works': Object.freeze({
        concourse: './art/locations/simplified/concourse-ringflame-hd-clean-v16.webp',
        bar: './art/locations/simplified/mission-ringflame-hd-clean-v15.webp',
        market: './art/locations/simplified/market-ringflame-hd-clean-v15.webp',
    }),
    'sable-cut-sable-stockade': Object.freeze({
        concourse: './art/locations/simplified/concourse-sable-hd-clean-v15.webp',
        bar: './art/locations/simplified/mission-sable-hd-clean-v15.webp',
        market: './art/locations/simplified/market-sable-hd-clean-v16.webp',
    }),
    'farwatch-farwatch-observatory': Object.freeze({
        concourse: './art/locations/simplified/concourse-farwatch-hd-clean-v16.webp',
        bar: './art/locations/simplified/mission-farwatch-hd-clean-v16.webp',
        market: './art/locations/simplified/market-farwatch-hd-clean-v16.webp',
    }),
    'hushstep-torchwell': Object.freeze({
        concourse: './art/locations/simplified/concourse-torchwell-hushstep-hd-clean-v16.webp',
        bar: './art/locations/simplified/bar-torchwell-hushstep-hd-clean-v15.webp',
        market: './art/locations/simplified/market-torchwell-hushstep-hd-clean-v15.webp',
    }),
    'morrow-morrow-gardens': Object.freeze({
        concourse: './art/locations/simplified/concourse-morrow-gardens-hd-clean-v16.webp',
        bar: './art/locations/simplified/mission-morrow-gardens-hd-clean-v16.webp',
        market: './art/locations/simplified/market-morrow-gardens-hd-clean-v16.webp',
    }),
    'morrow-saffron-orchard': Object.freeze({
        concourse: './art/locations/simplified/concourse-saffron-hd-clean-v16.webp',
        bar: './art/locations/simplified/mission-saffron-hd-clean-v16.webp',
        market: './art/locations/simplified/market-saffron-hd-clean-v15.webp',
    }),
    'parallax-parallax-observatory': Object.freeze({
        concourse: './art/locations/simplified/concourse-parallax-hd-clean-v15.webp',
        bar: './art/locations/simplified/mission-parallax-hd-clean-v15.webp',
        market: './art/locations/simplified/market-parallax-hd-clean-v16.webp',
    }),
    'unmoored-assembly': Object.freeze({
        concourse: './art/locations/simplified/concourse-unmoored-hd-clean-v15.webp',
        bar: './art/locations/simplified/bar-unmoored-hd-clean-v15.webp',
        market: './art/locations/simplified/market-unmoored-hd-clean-v16.webp',
    }),
    'ironlock-ironlock-stockade': Object.freeze({
        concourse: './art/locations/simplified/concourse-ironlock-hd-clean-v15.webp',
        bar: './art/locations/simplified/mission-ironlock-hd-clean-v15.webp',
        market: './art/locations/simplified/market-ironlock-hd-clean-v16.webp',
    }),
    'saltvault-saltvault-stockade': Object.freeze({
        concourse: './art/locations/simplified/concourse-saltvault-hd-clean-v16.webp',
        bar: './art/locations/simplified/mission-saltvault-hd-clean-v15.webp',
        market: './art/locations/simplified/market-saltvault-hd-clean-v16.webp',
    }),
    'truce-mooring': Object.freeze({
        concourse: './art/locations/simplified/concourse-truce-hd-clean-v16.webp',
        bar: './art/locations/simplified/bar-truce-hd-clean-v15.webp',
        market: './art/locations/simplified/market-truce-hd-clean-v16.webp',
    }),
    'last-light-observatory': Object.freeze({
        concourse: './art/locations/simplified/concourse-last-light-hd-clean-v15.webp',
        bar: './art/locations/simplified/bar-last-light-hd-clean-v15.webp',
        market: './art/locations/simplified/market-last-light-hd-clean-v15.webp',
    }),
    'millpond-storage': Object.freeze({
        concourse: './art/locations/simplified/concourse-millpond-hd-clean-v16.webp',
        bar: './art/locations/simplified/mission-millpond-hd-clean-v16.webp',
        market: './art/locations/simplified/market-millpond-hd-clean-v16.webp',
    }),
    'verdant-verdant-reserve': Object.freeze({
        concourse: './art/locations/simplified/concourse-verdant-hd-clean-v16.webp',
        bar: './art/locations/simplified/bar-verdant-hd-clean-v15.webp',
        market: './art/locations/simplified/market-verdant-hd-clean-v16.webp',
    }),
    'claim-step': Object.freeze({
        concourse: './art/locations/simplified/concourse-claim-step-hd-clean-v16.webp',
        bar: './art/locations/simplified/mission-claim-step-hd-clean-v16.webp',
        market: './art/locations/simplified/market-claim-step-hd-clean-v16.webp',
    }),
    'slatefall-slatefall-quarry': Object.freeze({
        concourse: './art/locations/simplified/concourse-slatefall-hd-clean-v16.webp',
        bar: './art/locations/simplified/mission-slatefall-hd-clean-v15.webp',
        market: './art/locations/simplified/market-slatefall-hd-clean-v16.webp',
    }),
    'oath-quay': Object.freeze({
        concourse: './art/locations/simplified/concourse-oath-hd-clean-v3.webp',
        bar: './art/locations/simplified/mission-oath-hd-clean-v3.webp',
        market: './art/locations/simplified/market-oath-hd-clean-v3.webp',
    }),
    'stringer-freight-pier': Object.freeze({
        concourse: './art/locations/simplified/concourse-stringer-hd-clean-v3.webp',
        bar: './art/locations/simplified/mission-stringer-hd-clean-v3.webp',
        market: './art/locations/simplified/market-stringer-hd-clean-v3.webp',
    }),
    'handshake-pier': Object.freeze({
        concourse: './art/locations/simplified/concourse-handshake-hd-clean-v3.webp',
        bar: './art/locations/simplified/mission-handshake-hd-clean-v3.webp',
        market: './art/locations/simplified/market-handshake-hd-clean-v3.webp',
    }),
    'tripoint-tripoint-relay': Object.freeze({
        concourse: './art/locations/simplified/concourse-tripoint-hd-clean-v3.webp',
        bar: './art/locations/simplified/mission-tripoint-hd-clean-v3.webp',
        market: './art/locations/simplified/market-tripoint-hd-clean-v3.webp',
    }),
    'baseline-depot': Object.freeze({
        concourse: './art/locations/simplified/concourse-baseline-hd-clean-v3.webp',
        bar: './art/locations/simplified/mission-baseline-hd-clean-v3.webp',
        market: './art/locations/simplified/market-baseline-hd-clean-v3.webp',
    }),
    'boreal-boreal': Object.freeze({
        concourse: './art/locations/simplified/concourse-boreal-fracture-hd-clean-v3.webp',
        bar: './art/locations/simplified/bar-boreal-fracture-hd-clean-v3.webp',
        market: './art/locations/simplified/market-boreal-fracture-hd-clean-v3.webp',
    }),
    'dovetail-cooperative-plant': Object.freeze({
        concourse: './art/locations/simplified/concourse-dovetail-hd-clean-v3.webp',
        bar: './art/locations/simplified/mission-dovetail-hd-clean-v3.webp',
        market: './art/locations/simplified/market-dovetail-hd-clean-v3.webp',
    }),
    'rivet-yard': Object.freeze({
        concourse: './art/locations/simplified/concourse-rivet-hd-clean-v3.webp',
        bar: './art/locations/simplified/bar-rivet-hd-clean-v3.webp',
        market: './art/locations/simplified/market-rivet-hd-clean-v3.webp',
    }),
    'sawline-depot': Object.freeze({
        concourse: './art/locations/simplified/concourse-sawline-hd-clean-v3.webp',
        bar: './art/locations/simplified/mission-sawline-hd-clean-v3.webp',
        market: './art/locations/simplified/market-sawline-hd-clean-v3.webp',
    }),
    'shorecall-clinic': Object.freeze({
        concourse: './art/locations/simplified/concourse-shorecall-hd-clean-v3.webp',
        bar: './art/locations/simplified/mission-shorecall-hd-clean-v3.webp',
        market: './art/locations/simplified/market-shorecall-hd-clean-v3.webp',
    }),
    'towline-exchange': Object.freeze({
        concourse: './art/locations/simplified/concourse-towline-hd-clean-v3.webp',
        bar: './art/locations/simplified/mission-towline-hd-clean-v3.webp',
        market: './art/locations/simplified/market-towline-hd-clean-v3.webp',
    }),
    'vireo-vireo-quarantine-annex': Object.freeze({
        concourse: './art/locations/simplified/concourse-vireo-hd-clean-v3.webp',
        bar: './art/locations/simplified/mission-vireo-hd-clean-v3.webp',
        market: './art/locations/simplified/market-vireo-hd-clean-v3.webp',
    }),
    'netloft-workshop': Object.freeze({
        concourse: './art/locations/simplified/concourse-netloft-hd-clean-v2.webp',
        bar: './art/locations/simplified/mission-netloft-hd-clean-v2.webp',
        market: './art/locations/simplified/market-netloft-hd-clean-v2.webp',
    }),
    'siltbank-colony': Object.freeze({
        concourse: './art/locations/simplified/concourse-siltbank-hd-clean-v2.webp',
        bar: './art/locations/simplified/mission-siltbank-hd-clean-v2.webp',
        market: './art/locations/simplified/market-siltbank-hd-clean-v2.webp',
    }),
    'tideglass-cooperative': Object.freeze({
        concourse: './art/locations/simplified/concourse-tideglass-hd-clean-v2.webp',
        bar: './art/locations/simplified/mission-tideglass-hd-clean-v2.webp',
        market: './art/locations/simplified/market-tideglass-hd-clean-v2.webp',
    }),
    'weir-exchange': Object.freeze({
        concourse: './art/locations/simplified/concourse-weir-hd-clean-v2.webp',
        bar: './art/locations/simplified/mission-weir-hd-clean-v2.webp',
        market: './art/locations/simplified/market-weir-hd-clean-v2.webp',
    }),
    'bonded-pier': Object.freeze({
        concourse: './art/locations/simplified/concourse-bonded-hd-clean-v2.webp',
        bar: './art/locations/simplified/mission-bonded-hd-clean-v2.webp',
        market: './art/locations/simplified/market-bonded-hd-clean-v2.webp',
    }),
    'kestrel-shelter': Object.freeze({
        concourse: './art/locations/simplified/concourse-kestrel-hd-clean-v2.webp',
        bar: './art/locations/simplified/bar-kestrel-hd-clean-v4.webp',
        market: './art/locations/simplified/market-kestrel-hd-clean-v2.webp',
    }),
    'march-cipher-relay': Object.freeze({
        concourse: './art/locations/simplified/concourse-cipher-hd-clean-v2.webp',
        bar: './art/locations/simplified/mission-cipher-hd-clean-v2.webp',
        market: './art/locations/simplified/market-cipher-hd-clean-v2.webp',
    }),
    'spindle-spindle-exchange': Object.freeze({
        concourse: './art/locations/simplified/concourse-spindle-hd-clean-v2.webp',
        bar: './art/locations/simplified/mission-spindle-hd-clean-v2.webp',
        market: './art/locations/simplified/market-spindle-hd-clean-v2.webp',
    }),
    'march-needlepoint-relay': Object.freeze({
        concourse: './art/locations/simplified/concourse-needlepoint-hd-clean-v2.webp',
        bar: './art/locations/simplified/mission-needlepoint-hd-clean-v2.webp',
        market: './art/locations/simplified/market-needlepoint-hd-clean-v2.webp',
    }),
    'keelworks-keelworks-yard': Object.freeze({
        concourse: './art/locations/simplified/concourse-keelworks-hd-clean-v2.webp',
        bar: './art/locations/simplified/bar-keelworks-hd-clean-v4.webp',
        market: './art/locations/simplified/market-keelworks-hd-clean-v3.webp',
    }),
    'march-resolute-garrison': Object.freeze({
        concourse: './art/locations/simplified/concourse-resolute-hd-clean-v2.webp',
        bar: './art/locations/simplified/mission-resolute-hd-clean-v3.webp',
        market: './art/locations/simplified/market-resolute-hd-clean-v2.webp',
    }),
    'argent-argent': Object.freeze({
        concourse: './art/locations/simplified/concourse-argent-shipworks-hd-clean-v2.webp',
        bar: './art/locations/simplified/bar-argent-shipworks-hd-clean-v2.webp',
        market: './art/locations/simplified/market-argent-shipworks-hd-clean-v2.webp',
    }),
    'foundry-exchange': Object.freeze({
        concourse: './art/locations/simplified/concourse-foundry-hd-clean-v2.webp',
        bar: './art/locations/simplified/mission-foundry-hd-clean-v3.webp',
        market: './art/locations/simplified/market-foundry-hd-clean-v2.webp',
    }),
    'bulwark-bulwark-garrison': Object.freeze({
        concourse: './art/locations/simplified/concourse-bulwark-garrison-hd-clean-v2.webp',
        bar: './art/locations/simplified/mission-bulwark-garrison-hd-clean-v2.webp',
        market: './art/locations/simplified/market-bulwark-garrison-hd-clean-v2.webp',
    }),
    'bulwark-sentinel-anchorage': Object.freeze({
        concourse: './art/locations/simplified/concourse-sentinel-hd-clean-v2.webp',
        bar: './art/locations/simplified/mission-sentinel-hd-clean-v3.webp',
        market: './art/locations/simplified/market-sentinel-hd-clean-v2.webp',
    }),
    'drifthead-terminal': Object.freeze({
        concourse: './art/locations/simplified/concourse-drifthead-hd-clean-v2.webp',
        bar: './art/locations/simplified/mission-drifthead-hd-clean-v2.webp',
        market: './art/locations/simplified/market-drifthead-hd-clean-v2.webp',
    }),
    'highglass-gallery': Object.freeze({
        concourse: './art/locations/simplified/concourse-highglass-hd-clean-v2.webp',
        bar: './art/locations/simplified/bar-highglass-hd-clean-v3.webp',
        market: './art/locations/simplified/market-highglass-hd-clean-v2.webp',
    }),
    'march-horizon-terraces': Object.freeze({
        concourse: './art/locations/simplified/concourse-horizon-hd-clean-v2.webp',
        bar: './art/locations/simplified/bar-horizon-hd-clean-v2.webp',
        market: './art/locations/simplified/market-horizon-hd-clean-v2.webp',
    }),
    'aperture-exchange': Object.freeze({
        concourse: './art/locations/simplified/concourse-aperture-hd-clean-v3.webp',
        bar: './art/locations/simplified/mission-aperture-hd-clean-v3.webp',
        market: './art/locations/simplified/market-aperture-hd-clean-v3.webp',
    }),
    'march-crosswind-exchange': Object.freeze({
        concourse: './art/locations/simplified/concourse-crosswind-hd-clean-v2.webp',
        bar: './art/locations/simplified/bar-crosswind-hd-clean-v3.webp',
        market: './art/locations/simplified/market-crosswind-hd-clean-v2.webp',
    }),
    'march-lantern-promenade': Object.freeze({
        concourse: './art/locations/simplified/concourse-lantern-hd-clean-v2.webp',
        bar: './art/locations/simplified/bar-lantern-hd-clean-v4.webp',
        market: './art/locations/simplified/market-lantern-hd-clean-v2.webp',
    }),
    'turntable-mooring': Object.freeze({
        concourse: './art/locations/simplified/concourse-turntable-hd-clean-v2.webp',
        bar: './art/locations/simplified/mission-turntable-hd-clean-v2.webp',
        market: './art/locations/simplified/market-turntable-hd-clean-v2.webp',
    }),
    'march-breakwater-bastion': Object.freeze({
        concourse: './art/locations/simplified/concourse-breakwater-hd-clean-v2.webp',
        bar: './art/locations/simplified/mission-breakwater-hd-clean-v2.webp',
        market: './art/locations/simplified/market-breakwater-hd-clean-v2.webp',
    }),
    helix: Object.freeze({
        concourse: './art/locations/v3/helix-hd-v1.png',
        bar: './art/locations/v3/bar-helix-hd-v1.png',
        market: './art/locations/v3/market-helix-hd-v1.png',
    }),
    rook: Object.freeze({
        concourse: './art/locations/v3/rook-hd-v1.png',
        bar: './art/locations/v3/bar-rook-hd-v1.png',
        market: './art/locations/v3/market-rook-hd-v1.png',
    }),
    vesper: Object.freeze({
        concourse: './art/locations/v3/vesper.png',
        bar: './art/locations/v3/bar-vesper-hd-v1.png',
        market: './art/locations/v3/market-vesper-hd-v1.png',
    }),
    azure: Object.freeze({
        concourse: './art/locations/v3/azure-hd-v1.png',
        bar: './art/locations/v3/bar-azure-hd-v1.png',
        market: './art/locations/v3/market-azure-hd-v1.png',
    }),
    cairn: Object.freeze({
        concourse: './art/locations/v6/concourse-cairn-hd-v2.png',
        bar: './art/locations/v6/mission-cairn-hd-v1.png',
    }),
    'meridian-prime': Object.freeze({
        concourse: './art/locations/v6/concourse-meridian-prime-hd-v2.png',
        bar: './art/locations/v5/bar-meridian-prime-hd-v1.png',
        market: './art/locations/v5/market-meridian-prime-hd-v1.png',
    }),
    'crownlight-city': Object.freeze({
        concourse: './art/locations/v7/concourse-crownlight-hd-clean-v2.png',
        bar: './art/locations/v7/mission-crownlight-hd-clean-v2.png',
        market: './art/locations/v7/market-crownlight-hd-clean-v2.png',
    }),
    'serein-colony': Object.freeze({
        concourse: './art/locations/v7/concourse-serein-hd-clean-v2.png',
        bar: './art/locations/v7/bar-serein-hd-clean-v3.png',
        market: './art/locations/v7/market-serein-hd-clean-v2.png',
    }),
    'glass-wash-clinic': Object.freeze({
        concourse: './art/locations/v7/concourse-glass-wash-hd-clean-v2.png',
        bar: './art/locations/v7/mission-glass-wash-hd-clean-v2.png',
        market: './art/locations/v7/market-glass-wash-hd-clean-v2.png',
    }),
    argent: Object.freeze({
        concourse: './art/locations/v6/concourse-argent-hd-v2.png',
        bar: './art/locations/v6/bar-argent-hd-v2.png',
        market: './art/locations/v6/market-argent-hd-v2.png',
    }),
    'anvil-anvil-assembly-yard': Object.freeze({
        concourse: './art/locations/v7/concourse-anvil-hd-clean-v2.png',
        bar: './art/locations/v7/mission-anvil-hd-clean-v2.png',
        market: './art/locations/v7/market-anvil-hd-clean-v2.png',
    }),
    'gatehouse-twelve': Object.freeze({
        concourse: './art/locations/v6/concourse-gatehouse-twelve-hd-v2.png',
        bar: './art/locations/v6/mission-gatehouse-twelve-hd-v1.png',
    }),
    'wardline-wardline-garrison': Object.freeze({
        concourse: './art/locations/v7/concourse-wardline-hd-clean-v2.png',
        bar: './art/locations/v7/mission-wardline-hd-clean-v2.png',
        market: './art/locations/v7/market-wardline-hd-clean-v2.png',
    }),
    blackglass: Object.freeze({
        concourse: './art/locations/v6/concourse-blackglass-hd-v2.png',
        bar: './art/locations/v6/bar-blackglass-hd-v2.png',
        market: './art/locations/v6/market-blackglass-hd-v2.png',
    }),
    cinder: Object.freeze({
        concourse: './art/locations/v6/concourse-cinder-hd-v2.png',
        bar: './art/locations/v6/bar-cinder-hd-v2.png',
        market: './art/locations/v6/market-cinder-hd-v2.png',
    }),
    'coppercut-coppercut-quarry': Object.freeze({
        concourse: './art/locations/v7/concourse-coppercut-hd-clean-v2.png',
        bar: './art/locations/v7/bar-coppercut-hd-clean-v2.png',
        market: './art/locations/v7/market-coppercut-hd-clean-v2.png',
    }),
    'keelworks-twinlift-drydock': Object.freeze({
        concourse: './art/locations/v7/concourse-twinlift-hd-clean-v2.png',
        bar: './art/locations/v7/mission-twinlift-hd-clean-v2.png',
        market: './art/locations/v7/market-twinlift-hd-clean-v2.png',
    }),
    torchwell: Object.freeze({
        concourse: './art/locations/v6/concourse-torchwell-hd-v2.png',
        bar: './art/locations/v6/mission-torchwell-hd-v1.png',
    }),
    'torchline-torchline-gasworks': Object.freeze({
        concourse: './art/locations/v7/concourse-torchline-hd-clean-v2.png',
        bar: './art/locations/v7/mission-torchline-hd-clean-v2.png',
        market: './art/locations/v7/market-torchline-hd-clean-v2.png',
    }),
    nacre: Object.freeze({
        concourse: './art/locations/v6/concourse-nacre-hd-v2.png',
        bar: './art/locations/v5/bar-nacre-hd-v1.png',
        market: './art/locations/v5/market-nacre-hd-v1.png',
    }),
    'sidereal-sidereal-laboratory': Object.freeze({
        concourse: './art/locations/v7/concourse-sidereal-hd-clean-v2.png',
        bar: './art/locations/v7/bar-sidereal-hd-clean-v2.png',
        market: './art/locations/v7/market-sidereal-hd-clean-v2.png',
    }),
    boreal: Object.freeze({
        concourse: './art/locations/v6/concourse-boreal-hd-v2.png',
        bar: './art/locations/v6/bar-boreal-hd-v2.png',
        market: './art/locations/v5/market-boreal-hd-v1.png',
    }),
    shepherd: Object.freeze({
        concourse: './art/locations/v6/concourse-shepherd-hd-v2.png',
        bar: './art/locations/v6/mission-shepherd-hd-v1.png',
    }),
    'ash-register-vault': Object.freeze({
        concourse: './art/locations/simplified/concourse-ash-register-hd-clean-v2.webp',
        bar: './art/locations/simplified/bar-ash-register-hd-clean-v2.webp',
        market: './art/locations/simplified/market-ash-register-hd-clean-v2.webp',
    }),
    haven: Object.freeze({
        concourse: './art/locations/simplified/acheron-haven-concourse.webp',
        bar: './art/locations/simplified/acheron-haven-bar.webp',
        market: './art/locations/simplified/acheron-haven-market.webp',
    }),
    'league-yard': Object.freeze({
        concourse: './art/locations/simplified/acheron-unity-concourse.webp',
        bar: './art/locations/simplified/acheron-unity-bar.webp',
        market: './art/locations/simplified/acheron-unity-market.webp',
    }),
    cinderfall: Object.freeze({
        concourse: './art/locations/simplified/acheron-cinderfall-concourse.webp',
        bar: './art/locations/simplified/acheron-cinderfall-bar.webp',
        market: './art/locations/simplified/acheron-cinderfall-market.webp',
    }),
});
// Room backdrops cover the whole viewport. Keep the full plate on dense phones.
const compactScreen = globalThis.document?.documentElement?.hasAttribute('data-packed-models') &&
    globalThis.matchMedia?.('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) <= 520;
const roomDirectory = compactScreen && Math.max(innerWidth, innerHeight) * devicePixelRatio <= 960 ? 'compact' : 'simplified';
const portraitDirectory = compactScreen ? 'compact' : 'simplified';
const ACTIVE_DOCK_ART_BY_LOCATION = Object.freeze(Object.fromEntries(
    Object.entries(DOCK_ART_BY_LOCATION).map(([locationId, screens]) => [
        locationId,
        Object.freeze(Object.fromEntries(Object.entries(screens).map(([screen, path]) => [
            screen,
            `./art/locations/${roomDirectory}/${path.split('/').at(-1).replace(/\.png$/i, '.webp')}`,
        ]))),
    ]),
));
// Centers of the painted service-room features, in uncropped image UVs.
// Keep the room's signature feature in the gap between the phone panels.
// Most rooms already have enough detail at the centre of the composition.
const DOCK_PANEL_ART_SHIFT = {
    market: {
        'beacon-hold': 13,
        'injector-bank': -25,
        'lumen-lumen-promenade': 12,
        'truce-mooring': -29,
    },
    bar: {
        'bonded-pier': -20,
        'injector-bank': -25,
        'lazaret-lazaret-annex': 28,
        'morrow-saffron-orchard': 14,
        'parallax-parallax-observatory': 26,
        'sable-cut-sable-stockade': 18,
        'siltbank-colony': 18,
        'wardstone-wardstone-keep': 25,
    },
};

const DOCK_ROOM_HOTSPOTS = {
    'wardstone-wardstone-keep': {
        bar: { missions: [.24,.58], guilds: [.8,.52] },
        market: { commodities: [.19,.6], equipment: [.43,.49], shipyard: [.81,.54] },
    },
    'whitewater-loadout': {
        bar: { missions: [.11,.31], guilds: [.62,.33], people: [[.18,.48], [.45,.45], [.74,.5]] },
        market: { commodities: [.2,.7], equipment: [.44,.48], shipyard: [.82,.56] },
    },
    'lumen-lumen-promenade': {
        bar: { missions: [.3,.27], guilds: [.77,.23], people: [[.18,.49], [.45,.49], [.74,.46]] },
        market: { commodities: [.2,.7], equipment: [.43,.54], shipyard: [.82,.58] },
    },
    'braidwater-locks': {
        bar: { missions: [.24,.34], guilds: [.59,.43] },
        market: { commodities: [.17,.47], equipment: [.47,.57], shipyard: [.84,.62] },
    },
    'common-tank-pier': {
        bar: { missions: [.39,.78], guilds: [.66,.78] },
        market: { commodities: [.15,.47], equipment: [.46,.56], shipyard: [.87,.63] },
    },
    'beacon-hold': {
        bar: { missions: [.23,.47], guilds: [.47,.37] },
        market: { commodities: [.15,.63], equipment: [.33,.58], shipyard: [.8,.65] },
    },
    'clean-berth': {
        bar: { missions: [.26,.76], guilds: [.83,.5] },
        market: { commodities: [.18,.59], equipment: [.5,.46], shipyard: [.82,.61] },
    },
    'harrow-range-office': {
        bar: { missions: [.3,.39], guilds: [.89,.37], people: [[.22,.52], [.47,.36], [.75,.53]] },
        market: { commodities: [.18,.68], equipment: [.51,.54], shipyard: [.86,.55] },
    },
    'injector-bank': {
        bar: { missions: [.19,.39], guilds: [.78,.59] },
        market: { commodities: [.15,.47], equipment: [.39,.46], shipyard: [.76,.6] },
    },
    'lazaret-lazaret-annex': {
        bar: { missions: [.23,.44], guilds: [.38,.73] },
        market: { commodities: [.14,.48], equipment: [.45,.54], shipyard: [.82,.61] },
    },
    'reserve-collar': {
        bar: { missions: [.58,.47], guilds: [.84,.44] },
        market: { commodities: [.15,.57], equipment: [.48,.59], shipyard: [.83,.7] },
    },
    'triskel-triskel-annex': {
        bar: { missions: [.29,.24], guilds: [.89,.35], people: [[.18,.47], [.44,.48], [.73,.47]] },
        market: { commodities: [.18,.39], equipment: [.49,.55], shipyard: [.83,.58] },
    },
    'ember-drift-ember-quarry': {
        bar: { missions: [.53,.59], guilds: [.78,.55] },
        market: { commodities: [.2,.53], equipment: [.51,.71], shipyard: [.84,.52] },
    },
    'ringflame-coldtrap-gasworks': {
        bar: { missions: [.36,.64], guilds: [.46,.6] },
        market: { commodities: [.15,.59], equipment: [.47,.55], shipyard: [.82,.61] },
    },
    'ringflame-ringflame-works': {
        bar: { missions: [.4,.72], guilds: [.79,.62] },
        market: { commodities: [.17,.57], equipment: [.46,.58], shipyard: [.86,.55] },
    },
    'sable-cut-sable-stockade': {
        bar: { missions: [.33,.57], guilds: [.79,.4] },
        market: { commodities: [.17,.6], equipment: [.49,.56], shipyard: [.87,.53] },
    },
    'farwatch-farwatch-observatory': {
        bar: { missions: [.18,.35], guilds: [.53,.47] },
        market: { commodities: [.15,.59], equipment: [.53,.54], shipyard: [.86,.62] },
    },
    'hushstep-torchwell': {
        bar: { missions: [.45,.24], guilds: [.69,.23], people: [[.17,.49], [.44,.5], [.75,.49]] },
        market: { commodities: [.17,.53], equipment: [.49,.58], shipyard: [.83,.64] },
    },
    'morrow-morrow-gardens': {
        bar: { missions: [.58,.54], guilds: [.78,.54] },
        market: { commodities: [.17,.67], equipment: [.47,.57], shipyard: [.84,.62] },
    },
    'morrow-saffron-orchard': {
        bar: { missions: [.53,.55], guilds: [.69,.47] },
        market: { commodities: [.13,.58], equipment: [.47,.57], shipyard: [.82,.61] },
    },
    'parallax-parallax-observatory': {
        bar: { missions: [.24,.66], guilds: [.79,.48] },
        market: { commodities: [.15,.71], equipment: [.49,.49], shipyard: [.81,.65] },
    },
    'unmoored-assembly': {
        bar: { missions: [.26,.28], guilds: [.4,.31], people: [[.18,.5], [.46,.51], [.76,.47]] },
        market: { commodities: [.17,.57], equipment: [.48,.51], shipyard: [.87,.58] },
    },
    'ironlock-ironlock-stockade': {
        bar: { missions: [.48,.59], guilds: [.71,.58] },
        market: { commodities: [.16,.52], equipment: [.49,.49], shipyard: [.84,.56] },
    },
    'saltvault-saltvault-stockade': {
        bar: { missions: [.31,.56], guilds: [.53,.47] },
        market: { commodities: [.18,.55], equipment: [.52,.61], shipyard: [.85,.66] },
    },
    'truce-mooring': {
        bar: { missions: [.29,.26], guilds: [.52,.23], people: [[.17,.46], [.45,.45], [.74,.47]] },
        market: { commodities: [.16,.45], equipment: [.41,.56], shipyard: [.82,.42] },
    },
    'last-light-observatory': {
        bar: { missions: [.45,.2], guilds: [.74,.25], people: [[.18,.49], [.5,.44], [.75,.45]] },
        market: { commodities: [.24,.76], equipment: [.47,.55], shipyard: [.82,.4] },
    },
    'millpond-storage': {
        bar: { missions: [.61,.54], guilds: [.67,.76] },
        market: { commodities: [.14,.67], equipment: [.4,.54], shipyard: [.87,.7] },
    },
    'verdant-verdant-reserve': {
        bar: { missions: [.24,.27], guilds: [.73,.24], people: [[.18,.49], [.46,.34], [.74,.5]] },
        market: { commodities: [.19,.69], equipment: [.39,.46], shipyard: [.8,.44] },
    },
    'claim-step': {
        bar: { missions: [.48,.51], guilds: [.81,.54] },
        market: { commodities: [.17,.59], equipment: [.47,.57], shipyard: [.81,.72] },
    },
    'slatefall-slatefall-quarry': {
        bar: { missions: [.55,.35], guilds: [.17,.55] },
        market: { commodities: [.17,.54], equipment: [.49,.6], shipyard: [.84,.62] },
    },
    'oath-quay': {
        bar: { missions: [.164,.357], guilds: [.834,.353] },
        market: { commodities: [.16,.704], equipment: [.438,.675], shipyard: [.794,.72] },
    },
    'stringer-freight-pier': {
        bar: { missions: [.184,.511], guilds: [.825,.507] },
        market: { commodities: [.14,.696], equipment: [.454,.729], shipyard: [.827,.754] },
    },
    'handshake-pier': {
        bar: { missions: [.16,.325], guilds: [.828,.33] },
        market: { commodities: [.146,.667], equipment: [.405,.632], shipyard: [.797,.701] },
    },
    'tripoint-tripoint-relay': {
        bar: { missions: [.193,.455], guilds: [.853,.449] },
        market: { commodities: [.16,.717], equipment: [.447,.722], shipyard: [.81,.722] },
    },
    'baseline-depot': {
        bar: { missions: [.181,.472], guilds: [.833,.472] },
        market: { commodities: [.161,.659], equipment: [.453,.654], shipyard: [.806,.732] },
    },
    'boreal-boreal': {
        bar: { missions: [.095,.126], guilds: [.918,.13], people: [[.18,.595], [.47,.6], [.751,.6]] },
        market: { commodities: [.131,.733], equipment: [.469,.699], shipyard: [.813,.765] },
    },
    'dovetail-cooperative-plant': {
        bar: { missions: [.167,.373], guilds: [.823,.381] },
        market: { commodities: [.14,.704], equipment: [.465,.7], shipyard: [.82,.726] },
    },
    'rivet-yard': {
        bar: { missions: [.1,.129], guilds: [.905,.132], people: [[.168,.614], [.468,.606], [.752,.605]] },
        market: { commodities: [.14,.716], equipment: [.431,.687], shipyard: [.793,.713] },
    },
    'sawline-depot': {
        bar: { missions: [.159,.394], guilds: [.852,.394] },
        market: { commodities: [.142,.725], equipment: [.45,.671], shipyard: [.801,.724] },
    },
    'shorecall-clinic': {
        bar: { missions: [.198,.266], guilds: [.812,.266] },
        market: { commodities: [.159,.655], equipment: [.415,.649], shipyard: [.8,.685] },
    },
    'towline-exchange': {
        bar: { missions: [.162,.343], guilds: [.837,.343] },
        market: { commodities: [.141,.713], equipment: [.442,.668], shipyard: [.797,.701] },
    },
    'vireo-vireo-quarantine-annex': {
        bar: { missions: [.202,.425], guilds: [.863,.431] },
        market: { commodities: [.139,.718], equipment: [.471,.672], shipyard: [.806,.736] },
    },
    'netloft-workshop': {
        bar: { missions: [.14,.287], guilds: [.855,.296] },
        market: { commodities: [.139,.656], equipment: [.456,.618], shipyard: [.792,.621] },
    },
    'siltbank-colony': {
        bar: { missions: [.189,.278], guilds: [.816,.286] },
        market: { commodities: [.122,.735], equipment: [.458,.667], shipyard: [.799,.684] },
    },
    'tideglass-cooperative': {
        bar: { missions: [.196,.333], guilds: [.813,.315] },
        market: { commodities: [.167,.694], equipment: [.436,.647], shipyard: [.8,.655] },
    },
    'weir-exchange': {
        bar: { missions: [.17,.302], guilds: [.823,.305] },
        market: { commodities: [.14,.692], equipment: [.463,.672], shipyard: [.835,.657] },
    },
    'bonded-pier': {
        bar: { missions: [.196,.335], guilds: [.817,.335] },
        market: { commodities: [.16,.728], equipment: [.45,.672], shipyard: [.79,.673] },
    },
    'kestrel-shelter': {
        bar: { missions: [.152,.206], guilds: [.852,.245], people: [[.194,.609], [.469,.603], [.751,.607]] },
        market: { commodities: [.151,.658], equipment: [.427,.592], shipyard: [.814,.601] },
    },
    'march-cipher-relay': {
        bar: { missions: [.162,.327], guilds: [.845,.324] },
        market: { commodities: [.124,.759], equipment: [.441,.67], shipyard: [.803,.665] },
    },
    'spindle-spindle-exchange': {
        bar: { missions: [.176,.348], guilds: [.824,.351] },
        market: { commodities: [.141,.665], equipment: [.467,.61], shipyard: [.826,.652] },
    },
    'march-needlepoint-relay': {
        bar: { missions: [.166,.344], guilds: [.825,.34] },
        market: { commodities: [.125,.693], equipment: [.425,.658], shipyard: [.786,.666] },
    },
    'keelworks-keelworks-yard': {
        bar: { missions: [.169,.243], guilds: [.873,.23], people: [[.185,.599], [.47,.601], [.754,.6]] },
        market: { commodities: [.159,.677], equipment: [.449,.618], shipyard: [.813,.64] },
    },
    'march-resolute-garrison': {
        bar: { missions: [.203,.268], guilds: [.826,.263] },
        market: { commodities: [.175,.765], equipment: [.437,.757], shipyard: [.685,.767] },
    },
    'argent-argent': {
        bar: { missions: [.06,.293], guilds: [.926,.319], people: [[.167,.613], [.483,.634], [.763,.623]] },
        market: { commodities: [.123,.714], equipment: [.346,.668], shipyard: [.64,.617] },
    },
    'foundry-exchange': {
        bar: { missions: [.264,.34], guilds: [.75,.329] },
        market: { commodities: [.181,.756], equipment: [.451,.723], shipyard: [.76,.707] },
    },
    'bulwark-bulwark-garrison': {
        bar: { missions: [.244,.289], guilds: [.785,.29] },
        market: { commodities: [.184,.654], equipment: [.477,.641], shipyard: [.755,.624] },
    },
    'bulwark-sentinel-anchorage': {
        bar: { missions: [.192,.287], guilds: [.826,.288] },
        market: { commodities: [.13,.77], equipment: [.457,.715], shipyard: [.753,.7] },
    },
    'drifthead-terminal': {
        bar: { missions: [.175,.15], guilds: [.85,.149] },
        market: { commodities: [.13,.794], equipment: [.438,.702], shipyard: [.729,.635] },
    },
    'highglass-gallery': {
        bar: { missions: [.089,.289], guilds: [.911,.29], people: [[.18,.591], [.47,.606], [.752,.609]] },
        market: { commodities: [.169,.687], equipment: [.448,.625], shipyard: [.766,.576] },
    },
    'march-horizon-terraces': {
        bar: { missions: [.096,.216], guilds: [.931,.246], people: [[.165,.614], [.468,.632], [.756,.626]] },
        market: { commodities: [.159,.68], equipment: [.433,.662], shipyard: [.704,.642] },
    },
    'aperture-exchange': {
        bar: { missions: [.176,.356], guilds: [.823,.352] },
        market: { commodities: [.131,.744], equipment: [.449,.661], shipyard: [.816,.698] },
    },
    'march-crosswind-exchange': {
        bar: { missions: [.104, .137], guilds: [.907, .134], people: [[.18, .584], [.47, .617], [.75, .629]] },
        market: { commodities: [.276, .581], equipment: [.51, .583], shipyard: [.814, .611] },
    },
    'march-lantern-promenade': {
        bar: { missions: [.106,.13], guilds: [.909,.132], people: [[.176,.652], [.46,.676], [.733,.673]] },
        market: { commodities: [.273,.529], equipment: [.448,.521], shipyard: [.755,.56] },
    },
    'turntable-mooring': {
        bar: { missions: [.12, .32], guilds: [.886, .316] },
        market: { commodities: [.139, .654], equipment: [.451, .621], shipyard: [.806, .672] },
    },
    'march-breakwater-bastion': {
        bar: { missions: [.123, .25], guilds: [.89, .257] },
        market: { commodities: [.119, .715], equipment: [.426, .668], shipyard: [.805, .699] },
    },
    'glass-wash-clinic': {
        bar: { missions: [.14, .29], guilds: [.85, .29] },
        market: { commodities: [.17, .58], equipment: [.44, .54], shipyard: [.82, .58] },
    },
    'anvil-anvil-assembly-yard': {
        bar: { missions: [.19, .16], guilds: [.84, .16] },
        market: { commodities: [.17, .62], equipment: [.43, .52], shipyard: [.82, .63] },
    },
    'ash-register-vault': {
        bar: { missions: [.24, .26], guilds: [.78, .27], people: [[.18, .62], [.47, .63], [.75, .62]] },
        market: { commodities: [.15, .60], equipment: [.43, .56], shipyard: [.82, .59] },
    },
    'serein-colony': {
        bar: { missions: [.22, .28], guilds: [.78, .28], people: [[.18, .64], [.47, .64], [.75, .63]] },
        market: { commodities: [.14, .61], equipment: [.48, .55], shipyard: [.81, .59] },
    },
    'crownlight-city': {
        bar: { missions: [.22, .34], guilds: [.80, .34] },
        market: { commodities: [.16, .64], equipment: [.45, .55], shipyard: [.81, .66] },
    },
    'wardline-wardline-garrison': {
        bar: { missions: [.20, .31], guilds: [.87, .34] },
        market: { commodities: [.17, .61], equipment: [.48, .55], shipyard: [.82, .60] },
    },
    'coppercut-coppercut-quarry': {
        bar: { missions: [.09, .27], guilds: [.87, .27], people: [[.18, .64], [.47, .68], [.75, .62]] },
        market: { commodities: [.17, .58], equipment: [.51, .51], shipyard: [.84, .56] },
    },
    'keelworks-twinlift-drydock': {
        bar: { missions: [.29, .31], guilds: [.82, .33] },
        market: { commodities: [.19, .62], equipment: [.51, .53], shipyard: [.84, .52] },
    },
    'torchline-torchline-gasworks': {
        bar: { missions: [.29, .31], guilds: [.81, .34] },
        market: { commodities: [.16, .64], equipment: [.49, .55], shipyard: [.82, .59] },
    },
    'sidereal-sidereal-laboratory': {
        bar: { missions: [.17, .30], guilds: [.83, .30], people: [[.18, .64], [.47, .64], [.75, .62]] },
        market: { commodities: [.18, .62], equipment: [.43, .53], shipyard: [.79, .58] },
    },
};
const ORIGINAL_NPC_PORTRAIT_BY_ID = Object.freeze({
    'captain-dorne': './art/portraits/v2/captain-dorne-hd-v2.webp',
    'devi-castor': './art/portraits/v2/devi-castor-hd-v2.webp',
    'doctor-ames': './art/portraits/v2/doctor-ames-hd-v2.webp',
    'ivo-senn': './art/portraits/v2/ivo-senn-hd-v2.webp',
    'kes-ali': './art/portraits/v2/kes-ali-hd-v2.webp',
    'linh-sorel': './art/portraits/v2/linh-sorel-hd-v2.webp',
    'mara-vek': './art/portraits/v2/mara-vek-hd-v2.webp',
    'oskar-brill': './art/portraits/v2/oskar-brill-hd-v2.webp',
    'ren-iverson': './art/portraits/v2/ren-iverson-hd-v2.webp',
    'sana-kell': './art/portraits/v2/sana-kell-hd-v2.webp',
    'tovik': './art/portraits/v2/tovik-hd-v2.webp',
    'yara-tan': './art/portraits/v2/yara-tan-hd-v2.webp',
    'juno-rell': './art/portraits/v3/juno-rell-hd-v1.webp',
    'merrit-voss': './art/portraits/v3/merrit-voss-hd-v1.webp',
    'leon-vale': './art/portraits/v3/leon-vale-hd-v1.webp',
    'sela-orrin': './art/portraits/v3/sela-orrin-hd-v1.webp',
    'tomas-quin': './art/portraits/v3/tomas-quin-hd-v1.webp',
    'arden-kai': './art/portraits/v3/arden-kai-hd-v1.webp',
    'mira-kest': './art/portraits/v3/mira-kest-hd-v1.webp',
    'bram-tel': './art/portraits/v3/bram-tel-hd-v1.webp',
    'vesh-orr': './art/portraits/v3/vesh-orr-hd-v1.webp',
    'nara-quill': './art/portraits/v3/nara-quill-hd-v1.webp',
    'kellan-rusk': './art/portraits/v3/kellan-rusk-hd-v1.webp',
    'mara-jen': './art/portraits/v3/mara-jen-hd-v1.webp',
    'dax-hollis': './art/portraits/v3/dax-hollis-hd-v1.webp',
    'rhea-sol': './art/portraits/v3/rhea-sol-hd-v1.webp',
    'dr-elin-saye': './art/portraits/v3/dr-elin-saye-hd-v1.webp',
    'pavel-orn': './art/portraits/v3/pavel-orn-hd-v1.webp',
    'tessa-rye': './art/portraits/v3/tessa-rye-hd-v1.webp',
    'soren-vek': './art/portraits/v3/soren-vek-hd-v1.webp',
    'rin-vek': './art/portraits/v3/rin-vek-hd-v1.webp',
    'aya-north': './art/portraits/v3/aya-north-hd-v1.webp',
    'halden-ree': './art/portraits/v3/halden-ree-hd-v1.webp',
});
const ACTIVE_NPC_PORTRAIT_BY_ID = Object.freeze({
    ...Object.fromEntries(Object.entries(ORIGINAL_NPC_PORTRAIT_BY_ID).map(([personId, path]) => [
        personId,
        `./art/portraits/${portraitDirectory}/${path.split('/').at(-1).replace(/\.(png|webp)$/i, '.webp')}`,
    ])),
    'paul': `./art/portraits/${portraitDirectory}/pavel-orn-hd-v1.webp`,
    'haven-factor': `./art/portraits/${portraitDirectory}/haven-factor-portrait.webp`,
    'league-yard-factor': `./art/portraits/${portraitDirectory}/unity-yard-factor-portrait.webp`,
    'cinderfall-factor': `./art/portraits/${portraitDirectory}/cinderfall-factor-portrait.webp`,
});
const NPC_PORTRAIT_BY_ID = ACTIVE_NPC_PORTRAIT_BY_ID;
const COMMS_PORTRAIT_IDS = new Map([
    ['Rin Vek','rin-vek'],['Mara Vek','mara-vek'],['Paul','paul'],
    ...CAST.map(key=>[NAMES[key],regularId(key)]),
]);
const ENCOUNTER_PORTRAITS_BY_FACTION = Object.freeze(Object.fromEntries(
    ['concord', 'alliance', 'independents', 'pirates'].map((faction) => [
        faction,
        Object.freeze(Array.from({ length: 6 }, (_, index) =>
            `./art/portraits/${portraitDirectory}/encounters/${faction}/pilot-${String(index + 1).padStart(2, '0')}.webp`)),
    ]),
));
// The Hestia is the family starter: an implicit tier 0 below tier I (owner).
const yardTier = ship => ship.starter ? 0 : ship.tier;
const hullTierTag = ship => `T${yardTier(ship)}`;
const FULL_DOCK_SERVICES = Object.freeze({ ordnance: true, repair: true, market: true, bar: true, shipyard: true, outfitting: true, missions: true });
const locationServices = (locationId) => LOCATIONS[locationId]?.services ?? FULL_DOCK_SERVICES;
const hasLocationService = (locationId, service) => Boolean(locationServices(locationId)?.[service]);
const hasAnyLocationService = (locationId, services) => services.some((service) => hasLocationService(locationId, service));
const GUILD_REPRESENTATIVE_BY_LOCATION = Object.freeze({
    helix: Object.freeze({ merchant: 'oskar-brill' }),
    rook: Object.freeze({ bounty: 'tovik', merchant: 'yara-tan' }),
    vesper: Object.freeze({ mining: 'ren-iverson' }),
    azure: Object.freeze({ merchant: 'ivo-senn' }),
    cairn: Object.freeze({ salvage: 'merrit-voss' }),
    'meridian-prime': Object.freeze({ merchant: 'leon-vale', bounty: 'sela-orrin' }),
    argent: Object.freeze({ merchant: 'mira-kest' }),
    blackglass: Object.freeze({ syndicate: 'vesh-orr', merchant: 'nara-quill' }),
    cinder: Object.freeze({ merchant: 'rhea-sol' }),
    nacre: Object.freeze({ mining: 'pavel-orn' }),
    boreal: Object.freeze({ mining: 'soren-vek', merchant: 'halden-ree' }),
});
const GUILD_BENEFIT_KEYS = Object.freeze({
    merchant: Object.freeze(['Standard freight contracts', 'Larger loads and better route intelligence', 'Specialist cargo equipment', 'Highest-value commercial work']),
    bounty: Object.freeze(['Civilian warrants', 'Veteran target dossiers', 'Ace authentication and combat equipment', 'Marshal-grade warrants']),
    mining: Object.freeze(['Public mineral claims', 'Richer deposit intelligence', 'Higher-paying mining contracts', 'Deep-core claims']),
    salvage: Object.freeze(['Public recovery claims', 'Priority wreck coordinates', 'Long-range recovery equipment', 'Relic-grade claims']),
    syndicate: Object.freeze(['Low-level dark runs', 'Restricted cargo contacts', 'Specialist covert equipment', 'Syndicate priority work']),
});
// Fit each ten-system sector to the same touch-sized lattice. The closest
// free cells retain the relative positions in the authored galaxy chart.
function layoutGalaxySector(systems, compact) {
    const coords = systems.map(system => SYSTEMS[system.id]?.chart ?? [0, 0]);
    const xs = coords.map(point => point[0]), ys = coords.map(point => point[1]);
    const minX = Math.min(...xs), minY = Math.min(...ys);
    const width = Math.max(1, Math.max(...xs) - minX), height = Math.max(1, Math.max(...ys) - minY);
    const rows = compact ? [16, 50, 84] : [13, 38, 63, 87];
    const cells = rows.flatMap(top => [10, 30, 50, 70, 90].map(left => ({ left, top })));
    const verticalSpan = rows.at(-1) - rows[0];
    const choices = coords.flatMap(([x, y], index) => cells.map(({left, top}, cell) => ({
        index, cell, cost: (left - (10 + 80 * (x - minX) / width)) ** 2 + (top - (rows[0] + verticalSpan * (y - minY) / height)) ** 2,
    }))).sort((a, b) => a.cost - b.cost);
    const used = new Set(), result = new Map();
    for (const choice of choices) {
        const id = systems[choice.index].id;
        if (used.has(choice.cell) || result.has(id)) continue;
        result.set(id, cells[choice.cell]);
        used.add(choice.cell);
    }
    return result;
}
const SYSTEM_STAR_TYPES = Object.freeze({
    acheron:'BLACK HOLE',
    'helios-verge': 'YELLOW STAR',
    thalassa: 'ORANGE DWARF',
    crosswind: 'BINARY STARS',
    needlepoint: 'BINARY STARS',
    breakwater: 'YELLOW-WHITE STAR',
    dovetail: 'WHITE DWARF',
    siltbank: 'ORANGE DWARF',
    'horizon-drift': 'BINARY STARS',
    'kestrel-gap': 'RED DWARF',
    latchkey: 'ORANGE DWARF',
    meridian: 'WHITE STAR',
    redwake: 'RED DWARF',
    'pale-ring': 'BLUE GIANT',
});
const STELLAR_LABELS = {
    A: 'WHITE STAR', F: 'YELLOW-WHITE STAR', G: 'YELLOW STAR', K: 'ORANGE DWARF', M: 'RED DWARF',
    'K-subgiant': 'ORANGE SUBGIANT', 'M-giant': 'RED GIANT', 'B-giant': 'BLUE GIANT',
    'white-dwarf': 'WHITE DWARF', 'brown-dwarf': 'BROWN DWARF',
};
function stellarLabel(system) {
    const stars = system.stellar?.primaries;
    if (SYSTEM_STAR_TYPES[system.id]) return SYSTEM_STAR_TYPES[system.id];
    if (stars?.length === 3) return 'TRIPLE STARS';
    if (stars?.length === 2) return 'BINARY STARS';
    if (stars?.length === 0) return 'STARLESS SYSTEM';
    return STELLAR_LABELS[stars?.[0]?.kind] ?? 'STAR';
}
// Local charts use the real X/Z coordinates again. Tiny label nudges separate
// genuinely close neighbours (Helix/Shattered Crown, Cairn/Mourning Line, and the
// Meridian yard cluster) without turning the whole system into a matrix.
const SYSTEM_MAP_NUDGES = Object.freeze({
    'helios-verge': Object.freeze({
        helix: { left: 0, top: -4 },
        'mourning-line': { left: 0, top: 8 },
        cairn: { left: 0, top: -7 },
    }),
    meridian: Object.freeze({
        argent: { left: 0, top: -5 },
        'foundry-lanes': { left: 2, top: 4 },
        'gatehouse-twelve': { left: -4, top: 3 },
        'verge-pale-point': { left: 1, top: 2 },
    }),
    redwake: Object.freeze({
        torchwell: { left: -3, top: -3 },
        'redwake-verge-point': { left: 3, top: 4 },
    }),
    'pale-ring': Object.freeze({
        shepherd: { left: 3, top: -5 },
        'pale-verge-point': { left: -3, top: 4 },
        'verge-redwake-point': { left: 2, top: 1 },
    }),
});
const systemMapPoint = (position, locationId, systemId = 'helios-verge') => {
    const x = Number(position?.[0]) || 0;
    const z = Number(position?.[2]) || 0;
    const nudge = SYSTEM_MAP_NUDGES[systemId]?.[locationId] ?? { left: 0, top: 0 };
    return {
        left: Math.max(14, Math.min(86, 50 + (x / SYSTEM_MAP_EXTENT) * 36 + nudge.left)),
        top: Math.max(14, Math.min(86, 50 + (z / SYSTEM_MAP_EXTENT) * 36 + nudge.top)),
    };
};
const layoutSystemMapPoints = (locationIds, systemId, dots, player) => {
    const points = locationIds.map((id) => ({ id, ...systemMapPoint(LOCATIONS[id].position, id, systemId) }));
    // The star is a real visual anchor again. Keep the centre clear enough for
    // its disc on both desktop and compact landscape screens before resolving
    // point-to-point label collisions.
    for (const point of points) {
        const dx = point.left - 50;
        const dy = point.top - 50;
        if (Math.abs(dx) >= 18 || Math.abs(dy) >= 14)
            continue;
        if (Math.abs(dx) / 18 >= Math.abs(dy) / 14)
            point.left = 50 + (dx < 0 ? -18 : 18);
        else
            point.top = 50 + (dy < 0 ? -14 : 14);
    }
    // Preserve the physical projection, then only repel labels that would
    // overlap. The spacing is sized for the compact landscape-phone map; on a
    // desktop it leaves a little extra breathing room. This is a label-layout
    // pass, not a grid: isolated points never move.
    // A scenery dot needs much less room than a destination button. Leave
    // the star and the pilot fixed while the chart labels settle around them.
    points.push({left:50, top:50, fixed:true, width:6, height:5});
    if (player) points.push({...player, fixed:true, width:2, height:3});
    for (const point of points) {
        if (point.fixed) continue;
        point.width = dots.has(point.id) ? 2 : 11.5;
        point.height = dots.has(point.id) ? 3 : 9;
    }
    for (let iteration = 0; iteration < 48; iteration += 1) {
        let moved = false;
        for (let first = 0; first < points.length; first += 1) {
            for (let second = first + 1; second < points.length; second += 1) {
                const a = points[first];
                const b = points[second];
                if (a.fixed) continue;
                const dx = b.left - a.left;
                const dy = b.top - a.top;
                const overlapX = a.width + b.width - Math.abs(dx);
                const overlapY = a.height + b.height - Math.abs(dy);
                if (overlapX <= 0 || overlapY <= 0)
                    continue;
                moved = true;
                const axis = overlapX <= overlapY ? 'left' : 'top';
                const delta = axis === 'left' ? dx : dy;
                let direction = Math.abs(delta) > .01 ? Math.sign(delta) : ((first + second) % 2 ? 1 : -1);
                const margin = axis === 'left' ? 13 : 11;
                const push = Math.min(overlapX, overlapY) + .16;
                if (b.fixed && (a[axis] - direction * push < margin || a[axis] - direction * push > 100 - margin))
                    direction = -direction;
                const clampPoint = value => Math.max(margin, Math.min(100 - margin, value));
                a[axis] = clampPoint(a[axis] - direction * (b.fixed ? push : push / 2));
                if (!b.fixed) b[axis] = clampPoint(b[axis] + direction * push / 2);
            }
        }
        if (!moved)
            break;
    }
    return new Map(points.filter(p => !p.fixed).map(({ id, left, top }) => [id, { left, top }]));
};
// Run only on an open chart. Layout in CSS pixels after translated labels have
// their real widths. Keep the underlying projection and world coordinates intact.
function placeChartLabels(chart) {
    const width=chart.clientWidth, height=chart.clientHeight;
    if(!width || !height)return;
    const boxes=[...chart.querySelectorAll('.map-node')].map(el=>({
        el,w:el.offsetWidth,h:el.offsetHeight,
        x:width*Number(el.dataset.x)/100,y:height*Number(el.dataset.y)/100,
    }));
    const fixed=[...chart.querySelectorAll('.map-star,.map-player-marker')].map(el=>({
        x:el.offsetLeft,y:el.offsetTop,w:el.offsetWidth,h:el.offsetHeight,
    }));
    const placed=fixed.slice(),lines=[];
    const bound=(x,max,size)=>Math.max(size/2+2,Math.min(max-size/2-2,x));
    // Try the closest free edges of the already placed labels. A wide gate is
    // harder to move than a narrow port. Give it first choice of space.
    for(const box of boxes.sort((a,b)=>b.w-a.w)){
        const {el,w,h,x,y}=box;
        const xs=[bound(x,width,w)],ys=[bound(y,height,h)];
        for(const other of placed){
            for(const sign of [-1,1]){
                xs.push(bound(other.x+sign*((other.w+w)/2+4),width,w));
                ys.push(bound(other.y+sign*((other.h+h)/2+4),height,h));
            }
        }
        let best=Infinity,bx=x,by=y;
        for(const cx of xs)for(const cy of ys){
            let score=(cx-x)**2+(cy-y)**2;
            if(score>=best)continue;
            for(const other of placed){
                const dx=(other.w+w)/2+3-Math.abs(other.x-cx);
                const dy=(other.h+h)/2+3-Math.abs(other.y-cy);
                if(dx>0&&dy>0)score+=1e6+dx*dy*100;
            }
            if(score<best){best=score;bx=cx;by=cy;}
        }
        placed.push({x:bx,y:by,w,h});
        el.style.left=bx+'px';el.style.top=by+'px';
        if(Math.abs(x-bx)>w/2||Math.abs(y-by)>h/2)
            lines.push(`<path d="M${x} ${y} L${bx} ${by}"/><circle cx="${x}" cy="${y}" r="2"/>`);
    }
    const index=boxes.findIndex(b=>b.el.classList.contains('selected'));
    const pilot=chart.querySelector('.map-player-marker');
    if(pilot&&index>=0){
        const selected=placed[fixed.length+index];
        lines.push(`<path class="chart-course" d="M${pilot.offsetLeft} ${pilot.offsetTop} L${selected.x} ${selected.y}"/>`);
    }
    chart.querySelector('.chart-leaders').innerHTML=lines.join('');
}
// Only load a room plate when the pilot inspects that destination.
function destinationArt(site) {
    if(!site)return '';
    const arena={'mourning-line':'mourning-center',shardbelt:'shardbelt-rim'}[site.id];
    if(arena)return `./art/dock/arenas/${arena}.webp`;
    if(site.kind==='jump-point')return './art/dock/arenas/verge-lanes.webp';
    return ACTIVE_DOCK_ART_BY_LOCATION[dockArtId(site.id)]?.concourse
        ?? (site.kind==='asteroid-field'?'./art/dock/arenas/shardbelt-heart.webp':'');
}
const mapObjectiveCount = count => count === 1 ? t('1 objective') : t('{count} objectives', {count});
const mapBodyLabel = site => site.bodyKind?.endsWith('-moon')
    ? t('{name} · Moon', {name:site.name}) : t('{name} · Planet', {name:site.name});
const mapLocationLabel = (location) => location?.kind === 'jump-point' && location.destinationSystemId
    ? t('TO {system}', { system: SYSTEMS[location.destinationSystemId]?.shortName ?? location.shortName })
    : isSurfaceHost(location) ? mapBodyLabel(location) : location?.shortName ?? '';
// Talker identity for the comms surfaces: the color follows the speaker's
// relation to the player — hostiles red, allies blue, neutral white — so the
// strip reads at a glance. Flight uses a short label; the transcript keeps
// the complete identity, including quoted combat handles.
const RELATION_COLORS = { 'story-friend':'#7fe5f5', hostile: '#ff6b5e', ally: '#6fb5ff', friendly:'#6fb5ff', neutral: '#e9e6dc' };
export const relationColor = (relation) => RELATION_COLORS[relation] ?? RELATION_COLORS.neutral;
const commsRelation=(name,relation)=>/^(Rin Vek|Mara Vek|Paul)( · |$)/.test(name)?'story-friend':relation;
export const callsignHandle = (callsign) => {
    const quoted = callsign.match(/“[^”]+”/);
    return quoted ? quoted[0].slice(1, -1) : callsign;
};
export const commsSenderLabel = (callsign) => {
    const handles=String(callsign??'').split(/,\s*/).map(callsignHandle);
    if(handles.length===1 && handles[0]===t('Range control'))return t('RANGE');
    const name=({'Rin Vek':'Rin','Mara Vek':'Mara'})[handles[0]]??handles[0];
    const chars=Array.from(name),short=chars.length>12?chars.slice(0,11).join('')+'…':name;
    return handles.length>1?`${short} +${handles.length-1}`:short;
};
// The ship's silent instructions share the display, without a radio callsign.
const commsPrefix=callsign=>callsign==='Wanderer'?'':commsSenderLabel(callsign)+': ';
const livePort=id=>!!LOCATIONS[id]?.services?.market;
const GAME_VERSION = '0.8.2wi';
const shipRoleLabel = role => ({allrounder:'All-rounder',industrial:'Industrial freighter',interceptor:'Interceptor',fighter:'Fighter',bomber:'Bomber',transport:'Transport'}[role] ?? role);
// Local art review flags. `dev-dock` opens any concourse directly and
// `dev-ship` selects the initial hull, so visual checks do not require a
// flight, a jump, or a saved-game detour. (Guarded for headless imports.)
const QUERY_PARAMS = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
const VESPER_HOVER_PREVIEW = QUERY_PARAMS.get('vesper-hover') === '1';
const VESPER_HOVER_SHIP_ID = VESPER_HOVER_PREVIEW ? QUERY_PARAMS.get('vesper-ship') : undefined;
const DEV_PREVIEW_LOCATION_PARAM = QUERY_PARAMS.get('dev-dock');
const DEV_PREVIEW_LOCATION = DOCK_LOCATION_IDS.includes(DEV_PREVIEW_LOCATION_PARAM) ? DEV_PREVIEW_LOCATION_PARAM : undefined;
const DEV_PREVIEW_SHIP_ID = QUERY_PARAMS.get('dev-ship');
const PREVIEW_LOCATION = DEV_PREVIEW_LOCATION ?? (VESPER_HOVER_PREVIEW ? 'vesper' : undefined);
const PREVIEW_MODE = Boolean(PREVIEW_LOCATION);
const VESPER_ART_WIDTH = 1672;
const VESPER_ART_HEIGHT = 941;
// Every playable hull has a live concourse model, including former sprite gaps.
const VESPER_SHIP_PROFILES = Object.freeze(Object.fromEntries(
    Object.entries(SHIPS).map(([id,ship])=>[id,Object.freeze({name:ship.name})]),
));
const DEFAULT_VESPER_SHIP_PROFILE = VESPER_SHIP_PROFILES.wayfarer;
const VESPER_POINTER_ANCHORS = Object.freeze({
    services: Object.freeze({ x: 496, y: 617 }),
    market: Object.freeze({ x: 450, y: 405 }),
    bar: Object.freeze({ x: 1154, y: 473 }),
});
// Source-image anchors for the local all-location preview tool. They are
// deliberately background-space coordinates, so cover-cropping the same
// 1672×941 plate at another viewport keeps the hull on its landing area.
const CONCOURSE_PREVIEW_ANCHORS = Object.freeze({
    'wardstone-wardstone-keep': Object.freeze({ shadowX: 800, shadowY: 786, services: { x: 234, y: 565 }, bar: { x: 1237, y: 612 }, market: { x: 1404, y: 414 } }),
    'whitewater-loadout': Object.freeze({ shadowX: 840, shadowY: 671, services: { x: 451, y: 452 }, bar: { x: 836, y: 461 }, market: { x: 1354, y: 508 } }),
    'lumen-lumen-promenade': Object.freeze({ shadowX: 953, shadowY: 691, services: { x: 1271, y: 414 }, bar: { x: 318, y: 405 }, market: { x: 1538, y: 254 } }),
    'braidwater-locks': Object.freeze({ shadowX: 836, shadowY: 797, services: { x: 217, y: 612 }, bar: { x: 986, y: 367 }, market: { x: 1154, y: 649 } }),
    'common-tank-pier': Object.freeze({ shadowX: 836, shadowY: 781, services: { x: 702, y: 565 }, bar: { x: 869, y: 311 }, market: { x: 1438, y: 565 } }),
    'beacon-hold': Object.freeze({ shadowX: 648, shadowY: 671, services: { x: 167, y: 518 }, bar: { x: 869, y: 282 }, market: { x: 1120, y: 470 } }),
    'clean-berth': Object.freeze({ shadowX: 619, shadowY: 718, services: { x: 201, y: 518 }, bar: { x: 986, y: 546 }, market: { x: 1488, y: 518 } }),
    'harrow-range-office': Object.freeze({ shadowX: 835, shadowY: 748, services: { x: 234, y: 546 }, bar: { x: 836, y: 235 }, market: { x: 1104, y: 470 } }),
    'injector-bank': Object.freeze({ shadowX: 836, shadowY: 771, services: { x: 284, y: 536 }, bar: { x: 936, y: 339 }, market: { x: 1221, y: 527 } }),
    'lazaret-lazaret-annex': Object.freeze({ shadowX: 832, shadowY: 786, services: { x: 268, y: 527 }, bar: { x: 836, y: 574 }, market: { x: 1338, y: 546 } }),
    'reserve-collar': Object.freeze({ shadowX: 819, shadowY: 767, services: { x: 251, y: 555 }, bar: { x: 920, y: 395 }, market: { x: 1338, y: 583 } }),
    'triskel-triskel-annex': Object.freeze({ shadowX: 910, shadowY: 663, services: { x: 167, y: 536 }, bar: { x: 518, y: 414 }, market: { x: 1321, y: 423 } }),
    'ember-drift-ember-quarry': Object.freeze({ shadowX: 828, shadowY: 774, services: { x: 301, y: 565 }, bar: { x: 301, y: 235 }, market: { x: 1421, y: 499 } }),
    'ringflame-coldtrap-gasworks': Object.freeze({ shadowX: 719, shadowY: 713, services: { x: 251, y: 518 }, bar: { x: 1070, y: 527 }, market: { x: 1488, y: 442 } }),
    'ringflame-ringflame-works': Object.freeze({ shadowX: 849, shadowY: 763, services: { x: 234, y: 461 }, bar: { x: 853, y: 452 }, market: { x: 1338, y: 339 } }),
    'sable-cut-sable-stockade': Object.freeze({ shadowX: 445, shadowY: 724, services: { x: 268, y: 527 }, bar: { x: 301, y: 226 }, market: { x: 903, y: 536 } }),
    'farwatch-farwatch-observatory': Object.freeze({ shadowX: 836, shadowY: 756, services: { x: 301, y: 565 }, bar: { x: 836, y: 367 }, market: { x: 1388, y: 565 } }),
    'hushstep-torchwell': Object.freeze({ shadowX: 823, shadowY: 758, services: { x: 268, y: 499 }, bar: { x: 920, y: 518 }, market: { x: 669, y: 423 } }),
    'morrow-morrow-gardens': Object.freeze({ shadowX: 832, shadowY: 735, services: { x: 301, y: 508 }, bar: { x: 819, y: 320 }, market: { x: 1421, y: 508 } }),
    'morrow-saffron-orchard': Object.freeze({ shadowX: 836, shadowY: 775, services: { x: 184, y: 583 }, bar: { x: 819, y: 423 }, market: { x: 1505, y: 574 } }),
    'parallax-parallax-observatory': Object.freeze({ shadowX: 836, shadowY: 773, services: { x: 184, y: 630 }, bar: { x: 836, y: 621 }, market: { x: 1522, y: 405 } }),
    'unmoored-assembly': Object.freeze({ shadowX: 828, shadowY: 635, services: { x: 184, y: 508 }, bar: { x: 819, y: 311 }, market: { x: 1488, y: 583 } }),
    'ironlock-ironlock-stockade': Object.freeze({ shadowX: 844, shadowY: 697, services: { x: 284, y: 508 }, bar: { x: 819, y: 461 }, market: { x: 1438, y: 339 } }),
    'saltvault-saltvault-stockade': Object.freeze({ shadowX: 819, shadowY: 776, services: { x: 150, y: 536 }, bar: { x: 1070, y: 292 }, market: { x: 1538, y: 518 } }),
    'truce-mooring': Object.freeze({ shadowX: 841, shadowY: 773, services: { x: 1020, y: 574 }, bar: { x: 1455, y: 386 }, market: { x: 1321, y: 508 } }),
    'last-light-observatory': Object.freeze({ shadowX: 844, shadowY: 738, services: { x: 385, y: 583 }, bar: { x: 1287, y: 245 }, market: { x: 1388, y: 602 } }),
    'millpond-storage': Object.freeze({ shadowX: 840, shadowY: 781, services: { x: 284, y: 546 }, bar: { x: 719, y: 292 }, market: { x: 1488, y: 536 } }),
    'verdant-verdant-reserve': Object.freeze({ shadowX: 845, shadowY: 785, services: { x: 217, y: 583 }, bar: { x: 869, y: 555 }, market: { x: 1338, y: 461 } }),
    'claim-step': Object.freeze({ shadowX: 836, shadowY: 775, services: { x: 334, y: 499 }, bar: { x: 669, y: 405 }, market: { x: 1053, y: 583 } }),
    'slatefall-slatefall-quarry': Object.freeze({ shadowX: 836, shadowY: 775, services: { x: 284, y: 583 }, bar: { x: 836, y: 555 }, market: { x: 1404, y: 583 } }),
    'oath-quay': Object.freeze({ shadowX: 841, shadowY: 770, services: { x: 268, y: 606 }, bar: { x: 839, y: 602 }, market: { x: 1425, y: 606 } }),
    'stringer-freight-pier': Object.freeze({ shadowX: 834, shadowY: 778, services: { x: 189, y: 573 }, bar: { x: 844, y: 576 }, market: { x: 1446, y: 578 } }),
    'handshake-pier': Object.freeze({ shadowX: 831, shadowY: 774, services: { x: 244, y: 570 }, bar: { x: 836, y: 576 }, market: { x: 1396, y: 579 } }),
    'tripoint-tripoint-relay': Object.freeze({ shadowX: 835, shadowY: 797, services: { x: 273, y: 626 }, bar: { x: 781, y: 627 }, market: { x: 1398, y: 622 } }),
    'baseline-depot': Object.freeze({ shadowX: 833, shadowY: 766, services: { x: 174, y: 556 }, bar: { x: 829, y: 560 }, market: { x: 1481, y: 551 } }),
    'boreal-boreal': Object.freeze({ shadowX: 836, shadowY: 770, services: { x: 268, y: 600 }, bar: { x: 821, y: 600 }, market: { x: 1381, y: 600 } }),
    'dovetail-cooperative-plant': Object.freeze({ shadowX: 826, shadowY: 773, services: { x: 251, y: 543 }, bar: { x: 848, y: 544 }, market: { x: 1430, y: 546 } }),
    'rivet-yard': Object.freeze({ shadowX: 833, shadowY: 767, services: { x: 281, y: 566 }, bar: { x: 836, y: 571 }, market: { x: 1428, y: 556 } }),
    'sawline-depot': Object.freeze({ shadowX: 825, shadowY: 768, services: { x: 189, y: 573 }, bar: { x: 821, y: 578 }, market: { x: 1460, y: 575 } }),
    'shorecall-clinic': Object.freeze({ shadowX: 841, shadowY: 746, services: { x: 201, y: 523 }, bar: { x: 836, y: 521 }, market: { x: 1470, y: 525 } }),
    'towline-exchange': Object.freeze({ shadowX: 836, shadowY: 767, services: { x: 197, y: 586 }, bar: { x: 838, y: 587 }, market: { x: 1398, y: 589 } }),
    'vireo-vireo-quarantine-annex': Object.freeze({ shadowX: 840, shadowY: 769, services: { x: 224, y: 567 }, bar: { x: 839, y: 566 }, market: { x: 1430, y: 566 } }),
    'netloft-workshop': Object.freeze({ shadowX: 836, shadowY: 736, services: { x: 210, y: 548 }, bar: { x: 823, y: 512 }, market: { x: 1338, y: 548 } }),
    'siltbank-colony': Object.freeze({ shadowX: 837, shadowY: 725, services: { x: 225, y: 543 }, bar: { x: 815, y: 508 }, market: { x: 1358, y: 534 } }),
    'tideglass-cooperative': Object.freeze({ shadowX: 834, shadowY: 737, services: { x: 224, y: 529 }, bar: { x: 821, y: 514 }, market: { x: 1374, y: 543 } }),
    'weir-exchange': Object.freeze({ shadowX: 819, shadowY: 741, services: { x: 214, y: 561 }, bar: { x: 813, y: 540 }, market: { x: 1348, y: 552 } }),
    'bonded-pier': Object.freeze({ shadowX: 839, shadowY: 734, services: { x: 226, y: 554 }, bar: { x: 820, y: 539 }, market: { x: 1354, y: 544 } }),
    'kestrel-shelter': Object.freeze({ shadowX: 831, shadowY: 762, services: { x: 208, y: 576 }, bar: { x: 820, y: 565 }, market: { x: 1340, y: 574 } }),
    'march-cipher-relay': Object.freeze({ shadowX: 826, shadowY: 763, services: { x: 215, y: 551 }, bar: { x: 833, y: 534 }, market: { x: 1360, y: 549 } }),
    'spindle-spindle-exchange': Object.freeze({ shadowX: 831, shadowY: 736, services: { x: 219, y: 554 }, bar: { x: 818, y: 541 }, market: { x: 1333, y: 550 } }),
    'march-needlepoint-relay': Object.freeze({ shadowX: 833, shadowY: 761, services: { x: 208, y: 574 }, bar: { x: 821, y: 548 }, market: { x: 1352, y: 571 } }),
    'keelworks-keelworks-yard': Object.freeze({ shadowX: 842, shadowY: 741, services: { x: 208, y: 541 }, bar: { x: 825, y: 528 }, market: { x: 1356, y: 537 } }),
    'march-resolute-garrison': Object.freeze({ shadowX: 831, shadowY: 763, services: { x: 214, y: 556 }, bar: { x: 826, y: 569 }, market: { x: 1331, y: 552 } }),
    'argent-argent': Object.freeze({ shadowX: 816, shadowY: 770, services: { x: 251, y: 598 }, bar: { x: 824, y: 595 }, market: { x: 1350, y: 592 } }),
    'foundry-exchange': Object.freeze({ shadowX: 825, shadowY: 748, services: { x: 251, y: 552 }, bar: { x: 827, y: 554 }, market: { x: 1343, y: 546 } }),
    'bulwark-bulwark-garrison': Object.freeze({ shadowX: 833, shadowY: 749, services: { x: 212, y: 529 }, bar: { x: 825, y: 482 }, market: { x: 1389, y: 533 } }),
    'bulwark-sentinel-anchorage': Object.freeze({ shadowX: 818, shadowY: 758, services: { x: 220, y: 561 }, bar: { x: 823, y: 509 }, market: { x: 1372, y: 559 } }),
    'drifthead-terminal': Object.freeze({ shadowX: 834, shadowY: 782, services: { x: 226, y: 593 }, bar: { x: 826, y: 528 }, market: { x: 1357, y: 585 } }),
    'highglass-gallery': Object.freeze({ shadowX: 826, shadowY: 760, services: { x: 220, y: 558 }, bar: { x: 825, y: 498 }, market: { x: 1352, y: 559 } }),
    'march-horizon-terraces': Object.freeze({ shadowX: 836, shadowY: 773, services: { x: 239, y: 557 }, bar: { x: 824, y: 504 }, market: { x: 1358, y: 566 } }),
    'aperture-exchange': Object.freeze({ shadowX: 832, shadowY: 724, services: { x: 224, y: 529 }, bar: { x: 856, y: 410 }, market: { x: 1392, y: 532 } }),
    'march-crosswind-exchange': Object.freeze({ shadowX: 833, shadowY: 788, services: { x: 295, y: 602 }, bar: { x: 819, y: 584 }, market: { x: 1348, y: 602 } }),
    'march-lantern-promenade': Object.freeze({ shadowX: 831, shadowY: 767, services: { x: 201, y: 566 }, bar: { x: 856, y: 598 }, market: { x: 1413, y: 566 } }),
    'turntable-mooring': Object.freeze({ shadowX: 823, shadowY: 735, services: { x: 176, y: 534 }, bar: { x: 820, y: 446 }, market: { x: 1341, y: 533 } }),
    'march-breakwater-bastion': Object.freeze({ shadowX: 831, shadowY: 770, services: { x: 204, y: 572 }, bar: { x: 850, y: 581 }, market: { x: 1333, y: 559 } }),
    vesper: Object.freeze({ shipX: 848, shipY: 498, shadowX: 790, shadowY: 625, services: VESPER_POINTER_ANCHORS.services, market: VESPER_POINTER_ANCHORS.market, bar: VESPER_POINTER_ANCHORS.bar }),
    helix: Object.freeze({ shipX: 1280, shipY: 520, smallShipY: 560, shadowX: 1280, shadowY: 680, services: { x: 1010, y: 520 }, market: { x: 320, y: 500 }, bar: { x: 280, y: 320 } }),
    rook: Object.freeze({ shipX: 836, shipY: 560, smallShipY: 568, shadowX: 836, shadowY: 690, services: { x: 1240, y: 470 }, market: { x: 380, y: 470 }, bar: { x: 340, y: 280 } }),
    azure: Object.freeze({ shipX: 680, shipY: 430, shadowX: 500, shadowY: 580, smallShipX: 540, smallShipY: 500, smallShadowX: 450, smallShadowY: 590, atlasShipX: 650, atlasShadowX: 470, services: { x: 1190, y: 650 }, market: { x: 1290, y: 350 }, bar: { x: 250, y: 320 } }),
    // Acheron’s new 1280×720 plates have deliberately different staging:
    // Haven’s landing circle is low and central, Unity’s is in the open
    // foreground below the drydocks, and Cinderfall’s is on the white floor
    // ring. Keep these in the same 1672×941 authoring space as the legacy
    // plates so the shared conversion above handles every viewport.
    haven: Object.freeze({ shipX: 848, shipY: 680, shadowX: 848, shadowY: 740, services: { x: 1340, y: 562 }, market: { x: 327, y: 523 }, bar: { x: 1019, y: 444 } }),
    'league-yard': Object.freeze({ shipX: 848, shipY: 790, shadowX: 848, shadowY: 860, shipScale: 0.95, shadowScale: 0.95, services: { x: 1340, y: 569 }, market: { x: 366, y: 588 }, bar: { x: 1397, y: 359 } }),
    cinderfall: Object.freeze({ shipX: 850, shipY: 740, shadowX: 850, shadowY: 800, services: { x: 1340, y: 614 }, market: { x: 314, y: 549 }, bar: { x: 1045, y: 517 } }),
    cairn: Object.freeze({ shipX: 820, shipY: 600, shadowX: 770, shadowY: 720, shipScale: 1.15, shadowScale: 1.15, services: { x: 240, y: 480 }, market: { x: 1000, y: 450 }, bar: { x: 1350, y: 440 } }),
    'meridian-prime': Object.freeze({ shipX: 500, shipY: 620, shadowX: 450, shadowY: 735, shipScale: 1.18, shadowScale: 1.18, services: { x: 1320, y: 620 }, market: { x: 1380, y: 360 }, bar: { x: 1050, y: 480 } }),
    'crownlight-city': Object.freeze({ shadowX: 770, shadowY: 691, services: { x: 1334, y: 520 }, market: { x: 203, y: 484 }, bar: { x: 1189, y: 344 } }),
    'serein-colony': Object.freeze({ shadowX: 836, shadowY: 708, services: { x: 142, y: 529 }, market: { x: 1275, y: 538 }, bar: { x: 532, y: 498 } }),
    'glass-wash-clinic': Object.freeze({ shadowX: 836, shadowY: 746, services: { x: 232, y: 538 }, market: { x: 1290, y: 529 }, bar: { x: 704, y: 287 } }),
    argent: Object.freeze({ shipX: 840, shipY: 600, shadowX: 790, shadowY: 705, shipScale: 1.18, shadowScale: 1.18, services: { x: 440, y: 500 }, market: { x: 1320, y: 500 }, bar: { x: 650, y: 300 } }),
    'gatehouse-twelve': Object.freeze({ shipX: 560, shipY: 600, shadowX: 510, shadowY: 710, shipScale: 1.08, shadowScale: 1.08, services: { x: 260, y: 420 }, market: { x: 1100, y: 400 }, bar: { x: 1300, y: 300 } }),
    'wardline-wardline-garrison': Object.freeze({ shadowX: 836, shadowY: 750, services: { x: 156, y: 505 }, market: { x: 1307, y: 506 }, bar: { x: 492, y: 459 } }),
    'anvil-anvil-assembly-yard': Object.freeze({ shadowX: 836, shadowY: 752, services: { x: 148, y: 508 }, market: { x: 1283, y: 535 }, bar: { x: 722, y: 272 } }),
    blackglass: Object.freeze({ shipX: 420, shipY: 620, shadowX: 370, shadowY: 730, shipScale: 1.05, shadowScale: 1.05, services: { x: 1320, y: 700 }, market: { x: 1260, y: 480 }, bar: { x: 1250, y: 250 } }),
    cinder: Object.freeze({ shipX: 1130, shipY: 610, shadowX: 1070, shadowY: 725, shipScale: 1.15, shadowScale: 1.15, services: { x: 1280, y: 520 }, market: { x: 250, y: 680 }, bar: { x: 300, y: 350 } }),
    'coppercut-coppercut-quarry': Object.freeze({ shadowX: 1050, shadowY: 768, services: { x: 1340, y: 595 }, market: { x: 540, y: 587 }, bar: { x: 125, y: 604 } }),
    'keelworks-twinlift-drydock': Object.freeze({ shadowX: 836, shadowY: 790, services: { x: 205, y: 585 }, market: { x: 1320, y: 585 }, bar: { x: 760, y: 512 } }),
    torchwell: Object.freeze({ shipX: 840, shipY: 600, shadowX: 790, shadowY: 710, shipScale: 1.05, shadowScale: 1.05, services: { x: 420, y: 540 }, market: { x: 700, y: 480 }, bar: { x: 900, y: 470 } }),
    'torchline-torchline-gasworks': Object.freeze({ shadowX: 856, shadowY: 706, services: { x: 119, y: 557 }, market: { x: 990, y: 520 }, bar: { x: 324, y: 475 } }),
    nacre: Object.freeze({ shipX: 390, shipY: 610, shadowX: 340, shadowY: 720, shipScale: 1.1, shadowScale: 1.1, services: { x: 40, y: 650 }, market: { x: 900, y: 410 }, bar: { x: 340, y: 390 } }),
    'sidereal-sidereal-laboratory': Object.freeze({ shadowX: 836, shadowY: 690, services: { x: 877, y: 466 }, market: { x: 1189, y: 482 }, bar: { x: 185, y: 483 } }),
    boreal: Object.freeze({ shipX: 1230, shipY: 640, shadowX: 1175, shadowY: 750, shipScale: 1.15, shadowScale: 1.15, services: { x: 300, y: 620 }, market: { x: 650, y: 540 }, bar: { x: 960, y: 330 } }),
    shepherd: Object.freeze({ shipX: 450, shipY: 610, shadowX: 400, shadowY: 710, shipScale: 1.05, shadowScale: 1.05, services: { x: 690, y: 560 }, market: { x: 900, y: 450 }, bar: { x: 370, y: 360 } }),
    'ash-register-vault': Object.freeze({ shadowX: 836, shadowY: 750, services: { x: 155, y: 500 }, market: { x: 1290, y: 535 }, bar: { x: 727, y: 492 } }),
});
const INITIAL_PREVIEW_SHIP_ID = VESPER_SHIP_PROFILES[DEV_PREVIEW_SHIP_ID]
    ? DEV_PREVIEW_SHIP_ID
    : VESPER_SHIP_PROFILES[VESPER_HOVER_SHIP_ID]
        ? VESPER_HOVER_SHIP_ID
        : undefined;
const COCKPIT_ART_BY_SHIP = Object.freeze({
    speedster: './assets/remaster/cockpit-speedster-sprite-v4.png',
    legionary: './assets/remaster/cockpit-legionary-sprite-v3.png',
    andromeda: './assets/remaster/cockpit-andromeda-sprite-v2.png',
    torsas: './assets/remaster/cockpit-torsas-sprite-v4.png',
    astra: './assets/remaster/cockpit-astra-sprite-v2.png',
    wayfarer: './assets/remaster/cockpit-wayfarer-sprite.png',
    vanguard: './assets/remaster/cockpit-vanguard-sprite-v7.png',
    talon: './assets/remaster/cockpit-talon-sprite-v6.png',
    prospector: './assets/remaster/cockpit-prospector-sprite-v3.png',
    lancer: './assets/remaster/cockpit-lancer-sprite-v2.png',
    atlas: './assets/remaster/cockpit-atlas-sprite-v4.png',
});
const COCKPIT_BEZEL_BY_SHIP = {
    "wayfarer": {
        "own": [
            18.0,
            71.0,
            17.6,
            22.6
        ],
        "radar": [
            42.2,
            70.2,
            14.7,
            22.9
        ],
        "target": [
            64.1,
            70.6,
            18.7,
            22.5
        ]
    },
    "vanguard": {
        "own": [
            23.4,
            17.6,
            11.2,
            8.9
        ],
        "radar": [
            41.3,
            11.8,
            17.4,
            12.2
        ],
        "target": [
            65.4,
            17.6,
            11.2,
            8.9
        ]
    },
    "talon": {
        "own": [
            40.4,
            82.7,
            18.8,
            9.8
        ],
        "radar": [
            81.9,
            28.5,
            8.9,
            15.5
        ],
        "target": [
            40.8,
            11.9,
            18.4,
            6.9
        ]
    },
    "prospector": {
        "own": [
            11.1,
            22.1,
            11.7,
            13.8
        ],
        "radar": [
            11.4,
            41.8,
            10.6,
            18.8
        ],
        "target": [
            39.9,
            76.6,
            20.3,
            14.0
        ]
    },
    "lancer": {
        "own": [
            36.4,
            73.2,
            27.3,
            18.9
        ],
        "radar": [
            15.1,
            24.2,
            17.5,
            24.2
        ],
        "target": [
            67.3,
            24.3,
            17.6,
            24.1
        ]
    },
    "atlas": {
        "own": [
            7.5,
            20.1,
            12.5,
            16.7
        ],
        "radar": [
            80.7,
            20.8,
            12.8,
            22.8
        ],
        "target": [
            36.7,
            6.6,
            26.5,
            14.9
        ]
    },
    "speedster": {
        "own": [
            4.5,
            20.6,
            11.4,
            13.2
        ],
        "radar": [
            41.9,
            62.8,
            16.3,
            28.9
        ],
        "target": [
            83.6,
            25.5,
            11.6,
            13.4
        ]
    },
    "legionary": {
        "own": [
            44.4,
            80.6,
            11.2,
            7.5
        ],
        "radar": [
            28.7,
            76.8,
            11.8,
            10.8
        ],
        "target": [
            59.5,
            76.8,
            11.8,
            10.8
        ]
    },
    "andromeda": {
        "own": [
            39.4,
            75.6,
            21.4,
            15.9
        ],
        "radar": [
            9.6,
            41.6,
            14.4,
            25.2
        ],
        "target": [
            66.3,
            26.6,
            23.9,
            19.9
        ]
    },
    "torsas": {
        "target": [
            8.1,
            19.3,
            15.1,
            16.7
        ],
        "radar": [
            82.4,
            15.9,
            11.4,
            20.9
        ],
        "own": [
            37.4,
            86.5,
            25.2,
            10.4
        ]
    },
    "astra": {
        "target": [
            58.7,
            72.3,
            17.4,
            14.9
        ],
        "own": [
            23.9,
            72.3,
            17.3,
            14.9
        ],
        "radar": [
            43.4,
            10.3,
            13.2,
            22.8
        ]
    }
};
// Readable instruments mounted to each hull’s structural frame.
const COCKPIT_LAYOUT_BY_SHIP = Object.freeze({
    'wayfarer': {
        own: {left: '18%', top: '71%', width: '17.6%', height: '22.6%'},
        radar: {left: '42.2%', top: '70.2%', width: '14.7%', height: '22.9%'},
        target: {left: '64.1%', top: '70.6%', width: '18.7%', height: '22.5%'},
        hyperdrive: {left: '50%', top: '63.7%', width: '18%', height: '4%'},
    },
    'vanguard': {
        own: {left: '19.98%', top: '13.00%', width: '18.04%', height: '18.0%'},
        ownPhone: {left: '17%', top: '6%', width: '19%', height: '20%'},
        radar: {left: '43.50%', top: '7.90%', width: '13.0%', height: '20.0%'},
        radarPhone: {left: '44%', top: '3%', width: '12%', height: '19%'},
        target: {left: '61.98%', top: '13.00%', width: '18.04%', height: '18.0%'},
        targetPhone: {left: '64%', top: '6%', width: '19%', height: '20%'},
        hyperdrive: {left: '50%', top: '90%', width: '18%', height: '4%'},
        hyperdrivePhone: {left: '50%', top: '89%', width: '20%', height: '6%'},
    },
    'talon': {
        own: {left: '37.50%', top: '78.00%', width: '24.6%', height: '18.0%'},
        ownPhone: {left: '38.05%', top: '73.50%', width: '23.5%', height: '23.5%'},
        radar: {left: '81.90%', top: '28.50%', width: '8.9%', height: '15.5%'},
        radarPhone: {left: '79.85%', top: '24.25%', width: '13.0%', height: '24.0%'},
        target: {left: '38.52%', top: '7.00%', width: '22.96%', height: '18.0%'},
        targetPhone: {left: '38.25%', top: '4.25%', width: '23.5%', height: '23.5%'},
        hyperdrive: {left: '23%', top: '91%', width: '17%', height: '4%'},
        hyperdrivePhone: {left: '19%', top: '88%', width: '21%', height: '6%'},
    },
    'prospector': {
        own: {left: '7.11%', top: '20.00%', width: '19.68%', height: '18.0%'},
        ownPhone: {left: '5.20%', top: '17.25%', width: '23.5%', height: '23.5%'},
        radar: {left: '11.40%', top: '41.80%', width: '10.6%', height: '18.8%'},
        radarPhone: {left: '11.40%', top: '41.80%', width: '10.6%', height: '18.8%'},
        target: {left: '38.57%', top: '74.60%', width: '22.96%', height: '18.0%'},
        targetPhone: {left: '38.30%', top: '71.85%', width: '23.5%', height: '23.5%'},
        hyperdrive: {left: '50%', top: '5%', width: '20%', height: '4%'},
        hyperdrivePhone: {left: '50%', top: '5%', width: '22%', height: '6%'},
    },
    'lancer': {
        own: {left: '38.52%', top: '74%', width: '22.96%', height: '18%'},
        ownPhone: {left: '38.25%', top: '73.5%', width: '23.5%', height: '23.5%'},
        radar: {left: '6%', top: '13%', width: '17.5%', height: '24.2%'},
        radarPhone: {left: '7%', top: '16%', width: '18%', height: '28%'},
        target: {left: '75.07%', top: '13.0%', width: '18.86%', height: '18%'},
        targetPhone: {left: '70.25%', top: '16.0%', width: '23.5%', height: '23.5%'},
        hyperdrive: {left: '50%', top: '69%', width: '18%', height: '4%'},
        hyperdrivePhone: {left: '50%', top: '67%', width: '21%', height: '6%'},
    },
    'atlas': {
        own: {left: '3.91%', top: '19.45%', width: '19.68%', height: '18.0%'},
        ownPhone: {left: '5%', top: '22%', width: '23.5%', height: '23.5%'},
        radar: {left: '80.70%', top: '20.80%', width: '12.8%', height: '22.8%'},
        radarPhone: {left: '80.70%', top: '20.80%', width: '12.8%', height: '22.8%'},
        target: {left: '37.65%', top: '5.00%', width: '24.6%', height: '18.0%'},
        targetPhone: {left: '38.20%', top: '4.00%', width: '23.5%', height: '23.5%'},
        hyperdrive: {left: '23%', top: '8%', width: '15%', height: '4%'},
        hyperdrivePhone: {left: '23%', top: '8%', width: '15%', height: '6%'},
    },
    'speedster': {
        own: {left: '4%', top: '18.0%', width: '19.68%', height: '18%'},
        ownPhone: {left: '2%', top: '17.0%', width: '23.5%', height: '23.5%'},
        radar: {left: '41.9%', top: '62.8%', width: '16.3%', height: '28.9%'},
        radarPhone: {left: '42%', top: '65%', width: '16%', height: '28%'},
        target: {left: '75.5%', top: '22.0%', width: '19.68%', height: '18%'},
        targetPhone: {left: '74.5%', top: '12.0%', width: '23.5%', height: '23.5%'},
        hyperdrive: {left: '50%', top: '60%', width: '18%', height: '4%'},
        hyperdrivePhone: {left: '50%', top: '61%', width: '22%', height: '6%'},
    },
    'legionary': {
        own: {left: '24.16%', top: '78.0%', width: '19.68%', height: '18%'},
        ownPhone: {left: '18.25%', top: '73.5%', width: '23.5%', height: '23.5%'},
        radar: {left: '47%', top: '74%', width: '13%', height: '22%'},
        radarPhone: {left: '45%', top: '72%', width: '13%', height: '24%'},
        target: {left: '63.16%', top: '78.0%', width: '19.68%', height: '18%'},
        targetPhone: {left: '60.75%', top: '73.5%', width: '23.5%', height: '23.5%'},
        hyperdrive: {left: '50%', top: '5%', width: '20%', height: '4%'},
        hyperdrivePhone: {left: '50%', top: '5%', width: '22%', height: '6%'},
    },
    'andromeda': {
        own: {left: '37.80%', top: '74.55%', width: '24.6%', height: '18.0%'},
        ownPhone: {left: '38.35%', top: '71.80%', width: '23.5%', height: '23.5%'},
        radar: {left: '9.6%', top: '41.6%', width: '14.4%', height: '25.2%'},
        radarPhone: {left: '9.6%', top: '41.6%', width: '14.4%', height: '25.2%'},
        target: {left: '66.36%', top: '27.55%', width: '23.78%', height: '18.0%'},
        targetPhone: {left: '66.50%', top: '24.80%', width: '23.5%', height: '23.5%'},
        hyperdrive: {left: '50%', top: '69%', width: '20%', height: '4%'},
        hyperdrivePhone: {left: '50%', top: '65.5%', width: '22%', height: '6%'},
    },
    'torsas': {
        own: {left: '36.88%', top: '78.0%', width: '26.24%', height: '18%'},
        ownPhone: {left: '38.25%', top: '73.5%', width: '23.5%', height: '23.5%'},
        radar: {left: '82.4%', top: '15.9%', width: '11.4%', height: '20.9%'},
        radarPhone: {left: '82.4%', top: '15.9%', width: '11.4%', height: '20.9%'},
        target: {left: '7.34%', top: '18.65%', width: '21.32%', height: '18.0%'},
        targetPhone: {left: '6.25%', top: '15.90%', width: '23.5%', height: '23.5%'},
        hyperdrive: {left: '50%', top: '6%', width: '22%', height: '4%'},
        hyperdrivePhone: {left: '50%', top: '6%', width: '24%', height: '6%'},
    },
    'astra': {
        own: {left: '22.30%', top: '70.75%', width: '20.5%', height: '18.0%'},
        ownPhone: {left: '20.80%', top: '68.00%', width: '23.5%', height: '23.5%'},
        radar: {left: '43.4%', top: '10.3%', width: '13.2%', height: '22.8%'},
        radarPhone: {left: '43.4%', top: '10.3%', width: '13.2%', height: '22.8%'},
        target: {left: '57.15%', top: '70.75%', width: '20.5%', height: '18.0%'},
        targetPhone: {left: '55.65%', top: '68.00%', width: '23.5%', height: '23.5%'},
        hyperdrive: {left: '50%', top: '88%', width: '10%', height: '4%'},
        hyperdrivePhone: {left: '50%', top: '87%', width: '10%', height: '6%'},
    },
});
const OUTFIT_CATEGORY_KEYS = Object.freeze({ turrets:'TURRETS',power:'POWER',guns: 'Gun', launchers: 'Missile', drive: 'DRIVE', defense: 'DEFENSE', utility: 'UTILITY' });
const OUTFIT_CATEGORY_TO_KEY = Object.freeze({ gun: 'guns', launcher: 'launchers', drive: 'drive', defense: 'defense', utility: 'utility' });
const OUTFIT_DEALER_CATEGORIES = Object.freeze({
    guns: Object.freeze({ label: 'GUNS', accepts: ['gun'] }),
    launchers: Object.freeze({ label: 'MISSILES', accepts: ['launcher'] }),
    systems: Object.freeze({ label: 'SYSTEMS', accepts: ['drive', 'defense', 'utility'] }),
    locker: Object.freeze({ label: 'LOCKER', accepts: ['gun', 'launcher', 'drive', 'defense', 'utility'] }),
});
export class GameUI {
    root;
    viewport;
    actions;
    save;
    dockLocation;
    dockTab = 'concourse';
    dockTerminal = 'concourse';
    marketPoint = '';
    marketCommodityId = commodityIds[0];
    marketQuantity = 1;
    shipDetailId;
    barPanel = 'people';
    barPersonId;
    dialogueTopic = 'greeting';
    missionBoardTab = 'available';
    missionSelectedId;
    missionDiscardId;
    storyOpen = false;
    missionMobileDetail = false;
    // Phones show the commodity catalog or one trade ticket, never both. The
    // wide layout keeps its two columns; the flag only drives the CSS split.
    titleVisible = true;
    hasCareerSave = false;
    newCareerConfirm = false;
    observerScenario = '1v1';
    observerDifficulty = 'veteran';
    observerBlueFit = 'varied';
    observerRedFit = 'varied';
    observerNodes = new Map();
    radarContext;
    radarLayoutDirty = true;
    radarCssWidth = 0;
    radarCssHeight = 0;
    radarPixelRatio = 0;
    // DOM cache: the cockpit HUD is built once and never re-rendered, so the
    // per-frame updateHud path reads nodes from this map instead of re-querying
    // the document dozens of times per frame.
    elementCache = new Map();
    shipPreviews = [];
    shipPreviewGeneration = 0;
    recentEvents = [];
    mapPointer;
    lastMapPointerSelection;
    mapView = 'sector';
    lastHud;
    cockpitShipId = 'wayfarer';
    vesperPreviewShipId = INITIAL_PREVIEW_SHIP_ID;
    vesperLaunchTransition = false;
    vesperLaunchTimer;
    // The dealer is item-first: select hardware, then one compatible bay, and
    // confirm that single transaction. No fleet tabs or multi-step draft live
    // behind the screen.
    outfittingItemId;
    outfittingMountId;
    outfittingCategory = 'guns';
    outfittingStage = 'overview';
    outfittingNotice;
    // Keep decoded images only for the active cockpit, the current dock, and
    // one predicted dock. Network responses remain in the service-worker cache,
    // while this small retained set prevents a second decode during screen
    // changes without growing to every multi-megabyte station plate visited.
    warmImageRecords = new Map();
    warmImageSlots = new Map();
    constructor(host) {
        host.innerHTML = this.shellMarkup();
        this.root = host.querySelector('#game-shell');
        installRetroDisplay(this.root);
        this.viewport = host.querySelector('#viewport');
        const radar = host.querySelector('#radar');
        this.radarContext = radar.getContext('2d');
        this.ownHullCanvas = host.querySelector('#own-hull-outline');
        this.targetHullCanvas = host.querySelector('#target-hull-outline');
        this.targetLayout = host.querySelector('.screen-target-layout');
        this.targetScreen = host.querySelector('.cockpit-screen-target');
        this.boostButtons = host.querySelectorAll('.touch-boost');
        this.cockpitArtwork = new PaintedCockpit(this.root, {toggleTransponder: () => {
            if (!this.isModalOpen) this.actions?.toggleTransponder?.();
        }});
        this.fullscreen = new FullscreenUI(this);
        this.bindStaticEvents();
        bindEquipmentInventory(this);
        this.syncFullscreenButton();
        document.addEventListener('fullscreenchange', this.syncFullscreenButton);
        document.addEventListener('webkitfullscreenchange', this.syncFullscreenButton);
        // React instantly to a physical rotation (phones/tablets) so the forced
        // landscape overlay clears the moment the device is flipped.
        if (typeof matchMedia === 'function') {
            const portraitQuery = matchMedia('(orientation: portrait)');
            this.portraitQuery = portraitQuery;
            portraitQuery.addEventListener?.('change', this.updateOrientationNotice);
        }
        this.updateOrientationNotice();
        window.addEventListener('resize', () => {
            this.monitorRatio = monitorRasterRatio();
            this.hudWidth = undefined;
            this.radarLayoutDirty = true;
            this.cockpitVisibilityDirty = true;
            this.cockpitArtwork?.invalidate();
            this.updateOrientationNotice();
            this.syncConcourseOverlay();
            this.scheduleCommsFit();
        });
    }
    setActions(actions) {
        this.actions = actions;
    }
    el(selector) {
        let node = this.elementCache.get(selector);
        if (node === undefined) {
            node = this.root.querySelector(selector);
            this.elementCache.set(selector, node);
        }
        return node;
    }
    attachSave(save) {
        if(this.save!==save)this.clearSpacePickups();
        this.save = save;
        this.setCockpitShip(save?.player?.shipId);
    }
    setCockpitShip(shipId = 'wayfarer', {review = false, shell} = {}) {
        const nextId = getCockpitDefinition(shipId,{review}) ? shipId : shipId === 'blade' ? 'legionary' : COCKPIT_ART_BY_SHIP[shipId] ? shipId : 'wayfarer';
        if (this.cockpitShipId === nextId && this.root.dataset.cockpitShip === nextId)
            return;
        // The approved starter frame and hand replace its legacy cockpit plate.
        const kit = Boolean(getCockpitDefinition(nextId,{review}));
        const deferPaint = kit && !review && !shell && !!cockpitDesignFor(nextId);
        if (deferPaint) this.clearWarmImageSlot('flight-core');
        else void this.preloadImageSet('flight-core', kit ? paintedCockpitAssets(nextId) : [COCKPIT_ART_BY_SHIP[nextId]], { priority: 'high' });
        this.cockpitShipId = nextId;
        if (kit) this.cockpitArtwork?.activate(nextId,{review,shell,deferPaint});
        else this.cockpitArtwork?.deactivate();
        this.radarLayoutDirty = true;
        this.cockpitVisibilityDirty = true;
        this.root.dataset.cockpitShip = nextId;
        if (!kit) {
            this.el('.canopy-aperture')?.setAttribute('points',CANOPY_APERTURES[nextId]);
            this.el('.canopy-art-mask')?.setAttribute('href',COCKPIT_ART_BY_SHIP[nextId]);
        }
        const instruments = this.el('.cockpit-instruments');
        instruments?.removeAttribute('style');
        for (const [screen, layout] of Object.entries(COCKPIT_LAYOUT_BY_SHIP[kit ? 'wayfarer' : nextId])) {
            for (const [property, value] of Object.entries(layout))
                instruments?.style?.setProperty?.('--cockpit-' + screen.replace('Phone', '-phone') + '-' + property, value);
        }
        // Legacy hulls reuse their painted bezel around resized apertures.
        // CSS crops the sprite; no extra textures, downloads or canvas redraws.
        if (!kit) for (const [panel, [x,y,w,h]] of Object.entries(COCKPIT_BEZEL_BY_SHIP[nextId])) {
            let bezel = instruments.querySelector('.cockpit-bezel-' + panel);
            if (!bezel) {
                bezel = document.createElement('div');
                bezel.className = 'cockpit-bezel cockpit-bezel-' + panel;
                bezel.setAttribute('aria-hidden','true');
                instruments.append(bezel);
            }
            const cw=w*1.16, ch=h*1.24;
            bezel.style.setProperty('--bezel-art', `url("${new URL(COCKPIT_ART_BY_SHIP[nextId], document.baseURI).href}")`);
            bezel.style.setProperty('--bezel-size', `${10000/cw}% ${10000/ch}%`);
            bezel.style.setProperty('--bezel-position', `${(x-w*.08)/(100-cw)*100}% ${(y-h*.12)/(100-ch)*100}%`);
        }
        const art = this.el('.cockpit-art');
        if (art) {
            art.style.backgroundImage = kit ? 'none' : `url("${COCKPIT_ART_BY_SHIP[nextId]}")`;
        }
        this.scheduleCommsFit();
    }
    // Per-frame approved cockpit animation (anchored hand and control feedback).
    updateCockpitKit(dt, actions) {
        this.cockpitArtwork?.update(dt, actions);
        if (this.touchGuidePending && !this.planetTransitOverlay && !this.isModalOpen && this.root.querySelector('#loading-screen').classList.contains('is-hidden'))
            this.showTouchGuide();
    }
    // A hull hit in ship-local axes sparks the painted frame on that side.
    cockpitHullHit(x, y, z, strength) {
        this.cockpitArtwork?.damageHit(x, y, z, strength);
    }
    updateShakenBracket(projection,edge,active) {
        const bracket=this.el('#target-bracket'),pointer=this.el('#target-edge-pointer');
        bracket.classList.toggle('shake-tracking',active);
        pointer.classList.toggle('shake-tracking',active);
        bracket.classList.toggle('is-hidden',!projection?.visible || projection.behind || Boolean(edge));
        if(projection){bracket.style.transform=`translate(${projection.x}px, ${projection.y}px)`;
            if(active&&projection.visible&&!projection.behind&&!edge)bracket.classList.toggle('behind-frame',!this.cockpitPointVisible(projection.x,projection.y));}
        pointer.classList.toggle('is-hidden',!edge);
        if(edge){
            pointer.style.transform=`translate(${edge.x}px, ${edge.y}px)`;
            this.el('#target-edge-pointer i').style.transform=`rotate(${edge.angleDeg}deg)`;
        }
    }
    updateSight(lead,hit,style) {
        const marker=this.el('.lead-marker'),reticle=this.el('.reticle');
        if(!marker || !reticle)return;
        if(hit && style && reticle.dataset.impact!==style)reticle.dataset.impact=style;
        if(reticle.dataset.hit!==(hit??''))reticle.dataset.hit=hit??'';
        if(marker.hidden===Boolean(lead))marker.hidden=!lead;
        if(!lead)return;
        const x=Math.round(lead.x),y=Math.round(lead.y);
        if(this.leadX!==x || this.leadY!==y){
            marker.style.transform=`translate(${x}px,${y}px)`;
            this.leadX=x;this.leadY=y;
        }
        // Lined up for a hit, the diamond takes the gold "fire now" accent.
        const tone=lead.solution?'solution':lead.relation;
        if(this.leadTone!==tone){
            marker.style.color=lead.solution?'var(--void-gold)':relationColor(lead.relation);
            this.leadTone=tone;
        }
        marker.classList.toggle('in-range',lead.inRange);
        marker.classList.toggle('on-solution',lead.solution);
        marker.classList.toggle('close-lead',lead.close);
        marker.classList.toggle('behind-frame',Boolean(lead.behindFrame));
    }
    cockpitPointVisible(x,y,shipId=this.save?.player?.shipId) {
        if(shipId!==this.cockpitShipId)this.setCockpitShip(shipId);
        if(this.cockpitArtwork?.active)return this.cockpitArtwork.pointVisible(x,y);
        const art=this.el('.cockpit-art');
        if(!art)return true;
        // Layout reads happen only after a hull/viewport change. The HUD's
        // steady-state visibility check samples a cached byte, not the DOM.
        if(this.cockpitVisibilityDirty||!this.cockpitVisibility?.rect.width){
            this.cockpitVisibility={rect:art.getBoundingClientRect(),blockers:[...this.root.querySelectorAll('.cockpit-screen,.cockpit-bezel,#hyperdrive-card')].filter(e=>e.getClientRects().length).map(e=>e.getBoundingClientRect()),
                fallback:CANOPY_APERTURES[this.cockpitShipId].split(' ').map(p=>p.split(',').map(Number))};
            this.cockpitVisibilityDirty=false;
        }
        const {rect,blockers,fallback}=this.cockpitVisibility;
        if(blockers.some(r=>x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom))return false;
        const u=(x-rect.left)/rect.width,v=(y-rect.top)/rect.height;
        if(u<0||u>=1||v<0||v>=1)return true;
        if(this.cockpitShipId==='lancer'&&cockpitPolygonContains(LANCER_CANOPY_OPENING,u*100,v*100))return true;
        this.cockpitAlphaMasks??=new Map();
        let mask=this.cockpitAlphaMasks.get(this.cockpitShipId);
        const image=this.warmImageRecords.get(COCKPIT_ART_BY_SHIP[this.cockpitShipId]);
        if(!mask&&image?.ready){
            const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
            const ctx=canvas.getContext('2d',{willReadFrequently:true});
            ctx.drawImage(image.image,0,0,256,256);const rgba=ctx.getImageData(0,0,256,256).data;
            mask=new Uint8Array(256*256);for(let i=0;i<mask.length;i++)mask[i]=rgba[i*4+3];
            this.cockpitAlphaMasks.set(this.cockpitShipId,mask);
        }
        return mask?mask[Math.floor(v*256)*256+Math.floor(u*256)]<128:cockpitPolygonContains(fallback,u*1000,v*1000);
    }
    warmImage(url, priority = 'low') {
        let record = this.warmImageRecords.get(url);
        if (record) {
            if (priority === 'high')
                record.image.fetchPriority = 'high';
            return record;
        }
        const image = new Image();
        image.decoding = 'async';
        image.fetchPriority = priority;
        const loaded = new Promise((resolve) => {
            image.addEventListener('load', () => resolve(true), { once: true });
            image.addEventListener('error', () => resolve(false), { once: true });
        });
        record = { image, refs: 0, ready: false, failed: false, promise: undefined };
        record.promise = (async () => {
            // Decode the original artwork once. No palette conversion,
            // resampling or duplicate converted bitmap is needed.
            image.src = url;
            // Both network and decode have timeouts: WebKit has shipped cases
            // where decode() never settles for background images.
            let ok = await settleWarmupPromise(loaded);
            if (ok && typeof image.decode === 'function')
                await settleWarmupPromise(Promise.resolve().then(() => image.decode()), false);
            ok = Boolean(ok || image.naturalWidth > 0);
            record.ready = Boolean(ok && image.naturalWidth > 0);
            record.failed = !record.ready;
            return record.ready;
        })();
        this.warmImageRecords.set(url, record);
        return record;
    }
    releaseWarmImage(url) {
        const record = this.warmImageRecords.get(url);
        if (!record)
            return;
        record.refs = Math.max(0, record.refs - 1);
        if (record.refs === 0) {
            void record.promise.finally(() => {
                if (record.refs === 0 && this.warmImageRecords.get(url) === record)
                    this.warmImageRecords.delete(url);
            });
        }
    }
    clearWarmImageSlot(slot) {
        const urls = this.warmImageSlots.get(slot);
        if (!urls)
            return;
        this.warmImageSlots.delete(slot);
        for (const url of urls)
            this.releaseWarmImage(url);
    }
    preloadImageSet(slot, urls, { priority = 'low' } = {}) {
        const next = new Set(urls.filter(Boolean));
        const previous = this.warmImageSlots.get(slot) ?? new Set();
        for (const url of previous) {
            if (!next.has(url))
                this.releaseWarmImage(url);
        }
        for (const url of next) {
            if (!previous.has(url)) {
                const record = this.warmImage(url, priority);
                record.refs += 1;
            }
            else if (priority === 'high') {
                this.warmImage(url, priority);
            }
        }
        this.warmImageSlots.set(slot, next);
        return Promise.all([...next].map((url) => this.warmImage(url, priority).promise))
            .then((results) => results.every(Boolean));
    }
    locationAssetUrls(locationId, shipId = this.save?.player?.shipId ?? 'wayfarer') {
        const location = LOCATIONS[locationId];
        const art = ACTIVE_DOCK_ART_BY_LOCATION[dockArtId(locationId)];
        if (!location || !art)
            return [];
        const urls = [art.concourse];
        // The owned hull is a live model. Ship portraits no longer belong to
        // the concourse image/decode bundle.
        if (tutorialCampaignSummary(this.save)?.active)
            urls.push(NPC_PORTRAIT_BY_ID['rin-vek']);
        return [...new Set(urls.filter(Boolean))];
    }
    preloadLocationAssets(locationId, { slot = 'location-next', priority = 'low', shipId = this.save?.player?.shipId } = {}) {
        if (!DOCK_LOCATION_IDS.includes(locationId)) {
            this.clearWarmImageSlot(slot);
            return Promise.resolve(false);
        }
        return this.preloadImageSet(slot, this.locationAssetUrls(locationId, shipId), { priority });
    }
    activateLocationAssets(locationId, shipId = this.save?.player?.shipId, priority = 'high') {
        const ready = this.preloadLocationAssets(locationId, { slot: 'location-current', priority, shipId });
        this.clearWarmImageSlot('location-next');
        return ready;
    }
    predictLocationAssets(locationId, shipId = this.save?.player?.shipId) {
        const connection = globalThis.navigator?.connection;
        if (connection?.saveData || /(^|-)2g$/.test(connection?.effectiveType ?? '')) {
            this.clearWarmImageSlot('location-next');
            return Promise.resolve(false);
        }
        // Reuse the dormant dock renderer's single station assembly during
        // approach/hyperdrive. Do not create another WebGL context or render
        // a hidden film while the pilot is flying.
        if (LOCATIONS[locationId]?.kind === 'station' && this.concourseShip?.paused && !this.concourseShip.transit)
            void this.concourseShip.prepareStation(locationId,this.save?.world.seed).catch(() => {});
        return this.preloadLocationAssets(locationId, { slot: 'location-next', priority: 'low', shipId });
    }
    preloadSessionAssets(save, { priority = 'high', includeLocation = true } = {}) {
        const owned = save?.player?.shipId;
        const shipId = hasPaintedCockpit(owned) || COCKPIT_ART_BY_SHIP[owned] ? owned : 'wayfarer';
        const cockpitArt = hasPaintedCockpit(shipId) ? (cockpitDesignFor(shipId) ? [] : paintedCockpitAssets(shipId)) : [COCKPIT_ART_BY_SHIP[shipId]];
        const jobs = [this.preloadImageSet('flight-core', cockpitArt, { priority })];
        if (!includeLocation) {
            this.clearWarmImageSlot('location-current');
            this.clearWarmImageSlot('location-next');
        }
        if (includeLocation && save?.player?.dockedAt)
            jobs.push(this.activateLocationAssets(save.player.dockedAt, shipId, priority));
        else if (includeLocation && DOCK_LOCATION_IDS.includes(save?.player?.navTargetId))
            jobs.push(this.predictLocationAssets(save.player.navTargetId, shipId));
        return Promise.all(jobs).then((results) => results.every(Boolean));
    }
    assetWarmSnapshot() {
        const slots = {};
        for (const [slot, urls] of this.warmImageSlots) {
            const records = [...urls].map((url) => this.warmImageRecords.get(url));
            slots[slot] = {
                count: urls.size,
                ready: records.filter((record) => record?.ready).length,
                failed: records.filter((record) => record?.failed).length,
            };
        }
        return { retained: this.warmImageRecords.size, slots };
    }
    getVesperShipId(shipId = this.save?.player?.shipId) {
        if (PREVIEW_MODE && VESPER_SHIP_PROFILES[this.vesperPreviewShipId])
            return this.vesperPreviewShipId;
        return VESPER_SHIP_PROFILES[shipId] ? shipId : 'wayfarer';
    }
    getVesperShipProfile(shipId = this.save?.player?.shipId) {
        return VESPER_SHIP_PROFILES[this.getVesperShipId(shipId)] ?? DEFAULT_VESPER_SHIP_PROFILE;
    }
    selectVesperPreviewShip(shipId) {
        if (!PREVIEW_MODE || !VESPER_SHIP_PROFILES[shipId] || this.vesperLaunchTransition)
            return;
        this.vesperPreviewShipId = shipId;
        const profile = this.getVesperShipProfile();
        void this.mountConcourseShip(false);
        this.syncConcourseOverlay();
        const toolbar = this.root.querySelector('.vesper-preview-toolbar');
        const heading = toolbar?.querySelector('.vesper-preview-heading b');
        if (heading)
            heading.textContent = profile.name;
        this.root.querySelectorAll('[data-vesper-preview-ship]').forEach((button) => {
            const selected = button.dataset.vesperPreviewShip === shipId;
            button.classList.toggle('is-selected', selected);
            button.setAttribute('aria-pressed', String(selected));
        });
        const takeoff = toolbar?.querySelector('[data-vesper-preview-launch]');
        if (takeoff)
            takeoff.innerHTML = `${t('TAKE OFF')} <span>${escapeHtml(profile.name)}</span>`;
    }
    shellMarkup() {
        return `
      <main id="game-shell">
        <div id="viewport"></div>
        <div class="global-crt-overlay" aria-hidden="true"></div>
        <section id="hud" class="hud is-hidden" aria-label="${t('Cockpit heads-up display')}">
          <div class="cockpit-vignette" aria-hidden="true"></div>
          <div class="cockpit-instruments">
          <div class="cockpit-art" aria-hidden="true"></div>
          <div class="cockpit-glass" aria-hidden="true"></div>${cockpitDamageMarkup()}
          <div class="cockpit-screen cockpit-screen-own" role="button" tabindex="0" aria-label="${t('Own ship status display; tap to open ship menu')}">
            <div class="monitor-damage" aria-hidden="true"></div><div id="range-cue" class="screen-range" aria-hidden="true"><div class="range-band"><b></b><span></span></div></div><div id="break-cue" class="screen-break" aria-hidden="true"><b>${t('BREAK')}</b></div><div class="screen-standoff" id="screen-standoff" data-tone="danger"><span>${t('STANDOFF')}</span><b id="screen-standoff-demand"></b><em id="screen-standoff-timer">9</em></div>
            <div class="screen-race-strip" id="screen-race-strip"><span id="screen-race-label"></span><b id="screen-race-value"></b></div>
            <div class="screen-ship-layout"><div class="screen-flight"><div><span data-short="SPD">${t('SPD')}</span><b id="screen-own-speed">0</b><small id="screen-own-max-speed">/100</small></div><div><span id="screen-own-drive-label" data-short="THR">${t('THR')}</span><b id="screen-own-drive">0</b><small>%</small></div></div><div class="screen-own-weapon" id="screen-own-weapon" data-touch-action="weaponCycle" data-venting="false" role="button" tabindex="0" title="${t('Switch fire group — press X or tap')}"><span id="screen-own-weapon-name"></span><em id="screen-own-weapon-ammo">∞</em><small id="screen-own-launcher"></small><small id="screen-own-drone-pdc" class="is-hidden"></small></div><span id="screen-cm" hidden></span><span id="screen-device" hidden></span><canvas class="hull-outline" id="own-hull-outline" aria-hidden="true"></canvas><div class="screen-bars"><div><span data-short="S">${t('SHIELDS')}</span><i><b id="screen-own-shield"></b></i></div><div><span data-short="E">${t('ENERGY')}</span><i><b id="screen-own-energy"></b></i></div><div><span data-short="H">${t('HULL')}</span><i><b id="screen-own-hull"></b></i></div></div><div class="screen-ticker screen-event-ticker" id="screen-event-ticker" data-tone="info"></div></div>
          </div>
          <div class="cockpit-screen cockpit-screen-radar" aria-label="${t('Radar display; tap to open navigation map')}">
            <div class="monitor-damage" aria-hidden="true"></div><div class="radar-screen-wrap"><canvas id="radar" title="${t('Tap for map · Hold for radar pulse (C)')}" width="220" height="220" role="button" tabindex="0" aria-label="${t('Tap for map · Hold for radar pulse (C)')}"></canvas></div>
          </div>
          <div class="cockpit-screen cockpit-screen-target" data-touch-action="targetNext" aria-label="${this.adventureLabel('Tippen zum Wechseln, halten für den nächsten Gegner','Tap to cycle targets, hold for nearest hostile')}">
            <div class="monitor-damage" aria-hidden="true"></div><div class="screen-heading"><span>${t('TARGET STATUS')}</span><b id="screen-target-name">${t('NO LOCK')}</b></div>
            <button type="button" id="capital-subtarget" class="is-hidden" aria-label="Cycle capital ship component"><span class="capital-cycle-arrow" aria-hidden="true">‹</span><span id="capital-subtarget-label"></span><span id="capital-subtarget-health"></span><span class="capital-cycle-arrow" aria-hidden="true">›</span></button>
            <div id="screen-target-distance" class="screen-target-distance">—</div><div id="screen-target-readout" class="screen-target-readout">—</div>
            <div id="screen-target-contents" class="screen-target-contents is-hidden"><b></b><span></span></div>
            <div id="screen-drone-telemetry" class="screen-drone-telemetry is-hidden">
              <div class="ore-heading"><b id="ore-title"></b><span id="ore-distance"></span></div>
              <div class="ore-quantity"><span id="ore-sample" aria-hidden="true"></span><strong id="ore-amount"></strong><span id="ore-total"></span></div>
              <div class="ore-meter" aria-hidden="true"><i id="ore-pending"></i><i id="ore-stowed"></i></div>
              <div class="ore-footer"><span id="screen-drone-state"></span><b id="screen-drone-cargo"></b></div>
            </div>
            <div class="screen-target-layout"><canvas class="hull-outline" id="target-hull-outline" aria-hidden="true"></canvas><div class="screen-bars"><div><span data-short="S">${t('SHIELDS')}</span><i><b id="screen-target-shield"></b></i></div><div><span data-short="H">${t('HULL')}</span><i><b id="screen-target-hull"></b></i></div></div></div>
          </div>
          <button type="button" id="hyperdrive-card" class="cockpit-identity" data-touch-action="autopilot" aria-label="${t('Hyperdrive: engage jump to nav point')}"><b>HYPERDRIVE</b></button>
          </div>
          <div class="hud-wing-tactics" id="hud-wing-tactics"></div>
          <div id="fleet-bearing" class="is-hidden" aria-hidden="true"><svg viewBox="0 0 64 16"><path class="bearing-rim" d="M3 10 Q32 2 61 10"/><path class="bearing-light" d="M3 10 Q32 2 61 10"/></svg></div>
          <div id="race-flight-vector" class="race-flight-vector is-hidden" aria-hidden="true"><svg viewBox="0 0 32 32"><g class="flight-vector-ring"><circle cx="16" cy="16" r="6"/><path d="M2 16h8M22 16h8M16 2v8"/></g><path class="flight-vector-arrow" d="M8 20l8-10 8 10"/></svg></div>
          <div id="capital-markers" aria-hidden="true">${'<i hidden></i>'.repeat(CAPITAL_MARKER_COUNT)}</div>
          <div id="ordnance-markers" aria-hidden="true">${'<i hidden></i>'.repeat(ORDNANCE_MARKER_LIMIT)}${'<s hidden></s>'.repeat(ORDNANCE_MARKER_LIMIT)}</div>
          <div id="mission-markers" aria-hidden="true"></div>
          <div id="target-bracket" class="target-bracket is-hidden" aria-hidden="true"><i></i><i></i><i></i><i></i><b class="lock-chevron"></b><b class="lock-chevron"></b><b class="lock-chevron"></b><b class="lock-chevron"></b></div>
          <div id="speaker-bracket" class="target-bracket speaker-bracket is-hidden" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
          <div id="target-edge-pointer" class="target-edge-pointer is-hidden" aria-hidden="true"><i></i><span></span></div>
          <i class="lead-marker" hidden aria-hidden="true"></i>
          <div class="reticle" aria-hidden="true"><span></span><span></span><span></span><span></span><b></b></div>
          <div class="comms-channel"><button type="button" id="comms-bar" class="comms-bar" data-ui-command="open-chat" role="button" tabindex="0" aria-label="${t('Open comms log')}"></button>
          <button type="button" id="patrol-reply-chip" class="patrol-reply-chip is-hidden" data-ui-command="patrol-reply" role="button" tabindex="0" aria-label="${t('Reply to the patrol greeting')}">${t('REPLY')} <em id="patrol-reply-timer"></em></button></div>
          <div class="touch-controls" aria-label="${t('Touch flight controls')}">
            <div class="touch-throttle" data-touch-throttle aria-label="${t('THRUST')}"></div>
            <div class="touch-left">
              <div class="touch-stick" data-touch-stick aria-label="${t('Steering stick')}"><div class="touch-stick-rings" aria-hidden="true"></div><div class="touch-stick-knob" data-touch-stick-knob></div></div>
              <button class="touch-boost touch-boost-left" data-touch-action="afterburner" aria-label="${t('Afterburner — hold')}"><svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" fill-rule="evenodd"><path d="M12 2.2C7.9 7.5 5.4 10.3 5.4 14a6.6 6.6 0 0 0 13.2 0c0-3.7-2.5-6.5-6.6-11.8Zm0 7c-2 2.6-2.8 3.8-2.8 5.3a2.8 2.8 0 0 0 5.6 0c0-1.5-.8-2.7-2.8-5.3Z"/></svg></button>
            </div>
            <div class="touch-right">
              <button type="button" class="touch-device" id="touch-device" data-touch-action="device" hidden>
                ${uiIcon('shieldPulse',26)}${uiIcon('radarDecoy',26)}${uiIcon('repair',26)}<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 12 20 4"/><circle cx="8" cy="9" r="1"/></svg><span></span>
              </button>
              <button class="touch-boost touch-boost-right" data-touch-action="afterburner" aria-label="${t('Afterburner — hold')}"><svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M3 9 12 2l9 7v4l-9-7-9 7zM3 16l9-7 9 7v4l-9-7-9 7z"/><path opacity=".6" d="M8 19l4-3 4 3v3l-4-3-4 3z"/></svg></button>
              <button id="touch-fire" class="touch-fire" data-touch-action="fire" aria-label="${t('Fire — hold')}"><svg data-icon="fire" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="4.6"/><path d="M12 3v3.2M12 17.8V21M3 12h3.2M17.8 12H21"/></svg><svg data-icon="brake" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" class="is-hidden" aria-hidden="true"><path d="M3 6l5 6-5 6M21 6l-5 6 5 6M10 5v14M14 5v14"/></svg><svg data-icon="mine" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" class="is-hidden"><path d="M20.9 3.4 17.3 7.4 13.8 11.9"/><path d="M13.8 11.9 5.6 20.4"/></svg><svg data-icon="salvage" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" class="is-hidden"><path d="M17.4 3.2a5 5 0 0 1 0 10"/><path d="M17.4 3.2l-2.7 2.7"/><path d="M17.4 13.2l-2.7-2.7"/><path d="M14.7 10.5 6.2 19"/></svg><svg data-icon="scan" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" class="is-hidden"><circle cx="12" cy="12" r="6.2"/><path d="M12 5.8V12l4.2 2.4M4.8 4.8 3.4 3.4M19.2 4.8l1.4-1.4M4.8 19.2l-1.4 1.4M19.2 19.2l1.4 1.4"/></svg><span id="touch-drone-label" class="is-hidden"></span></button>
              <div class="touch-secondary-row"><button type="button" id="touch-launcher-cycle" class="touch-launcher-cycle" data-touch-action="launcherCycle" aria-label="${t('Cycle launcher — press L or tap')}"><span id="touch-launcher-code">SKR</span><b id="touch-missile-count">0</b></button><button id="touch-missile" class="touch-missile" data-touch-action="missile" aria-label="${t('Missile')}">${hiddenTouchIcon('proxCharge',26)}<svg data-icon="missile" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M21 3l-1 6-7 7-5-5 7-7zM7 12l5 5-2 2-5-5zM7 11H2l3-3h5zm6 6v5l3-3v-5zM3 18l2-2 3 3-2 2H3z"/></svg><svg data-icon="scan" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" class="is-hidden"><circle cx="12" cy="12" r="6.2"/><path d="M12 5.8V12l4.2 2.4"/><path d="M4.8 4.8 3.4 3.4M19.2 4.8l1.4-1.4M4.8 19.2l-1.4 1.4M19.2 19.2l1.4 1.4"/></svg><svg data-icon="mine" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" class="is-hidden"><path d="M20.9 3.4 17.3 7.4 13.8 11.9"/><path d="M13.8 11.9 5.6 20.4"/></svg><svg data-icon="salvage" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" class="is-hidden"><path d="M17.4 3.2a5 5 0 0 1 0 10"/><path d="M17.4 3.2l-2.7 2.7"/><path d="M17.4 13.2l-2.7-2.7"/><path d="M14.7 10.5 6.2 19"/></svg></button></div>
            </div>
          </div>
          <div class="hud-corner-buttons">
            <button class="pause-button" data-ui-command="pause" aria-label="${t('Pause')}">Ⅱ</button>
            <button data-fullscreen-control class="fullscreen-button" data-ui-command="toggle-fullscreen" aria-label="${t('Toggle fullscreen')}">⛶</button>
          </div>
        </section>

        <section id="title-screen" class="title-screen">
          <img class="title-vista" src="./art/sky/pale-rings.webp" alt="" fetchpriority="high">
          <div class="title-card">
            <h1><img src="./art/sky/wild-wild-space.webp" width="620" height="280" alt="Wild Wild Space"></h1>
            <div class="title-actions">
              <button hidden data-ui-command="resume"><span class="resume-label">${t('RESUME CAREER')}</span><small class="resume-berth"></small></button>
              <button data-ui-command="new">${t('NEW CAREER')}</button>
              <button hidden data-ui-command="load-career">${t('LOAD CAREER FILE')}</button>
              <button data-ui-command="arena">${t('Arena')}</button>
              <button data-ui-command="multiplayer">${t('Multiplayer')}</button>
              <button data-ui-command="options">${t('OPTIONS')}</button>
            </div>
          </div>
          <div class="title-utilities" role="group">
            <button class="title-lang-button" data-ui-command="toggle-language" aria-label="${t('Switch language')}" title="${getLanguage() === 'de' ? 'English' : 'Deutsch'}">${getLanguage() === 'de' ? 'EN' : 'DE'}</button>
            <button data-fullscreen-control class="title-fullscreen-button" data-ui-command="toggle-fullscreen" aria-label="${t('Toggle fullscreen')}">⛶</button>
          </div>
          <div class="title-footer">
            <div class="title-release">
              <span class="title-version">v${GAME_VERSION}</span>
              <button type="button" class="title-check" data-ui-command="check-update" hidden>
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M13 7a5.2 5.2 0 1 0-.6 3.6M13 2v5H8"/></svg>
                <span aria-live="polite">${t('Check for updates')}</span>
              </button>
            </div>
            <div id="title-startup-error" class="title-startup-error is-hidden" role="alert"><span>${t('The game could not start. Check your connection and reload the page.')}</span> <button type="button" data-ui-command="reload-page">${t('RELOAD')}</button></div>
            ${installStripMarkup()}
            ${updateStripMarkup()}
          </div>
        </section>

        <dialog id="display-dialog" aria-labelledby="display-heading"></dialog>
        <input id="career-file" type="file" accept=".json,application/json" hidden>
        <section id="new-career-panel" class="new-career-panel is-hidden" role="alertdialog" aria-modal="true" aria-labelledby="new-career-heading" aria-describedby="new-career-description">
          <div class="new-career-card">
            <h2 id="new-career-heading">${t('Play the tutorial?')}</h2>
            <p class="career-intro">${t('Fly with Rin or explore Helios Verge on your own. If you skip the lessons, the story starts with Rin’s wreck survey at {goal} net worth.', {goal:formatCredits(SURVEY_MIN_NET_WORTH)})}</p>
            <p id="new-career-description">${t('Your current career autosave will be replaced. This cannot be undone.')}</p>
            <div class="new-career-actions">
              <button type="button" data-ui-command="cancel-new-career">${t('Back')}</button>
              <button type="button" class="primary" data-ui-command="confirm-new-career">${t('Play tutorial')}</button>
              <button type="button" data-ui-command="skip-new-career">${t('Skip tutorial')}</button>
            </div>
          </div>
        </section>
        <section id="multiplayer-panel" class="multiplayer-panel is-hidden" role="dialog" aria-modal="true" aria-labelledby="multiplayer-heading"></section>
        <section id="story-panel" class="story-panel is-hidden" role="dialog" aria-modal="true" aria-labelledby="story-heading"></section>
        <section id="dock-screen" class="dock-screen is-hidden" aria-label="${t('Docked location')}"></section>
        <div id="console-notice" role="status" aria-live="polite" aria-atomic="true" hidden><i aria-hidden="true"></i><span></span></div>
        <section id="map-panel" class="modal-panel is-hidden" aria-label="${t('Navigation map')}"></section>
        <section id="ship-panel" class="modal-panel is-hidden" aria-label="${t('Ship status')}"></section>
        <section id="pause-panel" class="modal-panel is-hidden" aria-label="${t('Pause and settings')}"></section>
        <section id="arena-panel" class="modal-panel is-hidden" aria-label="${t('Arena')}"></section>
        <section id="observer-panel" class="observer-panel is-hidden" aria-label="${t('NPC combat observer')}"></section>
        <section id="adventure-panel" class="adventure-panel is-hidden" role="dialog" aria-modal="true" aria-label="Conversation"></section>
        <section id="chat-panel" class="modal-panel is-hidden" aria-label="${t('Comms log')}"></section>
        <div id="rotate-notice" class="rotate-notice is-hidden" role="alertdialog" aria-label="${t('Rotate your screen to landscape')}">
          <button type="button" class="rotate-language" data-ui-command="rotate-language">${getLanguage()==='de'?'English':'Deutsch'}</button>
          <div class="rotate-phone" aria-hidden="true"></div>
          <strong>${t('FLIP TO LANDSCAPE')}</strong>
          <span>${t('Wild Wild Space is built for horizontal play.')}<br>${t('Rotate your device — or widen the window — to continue.')}</span>
          <span class="rotation-help" hidden>${t('If the screen stays upright, turn off Portrait Orientation Lock in Control Center.')}</span>
          <button type="button" data-fullscreen-control data-ui-command="fullscreen">${t('GO FULLSCREEN')}</button>
        </div>
        <aside id="save-alert" role="alert" hidden>
          <span></span><button type="button" class="sx-btn sx-btn-secondary" data-ui-command="retry-save">${t('Retry save')}</button>
        </aside>
        <dialog id="unsaved-dialog" aria-labelledby="unsaved-heading">
          <h2 id="unsaved-heading">${t('Progress not saved')}</h2>
          <p>${t('Leaving now will lose changes since the last successful save. Free up browser storage and retry before leaving.')}</p>
          <div><button class="sx-btn sx-btn-secondary" data-ui-command="discard-progress">${t('Leave anyway')}</button>
          <button class="sx-btn sx-btn-primary" data-ui-command="stay" autofocus>${t('Stay')}</button></div>
        </dialog>
        <div id="graphics-recovery" role="alert" hidden>
          <div><strong>${t('Restoring graphics')}</strong><p></p>
          <button type="button" class="sx-btn sx-btn-secondary" data-ui-command="reload-page">${t('RELOAD')}</button></div>
        </div>
        <div id="loading-screen" class="loading-screen is-hidden" role="status" aria-live="polite" aria-busy="true">
          <div class="loading-panel">
            <img src="./art/sky/wild-wild-space.webp" width="620" height="280" alt="Wild Wild Space">
            <strong id="loading-screen-label">${t('LOADING CAREER')}</strong>
            <i aria-hidden="true"></i>
            <div id="loading-retry" hidden>
              ${t('Still preparing. You can wait or reload the page.')}
              <button type="button" data-ui-command="reload-page">${t('RELOAD')}</button>
            </div>
          </div>
        </div>
      </main>
    `;
    }
    bindStaticEvents() {
        const delegatedActionSelector = '[data-ui-command], [data-tutorial-action], [data-map-view], [data-map-galaxy-sector], [data-dock-tab], [data-dock-terminal], [data-dock-hotspot], [data-dock-jump], [data-market-point], [data-commodity-id], [data-market-qty], [data-bar-panel], [data-dialogue-topic], [data-dialogue-action], [data-mission-board-tab], [data-mission-kind], [data-mission-select], [data-mission-course], [data-mission-discard], [data-mission-discard-confirm], [data-nav-id], [data-trade], [data-jettison], [data-mission-id], [data-outfit-slot], [data-outfit-item], [data-outfit-view], [data-outfit-group], [data-outfit-action], [data-equipment-id], [data-ship-id], [data-ship-detail], [data-ship-detail-back], [data-guild-id], [data-person-id], [data-map-target-kind], [data-arena-env], [data-arena-scenario], [data-arena-difficulty], [data-arena-fit], [data-observer-scenario], [data-observer-difficulty], [data-observer-blue-fit], [data-observer-red-fit], [data-pay-mug]';
        const directPointerElement = (event) => {
            const correctedSceneControl = event.pointerType !== 'mouse' && event.target instanceof Element
                ? event.target.closest('.scene-pointer')
                : undefined;
            if (!correctedSceneControl)
                return document.elementFromPoint(event.clientX, event.clientY);
            // A corrected touch target enters :hover before pointerdown reaches
            // this listener. Scene pointers grow by 3% on hover, which can make
            // a nearby blank tap appear to be a literal hit after Chrome has
            // already retargeted it. Remove that visual transform for this one
            // hit test, then restore the authored presentation immediately.
            const previousTransform = correctedSceneControl.style.transform;
            const previousTransition = correctedSceneControl.style.transition;
            correctedSceneControl.style.transform = 'none';
            correctedSceneControl.style.transition = 'none';
            const direct = document.elementFromPoint(event.clientX, event.clientY);
            correctedSceneControl.style.transform = previousTransform;
            correctedSceneControl.style.transition = previousTransition;
            return direct;
        };
        const mapTargetFromEvent = (event) => directPointerElement(event)?.closest('[data-map-target-kind][data-map-target-id]');
        const mapTargetKey = (target) => `${target.dataset.mapTargetKind}:${target.dataset.mapTargetId}`;
        const selectMapTarget = (target) => {
            this.actions?.selectTarget(target.dataset.mapTargetKind, target.dataset.mapTargetId);
            this.hideMap();
        };
        let touchActionStart;
        this.root.addEventListener('pointerdown', (event) => {
            if (event.pointerType === 'mouse') {
                // A captured touch can finish without a compatibility click.
                // Its hit test must not veto a later mouse gesture.
                touchActionStart = undefined;
                return;
            }
            // Mobile Chrome expands small touch targets by retargeting a tap
            // from nearby empty space onto a control. Record the literal hit
            // under the finger so a compatibility click is accepted only when
            // the gesture really began on that control.
            touchActionStart = {
                pointerId: event.pointerId,
                target: directPointerElement(event)?.closest(delegatedActionSelector),
                at: performance.now(),
            };
            const target = mapTargetFromEvent(event);
            if (!target)
                return;
            this.mapPointer = {
                pointerId: event.pointerId,
                x: event.clientX,
                y: event.clientY,
                key: mapTargetKey(target),
            };
        }, { passive: true });
        this.root.addEventListener('pointerup', (event) => {
            const start = this.mapPointer;
            this.mapPointer = undefined;
            if (!start || start.pointerId !== event.pointerId || event.pointerType === 'mouse')
                return;
            const target = mapTargetFromEvent(event);
            if (!target || mapTargetKey(target) !== start.key || Math.hypot(event.clientX - start.x, event.clientY - start.y) > 14)
                return;
            event.preventDefault();
            event.stopPropagation();
            this.lastMapPointerSelection = { key: start.key, at: performance.now() };
            selectMapTarget(target);
        });
        this.root.addEventListener('pointercancel', (event) => {
            if (this.mapPointer?.pointerId === event.pointerId)
                this.mapPointer = undefined;
            if (touchActionStart?.pointerId === event.pointerId)
                touchActionStart = undefined;
        });
        this.root.addEventListener('click', (event) => {
            const previewShip = event.target.closest('[data-vesper-preview-ship]');
            if (previewShip) {
                this.selectVesperPreviewShip(previewShip.dataset.vesperPreviewShip);
                return;
            }
            const previewLaunch = event.target.closest('[data-vesper-preview-launch]');
            if (previewLaunch) {
                this.startVesperLaunchTransition();
                return;
            }
            const target = event.target.closest(delegatedActionSelector);
            // Delegated action attributes belong only on actual controls. Dock
            // state is also mirrored into data attributes for styling and
            // scroll restoration; never let a future state attribute turn an
            // otherwise inert part of a location screen into a click target.
            if (!target || !target.matches('button, [role="button"], [role="option"]'))
                return;
            const touchOrigin = touchActionStart && performance.now() - touchActionStart.at < 1200
                ? touchActionStart
                : undefined;
            touchActionStart = undefined;
            if (touchOrigin && touchOrigin.target !== target)
                return;
            if (target.dataset.uiCommand)
                this.handleCommand(target.dataset.uiCommand, target);
            else if (target.dataset.tutorialAction)
                this.handleTutorialAction(target.dataset.tutorialAction);
            else if (target.dataset.mapView)
                this.setMapView(target.dataset.mapView);
            else if (target.dataset.mapGalaxySector)
                this.showGalaxySector(target.dataset.mapGalaxySector);
            else if (target.dataset.observerScenario) {
                this.observerScenario = target.dataset.observerScenario;
                this.root.querySelectorAll('[data-observer-scenario]').forEach((button) => button.classList.toggle('selected', button === target));
            }
            else if (target.dataset.observerDifficulty) {
                this.observerDifficulty = target.dataset.observerDifficulty;
                this.root.querySelectorAll('[data-observer-difficulty]').forEach((button) => button.classList.toggle('selected', button === target));
            }
            else if (target.dataset.observerBlueFit) {
                this.observerBlueFit = target.dataset.observerBlueFit;
                this.root.querySelectorAll('[data-observer-blue-fit]').forEach((button) => button.classList.toggle('selected', button === target));
            }
            else if (target.dataset.observerRedFit) {
                this.observerRedFit = target.dataset.observerRedFit;
                this.root.querySelectorAll('[data-observer-red-fit]').forEach((button) => button.classList.toggle('selected', button === target));
            }
            else if (target.dataset.mapTargetKind && target.dataset.mapTargetId) {
                const key = mapTargetKey(target);
                const duplicatePointerClick = this.lastMapPointerSelection?.key === key && performance.now() - this.lastMapPointerSelection.at < 700;
                this.lastMapPointerSelection = undefined;
                if (!duplicatePointerClick)
                    selectMapTarget(target);
            }
            else if (target.dataset.dockJump) {
                const [kind, value] = target.dataset.dockJump.split(':');
                if (kind === 'market')
                    this.openMarketPoint(value);
                else if (kind === 'bar' && ['people', 'missions', 'guilds'].includes(value))
                    this.switchToTerminal('bar', value);
                else if (kind === 'services') {
                    this.paintEditorOpen = false;
                    this.paintDraft = undefined;
                    this.dockTab = 'concourse';
                    this.dockTerminal = 'services';
                    this.renderDock();
                }
            }
            else if (target.dataset.barPanel) {
                const panel = target.dataset.barPanel;
                if (panel === 'people' || panel === 'missions' || panel === 'guilds')
                    this.switchToTerminal('bar', panel);
            }
            else if (target.dataset.dialogueTopic)
                this.selectDialogueTopic(target.dataset.dialogueTopic);
            else if (target.dataset.dialogueAction)
                this.handleDialogueAction(target.dataset.dialogueAction, target.dataset.destinationId);
            else if (target.dataset.missionBoardTab)
                this.setMissionBoardTab(target.dataset.missionBoardTab);
            else if (target.dataset.missionKind) {
                this.missionKindFilter = target.dataset.missionKind;
                this.missionSelectedId = undefined;
                this.missionDiscardId = undefined;
                this.renderDock();
            }
            else if (target.dataset.missionSelect)
                this.selectMission(target.dataset.missionSelect);
            else if (target.dataset.missionDiscardConfirm) {
                const missionId = target.dataset.missionDiscardConfirm;
                this.missionDiscardId = undefined;
                this.missionSelectedId = undefined;
                this.missionMobileDetail = false;
                const result = this.actions?.discardMission?.(missionId);
                if (!result?.ok)
                    this.renderDock();
            }
            else if (target.dataset.missionDiscard) {
                const missionId = target.dataset.missionDiscard;
                const mission = this.save.activeMissions.find((entry) => entry.id === missionId);
                if (!mission || mission.authored || mission.chainId || mission.kind === 'race')
                    return;
                this.missionDiscardId = missionId;
                this.renderDock();
                this.root.querySelector('[data-ui-command="mission-discard-cancel"]')?.focus();
            }
            else if (target.dataset.missionCourse) {
                const destinationId = target.dataset.missionCourse;
                if (Object.hasOwn(LOCATIONS, destinationId) && this.actions?.setDestination?.(destinationId)) {
                    if (target.closest('#ship-panel')) this.actions.resumeFlight();
                    if (target.closest('#map-panel')) this.hideMap();
                    this.showToast(t('Course set for {destination}.', { destination: LOCATIONS[destinationId].name }), 'success', 2600);
                }
            }
            else if (target.dataset.dockTab) {
                const tab = target.dataset.dockTab;
                if (tab === 'concourse' || tab === 'bar' || tab === 'market')
                    this.switchToTerminal(tab);
            }
            else if (target.dataset.dockTerminal) {
                const terminal = target.dataset.dockTerminal;
                if (terminal === 'concourse' || terminal === 'bar' || terminal === 'market')
                    this.switchToTerminal(terminal);
            }
            else if (target.dataset.dockHotspot) {
                const hotspot = target.dataset.dockHotspot;
                if (hotspot === 'bar' || hotspot === 'market')
                    this.switchToTerminal(hotspot);
                else if (hotspot === 'services') {
                    this.dockTab = 'concourse';
                    this.dockTerminal = 'services';
                    this.renderDock();
                }
            }
            else if (target.dataset.marketPoint) {
                this.openMarketPoint(target.dataset.marketPoint);
            }
            else if (target.dataset.outfitSlot) {
                this.selectOutfittingMount(target.dataset.outfitSlot);
            }
            else if (target.dataset.outfitView) {
                this.setOutfittingView(target.dataset.outfitView);
            }
            else if (target.dataset.outfitItem) {
                this.installOutfittingItem(target.dataset.outfitItem);
            }
            else if (target.dataset.outfitGroup) {
                this.setOutfittingFireGroup(target.dataset.outfitGroup);
            }
            else if (target.dataset.outfitAction) {
                this.handleOutfittingAction(target.dataset.outfitAction);
            }
            else if (target.dataset.commodityId) {
                this.selectMarketCommodity(target.dataset.commodityId);
            }
            else if (target.dataset.marketQty) {
                this.setMarketQuantity(target.dataset.marketQty);
            }
            else if (target.dataset.navId) {
                this.actions?.setNav(target.dataset.navId);
                this.hideMap();
            }
            else if (target.dataset.trade) {
                const [kind, commodityId, quantity] = target.dataset.trade.split(':');
                // Disarm the purchase key so a second tap cannot repeat an order.
                if (target.closest('.freight-order')) this.freightOrder=0;
                this.actions?.trade(kind, commodityId, Number(quantity));
            }
            else if (target.dataset.jettison) {
                this.actions?.jettison(target.dataset.jettison);
                this.showShipMenu();
            }
            else if (target.dataset.payMug) {
                this.actions?.payOffMug();
                this.showShipMenu();
            }
            else if(target.dataset.raceHull){this.actions?.chooseRaceHull(target.dataset.raceHull);this.renderDock();}
            else if (target.dataset.missionId) {
                // The session refreshes this same board after acceptance.
                const id=target.dataset.missionId;
                if(!this.openStoryTerms(id))this.actions?.acceptMission(id);
            }
            else if (target.dataset.equipmentId) {
                this.actions?.buyEquipment(target.dataset.equipmentId);
            }
            else if (target.dataset.shipId) {
                this.actions?.buyShip(target.dataset.shipId, target.dataset.keepShip === 'true');
            }
            else if (target.dataset.shipDetail) {
                this.shipDetailId = target.dataset.shipDetail;
                this.renderMarketPoint('shipyard');
            }
            else if (target.dataset.shipDetailBack) {
                this.shipDetailId = undefined;
                this.renderMarketPoint('shipyard');
            }
            else if (target.dataset.guildId) {
                this.actions?.joinGuild(target.dataset.guildId);
            }
            else if (target.dataset.personId) {
                this.talkToPerson(target.dataset.personId);
            }
        });
        this.root.addEventListener('error', (event) => {
            const image = event.target;
            if (!(image instanceof HTMLImageElement))
                return;
            if (image.matches('.commodity-art img'))
                image.closest('.commodity-art')?.classList.add('is-missing');
            else if (image.matches('.outfit-item-art'))
                image.closest('.outfit-item-art-wrap')?.classList.add('is-missing');
        }, true);
        const radar = this.root.querySelector('#radar');
        radar?.addEventListener('pointerdown', event => {
            if(event.button!==0 || this.radarPress)return;
            radar.setPointerCapture(event.pointerId);
            this.radarPress={id:event.pointerId,start:performance.now()};
        });
        const cancelRadar = event => {
            if(this.radarPress?.id===event.pointerId)this.radarPress=undefined;
        };
        radar?.addEventListener('pointercancel',cancelRadar);
        radar?.addEventListener('lostpointercapture',cancelRadar);
        radar?.addEventListener('pointerup', event => {
            if(this.radarPress?.id!==event.pointerId)return;
            event.preventDefault();
            event.stopPropagation();
            const pulse=performance.now()-this.radarPress.start>=450;
            cancelRadar(event);
            if(pulse)this.actions?.radarPulse?.();
            else this.actions?.openMap();
        });
        radar?.addEventListener('keydown', (event) => {
            if (event.key !== 'Enter' && event.key !== ' ')
                return;
            event.preventDefault();
            this.actions?.openMap();
        });
        // Tapping the OWN SHIP STATUS monitor opens the paused ship menu
        // (active contracts, cargo hold, account) — the radar's nav-map twin.
        const ownScreen = this.root.querySelector('.cockpit-screen-own');
        ownScreen?.addEventListener('pointerup', (event) => {
            event.preventDefault();
            event.stopPropagation();
            this.actions?.openShipMenu();
        });
        // The weapon readout line is the exception: tapping it cycles guns
        // instead of opening the menu (same pattern as the transponder chip).
        const weaponReadout = this.root.querySelector('#screen-own-weapon');
        weaponReadout?.addEventListener('pointerup', (event) => {
            event.preventDefault();
            event.stopPropagation();
            // InputManager owns the data-touch-action edge raised on
            // pointerdown. Calling the action again here made a phone tap
            // switch A→B and then immediately B→A in the same gesture. This
            // listener only keeps the parent ship-menu tap from firing.
        });
        weaponReadout?.addEventListener('keydown', (event) => {
            if (event.key !== 'Enter' && event.key !== ' ')
                return;
            event.preventDefault();
            event.stopPropagation();
            this.actions?.weaponCycle?.();
        });
        // The wing rail lives on the HUD layer, clear of the status monitors
        // and the touch controls, so its buttons need no special tap handling:
        // the delegated click (data-ui-command) runs the command once.
        const subtarget=this.root.querySelector('#capital-subtarget');
        subtarget?.addEventListener('pointerdown',e=>e.stopPropagation());
        subtarget?.addEventListener('pointerup',e=>e.stopPropagation());
        subtarget?.addEventListener('click',e=>{e.stopPropagation();this.actions?.cycleCapitalSubtarget?.();});
        const launcherCycle = this.root.querySelector('#touch-launcher-cycle');
        launcherCycle?.addEventListener('keydown', (event) => {
            if (event.key !== 'Enter' && event.key !== ' ')
                return;
            event.preventDefault();
            this.actions?.launcherCycle?.();
        });
        ownScreen?.addEventListener('keydown', (event) => {
            if (event.key !== 'Enter' && event.key !== ' ')
                return;
            event.preventDefault();
            this.actions?.openShipMenu();
        });
        this.root.addEventListener('change', (event) => {
            if (event.target.matches?.('[data-market-qty-range]'))
                this.setMarketQuantity(`set:${event.target.value}`);
        });
        this.root.addEventListener('input', (event) => {
            const element = event.target;
            if (element.matches?.('[data-freight-range]')) {
                this.updateFreightOrder(element,element.valueAsNumber);
                return;
            }
            if (element.matches?.('[data-market-qty-range]')) {
                const output = element.closest('.trade-ticket')?.querySelector('.trade-quantity output');
                if (output) output.textContent = element.value;
                return;
            }
            if(element.matches?.('[data-paint-color]')){
                const draft=editablePaint(this.paintDraft,this.save.player.shipId);draft.colors[Number(element.dataset.paintColor)]=element.value;
                this.updatePaintDraft(draft);return;
            }
            if (element.matches?.('[data-observer-aim-error]')) {
                this.actions?.observerSetAimError(Number(element.value));
                return;
            }
            const setting = element.dataset.setting;
            if (!setting)
                return;
            const value = element instanceof HTMLInputElement && element.type === 'checkbox' ? element.checked : element.type === 'range' ? Number(element.value) : element.value;
            if(element.type==='range'&&element.nextElementSibling?.matches('output'))
                element.nextElementSibling.value=Math.round(value*100)+'%';
            this.actions?.setSetting(setting, value);
        });
        this.root.addEventListener('change', (event) => {
            const element = event.target;
            if (!(element instanceof HTMLSelectElement) || !element.matches('[data-outfit-select]'))
                return;
            this.installOutfittingItem(element.value);
        });
        this.root.addEventListener('toggle',event=>{
            if(event.target.matches('.controller-binding-editor[open]'))
                event.target.closest('.settings-content').scrollTop=0;
        },true);
        this.root.addEventListener('keydown', (event) => {
            if (event.key === 'Tab' && event.target.closest('#dock-screen')) event.stopPropagation();
            if (event.key !== 'Enter' && event.key !== ' ')
                return;
            const target = event.target.closest('.dock-directory-key, [data-ui-command], [data-tutorial-action], [data-dock-hotspot], [data-market-point], [data-bar-panel], [data-dialogue-topic], [data-dialogue-action], [data-mission-board-tab], [data-mission-kind], [data-mission-select], [data-mission-course], [data-mission-discard], [data-mission-discard-confirm], [data-mission-id], [data-guild-id], [data-person-id], [data-ship-detail], [data-ship-detail-back], [data-outfit-slot], [data-outfit-item], [data-outfit-view], [data-outfit-group], [data-outfit-action]');
            if (!target)
                return;
            event.preventDefault();
            target.click();
        });
    }
    handleTutorialAction(action) {
        if (action === 'talk-rin') this.openTutorialDecision();
    }
    handleCommand(command, element) {
        if (['resume', 'new', 'arena', 'multiplayer', 'observer-start'].includes(command))
            this.actions?.fullscreenOnStart?.();
        switch (command) {
            case 'story':
                this.showStory(); break;
            case 'close-story':
                this.hideStory(); break;
            case 'resume':
                this.actions?.resume();
                break;
            case 'new':
                this.showNewCareerConfirmation();
                break;
            case 'cancel-new-career':
                this.closeNewCareerConfirmation();
                break;
            case 'confirm-new-career':
            case 'skip-new-career':
                if (this.newCareerConfirm) {
                    this.closeNewCareerConfirmation(false);
                    // Start the selected career from this user gesture.
                    this.actions?.startNew(command === 'confirm-new-career');
                }
                break;
            case 'outfit-stage':
                this.setOutfittingStage(element?.dataset.outfitStage);
                break;
            case 'check-update': void this.fullscreen.checkUpdate(); break;
            case 'install-help': this.fullscreen.help(); break;
            case 'dismiss-install': this.fullscreen.dismiss(); break;
            case 'install-app': void this.fullscreen.install(); break;
            case 'close-display-dialog': this.fullscreen.dialog.close(); break;
            case 'export-career': void this.fullscreen.exportFile(); break;
            case 'load-career': this.fullscreen.input.click(); break;
            case 'confirm-import': this.fullscreen.confirmImport(); break;
            case 'fullscreen':
                this.actions?.requestFullscreen();
                break;
            case 'arena':
                this.showArena();
                break;
            case 'multiplayer':
                this.actions?.multiplayer?.();
                break;
            case 'multiplayer-back':
                this.actions?.multiplayerBack?.();
                break;
            case 'observer-start':
                this.hideArena();
                this.actions?.startObserver('open');
                break;
            case 'close-arena':
                this.hideArena();
                break;
            case 'new-arena-run':
                this.hideArena();this.runFitOpen=false;this.actions?.startArenaRun(false,false);break;
            case 'resume-arena-run':
                this.hideArena();this.actions?.startArenaRun(true,false);break;
            case 'hard-arena-run':
                this.hideArena();this.runFitOpen=false;this.actions?.startArenaRun(false,true);break;
            case 'run-launch':this.actions?.startRunWave();break;
            case 'setting-choice':
                for(const button of element.parentElement.querySelectorAll('button'))
                    button.setAttribute('aria-pressed',String(button===element));
                this.actions?.setSetting(element.dataset.key,element.dataset.choice);
                break;
            case 'settings-tab':this.settingsTab=element.dataset.settingsTab;this.syncSettingsTabs();break;
            case 'run-mount':this.runMountId=element.dataset.runValue;this.showArenaRun(this.save);break;
            case 'run-fit-toggle':this.runFitOpen=!this.runFitOpen;this.showArenaRun(this.save);break;
            case 'run-action':
                this.actions?.arenaRunAction(element.dataset.runAction,element.dataset.runValue,element.dataset.runKey,element.dataset.runIndex);break;
            // One chip, two scenes: the game routes it to whichever wing is
            // flying (a run's hired veterans, or the campaign companion).
            case 'wing-order': {
                // data-wing-index names the wingman; absent means the whole
                // crew (the Y key and the crew-level controls).
                const wing=element?.dataset.wingIndex===undefined?undefined:Number(element.dataset.wingIndex);
                this.actions?.wingOrder(element?.dataset.wingValue,Number.isInteger(wing)?wing:undefined);
                // The ship menu repeats the control: repaint it so the pressed
                // order and its hint follow the command immediately.
                if(this.root.querySelector('#ship-panel:not(.is-hidden)'))this.showShipMenu();
                break;
            }
            case 'observer-tray':
                this.setObserverTray(element.dataset.tray);
                break;
            case 'observer-follow':
                this.actions?.observerFollow(element.dataset.observerShipId);
                break;
            case 'observer-edit':
                this.actions?.observerEditShip(element.dataset.observerUnit);
                this.setObserverTray('ships',element.dataset.observerUnit,element.textContent);
                break;
            case 'observer-apply':
                this.actions?.observerUpdateShip(element.dataset.observerUnit);
                this.setObserverTray('');
                break;
            case 'observer-map':
                this.actions?.observerSetMap(element?.dataset.observerMap);
                break;
            case 'observer-team':
                this.actions?.observerSetTeam(element?.dataset.observerTeam);
                break;
            case 'observer-difficulty':
                this.actions?.observerSetDifficulty(element?.dataset.observerDifficulty);
                break;
            case 'observer-ship':
                this.actions?.observerSelectShip(element?.dataset.observerShip);
                if(!element.closest('.editing'))this.setObserverTray('');
                break;
            case 'observer-preset':
                this.actions?.observerPreset(element?.dataset.observerPreset);
                this.setObserverTray('');
                break;
            case 'observer-fit':
                this.actions?.observerSelectFit(element?.dataset.observerFit);
                break;
            case 'observer-zoom-in':
                this.actions?.observerZoomIn();
                break;
            case 'observer-zoom-out':
                this.actions?.observerZoomOut();
                break;
            case 'observer-center':
                this.actions?.observerCenterCamera();
                break;
            case 'observer-fleet':
                this.actions?.observerReturnToEditor();
                break;
            case 'observer-start-battle':
                this.actions?.observerStartBattle();
                break;
            case 'observer-clear':
                this.actions?.observerClearFormation();
                this.setObserverTray('');
                break;
            case 'observer-remove':
                this.actions?.observerRemoveShip(element?.dataset.observerUnit);
                this.setObserverTray('');
                break;
            case 'observer-toggle-pause':
                this.actions?.observerTogglePause();
                break;
            case 'observer-speed':
                this.actions?.observerCycleSpeed();
                break;
            case 'observer-restart':
                this.actions?.observerRestart();
                break;
            case 'observer-exit':
                this.actions?.quitToTitle();
                break;
            case 'launch-dock':
            case 'launch':
                if (DOCK_LOCATION_IDS.includes(this.dockLocation) && this.dockTerminal === 'concourse' && (command === 'launch-dock' || element?.classList.contains('concourse-hover-ship')))
                    this.startVesperLaunchTransition();
                else if (this.canLaunchFromDock())
                    void this.launchFromDock();
                break;
            case 'chapter-test':
                this.chapterTest?.navigate(element.dataset.beatAction);
                break;
            case 'pause':
                if (!this.actions?.multiplayerMenu?.()) this.showPause();
                break;
            case 'options':
                this.showOptions();
                break;
            case 'close-options':
                this.hideOptions();
                break;
            case 'toggle-fullscreen':
                this.actions?.toggleFullscreen();
                break;
            case 'retry-save':
                this.actions?.retrySave();
                break;
            case 'stay':
            case 'discard-progress':
                this.root.querySelector('#unsaved-dialog').close(command === 'stay' ? 'stay' : 'discard');
                break;
            case 'reload-page':
                this.actions?.reloadPage();
                break;
            case 'rotate-language':
            case 'toggle-language':
                // Flip between German and English. setSetting persists
                // the choice and reloads the page in the new language.
                this.actions?.setSetting('language', getLanguage() === 'de' ? 'en' : 'de');
                break;
            case 'resume-flight':
                this.hidePause();
                this.actions?.resumeFlight();
                break;
            case 'map':
                this.actions?.openMap(element.dataset.destination);
                break;
            case 'close-map':
                this.hideMap();
                break;
            case 'open-chat':
                if(this.commsMessage?.voice)this.voice?.stop(this.commsMessage.voice);
                if(!this.actions?.openSignals?.()) this.openChatLog();
                break;
            case 'patrol-reply':
                this.actions?.patrolReply?.();
                break;
            case 'syndicate-pay':
                this.actions?.paySyndicateBerth?.();
                break;
            case 'recovery-services':
            case 'dismiss-recovery':
                this.recoveryReceipt = undefined;
                this.deferTowSettlements = command === 'recovery-services';
                if (command === 'recovery-services') this.switchToTerminal('services');
                else this.renderDock();
                break;
            case 'port-wire': {
                const wire=element.parentElement.querySelector('#port-wire');
                wire.onkeydown=event=>event.stopPropagation();
                wire.onclick=event=>{
                    // Close before handing the link to the normal dock controls.
                    if (event.target.closest('button')) wire.close();
                    else if(event.target===wire) {
                        const b=wire.getBoundingClientRect();
                        if(event.clientX<b.left || event.clientX>b.right || event.clientY<b.top || event.clientY>b.bottom)wire.close();
                    }
                };
                wire.showModal();
                break;
            }
            case 'close-wire': break;
            case 'patrol-letter': {
                const letter=patrolCorrespondence(this.save,element.dataset.faction);
                if(letter)this.startAdventure(letter.person,letter.script);
                break;
            }
            case 'crew-letter':
                this.openLetterId=element.dataset.pilot;
                this.switchToTerminal('bar','crew');
                break;
            case 'crew-signal':
                this.actions?.playShiftSignal?.();
                break;
            case 'crew':
                if (element.dataset.action==='letter') this.openLetterId=element.dataset.ship==='file' ? undefined : element.dataset.pilot;
                this.actions?.manageCrew(element.dataset.action,element.dataset.pilot,element.dataset.ship);
                break;
            case 'keepsake': {
                const memory=communityStory(this.save,this.dockLocation);
                if(memory&&!this.adventure){
                    const choices=[
                        {label:this.adventureLabel('Notiz von ','Note from ')+memory.name,next:'letter'},
                        {label:t('Close'),complete:true},
                    ];
                    this.startAdventure({...memory,id:'exploration-signal',name:memory.label},{start:'note',nodes:{
                        note:{silent:true,text:memory.text,choices},
                        letter:{silent:true,text:memory.letter+'  — '+memory.name},
                    }});
                    this.adventure.greetingPending=false;
                }
                break;
            }
            case 'bar-message':
                this.openBarMessage(element.dataset.job);
                break;
            case 'switch-mining-order':
                if (this.actions?.switchMiningOrder?.(element.dataset.job)) {
                    if (this.save.player.dockedAt) this.renderDock();
                    else this.showShipMenu();
                }
                break;
            case 'dismiss-mission-settlements':
                this.actions?.acknowledgeMissionSettlements?.();
                break;
            case 'refuse-copy':
                this.actions?.refuseCopy?.();this.showShipMenu();break;
            case 'adventure-choice':
                this.advanceAdventure(Number(element.dataset.choiceId));
                break;
            case 'adventure-exit':
                this.closeAdventure();
                break;
            case 'adventure-history':
                if (this.adventure) { if(this.adventure.voice)this.voice?.stop(this.adventure.voice);this.adventure.history = !this.adventure.history; this.renderAdventure(); }
                break;
            case 'dismiss-story':
                this.dismissStory();
                break;
            case 'close-chat':
                this.hideChatLog();
                break;
            case 'exploration-journal':
                this.actions?.explorationJournalAction?.(element.dataset.explorationAction);break;
            case 'distress-journal':
                this.actions?.distressJournalAction?.(element.dataset.distressAction);break;
            case 'controller-bind':
                this.controller?.startBinding(element.dataset.bindingContext, element.dataset.bindingAction);break;
            case 'controller-unbind':
                this.controller?.cancelBinding('');this.assignControllerBinding(element.dataset.bindingContext,element.dataset.bindingAction,null);break;
            case 'controller-binding-context':
                this.controller?.cancelBinding('');this.controllerBindingContext=element.dataset.bindingContext;this.renderControllerBindings();break;
            case 'controller-binding-test':
                if(this.controller?.bindingTest)this.controller.cancelBinding(t('Button test ended.'));else this.controller?.startButtonTest();break;
            case 'controller-binding-cancel':
                this.controller?.cancelBinding(t('Assignment cancelled.'));break;
            case 'controller-binding-reset':
                this.controller?.cancelBinding('');this.actions?.setSetting('controllerBindings',defaultControllerBindings());this.renderControllerBindings();this.controllerBindingStatus(t('Default controller buttons restored.'));break;
            case 'test-vibration':
                void this.testControllerVibration(element);
                break;
            case 'coast-toggle':
                this.hideShipMenu();
                this.actions?.coast?.();
                break;
            case 'transponder-toggle':
                this.actions?.toggleTransponder?.();
                this.showShipMenu();
                break;
            case 'turret-toggle':
                this.actions?.toggleTurrets?.();
                break;
            case 'dismiss-group-help':
                this.outfitGroupHelp=false;this.refreshOutfitting();break;
            case 'ship-section':
                if(element.dataset.shipSection==='equipment'&&this.shipMenuTab!=='equipment'){
                    const target=this.save.player.currentTargetId;
                    this.inventoryTab=this.save.world.combatWrecks?.[target]?'loot':'cargo';
                    this.inventoryItemId=this.inventoryMountId=this.inventoryCategory=this.inventoryFreight=this.inventoryNotice=undefined;
                }
                this.inventoryView=false;this.shipMenuTab=element.dataset.shipSection;this.showShipMenu();break;
            case 'close-ship':
                this.hideShipMenu();
                break;
            case 'save':
                this.actions?.saveNow();
                break;
            case 'quit-title':
                this.actions?.quitToTitle();
                break;
            case 'weapon-group':
                this.actions?.setWeaponGroup?.(element.dataset.mountId,element.dataset.group);this.showShipMenu();break;
            case 'group-fire-mode':
                this.actions?.setGroupFireMode?.(element.dataset.group,element.dataset.fireMode);this.showShipMenu();break;
            case 'fire-group-select':
                this.actions?.selectFireGroup?.(element.dataset.group);this.showShipMenu();break;
            case 'launcher-fire-mode':
                this.actions?.setLauncherFireMode?.(element.dataset.launcherMode);
                break;
            case 'repaint':
                this.actions?.setShipPaint?.(this.paintDraft);
                break;
            case 'paint-open':
                this.paintEditorOpen=true;this.paintDraftHull=this.save.player.shipId;
                this.paintDraft=JSON.parse(JSON.stringify(this.save.player.shipPaints?.[this.paintDraftHull]??'original'));
                this.paintPreviewPending=false;this.renderDock();break;
            case 'paint-back':
                this.paintEditorOpen=false;this.paintDraft=undefined;this.renderDock();break;
            case 'paint-pattern':{
                const draft=editablePaint(this.paintDraft,this.save.player.shipId);draft.pattern=element.dataset.pattern;this.updatePaintDraft(draft);break;
            }
            case 'paint-palette':{
                const palette=PAINT_PALETTES[Number(element.dataset.palette)];if(palette){const draft=editablePaint(this.paintDraft,this.save.player.shipId);draft.colors=[...palette.colors];this.updatePaintDraft(draft);}break;
            }
            case 'paint-factory':this.updatePaintDraft('original');break;
            case 'paint-reset':this.updatePaintDraft(JSON.parse(JSON.stringify(this.save.player.shipPaints?.[this.save.player.shipId]??'original')));break;
            case 'repair':
                this.actions?.repair();
                break;
            case 'service-all':
                // Repair first: a short purse goes to the hull before the magazines.
                if (dockServiceQuote(this.save.player, 'repair').total > 0) this.actions?.repair();
                if (dockServiceQuote(this.save.player, 'refill').total > 0) this.actions?.refill();
                break;
            case 'sell-junk':
            case 'junk-keep':
            case 'confirm-junk':
            case 'cancel-junk':
                handleJunkSale(this,command,element);
                break;
            case 'sell-cargo':
                this.actions?.sellAllCargo?.(element?.dataset.den === 'true');
                break;
            case 'refill':
                this.actions?.refill();
                break;
            case 'drone-stock-buy':
            case 'drone-stock-sell':
            case 'drone-bay-stow':
            case 'drone-service':
            case 'drone-bay-mode':
            case 'drone-pdc-policy':
            case 'drone-abandon':
            case 'drone-toggle':
                this.handleDroneCommand(command, element);
                break;
            case 'dock-concourse':
                this.dockTab = 'concourse';
                this.dockTerminal = 'concourse';
                this.marketPoint = '';
                this.barPanel = 'people';
                this.barPersonId = undefined;
                this.dialogueTopic = 'greeting';
                this.missionDiscardId = undefined;
                this.renderDock();
                break;
            case 'bar-scene':
                this.dockTab = 'bar';
                this.dockTerminal = 'bar';
                this.barPanel = 'people';
                this.barPersonId = undefined;
                this.dialogueTopic = 'greeting';
                this.missionDiscardId = undefined;
                this.renderDock();
                break;
            case 'mission-list':
                this.missionDiscardId = undefined;
                this.missionMobileDetail = false;
                this.renderDock();
                break;
            case 'mission-discard-cancel':
                {
                    const missionId = this.missionDiscardId;
                    this.missionDiscardId = undefined;
                    this.renderDock();
                    if (missionId)
                        this.root.querySelector(`[data-mission-discard="${missionId}"]`)?.focus();
                }
                break;
            case 'market-overview':
                this.dockTab = 'market';
                this.dockTerminal = 'market';
                this.marketPoint = '';
                this.renderDock();
                break;
            default:
                console.debug('Unhandled UI command', command, element);
        }
    }
    showNewCareerConfirmation(notice) {
        const panel = this.root.querySelector('#new-career-panel');
        if (!panel || this.newCareerConfirm) return;
        this.newCareerConfirm = true;
        const title = this.root.querySelector('#title-screen');
        if (title) title.inert = true;
        panel.classList.remove('is-hidden');
        const warning = panel.querySelector('#new-career-description');
        if (warning) {
            warning.textContent = notice || t('Your current career autosave will be replaced. This cannot be undone.');
            warning.hidden = !notice && !this.hasCareerSave;
        }
        if (notice || this.hasCareerSave) panel.setAttribute?.('aria-describedby', 'new-career-description');
        else panel.removeAttribute?.('aria-describedby');
        panel.querySelector(this.hasCareerSave ? '[data-ui-command="cancel-new-career"]' : '[data-ui-command="confirm-new-career"]')?.focus({preventScroll:true});
        panel.onkeydown = event => {
            if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                this.closeNewCareerConfirmation();
            }
            else if (event.key === 'Tab') {
                const buttons = [...panel.querySelectorAll('button')];
                const first = buttons[0], last = buttons.at(-1);
                if (event.shiftKey && document.activeElement === first) {
                    event.preventDefault(); last?.focus();
                }
                else if (!event.shiftKey && document.activeElement === last) {
                    event.preventDefault(); first?.focus();
                }
            }
        };
    }
    closeNewCareerConfirmation(restoreFocus = true) {
        const wasOpen = this.newCareerConfirm;
        this.newCareerConfirm = false;
        const panel = this.root.querySelector('#new-career-panel');
        if (panel) {
            panel.classList.add('is-hidden');
            panel.onkeydown = null;
        }
        const title = this.root.querySelector('#title-screen');
        if (title) title.inert = false;
        if (wasOpen && restoreFocus)
            this.root.querySelector('[data-ui-command="new"]')?.focus({preventScroll:true});
    }
    showTitle(hasSave, save) {
        this.root.classList.remove('is-multiplayer');
        this.cancelVesperLaunchTransition();
        this.cancelPlanetTransit();
        this.hideStory(false);
        this.closeNewCareerConfirmation(false);
        this.closeAdventure(false);
        this.adventureQueue = [];
        this.save = save;
        this.hasCareerSave = Boolean(hasSave);
        this.fullscreen?.sync();
        this.concourseGeneration=(this.concourseGeneration??0)+1;
        this.disposeShipPreviews();
        this.helixRoom?.dispose();this.helixRoom=undefined;
        this.concourseShip?.dispose();this.concourseShip=undefined;
        this.concourseArrivalPending=false;
        this.titleVisible = true;
        this.root.querySelector('#title-screen')?.classList.remove('is-hidden');
        this.root.querySelector('#hud')?.classList.add('is-hidden');
        this.root.querySelector('#dock-screen')?.classList.add('is-hidden');
        this.hideArena();
        this.hideObserverView();
        this.root.querySelector('#run-inbound')?.classList.add('is-hidden');
        this.setObjectiveStrip(null);this.hideObjectiveBanner();
        const resume = this.root.querySelector('[data-ui-command="resume"]');
        if (resume) {
            resume.disabled = !hasSave;
            resume.hidden = !hasSave;
            const berth = resume.querySelector?.('.resume-berth');
            if (berth && hasSave) {
                const pilot = save.player;
                const place = pilot.dockedAt ? LOCATIONS[pilot.dockedAt] : SYSTEMS[pilot.systemId];
                const count = pilot.stats?.contracts;
                const recent = independentFlight(save) && count>0 ? (count===1 ? t('1 contract') : t('{count} contracts',{count})) : '';
                berth.textContent = [SHIPS[shipModel(pilot.shipId)]?.name, place?.name, recent].filter(Boolean).join(' · ');
            }
        }
        this.updateOrientationNotice();
    }
    hideTitle() {
        this.closeNewCareerConfirmation(false);
        this.titleVisible = false;
        this.root.querySelector('#title-screen')?.classList.add('is-hidden');
        this.updateOrientationNotice();
    }
    // Name the actual controls once, on the fitted cockpit. Read the
    // geometry only when the guide opens, never in steady-state flight.
    showTouchGuide() {
        this.touchGuidePending = false;
        const hud = this.root.querySelector('#hud');
        if (hud.classList.contains('is-hidden')) return;
        const cues = [
            ['[data-touch-stick]', t('DRAG TO TURN'), 'stick'],
            ['[data-touch-throttle]', t('THRUST'), 'thrust'],
            ['.cockpit-screen-target', t(this.squadCalls?'HOLD TO CALL':'HOLD TO TARGET'), 'target'],
        ];
        const rects = cues.map(([key]) => hud.querySelector(key)?.getBoundingClientRect());
        if (rects.some(box => !box?.width)) return;
        const guide = document.createElement('div');
        guide.className = 'flight-guide';
        for (const [i, [, text, anchor]] of cues.entries()) {
            const box = rects[i], label = document.createElement('span');
            if (anchor === 'thrust') {
                const cue = (axis, caption) => {
                    const row = document.createElement('b');
                    row.innerHTML = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 8h12M6 4l-4 4 4 4M10 4l4 4-4 4"/></svg>';
                    if (axis === 'vertical') row.firstChild.style.transform = 'rotate(90deg)';
                    row.append(caption);
                    label.append(row);
                };
                cue('vertical', text);
                if (this.lastHud?.canCoast) cue('horizontal', t('COAST'));
            } else label.textContent = text;
            label.className = 'guide-' + anchor;
            label.style.left = (box.left + box.width / 2) + 'px';
            label.style.top = (anchor === 'thrust' ? box.top + 2 : anchor === 'stick'
                ? box.bottom - box.height * .8 : box.top - 10) + 'px';
            guide.append(label);
        }
        hud.append(guide);
        this.touchGuideShown = true;
        try { localStorage.setItem('wws-touch-guide-v2', '1'); } catch {}
        const close = () => {
            guide.remove();
            window.removeEventListener('resize', close);
            clearTimeout(timer);
        };
        const timer = setTimeout(close, 5500);
        window.addEventListener('resize', close);
    }
    updateFlightPanel(panel,pad) {
        const touch=!pad && this.root.dataset.cockpitTouch==='true';
        if(this.lessonPanel===panel && this.lessonPad===pad && this.lessonTouch===touch)return;
        this.lessonPanel=panel;this.lessonPad=pad;this.lessonTouch=touch;
        this.lessonLegend?.remove();
        if(!panel)return;
        const own=panel==='instruments',radar=panel==='bearings'||panel==='chart',hold=panel==='priority';
        const screen=this.el('.cockpit-screen-'+(own?'own':radar?'radar':'target'));
        const legend=this.lessonLegend??=document.createElement('span');
        legend.className='lesson-legend';
        const label=(de,en)=>this.adventureLabel(de,en);
        const binding=pad && (radar?pad.map:hold?pad.targetNearestHostile:pad.targetNext);
        let key;
        if(pad)key=binding!=null?this.controllerButtonLabel(binding):'';
        else if(hold)key=touch?label('HALTEN','HOLD'):label('HALTEN/H','HOLD/H');
        else if(touch)key=label('TIPP','TAP');
        else key=label('KLICK','CLICK')+(radar?'/K':'/T');
        const action=radar?label('SYSTEMKARTE','SYSTEM MAP'):
            hold?label('NÄCHSTER GEGNER','NEAREST HOSTILE'):label('ZIEL WECHSELN','NEXT TARGET');
        legend.textContent=own?label('SPD · TEMPO','SPD · SPEED'):
            panel==='bearings'?label('OBEN · VORAUS','TOP · AHEAD'):
            key?key+(hold?'›':' · ')+action:action;
        screen.append(legend);
    }
    updateFlightCue(cue,pad) {
        const {key,control,level,angle}=cue??{};
        const touch=!pad && this.root.dataset.cockpitTouch==='true';
        const instrument=control==='stick'?key:control==='throttle'?'thrust':control;
        if(this.flightInstrument!==instrument){
            this.flightInstrument=instrument;
            if(instrument)this.root.dataset.lesson=instrument;
            else delete this.root.dataset.lesson;
        }
        const turn=control==='stick',up=key==='glide'||key==='throttle'||key==='full';
        const drag=touch && level===3 && (turn||control==='throttle')?control:undefined;
        if(drag){
            const deg=turn?angle:up?-90:90;
            this.root.style.setProperty('--lesson-angle',deg+'deg');
            if(this.root.dataset.lessonDrag!==drag)this.root.dataset.lessonDrag=drag;
        }else if(this.root.dataset.lessonDrag)delete this.root.dataset.lessonDrag;
        this.flightPrompt=undefined;
        if(!cue)return;
        const label=(de,en)=>this.adventureLabel(de,en);
        if(control==='target'||control==='pod'){
            this.flightPrompt=key==='targeting'?label('RIN ANWÄHLEN','SELECT RIN'):
                key==='priority'?label('KAPSEL ERFASSEN','LOCK ONTO POD'):label('KAPSELSTART','POD LAUNCH');
            return;
        }
        const action=key==='steer'?label('AUF RIN DREHEN','FACE RIN'):
            control==='fire'?label('KAPSEL TREFFEN','SHOOT POD'):
            turn?label('AUF VESPER DREHEN','FACE VESPER'):
            control==='radar'?label('ZIEL VESPER','SELECT VESPER'):
            control==='drive'?label('HYPERANTRIEB EIN','ENGAGE DRIVE'):
            control==='boost'?label('NACHBRENNER','AFTERBURNER'):
            key==='throttle'||key==='full'?label('VOLLER SCHUB','FULL THROTTLE'):
            key==='drift'?label('GLEITFLUG AUS','END COAST'):
            up?label('SCHUB ERHÖHEN','ADD THRUST'):label('SCHUB AUF NULL','CUT THRUST');
        this.flightPrompt=action;
        if(touch){
            if(level===3)this.flightPrompt=key==='steer'?action:turn?label('KNÜPPEL ZIEHEN','DRAG STICK'):
                control==='fire'?label('KAPSEL TREFFEN','SHOOT POD'):
                control==='radar'?'RADAR → VESPER':
                control==='drive'?label('HYPERDRIVE ANTIPPEN','TAP HYPERDRIVE'):
                control==='boost'?label('NACHBRENNER HALTEN','HOLD AFTERBURNER'):
                key==='drift'?label('NACH UNTEN ZIEHEN','DRAG DOWN'):action;
            return;
        }
        const vertical=Math.abs(angle)>45 && Math.abs(angle)<135;
        const direction=vertical?(angle>0?'S':'W'):(Math.abs(angle)>90?'A':'D');
        let button=turn?direction:control==='drive'?'J':control==='radar'?'K':
            control==='fire'?label('LEER','SPACE'):control==='boost'?'SHIFT':key==='drift'?'I':up?'R':'F';
        if(pad){
            const binding=control==='drive'?pad.autopilot:control==='radar'?pad.map:
                control==='fire'?pad.fire:control==='boost'?pad.afterburner:key==='drift'?pad.coast:null;
            button=turn?'L':binding!=null?this.controllerButtonLabel(binding):control==='throttle'?(up?'R ↑':'R ↓'):'';
        }
        if(button)this.flightPrompt=button+' · '+action;
    }
    showHud() {
        const guided=isTutorialActive(this.save) && !this.save.arena && !getTutorialQuest(this.save).flags?.openWorld;
        if(guided)this.touchGuidePending=false;
        if (!guided && !this.touchGuideShown && globalThis.matchMedia?.('(pointer: coarse)').matches && !this.save?.arena?.observer) {
            try { this.touchGuideShown = localStorage.getItem('wws-touch-guide-v2') === '1'; } catch {}
            this.touchGuidePending = !this.touchGuideShown;
        }
        this.root.querySelector('#hud')?.classList.remove('is-hidden');
    }
    hideHud() {
        this.root.querySelector('#hud')?.classList.add('is-hidden');
    }
    showSaveFailure(failed, arena = false) {
        const alert = this.root.querySelector('#save-alert');
        this.checkpointFailed = failed && arena;
        const note = this.root.querySelector('.arena-checkpoint-note');
        if (note) note.hidden = this.checkpointFailed;
        alert.hidden = !failed;
        if (failed) alert.querySelector('span').textContent = arena ? t('Checkpoint not saved') : t('Career not saved');
        else if (this.unsavedDialog?.open) this.unsavedDialog.close('stay');
    }
    confirmUnsaved(leave) {
        const dialog = this.unsavedDialog = this.root.querySelector('#unsaved-dialog');
        if (dialog.open) return;
        dialog.returnValue = 'stay';
        dialog.onclose = () => {
            dialog.onclose = null;
            if (dialog.returnValue === 'discard') leave();
        };
        dialog.showModal();
    }
    setGraphicsLost(lost, multiplayer = false) {
        this.graphicsLost = lost;
        const panel = this.root.querySelector('#graphics-recovery');
        panel.hidden = !lost;
        if (lost) panel.querySelector('p').textContent = multiplayer
            ? t('The match is still live. Controls will return when graphics recover.')
            : t('Flight paused. If the picture does not return, reload to resume from your last save.');
    }
    setLoading(active, message = t('LOADING CAREER')) {
        const retry = this.root.querySelector('#loading-retry');
        if (!active) {
            this.helixRoom?.releaseOpening?.();
            clearTimeout(this.loadingTimer);
            this.loadingTimer = undefined;
            if (retry) retry.hidden = true;
        } else if (retry && this.loadingTimer === undefined) {
            this.loadingTimer = setTimeout(() => { retry.hidden = false; }, 20000);
        }
        const screen = this.root.querySelector('#loading-screen');
        const label = this.root.querySelector('#loading-screen-label');
        if (label)
            label.textContent = message;
        screen?.classList.toggle('is-hidden', !active);
        screen?.setAttribute('aria-busy', String(Boolean(active)));
        this.root.setAttribute?.('aria-busy', String(Boolean(active)));
    }
    showStartupError(visible, graphicsUnavailable = false, graphicsStalled = false) {
        const panel = this.root.querySelector('#title-startup-error');
        if (!panel) return;
        panel.classList.toggle('is-hidden', !visible);
        if (!visible) return;
        panel.querySelector('button').hidden=graphicsStalled;
        panel.querySelector('span').textContent = graphicsStalled
            ? t('Graphics stopped responding. Close the game in the app switcher and reopen it.')
            : graphicsUnavailable
            ? t('Flight needs WebGL 2. Enable hardware acceleration or try another browser.')
            : t('The game could not start. Check your connection and reload the page.');
    }
    showDock(save, locationId, {arrival=false, recovery}={}) {
        this.barVisit=undefined;
        this.recoveryReceipt = recovery;
        this.deferTowSettlements = false;
        this.cancelVesperLaunchTransition();
        this.cancelPlanetTransit();
        this.concourseAtmosphereArrival=arrival&&['planet','station'].includes(LOCATIONS[locationId]?.kind);
        this.skipDockArrival=false;
        // A new or resumed docked career starts with the ship already parked.
        this.concourseArrivalPending=Boolean(arrival);
        this.concourseModelResolved?.(false);
        this.concourseModelReady=new Promise(resolve=>{this.concourseModelResolved=resolve;});
        this.save = save;
        this.dockLocation = locationId;
        // The concourse only needs the opening line of each available conversation.
        // Keep the guided tutorial scenes ready for rapid dialogue choices.
        if(this.voice?.available())this.voice.station(this.barPeople(locationId).map(p=>{
            const regular=regularKey(p.id);
            if(regular){
                // Previewing the greeting must not settle a wager or a story.
                const world={...save.world,regulars:structuredClone(save.world.regulars)};
                const script=regularConversation({...save,world},regular,locationId);
                return {person:p.id,text:dialogueText(script.nodes[script.start].text,getLanguage())};
            }
            const chapter=storyConversation(save,p.id,locationId);
            if(chapter){
                const first=chapter.nodes[chapter.start];
                return {person:first.speaker??p.id,text:dialogueText(first.text,getLanguage())};
            }
            const scene=tutorialConversation(save,p.id,locationId);
            return {person:p.id,scene,text:scene?undefined:this.dialogueResponse(p,'greeting').text};
        }));
        // Promote a decoded approach bundle before inserting the first dock
        // image. Direct/debug arrivals start the same warmup as a fallback.
        void this.activateLocationAssets(locationId, save?.player?.shipId);
        this.dockTab = 'concourse';
        this.dockTerminal = 'concourse';
        this.marketPoint = '';
        this.resetOutfittingDrafts();
        this.barPanel = 'people';
        this.barPersonId = undefined;
        this.dialogueTopic = 'greeting';
        this.missionBoardTab = 'available';
        this.missionSelectedId = undefined;
        this.missionDiscardId = undefined;
        this.hideStory(false);
        this.missionMobileDetail = false;
        this.hideTitle();
        this.hideHud();
        this.root.querySelector('#dock-screen')?.classList.toggle('is-arrival-covered',this.concourseAtmosphereArrival&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
        this.root.querySelector('#dock-screen')?.classList.remove('is-hidden');
        this.renderDock();
    }
    refreshDock(save) {
        this.save = save;
        if (this.dockLocation)
            this.renderDock();
    }
    hideDock({awaitFlight=false}={}) {
        this.helixRoom?.dispose();this.helixRoom=undefined;
        this.hideStory(false);
        this.concourseGeneration=(this.concourseGeneration??0)+1;
        this.concourseArrivalPending=false;
        this.pendingDockStory=undefined;
        this.pendingDockBriefing=undefined;
        // Departure cleanup may resume a refused launch's dock. Hide first
        // when actually leaving, so it cannot redraw that view on the way out.
        this.root.querySelector('#dock-screen')?.classList.add('is-hidden');
        this.root.querySelector('#dock-screen')?.classList.remove('is-arrival-covered');
        const keepTransit=awaitFlight&&this.planetTransitOverlay?.dataset.awaitingFlight==='true';
        this.cancelVesperLaunchTransition({keepTransit});
        if(!keepTransit)this.cancelPlanetTransit();
        this.concourseShip?.pause();
        this.disposeShipPreviews();
        this.resetOutfittingDrafts();
        this.dockLocation = undefined;
    }
    showLaunchBlocked(message) {
        this.showStory(message);
    }
    canLaunchFromDock() {
        const message = tutorialLaunchBlock(this.save);
        if (!message) return true;
        this.showLaunchBlocked(t(message));
        return false;
    }
    async launchFromDock() {
        try {
            return await this.actions?.launch();
        } catch (error) {
            console.warn('Departure failed', error);
            this.showLaunchBlocked(t('Unable to launch. Please try again.'));
            return false;
        } finally {
            // A refused or failed departure must leave the dock usable.
            this.cancelVesperLaunchTransition();
        }
    }
    cancelVesperLaunchTransition({keepTransit=false}={}) {
        this.vesperLaunchCleanup?.({keepTransit});
        this.vesperLaunchCleanup = undefined;
        this.vesperLaunchTransition = false;
        if (this.vesperLaunchTimer !== undefined) {
            window.clearTimeout(this.vesperLaunchTimer);
            this.vesperLaunchTimer = undefined;
        }
    }
    cancelPlanetTransit() {
        if(!this.planetTransitOverlay)return;
        this.concourseShip?.pause();
        this.planetTransitOverlay.removeKeyHandler?.();
        this.planetTransitOverlay.remove();this.planetTransitOverlay=undefined;
    }
    completeDepartureTransit() {
        if(this.planetTransitOverlay?.dataset.awaitingFlight==='true')this.cancelPlanetTransit();
    }
    async playPlanetTransit(direction,locationId,canStart) {
        if(!['planet','station'].includes(LOCATIONS[locationId]?.kind)||!this.concourseShip?.model||this.concourseShip.contextLost||this.concourseShip.reducedMotion)return true;
        this.concourseShip.flightPresentation=this.actions?.flightPresentation?.();
        this.cancelPlanetTransit();
        const overlay=document.createElement('div');overlay.className='planet-transit';overlay.dataset.direction=direction;overlay.dataset.location=locationId;overlay.dataset.kind=LOCATIONS[locationId].kind;
        overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label',LOCATIONS[locationId].name);
        const stage=document.createElement('div');stage.className='planet-transit-stage';overlay.append(stage);
        const skip=document.createElement('button');skip.className='planet-transit-skip';skip.textContent='»';skip.setAttribute('aria-label',t('Skip cinematic'));overlay.append(skip);
        const skipShot=()=>{if(direction==='entry')this.skipDockArrival=true;this.concourseShip?.skipAtmosphere();};
        skip.addEventListener('click',skipShot);
        const key=e=>{if(!['Escape','Enter',' ','Tab'].includes(e.key))return;e.preventDefault();e.stopImmediatePropagation();if(e.key==='Tab')skip.focus({preventScroll:true});else skipShot();};
        document.addEventListener('keydown',key,true);
        overlay.removeKeyHandler=()=>document.removeEventListener('keydown',key,true);
        this.planetTransitOverlay=overlay;(this.el('#game-shell')??this.root).append(overlay);
        skip.focus({preventScroll:true});
        let completed=false;
        try{completed=LOCATIONS[locationId].kind==='station'
            ? await this.concourseShip.playStation(stage,direction,locationId,canStart,this.actions?.stationTransitData?.(locationId))
            : await this.concourseShip.playAtmosphere(stage,direction,locationId,canStart,this.actions?.planetSurface?.(locationId));return completed;}
        catch(error){console.warn('Exterior transition unavailable.',error);completed=true;return true;}
        finally{
            if(direction==='exit'&&completed&&this.planetTransitOverlay===overlay){
                // Keep the opaque final shot through asynchronous launch work.
                // The first freshly rendered cockpit frame releases it.
                overlay.dataset.awaitingFlight='true';skip.hidden=true;
            }else{overlay.removeKeyHandler();overlay.remove();if(this.planetTransitOverlay===overlay)this.planetTransitOverlay=undefined;}
        }
    }
    startVesperLaunchTransition() {
        if (this.vesperLaunchTransition || this.concourseArrivalPending || !this.canLaunchFromDock()) return;
        const scene=this.root.querySelector('#dock-screen .station-scene');
        if(!scene || (!this.concourseShip?.model||this.concourseShip.contextLost||!this.concourseShip.host?.classList.contains('has-model')) || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){void this.launchFromDock();return;}
        this.vesperLaunchTransition=true;
        scene.classList.add('is-launching');scene.querySelector('.scene-pointers')?.setAttribute('inert','');
        const ship=scene.querySelector('.concourse-hover-ship');ship?.setAttribute('disabled','');
        let cancelled=false;
        this.vesperLaunchCleanup=({keepTransit=false}={})=>{cancelled=true;if(!keepTransit)this.cancelPlanetTransit();this.concourseShip?.pause();if(this.concourseShip?.model){this.concourseShip.resetPose();if(scene.isConnected&&!this.el('#dock-screen').classList.contains('is-hidden'))this.concourseShip.resume();}scene.classList.remove('is-launching');scene.querySelector('.scene-pointers')?.removeAttribute('inert');ship?.removeAttribute('disabled');};
        const locationId=this.dockLocation;
        void (async()=>{try{
            const takeoff=this.concourseShip.animate('takeoff');
            // The exterior still prepares any missing work if this is
            // interrupted, skipped or the phone is put to sleep.
            void this.concourseShip.warmStationExit?.().catch(()=>{});
            if(!await takeoff||cancelled)return;
            if(!await this.playPlanetTransit('exit',locationId)||cancelled)return;
            await this.launchFromDock();
        }finally{if(!cancelled)this.cancelVesperLaunchTransition();}})();
    }
    async mountConcourseShip(arrival=this.concourseArrivalPending) {
        const generation=this.concourseGeneration=(this.concourseGeneration??0)+1,resolveModel=this.concourseModelResolved;
        const scene=this.root.querySelector('#dock-screen .station-scene'),host=scene?.querySelector('.concourse-model-stage'),button=scene?.querySelector('.concourse-hover-ship');
        if(!host)return;
        const pointers=scene.querySelector('.scene-pointers');
        if(arrival){scene.classList.add('is-arriving');pointers?.setAttribute('inert','');button.disabled=true;}
        try {
            const {ConcourseShip}=await (this.concourseModulePromise??=import('./concourseShip.js'));
            if(generation!==this.concourseGeneration||!host.isConnected)return;
            this.concourseShip??=new ConcourseShip();
            this.concourseShip.mapOpen=this.dockMapOpen;
            this.concourseShip.flightPresentation=this.actions?.flightPresentation?.();this.concourseShip.onAnimationSound=this.actions?.cinematicSound;this.concourseShip.soundEnvironment=LOCATIONS[this.dockLocation].kind;this.concourseShip.waitingArrival=Boolean(arrival);this.concourseShip.attach(host,button);
            const player=this.save.player,id=this.getVesperShipId();
            const options={damage:dockHullDamage(player),paint:player.shipPaints?.[id]??'original',fit:player.outfitting?.loadouts?.[id],fleet:player.droneFleet,worldSeed:this.save.world.seed};
            const ready=await settleWarmupPromise(this.concourseShip.configure(id,SHIPS[id].variant,options,this.dockLocation),false,15000);
            if(generation!==this.concourseGeneration||!host.isConnected){resolveModel?.(false);return;}
            if(livePort(this.dockLocation)&&ready)await this.mountHelixRoom(scene);
            resolveModel?.(ready);
            if(generation!==this.concourseGeneration||!host.isConnected)return;
            this.syncConcourseOverlay();
            if(arrival&&ready&&!this.concourseShip.contextLost&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
                const loading=this.el('#loading-screen');
                const canStart=()=>!loading||loading.classList.contains('is-hidden');
                if(this.concourseAtmosphereArrival){
                    this.concourseAtmosphereArrival=false;
                    await this.playPlanetTransit('entry',this.dockLocation,canStart);
                    if(generation!==this.concourseGeneration||!host.isConnected)return;
                }
                if(!this.concourseShip.contextLost&&!this.skipDockArrival){
                    const skip=document.createElement('button');skip.type='button';skip.className='planet-transit-skip concourse-landing-skip';skip.textContent='»';skip.setAttribute('aria-label',t('Skip cinematic'));scene.append(skip);
                    const skipLanding=()=>this.concourseShip?.skipLanding();skip.addEventListener('click',skipLanding);
                    const onKey=e=>{
                        if(e.key==='Escape'||(['Enter',' '].includes(e.key)&&!e.target.closest?.('.mission-settlement'))){
                            e.preventDefault();skipLanding();
                        }
                    };document.addEventListener('keydown',onKey,true);
                    const landing=this.concourseShip.animate('landing',canStart);
                    this.el('#dock-screen').classList.remove('is-arrival-covered');
                    try{await landing;}finally{document.removeEventListener('keydown',onKey,true);skip.remove();}
                }else if(this.skipDockArrival){this.concourseShip.resetPose();this.concourseShip.resume();}
            }else this.concourseShip.resume();
        }catch(error){resolveModel?.(false);console.warn('Docked ship view could not be prepared.',error);}
        if(generation!==this.concourseGeneration||!host.isConnected)return;
        scene.classList.remove('helix-preparing');
        if(this.concourseShip?.waitingArrival){this.concourseShip.waitingArrival=false;this.concourseShip.resetPose();}
        this.syncConcourseOverlay();
        this.el('#dock-screen').classList.remove('is-arrival-covered');
        scene.classList.remove('is-arriving');pointers?.removeAttribute('inert');button.disabled=false;
        this.concourseArrivalPending=false;
        const pending=this.pendingDockStory;this.pendingDockStory=undefined;
        if(pending)this.showStory(pending.message);
        const briefing=this.pendingDockBriefing;this.pendingDockBriefing=undefined;briefing?.();
    }
    prepareDockView(){return settleWarmupPromise(this.concourseModelReady,false,8000);}
    afterDockArrival(callback) {
        if(this.concourseArrivalPending)this.pendingDockBriefing=callback;else callback();
    }
    // Keep the room itself navigable. The place name reveals shortcuts
    // to the same counters from anywhere in the station.
    dockDirectory() {
        const loc = this.dockLocation, venue = LOCATIONS[loc];
        const tab = (jump, active, label, icon, badge) => `<button type="button" class="directory-stop" data-dock-jump="${jump}" aria-current="${active ? 'location' : 'false'}">${uiIcon(icon)}<span>${t(label)}</span>${badge === undefined ? '' : `<b class="sx-badge ${badge === '!' ? 'is-alert' : ''}">${badge}</b>`}</button>`;
        const market = this.dockTerminal === 'market' ? this.marketPoint : '', bar = this.dockTerminal === 'bar' ? this.barPanel : '';
        const { offers } = this.missionBoardCounts();
        const player = this.save.player;
        const needsService = (hasLocationService(loc, 'repair') && dockServiceQuote(player, 'repair').total > 0)
            || (hasLocationService(loc, 'ordnance') && dockServiceQuote(player, 'refill').total > 0);
        const tabs = [
            hasLocationService(loc, 'market') ? tab('market:commodities', market === 'commodities', UI_TERMS.trade, 'trade') : '',
            dealerOpen(this.save.player, loc) && hasLocationService(loc, 'outfitting') ? tab('market:equipment', market === 'equipment', UI_TERMS.equipment, 'equipment') : '',
            dealerOpen(this.save.player, loc) && hasLocationService(loc, 'shipyard') ? tab('market:shipyard', market === 'shipyard', UI_TERMS.shipyard, 'shipyard') : '',
            this.denUnlockedAt(loc) ? tab('market:den', market === 'den', "SMUGGLER'S DEN", 'den') : '',
            hasAnyLocationService(loc, ['repair', 'ordnance']) ? tab('services', this.dockTerminal === 'services', 'SERVICES', 'repair', needsService ? '!' : undefined) : '',
            hasLocationService(loc, 'bar') ? tab('bar:people', bar === 'people', socialVenueKey(venue), 'bar') :
                storyPeople(this.save,loc).some(p=>p.role==='Relay office') ? tab('bar:people',bar==='people','Relay office','bar') : '',
            hasAnyLocationService(loc, ['missions', 'race']) ? tab('bar:missions', bar === 'missions', missionBoardKey(venue), 'contracts', offers.length || undefined) : '',
            this.localGuildIds().length ? tab('bar:guilds', bar === 'guilds', 'GUILDS', 'guilds') : '',
        ].filter(Boolean);
        if (!tabs.length) return '';
        // Safari 16 treats a popover as ordinary, permanently visible content.
        const tag = globalThis.HTMLElement?.prototype.showPopover ? 'nav' : 'dialog';
        return `<${tag} id="dock-directory" ${tag==='nav'?'popover="auto"':''} aria-label="${t('Station directory')}">
          <strong>${t('Station directory')}<small>${t(venue.kind.toUpperCase())} · ${t(FACTION_NAMES[venue.faction])}</small></strong>
          ${tabs.join('')}
        </${tag}>`;
    }
    // The screen name shown in the dock header. Content panels no longer
    // repeat it as their own title band, so this is the single "where am I".
    dockScreenLabel() {
        if (this.dockTerminal === 'market')
            return { commodities: t(UI_TERMS.trade), equipment: t(UI_TERMS.equipment), shipyard: t(UI_TERMS.shipyard), den: t("SMUGGLER'S DEN") }[this.marketPoint] ?? t('MARKET');
        if (this.dockTerminal === 'bar' && this.barPanel === 'missions')
            return t(missionBoardKey(LOCATIONS[this.dockLocation]));
        if (this.dockTerminal === 'bar' && this.barPanel === 'guilds')
            return t('GUILDS');
        return {
            concourse: t('CONCOURSE'),
            services: t('SERVICES'),
            bar: t(socialVenueKey(LOCATIONS[this.dockLocation])),
            missions: t(missionBoardKey(LOCATIONS[this.dockLocation])),
            guilds: t('GUILDS'),
            equipment: t(UI_TERMS.equipment),
            shipyard: t(UI_TERMS.shipyard),
        }[this.dockTerminal] ?? t('CONCOURSE');
    }
    markEntering(element) {
        if (!element) return;
        element.classList.add('is-entering');
        clearTimeout(element.enteringTimer);
        element.enteringTimer = setTimeout(() => element.classList.remove('is-entering'), 450);
    }
    async mountHelixRoom(scene) {
        try {
            if(!this.helixRoom){
                const {HelixRoom}=await import('./helixRoom.js');
                if(!scene.isConnected||scene.closest('.is-hidden'))return;
                // Flight time stays fixed while docked, including after a reload.
                const {seed,time}=this.save.world;
                const life=portLife(this.save,this.dockLocation);
                this.helixRoom??=new HelixRoom(this.dockLocation,`${seed}:${time}`,life?.barLevel,seed,life);
            }
            await this.helixRoom.mount(scene,this.concourseShip);
            if(scene.isConnected&&this.helixRoom?.roomKey==='concourse')
                this.helixRoom.warmNeighbours(()=>this.barPeople(this.dockLocation).map(p=>p.id));
        } catch (error) {
            // The painted room and its ordinary controls remain fully usable.
            if (scene.isConnected) {
                this.helixRoom?.dispose();this.helixRoom=undefined;
                this.fitScenePointers(scene);
                console.warn('Dock room unavailable',this.dockLocation,error);
            }
        } finally {
            scene.classList.remove('helix-preparing');
        }
    }
    renderDock() {
        if(this.dockTerminal!=='bar')this.barVisit=undefined;
        if (!this.save || !this.dockLocation)
            return;
        // Leave the opening frames of each counter and room to the pilot.
        this.dockChangedAt=performance.now();
        const dock = this.root.querySelector('#dock-screen');
        // Read a retained pane before removing its canvas or controls. On
        // navigation the replacement pane already starts at the top.
        const preserveScroll = dock.dataset.tab === this.dockTab
            && dock.dataset.terminal === this.dockTerminal
            && (dock.dataset.currentMarketPoint ?? '') === (this.marketPoint ?? '')
            && (dock.dataset.currentBarPanel ?? '') === (this.barPanel ?? '')
            && (dock.dataset.currentBarPerson ?? '') === (this.barPersonId ?? '');
        const oldBoard = preserveScroll && dock.querySelector('.mission-browser');
        // The phone briefing hides the list, which resets its DOM scroll offset.
        const boardScroll = oldBoard?.offsetWidth ? oldBoard.querySelector('.sx-scroll').scrollTop : this.missionScroll;
        const prevScroll = preserveScroll && dock.querySelector('.dock-content')?.scrollTop;
        this.concourseShip?.pause();
        if(this.helixRoom?.port===this.dockLocation)this.helixRoom.unmount();
        else if(this.helixRoom){this.helixRoom.dispose();this.helixRoom=undefined;}
        this.disposeShipPreviews(this.dockTerminal==='services', this.dockTerminal==='market' && this.marketPoint==='equipment');
        const location = LOCATIONS[this.dockLocation];
        dock.style.setProperty('--dock-accent', location.accent);
        dock.style.setProperty('--dock-secondary', location.secondary);
        dock.dataset.location = this.dockLocation;
        dock.dataset.tab = this.dockTab;
        dock.dataset.terminal = this.dockTerminal;
        dock.dataset.currentMarketPoint = this.marketPoint ?? '';
        dock.dataset.currentBarPanel = this.barPanel ?? '';
        dock.dataset.currentBarPerson = this.barPersonId ?? '';
        const illustrationScreen = this.dockTerminal === 'bar'
            ? 'bar'
            : this.dockTerminal === 'market'
                ? 'market'
                : 'concourse';
        const terminal = this.dockTerminal ? this.renderDockTab(this.dockTerminal) : '';
        const notices = this.renderDockNotice() + (this.dockTerminal==='concourse'?this.crewReceipt():'');
        const story = this.save.story?.ch1.step || this.save.story?.awaitingSurvey || tutorialCampaignSummary(this.save);
        // One bar names the place and the screen. The old three tiers (station
        // header, terminal tab row, in-panel title) said the same thing twice
        // and spent a phone's entire first screen before any content showed.
        const marketPointOpen = Boolean(this.dockTerminal === 'market' && this.marketPoint);
        const artShift = DOCK_PANEL_ART_SHIFT[illustrationScreen]?.[this.dockLocation] ?? 0;
        dock.style.setProperty('--dock-panel-art-shift', `${artShift}%`);
        // The bar's boards are a level deeper than the bar floor, so the single
        // back control steps up one level at a time.
        const barPanelOpen = this.dockTerminal === 'bar' && this.barPanel !== 'people';
        const backCommand = this.dockTerminal==='services'&&this.paintEditorOpen ? 'paint-back' : marketPointOpen ? 'market-overview'
            : barPanelOpen ? 'bar-scene'
                : this.dockTerminal !== 'concourse' ? 'dock-concourse' : '';
        const backLabel = marketPointOpen ? t('Return to the market floor')
            : barPanelOpen ? t('Return to {place}',{place:t(socialVenueKey(LOCATIONS[this.dockLocation]))})
                : t('Return to the concourse');
        const directory = this.dockDirectory();
        const place = escapeHtml(location.name);
        dock.innerHTML = `
      <div class="dock-backdrop">${marketPointOpen ? '' : this.locationIllustration(this.dockLocation, illustrationScreen)}</div>
      <header class="dock-header sx-header">
        ${backCommand ? `<button type="button" class="dock-back-button sx-back dock-pointer" data-ui-command="${backCommand}" aria-label="${escapeHtml(backLabel)}">${uiIcon('back', 22)}</button>` : ''}
        <div class="dock-heading sx-place"><h2>${directory ? `<button type="button" class="dock-directory-key" popovertarget="dock-directory" aria-label="${place} · ${t('Station directory')}" title="${t('Station directory')}"><span>${place}</span></button>` : place}</h2></div>
        <span class="dock-screen-label sx-screen-label">${escapeHtml(this.dockScreenLabel())}</span>
        <div class="dock-wallet-unit sx-status">
          ${story && !story.skipped ? `<button type="button" class="dock-story-button sx-icon-button" data-ui-command="story" aria-haspopup="dialog" aria-label="${t('Story')}">${uiIcon('story')}<span>${t('Story')}</span></button>` : ''}
          <div class="dock-cargo sx-chip" role="img" aria-label="${t('Cargo')} ${cargoMass(this.save.player).toFixed(1)} / ${cargoCapacity(this.save.player)}">${uiIcon('cargo', 18)}<span><small>${t('Cargo')}</small><b>${Number(cargoMass(this.save.player).toFixed(1))}/${formatNumber(cargoCapacity(this.save.player))}</b></span><i class="sx-meter"><i style="width:${Math.min(100, cargoMass(this.save.player) / Math.max(1, cargoCapacity(this.save.player)) * 100).toFixed(1)}%"></i></i></div>
          <div class="dock-wallet sx-chip">${uiIcon('credits', 18)}<span><span>${t('CREDIT')}</span><strong>${formatCredits(this.save.player.credits)}</strong></span></div>
          <button type="button" class="dock-launch-button sx-launch dock-pointer" data-ui-command="launch-dock" aria-label="${escapeHtml(t('Launch the docked {ship}', { ship: SHIPS[this.save.player.shipId]?.name ?? '' }))}">${uiIcon('flight', 18)}<span>${t('Launch')}</span></button>
          <button class="dock-map-button sx-icon-button dock-pointer" data-ui-command="map" aria-label="${t('Navigation map')}" title="${t('Navigation map')} (K)">${uiIcon('map')}</button>
          <button class="dock-options-button sx-icon-button dock-pointer" data-ui-command="options" aria-label="${t('Options')}">${uiIcon('gear')}</button>
        </div>
      </header>
      ${directory}
      ${notices ? `<div class="dock-notice-stack">${notices}</div>` : ''}
      <div class="dock-content">${terminal}</div>
      ${this.renderSyndicateCard()}
      ${this.recoveryReceipt ? this.renderRecoveryReceipt() : this.renderMissionSettlements()}
    `;
        const menu = dock.querySelector('#dock-directory');
        if (menu) {
            // Enter the counter list on keyboard and gamepad. Native dismissal
            // restores focus to the place name. Don't pause on the same Escape.
            const current = menu.querySelector('[aria-current="location"]') ?? menu.querySelector('button');
            current.autofocus = true;
            if (menu.tagName === 'DIALOG') {
                const trigger = dock.querySelector('.dock-directory-key');
                trigger.setAttribute('aria-haspopup','dialog');
                trigger.onclick = () => menu.showModal();
                menu.onclick = event => {
                    if (event.target !== menu) return;
                    const b = menu.getBoundingClientRect();
                    if (event.clientX < b.left || event.clientX > b.right ||
                        event.clientY < b.top || event.clientY > b.bottom) menu.close();
                };
            }
            menu.onkeydown = event => {
                // Flight also listens for Space, Tab and the arrow keys.
                event.stopPropagation();
                const offset = {ArrowLeft:-1, ArrowRight:1, ArrowUp:-2, ArrowDown:2}[event.key];
                if (!offset) return;
                event.preventDefault();
                const stops = [...menu.querySelectorAll('button')];
                stops[stops.indexOf(event.target) + offset]?.focus();
            };
        }
        // renderDock replaces the header and its siblings on every purchase.
        // A notice raised by another screen (pause, map) must not resurface
        // over the dock when its panel is replaced; a dock notice stays.
        if (this.consoleNotice && !this.consoleNotice.isConnected) {
            dock.append(this.consoleNotice);
            if (this.consoleNotice.dataset.owner !== 'dock-screen') this.consoleNotice.hidden = true;
        }
        this.syncPaintControls();
        if (this.dockTerminal === 'services') this.mountShipPreviews();
        const helixScene=livePort(this.dockLocation)&&dock.querySelector('.station-scene.concourse-screen, .station-scene.bar-scene, .station-scene.market-scene');
        if(helixScene)helixScene.classList.add('helix-preparing');
        if (this.dockTerminal === 'concourse') void this.mountConcourseShip();
        if (this.storyOpen) this.renderStory();
        if(helixScene&&this.dockTerminal!=='concourse')void this.mountHelixRoom(helixScene);
        const board = dock.querySelector('.mission-browser');
        this.missionScroll = preserveScroll && board && board.dataset.list===oldBoard?.dataset.list ? boardScroll : 0;
        if(this.missionScroll)board.querySelector('.sx-scroll').scrollTop=this.missionScroll;
        if (!preserveScroll)
            this.markEntering(dock);
        const scene = helixScene || dock.querySelector('.station-scene');
        if (scene) {
            const fit = () => {
                if (scene.isConnected && !dock.classList.contains('is-hidden')) this.syncConcourseOverlay();
            };
            dock.querySelector('.dock-backdrop img')?.addEventListener('load', fit, {once:true});
            fit();
            requestAnimationFrame(() => {
                if (!scene.isConnected || scene.matches('.helix-live,.helix-preparing')) return;
                fit();
                // Reading FontFaceSet.ready forces a layout. Only a painted
                // backdrop needs another fit when its labels change size.
                void document.fonts?.ready.then(fit);
            });
        }
        if (marketPointOpen) this.renderMarketPoint(this.marketPoint);
        if (prevScroll) dock.querySelector('.dock-content').scrollTop = prevScroll;
    }
    // The receipt belongs to this visit only.
    commissionShip(id,first) {
        const stage = this.root.querySelector('#dock-screen .ship-showroom-stage');
        if (!stage) return;
        const name = SHIPS[shipModel(id)].name+shipNumber(id);
        const line = first ? t('Promise me you’ll wait for the hangar doors to open all the way this time.')
            : t('Flight checks complete. She’s yours.');
        stage.insertAdjacentHTML('beforeend', `<div class="ship-handover" role="status">
            ${first ? this.portraitImage('rin-vek','Rin Vek') : ''}
            <div><b>${first ? 'Rin Vek' : t('Flight deck')} · ${escapeHtml(name)}</b><span>${line}</span></div>
        </div>`);
        const note = stage.querySelector('.ship-handover');
        setTimeout(()=>note.remove(),7000);
    }
    renderDockNotice() {
        const arrival = this.save?.world?.syndicateArrival;
        if (!arrival || arrival.locationId !== this.dockLocation)
            return this.dockTerminal==='concourse' ? dockReaction(this.save,this.dockLocation,escapeHtml) : '';
        return `
      <div class="dock-notice syndicate-notice">
        <b>${t('SYNDICATE BERTH · {credits} PAID', { credits: formatCredits(arrival.fee) })}</b>
        <span>${t('This dock did not report your arrival.')}${this.denUnlockedAt(this.dockLocation) ? t(' The smuggler\'s den is open to you.') : ''}</span>
      </div>`;
    }
    renderTutorialNotice() {
        if(this.save?.story?.awaitingSurvey){
            const objective=t('Net worth: {current} / {goal}', {current:formatCredits(careerNetWorth(this.save.player)),goal:formatCredits(SURVEY_MIN_NET_WORTH)});
            const detail=t('Trade, mine or take jobs in Helios Verge. Your credits, ships, equipment and cargo count toward Rin’s wreck survey.');
            return `<aside class="tutorial-dock-notice"><div class="tutorial-notice-copy">
                <p class="story-current-objective">${escapeHtml(objective)}</p>
                <p class="story-objective-detail">${escapeHtml(detail)}</p></div></aside>`;
        }
        if(this.save?.story?.ch1.step){
            const objective=storyObjective(this.save);
            return objective ? `<section class="ship-menu-missions"><h3>${t('The Last Call')}</h3><p class="story-current-objective">${escapeHtml(t(objective))}</p></section>` : '';
        }
        const card = tutorialCardContent(this.save);
        if (!card) return '';
        const guide = tutorialGuide(card.stepId);
        const portrait = {'Paul':'paul','Rin Vek':'rin-vek','Mara Vek':'mara-vek'}[guide];
        const fitting = card.stepId === 'fit-upgrade';
        const liveHint = !this.save.player.dockedAt && this.tutorialHint?.key !== 'hide-patrol:escape'
            && this.tutorialHint?.key?.startsWith(card.stepId + ':') && this.tutorialHint.text;
        const objective = liveHint || t(card.objective);
        const instruction = liveHint ? '' : t(card.instruction);
        const investment = card.stepId === 'earn-standing' ? storyReadiness(this.save.player) : undefined;
        const goal = TUTORIAL_MARA_CALL_MIN_COMBAT_VALUE;
        const investmentProgress = investment === undefined ? '' : `<p class="story-investment-progress">${t('Ship readiness: {current} / {goal} ({percent}%).', {current:formatCredits(investment),goal:formatCredits(goal),percent:Math.min(100,Math.floor(investment/goal*100))})}</p><p>${t('Mara rates your ship and equipment for readiness. Half your cash also counts. Cargo does not count.')}</p><p>${t('{remaining} remaining until Mara calls.', {remaining:formatCredits(Math.max(0,goal-investment))})}</p>`;
        return `<aside class="tutorial-dock-notice" aria-label="${t('Family prologue objective')}">
          ${portrait ? this.portraitImage(portrait, guide) : ''}
          <div class="tutorial-notice-copy">
            <p class="story-current-objective">${escapeHtml(objective)}${card.progress ? ` <em>${escapeHtml(card.progress)}</em>` : ''}</p>
            ${instruction ? `<p class="${fitting ? 'tutorial-equipment-explainer' : 'story-objective-detail'}">${card.stepId === 'meet-family' ? uiIcon('story') : ''}${escapeHtml(instruction)}</p>` : ''}
            ${investmentProgress}
          </div>
        </aside>`;
    }
    renderStory(message = this.storyMessage) {
        const panel = this.root.querySelector('#story-panel');
        if (!panel) return;
        const note = message && typeof message === 'object';
        const title = note ? message.title : message ? SHIPS[this.save?.player?.shipId]?.name ?? '' : t('Story');
        const body = note
            ? `<p class="story-current-objective">${escapeHtml(message.body)}</p>
               <p class="story-investment-progress">${escapeHtml(message.detail)}</p>
               <button type="button" class="sx-btn sx-btn-primary" data-ui-command="close-story">${t('Close')}</button>`
            : message ? `<p role="status">${escapeHtml(message)}</p>` : this.renderTutorialNotice() || `<p>${t('No active story quest.')}</p>`;
        const close = note ? '' : `<button type="button" data-ui-command="close-story" aria-label="${t('Close')}">×</button>`;
        panel.innerHTML = `<div class="story-card"><header><h2 id="story-heading">${escapeHtml(title)}</h2>${close}</header>${body}</div>`;
    }
    showStory(message) {
        if (this.save?.arena) return;
        if(this.concourseArrivalPending){this.pendingDockStory={message};return;}
        this.storyMessage = message;
        this.storyOpen = true;
        this.renderStory(message);
        const panel = this.root.querySelector('#story-panel');
        if (!panel) { this.storyOpen = false; return; }
        const dock = this.root.querySelector('#dock-screen');
        if (dock) dock.inert = true;
        panel.classList.remove('is-hidden');
        panel.querySelector('[data-ui-command="close-story"]')?.focus({preventScroll:true});
        panel.onkeydown = event => {
            if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); this.hideStory(); }
            else if (event.key === 'Tab') {
                const buttons = [...panel.querySelectorAll('button:not(:disabled)')], first = buttons[0], last = buttons.at(-1);
                if (event.shiftKey && document.activeElement === first) {event.preventDefault();last?.focus();}
                else if (!event.shiftKey && document.activeElement === last) {event.preventDefault();first?.focus();}
            }
        };
    }
    hideStory(restoreFocus = true) {
        const wasOpen = this.storyOpen;
        this.storyOpen = false;
        this.storyMessage = undefined;
        const panel = this.root.querySelector('#story-panel');
        panel?.classList.add('is-hidden');
        if (panel) panel.onkeydown = null;
        const dock = this.root.querySelector('#dock-screen');
        if (dock) dock.inert = false;
        if (wasOpen && restoreFocus && this.dockLocation) dock?.querySelector('[data-ui-command="story"]')?.focus({preventScroll:true});
    }
    openTutorialDecision() {
        const campaign = tutorialCampaignSummary(this.save);
        if (!campaign?.active || campaign.stepId !== 'family-choice' || this.dockLocation !== 'cairn' || this.adventure)
            return;
        this.startAdventure(this.barPeople('helix').find(person => person.id === 'rin-vek'),ADVENTURE_DIALOGUES.cairn);
        this.adventure.greetingPending = false;
    }
    // The local syndicate's ledger at this dock has crossed the favor line:
    // the fixer opens the smuggler's den (black-market prices for restricted
    // goods) to the pilot who paid for it.
    denUnlockedAt(locationId) {
        return (this.save?.world?.underworld?.[locationId] ?? 0) >= SYNDICATE_DEN_FAVOR;
    }
    // The starting payment card for an unlicensed arrival: the dark pilot lands
    // like anyone else, and the concourse opens on the syndicate's demand — pay
    // the berth fee or launch back into space. Modal on purpose: there is no
    // third way out, so the fee can't be sidestepped by wandering the concourse.
    renderSyndicateCard() {
        const pending = this.save?.world?.syndicatePending;
        if (!pending || pending.locationId !== this.dockLocation)
            return '';
        const affordable = this.save.player.credits >= pending.fee;
        return `
      <div class="syndicate-card" role="dialog" aria-modal="true" aria-label="${t('Syndicate berth payment')}">
        <div class="syndicate-card-panel">
          <span class="syndicate-card-eyebrow">${t('UNLICENSED ARRIVAL · THIS DOCK DID NOT REPORT YOU')}</span>
          <h3>${t('Syndicate berth')}</h3>
          <p>${t('No manifest on file.')}</p>
          <div class="syndicate-card-fee"><span>${t('BERTH FEE')}</span><b>${formatCredits(pending.fee)}</b><small>${affordable ? t('For this arrival only') : t('Insufficient funds · {credits} available', { credits: formatCredits(this.save.player.credits) })}</small></div>
          <div class="syndicate-card-actions">
            <button type="button" data-ui-command="syndicate-pay" ${affordable ? '' : 'disabled'} aria-label="${t('Pay the syndicate berth fee')}">${t('PAY')} ${formatCredits(pending.fee)}</button>
            <button type="button" data-ui-command="launch" aria-label="${t('Launch back into space without paying')}">${t('LAUNCH BACK')}</button>
          </div>
        </div>
      </div>`;
    }
    renderRecoveryReceipt() {
        const {fee, cargoLost, missilesLost, hullPercent} = this.recoveryReceipt;
        return `<div class="mission-settlement recovery-receipt" role="dialog" aria-modal="true" aria-label="${t('Emergency recovery')}">
          <div class="mission-settlement-panel">
            <header><div><h3>${t('Emergency recovery')}</h3><p>${t('Tow fee paid')}</p></div><strong>${formatCredits(fee)}</strong></header>
            ${lossReport(this.recoveryReceipt.loss, escapeHtml)}
            <dl class="recovery-totals">
              <div><dt>${t('Cargo lost')}</dt><dd>${cargoLost.toLocaleString(getLanguage(), {maximumFractionDigits: 2})} t</dd></div>
              <div><dt>${t('Missiles lost')}</dt><dd>${missilesLost}</dd></div>
              <div><dt>${t('Hull')}</dt><dd>${hullPercent}%</dd></div>
            </dl>
            <div class="recovery-actions">${this.chapterTest?.restart ?? ''}<button class="sx-btn sx-btn-primary" data-ui-command="recovery-services">${uiIcon('repair')}${t('SERVICES')}</button><button class="sx-btn sx-btn-secondary" data-ui-command="dismiss-recovery">${t('ACKNOWLEDGE')}</button></div>
          </div></div>`;
    }
    static contractNote(save, entry) {
        if (entry.outcome !== 'completed') return '';
        const ending=endingText(save,entry.id);
        if(ending)return `<p class="contract-note">${escapeHtml(ending)}</p>`;
        const job = LOCAL_CONTRACT_CATALOG.find(stage=>stage.id===entry.id);
        if(job?.personId==='paul' && save.story?.ch1.paulDead)return '';
        if (!job?.receipt) return '';
        const ledger = entry.id === 'paul-tag-1' && save.world.offers.cairn?.some(m => m.id === 'mourning-ledger-1');
        const line = t(job.receipt);
        return `<p class="contract-note">${ledger ? escapeHtml(t(CAIRN_LEAD)) + '<br>' : ''}${escapeHtml(line)}</p>`;
    }
    dismissMissionSettlements() {
        this.el('#dock-screen').querySelector('.mission-settlement:not(.recovery-receipt)')?.remove();
    }
    renderMissionSettlements() {
        if (this.save?.world?.syndicatePending || (this.deferTowSettlements && this.dockTerminal === 'services'))
            return '';
        const settlements = Array.isArray(this.save?.world?.missionSettlements)
            ? this.save.world.missionSettlements
            : [];
        if (!settlements.length)
            return '';
        const paid = settlements.reduce((sum, entry) => sum + Math.max(0, (Number(entry.total) || 0) - (entry.crewPay || 0)), 0);
        const completed = settlements.filter((entry) => entry.outcome === 'completed').length;
        const discarded = settlements.filter((entry) => entry.reason === 'discarded').length;
        const failed = settlements.length - completed - discarded;
        const settlementSummary = discarded
            ? t('{completed} completed · {failed} failed · {discarded} discarded', { completed, failed, discarded })
            : t('{completed} completed · {failed} failed', { completed, failed });
        return `
      <div class="mission-settlement" role="dialog" aria-modal="true" aria-label="${t('Contract settlement')}">
        <div class="mission-settlement-panel">
          <header><div><h3>${t('Contract settlement')}</h3><p>${settlementSummary}</p></div><strong>${formatCredits(paid)}</strong></header>
          <div class="mission-settlement-list">
            ${settlements.map((entry) => `
              <article class="${entry.outcome === 'failed' ? 'is-failed' : 'is-complete'}">
                <div><span>${entry.reason === 'discarded' ? t('CONTRACT DISCARDED') : entry.outcome === 'failed' ? t('CONTRACT FAILED') : t('CONTRACT COMPLETE')}</span><b>${escapeHtml(missionTitle(entry))}</b><small>${escapeHtml(entry.authored && entry.chainLabel && entry.stageLabel
                    ? `${t(entry.chainLabel)} · ${t(entry.stageLabel)} · ${t(entry.issuer ?? GUILD_NAMES[entry.guild] ?? 'Local contract desk')}`
                    : t(entry.issuer ?? GUILD_NAMES[entry.guild] ?? 'Local contract desk'))}</small>${entry.storyPremium>0 ? `<small class="story-premium">${storyPriceNote(entry)}</small>` : ''}</div>
                <dl>
                  ${entry.outcome === 'completed' ? `<div><dt>${t('PAYMENT')}</dt><dd>${formatCredits(entry.reward)}</dd></div><div><dt>${t('BOND RETURNED')}</dt><dd>${formatCredits(entry.bond)}</dd></div>${entry.bonus > 0 ? `<div class="is-bonus"><dt>${t('BONUS')}</dt><dd>+${formatCredits(entry.bonus)}</dd></div>` : ''}` : `<div class="is-loss"><dt>${t('BOND LOST')}</dt><dd>${formatCredits(Math.abs(entry.bond))}</dd></div>`}
                  ${entry.crewPay ? `<div><dt>${t('Wing share')}</dt><dd>−${formatCredits(entry.crewPay)}</dd></div>` : ''}
                  <div><dt>${t('GUILD REP')}</dt><dd>${entry.repDelta > 0 ? '+' : ''}${entry.repDelta}</dd></div>
                </dl>
                ${missedBonus(entry)}
                ${GameUI.contractNote(this.save, entry)}
                ${independentFlight(this.save) ? settlementDetail(entry,escapeHtml) : entry.rankedUp && entry.rankName ? `<p class="settlement-rank">${t('NEW RANK')} · ${escapeHtml(t(entry.rankName))}</p>` : ''}
              </article>`).join('')}
          </div>
          <button type="button" class="primary" data-ui-command="dismiss-mission-settlements">${t('ACKNOWLEDGE')}</button>
        </div>
      </div>`;
    }
    syncConcourseOverlay() {
        const dock = this.root.querySelector('#dock-screen');
        const layer = dock?.querySelector('.concourse-hover-preview');
        const scene = dock?.querySelector('.station-scene');
        const illustration = dock?.querySelector('.dock-backdrop img');
        if (scene?.matches('.helix-live,.helix-preparing')) return;
        if (!layer || !scene || !illustration) {
            this.fitScenePointers(scene);
            return;
        }
        const imageRect = illustration.getBoundingClientRect();
        const sceneRect = scene.getBoundingClientRect();
        const naturalWidth = illustration.naturalWidth || VESPER_ART_WIDTH;
        const naturalHeight = illustration.naturalHeight || VESPER_ART_HEIGHT;
        const scale = Math.max(imageRect.width / naturalWidth, imageRect.height / naturalHeight);
        const renderedWidth = naturalWidth * scale;
        const renderedHeight = naturalHeight * scale;
        const anchors = CONCOURSE_PREVIEW_ANCHORS[dockArtId(this.dockLocation)] ?? CONCOURSE_PREVIEW_ANCHORS.vesper;
        const contentLeft = imageRect.left + (imageRect.width - renderedWidth) / 2;
        // A wide phone crops the bottom of tall painted rooms. Move that crop
        // toward the floor before fitting the hull, keeping ship and pad together.
        const overflowY=Math.max(0,renderedHeight-imageRect.height);
        const padY=anchors.shadowY*renderedHeight/VESPER_ART_HEIGHT;
        const desiredPadY=sceneRect.top-imageRect.top+sceneRect.height*.79;
        const offsetY=Math.max(-overflowY,Math.min(-overflowY/2,desiredPadY-padY));
        illustration.style.objectPosition=`50% ${overflowY?(-offsetY/overflowY*100).toFixed(2):50}%`;
        const contentTop = imageRect.top + offsetY;
        // The location anchors and ship profiles are authored in the original
        // 1672×941 plate space. Simplified art is served at 1280×720, so
        // convert from that stable design space before applying object-cover.
        // Without this conversion every overlay drifts down/right and the
        // ship grows when the smaller simplified plate is used.
        const plateScaleX = renderedWidth / VESPER_ART_WIDTH;
        const plateScaleY = renderedHeight / VESPER_ART_HEIGHT;
        const anchorX = (sourceX) => `${(contentLeft + sourceX * plateScaleX - sceneRect.left).toFixed(2)}px`;
        const anchorY = (sourceY) => `${(contentTop + sourceY * plateScaleY - sceneRect.top).toFixed(2)}px`;
        // The transparent shadow receiver's origin is the painted landing pad.
        // One orthographic camera keeps hulls and shadows in the plate's perspective.
        const placement=this.concoursePlacement??this.concourseShip?.profile?.placements?.[window.innerWidth<=900?'phone':'desktop'];
        const plateContact=this.concourseShip?.profile?.deckAligned&&!this.concoursePlacement;
        const screenPosition=!plateContact&&placement?.ship;
        layer.style.setProperty('--concourse-ground-x',screenPosition?`${screenPosition.x*sceneRect.width}px`:anchorX(anchors.shadowX));
        layer.style.setProperty('--concourse-ground-y',screenPosition?`${screenPosition.y*sceneRect.height}px`:anchorY(anchors.shadowY));
        if(this.concourseShip){this.concourseShip.placementZoom=placement?.ship?.zoom;this.concourseShip.setBackdropFraming((imageRect.left-contentLeft)/renderedWidth,1-(imageRect.bottom-contentTop)/renderedHeight,imageRect.width/renderedWidth,imageRect.height/renderedHeight);}

        const shipScale=this.concourseShip?.location===this.dockLocation?this.concourseShip.profile.scale:(anchors.shipScale??1);
        layer.style.setProperty('--concourse-stage-width',`${(800*plateScaleX*shipScale).toFixed(2)}px`);
        layer.style.setProperty('--concourse-stage-height',`${(600*plateScaleY*shipScale).toFixed(2)}px`);
        if(this.concourseShip?.location===this.dockLocation)this.concourseShip.setBackdrop(illustration);
        this.concourseShip?.resize();
        // Object-cover can crop an artwork anchor above the usable scene,
        // especially when the tutorial notice takes a row on landscape phones.
        // Keep the whole touch target inside the scene, not just its origin.
        const ship=scene.querySelector('.concourse-hover-ship')?.getBoundingClientRect();
        const occupied=ship&&this.concourseShip?.location===this.dockLocation
            ? [{x:ship.left-sceneRect.left-8,y:ship.top-sceneRect.top-8,w:ship.width+16,h:ship.height+16}] : [];
        for (const key of ['services', 'market', 'bar', 'den']) {
            const pointer = scene.querySelector(`.concourse-pointer-${key}`);
            if(!pointer)continue;
            const manual=placement?.buttons?.[key];
            if(manual){Object.assign(pointer.style,{left:`${manual.x*sceneRect.width}px`,top:`${manual.y*sceneRect.height}px`});continue;}
            const inset = 6;
            const w=pointer.offsetWidth,h=pointer.offsetHeight,existing=pointer.getBoundingClientRect();
            const right=Math.max(inset,sceneRect.width-w-inset),bottom=Math.max(inset,sceneRect.height-h-inset);
            const preferred={x:Math.max(inset,Math.min(anchors[key]?parseFloat(anchorX(anchors[key].x)):existing.left-sceneRect.left,right)),y:Math.max(inset,Math.min(anchors[key]?parseFloat(anchorY(anchors[key].y)):existing.top-sceneRect.top,bottom))};
            const candidates=[preferred];
            for(const x of [inset,right*.5,right])for(const y of [inset,bottom*.5,bottom])candidates.push({x,y});
            const score=p=>occupied.reduce((sum,b)=>sum+Math.max(0,Math.min(p.x+w,b.x+b.w)-Math.max(p.x,b.x))*Math.max(0,Math.min(p.y+h,b.y+b.h)-Math.max(p.y,b.y))*1e6,0)+Math.hypot(p.x-preferred.x,p.y-preferred.y);
            let best=preferred,bestScore=score(best);for(const p of candidates){const s=score(p);if(s<bestScore){best=p;bestScore=s;}}
            const {x,y}=best;occupied.push({x:x-6,y:y-6,w:w+12,h:h+12});
            Object.assign(pointer.style,{left:`${x}px`,top:`${y}px`});
        }
        this.fitScenePointers(scene);
    }
    fitScenePointers(scene=this.root.querySelector('#dock-screen .station-scene')) {
        if(!scene || scene.matches('.helix-live'))return;
        const width=scene.clientWidth,height=scene.clientHeight,inset=8,gap=8,occupied=[];
        if(!width||!height)return;
        // A wide hull's projected launch hit area can reach an authored menu
        // anchor, especially on phones. Reserve that area before fitting the
        // room buttons so tapping the ship cannot open a different terminal.
        const ship=scene.querySelector('.concourse-model-stage.has-model + .concourse-hover-ship');
        if(ship){const a=ship.getBoundingClientRect(),b=scene.getBoundingClientRect();occupied.push({x:a.left-b.left,y:a.top-b.top,w:a.width,h:a.height});}
        const pointers=scene.querySelectorAll('.scene-pointers > .scene-pointer');
        const room = DOCK_ROOM_HOTSPOTS[this.dockLocation]?.[this.dockTerminal];
        const illustration = room && scene.closest('#dock-screen')?.querySelector('.dock-backdrop img');
        const imageRect = illustration?.getBoundingClientRect();
        const sceneRect = imageRect && scene.getBoundingClientRect();
        const imageAspect = VESPER_ART_WIDTH / VESPER_ART_HEIGHT;
        const plateWidth = imageRect && Math.max(imageRect.width, imageRect.height * imageAspect);
        const plateHeight = plateWidth / imageAspect;
        // Restore CSS anchors before measuring: fitting must not accumulate a
        // new offset on each resize, font load or return to the room.
        if(!scene.classList.contains('concourse-screen'))for(const pointer of pointers){pointer.style.left='';pointer.style.top='';}
        for(const pointer of pointers){
            const w=pointer.offsetWidth,h=pointer.offsetHeight;
            const right=Math.max(inset,width-w-inset),bottom=Math.max(inset,height-h-inset);
            const clampX=x=>Math.max(inset,Math.min(right,x)),clampY=y=>Math.max(inset,Math.min(bottom,y));
            const personIndex = Number(pointer.style.getPropertyValue('--person-column'));
            const point = pointer.dataset.personId
                ? room?.people?.[personIndex]
                : room?.[pointer.dataset.marketPoint ?? pointer.dataset.barPanel];
            const preferred = point && sceneRect ? {
                x: clampX(imageRect.left + (imageRect.width - plateWidth) / 2 + plateWidth * point[0] - sceneRect.left - w / 2),
                y: clampY(imageRect.top + (imageRect.height - plateHeight) / 2 + plateHeight * point[1] - sceneRect.top - h / 2),
            } : {x:clampX(pointer.offsetLeft),y:clampY(pointer.offsetTop)};
            const overlap=(x,y)=>occupied.reduce((sum,b)=>sum+Math.max(0,Math.min(x+w+gap,b.x+b.w)-Math.max(x-gap,b.x))*Math.max(0,Math.min(y+h+gap,b.y+b.h)-Math.max(y-gap,b.y)),0);
            let best=preferred,bestScore=overlap(best.x,best.y)*1e6;
            if(bestScore){
                const xs=[preferred.x,inset,right],ys=[preferred.y,inset,bottom];
                for(const b of occupied){xs.push(clampX(b.x-w-gap),clampX(b.x+b.w+gap));ys.push(clampY(b.y-h-gap),clampY(b.y+b.h+gap));}
                for(const x of xs)for(const y of ys){const score=overlap(x,y)*1e6+Math.hypot(x-preferred.x,y-preferred.y);if(score<bestScore){best={x,y};bestScore=score;}}
            }
            Object.assign(pointer.style,{left:`${best.x}px`,top:`${best.y}px`});
            occupied.push({...best,w,h});
        }
    }
    renderLandingScene() {
        return this.renderConcourse();
    }
    renderDockTab(tab) {
        if (!this.save || !this.dockLocation)
            return '';
        if (tab === 'services' && hasAnyLocationService(this.dockLocation, ['repair', 'ordnance']))
            return this.renderServices();
        switch (tab) {
            case 'bar':
                if (!hasAnyLocationService(this.dockLocation, ['bar', 'missions', 'race']))
                    return this.renderConcourse();
                return this.renderBar();
            case 'market':
                if (!hasAnyLocationService(this.dockLocation, ['market', 'outfitting', 'shipyard']))
                    return this.renderConcourse();
                return this.renderMarket();
            case 'missions':
                return this.renderMissions();
            case 'guilds':
                return this.renderGuilds();
            case 'equipment':
                return this.renderEquipment();
            case 'shipyard':
                return this.renderShipyard();
            case 'concourse':
            default:
                return this.renderConcourse();
        }
    }
    renderPortWire() {
        const wire=portWire(this.save,this.dockLocation,this.barPeople().find(person=>person.captain)?.captain);
        if (!wire) return '';
        const {lead,notes,news,sector}=wire;
        const privateLead=notes.includes(lead);
        const row=({from,title,body,more,action,where,pilot})=>{
            const target=action==='letter' ? `data-ui-command="crew-letter" data-pilot="${escapeHtml(pilot)}"`
                : action==='statement' ? `data-ui-command="patrol-letter" data-faction="${escapeHtml(where)}"`
                : action==='map' ? `data-ui-command="map" data-destination="${escapeHtml(where)}"`
                : action==='market' || action==='bar' ? `data-dock-hotspot="${action}"` : '';
            const link=action==='letter' ? t('Read letter') : action==='statement' ? this.adventureLabel('Antworten','Reply') : action==='map' ? t('SHOW ON MAP')
                : action==='market' ? t('MARKET') : t('BAR');
            return `<article>
              <small>${escapeHtml(from)}</small>
              <h4>${escapeHtml(title)}</h4><p>${escapeHtml(body)}</p>
              ${more?`<strong>${escapeHtml(more)}</strong>`:''}
              ${target?`<button type="button" ${target}>${link} <span aria-hidden="true">›</span></button>`:''}
            </article>`;
        };
        return `<button type="button" class="wire-strip${privateLead?' mail':''}" data-ui-command="port-wire"
              aria-haspopup="dialog" aria-controls="port-wire" aria-label="${t('Open dispatches')} · ${escapeHtml(lead.title)}">
            <i aria-hidden="true"></i><b>${privateLead?t('Personal mail'):t('Sector news')}</b>
            <span>${escapeHtml(lead.title)}</span><em aria-hidden="true">›</em>
          </button>
          <dialog id="port-wire" aria-labelledby="wire-heading">
            <header><i aria-hidden="true"></i><h2 id="wire-heading">${t('Dispatches')}</h2>
              <b>${escapeHtml(sector)}</b>
              <button type="button" data-ui-command="close-wire" aria-label="${t('Close')}" autofocus>×</button>
            </header>
            <div class="wire-paper">
              ${notes.length?`<section class="wire-mail"><h3>${t('Personal mail')}</h3>${notes.map(row).join('')}</section>`:''}
              ${news.length?`<section class="wire-news"><h3>${t('Sector news')}</h3>${news.map(row).join('')}</section>`:''}
            </div>
          </dialog>`;
    }
    renderConcourse() {
        const showShipPreview = DOCK_LOCATION_IDS.includes(this.dockLocation);
        const livePreview = PREVIEW_MODE && PREVIEW_LOCATION === this.dockLocation;
        const profile = this.getVesperShipProfile();
        const selectedShipId = this.getVesperShipId();
        const launchLabel = t('Launch the docked {ship}', { ship: profile.name });
        const serviceDesk = hasAnyLocationService(this.dockLocation, ['repair', 'ordnance']);
        const market = hasAnyLocationService(this.dockLocation, ['market', 'outfitting', 'shipyard']);
        const bar = hasAnyLocationService(this.dockLocation, ['bar', 'missions', 'race']);
        const rinAtBerth = false;
        const raceOnly = hasLocationService(this.dockLocation, 'race') && !hasLocationService(this.dockLocation, 'missions');
        const contractsOnly = hasLocationService(this.dockLocation, 'missions') && !hasLocationService(this.dockLocation, 'bar');
        const deskLabel = t(socialVenueKey(LOCATIONS[this.dockLocation]));
        const deskDetail = raceOnly ? t('Pilots and race entries') : contractsOnly ? t('Local contract terminal') : t('Guilds and missions');
        const previewToolbar = livePreview ? `
        <div class="vesper-preview-toolbar" aria-label="${t('Live concourse ship preview')}">
          <div class="vesper-preview-heading"><span>${t('LIVE CONCOURSE PREVIEW')}</span><b>${escapeHtml(profile.name)}</b></div>
          <div class="vesper-preview-ship-list" role="group" aria-label="${t('Select a Vesper ship')}">
            ${Object.entries(VESPER_SHIP_PROFILES).map(([id, candidate]) => `<button type="button" class="${id === selectedShipId ? 'is-selected' : ''}" data-vesper-preview-ship="${id}" aria-pressed="${id === selectedShipId}">${escapeHtml(candidate.name.replace(/ Hauler$/, ''))}</button>`).join('')}
          </div>
          <button type="button" class="vesper-preview-takeoff" data-vesper-preview-launch>${t('TAKE OFF')} <span>${escapeHtml(profile.name)}</span></button>
        </div>` : '';
        return `
      <div class="concourse-screen station-scene" aria-label="${t('Concourse points of interest')}">
        ${previewToolbar}
        ${livePreview ? '' : this.renderPortWire()}
        ${showShipPreview ? `<div class="concourse-hover-preview" aria-label="${t('Your docked ship')}">
          <div class="concourse-model-stage" aria-hidden="true"></div>
          <button type="button" class="concourse-hover-ship" data-ui-command="launch" aria-label="${escapeHtml(launchLabel)}"><span class="concourse-model-fallback">${escapeHtml(profile.name)} ↗</span></button>
        </div>` : ''}
        <div class="scene-pointers" aria-label="${t('Concourse actions')}">
          ${showShipPreview ? '' : `<div class="scene-pointer concourse-pointer-ship" data-ui-command="launch" role="button" tabindex="0" aria-label="${t('Launch the docked ship')}"><i>↗</i><b>${t('YOUR SHIP')}</b><small>${t('Launch')}</small></div>`}
          ${serviceDesk ? `<div class="scene-pointer concourse-pointer-services" data-dock-hotspot="services" role="button" tabindex="0" aria-label="${t('Open services')}"><i>⚙</i><b>${t('SERVICES')}</b><small>${hasLocationService(this.dockLocation, 'repair') && hasLocationService(this.dockLocation, 'ordnance') ? t('Repair and refill') : hasLocationService(this.dockLocation, 'repair') ? t('Repair bay') : t('Ordnance')}</small></div>` : ''}
          ${market ? `<div class="scene-pointer concourse-pointer-market" data-dock-hotspot="market" role="button" tabindex="0" aria-label="${t('Enter the market')}"><i>▣</i><b>${t('MARKET')}</b><small>${hasLocationService(this.dockLocation, 'market') ? t('Trade and fit out') : t('Ship services')}</small></div>` : ''}
          ${rinAtBerth ? `<div class="scene-pointer concourse-pointer-bar" data-tutorial-action="talk-rin" role="button" tabindex="0" aria-label="${t('Talk to Rin')}"><i>✦</i><b>RIN VEK</b><small>${t('Your sister')}</small></div>` : bar ? `<div class="scene-pointer concourse-pointer-bar" data-dock-hotspot="bar" role="button" tabindex="0" aria-label="${escapeHtml(deskLabel)}"><i>✦</i><b>${deskLabel}</b><small>${deskDetail}</small></div>` : ''}
          ${this.denUnlockedAt(this.dockLocation) ? `<div class="scene-pointer concourse-pointer-den" data-market-point="den" role="button" tabindex="0" aria-label="${t('Enter the smuggler\'s den')}"><i>☣</i><b>${t('SMUGGLER\'S DEN')}</b><small>${t('Black-market prices')}</small></div>` : ''}
        </div>
      </div>
    `;
    }
    switchToTerminal(tab, panel = 'people') {
        if (panel!=='crew') this.openLetterId=undefined;
        if (tab !== 'services') this.deferTowSettlements = false;
        this.paintEditorOpen=false;this.paintDraft=undefined;
        this.dockTab = tab;
        this.dockTerminal = tab;
        this.missionDiscardId = undefined;
        if (tab === 'bar') {
            this.barPanel = panel;
            this.barPersonId = undefined;
        }
        else if (tab === 'market') {
            this.marketPoint = '';
        }
        else {
            this.marketPoint = '';
        }
        this.renderDock();
    }
    // Bar contacts follow the story, the same way the concourse keeps Rin's
    // Cairn appearance conditional on the family-choice step. Rin is the worked
    // example: she jumps ahead to Meridian during the prologue's departure
    // scene, so she must not still be standing in the Helix bar afterwards
    // while the campaign panel and her aunt both tell the pilot that she has
    // gone quiet out there.
    //
    // The condition reads the story position, not just the departure flag: a
    // save that already crossed the gate keeps her away even if that flag did
    // not survive a migration. A skipped prologue never sent her anywhere, so
    // she stays - she is how that career hears the family story at all.
    contactInPort(person, locationId = this.dockLocation) {
        if(person.id==='paul' && this.save.story?.ch1.paulDead)return false;
        if (locationId !== 'helix' || person.id !== 'rin-vek')
            return true;
        const step=this.save.story?.ch1.step;
        if(step)return step===1 || step>=9;
        const quest = getTutorialQuest(this.save);
        if (!quest || quest.flags?.skipped === true)
            return true;
        if (quest.flags?.rinDeparted === true || quest.flags?.freeStart || quest.completedAt !== undefined)
            return false;
        return !['galaxy-map', 'cross-meridian-gate'].includes(quest.stepId);
    }
    barPeople(locationId = this.dockLocation) {
        // Finishing Mara's conversation unlocks open play in the room. Keep
        // the same seats until the player leaves, including during redraws.
        const docked=locationId===this.save.player.dockedAt;
        const inBar=docked && this.dockTerminal==='bar';
        if(inBar && this.barVisit?.port!==locationId)
            this.barVisit={port:locationId,openPlay:!isTutorialActive(this.save)};
        const allowGuests=docked && (!inBar || this.barVisit.openPlay);
        const people=[...(LOCATIONS[locationId]?.people ?? []),...tutorialPeople(this.save,locationId),...storyPeople(this.save,locationId)];
        if(allowGuests && crewAvailable(this.save) && this.save.wing)
            people.push({id:'crew',name:t('Flight broker'),role:waitingLetter(this.save)?'Personal mail':'HIRE PILOTS',portraitFaction:'independents',portraitIndex:3});
        const report = locationId === this.save.player.dockedAt && this.barMarketEvent();
        if (report) people.push({id:'stock-traffic', name:t('Freighter pilot'), role:'TRADE TIP',
            portraitFaction:'independents', portraitIndex:0, report});
        const contacts=people.filter((person,index)=>people.findIndex(p=>p.id===person.id)===index&&this.contactInPort(person,locationId));
        if(allowGuests)
            for(const key of castAt(this.save,locationId,contacts.map(p=>p.id)))
                contacts.push({id:regularId(key),name:NAMES[key],role:ROLES[key],relationship:ROLES[key],portraitFaction:'independents'});
        const captain=allowGuests && captainContact(this.save,locationId,contacts.map(p=>p.id));
        if(captain) contacts.push(captain);
        return contacts;
    }
    openBarMessage(id) {
        if (this.adventure) return;
        const job = hearBarMessage(this.save, this.dockLocation, id);
        if (!job) return;
        const person = {id: job.personId, name: job.issuer, relationship: 'Personal call'};
        const choices = [{label: t('View the offer'), job: id}, {label: t('Close'), complete: true}];
        const nodes={
            offer:{text:t(job.briefing),choices:[{label:t(job.ask),next:'answer'},...choices]},
            answer:{text:t(job.answer),choices},
        };
        this.startAdventure(person, {start:'offer',jobId:id,nodes});
        this.adventure.greetingPending = false;
    }
    renderBar() {
        const people = this.barPeople();
        const known = person => person.captain || (person.report ? person.report.heard.patron !== undefined : this.save.world.npcMemory?.[person.id]?.met);
        const messages = barMessagesAt(this.save, this.dockLocation);
        const memory=communityStory(this.save,this.dockLocation);
        const lene=memory?.icon==='stool' && memory.visits>0 && ['crew','partners'].includes(memory.path);
        const missionDesk = hasAnyLocationService(this.dockLocation, ['missions', 'race']);
        const guildDesk = this.localGuildIds().length > 0;
        if(this.barPanel==='crew')return this.renderCrew();
        if (this.barPanel === 'missions')
            return this.renderMissions();
        if (this.barPanel === 'guilds')
            return this.renderGuilds();
        if (this.barPersonId)
            return this.renderBarDialogue(this.barPersonId);
        return `
      <div class="bar-scene station-scene" aria-label="${t(socialVenueKey(LOCATIONS[this.dockLocation]))}">
        <div class="scene-pointers" aria-label="${t(socialVenueKey(LOCATIONS[this.dockLocation]))}">
          ${missionDesk ? `<div class="scene-pointer bar-pointer-missions" data-bar-panel="missions" role="button" tabindex="0" aria-label="${t('Open the mission board')}"><i>✦</i><b>${t(missionBoardKey(LOCATIONS[this.dockLocation]))}</b><small>${hasLocationService(this.dockLocation, 'race') ? t('Enter a course') : t('Find work')}</small></div>` : ''}
          ${guildDesk ? `<div class="scene-pointer bar-pointer-guilds" data-bar-panel="guilds" role="button" tabindex="0" aria-label="${t('Open guilds')}"><i>◇</i><b>${t('LOCAL GUILDS')}</b><small>${t('{count} represented here', { count: this.localGuildIds().length })}</small></div>` : ''}
          ${lene?`<button class="scene-pointer bar-person-pointer is-known" data-ui-command="keepsake" data-keepsake-person="lene"><i>●</i><b>Lene</b><small>${escapeHtml(memory.label)}</small></button>`:memory?`<button class="scene-pointer bar-memory" data-ui-command="keepsake">${keepsake(memory.icon,memory.visits>=2)}<b>${escapeHtml(memory.label)}</b></button>`:''}
          ${messages.map((job, i) => `<div class="scene-pointer bar-person-pointer is-new" style="--person-column:${(people.length + i) % 3};--person-row:${Math.floor((people.length + i)/3)}" data-ui-command="bar-message" data-job="${job.id}" role="button" tabindex="0"><b>▶ ${escapeHtml(t(job.chainLabel))}</b><small>${escapeHtml(t('A call from {name}', {name:job.issuer}))}</small></div>`).join('')}
          ${people.map((person, index) => `
            <div class="scene-pointer bar-person-pointer ${known(person) ? 'is-known' : 'is-new'}" style="--person-column:${index%3};--person-row:${Math.floor(index/3)}" data-person-id="${person.id}" role="button" tabindex="0" aria-label="${t('Talk to {name}', { name: person.name })}"><i>●</i><b>${escapeHtml(person.name)}</b><small>${escapeHtml(t(person.role))}</small>${known(person) ? '' : `<em>${t('NEW CONTACT')}</em>`}</div>
          `).join('')}
        </div>
      </div>
    `;
    }
    crewReceipt(){
        const wing=this.save.wing;
        if(!wing || !(wing.pay || wing.service || wing.log?.length))return '';
        return `<div class="dock-notice"><b>${t('Wing pay {pay} · Service {service}',{pay:formatCredits(wing.pay),service:formatCredits(wing.service)})}</b><span>${escapeHtml(wing.log?.join(' · ')??'')}</span></div>`;
    }
    renderCrewLetter(pilot) {
        const {id,name,portraitIndex,story}=pilot;
        const {title,body,detail,choices,play}=crewLetter(pilot,getLanguage()==='de');
        const status=story.stage==='flying'?t('Record in flight'):story.stage==='sent'?t('Reply sent'):t('Personal mail');
        return `<article class="crew-letter sx-panel" aria-label="${escapeHtml(t('Letter from {name}',{name}))}">
          <div class="crew-letter-face">${this.portraitImage(id,name,'independents',portraitIndex)}
            <small>${escapeHtml(name)}</small></div>
          <div class="crew-letter-body"><header><b>${escapeHtml(title)}</b><small>${status}</small></header>
            <p>${escapeHtml(body)}</p>${detail?`<p class="crew-instructions">${escapeHtml(detail)}</p>`:''}
            <div class="letter-replies">${play?`<button class="sx-btn sx-btn-secondary" data-ui-command="crew-signal">▶ ${t('Play recording')}</button>`:''}
              ${choices.map(([choice,label])=>`<button class="sx-btn sx-btn-secondary" data-ui-command="crew" data-action="letter" data-pilot="${id}" data-ship="${choice}">${escapeHtml(label)}</button>`).join('')}
            </div></div></article>`;
    }
    renderCrew(){
        const {player,wing}=this.save,seats=wingSeats(this.save),hulls=eligibleHulls(player);
        const card=(pilot,i,hired)=>{
            const button=(action,ship,label,disabled=false)=>`<button class="sx-btn sx-btn-secondary" data-ui-command="crew" data-action="${action}" data-pilot="${pilot.id}" data-ship="${ship}" ${disabled?'disabled':''}>${['assign','hire','replace'].includes(action)?`<img src="./art/dock/hulls/${shipModel(ship)}.webp" alt="">`:''}${escapeHtml(label)}</button>`;
            const berth=player.storedShips[pilot.ship],actions=[];
            if(hired && pilot.story) actions.push(`<button class="sx-btn sx-btn-secondary" data-ui-command="crew-letter" data-pilot="${pilot.id}">${t('Read letter')} · ${escapeHtml(crewLetter(pilot,getLanguage()==='de').title)}</button>`);
            if(berth) {
                actions.push(button('bench',pilot.ship,t('Stand down')));
                if(berth.reason && berth.locationId===player.dockedAt)actions.push(button('service',pilot.ship,t('Service')));
            } else for(const id of hulls)actions.push(button(hired?'assign':'hire',id,
                t(hired?'Assign {ship}':'Hire with {ship}',{ship:SHIPS[shipModel(id)].name+shipNumber(id)})+(hired?'':` · ${formatCredits(pilot.fee)}`),!hired && (wing.pilots.length>=seats || pilot.fee>player.credits)));
            if(hired)for(const [id,b] of Object.entries(player.storedShips))if(b.lost===pilot.id)
                actions.push(button('replace',id,t('Replace {ship} · {cost}',{ship:SHIPS[shipModel(id)].name+shipNumber(id),cost:formatCredits(deductible(id))}),player.credits<deductible(id)));
            const status=berth?SHIPS[shipModel(pilot.ship)].name+shipNumber(pilot.ship)+' · '+(i>=seats?t('No seat'):berth.locationId!==player.dockedAt?LOCATIONS[berth.locationId].shortName:t(berth.reason??'Ready')):t('Waiting');
            return `<details class="sx-panel crew-card" name="crew"><summary>${this.portraitImage(pilot.id,pilot.name,'independents',pilot.portraitIndex)}
                <div><h3>${escapeHtml(pilot.name)}</h3><span>${t(pilot.tier==='novice'?'Rookie':TIER_LABELS[pilot.tier])} · ${t(TEMPERAMENT_LABELS[pilot.temperament])}</span>
                <p>${hired?escapeHtml(status):formatCredits(pilot.fee)}</p>${hired?`<small>${t('Sorties')} · ${pilot.sorties}</small>`:''}</div></summary><div class="crew-actions">${actions.join('')||`<span>${escapeHtml(note||status)}</span>`}</div></details>`;
        };
        const mail=wing.pilots.find(p=>p.story && p.id===this.openLetterId) ?? waitingLetter(this.save) ?? wing.pilots.find(p=>p.story?.stage==='flying');
        const offers=crewOffers(this.save).filter(p=>!wing.pilots.some(h=>p.id===h.id));
        const note=!seats?t('Tier II ship required'):!hulls.length?t('No spare ship here'):'';
        return `<section class="crew-desk"><div class="sx-panel crew-head"><div class="sx-panel-head"><h3>${t('YOUR WING')} · ${wing.pilots.filter(p=>p.ship).length}/${seats}</h3>
            <span class="crew-terms">${t('10% each on jobs and bounties')}</span><span class="sx-spacer"></span>${note?`<span class="crew-note">${note}</span>`:''}</div></div>
            ${mail?this.renderCrewLetter(mail):''}
            <div class="crew-grid">${wing.pilots.map((p,i)=>card(p,i,true)).join('')}</div>
            ${wing.pilots.length<seats || !seats?`<h3>${t('HIRE PILOTS')}</h3><div class="crew-grid">${offers.map((p,i)=>card(p,i,false)).join('')}</div>`:''}</section>`;
    }
    talkToPerson(personId) {
        if(personId==='crew' && crewAvailable(this.save)){this.barPanel='crew';this.renderDock();return;}
        const person = this.barPeople().find((entry) => entry.id === personId);
        if (!person) return;
        this.barPanel = 'people';
        this.barPersonId = undefined;
        this.dialogueTopic = 'greeting';
        this.renderDock();
        const regular=regularKey(person.id);
        if(regular){
            const script=regularConversation(this.save,regular,this.dockLocation);
            meetRegular(this.save,regular,script.greeting);
            this.startAdventure(person,script);
            this.adventure.greetingPending=false;
            return;
        }
        if(person.captain){
            this.startAdventure(person,captainConversation(this.save,person.captain));
            this.adventure.greetingPending=false;
            return;
        }
        const chapter=storyConversation(this.save,person.id,this.dockLocation);
        if(chapter){
            this.startAdventure(person,chapter);
            if(this.voice?.available())this.voice.station(Object.values(chapter.nodes).map(node=>({
                person:node.speaker??person.id,text:dialogueText(node.text,getLanguage()),
            })));
            this.adventure.greetingPending=false;
            return;
        }
        if (person.report) {
            const news = {text:marketLine(person.report, 'patron'), deed:person.report, channel:'patron',
                choices:[{label:t('TRADE TIP'), next:'tip'}]};
            const response = this.dialogueResponse(person, 'market');
            const choices = [{label:t('Close'), complete:true}];
            if (response.action) choices.unshift({label:response.actionLabel, action:response.action, destinationId:response.destinationId});
            const tip = {text:response.text, silent:true, choices};
            this.rememberMarketTip(response);
            // Most bars have no permanent tipster. Keep the quote available
            // until the event ends without repeating the pilot's line.
            const start = person.report.heard.patron === undefined ? 'news' : 'tip';
            this.startAdventure(person, {start, nodes:{news, tip}});
            this.adventure.greetingPending = false;
            return;
        }
        const conversation=tutorialConversation(this.save,person.id,this.dockLocation);
        if (conversation==='mara' || conversation==='rin') {
            // Both seats open the same introduction. A completed greeting is a
            // checkpoint, including for older saves that spoke to Rin first.
            const {metMara,metRin}=getTutorialQuest(this.save).flags;
            const family=LOCATIONS.helix.people;
            const rin=family.find(p=>p.id==='rin-vek');
            if (metMara) this.startAdventure(rin,ADVENTURE_DIALOGUES.rin);
            else {
                this.startAdventure(family.find(p=>p.id==='mara-vek'),ADVENTURE_DIALOGUES.mara);
                if (!metRin) this.adventure.introduceRin=rin;
            }
            return;
        }
        this.startAdventure(person, ADVENTURE_DIALOGUES[conversation]);
    }
    localGuildIds(locationId = this.dockLocation) {
        return (LOCATIONS[locationId]?.guilds ?? []).filter((id) => GUILD_NAMES[id]);
    }
    guildRepresentativeId(guildId, locationId = this.dockLocation) {
        return GUILD_REPRESENTATIVE_BY_LOCATION[locationId]?.[guildId];
    }
    guildRepresentative(guildId, locationId = this.dockLocation) {
        const personId = this.guildRepresentativeId(guildId, locationId);
        return this.barPeople(locationId).find((person) => person.id === personId);
    }
    dialogueTopics(person) {
        const topics = [];
        if (tutorialContentUnlocked(this.save) && hasAnyLocationService(this.dockLocation, ['missions', 'race']))
            topics.push({ id: 'work', label: t('WORK') });
        if (person.marketTipster)
            topics.push({ id: 'market', label: t('TRADE TIP') });
        if (passageRumour(this.save, this.dockLocation, person) || barStory(this.save, person, 'rumour'))
            topics.push({id:'rumour', label:t('Heard anything out there?')});
        return topics.slice(0, 4);
    }
    dialogueMission(person) {
        return this.save.activeMissions.find((mission) => mission.origin === this.dockLocation || mission.destination === this.dockLocation);
    }
    barMarketEvent() {
        const event = marketReport(this.save, 'tip');
        if (!event) return;
        if (!tutorialGateOpen(this.save) && LOCATIONS[event.port].systemId !== this.save.player.systemId) return;
        if (planRoute(this.dockLocation, event.port, {discoveredRouteIds:this.save.world.discoveredRouteIds}).ok) return event;
    }
    barTradeRoutes(event = this.barMarketEvent()) {
        const { player } = this.save;
        const local = route => LOCATIONS[route.destinationId].systemId === player.systemId;
        const open = tutorialGateOpen(this.save);
        const routes = currentProfitableRoutes(this.save, this.dockLocation, Number.MAX_SAFE_INTEGER)
            .filter(route => open || local(route));
        const canBuy = route => quoteCommodityTrade(this.save, this.dockLocation, route.commodityId, 'buy', 1).ok;
        const nearby = routes.find(route => local(route) && canBuy(route));
        const affected = event && routes.find(route => route.destinationId === event.port
            && event.goods[route.commodityId] > 0 && canBuy(route));
        // A known shortage takes priority. Keep the starter's local option too.
        return [...new Set([affected, nearby, ...routes.slice(0, 3)].filter(Boolean))].slice(0, 3);
    }
    rememberMarketTip(response) {
        const event = response.marketEvent;
        if (!event) return this.rememberTradeTip(response.route);
        if (event.port === this.dockLocation) return;
        for (const commodityId of Object.keys(event.goods)) {
            const sellPrice = tutorialTradePrice(this.save,event.port,commodityId) ?? liveBid(this.save.world,event.port,commodityId);
            this.rememberTradeTip({destinationId:event.port, commodityId, sellPrice});
        }
    }
    marketTipPrices(event, except) {
        const quotes = [];
        for (const [id, bias] of Object.entries(event.goods)) {
            if (id === except) continue;
            if (bias < 0 && !marketLists(event.port, id)) {
                quotes.push(t(COMMODITIES[id].name) + ' · ' + t('Not stocked here'));
                continue;
            }
            const item = this.save.world.market[event.port][id];
            const price = bias > 0 ? formatCredits(tutorialTradePrice(this.save,event.port,id) ?? liveBid(this.save.world,event.port,id))
                : item.supply > 0 ? formatCredits(item.lastPrice) : t('NOT STOCKED');
            quotes.push([t(bias > 0 ? 'SELL' : 'BUY'), t(COMMODITIES[id].name), price].join(' '));
        }
        return quotes.length ? [LOCATIONS[event.port].name, ...quotes].join(' · ') : '';
    }
    rememberTradeTip(route) {
        if (!route) return;
        const { world } = this.save;
        const intel = world.marketIntel ??= {};
        const port = intel[route.destinationId] ??= {};
        const previous = port[route.commodityId];
        port[route.commodityId] = { price: route.sellPrice, previousPrice: previous?.price ?? null,
            seenAt: world.time, source: 'tip' };
    }
    dialogueResponse(person, topicId) {
        const story = barStory(this.save, person, topicId);
        if (story) return story;
        if (topicId === 'rumour') return {text:passageRumour(this.save, this.dockLocation, person)};
        const memory = this.save.world.npcMemory?.[person.id] ?? { topics: {}, talks: 0 };
        const count = Math.max(0, (memory.topics?.[topicId] ?? 0) - (this.adventure ? 0 : 1));
        const lines = (person.lines || []).map((line) => t(line));
        const activeMission = this.dialogueMission(person);
        if (topicId === 'work') {
            if (activeMission) {
                return {
                    text: t('You\'ve still got {title} to finish.', { title: missionTitle(activeMission) }),
                    action: 'missions',
                    actionLabel: t('OPEN ACTIVE CONTRACT'),
                };
            }
            const offers = this.save.world.offers?.[this.dockLocation] ?? [];
            return {
                text: offers.length
                    ? t('{count} jobs on the board today.', { count: offers.length })
                    : t('Nothing new on the board.'),
                action: 'missions',
                actionLabel: t('OPEN MISSION BOARD'),
            };
        }
        if (topicId === 'market') {
            const event = this.barMarketEvent();
            const routes = this.barTradeRoutes(event);
            const route = event ? routes[0] : routes[count % routes.length];
            // A glut is a pickup, and a shortage need not yield a profit from
            // this dock. Give the actual port quotes without inventing a margin.
            if (event && (route?.destinationId !== event.port || !(event.goods[route.commodityId] > 0)
                || !quoteCommodityTrade(this.save, this.dockLocation, route.commodityId, 'buy', 1).ok)) {
                const tip = {text:this.marketTipPrices(event), marketEvent:event};
                if (event.port !== this.dockLocation)
                    Object.assign(tip, {action:'route', actionLabel:t('SET DESTINATION'), destinationId:event.port});
                return tip;
            }
            if (!route)
                return { text: t('Nothing worth hauling from here, as far as I know.') };
            return {
                text: t('{commodity} is {buyPrice} here. {destination} last paid {sellPrice}; that leaves about {profit} per unit before trouble.', {
                    commodity: t(COMMODITIES[route.commodityId].name),
                    buyPrice: formatCredits(route.buyPrice),
                    destination: LOCATIONS[route.destinationId].name,
                    sellPrice: formatCredits(route.sellPrice),
                    profit: formatCredits(route.profitPerUnit),
                }) + (event && Object.keys(event.goods).length > 1 ? ' ' + this.marketTipPrices(event, route.commodityId) : ''),
                marketEvent:event,
                action: 'route',
                route,
                actionLabel: t('SET DESTINATION'),
                destinationId: route.destinationId,
            };
        }
        if (topicId === 'greeting') {
            const npcMemory = this.save.world.npcMemory ?? {};
            const current = npcMemory[person.id] ?? {};
            const campaignLine = tutorialDialogue({...this.save, world:{...this.save.world, npcMemory:{...npcMemory,
                [person.id]:{...current,topics:{...current.topics,greeting:(current.topics?.greeting ?? 0)+1}}}}}, person.id);
            if (campaignLine)
                return { text: t(campaignLine) };
            if ((memory.topics?.greeting ?? 0) > 1 && activeMission)
                return { text: t('Back already? Your job\'s still open.') };
            return { text: lines[0] ?? t('What do you need?') };
        }
        return { text: lines[0] ?? t('What do you need?') };
    }
    selectDialogueTopic(topicId) {
        const person = this.barPeople().find((entry) => entry.id === this.barPersonId);
        if (!person || !this.dialogueTopics(person).some((topic) => topic.id === topicId))
            return;
        if (topicId === 'market') {
            const marketEvent = this.barMarketEvent();
            const routes = this.barTradeRoutes(marketEvent);
            const count = this.save.world.npcMemory?.[person.id]?.topics?.market ?? 0;
            this.rememberMarketTip({marketEvent, route:routes[count % routes.length]});
        }
        this.actions?.talkToNpc?.(person.id, topicId);
        this.dialogueTopic = topicId;
        this.renderDock();
    }
    handleDialogueAction(action, destinationId) {
        if (action === 'missions') {
            this.barPanel = 'missions';
            this.missionBoardTab = this.save.activeMissions.length ? 'active' : 'available';
            this.missionSelectedId = undefined;
            this.missionDiscardId = undefined;
            this.missionMobileDetail = false;
            this.renderDock();
        }
        else if (action === 'guilds') {
            this.barPanel = 'guilds';
            this.renderDock();
        }
        else if (action === 'route' && LOCATIONS[destinationId]) {
            if (this.actions?.setDestination?.(destinationId))
                this.showToast(t('Course set for {destination}.', { destination: LOCATIONS[destinationId].name }), 'success', 2600);
            this.renderDock();
        }
    }
    // A career that skipped (or never started) the prologue never flew the
    // escort, the delivery or the practice flights those conversations describe.
    // Its copies of them must not promise a Valkyrie that never takes off.
    prologueUnplayed() {
        const quest = getTutorialQuest(this.save);
        return !quest || quest.flags?.skipped === true;
    }
    adventureLabel(de, en) { return getLanguage() === 'de' ? de : en; }
    openStoryTerms(id) {
        const decision=storyDecision(this.save,id);
        if (!decision) return false;
        const person={id:'exploration-signal',name:decision.name,icon:decision.icon};
        const nodes={};
        const choices=decision.options.map(({label,key,followUp})=>{
            if(!followUp)return {label,signJob:id,terms:key};
            nodes[key]={silent:true,text:t(followUp.text),
                choices:Object.entries(followUp.choices).map(([terms,line])=>({label:t(line),signJob:id,terms}))};
            return {label,next:key};
        });
        nodes.terms={silent:true,text:decision.text,choices};
        this.startAdventure(person,{start:'terms',jobHeading:decision.task,nodes});
        this.adventure.greetingPending=false;
        return true;
    }
    startAdventure(person, script, space = false, message = '', voiceSpeaker) {
        if (this.adventure) return;
        if (space) this.storyDismissed = false;
        if (this.save) this.adventureHistory = this.save.world.dialogueHistory ?? [];
        this.adventure = { person, script, space, voiceSpeaker, nodeId: script?.startFor?.(this.save) ?? script?.start, asked: new Set(), transcript: [], history: false,
            noPrologue: this.prologueUnplayed(), greetingPending: !space, pendingTopic: undefined, previousFocus: document.activeElement };
        if (!script) {
            this.dialogueTopic = 'greeting';
            const greeting = space || message ? {text:message} : this.dialogueResponse(person,'greeting');
            this.adventure.nodeId = '@greeting';
            this.adventure.node = { ...greeting, next: space || message || !this.dialogueTopics(person).length ? '@end' : '@topics' };
            const replay = !space && !message && this.dockLocation === 'helix' && (person.id === 'mara-vek' ? 'mara' : person.id === 'rin-vek' ? 'rin' : undefined);
            if (replay) {
                // "Tell me again" only when the pilot actually heard it. An
                // aborted prologue leaves both family flags unset, and asking a
                // stranger to repeat a story they never heard reads as a bug;
                // the same choice becomes how a skipped career hears it at all.
                const heard = Boolean(getTutorialQuest(this.save)?.flags?.[person.id === 'mara-vek' ? 'metMara' : 'metRin']);
                this.adventure.node.choices = [
                    ...(this.dialogueTopics(person).length ? [{label:this.adventureLabel('Ich habe ein paar Fragen.','I have a few questions.'),next:'@topics'}] : []),
                    heard
                        ? {label:this.adventureLabel('Noch einmal: Wie fing das mit der Wanderer an?','Tell me again: how did this start with the Wanderer?'),replay}
                        : {label:this.adventureLabel('Wie fing das mit der Wanderer an?','How did this start with the Wanderer?'),replay},
                ];
            }
        }
        this.root.querySelector('#game-shell')?.classList.add('adventure-open');
        this.renderAdventure();
    }
    openStoryAdventure(name, text, relation, conversationId, faction, portraitIndex, voiceSpeaker) {
        if (this.adventure) {
            this.adventureQueue ??= [];
            this.adventureQueue.push({ name,text,relation,conversationId,faction,portraitIndex,voiceSpeaker });
            return;
        }
        const knownPerson = Object.values(LOCATIONS).flatMap(location => location.people ?? []).find(person => person.name === name)
            ?? { id: conversationId?.startsWith('exploration-')||conversationId?.startsWith('distress-')||name==='Sera'||name==='Lantern'?'exploration-signal':name === 'Rin Vek' ? 'rin-vek' : name==='Paul'?'paul':'', name };
        const person = faction ? { ...knownPerson, portraitFaction: faction, portraitIndex } : knownPerson;
        this.commsLog.push({callsign:name,line:text,relation,story:true,portrait:barPortrait(person.id)??NPC_PORTRAIT_BY_ID[person.id]??this.commsPortrait(name,faction,portraitIndex)});
        if (this.commsLog.length > 40) this.commsLog.shift();
        const script = distressDialogue(conversationId,this.save) ?? explorationDialogue(conversationId,this.save) ?? (conversationId === 'rin-first-flight' ? ADVENTURE_DIALOGUES.flight
            : ADVENTURE_DIALOGUES[conversationId?.replace(/^tutorial-/, '')]);
        this.storyDismissed = false;
        this.startAdventure(person,script,!this.dockLocation,text,voiceSpeaker);
        this.adventure.story = true;
        this.adventure.conversationId = conversationId;
        this.adventure.greetingPending = false;
    }
    adventureNode() {
        const state = this.adventure;
        if (!state.script) return state.node;
        const scripted = state.script.nodes[state.nodeId];
        const variant = state.noPrologue ? scripted.noPrologue
            : scripted.freeStart && getTutorialQuest(this.save)?.flags.freeStart ? scripted.freeStart : undefined;
        const node = variant ? { ...scripted, ...variant } : scripted;
        const choices = (node.returnTo ? state.script.nodes[node.returnTo].choices : node.choices)
            ?.filter(choice => (!choice.requires || state.asked.has(choice.requires)) && (choice.back || !choice.next || !state.asked.has(choice.next)))
            ?.map(choice => state.noPrologue && choice.noPrologueLabel ? { ...choice, label: choice.noPrologueLabel } : choice);
        return choices ? { ...node, choices } : node;
    }
    adventureTopics(render = true) {
        const state = this.adventure;
        const labels = {
            work: ['Hast du Arbeit für mich?', 'Know of any work?'],
            market: ['Womit lässt sich hier Geld verdienen?', 'What trades well around here?'],
        };
        state.node = { text: state.node.text,
            choices: this.dialogueTopics(state.person).filter(topic => !state.asked.has(topic.id)).map(topic => ({topic:topic.id,label:labels[topic.id] ? this.adventureLabel(...labels[topic.id]) : topic.label}))
                .concat({label:this.adventureLabel('Wir sprechen uns später.','I will catch you later.'),complete:true}) };
        if (render) this.renderAdventure();
    }
    recordAdventureTopic() {
        const state = this.adventure;
        if (!state || state.space) return;
        const topic = state.pendingTopic ?? (state.greetingPending ? 'greeting' : undefined);
        if (!topic) return;
        state.pendingTopic = undefined;
        state.greetingPending = false;
        this.actions?.talkToNpc?.(state.person.id,topic);
    }
    advanceAdventure(index) {
        const state = this.adventure;
        if (!state || state.history) return;
        const node = this.adventureNode();
        const choices = node.choices ?? [{label:this.adventureLabel('Weiter','Continue'),next:node.next ?? '@end'}];
        const choice = choices[index];
        if (!choice) return;
        if(state.voice)this.voice?.stop(state.voice);
        if (node.choices) {
            state.transcript.push({speaker:this.adventureLabel('Du','You'),text:dialogueText(choice.label,getLanguage())});
            if (choice.next) state.asked.add(choice.next);
        }
        if(choice.next==='answer' && node.choices && state.script?.jobId==='mara-bell-1'){
            const story=this.save.world.sideStories??={};
            (story.leads??={}).books=true;
        }
        if(choice.signJob){
            this.closeAdventure(false);
            this.actions?.acceptMission(choice.signJob,choice.terms);
            return;
        }
        if (choice.job) {
            this.closeAdventure(false);
            this.missionBoardTab = 'available';
            this.missionKindFilter = 'all';
            this.missionSelectedId = choice.job;
            this.missionMobileDetail = true;
            this.switchToTerminal('bar', 'missions');
            return;
        }
        if (choice.statement && state.script?.correspondence) {
            const sent=answerPatrolLetter(this.save,state.script.correspondence,choice.statement);
            this.closeAdventure();
            if(sent)this.pushEvent(t('Reply sent'),'success');
            return;
        }
        if(choice.regular){
            // The facts have changed, so the rest of the evening follows them.
            const result=chooseRegular(this.save,choice.regular,this.dockLocation);
            if(result.market)this.rememberMarketTip({marketEvent:result.market});
            state.script=regularConversation(this.save,state.script.regular,this.dockLocation,result.result);
            state.nodeId=result.next??choice.next;
            saveGame(this.save);
            this.renderAdventure();
            return;
        }
        if(choice.explorationChoice){
            if(this.actions?.chooseExploration?.(choice.explorationChoice)?.ok)this.closeAdventure();
            return;
        }
        if(choice.distressChoice){
            const previous=this.commsMessage;
            if(this.actions?.chooseDistress?.(choice.distressChoice)?.ok){
                this.closeAdventure();
                // Dismissing the hail must not clear its new radio reply on the next step.
                if(this.commsMessage && this.commsMessage!==previous)this.storyDismissed=false;
            }
            return;
        }
        if(state.script?.patrolInspectionId && choice.next &&
            !this.actions?.continuePatrolInspection?.(state.script.patrolInspectionId,choice.next)){
            this.closeAdventure();
            return;
        }
        if(choice.patrolChoice){
            const result=this.actions?.choosePatrolInspection?.(choice.patrolChoice);
            if(!result?.ok)return;
            this.closeAdventure();
            if(result.reply){
                const {name,portraitFaction,portraitIndex}=state.person;
                this.storyDismissed=false;
                this.showPilotLine(name,result.reply,result.outcome==='cleared'?'neutral':'hostile',5000,false,portraitFaction,portraitIndex);
            }
            return;
        }
        if (choice.tutorialChoice) {
            this.recordAdventureTopic();
            if (this.actions?.chooseTutorial?.(choice.tutorialChoice)?.changed)
                this.closeAdventure();
            return;
        }
        if (choice.replay && ADVENTURE_DIALOGUES[choice.replay]) {
            // A replay never counts as a new encounter or advances objectives.
            state.greetingPending = false;
            state.pendingTopic = undefined;
            state.script = ADVENTURE_DIALOGUES[choice.replay];
            state.nodeId = state.script.start;
        } else if (choice.topic) {
            this.recordAdventureTopic();
            const response = this.dialogueResponse(state.person,choice.topic);
            if (choice.topic === 'market') this.rememberMarketTip(response);
            state.pendingTopic = choice.topic;
            state.asked.add(choice.topic);
            state.nodeId = '@reply-' + choice.topic;
            state.node = {text:response.text,next:'@topics'};
            this.adventureTopics(false);
            if (response.deed) Object.assign(state.node, response);
            if (response.marketEvent) state.node.silent = true;
            if (response.action) state.node.choices.unshift(
                {label:response.actionLabel,action:response.action,destinationId:response.destinationId});
        } else if (choice.action) {
            this.recordAdventureTopic();
            this.closeAdventure();
            this.handleDialogueAction(choice.action,choice.destinationId);
            return;
        } else if (choice.complete || choice.next === '@end') {
            this.recordAdventureTopic();
            if (state.introduceRin) {
                state.person=state.introduceRin;
                state.introduceRin=undefined;
                state.script=ADVENTURE_DIALOGUES.rin;
                state.nodeId=state.script.start;
                state.greetingPending=true;
                state.asked.clear();
                this.renderAdventure();
                return;
            }
            this.closeAdventure(true, true);
            return;
        } else if (choice.next === '@topics') {
            this.recordAdventureTopic();
            this.adventureTopics();
            return;
        } else if (state.script && state.script.nodes[choice.next]) {
            state.nodeId = choice.next;
        } else return;
        this.renderAdventure();
    }
    closeAdventure(refresh = true, completed = false) {
        const state = this.adventure;
        if (!state) return;
        if(state.voice)this.voice?.stop(state.voice);
        if(completed && state.script?.chapterStep)finishStoryScene(this.save,state.script.chapterStep);
        if (state.conversationId)
            this.actions?.finishTutorialBriefing?.(state.conversationId, completed);
        this.adventureHistory ??= [];
        this.adventureHistory.push(...state.transcript);
        this.adventureHistory = this.adventureHistory.slice(-160);
        if (this.save) {
            this.save.world.dialogueHistory = this.adventureHistory;
            saveGame(this.save);
        }
        this.adventure = undefined;
        this.root.querySelector('#adventure-panel')?.classList.add('is-hidden');
        this.root.querySelector('#game-shell')?.classList.remove('adventure-open');
        if (state.space || state.story) this.storyDismissed = true;
        if (refresh && !state.space && this.dockLocation) this.renderDock();
        state.previousFocus?.isConnected && state.previousFocus.focus?.();
        if (refresh && this.adventureQueue?.length) {
            const next = this.adventureQueue.shift();
            // A one-line acknowledgement belongs on the radio once control returns.
            // Keep subsequent decisions and multi-line scenes in the conversation.
            if(state.conversationId?.startsWith('distress-') && !next.conversationId && !this.adventureQueue.length){
                this.showPilotLine(next.name,next.text,next.relation,6500,true,next.faction,next.portraitIndex,next.name,undefined,false,next.voiceSpeaker);
            }else this.openStoryAdventure(next.name,next.text,next.relation,next.conversationId,next.faction,next.portraitIndex,next.voiceSpeaker);
        }
    }
    renderAdventure() {
        const state = this.adventure, panel = this.root.querySelector('#adventure-panel');
        if (!state || !panel) return;
        const node = this.adventureNode();
        const family=node.speaker==='mara'||node.speaker==='rin';
        const person=family ? LOCATIONS.helix.people.find(p=>p.id===node.speaker+'-vek')
            : node.speaker==='paul' ? {id:'paul',name:'Paul'} : state.person;
        const label=node.radio ? node.speaker==='concord-flagship'?t('Flagship'):'Wanderer' : person.name;
        const signalOnly=node.radio || state.person.id==='exploration-signal'&&!state.person.portraitFaction;
        if (panel.dataset) panel.dataset.signalOnly=String(signalOnly);
        const text = dialogueText(node.text,getLanguage());
        const identity = state.nodeId ?? node;
        if (state.lastRendered !== identity && !state.history) {
            const scene=state.script && Object.keys(ADVENTURE_DIALOGUES).find(key=>ADVENTURE_DIALOGUES[key]===state.script);
            const speaker=node.speaker ?? state.voiceSpeaker ?? (state.person.id==='exploration-signal' ? state.person.name : state.person.id || state.person.name);
            const source=scene && state.script.nodes[state.nodeId];
            const actor=({'rin-vek':'rin','mara-vek':'mara'})[speaker]??speaker;
            const id=scene ? [actor,'adventuredialogues',scene,'nodes',state.nodeId,...(state.noPrologue&&source?.noPrologue?.text?['noprologue']:[]),'text'].join('.') : undefined;
            if (node.deed) node.deed.heard[node.channel] = this.save.world.time;
            if(state.lastRendered==='hold' && state.script?.chapterStep===1)this.actions?.recordingEnd?.();
            state.voice=node.silent ? undefined : this.voice?.play(speaker,text,{id,radio:Boolean(state.space||node.radio),story:true});
            state.transcript.push({speaker:label,text});
            state.lastRendered = identity;
        }
        const choices = node.choices ?? [{label:this.adventureLabel('Weiter','Continue'),next:node.next ?? '@end'}];
        // Keep the room behind its regulars. Avoid fetching an unrelated
        // painted bar or changing their face when the encounter seed changes.
        const inspection=!!state.script?.patrolInspectionId;
        // In flight, keep the offer beside the caller so even a long list
        // of terms can't push all the pilot's replies off a phone screen.
        const call=!signalOnly && state.space && choices.some(c=>c.distressChoice || c.explorationChoice);
        const report=inspection||call;
        const history=inspection?'':`<button class="adventure-history" data-ui-command="adventure-history">${state.history ? this.adventureLabel('Zurück zum Gespräch','Back to conversation') : this.adventureLabel('Gespräch nachlesen','Read transcript')}</button>`;
        panel.classList.toggle('flight-report',report);
        panel.classList.toggle('inspection-link',inspection);
        const portrait=signalOnly?'':`<figure class="adventure-portrait">${this.portraitImage(person.id,person.name,person.portraitFaction,person.portraitIndex)}<figcaption>${escapeHtml(label)}${person.relationship ? `<small>${escapeHtml(t(person.relationship))}</small>` : ''}</figcaption></figure>`;
        const facts=node.mission ? `<section class="adventure-mission" aria-label="${inspection ? person.relationship : this.adventureLabel('Auftrag','Mission')}">
                  <p class="adventure-mission-kicker">${escapeHtml(node.mission.kicker)}</p>
                  <h3>${escapeHtml(node.mission.title)}</h3>
                  <dl>${node.mission.rows.map(row=>`<div><dt>${escapeHtml(row.label)}</dt><dd>${escapeHtml(row.value)}</dd></div>`).join('')}</dl>
                </section>` : '';
        panel.classList.toggle('is-regular',!!state.script?.regular);
        const art = !state.space && !state.script?.regular && !state.script?.correspondence ? ACTIVE_DOCK_ART_BY_LOCATION[LOCATIONS[this.dockLocation]?.serviceArt ?? dockArtId(this.dockLocation)]?.bar : undefined;
        panel.style.backgroundImage = art ? `linear-gradient(90deg,rgba(2,8,16,.35),rgba(2,8,16,.90)),url("${art}")` : '';
        panel.classList.remove('is-hidden');
        panel.setAttribute('aria-label',label);
        panel.innerHTML = `
          <header class="adventure-heading"><span>${state.space ? this.adventureLabel('FUNKVERBINDUNG · FLUG PAUSIERT','COMMS LINK · FLIGHT PAUSED') : escapeHtml(state.script?.jobHeading ?? LOCATIONS[this.dockLocation]?.name ?? '')}</span>
            ${call?history:''}<button data-ui-command="adventure-exit">${this.adventureLabel('Gespräch verlassen','Leave conversation')}</button></header>
          <div class="adventure-stage">
            ${report?`<aside class="flight-contact">${portrait}${facts}</aside>`:portrait}
            <section class="adventure-dialogue">
              <h2>${person.icon?keepsake(person.icon,person.visits>=2): ''}${escapeHtml(label)}</h2>
              ${state.history ? `<div class="adventure-transcript" tabindex="0">${[...(this.adventureHistory ?? []),...state.transcript].map(entry=>`<p><b>${escapeHtml(entry.speaker)}</b><br>${escapeHtml(entry.text)}</p>`).join('')}</div>` : `
                ${report?'':facts}
                ${node.cards ? `<div class="adventure-cards">${[[this.adventureLabel('Deine Karten','Your cards'),node.cards.mine],[person.name.split(' ')[0],node.cards.his]].filter(row=>row[1]).map(([name,cards])=>`<div><small>${escapeHtml(name)}</small><span>${cards.map(card=>`<b>${card}</b>`).join('')}</span></div>`).join('')}</div>` : ''}
                <p class="adventure-speech" aria-live="polite">${escapeHtml(text)}</p>
                <nav class="adventure-choices" aria-label="${this.adventureLabel('Deine Antwort','Your reply')}">
                  ${choices.map((choice,index)=>`<button data-ui-command="adventure-choice" data-choice-id="${index}" class="${state.asked.has(choice.topic ?? choice.next) ? 'is-visited' : ''}${choice.primary ? ' is-primary' : ''}${choice.warning ? ' is-warning' : ''}">${escapeHtml(dialogueText(choice.label,getLanguage()))}</button>`).join('')}
                </nav>`}
              ${call?'':history}
            </section>
          </div>`;
        panel.querySelector(state.history ? '.adventure-transcript' : '.adventure-choices button')?.focus({preventScroll:true});
        panel.onkeydown = event => {
            if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); this.closeAdventure(); }
            if (event.key === 'Tab') {
                const focusable = [...panel.querySelectorAll('button,[tabindex="0"]')];
                const first = focusable[0], last = focusable.at(-1);
                if (event.shiftKey && document.activeElement === first) {event.preventDefault();last?.focus();}
                else if (!event.shiftKey && document.activeElement === last) {event.preventDefault();first?.focus();}
            }
        };
    }

    renderBarDialogue(personId) {
        const person = this.barPeople().find((entry) => entry.id === personId);
        if (!person)
            return this.renderBar();
        const response = this.dialogueResponse(person, this.dialogueTopic);
        const memory = this.save.world.npcMemory?.[person.id] ?? { talks: 1 };
        return `
      <div class="bar-dialogue-screen station-scene" aria-label="${t('Conversation with {name}', { name: person.name })}">
        <div class="scene-pointer scene-return-pointer" data-ui-command="bar-scene" role="button" tabindex="0" aria-label="${t('Return to {place}',{place:t(socialVenueKey(LOCATIONS[this.dockLocation]))})}"><i>◀</i><b>${t(socialVenueKey(LOCATIONS[this.dockLocation]))}</b><small>${t('Back to the room')}</small></div>
        <section class="bar-dialogue-card" aria-live="polite">
          ${this.portraitImage(person.id, person.name)}
          <div class="bar-dialogue-copy">
            <span class="eyebrow">${escapeHtml(person.name)} / ${escapeHtml(t(person.affiliation))}</span>
            <h3>${escapeHtml(t(person.role))}</h3>
            <p>“${escapeHtml(response.text)}”</p>
            <small>${t('KNOWN CONTACT')} · ${t('{count} exchanges', { count: memory.talks ?? 1 })}</small>
            <nav class="dialogue-topics" aria-label="${t('Conversation topics')}">
              ${this.dialogueTopics(person).map((topic) => `<button type="button" class="${topic.id === this.dialogueTopic ? 'is-active' : ''}" data-dialogue-topic="${topic.id}">${topic.label}</button>`).join('')}
            </nav>
            ${response.action ? `<button type="button" class="dialogue-action" data-dialogue-action="${response.action}" ${response.destinationId ? `data-destination-id="${response.destinationId}"` : ''}>${response.actionLabel}</button>` : ''}
          </div>
        </section>
      </div>
    `;
    }
    renderMarket() {
        const commodityMarket = hasLocationService(this.dockLocation, 'market');
        const outfitting = dealerOpen(this.save.player, this.dockLocation) && hasLocationService(this.dockLocation, 'outfitting');
        const shipyard = dealerOpen(this.save.player, this.dockLocation) && hasLocationService(this.dockLocation, 'shipyard');
        if (!this.marketPoint) {
            return `
        <div class="market-scene station-scene" aria-label="${t('Market points of interest')}">
          <div class="scene-pointers" aria-label="${t('Market actions')}">
            ${commodityMarket ? `<div class="scene-pointer market-pointer-commodities" data-market-point="commodities" role="button" tabindex="0" aria-label="${t('Open {place}',{place:t(UI_TERMS.trade)})}"><i>▦</i><b>${t(UI_TERMS.trade)}</b><small>${t('Buy and sell cargo')}</small></div>` : ''}
            ${outfitting ? `<div class="scene-pointer market-pointer-equipment" data-market-point="equipment" role="button" tabindex="0" aria-label="${t('Open {place}',{place:t(UI_TERMS.equipment)})}"><i>⚙</i><b>${t(UI_TERMS.equipment)}</b><small>${t('Fit out your ship')}</small></div>` : ''}
            ${shipyard ? `<div class="scene-pointer market-pointer-shipyard" data-market-point="shipyard" role="button" tabindex="0" aria-label="${t('Open {place}',{place:t(UI_TERMS.shipyard)})}"><i>↗</i><b>${t(UI_TERMS.shipyard)}</b><small>${t('Hulls for sale')}</small></div>` : ''}
            ${this.denUnlockedAt(this.dockLocation) ? `<div class="scene-pointer market-pointer-den" data-market-point="den" role="button" tabindex="0" aria-label="${t('Enter the smuggler\'s den')}"><i>☣</i><b>${t('SMUGGLER\'S DEN')}</b><small>${t('Black-market prices')}</small></div>` : ''}
          </div>
        </div>
      `;
        }
        return `
      <div class="market-screen market-menu-screen">
        <div id="market-point-content"></div>
      </div>
    `;
    }
    openMarketPoint(point) {
        const allowed = point === 'commodities' ? hasLocationService(this.dockLocation, 'market')
            : point === 'equipment' ? dealerOpen(this.save.player, this.dockLocation) && hasLocationService(this.dockLocation, 'outfitting')
                : point === 'shipyard' ? dealerOpen(this.save.player, this.dockLocation) && hasLocationService(this.dockLocation, 'shipyard')
                    : point === 'den' ? this.denUnlockedAt(this.dockLocation)
                        : false;
        if (!allowed)
            return;
        this.marketPoint = point;
        this.dockTab = 'market';
        this.dockTerminal = 'market';
        if (point === 'commodities') {
            const firstCarried = commodityIds.find((id) => (this.save.player.cargo[id] ?? 0) > 0);
            if (firstCarried)
                this.marketCommodityId = firstCarried;
            else if (!COMMODITIES[this.marketCommodityId])
                this.marketCommodityId = commodityIds[0];
        }
        if (point === 'den') {
            const restrictedIds = commodityIds.filter((id) => !COMMODITIES[id].legal);
            this.marketCommodityId = restrictedIds.find((id) => (this.save.player.cargo[id] ?? 0) > 0) ?? restrictedIds[0] ?? commodityIds[0];
        }
        this.freightSide = this.save.player.cargo[this.marketCommodityId] > 0 ? 'sell' : 'buy';
        this.freightOrder = undefined;
        this.marketQuantity = 1;
        // The fitting stage lives on the UI object, so a pilot who left the
        // dealer on an item's detail page used to land straight back on it
        // instead of the fitting overview. Entering always starts at the top;
        // the guns/systems choice is a preference and survives.
        if (point === 'equipment') {
            this.fitShip=this.save.player.shipId;
            this.inspectingFit=false;
            this.fittingReceipt=undefined;
            this.fittingBay = true;
            this.inventoryTab=undefined;
            this.inventoryCategory=this.inventoryFreight=undefined;
            this.inventoryItemId = undefined;
            // Show the lesson's slot without choosing or installing a part for the pilot.
            const lesson = tutorialCampaignSummary(this.save);
            const step = lesson?.active && lesson.stepId;
            this.inventoryMountId = step === 'fit-upgrade'
                ? equipmentInstallMount(this.save.player, OUTFIT_ITEMS['sustained-reactor'])?.mount.id
                : step === 'fit-pdc' ? inventoryMounts(this.fitShip).find(slot => slot.key === 'droneBays')?.mount.id : undefined;
            this.inventoryFitExplicit = false;
            this.inventoryNotice = undefined;
            this.outfittingItemId = undefined;
            this.outfittingMountId = undefined;
            this.outfittingStage = 'overview';
            this.outfittingNotice = undefined;
        }
        this.renderDock();
    }
    selectMarketCommodity(commodityId) {
        if (!COMMODITIES[commodityId])
            return;
        if (this.marketPoint === 'den' && COMMODITIES[commodityId].legal)
            return;
        this.marketCommodityId = commodityId;
        this.freightOrder = undefined;
        this.marketQuantity = 1;
        this.renderMarketPoint(this.marketPoint || 'commodities');
    }
    setMarketQuantity(command) {
        if (command === 'buy' || command === 'sell') {
            this.freightSide = command;
            this.freightOrder = undefined;
            this.renderMarketPoint(this.marketPoint);
            return;
        }
        const slider=this.root.querySelector('[data-freight-range]');
        if(slider){
            const value=command==='max'||command==='all'?+slider.max:(this.freightOrder??slider.valueAsNumber)+(command==='plus'?1:-1);
            this.updateFreightOrder(slider,value);
            return;
        }
        const current = Math.max(1, Math.floor(this.marketQuantity || 1));
        if (command === 'minus')
            this.marketQuantity = Math.max(1, current - 1);
        else if (command === 'plus')
            this.marketQuantity = Math.min(999, current + 1);
        else if (command === 'one')
            this.marketQuantity = 1;
        else if (command === 'five')
            this.marketQuantity = 5;
        else if (command === 'ten')
            this.marketQuantity = 10;
        else if (String(command).startsWith('set:'))
            this.marketQuantity = Math.max(1, Math.min(999, Math.floor(Number(String(command).slice(4)) || 1)));
        this.renderMarketPoint(this.marketPoint || 'commodities');
    }
    commodityArt(commodity, size = 'thumb') {
        return `<figure class="commodity-art commodity-art-${size}" style="--commodity-accent:${commodity.accent}" aria-hidden="true">${commodityIcon(commodity)}</figure>`;
    }
    marketCondition(item) {
        const spread = item.supply - item.demand;
        if (spread >= 16)
            return { label: t('SURPLUS'), className: 'surplus' };
        if (spread <= -16)
            return { label: t('SHORTAGE'), className: 'shortage' };
        return { label: t('BALANCED'), className: 'balanced' };
    }
    marketPriceBand(price, commodity) {
        if (price < commodity.basePrice * 0.9)
            return { label: t('LOW'), className: 'low' };
        if (price > commodity.basePrice * 1.15)
            return { label: t('HIGH'), className: 'high' };
        return { label: t('NOMINAL'), className: 'nominal' };
    }
    marketIntelEntry(locationId, commodityId) {
        const location = this.save.world.marketIntel?.[locationId];
        return location?.[commodityId] ?? location?.prices?.[commodityId];
    }
    marketTrend(price, intel) {
        const previous = intel?.previousPrice;
        if (!Number.isFinite(previous) || previous === price)
            return { label: t('STEADY'), symbol: '—', className: 'steady' };
        return price > previous
            ? { label: t('RISING'), symbol: '▲', className: 'rising' }
            : { label: t('FALLING'), symbol: '▼', className: 'falling' };
    }
    marketAge(seenAt) {
        if (!Number.isFinite(seenAt))
            return t('UNKNOWN AGE');
        const age = Math.max(0, this.save.world.time - seenAt);
        return age < 10 ? t('JUST NOW') : t('{time} AGO', { time: formatDuration(age) });
    }
    tradeFailureLabel(reason) {
        if (reason === 'unlisted') return t('Not stocked here');
        if (reason === 'stock' || reason === 'out-of-stock')
            return t('Market stock exhausted.');
        if (reason === 'credits' || reason === 'insufficient-credits')
            return t('Insufficient credits.');
        if (reason === 'capacity' || reason === 'insufficient-capacity')
            return t('Cargo hold has insufficient free mass.');
        if (reason === 'cargo' || reason === 'owned' || reason === 'no-cargo')
            return t('No matching cargo in the hold.');
        return t('Trade unavailable.');
    }
    renderMarketIntel(commodityId, price) {
        const { world } = this.save;
        const routes = knownMarketQuotes(world, commodityId, this.dockLocation).map(quote => {
            const port = LOCATIONS[quote.locationId];
            const plan = planRoute(this.dockLocation, port.id, { discoveredRouteIds: world.discoveredRouteIds });
            const hops = plan.ok ? plan.hopCount : Infinity;
            const distance = !plan.ok ? t('Route unknown') : hops ? this.jumpCountLabel(hops) : t('LOCAL');
            return { ...quote, port, hops, distance, margin: quote.price - price };
        });
        routes.sort((a, b) => b.margin - a.margin || a.hops - b.hops || (b.seenAt ?? -Infinity) - (a.seenAt ?? -Infinity));
        const best = marketLists(this.dockLocation, commodityId) && this.save.world.market[this.dockLocation][commodityId].supply > 0 && routes.find(route => route.margin > 0 && Number.isFinite(route.hops));
        const courseKey = route => `<button type="button" class="sx-btn sx-btn-secondary" data-mission-course="${escapeHtml(route.port.id)}" ${Number.isFinite(route.hops) ? '' : 'disabled'}>${t('SET COURSE')}</button>`;
        const bestBanner = best ? `<div class="best-known-route"><span>${t('BEST KNOWN ROUTE')}</span>
            <b><strong>${escapeHtml(best.port.name)}</strong> · ${best.distance} · +${formatCredits(best.margin)}/${t('UNIT')}</b>
            <small>${t('Estimate from your last observed destination price.')}</small>${courseKey(best)}</div>` : '';
        const rows = routes.slice(0, 4).map(route => {
            const { port, margin } = route;
            return `<li class="${margin > 0 ? 'profitable' : margin < 0 ? 'loss' : ''} ${route === best ? 'is-best' : ''}">
              <span><b>${escapeHtml(port.name)}</b><small>${escapeHtml(SYSTEMS[port.systemId].name)} · ${route.distance}</small><small>${this.marketAge(route.seenAt)}</small></span>
              <strong class="sx-price">${formatCredits(route.price)}</strong><em>${margin > 0 ? '+' : margin < 0 ? '−' : ''}${formatCredits(Math.abs(margin))}/${t('UNIT')}</em>
              ${margin > 0 ? courseKey(route) : ''}</li>`;
        }).join('');
        return `<div class="route-intelligence"><span class="sx-label">${t('Market intel')}</span>${bestBanner}
            <ol>${rows || `<li class="market-intel-empty">${t('Visit another port to record a comparison price.')}</li>`}</ol></div>`;
    }
    // The trade direction is independent of the quantity. During a drag
    // update only the quote and gauge, keeping pointer capture on the range.
    updateFreightOrder(slider,value) {
        slider.value=Math.max(1,value);
        const n=slider.valueAsNumber, ticket=slider.closest('.freight-order');
        this.freightOrder=n;
        ticket.querySelector('.freight-result').innerHTML=this.freightResult(n,slider.dataset.freightRange);
        ticket.querySelector('output').textContent=n;
        ticket.querySelector('[data-market-qty="minus"]').disabled=n<=1;
        ticket.querySelector('[data-market-qty="plus"]').disabled=n>=Number(slider.max);
        slider.style.setProperty('--quantity',100*n/Number(slider.max)+'%');
    }
    freightResult(n,kind) {
        const id=this.marketCommodityId, sell=kind.endsWith('sell');
        const q=quoteCommodityTrade(this.save,this.dockLocation,id,kind,n||1);
        const player=this.save.player, mass=cargoMass(player), capacity=cargoCapacity(player);
        const after=n&&q.ok?q.postCargoMass:mass;
        const scale=m=>Math.min(100,m*100/Math.max(1,capacity))+'%';
        const label=!q.ok?this.tradeFailureLabel(q.reason):n?t(sell?'SELL':'BUY')+' '+n+' · '+formatCredits(q.total):t('Select quantity');
        return `<div class="freight-after"><div>${t('Cargo')} <b>${Number(after.toFixed(2))} / ${capacity}</b></div>
          <i class="hold-meter" style="--kept:${scale(Math.min(mass,after))};--changed:${scale(Math.max(mass,after))}"></i>
          <div>${t('Balance after')} <b>${formatCredits(n&&q.ok?q.postCredits:player.credits)}</b></div></div>
          <button type="button" class="sx-btn sx-btn-primary" data-trade="${kind}:${id}:${n}" ${n&&q.ok?'':'disabled'}>${escapeHtml(label)}</button>`;
    }
    renderFreightOrder(limit,kind) {
        const sell=kind.endsWith('sell');
        const n=Math.min(limit,this.freightOrder??(sell?limit:1));
        return `<div class="freight-order">
          <div class="freight-quantity">
            <button type="button" data-market-qty="minus" aria-label="${t('Decrease quantity')}" ${n<=1?'disabled':''}>−</button>
            <output aria-live="polite">${n}</output>
            <button type="button" data-market-qty="plus" aria-label="${t('Increase quantity')}" ${n>=limit?'disabled':''}>+</button>
            <button type="button" data-market-qty="${sell?'all':'max'}" ${limit?'':'disabled'}>${t(sell?'ALL':'MAX')}</button>
            <input type="range" min="1" max="${Math.max(1,limit)}" step="1" value="${n||1}" data-freight-range="${kind}"
              style="--quantity:${100*n/Math.max(limit,1)}%" aria-label="${t('QUANTITY')}" ${limit<=1?'disabled':''}>
          </div>
          <div class="freight-result">${this.freightResult(n,kind)}</div>
        </div>`;
    }
    renderCommodityExchange(den = false) {
        const market = this.save.world.market[this.dockLocation];
        const player = this.save.player;
        const listed = id => marketLists(this.dockLocation, id);
        const ids = commodityIds.filter(id => den ? !COMMODITIES[id].legal : listed(id) || player.cargo[id] > 0);
        if (!ids.includes(this.marketCommodityId))
            this.marketCommodityId = ids[0];
        const commodityId = this.marketCommodityId;
        const commodity = COMMODITIES[commodityId];
        const item = market[commodityId];
        const sellOnly = !listed(commodityId);
        const owned = player.cargo[commodityId] ?? 0;
        const marketPriceFor = (id) => !listed(id) ? liveBid(this.save.world, this.dockLocation, id)
            : den ? denPrice(this.dockLocation, id, market[id], this.save.world.seed, this.save.world.economyClock, this.save.world) ?? 0 : tutorialTradePrice(this.save,this.dockLocation,id) ?? market[id].lastPrice;
        const price = marketPriceFor(commodityId);
        const quantity = Math.max(1, Math.min(999, Math.floor(this.marketQuantity || 1)));
        const buyKind = den ? 'den-buy' : 'buy', sellKind = den ? 'den-sell' : 'sell';
        const buyQuote = quoteCommodityTrade(this.save, this.dockLocation, commodityId, buyKind, quantity);
        const sellQuote = quoteCommodityTrade(this.save, this.dockLocation, commodityId, sellKind, quantity);
        const maxBuy = quoteCommodityTrade(this.save, this.dockLocation, commodityId, buyKind, 999);
        const sellAll = quoteCommodityTrade(this.save, this.dockLocation, commodityId, sellKind, 999);
        const condition = this.marketCondition(item);
        // The voiced lessons refer to four named keys. Free trade uses two explicit modes.
        const guided=tutorialCampaignSummary(this.save)?.active;
        const selling=!guided && (this.freightSide??(owned?'sell':'buy'))==='sell';
        const firstPrice = selling && sellAll.ok ? sellAll.unitPrice : price;
        const band = this.marketPriceBand(firstPrice, commodity);
        const intel = this.marketIntelEntry(this.dockLocation, commodityId);
        const trend = this.marketTrend(price, intel);
        const bandTag = (entry, value) => value < entry.basePrice * 0.9 ? `<em class="sx-tag is-down">▼ ${t('LOW')}</em>` : value > entry.basePrice * 1.15 ? `<em class="sx-tag is-up">▲ ${t('HIGH')}</em>` : '';
        // Outside lessons keep goods in their chart order, including after a trade.
        const catalogIds = guided ? [...ids].sort((a,b)=>Number((player.cargo[b]??0)>0)-Number((player.cargo[a]??0)>0)) : ids;
        const sideKey=side=>`<button data-market-qty="${side}" aria-pressed="${(side==='sell')===selling}">${uiIcon(side==='buy'?'trade':'credits',19)}${t(side==='buy'?'Buy':'Sell')}</button>`;
        const sides=guided?'':`<nav class="freight-mode" aria-label="${t('Trade')}">${sideKey('buy')}${sideKey('sell')}</nav>`;
        const catalog = catalogIds.map((id) => {
            const entry = COMMODITIES[id], entryOwned = player.cargo[id] ?? 0;
            const entryPrice = selling && entryOwned ? quoteCommodityTrade(this.save,this.dockLocation,id,sellKind,1).unitPrice : marketPriceFor(id);
            return `<button type="button" class="commodity-card sx-row ${id === commodityId ? 'selected' : ''} ${entryOwned > 0 ? 'has-cargo' : ''} ${entry.legal ? '' : 'restricted'}" data-commodity-id="${id}" role="option" aria-selected="${id === commodityId}" style="--accent:${entry.accent}">
              <span class="commodity-art sx-row-icon" aria-hidden="true"><img src="./art/dock/${id}-small.webp" width="80" height="59" alt="">${entryOwned > 0 ? `<em class="commodity-hold-badge" title="${t('HOLD')} ${entryOwned}">${entryOwned}</em>` : ''}</span>
              <span class="commodity-card-copy sx-row-main"><b>${escapeHtml(t(entry.name))}</b><small>${escapeHtml(t(listed(id) ? entry.category : 'Sell only'))}</small></span>
              <span class="commodity-card-price sx-row-side"><b class="sx-price">${formatCredits(entryPrice)}</b>${den ? '' : bandTag(entry, entryPrice)}</span>
            </button>`;
        }).join('');
        const mass = cargoMass(player), capacity = cargoCapacity(player), adding = sellOnly ? sellQuote.massDelta : buyQuote.massDelta;
        const pct = (value) => Math.max(0, Math.min(100, value / Math.max(1, capacity) * 100)).toFixed(1);
        const maxOrder = sellOnly ? sellAll.quantity : maxBuy.quantity;
        const sliderMax = Math.max(1, maxOrder, owned, quantity);
        // What "Sell cargo" would pay right now for everything this counter buys.
        const carried = ids.filter(id => player.cargo[id] > 0 && COMMODITIES[id].legal !== den);
        const cargoValue = (guided || (selling && carried.length>1)) ? carried.reduce((sum, id) => sum + (quoteCommodityTrade(this.save, this.dockLocation, id, sellKind, player.cargo[id]).total || 0), 0) : 0;
        return `
        <div class="market-layout commodity-exchange sx-trade ${guided?'guided':selling?'freight selling':'freight buying'} ${den ? 'is-den' : ''}">
          <section class="sx-panel commodity-panel">
            <header class="sx-panel-head"><h3>${den ? t("SMUGGLER'S DEN") : t('Commodities')}</h3><span class="sx-spacer"></span>${cargoValue > 0 ? `<button type="button" class="trade-sell-cargo sx-btn sx-btn-secondary" data-ui-command="sell-cargo" data-den="${den}" aria-label="${escapeHtml(t('Sell all cargo for {credits}', { credits: formatCredits(cargoValue) }))}"><span>${t(guided?'Sell cargo':'Empty hold')}</span><small>${formatCredits(cargoValue)}</small></button>` : `<span class="sx-count">${ids.length}</span>`}${renderJunkKey(player)}</header>
            <div class="sx-scroll"><div class="commodity-catalog sx-list" role="listbox" aria-label="${t('Commodities')}">${catalog}</div></div>
          </section>
          <div class="sx-detail trade-detail">
            ${sides}
            <section class="sx-panel trade-overview ${commodity.legal ? '' : 'restricted'}" style="--accent:${commodity.accent}">
              <div class="trade-ticket-hero">
                <figure class="sx-art trade-hero-art" aria-hidden="true"><img src="./art/dock/${commodityId}.webp" width="376" height="276" alt=""></figure>
                <div class="trade-hero-copy"><span class="sx-label">${escapeHtml(t(commodity.category))} · ${escapeHtml(t(commodity.packaging))}</span><h3 class="${commodity.legal ? '' : 'is-illegal'}">${escapeHtml(t(commodity.name))}</h3>
                  ${guided?'':`<div class="lot-quote"><b>${formatCredits(firstPrice)}</b> ${t('First unit')} ${bandTag(commodity,firstPrice)}</div>
                  <span class="lot-hold">${t('In hold')} <b>${owned}</b>${sellOnly?' · '+t('Not stocked here'):''}</span>`}
                  <p class="sx-copy">${escapeHtml(t(commodity.description))}</p><blockquote>${escapeHtml(t(commodity.flavor))}</blockquote></div>
              </div>
              <dl class="trade-market-readout sx-stats">
                <div><dt>${t('PRICE')}</dt><dd class="sx-big">${formatCredits(firstPrice)}</dd><small class="sx-tag price-${band.className} ${band.className === 'low' ? 'is-down' : band.className === 'high' ? 'is-up' : 'is-flat'}">${band.className === 'low' ? '▼' : band.className === 'high' ? '▲' : '■'} ${band.label}</small></div>
                <div><dt>${t('MARKET')}</dt>${sellOnly ? `<dd>${t('Sell only')}</dd>` : `<dd>${condition.label}</dd><i class="sx-dual" aria-hidden="true"><i style="--v:${Math.min(100, item.supply)}%"></i><i style="--v:${Math.min(100, item.demand)}%"></i></i><small>${item.supply} ${t('SUPPLY')} · ${item.demand} ${t('DEMAND')}</small>`}</div>
                <div><dt>${t('DIRECTION')}</dt><dd class="price-${trend.className}">${trend.symbol} ${trend.label}</dd><small>${intel?.previousPrice ? t('SINCE LAST VISIT') : t('FIRST RECORDED QUOTE')}</small></div>
                <div><dt>${t('YOUR HOLD')}</dt><dd>${owned} ${t('UNITS')}</dd><small>${(owned * commodity.mass).toFixed(1)} ${t('MASS')}</small></div>
              </dl>
              ${den ? `<p class="den-footnote sx-hint is-warn">${uiIcon('info', 16)}<span>${t('Untraceable cargo. The den pays off-manifest and never writes the transaction to a licensed manifest.')}</span></p>` : this.renderMarketIntel(commodityId, price)}
            </section>
            <section class="sx-panel trade-ticket ${commodity.legal ? '' : 'restricted'}">
              <header class="sx-panel-head"><h3>${t('Trade')}</h3></header>
              ${!guided?this.renderFreightOrder(selling?sellAll.quantity:maxBuy.quantity,selling?sellKind:buyKind):`<div class="trade-ticket-body">
                <span class="sx-label trade-quantity-label">${t('QUANTITY')}</span>
                <div class="trade-quantity"><button type="button" data-market-qty="minus" aria-label="${t('Decrease quantity')}">−</button><output aria-live="polite">${quantity}</output><button type="button" data-market-qty="plus" aria-label="${t('Increase quantity')}">+</button></div>
                <input class="trade-range" type="range" min="1" max="${sliderMax}" value="${Math.min(quantity, sliderMax)}" data-market-qty-range aria-label="${t('QUANTITY')}">
                <div class="trade-presets"><button type="button" data-market-qty="one" aria-pressed="${quantity === 1}">1</button><button type="button" data-market-qty="five" aria-pressed="${quantity === 5}">5</button><button type="button" data-market-qty="ten" aria-pressed="${quantity === 10}">10</button><button type="button" data-market-qty="set:${Math.max(1, maxOrder)}" ${maxOrder > 0 ? '' : 'disabled'}>${t('MAX')}</button></div>
                <div class="trade-summary">
                  <div><span>${t('First unit')}</span><b>${formatCredits(price)}</b></div>
                  <div class="is-total"><span>${sellOnly ? t('Sale total') : t('Purchase total')}</span><b>${formatCredits(sellOnly ? sellQuote.total : buyQuote.total)}</b></div>
                  <div><span>${t('Cargo')}</span><b>${mass.toFixed(1)} → ${(mass + adding).toFixed(1)} / ${capacity}</b></div>
                  <i class="sx-bar trade-capacity" aria-hidden="true"><i style="width:${pct(sellOnly ? mass + adding : mass)}%"></i><i class="${mass + adding > capacity + 1e-6 ? 'is-out' : ''}" style="--from:${pct(mass)}%;width:${Math.min(100 - Number(pct(mass)), Number(pct(adding))).toFixed(1)}%"></i></i>
                </div>
                <div class="trade-actions-ticket${sellOnly ? ' sell-only' : ''}">
                  ${sellOnly ? `<span class="sx-hint">${t('Not stocked here')}</span>` : ''}
                  <button type="button" class="trade-buy sx-btn sx-btn-primary" data-trade="${buyKind}:${commodityId}:${quantity}" ${buyQuote.quantity > 0 ? '' : 'disabled'}><span>${t('BUY')} ${buyQuote.quantity || quantity}</span><small>${buyQuote.quantity > 0 ? formatCredits(buyQuote.total) : escapeHtml(this.tradeFailureLabel(buyQuote.reason))}</small></button>
                  <button type="button" class="trade-sell sx-btn sx-btn-secondary" data-trade="${sellKind}:${commodityId}:${quantity}" ${sellQuote.quantity > 0 ? '' : 'disabled'}><span>${t('SELL')} ${sellQuote.quantity || quantity}</span><small>${sellQuote.quantity > 0 ? formatCredits(sellQuote.total) : escapeHtml(this.tradeFailureLabel(sellQuote.reason))}</small></button>
                  <button type="button" class="trade-buy-max sx-btn sx-btn-ghost" data-trade="${buyKind}:${commodityId}:999" ${maxBuy.quantity > 0 ? '' : 'disabled'}><span>${t('BUY MAX')} · ${maxBuy.quantity}</span>${maxBuy.quantity > 0 ? `<small>${formatCredits(maxBuy.total)}</small>` : ''}</button>
                  <button type="button" class="trade-sell-all sx-btn sx-btn-ghost" data-trade="${sellKind}:${commodityId}:999" ${sellAll.quantity > 0 ? '' : 'disabled'}><span>${t('SELL ALL')} · ${sellAll.quantity}</span>${sellAll.quantity > 0 ? `<small>${formatCredits(sellAll.total)}</small>` : ''}</button>
                </div>
              </div>`}
            </section>
          </div>
        </div>`;
    }
    renderMarketPoint(point) {
        const content = this.root.querySelector('#market-point-content');
        const marketScreen = this.root.querySelector('.market-screen');
        if (!content || !marketScreen || !this.save || !this.dockLocation)
            return;
        const changedPoint = this.marketPoint !== point;
        // Redraws of the same point (a selection, a trade, a quantity) keep
        // every scrolling pane where it was.
        const scrolls = !changedPoint && [...content.querySelectorAll('.sx-scroll, .inventory-detail-scroll, .trade-overview')].map((element) => element.scrollTop);
        this.marketPoint = point;
        if (point !== 'shipyard')
            this.shipDetailId = undefined;
        this.disposeShipPreviews(false, point==='equipment');
        if (point === 'equipment') {
            content.innerHTML = this.renderOutfitting();
            if (content.querySelector('[data-hangar]')) this.mountShipPreviews();
            else this.disposeShipPreviews();
        }
        else if (point === 'shipyard') {
            content.innerHTML = this.renderShipyard();
            const strip=content.querySelector('.ship-stock-list'), selected=strip?.querySelector('.is-selected');
            if(selected)strip.scrollLeft=selected.offsetLeft-(strip.clientWidth-selected.offsetWidth)/2;
            this.mountShipPreviews();
        }
        else
            content.innerHTML = this.renderCommodityExchange(point === 'den');
        if (changedPoint)
            this.markEntering(content);
        if (!changedPoint)
            content.querySelectorAll('.sx-scroll, .inventory-detail-scroll, .trade-overview').forEach((element, index) => { if (scrolls[index]) element.scrollTop = scrolls[index]; });
        if (changedPoint) {
            marketScreen.scrollTop = 0;
            content.scrollTop = 0;
            const dockContent = marketScreen.closest('.dock-content');
            if (dockContent)
                dockContent.scrollTop = 0;
        }
    }
    missionBadge(mission) {
        if (mission.membersOnly) return guildWork(mission.guild).toUpperCase();
        if (mission.sample) return t('Assay order').toUpperCase();
        if (mission.alternative) return t('Full seam').toUpperCase();
        if (mission.factionPatrol) return t('PATROL');
        if (BAR_MESSAGES.has(mission.id)) return mission.issuer;
        return mission.authored ? t('STORY CONTRACT') : mission.kind === 'mining' ? t('Mining').toUpperCase() : mission.kind === 'bounty' ? t('WARRANT') : mission.kind === 'transport' ? t('EXPRESS') : mission.kind === 'smuggle' ? t('DARK RUN') : t(mission.kind.toUpperCase());
    }
    deadlineLabel(mission) {
        if (mission.authored && mission.status === 'offered' && Number.isFinite(Number(mission.deadlineSeconds)))
            return t('{time} AFTER ACCEPTANCE', { time: formatDuration(mission.deadlineSeconds) });
        return Number.isFinite(mission.deadline) ? formatDuration(mission.deadline - this.save.world.time) : t('NO DEADLINE');
    }
    missionTargetId(mission) {
        return missionTargetId(this.save, mission);
    }
    missionRequiredMass(mission) {
        if (!['delivery', 'transport', 'smuggle'].includes(mission.kind))
            return 0;
        const units = Number(mission.quantity) || 0;
        const massPerUnit = 1;
        return units * massPerUnit;
    }
    missionRisk(mission) {
        if (mission.kind === 'smuggle')
            return { label: t('ILLEGAL'), tone: 'illegal' };
        // Keep the issuer's assessment of the job itself, updating only
        // the route or target area's contribution since posting.
        let danger = Number(mission.danger) || 0;
        if (mission.plan) danger = [0, 1, 1.65, 2.5][warrantRisk(mission)];
        else if (!mission.warrantDestination && (mission.nest || mission.rival || mission.postedDanger != null)) {
            const zone = LOCATIONS[mission.targetZone];
            const current = zone ? liveRegion(this.save.world, zone.systemId, zone.id).danger
                : contractRegionDanger(mission.origin, mission.destination, this.save.world);
            if (mission.nest) danger = 2 + current;
            else if (mission.rival) danger = current;
            else danger += (current - mission.postedDanger) * 1.6;
        }
        if (danger >= 2.5)
            return { label: t('EXTREME'), tone: 'extreme' };
        if (danger >= 1.65)
            return { label: t('HIGH'), tone: 'high' };
        if (danger >= 1)
            return { label: t('GUARDED'), tone: 'guarded' };
        return { label: t('ROUTINE'), tone: 'routine' };
    }
    missionRoute(mission) {
        const targetId = this.missionTargetId(mission);
        const target = LOCATIONS[targetId];
        if (!target)
            return { targetId, originId: mission.origin ?? this.dockLocation, targetName: t('Unknown destination'), hops: 0, distance: 0 };
        const raceCourseId = mission.kind === 'race' ? mission.courseId ?? mission.id?.replace(/^race-/, '') : undefined;
        const active = mission.status === 'active'
            || (raceCourseId && this.save.world.raceRecords?.[raceCourseId]?.active === true);
        const originId = active ? this.dockLocation : (mission.origin ?? this.dockLocation);
        const originSystemId = LOCATIONS[originId]?.systemId ?? this.save.player.systemId;
        const plan = planRoute({ systemId: originSystemId }, targetId, { discoveredRouteIds: this.save?.world.discoveredRouteIds });
        const hops = plan?.ok ? plan.hopCount : 0;
        return {
            targetId,
            originId,
            targetName: signalDetails(this.save, target)?.name ?? target.name,
            systemName: SYSTEMS[target.systemId]?.name ?? t('Unknown destination'),
            hops,
            distance: routeDistanceBetween(originId, targetId) * ROUTE_DISTANCE_SCALE,
        };
    }
    jumpCountLabel(count, uppercase = false) {
        if (count === 1)
            return t(uppercase ? '1 JUMP' : '1 jump');
        return t(uppercase ? '{count} JUMPS' : '{count} jumps', { count });
    }
    missionProgress(mission) {
        if (mission.plan) {
            if (mission.factionPatrol && mission.laneFrom) return t('Drive off all raiders.');
            if (mission.factionPatrol || mission.nest) return t('Drive off all raiders at {site}.', {site:LOCATIONS[mission.targetZone].name});
            return t('Defeat {name}.', {name:mission.targetName});
        }
        if (mission.nest) return missionTitle(mission);
        if (mission.kind === 'chart') {
            const sites = sitesByRoute.get(mission.routeId);
            return t('Fix {done}/{total}', {done:sites.filter(site => this.save.world.scannedNodes.includes(site.id)).length, total:sites.length});
        }
        if (mission.kind === 'survey' || mission.kind === 'patrol') return missionTitle(mission);
        if (mission.kind === 'mining')
            return t('{done}/{total} units mined', { done: Math.min(mission.quantity, mission.mined ?? 0), total: mission.quantity });
        if (mission.kind === 'salvage')
            return t('{done}/{total} units recovered', { done: Math.min(mission.quantity, mission.salvaged ?? 0), total: mission.quantity });
        if (mission.fieldEntrance)
            return t('Intercept {name} at the edge of {site}.', {name: mission.targetName, site: LOCATIONS[mission.targetZone].name});
        if (mission.kind === 'bounty')
            return t('Locate and identify {target}', { target: mission.targetName ?? t('the warrant target') });
        if (mission.kind === 'race') {
            const courseId = mission.courseId ?? mission.id?.replace(/^race-/, '');
            const entryFiled = mission.active || this.save.world.raceRecords?.[courseId]?.active === true;
            return entryFiled ? t('Entry filed · launch for the start gate') : t('Course entry available');
        }
        if (mission.kind === 'smuggle')
            return t('Sealed dark cargo aboard · avoid identification');
        if (mission.authored && mission.cargoLabel)
            return t(mission.cargoLabel);
        if (mission.kind === 'transport')
            return t('Priority passenger package aboard');
        return t('Sealed cargo aboard');
    }
    missionEligibility(mission) {
        const issues = [];
        if (mission.membersOnly && !this.save.player.guildMembers[mission.guild])
            issues.push(t('This contract is reserved for guild members.'));
        if (mission.locked)
            issues.push(t(mission.unlockLabel ?? 'Course requirements not met.'));
        if (mission.active || this.save.activeMissions.some((entry) => entry.id === mission.id))
            issues.push(t('This contract is already active.'));
        if (!mission.active && this.save.activeMissions.length >= 6)
            issues.push(t('Active-contract limit reached.'));
        if (!mission.active && this.save.player.credits < (mission.deposit ?? 0))
            issues.push(t('You need {credits} for the bond.', { credits: formatCredits(mission.deposit) }));
        const requiredMass = this.missionRequiredMass(mission);
        const freeMass = cargoFree(this.save.player);
        if (!mission.active && requiredMass > freeMass + 0.001)
            issues.push(t('Free {mass} cargo mass before accepting.', { mass: requiredMass.toFixed(1) }));
        return { ok: issues.length === 0, issues, requiredMass, freeMass };
    }
    setMissionBoardTab(tab) {
        if (tab !== 'available' && tab !== 'active')
            return;
        this.missionBoardTab = tab;
        this.missionSelectedId = undefined;
        this.missionDiscardId = undefined;
        this.missionMobileDetail = false;
        this.renderDock();
    }
    selectMission(missionId) {
        const source = this.missionPostings(this.missionBoardCounts());
        if (!source.some((mission) => mission.id === missionId))
            return;
        this.missionSelectedId = missionId;
        this.missionDiscardId = undefined;
        this.missionMobileDetail = true;
        this.renderDock();
    }
    missionLook(mission) {
        // One colour and glyph per kind of work; story contracts are gold.
        const kind = mission.authored ? 'story_contract' : mission.kind;
        const colors = { story_contract: '#ffd05c', race: '#d58cff', delivery: '#69e4f2', transport: '#ffd05c', bounty: '#ff7d60', salvage: '#5ee0c0', mining: '#f2c94c', smuggle: '#f05c43' };
        const risk = this.missionRisk(mission);
        const level = { routine: 1, guarded: 2, high: 3, extreme: 4, illegal: 4 }[risk.tone] ?? 1;
        return { icon: kind, color: colors[kind] ?? '#69e4f2', risk, pips: `<span class="mission-risk" data-level="${level}" aria-hidden="true"><i></i><i></i><i></i><i></i></span>` };
    }
    renderMissionListRow(mission, selected) {
        const route = this.missionRoute(mission);
        const look = this.missionLook(mission);
        const active = this.missionBoardTab === 'active' || mission.active;
        const mass = this.missionRequiredMass(mission);
        const free = !active && mass ? cargoFree(this.save.player) : 0;
        const hold = !active && mass ? t('Needs {mass} · {free} free', { mass, free: +free.toFixed(1) }) : '';
        const taken = mission.active && this.missionBoardTab !== 'active';
        return `<button type="button" class="mission-row sx-row ${taken ? 'is-taken' : ''} ${mission.kind} risk-${look.risk.tone} ${mission.authored ? 'is-authored' : ''} ${selected ? 'is-selected' : ''} ${mission.locked ? 'is-locked' : ''}" data-mission-select="${mission.id}" aria-pressed="${selected}" style="--accent:${look.color}">
          <span class="sx-row-icon" aria-hidden="true">${uiIcon(look.icon, 26)}</span>
          <span class="mission-row-copy sx-row-main"><small class="mission-kind">${this.missionBadge(mission)} · ${look.risk.label}</small><b>${escapeHtml(missionTitle(mission))}</b><em>${mission.kind === 'bounty' && mission.hullId ? warrantFormation(mission) + ' · ' : ''}${escapeHtml(route.targetName)} · ${route.hops ? this.jumpCountLabel(route.hops) : t('LOCAL')}</em></span>
          <span class="mission-row-value sx-row-side"><strong class="sx-price">${formatCredits(mission.reward + (mission.complication?.intact === false ? 0 : mission.complication?.bonus ?? 0))}</strong><small>${taken ? t('TAKEN') : active ? this.missionProgress(mission) : this.deadlineLabel(mission)}</small>${hold ? `<small class="mission-hold ${mass > free + .001 ? 'is-short' : ''}">${hold}</small>` : look.pips}</span>
        </button>`;
    }
    miningOrderButton(mission) {
        const bid = mission.alternative;
        if (!bid || mission.kind !== 'mining' || mission.tutorial) return '';
        const ready = this.save.player.dockedAt === mission.destination && mission.mined >= bid.quantity
            && this.save.player.cargo[mission.commodity] >= bid.quantity;
        const label = ready ? t('Deliver {quantity} ore', {quantity:bid.quantity})
            : t('Switch to {quantity} ore', {quantity:bid.quantity});
        return `<button type="button" class="sx-btn sx-btn-secondary" data-ui-command="switch-mining-order" data-job="${escapeHtml(mission.id)}">${label} · ${formatCredits(bid.reward)}</button>`;
    }
    renderMissionDossier(mission) {
        if (!mission)
            return `<div class="mission-dossier-empty sx-panel"><b>${t('SELECT A CONTRACT')}</b><p>${t('Choose a posting to inspect its route, risks, and terms.')}</p></div>`;
        const route = this.missionRoute(mission);
        const risk = this.missionRisk(mission);
        const eligibility = this.missionEligibility(mission);
        const active = this.missionBoardTab === 'active' || mission.active;
        const discardable = this.missionBoardTab === 'active'
            && !(mission.tutorial&&!tutorialContentUnlocked(this.save))
            && !mission.authored
            && !mission.chainId
            && mission.kind !== 'race'
            && this.save.activeMissions.some((entry) => entry.id === mission.id);
        const confirmingDiscard = discardable && this.missionDiscardId === mission.id;
        const complication = mission.complication;
        const complicationLost = complication?.intact === false;
        const complicationTime = complication?.kind === 'early' ? formatDuration(complication.bonusDeadline == null ? complication.bonusSeconds : complication.bonusDeadline - this.save.world.time) : undefined;
        const intercept = complication?.kind === 'intercept';
        const bestTime = mission.bestTime ?? mission.record?.bestTime;
        const raceBest = !Number.isFinite(bestTime) ? '—' :
            independentFlight(this.save) ? raceClock(bestTime) : `${bestTime.toFixed(1)}s`;
        const look = this.missionLook(mission);
        const hops = Math.max(0, route.hops);
        const zoneDanger = mission.warrantDestination ? mission.postedDanger
            : mission.kind === 'bounty' ? liveRegion(this.save.world, LOCATIONS[mission.targetZone]?.systemId, mission.targetZone).danger
            : ['delivery', 'transport', 'smuggle'].includes(mission.kind) ? contractRegionDanger(mission.origin, mission.destination, this.save.world) : undefined;
        const share=crewShare(this.save,mission.reward,mission,true);
        const plate=mission.kind==='bounty'&&SHIPS[mission.hullId]
            ? `./art/dock/hulls/${piratePortrait(mission.hullId)}.webp`
            : destinationArt(LOCATIONS[route.targetId])||'./art/dock/arenas/verge-lanes.webp';
        return `<article class="mission-dossier sx-panel ${mission.kind} risk-${risk.tone}" style="--accent:${look.color}">
          <header class="mission-dossier-header"><img class="mission-destination" alt="" src="${plate}"><div class="mission-dossier-title"><span class="mission-kind">${this.missionBadge(mission)} · ${risk.label}</span>${look.pips}<h3>${escapeHtml(missionTitle(mission))}</h3><p>${escapeHtml(t(mission.issuer ?? ''))}</p></div><div class="mission-reward"><span class="sx-label">${t(share?'Net pay':'Reward')}</span><strong>${formatCredits(mission.reward-share)}</strong>${share?`<small>${t('Crew')} −${formatCredits(share)}</small>`:''}${complication && !complicationLost ? `<small>+${formatCredits(complication.bonus)} ${t('bonus')}</small>` : ''}</div></header><div class="mission-dossier-scroll">

          ${mission.authored ? `<div class="mission-chain-mark"><span>${escapeHtml(t(mission.chainLabel))} · ${mission.stageIndex}${mission.storyPremium>0 ? ' · '+storyPriceNote(mission) : ''}</span><p class="mission-briefing sx-copy">${escapeHtml(missionBriefing(mission))}</p></div>` : ''}
          <div class="mission-route-strip"><div class="mission-route-node"><span class="sx-label">${t('From')}</span><b>${escapeHtml(LOCATIONS[route.originId]?.shortName ?? t('Unknown destination'))}</b><small>${escapeHtml(SYSTEMS[LOCATIONS[route.originId]?.systemId]?.name ?? '')}</small></div><div class="mission-route-line" aria-hidden="true"><i></i>${Array.from({ length: Math.min(4, hops) }, () => '<i></i>').join('')}<i></i></div><em>${route.hops ? this.jumpCountLabel(route.hops, true) : t('{distance} km LOCAL', { distance: formatNumber(route.distance) })}</em><div class="mission-route-node is-target"><span class="sx-label">${t('To')}</span><b>${escapeHtml(signalDetails(this.save, LOCATIONS[route.targetId])?.name ?? LOCATIONS[route.targetId]?.shortName ?? route.targetName)}</b><small>${escapeHtml(route.systemName ?? '')}</small></div></div>
          <dl class="mission-terms">
            ${zoneDanger != null ? `<div><dt>${mission.kind === 'bounty' ? t('TARGET AREA RISK') : t('ROUTE RISK')}</dt><dd>${t(dangerLabel(zoneDanger))}</dd></div>` : ''}
            <div><dt>${t('DEADLINE')}</dt><dd>${this.deadlineLabel(mission)}</dd></div>
            ${mission.deposit>0?`<div><dt>${t('BOND')}</dt><dd>${formatCredits(mission.deposit)}</dd></div>`:''}
            ${eligibility.requiredMass>0?`<div><dt>${t('CARGO')}</dt><dd>${eligibility.requiredMass.toFixed(1)} ${t('MASS')}</dd></div>`:''}
            ${mission.guildRep>0?`<div><dt>${t('GUILD REP')}</dt><dd>+${mission.guildRep}</dd></div>`:''}
            ${mission.kind === 'bounty' && mission.hullId ? `<div${mission.plan ? ' class="warrant-formation"' : ''}><dt>${t('TARGET')}</dt><dd>${warrantFormation(mission)}</dd></div>` : ''}
            ${mission.kind === 'race' ? `<div><dt>${t('TIER')}</dt><dd>${mission.tier ?? 1}</dd></div><div><dt>${t('PERSONAL BEST')}</dt><dd>${raceBest}</dd></div>` : ''}
          </dl>
          ${complication ? `<section class="mission-complication ${complicationLost ? 'is-lost' : ''}"><span>${intercept ? t('INTERCEPT BONUS') : complication.kind === 'fragile' ? t('FRAGILE LOAD') : t('EARLY DELIVERY BONUS')}</span><b>${complicationLost ? t('BONUS LOST') : `+${formatCredits(complication.bonus)}`}</b><p>${intercept ? t('Launch without trade goods or sealed cargo until the mark is down.') : complication.kind === 'fragile' ? t('Keep structural damage at zero after acceptance.') : t('Deliver within {time} to earn the bonus.', { time: complicationTime })}</p></section>` : ''}
          ${active ? this.miningOrderButton(mission) : ''}
          ${active||mission.authored||!['delivery','transport','smuggle'].includes(mission.kind)?`<section class="mission-objective" aria-label="${active?t('CURRENT OBJECTIVE'):t('CONTRACT SUMMARY')}"><b>${escapeHtml(this.missionProgress(mission))}</b></section>`:''}${mission.authored?'':`<details class="contract-copy" ${this.missionMobileDetail||globalThis.innerHeight>520?'open':''}><summary>${t('Briefing')}</summary><p class="mission-briefing sx-copy">${escapeHtml(missionBriefing(mission))}</p></details>`}
          ${!active&&mission.kind==='race'?`<div class="race-hull-options">${Object.values(RACE_HULLS).map(h=>`<button data-race-hull="${h.id}" aria-pressed="${(this.save.player.raceHullChoice??'talon')===h.id}">${h.name}<small>${h.style}</small></button>`).join('')}</div>`:''}${!active && eligibility.issues.length ? `<ul class="mission-blockers">${eligibility.issues.map((issue) => `<li class="sx-hint is-danger">${escapeHtml(issue)}</li>`).join('')}</ul>` : ''}
          </div><footer class="mission-dossier-actions ${discardable ? 'has-discard' : ''}">
            ${active ? `<button type="button" class="primary sx-btn sx-btn-primary" data-mission-course="${route.targetId}" ${route.targetId ? '' : 'disabled'}>${t('SET COURSE')}</button>` : `<button type="button" class="primary sx-btn sx-btn-primary" data-mission-id="${mission.id}" ${eligibility.ok && (tutorialContentUnlocked(this.save)||mission.id===TUTORIAL_MINING_CONTRACT_ID&&getTutorialQuest(this.save)?.flags.miningExplained) ? '' : 'disabled'}>${mission.locked ? t('COURSE LOCKED') : mission.authored && storyDecision(this.save,mission.id) ? t('Hear them out') : t('ACCEPT')}${mission.deposit > 0 && !mission.locked ? `<small>${t('BOND')} ${formatCredits(mission.deposit)}</small>` : ''}</button>`}
            ${LOCATIONS[route.targetId] ? `<button type="button" class="sx-btn sx-btn-secondary" data-ui-command="map" data-destination="${route.targetId}">${t('SHOW ON MAP')}</button>` : ''}
            ${mission.id===TUTORIAL_MINING_CONTRACT_ID&&!getTutorialQuest(this.save)?.flags.miningExplained?`<small>${t('Talk to Rin first.')}</small>`:''}
            ${discardable ? `<button type="button" class="mission-discard-action sx-btn sx-btn-ghost" data-mission-discard="${mission.id}" aria-expanded="${confirmingDiscard}">${t('DISCARD CONTRACT')}</button>` : ''}
            ${!active && !tutorialContentUnlocked(this.save) && mission.id!==TUTORIAL_MINING_CONTRACT_ID?`<small>${t('Finish the family prologue to take on contracts and races.')}</small>`:''}
            ${confirmingDiscard ? `<div class="mission-discard-confirm" role="alert"><p>${t('Discard this contract? The bond stays lost, reserved mission cargo is removed, and guild and faction standing fall.')}</p><button type="button" class="sx-btn sx-btn-secondary" data-ui-command="mission-discard-cancel">${t('KEEP CONTRACT')}</button><button type="button" class="mission-discard-final sx-btn sx-btn-danger" data-mission-discard-confirm="${mission.id}">${t('CONFIRM DISCARD')}</button></div>` : ''}
          </footer>
        </article>`;
    }
    // The board's two lists, in the order the tabs and the list both need them.
    missionBoardCounts() {
        return {offers:this.missionBoardSource('available'),active:this.missionBoardSource('active')};
    }
    missionPostings({ offers, active }) {
        if (this.missionBoardTab === 'active') return active;
        // Acceptance removes the offer from the world. Keep a read-only copy
        // in this visit's list without counting it as an available job.
        const taken = active.filter(m => m.kind === 'race'
            || (m.origin === this.dockLocation && m.acceptedAt === this.save.world.time));
        const rows = [...offers, ...taken.map(m => ({ ...m, active: true }))];
        const ranked = rows.map(m => ({
            mission: m,
            local: LOCATIONS[this.missionTargetId(m)]?.systemId === this.save.player.systemId,
            fits: m.active || (this.missionEligibility(m).ok && (m.kind !== 'mining'
                || (canMineWithHull(this.save.player.shipId) && this.hasMiningDroneBay(this.droneHudSnapshot(), true)))),
        }));
        ranked.sort((a, b) => Number(a.mission.kind === 'race') - Number(b.mission.kind === 'race')
            || Number(b.fits) - Number(a.fits) || Number(b.local) - Number(a.local)
            || b.mission.reward - a.mission.reward);
        return ranked.map(row => row.mission);
    }
    renderMissionRows(source, selected) {
        const groups = new Map();
        for (const mission of source) {
            const destination = this.missionBoardTab !== 'active' && mission.kind !== 'race' && this.missionTargetId(mission);
            const key = destination || mission.id;
            if (!groups.has(key)) groups.set(key, []);
            groups.get(key).push(mission);
        }
        return [...groups].map(([id, jobs]) => {
            // Group both bids for one rock, in the order of the higher bid.
            if (jobs.some(m => m.alternative)) {
                const paired = new Map();
                for (const m of jobs) {
                    const key = m.claimNodeId ?? m.id;
                    if (!paired.has(key)) paired.set(key, []);
                    paired.get(key).push(m);
                }
                jobs = [...paired.values()].flat();
            }
            const bond = jobs.reduce((sum, m) => sum + (m.deposit ?? 0), 0);
            const heading = jobs.length > 1 ? `<div class="mission-run sx-panel-head"><b>${escapeHtml(LOCATIONS[id].shortName)} · ${t('{count} jobs', { count: jobs.length })}</b><span>${t('BOND')} ${formatCredits(bond)}</span></div>` : '';
            return heading + jobs.map(m => this.renderMissionListRow(m, m.id === selected.id)).join('');
        }).join('');
    }
    renderMissions() {
        const { offers, active } = this.missionBoardCounts();
        const all = this.missionPostings({ offers, active });
        const category = mission => mission.authored ? 'authored' : mission.kind === 'chart' ? 'survey' : mission.kind;
        const kinds = [...new Set(all.map(category))];
        const filter = kinds.includes(this.missionKindFilter) ? this.missionKindFilter : 'all';
        const source = filter === 'all' ? all : all.filter(mission => category(mission) === filter);
        const selected = source.find((mission) => mission.id === this.missionSelectedId) ?? source[0];
        if (selected)
            this.missionSelectedId = selected.id;
        const kindLabel = (kind) => kind === 'authored' ? t('STORY CONTRACT') : this.missionBadge({ kind });
        const tab = (id, label, count) => `<button type="button" data-mission-board-tab="${id}" aria-pressed="${this.missionBoardTab === id}">${t(label)} <b class="sx-badge">${count}</b></button>`;
        return `
      <div class="mission-terminal sx-missions ${this.missionMobileDetail?'is-reading':''}">
        <section class="mission-browser sx-panel" data-list="${this.missionBoardTab}-${filter}" aria-label="${t('Contract list')}">
          <header class="sx-panel-head"><div class="sx-seg mission-board-tabs">${tab('available', 'AVAILABLE', offers.length)}${tab('active', 'ACTIVE', active.length)}</div></header>
          ${kinds.length > 1 ? `<div class="sx-chips mission-filters">${[['all', t('All')], ...kinds.map((kind) => [kind, kindLabel(kind)])].map(([kind, label]) => `<button type="button" class="sx-filter" data-mission-kind="${kind}" aria-pressed="${filter === kind}">${escapeHtml(label)}</button>`).join('')}</div>` : ''}
          <div class="sx-scroll"><div class="sx-list mission-list">${source.length ? this.renderMissionRows(source, selected) : `<div class="mission-list-empty"><b>${this.missionBoardTab === 'active' ? t('NO ACTIVE CONTRACTS') : t('NO FRESH CONTRACTS')}</b><p>${this.missionBoardTab === 'active' ? t('Accepted work and live progress will appear here.') : t(tutorialCampaignSummary(this.save)?.active ? 'Finish the family prologue to take on contracts and races.' : 'Launch, trade, or return after the board cycles.')}</p></div>`}</div></div>
        </section>
        <section class="mission-dossier-wrap"><button class="contract-return" data-ui-command="mission-list">‹ ${t('Contract list')}</button>${this.renderMissionDossier(selected)}</section>
      </div>
    `;
    }

    missionBoardSource(tab = this.missionBoardTab) {
        const posted = this.save.world.offers[this.dockLocation] ?? [];
        const activeRaces = posted.filter((mission) => mission.kind === 'race'
            && this.save.world.raceRecords?.[mission.id.slice(5)]?.active === true);
        return tab === 'active'
            ? [...this.save.activeMissions, ...activeRaces]
            : posted.filter((mission) => !activeRaces.includes(mission) && missionAvailableThroughGate(this.save, mission, this.dockLocation) && (tutorialContentUnlocked(this.save)||mission.id===TUTORIAL_MINING_CONTRACT_ID));
    }
    droneHudSnapshot(model) {
        let live = model?.miningDrones ?? model?.drones;
        if (!live) {
            try { live = this.actions?.miningDrones?.(); } catch { /* Session replaced before its UI callback. */ }
        }
        if (Array.isArray(live?.bays)) return live;
        // A dock can render before the session callbacks are attached. Read
        // only normalized, owned units; never create stock from the UI.
        const player = this.save?.player;
        const fleet = player?.droneFleet;
        const fit = player?.outfitting?.loadouts?.[player.shipId]?.droneBays;
        const bays = droneBayLayoutFor(player?.shipId).map(({ bayId }, index) => {
            const bay = Array.isArray(fit) && fit[index]?.bayId === bayId ? fit[index] : null;
            const mode = Object.hasOwn(DRONE_TYPES, bay?.mode) ? bay.mode : 'mining';
            const units = (Array.isArray(bay?.unitIds) ? bay.unitIds : []).slice(0, DRONE_BAY_CAPACITY[mode])
                .map(id => fleet?.unitsById?.[id]).filter(unit => unit && unit.type === mode);
            return { bayId, mode, units, operational: units.filter(unit => unit.hull > 0 && unit.state !== 'destroyed').length };
        });
        return { ...live, bays, phase: live?.phase ?? fleet?.controller?.phase ?? 'idle',
            pdcPolicy: live?.pdcPolicy ?? fleet?.pdcPolicy ?? 'defend' };
    }
    hasMiningDroneBay(drones, requireStock = false) {
        if(drones?.crewMiners>0)return true;
        const bays = Array.isArray(drones?.bays) ? drones.bays : [];
        return droneBayLayoutFor(this.save?.player?.shipId ?? this.lastHud?.shipId).some(({ bayId }, index) => {
            const bay = bays[index];
            if (bay?.bayId !== bayId || bay.mode !== 'mining') return false;
            if (!requireStock) return true;
            return (bay.operational ?? (Array.isArray(bay.units) ? bay.units.slice(0, DRONE_BAY_CAPACITY.mining)
                .filter(unit => unit?.type === 'mining' && unit.hull > 0 && unit.state !== 'destroyed').length : 0)) > 0;
        });
    }
    async handleDroneCommand(command, element) {
        if (this.droneCommandPending || element?.disabled || element?.isConnected === false) return;
        const player = this.save?.player;
        if (!player) return;
        const docked = Boolean(player.dockedAt && player.dockedAt === this.dockLocation);
        if ((command === 'drone-service' || command.startsWith('drone-stock-')) && !docked) return;
        this.droneCommandPending = true;
        let result;
        try {
            if (command.startsWith('drone-stock-')) {
                result = await this.actions?.tradeDrone?.(element.dataset.droneType, command === 'drone-stock-sell');
            } else if (command === 'drone-bay-stow') {
                result = await this.actions?.stowDroneBay?.(element.dataset.droneBay);
            } else if (command === 'drone-service') {
                const quote = this.droneServiceQuotes?.[element?.dataset.droneService];
                if (quote?.ok && quote.canCommit !== false)
                    result = await this.actions?.serviceDrones?.({ expected: quote, fillSlots: quote.fillSlots });
            } else if (command === 'drone-bay-mode') {
                const bayId = element?.dataset.droneBay;
                const mode = element?.dataset.droneMode;
                const bays = this.droneHudSnapshot().bays ?? [];
                if (bays.some(bay => bay.bayId === bayId) && Object.hasOwn(DRONE_TYPES, mode)) {
                    result = this.actions?.setDroneBayMode
                        ? await this.actions.setDroneBayMode(bayId, mode)
                        : await this.actions?.setDroneBayModes?.(bays.map(bay => ({ bayId: bay.bayId, mode: bay.bayId === bayId ? mode : bay.mode })));
                }
            } else if (command === 'drone-abandon') {
                if (!this.droneAbandonConfirm || performance.now() > this.droneAbandonUntil) {
                    this.droneAbandonConfirm = true; this.droneAbandonUntil = performance.now() + 5000; result = { ok: true };
                }
                else { result = await this.actions?.abandonDrones?.(); this.droneAbandonConfirm = false; }
            } else if (command === 'drone-toggle') {
                if (!player.dockedAt && this.droneHudSnapshot().action?.ok)
                    result = await this.actions?.toggleMiningDrones?.();
            } else {
                const policy = element?.dataset.dronePolicy;
                if (policy === 'defend' || policy === 'stow')
                    result = await this.actions?.setDronePdcPolicy?.(policy);
            }
            this.droneServiceNotice = result === false || result?.ok === false
                ? t(result.code === 'cargo-full' ? 'Cargo hold full.' : result.code === 'stale-quote' ? 'Drone quote changed. Review the new total.' : 'Drone action unavailable. Check stock, credits and dock services.')
                : result == null ? t('Drone controls are not connected yet.') : '';
        } catch {
            this.droneServiceNotice = t('Drone action unavailable. Check stock, credits and dock services.');
        } finally {
            this.droneCommandPending = false;
            if (this.save?.player?.dockedAt && this.dockLocation) this.renderDock();
            else if (this.root.querySelector('#ship-panel:not(.is-hidden)')) this.showShipMenu();
        }
    }
    renderDronePolicy(drones) {
        if (!drones.bays?.some(bay => bay.mode === 'pdc')) return '';
        return `<div class="drone-policy" role="group" aria-label="${t('PDC drone policy')}">${['defend', 'stow'].map(policy => `<button type="button" data-ui-command="drone-pdc-policy" data-drone-policy="${policy}" aria-pressed="${drones.pdcPolicy === policy}" ${!this.actions?.setDronePdcPolicy || this.droneCommandPending ? 'disabled' : ''}>${t(policy === 'defend' ? 'PDC DEFEND' : 'PDC STOW')}</button>`).join('')}</div>`;
    }
    renderDroneBayRows(drones, compact = false) {
        const modes = canMineWithHull(this.save.player.shipId) ? ['mining','pdc','repair'] : ['pdc','repair'];
        const modeLabel = mode => t(compact ? {mining:'Mining',pdc:'PDC',repair:'Repair'}[mode] : mode.toUpperCase());
        return drones.bays.map((bay,index) => {
            const actual = this.save.player.outfitting.loadouts[this.save.player.shipId].droneBays[index];
            const pending = actual.pendingMode;
            const hull=bay.units.reduce((sum,u)=>sum+Math.ceil(u.hull),0),maxHull=bay.units.reduce((sum,u)=>sum+DRONE_TYPES[u.type].maxHull,0);
            const heading=compact?`<div class="drone-bay-heading"><b>${t('BAY {number}',{number:index+1})} · ${bay.operational}/${DRONE_BAY_CAPACITY[bay.mode]}</b><small>${bay.units.length?`${t('HULL')} ${hull}/${maxHull}`:t('Empty bay')}</small></div>`:`<b>${t('BAY {number}',{number:index+1})} · ${modeLabel(bay.mode)} · ${bay.operational}/${DRONE_BAY_CAPACITY[bay.mode]}</b>`;
            return `<div class="drone-bay-row">${heading}
            ${pending?`<p role="status">${t('Resume flight to switch to {role}. Drones return automatically.',{role:modeLabel(pending)})}</p>`:compact?'':`<p>${bay.units.map(u=>`${t(String(u.state).toUpperCase())} · ${t('HULL')} ${Math.ceil(u.hull)}/${DRONE_TYPES[u.type].maxHull}`).join(' / ')||t('Empty bay')}</p>`}
            <div class="drone-policy" role="group" aria-label="${t('BAY {number}',{number:index+1})}">${modes.map(mode=>`<button type="button" data-ui-command="drone-bay-mode" data-drone-bay="${bay.bayId}" data-drone-mode="${mode}" aria-pressed="${(pending??bay.mode)===mode}" ${this.droneCommandPending ? 'disabled':''}>${DRONE_BAY_CAPACITY[mode]} ${modeLabel(mode)}</button>`).join('')}
            </div></div>`;
        }).join('');
    }
    renderDroneStock(shop = false) {
        const fleet = this.save.player.droneFleet;
        if(!shop&&!fleet?.lockerIds?.length)return '';
        return `<details><summary>${t('DRONE CARGO')}</summary><p>${t('Each drone uses 1 cargo space. Switching roles returns deployed drones and loads the selected type from cargo automatically.')}</p>${['mining','pdc','repair'].map(type=>{const definition=DRONE_TYPES[type];
            const count = (fleet?.lockerIds ?? []).filter(id=>fleet.unitsById[id]?.type===type).length;
            if(!shop&&!count)return '';
            return `<div class="drone-bay-row"><b>${t(type.toUpperCase())} · ${count} ${t('spare')}</b>${shop ? `<div class="drone-policy"><button data-ui-command="drone-stock-buy" data-drone-type="${type}">${t('BUY')} · ${formatCredits(dealerPrice(this.save.player, definition.replacementPrice))}</button><button data-ui-command="drone-stock-sell" data-drone-type="${type}" ${count?'':'disabled'}>${t('SELL SPARE')} · ${t('up to')} ${formatCredits(Math.floor(definition.replacementPrice*.5))}</button></div>`:''}</div>`;
        }).join('')}</details>`;
    }
    renderDroneShipStatus() {
        const drones = this.droneHudSnapshot();
        if (!drones.bays?.length) return Object.keys(this.save.player.droneFleet?.unitsById ?? {}).length ? `<section class="ship-menu-drones">${this.renderDroneStock()}</section>` : '';
        return `<section class="ship-menu-drones"><p class="ship-drone-explainer">${t('Select a role for each bay. Deployed drones return automatically before switching.')}</p><div class="ship-drone-bays">${this.renderDroneBayRows(drones,true)}</div>${this.renderDroneStock()}
        ${!this.save.player.dockedAt&&drones.phase!=='running'&&drones.action?.ok?`<button type="button" data-ui-command="drone-toggle">${t('MINE')}</button>`:''}${this.droneServiceNotice?`<p role="status">${escapeHtml(this.droneServiceNotice)}</p>`:''}</section>`;
    }
    renderDroneBayConfiguration() {
        const drones = this.droneHudSnapshot();
        return `<section class="drone-service-card"><h3>${t('DRONE BAYS')}</h3>${this.renderDroneBayRows(drones)}${this.renderDroneStock(dealerOpen(this.save.player) && hasLocationService(this.dockLocation,'outfitting'))}</section>`;
    }
    renderServices() {
        if(this.paintEditorOpen&&this.paintDraftHull===this.save.player.shipId)return this.renderPaintWorkshop();
        const player = this.save.player, stats = getEffectiveShipStats(player);
        const repairs = dockServiceQuote(player, 'repair'), refill = dockServiceQuote(player, 'refill');
        const repairBay = hasLocationService(this.dockLocation, 'repair');
        const ordnanceDepot = hasLocationService(this.dockLocation, 'ordnance');
        const fit = loadoutFor(player), fleet = player.droneFleet;
        const ids = new Set([...(fit.droneBays ?? []).flatMap(b => b.unitIds).filter(Boolean), ...(fleet?.lockerIds ?? [])]);
        const units = [...ids].map(id => fleet?.unitsById[id]).filter(Boolean);
        const droneHull = units.reduce((n, u) => n + u.hull, 0), droneMax = units.reduce((n, u) => n + DRONE_TYPES[u.type].maxHull, 0);
        const magazines = launcherMagazineEntries(player).map(e => [e.rounds, e.capacity]);
        const ammoIds = new Set((fit.guns ?? []).map(weaponIdForOutfit).map(id => WEAPONS[id]?.ammoId).filter(Boolean));
        for (const id of ammoIds) magazines.push([player.ammo?.[id] ?? 0, AMMO_CAPACITY[id] ?? 0]);
        const ammo = magazines.reduce((n, m) => n + m[0], 0), ammoMax = magazines.reduce((n, m) => n + m[1], 0);
        const bar = (label, value, max) => `<label><span>${t(label)}</span><em>${Math.ceil(value)}/${max}</em><i><b style="width:${percent(value,max)}%"></b></i></label>`;
        const fullService = repairBay && ordnanceDepot && repairs.ok && refill.ok && repairs.total > 0 && refill.total > 0;
        const action = (command, label, quote) => `<button type="button" class="sx-btn ${fullService && command !== 'service-all' ? 'sx-btn-secondary' : 'sx-btn-primary'}" data-ui-command="${command}" ${quote.total <= 0 ? 'hidden disabled' : !quote.ok || quote.total > player.credits ? 'disabled' : ''}>${t(label)} · ${Number.isFinite(quote.total) ? formatCredits(quote.total) : '—'}</button>`;
        const ship = SHIPS[player.shipId];
        return `<div class="service-grid">
          ${repairBay ? `<article class="service-card service-paint-card">
            <h3>${escapeHtml(ship.name)}</h3>
            <div class="ship-silhouette service-paint-preview" data-variant="${escapeHtml(ship.variant)}" data-current-paint role="img" aria-label="${escapeHtml(t('Hull paint'))}"></div>
            <button type="button" class="sx-btn sx-btn-secondary" data-ui-command="paint-open">${uiIcon('paint', 18)}${t('Customize paint')}</button>
          </article>
          <article class="service-card service-repair">
            <h3>${uiIcon('repair', 18)}${t('Ship & drone repair')}</h3>
            <div class="service-bars">${bar('Hull',player.hull,stats.hull)}${droneMax ? bar('Drones',droneHull,droneMax) : ''}</div>
            ${action('repair','REPAIR',repairs)}
          </article>` : ''}
          ${ordnanceDepot ? `<article class="service-card service-refill">
            <h3>${uiIcon('missile', 18)}${t('Ordnance')}</h3>
            <div class="service-bars">${ammoMax ? bar('Missiles and ammunition',ammo,ammoMax) : `<label><span>${t('Missiles and ammunition')}</span><em>—</em></label>`}</div>
            ${action('refill','REFILL',refill)}
          </article>` : ''}
          ${fullService ? `<div class="service-quick">${action('service-all','Repair & refill',{ok:true, total:repairs.total + refill.total})}</div>` : ''}
        </div>`;
    }
    renderPaintWorkshop(){
        const player=this.save.player,design=editablePaint(this.paintDraft,player.shipId);
        const patterns=paintPatternsForHull(player.shipId),layout=PAINT_LAYOUTS[player.shipId];
        const colorStyle=design.colors.map((c,i)=>`--paint-${i}:${c}`).join(';')+`;--paint-pattern-count:${patterns.length}`;
        const path=points=>points.map(([x,z],i)=>`${i?'L':'M'}${x},${z}`).join(' ');
        const aspect=Math.max(.78,Math.min(1.25,SHIP_PAINT_MASKS[player.shipId].aspect));
        const icon=p=>{const clip=`paint-${player.shipId}-${p.id}`;return `<svg viewBox="0 0 40 40" aria-hidden="true"><defs><clipPath id="${clip}"><path d="${path(layout.outline)}Z"/></clipPath></defs><g transform="translate(20 20) scale(${17*Math.min(1,aspect)} ${-17/Math.max(1,aspect)})"><g clip-path="url(#${clip})"><path class="paint-main" d="M-1 -1H1V1H-1Z"/>${p.top.map(s=>`<path class="paint-${s.color===1?'second':'accent'}" d="${path(s.points)}${s.width?'':'Z'}" ${s.width?`style="fill:none;stroke:var(--paint-${s.color});stroke-width:${s.width};stroke-linejoin:round"`:''}/>`).join('')}</g><path fill="none" stroke="#f0e2bc" stroke-width=".035" d="${path(layout.outline)}Z"/></g></svg>`;};
        return `<section class="paint-workshop" style="${colorStyle}">
          <div class="paint-stage sx-panel"><h3>${escapeHtml(SHIPS[player.shipId].name)}</h3><div class="ship-silhouette paint-editor-preview" data-variant="${escapeHtml(SHIPS[player.shipId].variant)}" data-repaint-preview role="img" aria-label="${escapeHtml(t('Paint preview'))}"></div><div class="paint-tools"><span class="paint-orbit-hint">${t('Drag to rotate')}</span><button type="button" class="sx-btn sx-btn-secondary" data-compare>${t('Hold to compare')}</button></div></div>
          <div class="paint-controls sx-panel"><div class="paint-control-heading"><h3><span class="paint-heading-title">${t('Hull paint')}</span><span class="paint-current-pattern"></span></h3><button data-ui-command="paint-factory" aria-pressed="${this.paintDraft==='original'}">${t('Factory finish')}</button></div>
          <div class="paint-patterns" aria-label="${t('Pattern')}">${patterns.map(p=>`<button data-ui-command="paint-pattern" data-pattern="${p.id}" aria-label="${t(p.name)}" aria-pressed="${typeof this.paintDraft==='object'&&this.paintDraft.pattern===p.id}">${icon(p)}<span>${t(p.name)}</span></button>`).join('')}</div>
          <div class="paint-colors">${['Main color','Secondary color','Accent color'].map((name,i)=>`<label><span>${t(name)}</span><input type="color" data-paint-color="${i}" value="${design.colors[i]}" aria-label="${t(name)}"></label>`).join('')}</div>
          <div class="paint-palettes" aria-label="${t('Suggested colors')}">${PAINT_PALETTES.map((p,i)=>`<button data-ui-command="paint-palette" data-palette="${i}" aria-label="${t(p.name)}" title="${t(p.name)}">${p.colors.map(c=>`<i style="background:${c}"></i>`).join('')}</button>`).join('')}</div>
          <div class="paint-commit"><button class="sx-btn sx-btn-ghost" data-ui-command="paint-reset">${t('Reset')}</button><button class="primary sx-btn sx-btn-primary" data-ui-command="repaint">${t('Apply paint')}</button></div></div></section>`;
    }
    syncPaintControls(){
        const workshop=this.root.querySelector('.paint-workshop');if(!workshop)return;
        const player=this.save.player,design=editablePaint(this.paintDraft,player.shipId),same=samePaint(this.paintDraft,player.shipPaints?.[player.shipId],player.shipId);
        design.colors.forEach((c,i)=>{workshop.style.setProperty(`--paint-${i}`,c);workshop.querySelector(`[data-paint-color="${i}"]`).value=c;});
        for(const b of workshop.querySelectorAll('[data-pattern]'))b.setAttribute('aria-pressed',typeof this.paintDraft==='object'&&this.paintDraft.pattern===b.dataset.pattern);
        workshop.querySelector('.paint-current-pattern').textContent=t(paintPatternsForHull(player.shipId).find(p=>p.id===this.paintDraft?.pattern)?.name??(this.paintDraft==='original'?'Factory finish':'Current paint'));
        workshop.querySelector('[data-ui-command="paint-factory"]').setAttribute('aria-pressed',this.paintDraft==='original');
        const compare=workshop.querySelector('[data-compare]');
        compare.disabled=same;
        const showOriginal=held=>{
            compare.classList.toggle('held',held);
            for(const preview of this.shipPreviews){
                if(!preview.paintPreview||!!preview.comparing===held)continue;
                preview.comparing=held;
                void preview.setPaint(held?(player.shipPaints?.[player.shipId]??'original'):this.paintDraft);
            }
        };
        compare.onpointerdown=e=>{
            if(e.button!==0)return;
            compare.setPointerCapture(e.pointerId);
            showOriginal(true);
        };
        compare.onpointercancel=compare.onlostpointercapture=compare.onblur=()=>showOriginal(false);
        compare.onkeydown=compare.onkeyup=e=>{
            if(e.key===' '||e.key==='Enter'){
                e.preventDefault();
                showOriginal(e.type==='keydown');
            }
        };
        const apply=workshop.querySelector('[data-ui-command="repaint"]');
        apply.disabled=same||player.credits<repaintCost(player)||this.paintPreviewPending;
        apply.textContent=t(same?'Current paint':'Apply paint')+(same?'':` · ${formatCredits(repaintCost(player))}`);
    }
    updatePaintDraft(value){
        this.paintDraft=normalizePaintDesign(value,this.save.player.shipId)??value;
        const generation=this.paintDraftGeneration=(this.paintDraftGeneration??0)+1;
        this.paintPreviewPending=true;this.syncPaintControls();
        Promise.all(this.shipPreviews.map(p=>p.setPaint(this.paintDraft))).then(()=>{
            if(generation!==this.paintDraftGeneration)return;this.paintPreviewPending=false;this.syncPaintControls();
        }).catch(error=>{console.warn('Paint preview failed',error);this.paintPreviewPending=true;this.syncPaintControls();});
    }
    resetOutfittingDrafts() {
        this.outfittingItemId = undefined;
        this.outfittingMountId = undefined;
        this.outfittingCategory = 'guns';
        this.outfittingStage = 'overview';
        this.outfittingNotice = undefined;
    }
    outfittingMountInfo(mountId, shipId = this.save?.player?.shipId) {
        const spec = HARDPOINT_SPECS[shipId];
        if (!spec)
            return undefined;
        for (const key of ['guns', 'launchers', 'turrets', 'power', 'drive', 'defense', 'utility']) {
            const index = spec[key].findIndex((mountPoint) => mountPoint.id === mountId);
            if (index >= 0)
                return { key, category: key === 'guns' ? 'gun' : key === 'launchers' ? 'launcher' : key === 'turrets' ? 'turret' : key, index, mount: spec[key][index] };
        }
        return undefined;
    }
    outfittingMounts(shipId = this.save?.player?.shipId) {
        const spec = HARDPOINT_SPECS[shipId];
        if (!spec)
            return [];
        return ['guns', 'launchers', 'turrets', 'power', 'drive', 'defense', 'utility'].flatMap((key) => spec[key].map((mount, index) => ({
            key,
            category: key === 'guns' ? 'gun' : key === 'launchers' ? 'launcher' : key === 'turrets' ? 'turret' : key,
            index,
            mount,
        })));
    }
    outfittingSelectedMount(item = OUTFIT_ITEMS[this.outfittingItemId], loadout = loadoutFor(this.save.player, this.save.player.shipId)) {
        const mounts = this.outfittingMounts();
        const selected = mounts.find((entry) => entry.mount.id === this.outfittingMountId);
        if (selected && (!item || itemFitsMount(item, selected.mount)))
            return selected;
        const compatible = item ? mounts.filter((entry) => itemFitsMount(item, entry.mount)) : mounts;
        // If the chosen module is already mounted, lead with that bay. This
        // makes its remove and fire-group controls visible immediately; an
        // empty compatible bay remains the next choice for a second copy.
        const next = (item ? compatible.find((entry) => loadout?.[entry.key]?.[entry.index] === item.id) : undefined)
            ?? compatible.find((entry) => !loadout?.[entry.key]?.[entry.index])
            ?? compatible[0];
        this.outfittingMountId = next?.mount.id;
        return next;
    }
    outfittingStatsFor(shipId, loadout) {
        const player = this.save?.player;
        if (!player)
            return {};
        const savedOutfitting = player.outfitting && typeof player.outfitting === 'object'
            ? JSON.parse(JSON.stringify(player.outfitting))
            : { schema: 1, locker: {}, loadouts: {} };
        savedOutfitting.loadouts = { ...(savedOutfitting.loadouts ?? {}), [shipId]: loadout };
        return getEffectiveShipStats({ ...player, shipId, outfitting: savedOutfitting });
    }
    outfittingInstalledCount(loadout, itemId) {
        return ['guns', 'launchers', 'turrets', 'power', 'drive', 'defense', 'utility'].reduce((count, key) => count + (loadout?.[key] ?? []).filter((id) => id === itemId).length, 0);
    }
    outfittingQuote(draft, options = {}) {
        return quoteOutfitting(this.save.player, this.save.player.shipId, draft, {
            ...options,
            world: this.save.world,
            locationId: this.dockLocation,
            cargoMass: cargoMass(this.save.player),
        });
    }
    outfittingErrorLabel(code) {
        const labels = {
            'unknown-ship': t('Unknown hull.'),
            'ship-not-owned': t('This is not your current hull.'),
            'unknown-item': t('Unknown module.'),
            'invalid-item': t('Invalid module assignment.'),
            'incompatible-mount': t('That module does not fit this mount.'),
            'too-many-items': t('Too many modules in this group.'),
            'cargo-over-capacity': t('Current cargo would exceed the new capacity.'),
            'duplicate-unique-module': t('This utility can only be fitted once.'),
            'item-unavailable': t('That module is not available at this dock.'),
            'not-enough-stock-to-sell': t('Not enough locker stock to sell.'),
            'insufficient-credits': t('Insufficient credits.'),
            'invalid-credits': t('Credit balance is invalid. Reload the save.'),
            'stale-quote': t('The fitting changed; review and apply again.'),
            'invalid-quote': t('This fitting is no longer valid.'),
        };
        return labels[code] ?? t('Fitting could not be applied.');
    }
    setOutfittingNotice(message, tone = 'info') {
        this.outfittingNotice = { message, tone };
        this.renderMarketPoint('equipment');
    }
    selectOutfittingShip(shipId) {
        if (shipId === this.save?.player?.shipId)
            this.renderMarketPoint('equipment');
    }
    refreshOutfitting() {
        const old=this.root.querySelector('.simple-fit-scroll');
        this.outfitScroll ??= {};
        if(old?.dataset?.scrollKey)this.outfitScroll[old.dataset.scrollKey]=old.scrollTop;
        this.renderMarketPoint('equipment');
        const current=this.root.querySelector('.simple-fit-scroll');
        if(current)current.scrollTop=this.outfitScroll[current.dataset.scrollKey] ?? 0;
    }
    selectOutfittingMount(mountId) {
        const selected=this.outfittingMountInfo(mountId);
        if(!selected)return;
        this.outfittingMountId=mountId;
        this.outfittingItemId=undefined;
        this.outfittingStage='equipment';
        this.outfittingNotice=undefined;
        this.refreshOutfitting();
    }
    setOutfittingView(category) {
        if (!OUTFIT_DEALER_CATEGORIES[category])
            return;
        this.outfittingCategory = category;
        this.outfittingStage = 'overview';
        this.outfittingItemId = undefined;
        this.outfittingMountId = undefined;
        this.outfittingNotice = undefined;
        this.refreshOutfitting();
    }
    setOutfittingStage(stage) {
        if (!['overview','equipment','fit'].includes(stage)) return;
        this.outfittingStage = stage;
        this.refreshOutfitting();
        this.root.querySelector(`[data-ui-command="outfit-stage"][data-outfit-stage="${stage}"]`)?.focus({preventScroll:true});
    }
    installOutfittingItem(itemId) {
        const item = OUTFIT_ITEMS[itemId];
        if (!item)
            return;
        this.outfittingItemId = item.id;
        const loadout = loadoutFor(this.save.player, this.save.player.shipId);
        const selected = this.outfittingMountInfo(this.outfittingMountId);
        if (!selected || !itemFitsMount(item, selected.mount))
            this.outfittingMountId = undefined;
        this.outfittingSelectedMount(item, loadout);
        this.outfittingNotice = undefined;
        this.outfittingStage = 'fit';
        this.refreshOutfitting();
        const stageButton = this.root.querySelector('[data-ui-command="outfit-stage"][data-outfit-stage="fit"]');
        if (stageButton?.getClientRects().length) stageButton.focus({preventScroll:true});
        const fitScroll = this.root.querySelector('.dealer-fit-scroll');
        if (fitScroll) fitScroll.scrollTop = 0;
    }
    handleOutfittingAction(action) {
        if (action === 'install')
            this.installSelectedOutfittingItem();
        else if (action === 'remove')
            this.removeSelectedOutfittingItem();
        else if (action === 'sell')
            this.sellSelectedOutfittingItem();
    }
    runOutfittingTransaction(draft, options, successMessage) {
        if (!draft || !this.actions?.applyOutfitting) {
            this.setOutfittingNotice(t('Outfitting is unavailable.'), 'warning');
            return;
        }
        if(this.outfittingBusy)return;
        this.outfittingBusy=true;
        let result;
        try {
            result = this.actions.applyOutfitting(this.save.player.shipId, draft, {
                ...options,
                locationId: this.dockLocation,
                cargoMass: cargoMass(this.save.player),
            });
        }
        catch (error) {
            this.outfittingBusy=false;
            this.setOutfittingNotice(this.outfittingErrorLabel(error?.code), 'warning');
            return;
        }
        const finish = (outcome) => {
            this.outfittingBusy=false;
            if (!outcome?.ok) {
                this.setOutfittingNotice(this.outfittingErrorLabel(outcome?.code), 'warning');
                return;
            }
            this.outfittingNotice = { message: successMessage, tone: 'success' };
            this.refreshOutfitting();
        };
        if (result && typeof result.then === 'function')
            void result.then(finish).catch((error) => {this.outfittingBusy=false;this.setOutfittingNotice(this.outfittingErrorLabel(error?.code), 'warning');});
        else
            finish(result);
    }
    installSelectedOutfittingItem() {
        const item = OUTFIT_ITEMS[this.outfittingItemId];
        const actual = loadoutFor(this.save.player, this.save.player.shipId);
        const selected = this.outfittingSelectedMount(item, actual);
        if (!item || !selected)
            return this.setOutfittingNotice(t('Choose an item and a compatible mount.'), 'warning');
        const draft = JSON.parse(JSON.stringify(actual));
        if (draft[selected.key]?.[selected.index] === item.id)
            return;
        draft[selected.key][selected.index] = item.id;
        const quote = this.outfittingQuote(draft);
        if (!quote.ok)
            return this.setOutfittingNotice(this.outfittingErrorLabel(quote.code), 'warning');
        this.runOutfittingTransaction(draft, {}, t('{name} installed. Removed hardware was returned to your locker.', { name: equipmentName(item) }));
    }
    removeSelectedOutfittingItem() {
        const actual = loadoutFor(this.save.player, this.save.player.shipId);
        const selected = this.outfittingMountInfo(this.outfittingMountId);
        const itemId = selected ? actual[selected.key]?.[selected.index] : undefined;
        if (!selected || !itemId)
            return;
        const draft = JSON.parse(JSON.stringify(actual));
        draft[selected.key][selected.index] = null;
        const quote = this.outfittingQuote(draft);
        if (!quote.ok)
            return this.setOutfittingNotice(this.outfittingErrorLabel(quote.code), 'warning');
        this.runOutfittingTransaction(draft, {}, t('{name} moved to your locker.', { name: equipmentName(OUTFIT_ITEMS[itemId]) || itemId }));
    }
    sellSelectedOutfittingItem() {
        const item = OUTFIT_ITEMS[this.outfittingItemId];
        if (!item)
            return;
        const actual = loadoutFor(this.save.player, this.save.player.shipId);
        const quote = this.outfittingQuote(actual, { sales: { [item.id]: 1 } });
        if (!quote.ok)
            return this.setOutfittingNotice(this.outfittingErrorLabel(quote.code), 'warning');
        this.runOutfittingTransaction(actual, { sales: { [item.id]: 1 } }, t('{name} sold for {credits}.', { name: equipmentName(item), credits: formatCredits(quote.resale) }));
    }
    setOutfittingFireGroup(group) {
        if (group !== 'A' && group !== 'B')
            return;
        const shipId = this.save.player.shipId;
        const actual = loadoutFor(this.save.player, shipId);
        const selected = this.outfittingMountInfo(this.outfittingMountId, shipId);
        if (selected?.key !== 'guns')
            return;
        const current = actual.fireGroups?.assignments?.[selected.mount.id] === 'B' ? 'B' : 'A';
        if (current === group)
            return;
        const draft = JSON.parse(JSON.stringify(actual));
        draft.fireGroups ??= { activeGroup: 'A', assignments: {} };
        draft.fireGroups.assignments ??= {};
        draft.fireGroups.assignments[selected.mount.id] = group;
        const active = draft.fireGroups.activeGroup === 'B' ? 'B' : 'A';
        const activeStillHasGun = (HARDPOINT_SPECS[shipId]?.guns ?? []).some((mount, index) => draft.guns?.[index]
            && (draft.fireGroups.assignments[mount.id] === 'B' ? 'B' : 'A') === active);
        if (!activeStillHasGun)
            draft.fireGroups.activeGroup = group;
        const quote = this.outfittingQuote(draft);
        if (!quote.ok)
            return this.setOutfittingNotice(this.outfittingErrorLabel(quote.code), 'warning');
        this.runOutfittingTransaction(draft, {}, t('Bay assigned to fire group {group}.', { group }));
    }
    outfittingStatValue(value, digits = 0) {
        return Number.isFinite(Number(value)) ? Number(value).toFixed(digits) : '—';
    }
    outfittingItemsForCategory(category = this.outfittingCategory) {
        const config = OUTFIT_DEALER_CATEGORIES[category] ?? OUTFIT_DEALER_CATEGORIES.guns;
        const locker = this.save.player.outfitting?.locker ?? {};
        return OUTFIT_ITEM_IDS.map((id) => OUTFIT_ITEMS[id]).filter((item) => config.accepts.includes(item.category)
            && (category !== 'locker' || Number(locker[item.id] ?? 0) > 0));
    }
    renderOutfittingMountRack(loadout, selectedItem, selectedMount) {
        const shipId = this.save.player.shipId;
        if (!selectedItem)
            return `<p class="dealer-empty">${t('Pick an item to see where it fits.')}</p>`;
        const mounts = ['guns', 'launchers', 'turrets', 'power', 'drive', 'defense', 'utility'].flatMap((key) => (HARDPOINT_SPECS[shipId]?.[key] ?? [])
            .map((mount, index) => ({ key, mount, index }))
            .filter(({ mount }) => itemFitsMount(selectedItem, mount)));
        if (!mounts.length)
            return `<p class="dealer-empty">${t('NO COMPATIBLE MOUNT')}</p>`;
        const rows = mounts.map(({ key, mount, index }) => {
            const fitted = OUTFIT_ITEMS[loadout[key]?.[index]];
            const active = selectedMount?.mount.id === mount.id;
            const group = key === 'guns' ? (loadout.fireGroups?.assignments?.[mount.id] === 'B' ? 'B' : 'A') : undefined;
            const mountKind = key === 'guns' ? t('GUN') : t(OUTFIT_CATEGORY_KEYS[key]);
            const label = `${mountKind} ${index + 1} · ${fitted ? t(fitted.name) : t('EMPTY')}${group ? ` · ${t('FIRE GROUP')} ${group}` : ''}`;
            return `<button type="button" class="dealer-mount is-compatible ${active ? 'is-selected' : ''} ${fitted ? 'is-filled' : 'is-empty'}" data-outfit-slot="${mount.id}" aria-label="${escapeHtml(label)}" aria-pressed="${active}">
              <span>${mountKind} ${index + 1} <em>${group ?? ''}</em></span>
              <b>${fitted ? escapeHtml(t(fitted.name)) : t('EMPTY')}</b>
              <small>${active ? t('SELECTED BAY') : t('CHOOSE THIS BAY')}</small>
            </button>`;
        }).join('');
        return `<div class="dealer-mount-rack" aria-label="${t('Compatible ship mounts')}">${rows}</div>`;
    }
    renderOutfittingItemTile(item, loadout) {
        const selected = item.id === this.outfittingItemId;
        const locker = Number(this.save.player.outfitting?.locker?.[item.id] ?? 0);
        const installed = this.outfittingInstalledCount(loadout, item.id);
        const available = itemAvailable(this.save.player, item, this.dockLocation);
        const ownership = locker > 0 ? t('LOCKER ×{count}', { count: locker }) : installed > 0 ? t('INSTALLED') : formatCredits(dealerPrice(this.save.player, item.price));
        return `<button type="button" class="dealer-item-tile ${selected ? 'is-selected' : ''} ${available || locker || installed ? '' : 'is-locked'}" data-outfit-item="${item.id}" aria-pressed="${selected}">
          <figure class="outfit-item-art-wrap">${equipmentIcon(item,"outfit-item-art")}</figure>
          <span><b>${escapeHtml(equipmentName(item))}</b><small>${escapeHtml(ownership)}</small></span>
        </button>`;
    }
    renderOutfitting() {
        if(!this.save?.arena)return renderEquipmentInventory(this);
        if(!this.save?.player)return '';
        const player=this.save.player, loadout=loadoutFor(player,player.shipId);
        const stored=player.outfitting?.locker ?? {};
        const mounts=this.outfittingMounts();
        const selected=mounts.find(x=>x.mount.id===this.outfittingMountId);
        const storage=this.outfittingCategory==='locker';
        const stage=storage?'storage':selected?(this.outfittingStage==='fit'?'fit':this.outfittingStage==='overview'?'overview':'equipment'):'overview';
        const systems=!['guns','launchers','turrets','locker'].includes(this.outfittingCategory);
        const labelFor=x=>`${t(x.mount.label??OUTFIT_CATEGORY_KEYS[x.key])} ${x.index+1}`;
        const back=to=>`<button type="button" data-ui-command="outfit-stage" data-outfit-stage="${to}">${t('BACK')}</button>`;
        const stats=this.outfittingStatsFor(player.shipId,loadout);
        const flightEquipment=item=>item?.id==='tracking-turret'?TRACKING_LASER:item?.id==='pdc'?WEAPONS.pdc:WEAPONS[weaponIdForOutfit(item)];
        const weaponDetails=(item)=>{
            const w=flightEquipment(item);
            if(!w?.descriptionKey)return item?t(item.description):t('EMPTY');
            return t(w.descriptionKey ?? w.envelopeKey,{range:Math.round(w.range ?? w.speed*w.life)});
        };
        const rows=mounts.filter(x=>systems?!['guns','launchers','turrets'].includes(x.key):['guns','launchers','turrets'].includes(x.key));
        let body='',action='',heading=t('INSTALLED EQUIPMENT');
        if(stage==='overview') {
            body=rows.map(x=>{
                const item=OUTFIT_ITEMS[loadout[x.key]?.[x.index]];
                return `<button type="button" class="fit-slot" data-outfit-slot="${x.mount.id}"><span>${x.key==='guns'?uiIcon('equipment',14):x.key==='launchers'?uiIcon('missile',14):''}${escapeHtml(labelFor(x))}</span><b>${item?escapeHtml(equipmentName(item)):t('ADD EQUIPMENT')}</b><small>${item?escapeHtml(weaponDetails(item)):t('Choose a compatible module.')}</small></button>`;
            }).join('');
            action=`<button data-outfit-view="locker">${t('STORED EQUIPMENT')}</button>`;
        } else if(stage==='equipment') {
            heading=labelFor(selected);
            const candidates=OUTFIT_ITEM_IDS.map(id=>OUTFIT_ITEMS[id]).filter(item=>itemFitsMount(item,selected.mount) && (stored[item.id]>0 || itemAvailable(player,item,this.dockLocation)))
                .sort((a,b)=>(stored[b.id]>0)-(stored[a.id]>0) || a.price-b.price);
            body=candidates.map(item=>`<button type="button" class="fit-slot" data-outfit-item="${item.id}"><b>${escapeHtml(equipmentName(item))}</b><small>${escapeHtml(weaponDetails(item))}</small><strong>${stored[item.id]>0?t('OWNED'):formatCredits(dealerPrice(this.save.player, item.price))}</strong></button>`).join('') || `<p>${t('No compatible equipment is available here.')}</p>`;
            const fitted=OUTFIT_ITEMS[loadout[selected.key]?.[selected.index]];
            if(fitted)body+=`<details><summary>${t('CURRENTLY FITTED')}: ${escapeHtml(t(fitted.name))}</summary><button data-outfit-action="remove">${t('REMOVE')} · ${t('TO LOCKER')}</button>${selected.key==='guns'?`<p>${t('FIRE GROUP')} ${loadout.fireGroups?.assignments?.[selected.mount.id] ?? 'A'}</p><button data-outfit-group="A">${t('GROUP')} A</button><button data-outfit-group="B">${t('GROUP')} B</button>`:''}</details>`;
            action=back('overview');
        } else if(stage==='fit') {
            const item=OUTFIT_ITEMS[this.outfittingItemId],old=OUTFIT_ITEMS[loadout[selected.key]?.[selected.index]];
            if(!item || !itemFitsMount(item,selected.mount)){this.outfittingStage='equipment';return this.renderOutfitting();}
            heading=equipmentName(item);
            const draft=JSON.parse(JSON.stringify(loadout));draft[selected.key][selected.index]=item.id;
            const quote=this.outfittingQuote(draft),w=flightEquipment(item),before=flightEquipment(old);
            const after=this.outfittingStatsFor(player.shipId,draft);
            // Stat numbers are scaled at load (WEAPON_DAMAGE_SCALE), so raw
            // floats like 9.200000000000001 reach the panel. Trim the noise
            // instead of printing it.
            const statText=v=>typeof v==='number'?String(Math.round(v*1000)/1000):(v ?? '—');
            const metric=(label,a,b)=>`<div class="fit-comparison"><span>${t(label)}</span><b>${statText(a)} → ${statText(b)}</b></div>`;
            body=`<p>${escapeHtml(weaponDetails(item))}</p><p>${t('REPLACES')}: <b>${old?escapeHtml(equipmentName(old)):t('EMPTY')}</b></p>`;
            if(w){
                body+=metric('RANGE (km)',before?Math.round(weaponRange(before)):undefined,Math.round(weaponRange(w)));
                body+=metric('PROJECTILE SPEED (km/s)',before?(before.kind==='beam'?t('INSTANT'):displaySpeed(before.speed)):undefined,w.kind==='beam'?t('INSTANT'):displaySpeed(w.speed));
                body+=metric('DAMAGE PER ROUND',before?weaponShotDamage(before):undefined,weaponShotDamage(w));
                if(selected.key==='guns'){
                    const demand=loadoutGroupDemand(draft,selected.mount.id);
                    const drain=demand-after.reactorOutput;
                    body+=`<p>${drain<=0?t('This group can fire continuously.'):t('About {seconds}s of continuous group fire.',{seconds:(after.energyCapacity/drain).toFixed(1)})}<small class="fit-assumption">${t('From full energy, with shields idle and missile defence inactive.')}</small></p>`;
                    body+=`<details><summary>${t('DETAILS')}</summary>${metric('ENERGY PER SHOT',before?.energyCost,w.energyCost)}${metric('SHOT INTERVAL',before?.cooldown,w.cooldown)}<p>${t('FIRE GROUP')} ${draft.fireGroups?.assignments?.[selected.mount.id] ?? 'A'}</p><button data-outfit-group="A">${t('GROUP')} A</button><button data-outfit-group="B">${t('GROUP')} B</button></details>`;
                } else {body+=`<p>${escapeHtml(t(item.stat))}</p>`;}
            } else if(item.category==='launcher'){
                const launcher=launcherForOutfit(item),previous=launcherForOutfit(old);
                if(launcher.id==='prox')
                    body+=metric('Damage',previous?.damage,launcher.damage)+metric('Blast radius (km)',previous?.splashRadius,launcher.splashRadius)+metric('Lifetime (s)',previous?.life,launcher.life);
                else body+=metric('Shield damage',magazineLabel(previous,'shield'),magazineLabel(launcher,'shield'))+metric('Hull damage',magazineLabel(previous,'hull'),magazineLabel(launcher,'hull'))+metric('Lock time (s)',previous?.lockTime,launcher.lockTime)+metric('Seeker cone (°)',previous?.seekerCone,launcher.seekerCone)+metric('Range (km)',previous?.lockRange,launcher.lockRange);
            } else {
                for(const row of equipmentStatChanges(stats,after,item))
                    body+=metric(row.label,row.before+(row.unit?' '+row.unit:''),row.after+(row.unit?' '+row.unit:''));
                body+=sortieImpactMarkup(item,stats,after);
            }
            if(old && old.id!==item.id)body+=`<p>${t('{name} returns to your locker.',{name:equipmentName(old)})}</p>`;
            // A failed quote reports what the staged fit would cost rather
            // than omitting it, so the action can never advertise a free locker
            // install for a module the pilot has to buy.
            const stagedCost=Math.max(0,Number(quote.netCost ?? quote.spent ?? 0));
            if(!quote.ok){
                const shortfall=Math.max(0,stagedCost-Number(player.credits));
                body+=`<p role="status">${escapeHtml(quote.code==='insufficient-credits'&&shortfall>0?t('You need {credits} more.',{credits:formatCredits(shortfall)}):this.outfittingErrorLabel(quote.code))}</p>`;
            }
            action=back('equipment')+`<button class="primary" data-outfit-action="install" ${!quote.ok || old?.id===item.id?'disabled':''}>${stagedCost>0?t('BUY & INSTALL')+' · '+formatCredits(stagedCost):t('INSTALL FROM LOCKER')+' · '+t('NO CHARGE')}</button>`;
        } else {
            heading=t('STORED EQUIPMENT');
            body=Object.entries(stored).filter(([id,n])=>n>0 && OUTFIT_ITEMS[id]).map(([id,n])=>`<button class="fit-slot" data-outfit-item="${id}"><b>${escapeHtml(equipmentName(OUTFIT_ITEMS[id]))} ×${n}</b><small>${t('SELECT')}</small></button>`).join('') || `<p>${t('Your locker is empty.')}</p>`;
            const item=OUTFIT_ITEMS[this.outfittingItemId];
            action=`<button data-outfit-view="guns">${t('BACK')}</button>`;
            if(item && stored[item.id]>0)action+=`<button data-outfit-action="sell">${t('SELL ONE')} · ${escapeHtml(equipmentName(item))} · +${formatCredits(resaleValue(item.id, this.save.player.inventory?.items[item.id]))}</button>`;
        }
        const notice=this.outfittingNotice;
        // The fitting screen trades the dock header for working height, so it
        // carries its own way out: up to the market floor when the dealer was
        // opened from it, otherwise back to the concourse. Without this the
        // screen had no exit at all on a phone.
        const exitCommand=this.marketPoint?'market-overview':'dock-concourse';
        const exitLabel=this.marketPoint?t('Return to the market floor'):t('Return to the concourse');
        // One row: the way out, what this screen is showing, and the wallet. On
        // the overview the view tabs name the screen — a heading above them
        // said the same thing in a second row and cost a phone 40px of list.
        const headerMiddle=stage==='overview'
            ? `<nav class="outfit-view-tabs" aria-label="${t('Fitting sections')}"><button data-outfit-view="guns" aria-pressed="${!systems}">${t('WEAPONS')}</button><button data-outfit-view="systems" aria-pressed="${systems}">${t('SHIP SYSTEMS')}</button></nav>`
            : `<b class="outfit-heading">${escapeHtml(heading)}</b>`;
        return `<div class="simple-outfitting"><header><button type="button" class="outfit-exit dock-pointer" data-ui-command="${exitCommand}" aria-label="${escapeHtml(exitLabel)}">◀</button>${headerMiddle}<span class="outfit-credits">${formatCredits(player.credits)}</span></header>
            ${this.outfitGroupHelp?`<aside class="fit-help-popup" role="dialog" aria-label="${t('WEAPON GROUP HELP')}"><h3>${t('WEAPON GROUP HELP')}</h3><p>${t('Tap the weapon name to cycle populated groups and Fire all. Fire all uses every forward gun; missiles and automatic turrets stay separate. In Outfitting, open a gun’s details to assign A or B. Try beams in A and your other weapon in B to control energy use.')}</p><button data-ui-command="dismiss-group-help">${t('UNDERSTOOD')}</button></aside>`:''}<div class="simple-fit-scroll" data-scroll-key="${stage}-${this.outfittingCategory}-${selected?.mount.id ?? ''}">${notice?`<p role="status">${escapeHtml(notice.message)}</p>`:''}${stage === 'overview' && systems ? this.renderDroneBayConfiguration() : ''}${body}</div><footer>${action}</footer></div>`;
    }
    renderEquipment() {
        return this.renderOutfitting();
    }
    shipSilhouette(variant, className = '') {
        const profile = shipTopDownProfile(variant ?? 'kestrel');
        return `<svg class="ship-outline ${className}" viewBox="${profile.minX - 1} ${profile.minZ - 1} ${profile.maxX - profile.minX + 2} ${profile.maxZ - profile.minZ + 2}" aria-hidden="true" focusable="false"><path d="${shipProfilePath(profile)}" fill="currentColor" fill-opacity=".12" stroke="currentColor" stroke-width=".5" stroke-linejoin="round"/><path d="${shipProfilePath(profile, true)}" fill="none" stroke="currentColor" stroke-width=".32" opacity=".65" stroke-linejoin="round"/></svg>`;
    }
    renderShipyard() {
        const stockIds = [...new Set([...(LOCATIONS[this.dockLocation].shipsForSale ?? []), ...Object.keys(this.save.player.storedShips ?? {})])].sort((a,b)=>(yardTier(SHIPS[shipModel(a)])-yardTier(SHIPS[shipModel(b)]))||SHIPS[shipModel(a)].price-SHIPS[shipModel(b)].price);
        if (!stockIds.length)
            return `<div class="shipyard-grid"><p class="market-empty sx-hint">${t('No hulls for sale at this port.')}</p></div>`;
        const selectedId = stockIds.includes(this.shipDetailId) ? this.shipDetailId : stockIds[0];
        this.shipDetailId = selectedId;
        return `<div class="ship-broker sx-yard" data-selected-ship="${selectedId}">
          <nav class="ship-stock-list" aria-label="${t('Hulls for sale')}">${stockIds.map(id=>this.renderShipSelector(id,selectedId)).join('')}</nav>
          ${this.renderShipCard(selectedId)}
        </div>`;
    }
    renderShipSelector(saleId, selectedId) {
        const ship = SHIPS[shipModel(saleId)];
        const active = this.save.player.shipId === saleId;
        const selected = selectedId === saleId;
        return `<button type="button" class="ship-stock-option sx-row ${selected ? 'is-selected' : ''} ${active ? 'is-current' : ''}" data-ship-detail="${saleId}" aria-pressed="${selected}">
          <b>${escapeHtml(ship.name+shipNumber(saleId))}</b>
          <span class="sx-price">${active?t('CURRENT SHIP'):this.save.player.storedShips?.[saleId]?t('STORED'):formatCredits(dealerPrice(this.save.player, ship.price))}</span>
        </button>`;
    }
    renderShipCard(saleId) {
        const ship = SHIPS[shipModel(saleId)];
        const current = SHIPS[shipModel(this.save.player.shipId)] ?? SHIPS.wayfarer;
        const active = this.save.player.shipId === saleId;
        const tradeIn = current.starter ? 0 : Math.round(current.price * HULL_TRADE_IN_RATE);
        const stored = this.save.player.storedShips?.[saleId];
        const parks = Boolean(current.starter) && !stored;
        const amountDue = stored ? 0 : dealerPrice(this.save.player, ship.price) - tradeIn;
        const keepQuote = quoteShipTrade(this.save.player, saleId, {keepCurrent:true,cargoMass:cargoMass(this.save.player)});
        const hardpoints = HARDPOINT_SPECS[shipModel(saleId)] ?? { guns: [], launchers: [], utility: [] };
        const carriedMass = cargoMass(this.save.player);
        const quote = active ? { ok: false, code: 'already-owned' } : quoteShipTrade(this.save.player, saleId, { cargoMass: carriedMass });
        const capacity = quote.cargoCapacity ?? ship.cargo;
        const stats = [
            ['CRUISE SPEED', displaySpeed(ship.maxSpeed), displaySpeed(ship.maxSpeed) - displaySpeed(current.maxSpeed)],
            ['ACCELERATION', displaySpeed(ship.acceleration), displaySpeed(ship.acceleration - current.acceleration)],
            ['Turn accel.', Math.round(ship.angularAcceleration * 180 / Math.PI), (ship.angularAcceleration - current.angularAcceleration) * 180 / Math.PI],
            ['SHIELD', ship.shield, ship.shield - current.shield],
            ['HULL INTEGRITY', ship.hull, ship.hull - current.hull],
            ['CARGO', capacity, capacity - current.cargo],
            ['REACTOR', ship.reactorOutput, ship.reactorOutput - current.reactorOutput],
            ['ENERGY', ship.energyCapacity, ship.energyCapacity - current.energyCapacity],
            ['AFTERBURNER', displaySpeed(ship.afterburnSpeed), displaySpeed(ship.afterburnSpeed) - displaySpeed(current.afterburnSpeed)],
        ];
        stats.push(['Signature',baseSignatureForVariant(ship.variant),0]);
        const specLabel=label=>t({'CRUISE SPEED':'Speed','ACCELERATION':'Accel.','TURN RATE':'Turning','SHIELD':'Shield','HULL INTEGRITY':'Hull','CARGO':'Cargo'}[label]??label);
        const fittings = fittingBudget(shipModel(saleId));
        const wingQuote=wingPurchase(this.save,saleId);
        const missingCredits = Math.max(0, amountDue - Number(this.save.player.credits ?? 0));
        const excessCargo = Math.max(0, carriedMass - capacity);
        const blockedMessage = quote.code === 'stored-elsewhere' ? t('Stored at {place}', { place: LOCATIONS[stored.locationId]?.name ?? t('Unknown destination') }) : quote.code === 'reputation-required' ? t('{faction} standing {value} required', { faction: t(FACTION_NAMES[quote.requiredFaction]), value: quote.requiredReputation }) : quote.code === 'insufficient-credits'
            ? t('{credits} MORE NEEDED', { credits: formatCredits(missingCredits) })
            : quote.code === 'cargo-over-capacity'
                ? t('UNLOAD {mass} CARGO MASS', { mass: formatNumber(excessCargo) })
                : !quote.ok && !active
                    ? t('TRADE UNAVAILABLE')
                    : '';
        const units = {'CRUISE SPEED':'km/s', 'ACCELERATION':'km/s²', 'Turn accel.':'°/s²', 'AFTERBURNER':'km/s', 'REACTOR':'/s'};
        const spec = ([label, value, delta, digits = 0]) => `<div class="ship-spec"><span title="${t(label)}">${specLabel(label)} ${units[label] ?? ''}</span><b>${value}</b>${active ? '' : this.statDelta(delta, digits)}</div>`;
        const mounts = [['Guns','Guns','equipment',hardpoints.guns.length],['Missiles','Missiles','missile',hardpoints.launchers.length],['Utility','Utility','gear',hardpoints.utility.length],['Drone bays','Drones','drones',hardpoints.droneBays?.length??0],['Turret','Turret','bounty',hardpoints.turrets?.length??0]];
        return `<article class="ship-showroom ${active ? 'is-current' : ''}">
          <section class="ship-showroom-stage sx-panel" aria-labelledby="ship-showroom-name">
            <div class="ship-silhouette ship-silhouette-large" data-hangar data-instance="${escapeHtml(saleId)}" data-variant="${ship.variant}" role="img" aria-label="${t('{name} ship preview',{name:ship.name})}"></div>
            <div class="ship-stage-title"><h3 id="ship-showroom-name">${escapeHtml(ship.name+shipNumber(saleId))}</h3>
              <span>${hullTierTag(ship)} · ${escapeHtml(t(ship.className))}</span></div>
          </section>
          <section class="ship-showroom-sheet sx-panel">
            <header class="sx-panel-head"><h3>${t('Specifications')}</h3><span class="sx-spacer"></span>${active ? `<span class="sx-label">${t('CURRENT SHIP')}</span>` : `<span class="sx-label">${t('Compared with {name}', { name: current.name })}</span>`}</header>
            <div class="ship-sheet-scroll">
              <div class="ship-spec-grid">${[stats[0],['Guns',hardpoints.guns.length,hardpoints.guns.length-(HARDPOINT_SPECS[shipModel(this.save.player.shipId)]?.guns.length??0)],stats[3],stats[4],stats[5]].map(spec).join('')}</div>
              <details class="ship-full-spec"><summary>${t('Specifications')}</summary>
              <div class="ship-hardpoints" aria-label="${t('INSTALLED EQUIPMENT')}">${mounts.map(([label, short, icon, n]) => `<div title="${t(label)}" aria-label="${t(label)}">${uiIcon(icon, 18)}<span>${t(short)}</span><b>${n}</b></div>`).join('')}</div>
              <div class="ship-spec-grid ship-spec-more">${[stats[1],stats[2],...stats.slice(6)].map(spec).join('')}</div>
              <p class="ship-description sx-copy">${escapeHtml(t(ship.description))}</p>
              ${ship.price ? `<p class="ship-career-note">${t('Allow {low}–{high} for fittings.', { low: formatCredits(dealerPrice(this.save.player, fittings.low)), high: formatCredits(dealerPrice(this.save.player, fittings.high)) })}</p>` : ''}
              ${wingQuote?`<button class="sx-btn sx-btn-secondary" data-ui-command="crew" data-action="buy" data-pilot="${wingQuote.cost}" data-ship="${saleId}" ${wingQuote.cost>this.save.player.credits?'disabled':''}>${t('Buy for wing')} · ${formatCredits(wingQuote.cost)}</button>`:''}
              <p class="ship-handling-note">${t('Handling falls up to 24% as the cargo hold fills.')}</p>
              </details>
            </div>
            ${active ? '' : `<div class="ship-trade-panel">
              ${quote.ok ? `<div class="yard-balance">${t('Balance after')} <b>${formatCredits(quote.creditsAfter)}</b></div>` : ''}
              ${stored || !tradeIn ? '' : `<div class="ship-trade-numbers"><span><small>${t('TRADE-IN · {name}', { name: current.name })}</small><b>${tradeIn > 0 ? '−' : ''}${formatCredits(tradeIn)}</b></span></div>`}
              ${stored ? `<small class="ship-trade-stored">${escapeHtml(LOCATIONS[stored.locationId]?.name ?? t('Unknown destination'))}</small>` : ''}
              <button type="button" class="primary ship-trade-button sx-btn sx-btn-primary" data-ship-id="${saleId}" ${quote.ok ? '' : 'disabled'}><span>${stored ? t('SWITCH') : parks ? t('Buy') : t('Exchange')} · ${stored ? escapeHtml(ship.name) : formatCredits(Math.abs(amountDue))}${!stored && amountDue < 0 ? ' +' : ''}</span>${blockedMessage ? `<small>${escapeHtml(blockedMessage)}</small>` : parks ? `<small>${t('Keep')} ${escapeHtml(current.name)}</small>` : ''}</button>
              ${stored || parks ? '' : `<button type="button" class="ship-trade-button sx-btn sx-btn-secondary" data-ship-id="${saleId}" data-keep-ship="true" ${keepQuote.ok ? '' : 'disabled'}><span>${t('Buy')} · ${formatCredits(dealerPrice(this.save.player, ship.price))}</span><small>${t('Keep')} ${escapeHtml(current.name)}</small></button>`}
            </div>`}
          </section>
        </article>`;
    }
    statDelta(delta, digits = 0) {
        const rounded = Number(delta.toFixed(digits));
        if (!rounded) return '';
        const cls = rounded > 0 ? 'up' : rounded < 0 ? 'down' : 'even';
        const label = rounded > 0 ? `+${rounded}` : rounded < 0 ? `−${Math.abs(rounded)}` : '0';
        return `<b class="stat-delta ${cls}">${label}</b>`;
    }
    async mountShipPreviews() {
        const generation = ++this.shipPreviewGeneration;
        const containers = [...this.root.querySelectorAll('.ship-silhouette[data-variant]')]
            .filter((container) => !container.querySelector('.ship-preview-canvas'));
        if (!containers.length)
            return;
        // The turntable can use the dormant concourse canvas on phones.
        let ShipPreview;
        try {
            ({ ShipPreview } = await import('./shipPreview.js'));
        }
        catch (error) {
            console.warn('Shipyard preview could not be loaded.', error);
            return;
        }
        if (generation !== this.shipPreviewGeneration)
            return;
        containers.forEach((container) => {
            if (!container.isConnected || container.querySelector('.ship-preview-canvas'))
                return;
            const variant = container.dataset.variant;
            const player=this.save?.player;const own=fleetHullId(variant)===shipModel(player?.shipId);
            const options=own?{paint:container.hasAttribute('data-repaint-preview')?this.paintDraft:container.dataset.paint??player.shipPaints?.[player.shipId]??'original',paintPreview:container.hasAttribute('data-paint')||container.hasAttribute('data-current-paint')||container.hasAttribute('data-repaint-preview'),fit:player.outfitting?.loadouts?.[player.shipId],fleet:player.droneFleet}:{};
            options.hangar=container.hasAttribute('data-hangar');
            if(own && (!container.dataset.instance || container.dataset.instance===player.shipId))options.damage=dockHullDamage(player);
            const retained=this.shipPreviews.find(p=>p.variant===variant&&
                ((p.paintPreview&&options.paintPreview)||(p.options.hangar&&options.hangar)));
            if(retained){retained.options.damage=options.damage;retained.attach(container);if(options.paintPreview)void retained.setPaint(options.paint);}
            else{
                const preview=new ShipPreview(container,variant,options,this.concourseShip);
                preview.outfittingKey=JSON.stringify([options.fit,options.fleet]);
                this.shipPreviews.push(preview);
                if(this.dockMapOpen)preview.setMapOpen(true);
            }
        });
        this.syncPaintControls();
    }
    disposeShipPreviews(keepService=false, keepFitting=false) {
        this.shipPreviewGeneration += 1;
        const player=this.save?.player,key=keepService||keepFitting?JSON.stringify([player?.outfitting?.loadouts?.[player?.shipId],player?.droneFleet]):null;
        this.shipPreviews=this.shipPreviews.filter(preview=>{
            if(keepFitting&&preview.options.hangar&&preview.variant===SHIPS[shipModel(player.shipId)]?.variant&&preview.outfittingKey===key)return true;
            if(keepService&&preview.paintPreview&&preview.variant===SHIPS[player?.shipId]?.variant&&preview.outfittingKey===key)return true;
            preview.dispose();return false;
        });
    }
    renderStandings() {
        const {player} = this.save;
        const percent = value => (value + 100) / 2;
        const signed = value => value > 0 ? '+' + value : String(value).replace('-', '−');
        const factions = Object.entries(FACTION_NAMES).map(([id, name]) => {
            const value = player.reputation?.[id] ?? 0;
            const gates = [...new Set(Object.values(SHIPS).filter(ship => ship.requiredFaction === id).map(ship => ship.requiredReputation))].sort((a,b) => a-b);
            const band = factionStanding(value, gates[0]);
            // Signed standing grows out of the centre (0): a hostile value reads
            // as a red bar to the left, never as a short positive fill. Ticks
            // mark the relation thresholds; a hull requirement tick is gold.
            const marks = [HOSTILE_REPUTATION, ALLIED_REPUTATION].map(limit => `<i style="left:${percent(limit)}%"></i>`).join('')
                + gates.map(limit => `<i class="is-gate" style="left:${percent(limit)}%" title="${escapeHtml(t('Hull requirement'))}"></i>`).join('');
            const fill = `left:${Math.min(50, percent(value))}%;width:${Math.abs(value) / 2}%`;
            return `<div class="standing-row"><div><b>${escapeHtml(t(name))}</b><span>${t(band)} · ${signed(value)}</span></div>
                <div class="standing-meter is-faction is-${band.toLowerCase()}" role="meter" aria-label="${escapeHtml(t(name))}" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="${value}" aria-valuetext="${escapeHtml(t(band))} · ${signed(value)}"><b style="${fill}"></b>${marks}</div></div>`;
        }).join('');
        const guilds = Object.entries(GUILD_NAMES).map(([id, name]) => {
            const {rep, rank, nextThreshold:next, progress} = guildStanding(player, id);
            const status = t(GUILD_RANK_NAMES[id][rank]);
            const target = next ? t('Next rank · {rank}',{rank:t(GUILD_RANK_NAMES[id][rank+1])}) : t('MAXIMUM STANDING');
            return `<div class="standing-row"><div><b>${escapeHtml(t(name))}</b><span>${escapeHtml(status)}</span></div>
                <div class="standing-meter" aria-hidden="true"><b style="width:${progress}%"></b></div>
                <small>${escapeHtml(target)}<span>${next ? rep + ' / ' + next : rep}</span></small>
                ${rank && independentFlight(this.save)?`<small>${escapeHtml(guildBenefit(id,rank))}</small>`:''}</div>`;
        }).join('');
        return `<section class="standings sx-panel"><h3>${t('STANDINGS')}</h3><div class="standings-columns">
            <div><h4>${t('FACTIONS')}</h4>${factions}</div><div><h4>${t('GUILDS')}</h4>${guilds}</div></div></section>`;
    }
    guildCrest(id) {
        const [color,mark]={
            bounty:['#ffaf72','M19 32H45M32 19V45M22 32A10 10 0 1 0 42 32A10 10 0 1 0 22 32'],
            merchant:['#77e4db','M15 25H27L35 33L27 41H15M28 22H40L49 32L40 42H30'],
            mining:['#ffd474','M19 24L28 18H39L46 24L32 44Z M19 24H46M28 24L32 44L37 24'],
            salvage:['#8bcaff','M26 19V28L32 32L38 28V19L44 25V31L36 37V46H28V37L20 31V25Z'],
            syndicate:['#dca5ff','M15 31L32 22L49 31L32 40Z M32 26L37 31L32 36L27 31Z']
        }[id]??['#a3dae9','M22 32L32 22L42 32L32 42Z'];
        return `<svg class="guild-crest" viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="${color}" stroke-width="2">
          <path fill="#061327" d="M32 3L58 13V36L49 49L32 61L15 49L6 36V13Z"/>
          <path opacity=".6" d="M10 22V16L32 8L54 16V22M11 37L21 48L32 55L43 48L53 37"/>
          <path d="${mark}" stroke-width="3"/><path d="M1 22L12 26M1 28L12 32M63 22L52 26M63 28L52 32"/>
        </svg>`;
    }
    renderGuilds() {
        const guildIds = this.localGuildIds();
        return `
      <div class="guild-terminal guild-board">
        <div class="guild-grid">
        ${guildIds.map((id) => {
            const {rep, rank, nextThreshold, progress} = guildStanding(this.save.player, id);
            const joined = this.save.player.guildMembers[id];
            const representative = this.guildRepresentative(id);
            const cost = guildJoinCost(id);
            const affordable = this.save.player.credits >= cost;
            const nextItems = Object.values(OUTFIT_ITEMS).filter((item) => item.requiredGuild === id && item.requiredRank === rank + 1).map((item) => equipmentName(item));
            const benefits = GUILD_BENEFIT_KEYS[id] ?? [];
            const free = independentFlight(this.save);
            const current = free && !joined ? t('Private postings pay 25% more') :
                free && rank ? guildBenefit(id,rank) : t(benefits[joined?rank:0]??guildWork(id));
            return `<article class="guild-card sx-panel guild-${id} ${joined ? 'is-member' : ''}">
            <header class="guild-card-head">${representative ? this.portraitImage(representative.id, representative.name) : this.guildCrest(id)}<div><span class="eyebrow">${escapeHtml(t(GUILD_NAMES[id]))}</span><h3>${t(GUILD_RANK_NAMES[id][joined?rank:0])}</h3><small>${representative ? `${escapeHtml(representative.name)} · ${escapeHtml(t(representative.role))}` : t('AUTOMATED DESK')}</small></div></header>
            <details class="guild-info"><summary>${t('Details')}</summary><p>${escapeHtml(guildWork(id))}</p><p class="guild-presence">${t('Independent guild')} · ${t((LOCATIONS[this.save.player.dockedAt]?.guildPresence?.[id]??0)>=.75?'Strong local presence':'Local presence')}<br>${t('Preferred ships')}: ${(GUILD_SHIP_PREFERENCES[id]??[]).map(h=>escapeHtml(SHIPS[h]?.name??h)).join(', ')}</p></details>
            <div class="guild-meter"><i><b style="width:${progress}%"></b></i><em>${rep} ${t('REPUTATION')}</em></div>
            <div class="guild-benefits"><span>${t(joined ? 'CURRENT ACCESS' : 'MEMBERS ONLY')}</span><b>${escapeHtml(current)}</b></div>
            ${!joined
                ? ''
                : rank < 3 ? `<div class="guild-next"><span>${t('NEXT RANK')} · ${escapeHtml(t(GUILD_RANK_NAMES[id][rank + 1]))} · ${nextThreshold} ${t('REPUTATION')}</span><p>${escapeHtml(free ? guildBenefit(id,rank+1) : t(benefits[rank + 1] ?? 'Higher-value contracts'))}${nextItems.length ? ` · ${t('UNLOCKS')}: ${escapeHtml(nextItems.join(', '))}` : ''}</p></div>` : `<div class="guild-next is-max"><span>${t('MAXIMUM STANDING')}</span></div>`}
            <button class="sx-btn ${joined ? 'sx-btn-ghost' : 'sx-btn-primary'}" data-guild-id="${id}" ${joined || !affordable ? 'disabled' : ''}>${joined ? t('MEMBERSHIP ACTIVE') : `${t('JOIN')} · ${formatCredits(cost)}`}</button>
            ${!joined && !affordable ? `<small class="guild-cost-warning">${t('You need {credits} more.', { credits: formatCredits(cost - this.save.player.credits) })}</small>` : ''}
            ${id === 'bounty' ? this.renderBountyRegistry() : ''}
          </article>`;
        }).join('') || `<div class="guild-empty sx-panel"><b>${t('NO LOCAL GUILD DESK')}</b><p>${t('This port relays contracts but does not register new members.')}</p></div>`}
        </div>
      </div>
    `;
    }
    renderBountyRegistry() {
        // The cleared-warrant registry: every callsign the player has taken down,
        // newest first, with the pinned profile so the board remembers what each
        // name meant to fight. Ace warrants paid bonus rep when they fell.
        const entries = Object.entries(this.save.world.registry ?? {})
            .sort((a, b) => (b[1].clearedAt ?? 0) - (a[1].clearedAt ?? 0))
            .slice(0, 6);
        return `
      <div class="registry-list">
        <span class="eyebrow">${t('CONFIRMED CALLSIGNS')}</span>
        ${entries.length ? entries.map(([callsign, entry]) => `
          <div class="registry-row"><b>${escapeHtml(callsign)}</b><small>${entry.tier ? `${t(TIER_LABELS[entry.tier] ?? entry.tier)} ${t(TEMPERAMENT_LABELS[entry.temperament] ?? entry.temperament)}` : t('Unnamed target')}${entry.count > 1 ? ` ×${entry.count}` : ''}</small></div>`).join('')
        : `<p class="registry-empty">${t('No confirmed kills. The board remembers the names you clear.')}</p>`}
      </div>
    `;
    }
    portraitImage(personId, personName, faction, portraitIndex) {
        const source = barPortrait(personId) ?? NPC_PORTRAIT_BY_ID[personId] ?? this.encounterPortraitSource(faction, personName, portraitIndex);
        if (!source) {
            const initials = personName.split(/\s+/).slice(0, 2).map((part) => part[0] ?? '').join('').toUpperCase();
            return `<span class="avatar generated-avatar" aria-label="${t('Portrait of {name}', { name: escapeHtml(personName) })}">${escapeHtml(initials)}</span>`;
        }
        return `<img class="avatar" src="${source}" alt="${t('Portrait of {name}', { name: personName })}" draggable="false">`;
    }

    locationIllustration(locationId, screen = 'concourse') {
        const location = LOCATIONS[locationId];
        const label = screen === 'bar'
            ? `${location.name} · ${t(socialVenueKey(location))}`
            : screen === 'market'
                ? t('{name} market', { name: location.name })
                : location.name;
        const art = ACTIVE_DOCK_ART_BY_LOCATION[dockArtId(locationId)];
        if (art) {
            const source = VESPER_HOVER_PREVIEW && locationId === 'vesper' && screen === 'concourse'
                ? './art/locations/simplified/vesper-preview.webp'
                : (screen === 'concourse' ? art.concourse : ACTIVE_DOCK_ART_BY_LOCATION[location.serviceArt ?? dockArtId(locationId)]?.[screen]) ?? art.concourse;
            return `<img ${screen==='concourse'?'data-concourse-plate':''} src="${source}" alt="${escapeHtml(label)}" draggable="false">`;
        }
        const screenLabel = screen === 'bar' ? t(socialVenueKey(location)) : screen === 'market' ? t('MARKET') : t('CONCOURSE');
        return `<div class="procedural-location-plate system-${escapeHtml(location.systemId ?? 'helios-verge')}" style="--plate-accent:${escapeHtml(location.accent ?? '#80b7c8')};--plate-secondary:${escapeHtml(location.secondary ?? '#182b36')}" role="img" aria-label="${escapeHtml(location.name)} · ${escapeHtml(screenLabel)}"><span>${escapeHtml(location.shortName)}</span><b>${escapeHtml(screenLabel)}</b><i aria-hidden="true"></i></div>`;
    }
    clearSpacePickups() {
        this.spacePickupQueue=[];this.spacePickupReceipt=undefined;
        this.el('#space-pickup-receipt')?.remove();
        this.elementCache?.delete('#space-pickup-receipt');
        this.el('.cockpit-screen-own .screen-ship-layout')?.classList.remove('has-space-pickup');
    }
    queueSpacePickup(entry) {
        const quantity=Math.floor(entry.quantity??1);
        if(!Number.isFinite(quantity)||quantity<=0)return;
        // Saved equipment records hold identity/stats, not display names.
        // Resolve the same catalogue definition used by the inventory first.
        const definition=entry.kind==='equipment'?(OUTFIT_ITEMS[entry.item?.id]??OUTFIT_ITEMS[entry.item?.baseId]):entry.kind==='drone'?OUTFIT_ITEMS[entry.type+'-drone']:undefined;
        const item=definition?{...definition,...(entry.kind==='equipment'?entry.item:{}),baseName:definition.baseName??definition.name}:undefined;
        const commodity=entry.kind==='cargo'?COMMODITIES[entry.tutorialRecorder||storyCargo[entry.commodity]?'electronics':entry.commodity]:undefined;
        if(!item&&!commodity)return;
        const key=storyCargo[entry.commodity]?entry.commodity:entry.tutorialRecorder?'mission:flight-recorder':commodity?'cargo:'+commodity.id:entry.kind+':'+(entry.item?.id??entry.type);
        const queue=this.spacePickupQueue??=[];
        const current=this.spacePickupReceipt;
        const existing=current?.key===key&&current.until>(this.save?.world.time??0)?current:queue.find(p=>p.key===key);
        if(existing){existing.quantity+=quantity;existing.markup=undefined;if(existing===current)existing.until=this.save.world.time+5;return;}
        // Bound transient presentation only; the actual cargo is already saved.
        if(queue.length>=32)queue.shift();
        // Rare and better finds jump the queue and stay up longer.
        const rank=item&&entry.kind==='equipment'?rarityRank(item.rarity):0;
        const receipt={key,quantity,item,rank,commodity:commodity?.id,name:storyCargo[entry.commodity]?t(storyCargo[entry.commodity]):entry.tutorialRecorder?t('Recorder'):commodity?t(commodity.name):equipmentName(item)};
        if(rank>=2)queue.unshift(receipt);else queue.push(receipt);
    }
    updateSpacePickup() {
        if (!this.spacePickupReceipt && !this.spacePickupQueue?.length) return;
        const layout=this.el('.cockpit-screen-own .screen-ship-layout');if(!layout)return;
        const now=this.save?.world.time??0;
        const blocked=this.isModalOpen||this.save?.player.dockedAt;
        let receipt=this.spacePickupReceipt;
        if(!blocked&&(!receipt||now>=receipt.until)){
            receipt=this.spacePickupReceipt=this.spacePickupQueue?.shift();
            if(receipt)receipt.until=now+(receipt.rank>=2?8:5);
        }
        const visible=Boolean(receipt&&!blocked&&receipt.until>now);
        layout.classList.toggle('has-space-pickup',visible);
        let panel=this.el('#space-pickup-receipt');
        if(!panel&&visible){panel=document.createElement('div');panel.id='space-pickup-receipt';panel.className='space-pickup-receipt';panel.setAttribute('role','status');panel.setAttribute('aria-live','polite');layout.appendChild(panel);this.elementCache?.delete('#space-pickup-receipt');}
        if(!panel)return;
        if (panel.hidden !== !visible) panel.hidden = !visible;
        if(visible){
            if(!receipt.markup)receipt.markup=`${receipt.item?equipmentIcon(receipt.item):commodityIcon(receipt.commodity)}<b>+${formatNumber(receipt.quantity)}</b>${receipt.rank>=2?`<small class="space-pickup-rarity">${escapeHtml(t(EQUIPMENT_RARITIES[receipt.item.rarity].name))}</small>`:''}<span>${escapeHtml(receipt.name)}</span>`;
            if(panel.receiptMarkup!==receipt.markup){panel.innerHTML=receipt.markup;panel.receiptMarkup=receipt.markup;panel.title=`+${receipt.quantity} ${receipt.name}`;panel.setAttribute('aria-label',panel.title);panel.style?.setProperty('--item-color',EQUIPMENT_RARITIES[receipt.item?.rarity??'common']?.color??'currentColor');if(panel.dataset)panel.dataset.rarity=receipt.rank>=2?receipt.item.rarity:'';}
        }
    }
    // Reading innerWidth forces style and layout on mobile viewports. The HUD
    // needs it on every update, so keep it until the next resize.
    hudViewportWidth() {
        return this.hudWidth ??= globalThis.innerWidth;
    }
    updateHud(model) {
        this.lastHud = model;
        this.root.classList.toggle('is-multiplayer', Boolean(model.multiplayer));
        this.updateSpeakerBracket(model.speaker);
        this.droneHud = this.droneHudSnapshot(model);
        this.setCockpitShip(model.shipId);
        if(model.flightPanel || this.lessonPanel)this.updateFlightPanel(model.flightPanel,model.flightPad);
        if(model.flightCue || this.flightInstrument)this.updateFlightCue(model.flightCue,model.flightPad);
        this.updateSpacePickup();
        const setText = (selector, value) => setHudText(this.el(selector), value);
        const setBar = (selector, value) => setHudBar(this.el(selector), value);
        // A fixed label and footprint keep drive activity out of the canopy.
        setHudAttribute(this.el('[data-touch-throttle]'), 'data-coast',
            !model.canCoast ? 'off' : model.coasting ? 'active' : 'ready');
        const card = this.el('#hyperdrive-card');
        if (card) {
            setHudAttribute(card, 'data-hyperdrive-ready', !model.raceControl && model.hyperdriveReady ? 'true' : 'false');
            setHudAttribute(card, 'data-interaction', model.interaction ? 'true' : 'false');
            const driveDisabled = Boolean(model.raceControl || (model.multiplayer && !model.wingCall) || (model.interaction && !model.hyperdriveReady));
            if (card.disabled !== driveDisabled) card.disabled = driveDisabled;
            const progress = Math.round((model.confirmProgress || 0)*100);
            if (this.confirmProgress !== progress) {
                this.confirmProgress = progress;
                card.style.setProperty('--commit-fill',progress+'%');
            }
            setText('#hyperdrive-card b', model.interaction ?? (model.raceControl ? t(model.raceControl) : model.multiplayer ? model.wingCall??model.disabledCall??t('JUMP OFF') : 'HYPERDRIVE'));
            setHudAttribute(card, 'aria-label', model.interaction ?? (model.raceControl ? t(model.raceControl) : model.multiplayer ? model.wingCall??model.disabledCall??t('Hyperdrive disabled') : t('Hyperdrive: engage jump to nav point')));
        }
        // The own monitor shows the latest recorder entry or an active warning.
        const renderTicker = (selector, entry) => {
            const ticker = this.el(selector);
            if (!ticker)
                return;
            let line = ticker.querySelector('.ticker-line');
            if (!line) {
                line = document.createElement('span');
                line.className = 'ticker-line';
                ticker.appendChild(line);
            }
            const message = entry?.message ?? '';
            if (line.title !== message || line.dataset.summary !== (entry?.summary ?? '')) {
                // Instrument notices must be complete words. Longer messages are
                // available through the monitor's existing ship-menu action.
                const shortNotices = {
                    [t('CAPACITOR LOW')]: t('LOW ENERGY'),
                    [t('NO MISSILE RACK INSTALLED')]: t('NO LAUNCHER'),
                    [t('NO WEAPON INSTALLED')]: t('NO WEAPON'),
                    [t('FIRE GROUP EMPTY')]: t('GROUP EMPTY'),
                };
                const label = entry?.summary || shortNotices[message] || (message.startsWith('+') || message.length <= 16 ? message
                    : `${t(entry?.tone === 'danger' || entry?.tone === 'warning' ? 'ALERT LOG' : 'EVENT LOG')} ›`);
                if (line.textContent !== label)
                    line.textContent = label;
                line.title = message;
                line.dataset.summary = entry?.summary ?? '';
            }
            setHudAttribute(ticker, 'data-tone', entry?.tone ?? 'info');
            ticker.classList.toggle('is-visible', Boolean(entry));
        };
        // Short-lived own-ship notices used to replace the cargo value inside
        // one third of the telemetry row. Messages such as CAPACITOR LOW or a
        // full weapon name were reduced to a few unreadable letters there.
        // The full-width event line is the cockpit's dedicated message lane.
        const ownStatus = model.ownMonitorStatus
            ? {
                message: model.ownMonitorStatus,
                summary: model.ownMonitorSummary,
                tone: String(model.ownMonitorStatus).startsWith('+') ? 'success' : 'warning',
            }
            : this.currentEntry(this.recentEvents);
        // A live count clears on reacquisition. Never let a stale log entry
        // tell the pilot they're hidden, or cover a weapon or missile warning.
        const hiding = model.surveyEscapeSeconds > 0 && (!ownStatus || ownStatus.tone === 'info');
        renderTicker('#screen-event-ticker', hiding ? {
            message: t('Stay dark. Don’t fire, boost or send a radar pulse.'),
            summary: t('HIDDEN · {seconds}s',{seconds:model.surveyEscapeSeconds}),
            tone: 'info',
        } : ownStatus);
        const link=model.rescueLink?Math.min(16,Math.ceil(model.rescueLink*16)):0;
        if(link!==(this.linkCells??0)){
            const ticker=this.el('#screen-event-ticker');
            ticker?.classList.toggle('is-linking',link>0);
            ticker?.style.setProperty('--charge',link*6.25+'%');
            this.linkCells=link;
        }
        // The patrol reply chip: visible while a cordon pilot is still waiting
        // for the courtesy, with the window ticking down.
        const patrolReply = this.el('#patrol-reply-chip');
        if (patrolReply) {
            const wasHidden=patrolReply.classList.contains('is-hidden');
            patrolReply.classList.toggle('is-hidden', !model.patrolReply);
            if(wasHidden!==!model.patrolReply)this.scheduleCommsFit();
            if (model.patrolReply) {
                const label = model.patrolReply.inspection
                    ? this.adventureLabel('FUNK', 'HAIL')
                    : t('REPLY');
                if (patrolReply.firstChild?.nodeType === 3 && patrolReply.firstChild.textContent !== `${label} `)
                    patrolReply.firstChild.textContent = `${label} `;
                patrolReply.setAttribute('aria-label', model.patrolReply.inspection
                    ? this.adventureLabel('Kontrollfunk öffnen', 'Open patrol inspection comms')
                    : t('Reply to the patrol greeting'));
                const timer = this.el('#patrol-reply-timer');
                setHudText(timer, String(model.patrolReply.seconds));
            }
        }
        // Weapon readout on the own-ship monitor: mounted gun name and ammo,
        // plus the selected launcher magazine on desktop. Phones carry that
        // launcher readout in the separate ordnance selector beside MISSILE.
        const weaponReadout = this.el('#screen-own-weapon');
        if (weaponReadout) {
            const weapon = model.weapon;
            weaponReadout.classList.toggle('is-visible', Boolean(weapon));
            setHudAttribute(weaponReadout, 'data-venting', weapon?.venting ? 'true' : 'false');
            if (weapon) {
                const groupPrefix = weapon.group ? `${weapon.group==='ALL'?t(this.hudViewportWidth()<=900?'All':'FIRE ALL'):weapon.group} · ` : '';
                const displayName = `${groupPrefix}${weapon.name}`;
                setText('#screen-own-weapon-name', displayName);
                setText('#screen-own-weapon-ammo', weapon.ammo
                    ? String(weapon.ammo.current)
                    : weapon.recharging ? t('CHARGING') : '⚡');
                const launcher = model.launcher;
                setText('#screen-own-launcher', launcher ? `${launcher.displayCode ?? launcher.shortCode} ${launcher.current}/${launcher.capacity}` : '');
                setHudTitle(weaponReadout, `${t('Switch fire group — press X or tap')} · ${weapon.fullName ?? weapon.name}${launcher ? ` · ${launcher.name} ${launcher.current}/${launcher.capacity} · ${t('Cycle launcher — press L or tap')}` : ''}`);
            }
            else {
                setText('#screen-own-weapon-name', '');
                setText('#screen-own-weapon-ammo', '');
                setText('#screen-own-launcher', '');
                setHudTitle(weaponReadout, t('Switch fire group — press X or tap'));
            }
        }
        // Race strip: compact circuit telemetry on the own-ship monitor while
        // an entry is on the grid or running. The travel leg hides the strip —
        // its boxed row read as a stray overlay card (user report), and the
        // approach is now carried by the world gate marker, the radar blip,
        // and the lockable nav-map contact. The strip rides a band the own
        // monitor reserves permanently at its foot, so it can never print
        // over the hull outline or the bars — and its appearance never
        // shifts the layout (stable positions).
        this.root?.classList.toggle('is-racing',['countdown','running'].includes(model.race?.phase)||Boolean(this.save?.player.raceReturn));
        const raceStrip = this.el('#screen-race-strip');
        if (raceStrip) {
            const race = model.race;
            const stripLive = Boolean(race) && race.phase !== 'travel';
            raceStrip.classList.toggle('is-visible', stripLive);
            setHudAttribute(raceStrip, 'data-phase', race?.phase ?? '');
            if (stripLive) {
                const label = this.el('#screen-race-label');
                const value = this.el('#screen-race-value');
                const clock = (seconds) => {
                    const total = Math.max(0, Math.floor(seconds));
                    const tenths = Math.floor((Math.max(0, seconds) - total) * 10);
                    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}.${tenths}`;
                };
                if (label && value) {
                    if (race.phase === 'countdown') {
                        setHudText(label, t('{course} · GRID', { course: race.title.toUpperCase() }));
                        setHudText(value, t('T-{seconds}', { seconds: race.seconds }));
                    }
                    else if (race.phase === 'finished') {
                        setHudText(label, t('FINISH · {rank}', { rank: race.rankLabel }));
                        setHudText(value, race.personalBest ? t('NEW PB · {time}', { time: clock(race.time) }) : clock(race.time));
                    }
                    else {
                        // Running label drops the course title — mid-race the
                        // pilot knows the course; "TOR 3/13" + rank + clock is
                        // the information that must never clip (BUG-21).
                        const shortcut = race.shortcut
                            ? t('CUT {n}/{total}', { n: race.shortcut.gate, total: race.shortcut.gateCount })
                            : t('GATE {n}/{total}', { n: race.gate, total: race.gateCount });
                        setHudText(label, race.draft > 0.15 ? `${shortcut} · ${t('DRAFT')}` : shortcut);
                        setHudText(value, Number.isFinite(race.splitDelta) && (race.splitAge ?? 99) < 2.2
                            ? `${race.rankLabel} · ${t('PB {delta}', { delta: `${race.splitDelta <= 0 ? '−' : '+'}${Math.abs(race.splitDelta).toFixed(1)}` })}`
                            : `${race.rankLabel} · ~${race.gap>=0?'+':'−'}${Math.abs(race.gap??0).toFixed(1)}s`);
                    }
                    setHudTitle(raceStrip, `${label.textContent} · ${value.textContent}`);
                }
            }
            else
                setHudTitle(raceStrip, '');
        }
        setText('#hud-zone', model.zone.toUpperCase());
        setText('#hud-mode', model.mode.toUpperCase());
        const speed = Math.round(model.speed);
        const maxSpeed = Math.round(model.maxSpeed);
        this.updateDevice(model.device);
        const cm=this.el('#screen-cm');
        if(cm && this.lastCmStatus!==model.cmStatus){
            this.lastCmStatus=model.cmStatus;
            cm.hidden=model.cmStatus===undefined;
            cm.dataset.fired=String(model.cmStatus==='flares');
            setHudText(cm,model.cmStatus==='flares'?t('CM FLARES'):model.cmStatus?t('CM {seconds}s',{seconds:model.cmStatus}):t('CM READY'));
        }
        const speedValue = this.el('#screen-own-speed');
        const speedLimit = this.el('#screen-own-max-speed');
        if (speedValue && speedLimit) {
            setHudText(speedValue, String(speed));
            setHudText(speedLimit, `/${maxSpeed}`);
            const speedCell = speedValue.parentElement;
            // Four-digit hyperdrive values do not fit beside another
            // four-digit maximum in the narrow physical phone monitor. Keep
            // the live speed full-size there; the equal limit is redundant.
            speedCell?.classList.toggle('is-wide-speed', Math.max(Math.abs(speed), Math.abs(maxSpeed)) >= 1000);
            const speedLabel = `${t('SPEED')} ${speed} / ${maxSpeed}`;
            setHudAttribute(speedCell, 'aria-label', speedLabel);
            setHudTitle(speedCell, speedLabel);
        }
        const raceDriveLive=model.race?.phase==='running'&&Number.isFinite(model.race.boost);
        const stabilizer=raceDriveLive&&model.race.stabilizerTime>0;
        const driveLabel=stabilizer?t('STABILIZER'):t(model.race?.racingHull?'THRUST':'BOOST');
        // The snare shares the throttle cell, leaving the BREAK cue free.
        const snared = !raceDriveLive && model.snareSeconds > 0;
        const label = snared ? t('SNARED') : raceDriveLive ? driveLabel : t('THR');
        setText('#screen-own-drive-label', label);
        setHudAttribute(this.el('#screen-own-drive-label'), 'data-short', stabilizer ? 'STAB' : snared || raceDriveLive ? label : 'THR');
        setText('#screen-own-drive',snared ? `${model.snareSeconds}s` : stabilizer?`${Math.ceil(model.race.stabilizerTime)}s`:Math.round(raceDriveLive?model.race.boost*100:(model.throttle??0)*100).toString());
        const boostValue=this.el('#screen-own-drive');
        if (boostValue) {
            setHudAttribute(boostValue, 'data-boost', stabilizer ? 'stabilizer' : snared || raceDriveLive && model.race.boostLocked ? 'recovering' : '');
            setHudText(boostValue.nextElementSibling, stabilizer || snared ? '' : '%');
        }
        const standoff = this.el('#screen-standoff');
        if (standoff) {
            standoff.classList.toggle('is-visible', Boolean(model.standoff));
            if (model.standoff) {
                const demand = this.el('#screen-standoff-demand');
                const timer = this.el('#screen-standoff-timer');
                setHudText(demand, model.standoff.kind === 'credits' ? t('PAY {label}', { label: model.standoff.label }) : t('DROP {label}', { label: model.standoff.label }));
                setHudText(timer, String(model.standoff.seconds));
                setHudTitle(standoff, `${demand?.textContent ?? ''} · ${timer?.textContent ?? ''}`);
            }
            else
                setHudTitle(standoff, '');
        }
        this.drawBearing(model.bearing);
        this.drawRadar(model.contacts, model.radarRings, model.searchRings, model.radarWarp, model.pulseRemaining, model.radarScale, model.pulseExposure, model.radarCombat);
        setBar('#screen-own-shield', percent(model.shield, model.maxShield));
        setBar('#screen-own-energy', percent(model.energy, model.maxEnergy));
        setBar('#screen-own-hull', percent(model.hull, model.maxHull));
        this.updateMissionMarkers(model.missionMarkers);
        this.updateTarget(model.target, model.mode, this.droneHud, model);
        this.updateDroneTelemetry(model);
        this.drawHullOutline(this.ownHullCanvas, model.playerVariant ?? 'kestrel', 0, 'rgba(111, 216, 236, 0.9)', false, model.missiles, model.maxMissiles, model.systemFault, model.onBypass);
        const marker=this.el('#race-flight-vector');
        if(marker){marker.classList.toggle('is-hidden',!model.raceVector);if(model.raceVector){marker.style.left=`${model.raceVector.x}px`;marker.style.top=`${model.raceVector.y}px`;marker.style.transform=`translate(-50%,-50%) rotate(${model.raceVector.angle}deg)`;marker.classList.toggle('is-edge',model.raceVector.edge);}}
        const boostLabel = t(model.raceControl ? 'Thrust — hold' : 'Afterburner — hold');
        for (const button of this.boostButtons) setHudAttribute(button, 'aria-label', boostLabel);
    }
    updateMissionMarkers(markers=[]) {
        const layer=this.el('#mission-markers');
        if(!layer)return;
        while(layer.children.length<markers.length)
            layer.insertAdjacentHTML('beforeend','<i></i>');
        for(let i=0;i<layer.children.length;i++){
            const element=layer.children[i],m=markers[i];
            if(element.hidden===Boolean(m))element.hidden=!m;
            if(!m)continue;
            element.classList.toggle('edge',m.angle!=null);
            if (element.dataset.callsign!==m.callsign) {
                if (m.callsign) element.dataset.callsign=m.callsign;
                else delete element.dataset.callsign;
            }
            element.style.transform=`translate(${Math.round(m.x)}px,${Math.round(m.y)}px)`;
            if(m.angle!=null)element.style.setProperty('--bearing',`${m.angle}deg`);
        }
    }
    updateTarget(target, mode = this.lastHud?.mode ?? 'combat', drones, model) {
        const contents = this.el('#screen-target-contents');
        if (contents) {
            contents.classList.toggle('is-hidden', !target?.contents);
            setHudText(this.el('#screen-target-contents b'), target?.contents?.material ?? '');
            setHudText(this.el('#screen-target-contents span'), target?.contents?.detail ?? '');
        }
        const capital=Boolean(target?.capitalClass||target?.capitalSubtarget);
        const readout = this.el('#screen-target-readout');
        readout.classList.toggle('is-capital-warning',capital&&(target.capitalTorpedoWarning||!target.capitalDisarmed&&['CHARGING','SALVO'].includes(target.capitalAttack)));
        const driveNotice = !model?.monitorStatus && model?.hyperdriveStatus;
        const reward = Boolean(model?.monitorStatus) && model.monitorTone === 'reward';
        readout.classList.toggle('is-alert', Boolean(model?.monitorStatus) && !reward && model.monitorTone !== 'signal');
        readout.classList.toggle('is-passage-signal', model?.monitorTone === 'signal' || (!model?.monitorStatus && !driveNotice && !!target?.description));
        readout.classList.toggle('is-reward', reward);
        readout.classList.toggle('is-hyperdrive-status', Boolean(driveNotice));
        readout.classList.toggle('is-dock-prompt', Boolean(model?.dockPrompt && !model.monitorStatus && !driveNotice));
        // Choose the visible readout before publishing it. An alert or race
        // clock can own this line for many frames while the target moves.
        const help=!model?.monitorStatus && !driveNotice && this.flightPrompt;
        readout.classList.toggle('is-flight-help',Boolean(help));
        let line = model?.monitorStatus || driveNotice || help || model?.dockPrompt;
        const raceClock = model?.race?.phase === 'running' && !model.monitorStatus && !driveNotice;
        if (raceClock) {
            const seconds = Math.floor(model.race.time), delta = model.race.sectorDelta;
            line = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2,'0')}${Number.isFinite(delta) ? ` · Δ ${delta <= 0 ? '−' : '+'}${Math.abs(delta).toFixed(1)}s` : ''}`;
        } else if (!line && (target?.surrendered || target?.derelict)) {
            line = target.readout;
        } else if (!line && capital) {
            line = capitalWarning(target);
        } else if (!line) {
            line = target?.readout ?? '—';
            if (target?.kind === 'ship') line = line.replace(/\s*·\s*[\d.,]+\s*\/\s*[\d.,]+\s*km\s*$/i, '');
        }
        setHudText(readout, line);
        setHudTitle(readout, raceClock ? t('Race time · Sector gain / loss') : line === '—' ? '' : line);
        const subtarget=this.el('#capital-subtarget');
        subtarget?.classList.toggle('is-hidden',!target?.capitalSubtarget);
        this.targetLayout?.classList.toggle('has-capital-target',capital);
        this.targetScreen?.classList.toggle('has-capital-target',capital);
        this.targetScreen?.classList.toggle('has-passage-signal', !!target?.signalMark);
        this.targetScreen?.classList.toggle('has-discovery', Boolean(target?.mail || target?.incident || target?.fieldExit));
        this.targetScreen?.classList.toggle('is-charted', target?.signalMark === '✓');
        this.targetScreen?.classList.toggle('has-corvette-target',Boolean(target?.trafficCapital));
        this.targetScreen?.classList.toggle('has-capital-controls',!!target?.capitalSubtarget);
        if(target?.capitalSubtarget){
            const mount=target.capitalMount;
            const label=Number.isInteger(mount)?t(target.capitalSelectedLabel):t('HULL');
            const compact=target.capitalCompact?t(target.capitalCompact):label;
            const selected=Number.isInteger(mount);
            const health=selected?Math.max(0,Math.min(100,Math.ceil(100*(target.capitalSelected??0)/Math.max(1,target.capitalSelectedMax??1)))):undefined;
            setHudText(this.el('#capital-subtarget-label'), compact);
            setHudText(this.el('#capital-subtarget-health'), selected ? (health === 0 ? t('OFF') : health + '%') : '');
            subtarget.classList.toggle('is-disabled-component',health===0);
            setHudTitle(subtarget, t('Choose a subsystem or hull'));
            setHudAttribute(subtarget, 'aria-label', `${subtarget.title}: ${label}${selected?' '+health+'%':''}`);
        }
        const bracket = this.el('#target-bracket');
        const progress=(target?.kind==='ship'||target?.kind==='drone')?(model?.rackProgress??0):0;
        // Missile lock, old-school: the bracket stays put in its own colour
        // while four chevrons slide in from each side and seat on the box.
        if(bracket){
            bracket.classList.toggle('chart-fix',Boolean(target?.chartFix));
            bracket.classList.toggle('squad-focus',Boolean(target?.squadFocus));
            bracket.classList.toggle('subsystem',Number.isInteger(target?.capitalMount));
            bracket.classList.toggle('guns-in-range',Boolean(target?.gunRange));
            bracket.classList.toggle('guns-full-range',target?.gunRange==='full');
            const gap=progress===1 ? 0 : Math.max(1,Math.round((1-progress)*28));
            if(this.rackLockGap!==gap){bracket.style.setProperty('--lock-gap',gap+'px');this.rackLockGap=gap;}
            bracket.classList.toggle('rack-locking',progress>0);
            bracket.classList.toggle('rack-locked',progress===1);
        }
        const edgePointer = this.el('#target-edge-pointer');
        // The target monitor carries the lock (name, bars, distance) — the old
        // top-right target panel was redundant with it and is gone.
        if (!target) {
            setHudText(this.el('#screen-target-distance'), '—');
            this.setTargetScreenValue(undefined);
            this.updateWeaponButtons(undefined, mode, drones);
            this.targetLayout?.classList.toggle('is-clip-flash', false);
            for (const marker of [bracket, edgePointer]) {
                marker?.classList.toggle('is-hidden', true);
                marker?.classList.toggle('is-hostile', false);
                marker?.classList.toggle('is-surrendered', false);
            }
            return;
        }
        const hostile = Boolean(target.hostile);
        if(bracket){
            if(target.kind==='ship'||target.kind==='drone')bracket.style.setProperty('--target-relation-color',relationColor(target.relation));
            else if(target.kind==='pickup' && hostile)bracket.style.setProperty('--target-relation-color',relationColor('hostile'));
            else bracket.style.removeProperty('--target-relation-color');
        }
        const surrendered = target.kind === 'ship' && target.surrendered;
        bracket?.classList.toggle('is-hostile', hostile);
        bracket?.classList.toggle('is-surrendered', surrendered && !hostile);
        edgePointer?.classList.toggle('is-hostile', hostile);
        edgePointer?.classList.toggle('is-surrendered', surrendered && !hostile);
        setHudText(this.el('#screen-target-distance'), `${formatNumber(target.distance)} km`);
        this.setTargetScreenValue(target);
        this.updateWeaponButtons(target, mode, drones);
        // A clipped NPC flashes its outline on the target monitor for a beat.
        this.targetLayout?.classList.toggle('is-clip-flash', Boolean(target.clipFlash));
        if (bracket && target.onScreen && target.screenX !== undefined && target.screenY !== undefined) {
            bracket.style.transform = `translate(${target.screenX}px, ${target.screenY}px)`;
            bracket.classList.toggle('is-hidden', false);
            bracket.classList.toggle('behind-frame', Boolean(target.behindFrame));
        }
        else {
            bracket?.classList.toggle('is-hidden', true);
        }
        if (target.edge && edgePointer) {
            edgePointer.style.transform = `translate(${target.edge.x}px, ${target.edge.y}px)`;
            const arm = this.el('#target-edge-pointer i');
            if (arm)
                arm.style.transform = `rotate(${target.edge.angleDeg}deg)`;
            setHudText(this.el('#target-edge-pointer span'), `${Math.round(target.distance)} km`);
            edgePointer.classList.toggle('is-hidden', false);
        }
        else {
            edgePointer?.classList.toggle('is-hidden', true);
        }
    }
    // Torpedo diamonds (+ lead dot) and inbound rounds (ring or edge chevron).
    // DOM writes only when a marker's drawn state changes.
    updateOrdnanceMarkers(entries,count) {
        const layer=this.ordnanceMarkerLayer??=this.el('#ordnance-markers');
        if(!layer)return;
        for(let i=0;i<ORDNANCE_MARKER_LIMIT;i++){
            const mark=layer.children[i],dot=layer.children[ORDNANCE_MARKER_LIMIT+i],e=entries[i],on=i<count,leadOn=on&&e.lead;
            if(mark.hidden===on)mark.hidden=!on;
            if(dot.hidden===leadOn)dot.hidden=!leadOn;
            if(!on)continue;
            const x=Math.round(e.x),y=Math.round(e.y),angle=e.edge?Math.round(e.angle):0;
            const cls=(e.edge?'edge':e.kind)+(e.inbound?' inbound':'');
            if(x!==e.drawnX||y!==e.drawnY||angle!==e.drawnAngle||cls!==e.drawnClass){
                e.drawnX=x;e.drawnY=y;e.drawnAngle=angle;
                if(cls!==e.drawnClass){e.drawnClass=cls;mark.className=cls;}
                mark.style.transform=`translate(${x}px,${y}px)${e.edge?` rotate(${angle}deg)`:''}`;
            }
            if(leadOn){
                const lx=Math.round(e.leadX),ly=Math.round(e.leadY);
                if(lx!==e.drawnLeadX||ly!==e.drawnLeadY){e.drawnLeadX=lx;e.drawnLeadY=ly;dot.style.transform=`translate(${lx}px,${ly}px)`;}
            }
        }
    }
    // A finished flash must drop its class. Otherwise the animation replays
    // whenever the cockpit is shown again (BREAK on undocking).
    cueFlash(el) {
        if(!el)return;
        el.classList.remove('is-on');
        void el.offsetWidth;
        el.classList.add('is-on');
        if(!el.dataset.flashEnd){
            el.dataset.flashEnd='1';
            el.addEventListener('animationend',()=>el.classList.remove('is-on'));
            el.addEventListener('animationcancel',()=>el.classList.remove('is-on'));
        }
    }
    showRangeCue(title,detail) {
        const card=this.rangeCueEl??=this.el('#range-cue');
        const danger=this.breakCueEl??=this.el('#break-cue');
        if(danger.getAnimations().length)return;
        const band=card.firstElementChild;
        band.firstElementChild.textContent=title;
        band.lastElementChild.textContent=detail;
        this.cueFlash(card);
    }
    // BREAK cancels an informational flash, including its dark interval.
    flashBreakCue() {
        this.rangeCueEl?.classList.remove('is-on');
        this.cueFlash(this.breakCueEl??=this.el('#break-cue'));
    }
    updateCapitalMarkers(entries,count,ship) {
        const layer=this.capitalMarkerLayer??=this.el('#capital-markers');
        layer.classList.toggle('is-hostile',!!ship?.hostile);
        layer.classList.toggle('is-surrendered',!!ship?.surrendered&&!ship?.hostile);
        for(let i=0;i<layer.children.length;i++){
            const node=layer.children[i],e=entries[i],visible=i<count&&e.opacity>0;
            if(node.hidden===visible)node.hidden=!visible;
            if(!visible)continue;
            const marked=ship?.squadMark===i;
            if(marked!==!!e.drawnMark){e.drawnMark=marked;node.classList.toggle('is-marked',marked);}
            const x=Math.round(e.screen.x),y=Math.round(e.screen.y),opacity=Math.round(e.opacity*1000);
            if(x!==e.drawnX||y!==e.drawnY||e.diamond!==e.drawnDiamond){
                e.drawnX=x;e.drawnY=y;e.drawnDiamond=e.diamond;
                node.classList.toggle('diamond',e.diamond);
                node.style.transform=`translate(${x}px,${y}px)${e.diamond?' rotate(45deg)':''}`;
            }
            if(opacity!==e.drawnOpacity){e.drawnOpacity=opacity;node.style.opacity=opacity/1000;}
        }
    }
    updateDroneTelemetry(model) {
        const drones = this.droneHud ?? {};
        const bays = Array.isArray(drones.bays) ? drones.bays : [];
        const visible = !!model.target?.mining || (!model.target &&
            (drones.phase==='running'||drones.phase==='recalling') && this.hasMiningDroneBay(drones));
        const screen=this.el('.cockpit-screen-target'),panel=this.el('#screen-drone-telemetry');
        screen?.classList.toggle('has-drone-telemetry',visible);
        panel?.classList.toggle('is-hidden',!visible);
        const setText = (selector, text) => setHudText(this.el(selector), text);
        if (visible && panel) {
            const m=miningInstrument(model,drones),target=model.target;
            const notice=model.monitorStatus||model.hyperdriveStatus||model.dockPrompt;
            setText('#ore-title',m.title);
            setText('#ore-distance',target&&!m.approach?formatNumber(target.distance)+' km':'');
            const sample=this.el('#ore-sample'),commodity=target?.mining?.gold?'gold':'ore';
            if(!m.approach && sample.dataset.ore!==commodity){
                sample.dataset.ore=commodity;
                sample.innerHTML=commodityIcon(commodity);
            }
            setText('#ore-amount',m.value);
            setText('#ore-total',m.total?'/'+m.total:'');
            panel.classList.toggle('is-approaching',!!m.approach);
            panel.classList.toggle('has-quota',!!m.total);
            panel.classList.toggle('is-complete',m.complete);
            panel.classList.toggle('is-full',m.full);
            panel.classList.toggle('has-notice',!!notice);
            if(m.total){
                if(panel.quota!==m.total){
                    panel.quota=m.total;
                    panel.style.setProperty('--ore-step',100/Math.min(12,m.total)+'%');
                }
                setHudBar(this.el('#ore-stowed'),100*m.delivered/m.total);
                setHudBar(this.el('#ore-pending'),100*(m.delivered+m.pending)/m.total);
            }
            setText('#screen-drone-state',notice||m.status);
            setText('#screen-drone-cargo',notice?'':m.hold);
            setHudTitle(panel,[target?.readout,drones.readout,t('HOLD {cargo}/{capacity}',{cargo:Math.round(model.cargo??0),capacity:model.cargoCapacity??'—'})].filter(Boolean).join(' · '));
        }
        let operational = 0, pdcBays = 0;
        for (const bay of bays) {
            if (bay.mode !== 'pdc') continue;
            pdcBays++;
            operational += bay.operational ?? 0;

        }
        const pdc = this.el('#screen-own-drone-pdc');
        const minersActive = !visible && (drones.phase === 'running' || drones.phase === 'recalling');
        pdc?.classList.toggle('is-hidden', !pdcBays && !minersActive);
        if (minersActive && !pdcBays) {
            setText('#screen-own-drone-pdc', t(drones.operational===1 ? '1 DRONE · +{inbound} ORE' : '{count} DRONES · +{inbound} ORE', { count: drones.operational ?? 0, inbound: drones.inboundCargo ?? 0 }));
            this.el('#screen-own-weapon')?.classList.add('is-visible');
        }
        if (pdcBays) {
            setText('#screen-own-drone-pdc', `${t(drones.pdcPolicy === 'stow' ? 'PDC STOW' : 'PDC DEFEND')} ${operational}/${pdcBays}`);
            this.el('#screen-own-weapon')?.classList.add('is-visible');
        }
    }
    updateDevice(device) {
        const button=this.el('#touch-device');
        if(!button)return;
        const kind=!device?'':device.tool??(device.shield?'shield':'decoy');
        if(button.dataset.device!==kind){
            button.dataset.device=kind;
            button.hidden=!kind;
            this.el('#screen-device').hidden=!kind;
            if(kind)button.setAttribute('aria-label',kind==='repair'?t('Field Repair'):kind==='array'?t('Silent Sweep'):device.shield?t('Emergency Shield Capacitor'):t('Radar Decoy'));
            this.cockpitArtwork?.invalidate();
        }
        const pulsing=!!device?.surge;
        if(button.dataset.pulsing!==String(pulsing)){
            button.dataset.pulsing=String(pulsing);
            this.el('#screen-own-shield')?.classList.toggle('shield-surge',pulsing);
        }
        if(!device)return;
        if(button.dataset.step!==String(device.steps)){
            button.dataset.step=device.steps;
            button.style.setProperty('--ready-angle',((48-device.steps)*7.5)+'deg');
        }
        const seconds=device.seconds?device.seconds+'s':'';
        setHudText(button.querySelector('span'),device.tool?'1':seconds);
        if(button.dataset.ready!==String(device.ready))button.dataset.ready=String(device.ready);
        setHudText(this.el('#screen-device'),'U · '+(seconds || (kind==='repair'?t('REPAIR'):kind==='array'?t('SWEEP'):device.shield?t('SHIELD'):t('DECOY'))));
    }
    updateWeaponButtons(target, mode = this.lastHud?.mode ?? 'combat', hudDrones) {
        const fire = this.el('#touch-fire');
        const missile = this.el('#touch-missile');
        if (!fire || !missile)
            return;
        // Keep the old kind-string shorthand working for debug probes and
        // lightweight callers; normal HUD updates pass the full target model.
        const kindString = typeof target === 'string';
        const kind = kindString ? target : target?.kind;
        const mining = kind === 'asteroid';
        // Target selection can change drone availability before the next full HUD refresh.
        let liveDrones;
        if (!hudDrones) {
            try { liveDrones = this.actions?.miningDrones?.(); } catch { /* Keep the fallback for stale session callbacks. */ }
        }
        const drones = hudDrones ?? liveDrones ?? this.droneHud ?? this.droneHudSnapshot(this.lastHud) ?? {};
        const droneMining = mining;
        const droneAction = drones.action;
        const droneLabel = t(drones.phase === 'running' ? 'RECALL' : drones.phase === 'recalling' ? 'RETURNING' : 'MINE');
        const salvage = kind === 'wreck' && !target?.combatLoot;
        const utility = mining || salvage;
        const launcher = this.lastHud?.launcher;
        const missileCurrent = Math.max(0, Math.floor(Number(launcher?.current) || 0));
        const missileCapacity = Math.max(0, Math.floor(Number(launcher?.capacity) || 0));
        const missileAction = !utility;
        const missileReady = (kind==='ship' || kind==='drone') && launcher?.ready===true && launcher.id!=='prox';
        // Target motion and radar sweeps need fresh HUD frames; these controls
        // change only with their action, magazine, drone state or language.
        // Compare values rather than snapshot identity (each HUD model is new).
        const state = [fire, missile, kind, salvage, drones.phase, droneAction?.ok, droneAction?.label,
            missileCurrent, missileCapacity, missileReady,
            launcher?.name, launcher?.displayCode, launcher?.shortCode, launcher?.index, launcher?.count,
            Boolean(this.save?.player.raceReturn), getLanguage()];
        if (this.weaponButtonState?.length === state.length && state.every((value, index) => value === this.weaponButtonState[index])) return;
        this.weaponButtonState = state;
        fire.classList.remove('is-mining', 'is-surrendered', 'is-recalling');
        fire.classList.toggle('is-salvage', salvage);
        missile.classList.remove('is-scan');
        missile.classList.toggle('is-hidden', salvage);
        missile.classList.toggle('is-mining', mining);
        missile.classList.toggle('is-salvage', salvage);
        missile.classList.toggle('is-recalling', droneMining && drones.phase === 'recalling');
        missile.classList.toggle('is-empty', missileAction && missileCurrent <= 0 && !missileReady);
        missile.classList.toggle('is-ready', missileReady);
        fire.dataset.touchAction = 'fire';
        const charge=launcher?.id==='prox' && !utility;
        missile.dataset.touchAction = droneMining ? 'miningDrones' : charge?'dropCharge':'missile';
        fire.disabled = false;
        fire.title = '';
        missile.disabled = droneMining ? droneAction?.ok !== true : false;
        const showIcon = (button, name) => {
            for (const icon of button.querySelectorAll('svg'))
                icon.classList.toggle('is-hidden', icon.dataset.icon !== name);
        };
        showIcon(fire, salvage ? 'salvage' : 'fire');
        showIcon(missile, droneMining ? 'none' : charge?'proxCharge':'missile');
        const fireText = this.el('#touch-drone-label');
        if (fireText) { fireText.classList.remove('is-hidden'); fireText.textContent = salvage ? t('SALVAGE') : t('FIRE'); }
        let utilityText = missile.querySelector('.touch-utility-label');
        if (!utilityText) {
            utilityText = document.createElement('span');
            utilityText.className = 'touch-utility-label';
            missile.append(utilityText);
        }
        utilityText.textContent = droneMining ? droneLabel : '';
        utilityText.classList.toggle('is-hidden', !droneMining);
        missile.title = droneMining ? droneAction?.label ?? droneLabel : '';
        const launcherCycle = this.el('#touch-launcher-cycle');
        const missileCount = this.el('#touch-missile-count');
        const launcherCode = this.el('#touch-launcher-code');
        if (launcherCycle) {
            launcherCycle.classList.toggle('is-hidden', !missileAction);
            launcherCycle.classList.toggle('is-empty', missileCurrent <= 0);
            launcherCycle.disabled = (launcher?.count ?? 0) <= 1;
            launcherCycle.setAttribute('aria-label', launcher
                ? t('Selected launcher: {name}, {current}/{capacity}. Cycle launcher — press L or tap.', {
                    name: `${launcher.name}${launcher.count > 1 ? ` · ${t('MOUNT {number}', { number: launcher.index + 1 })}` : ''}`,
                    current: missileCurrent,
                    capacity: missileCapacity,
                })
                : t('No launcher installed.'));
        }
        if (missileCount) {
            missileCount.textContent = String(missileCurrent);
        }
        if (launcherCode)
            launcherCode.textContent = launcher?.displayCode ?? launcher?.shortCode ?? '—';
        if(this.save?.player.raceReturn){
            showIcon(fire,'brake');if(fireText)fireText.textContent=t('BRAKE');fire.setAttribute('aria-label',t('Brake — hold'));return;
        }
        fire.setAttribute('aria-label', salvage ? t('Salvage — hold') : t('Fire — hold'));
        missile.setAttribute('aria-label', charge?t('Drop proximity charge'):droneMining ? droneAction?.label ?? droneLabel
                    : launcher
                        ? `${t('Missile')} · ${launcher.name} · ${missileCurrent}/${missileCapacity}`
                        : t('No launcher installed.'));
    }
    setTargetScreenValue(target) {
        const setText = (selector, value) => setHudText(this.el(selector), value);
        const setBar = (selector, value) => setHudBar(this.el(selector), value);
        const clearHull = () => {
            const canvas = this.targetHullCanvas;
            if (canvas && !this.targetOutlineBlank) {
                canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
                this.hullOutlines?.delete(canvas);
                this.targetOutlineBlank=true;
                this.objectOutlineCanvas=undefined;
            }
        };
        const isShip = Boolean(target && target.kind === 'ship');
        // Ships show shield/hull bars; stations, planets, asteroids and wrecks
        // are invulnerable, so the target monitor shows only their outline.
        this.targetLayout?.classList.toggle('no-bars', !(isShip || target?.kind === 'drone'));
        if (!target) {
            setText('#screen-target-name', t('NO LOCK'));
            setHudTitle(this.el('#screen-target-name'), '');
            setBar('#screen-target-shield', 0);
            setBar('#screen-target-hull', 0);
            clearHull();
            return;
        }
        setText('#screen-target-name', (target.signalMark ? target.signalMark + ' ' : '') + (this.hudViewportWidth()<=740&&target.shortName?target.shortName:target.name).toUpperCase());
        setHudTitle(this.el('#screen-target-name'), target.description ?? target.name);
        setBar('#screen-target-shield', percent(target.shield ?? 0, target.maxShield ?? 0));
        setBar('#screen-target-hull', Number.isInteger(target.capitalMount)
            ? percent(target.capitalSelected ?? 0, target.capitalSelectedMax ?? 0)
            : percent(target.hull ?? 0, target.maxHull ?? 0));
        this.targetOutlineBlank=false;
        if (isShip) {
            this.drawHullOutline(this.targetHullCanvas, target.variant ?? 'kestrel', target.heading ?? 0, 'rgba(255, 192, 70, 0.92)', Boolean(target.hostile));
        }
        else {
            this.drawObjectOutline(this.targetHullCanvas, target.objectKind ?? target.kind);
        }
    }
    drawObjectOutline(canvas, kind, accent = 'rgba(255, 192, 70, 0.92)') {
        if (!canvas)
            return;
        const ctx = canvas.getContext('2d');
        const ratio = this.monitorRatio ??= monitorRasterRatio();
        const size = (this.hullCanvasSizes ??= new CanvasSizeCache()).get(canvas);
        const cssW = size.width || 150;
        const cssH = size.height || 110;
        const width = Math.max(1, Math.round(cssW * ratio));
        const height = Math.max(1, Math.round(cssH * ratio));
        // Stations/rocks/planets have fixed schematics. Redrawing and uploading
        // their identical canvas at HUD frequency cannot add information.
        if (this.objectOutlineCanvas===canvas && this.objectOutlineKind===kind
            && this.objectOutlineAccent===accent && canvas.width===width && canvas.height===height)return;
        this.hullOutlines?.delete(canvas);
        this.objectOutlineCanvas=canvas;this.objectOutlineKind=kind;this.objectOutlineAccent=accent;
        if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width;
            canvas.height = height;
        }
        ctx.clearRect(0, 0, width, height);
        const cx = width / 2;
        const cy = height / 2;
        const r = Math.min(width, height) * 0.32;
        ctx.strokeStyle = accent;
        ctx.fillStyle = accent;
        ctx.lineWidth = Math.max(1, ratio);
        if (kind === 'planet') {
            ctx.fillStyle = 'rgba(255, 192, 70, 0.14)';
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = accent;
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(cx - r, cy);
            ctx.lineTo(cx + r, cy);
            ctx.stroke();
            ctx.beginPath();
            ctx.ellipse(cx, cy, r * 1.55, r * 0.42, -0.4, 0, Math.PI * 2);
            ctx.stroke();
        }
        else if (kind === 'station') {
            const n = 6;
            ctx.beginPath();
            for (let i = 0; i < n; i += 1) {
                const a = (i / n) * Math.PI * 2 - Math.PI / 2;
                const x = cx + Math.cos(a) * r;
                const y = cy + Math.sin(a) * r;
                if (i === 0)
                    ctx.moveTo(x, y);
                else
                    ctx.lineTo(x, y);
            }
            ctx.closePath();
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(cx, cy, r * 0.52, 0, Math.PI * 2);
            ctx.stroke();
            for (let i = 0; i < 3; i += 1) {
                const a = (i / 3) * Math.PI - Math.PI / 2;
                ctx.beginPath();
                ctx.moveTo(cx, cy);
                ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
                ctx.stroke();
            }
            ctx.beginPath();
            ctx.arc(cx, cy, r * 0.12, 0, Math.PI * 2);
            ctx.fill();
        }
        else if (kind === 'asteroid') {
            const factors = [1.0, 0.66, 0.9, 0.72, 1.02, 0.8, 0.62, 0.94];
            const points = factors.map((f, i) => {
                const a = (i / factors.length) * Math.PI * 2;
                return [cx + Math.cos(a) * r * f, cy + Math.sin(a) * r * f];
            });
            ctx.fillStyle = 'rgba(255, 192, 70, 0.14)';
            ctx.beginPath();
            ctx.moveTo(points[0][0], points[0][1]);
            for (let i = 1; i < points.length; i += 1)
                ctx.lineTo(points[i][0], points[i][1]);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = accent;
            ctx.beginPath();
            ctx.moveTo(points[0][0], points[0][1]);
            for (let i = 1; i < points.length; i += 1)
                ctx.lineTo(points[i][0], points[i][1]);
            ctx.closePath();
            ctx.stroke();
            for (const [dx, dy, cr] of [[-0.3, -0.15, 0.14], [0.2, 0.25, 0.1], [0.05, -0.32, 0.08]]) {
                ctx.beginPath();
                ctx.arc(cx + r * dx, cy + r * dy, r * cr, 0, Math.PI * 2);
                ctx.stroke();
            }
        }
        else if (kind === 'waypoint') {
            ctx.beginPath();
            [[0,-1],[.16,-.22],[.75,0],[.16,.22],[0,1],[-.16,.22],[-.75,0],[-.16,-.22]].forEach(([x,y],i)=>i?ctx.lineTo(cx+x*r,cy+y*r):ctx.moveTo(cx+x*r,cy+y*r));
            ctx.closePath();ctx.fill();
        }
        else if (kind === 'gate') {
            // Race checkpoint: a ring with course tick marks, so the target
            // monitor reads "gate" at a glance (matches the teal world rings).
            ctx.strokeStyle = 'rgba(83, 230, 200, 0.95)';
            ctx.lineWidth = Math.max(1.5, ratio * 1.5);
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = 'rgba(83, 230, 200, 0.5)';
            ctx.beginPath();
            ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2);
            ctx.stroke();
            for (let i = 0; i < 4; i += 1) {
                const a = (i / 4) * Math.PI * 2;
                ctx.beginPath();
                ctx.moveTo(cx + Math.cos(a) * r * 0.62, cy + Math.sin(a) * r * 0.62);
                ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
                ctx.stroke();
            }
        }
        else {
            for (const [dx, dy, w, h, rot] of [[-0.4, 0.12, 0.5, 0.16, 0.5], [0.26, -0.26, 0.34, 0.12, -0.4], [0.05, 0.34, 0.2, 0.2, 0.1]]) {
                ctx.save();
                ctx.translate(cx + r * dx, cy + r * dy);
                ctx.rotate(rot);
                ctx.fillStyle = 'rgba(255, 192, 70, 0.14)';
                ctx.fillRect((-r * w) / 2, (-r * h) / 2, r * w, r * h);
                ctx.fillStyle = accent;
                ctx.strokeRect((-r * w) / 2, (-r * h) / 2, r * w, r * h);
                ctx.restore();
            }
        }
    }
    drawHullOutline(canvas, variant, heading = 0, accent = 'rgba(111, 216, 236, 0.9)', hostile = false, missiles = 0, missileCapacity = 0, fault, bypass = false) {
        if (!canvas)
            return;
        if (this.objectOutlineCanvas===canvas)this.objectOutlineCanvas=undefined;
        const ctx = canvas.getContext('2d');
        const ratio = this.monitorRatio ??= monitorRasterRatio();
        const size = (this.hullCanvasSizes ??= new CanvasSizeCache()).get(canvas);
        const cssW = size.width || 150;
        const cssH = size.height || 110;
        const width = Math.max(1, Math.round(cssW * ratio));
        const height = Math.max(1, Math.round(cssH * ratio));
        const outlines = this.hullOutlines ??= new WeakMap();
        const previous = outlines.get(canvas);
        if (previous && previous.variant === variant && previous.heading === heading
            && previous.accent === accent && previous.hostile === hostile
            && previous.missiles === missiles && previous.capacity === missileCapacity
            && previous.zone === fault?.kind && previous.side === fault?.side && previous.bypass === bypass
            && previous.ratio === ratio && canvas.width === width && canvas.height === height)
            return;
        const profile = shipTopDownProfile(variant ?? 'kestrel');
        if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width;
            canvas.height = height;
        }
        ctx.clearRect(0, 0, width, height);
        const cx = width / 2;
        const cy = height / 2;
        const centerX = (profile.minX + profile.maxX) / 2;
        const centerZ = (profile.minZ + profile.maxZ) / 2;
        const gridW = profile.maxX - profile.minX + 1;
        const gridH = profile.maxZ - profile.minZ + 1;
        const scale = Math.min((width * 0.8) / gridW, (height * 0.8) / gridH);
        ctx.save();
        ctx.translate(cx, cy);
        // Guard against NaN/Inf from a transiently bad target orientation so the
        // transform can never corrupt the whole canvas.
        ctx.rotate(Number.isFinite(heading) ? heading : 0);
        const mapX = (x) => (x - centerX) * scale;
        const mapZ = (z) => (z - centerZ) * scale;
        ctx.fillStyle = hostile ? 'rgba(255, 86, 78, 0.18)' : 'rgba(111, 216, 236, 0.15)';
        ctx.strokeStyle = hostile ? 'rgba(255, 92, 84, 0.95)' : accent;
        ctx.lineWidth = Math.max(1, ratio);
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        if (profile.contours) {
            // Heading changes in a dogfight, but the ship's vector geometry
            // only changes when the hull or the monitor dimensions change.
            const trace = (path, contours) => {
                for (const { points, closed } of contours) {
                    points.forEach(([x,z], i) => i ? path.lineTo(mapX(x),mapZ(z)) : path.moveTo(mapX(x),mapZ(z)));
                    if (closed) path.closePath();
                }
            };
            const cache = this.hullPaths ??= new WeakMap();
            let paths = cache.get(canvas);
            if (typeof Path2D === 'function' && (paths?.profile !== profile || paths.width !== width || paths.height !== height)) {
                paths = {profile, width, height, outline: new Path2D(), details: new Path2D()};
                trace(paths.outline, profile.contours);
                trace(paths.details, profile.details ?? []);
                cache.set(canvas, paths);
            }
            if (paths) {
                ctx.fill(paths.outline, 'evenodd');
                ctx.stroke(paths.outline);
                // Repaint just the affected part of the existing schematic.
                // Cache by circuit and bypass state, never by countdown tick.
                if (fault?.kind) {
                    const nose = mapZ(profile.minZ), stern = mapZ(profile.maxZ);
                    const span = stern - nose, radar = fault.kind === 'radar';
                    const start = fault.kind === 'guns' ? nose : radar ? nose + .32*span : stern - .37*span;
                    const x = fault.side === 1 ? -ratio : -cx;
                    ctx.save();
                    ctx.beginPath();
                    ctx.rect(x,start-ratio, fault.side ? cx+ratio : width, (.37*span)+2*ratio);
                    ctx.clip();
                    ctx.fillStyle = bypass ? 'rgba(255,180,69,.52)' : 'rgba(255,65,41,.8)';
                    ctx.strokeStyle = bypass ? '#ffd67b' : '#ff9967';
                    ctx.fill(paths.outline, 'evenodd');
                    ctx.stroke(paths.outline);
                    ctx.restore();
                }
            } else {
                ctx.beginPath();
                trace(ctx, profile.contours);
                ctx.fill('evenodd');
                ctx.stroke();
            }
            if (profile.details?.length) {
                ctx.globalAlpha = 0.65;
                ctx.lineWidth = Math.max(0.8, ratio * 0.7);
                if (paths) ctx.stroke(paths.details);
                else {
                    ctx.beginPath();
                    trace(ctx, profile.details);
                    ctx.stroke();
                }
                ctx.globalAlpha = 1;
            }
        } else {
            for (const [x,z] of profile.cells) ctx.fillRect(mapX(x),mapZ(z),scale,scale);
            ctx.beginPath();
            for (const [x1,z1,x2,z2] of profile.edges) {
                ctx.moveTo(mapX(x1),mapZ(z1));ctx.lineTo(mapX(x2),mapZ(z2));
            }
            ctx.stroke();
        }
        // Nose chevron marking the ship's forward (-Z) direction.
        let noseX = centerX;
        if (!profile.contours) {
            const frontCells = profile.cells.filter((cell) => cell[1] === profile.minZ);
            noseX = frontCells.length ? frontCells.reduce((sum, cell) => sum + cell[0], 0) / frontCells.length : 0;
        }
        const noseY = mapZ(profile.minZ) - scale * 0.6;
        ctx.fillStyle = hostile ? 'rgba(255, 92, 84, 0.95)' : accent;
        ctx.beginPath();
        ctx.moveTo(mapX(noseX), noseY - scale * 1.6);
        ctx.lineTo(mapX(noseX) - scale * 0.9, noseY);
        ctx.lineTo(mapX(noseX) + scale * 0.9, noseY);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        // Missile rack: one missile dart per ordnance slot, flanking the hull
        // like hardpoints — two up the port side, two up the starboard, nose
        // toward the bow (the hull points up). Filled gold for rounds on
        // board, a dim empty outline for spent slots. Replaces the old MSL
        // text cell (and the earlier diamond pips).
        if (missileCapacity > 0) {
            // Sized off the canvas, not the hull-cell scale: narrow long hulls
            // (29x44 cells) would shrink the darts to sub-pixel dots.
            const ms = Math.max(4 * ratio, Math.min(width, height) * 0.055);
            const halfW = ms * 0.55;
            const finW = ms * 0.35;
            const tip = -ms * 1.2;
            const noseBase = -ms * 0.45;
            const bodyBottom = ms * 0.55;
            const finY = ms * 1.15;
            const drawMissile = (x, y, aboard) => {
                ctx.beginPath();
                ctx.moveTo(x, y + tip);
                ctx.lineTo(x + halfW, y + noseBase);
                ctx.lineTo(x + halfW, y + bodyBottom);
                ctx.lineTo(x + halfW + finW, y + finY);
                ctx.lineTo(x + halfW * 0.45, y + bodyBottom);
                ctx.lineTo(x - halfW * 0.45, y + bodyBottom);
                ctx.lineTo(x - halfW - finW, y + finY);
                ctx.lineTo(x - halfW, y + bodyBottom);
                ctx.lineTo(x - halfW, y + noseBase);
                ctx.closePath();
                if (aboard) {
                    ctx.fillStyle = 'rgba(255, 192, 70, 0.92)';
                    ctx.fill();
                    ctx.strokeStyle = 'rgba(255, 210, 110, 0.9)';
                }
                else {
                    ctx.fillStyle = 'rgba(2, 8, 24, 0.9)';
                    ctx.fill();
                    ctx.strokeStyle = 'rgba(125, 150, 170, 0.45)';
                }
                ctx.stroke();
            };
            const hullHalf = (gridW / 2) * scale;
            const sideOffset = Math.min(Math.max(hullHalf + ms * 0.9 + 3 * ratio, ms * 1.4), width / 2 - halfW - finW - 2 * ratio);
            const leftCount = Math.ceil(missileCapacity / 2);
            const step = ms * 2.35 + ms * 0.8;
            const stackTop = (count) => cy - (count * step - ms * 0.8) / 2;
            ctx.lineWidth = Math.max(1, ratio * 0.9);
            for (let i = 0; i < missileCapacity; i += 1) {
                const left = i < leftCount;
                const index = left ? i : i - leftCount;
                const count = left ? leftCount : missileCapacity - leftCount;
                drawMissile(left ? cx - sideOffset : cx + sideOffset, stackTop(count) + index * step + ms * 1.175, i < missiles);
            }
        }
        const key = previous ?? {};
        key.variant = variant; key.heading = heading; key.accent = accent; key.hostile = hostile;
        key.missiles = missiles; key.capacity = missileCapacity; key.ratio = ratio;
        key.zone = fault?.kind; key.side = fault?.side; key.bypass = bypass;
        if (!previous) outlines.set(canvas, key);
    }
    drawBearing(bearing) {
        const marker=this.el('#fleet-bearing');
        if(!marker)return;
        if(!bearing){
            if(marker.dataset.pose){marker.classList.add('is-hidden');delete marker.dataset.pose;}
            return;
        }
        const degrees=Math.round(bearing.angle*180/Math.PI+90);
        const opacity=Math.round(bearing.opacity*40)/40;
        const key=degrees+','+opacity+','+bearing.resolved;
        if(marker.dataset.pose===key)return;
        marker.dataset.pose=key;
        marker.classList.remove('is-hidden');
        marker.classList.toggle('resolved',bearing.resolved);
        // Below the nose the glass ends just above the drive annunciator.
        // Pull the arc inward along its bearing instead of covering the radar.
        const down=Math.sin(bearing.angle);
        marker.style.setProperty('--bearing-down',Math.max(.01,down).toFixed(2));
        marker.style.transform='rotate('+degrees+'deg)';
        marker.style.opacity=opacity;
    }
    drawRadarDial(ctx, radius, ratio, ringFractions, combat, paths) {
        ctx.lineWidth = Math.max(1, ratio);
        for (let index = 0; index < ringFractions.length; index += 1) {
            if (ringFractions[index] >= .98) continue;
            ctx.strokeStyle = index === 0 ? 'rgba(224, 186, 104, .3)' : 'rgba(115, 203, 185, .35)';
            if (paths?.[index]) { ctx.stroke(paths[index]); continue; }
            const ring = paths ? new Path2D() : ctx;
            if (!paths) ctx.beginPath();
            ring.arc(0, 0, radius * radarWarpFraction(ringFractions[index], combat, ringFractions[1]), 0, Math.PI * 2);
            if (paths) { paths[index] = ring; ctx.stroke(ring); }
            else ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(115, 203, 185, .35)';
        if (paths?.cross) ctx.stroke(paths.cross);
        else {
            const cross = paths ? new Path2D() : ctx;
            if (!paths) ctx.beginPath();
            cross.moveTo(-radius, 0); cross.lineTo(radius, 0);
            cross.moveTo(0, -radius); cross.lineTo(0, radius);
            if (paths) { paths.cross = cross; ctx.stroke(cross); }
            else ctx.stroke();
        }
        ctx.fillStyle = '#e0ba68';
        if (paths?.pilot) ctx.fill(paths.pilot);
        else {
            const pilot = paths ? new Path2D() : ctx;
            if (!paths) ctx.beginPath();
            pilot.moveTo(0, -7 * ratio);
            pilot.lineTo(-5 * ratio, 5 * ratio); pilot.lineTo(5 * ratio, 5 * ratio);
            pilot.closePath();
            if (paths) { paths.pilot = pilot; ctx.fill(pilot); }
            else ctx.fill();
        }
    }
    drawPulseExposure(ctx, radius, ratio, distance, fraction, remaining, right, top, unit) {
        ctx.save();
        ctx.strokeStyle = ctx.fillStyle = '#ffbd58';
        ctx.globalAlpha = Math.min(1, remaining / .65);
        ctx.textAlign = 'right';
        ctx.fillText(String(Math.round(distance)), right, top);
        ctx.fillText('TX', right, top + unit);
        // Keep the passive signature and the cyan cooldown arc visible.
        // Beyond the rim, four outward chevrons distinguish an off-scale
        // transmission from a ring that ends at the instrument limit.
        const beyond = fraction > 1;
        const r = radius * (beyond ? 1.045 : fraction);
        ctx.lineWidth = 1.35 * ratio;
        ctx.beginPath();
        if (beyond) {
            const tip = r + 4 * ratio;
            // Side pairs clear the five-digit readouts on narrow displays.
            const angle = Math.PI / 9;
            ctx.rotate(Math.PI / 2 - angle);
            for (let i=0; i<4; i++) {
                ctx.moveTo(-3*ratio, r);
                ctx.lineTo(0, tip);
                ctx.lineTo(3*ratio, r);
                ctx.rotate(i % 2 ? Math.PI - 2*angle : 2*angle);
            }
            ctx.stroke();
        }
        ctx.globalAlpha *= .82;
        ctx.beginPath();
        ctx.setLineDash([4*ratio, 3*ratio]);
        ctx.arc(0, 0, r, 0, Math.PI*2);
        ctx.stroke();
        ctx.restore();
    }
    drawRadar(contacts, rings, searchRings = [], warpCombat = 0.1, pulseRemaining = 0, range = 2000, pulseExposure = 0, inCombat = false) {
        const canvas = this.radarContext.canvas;
        const ratio = this.monitorRatio ??= monitorRasterRatio();
        if (ratio !== this.radarPixelRatio)
            this.radarLayoutDirty = true;
        if (this.radarLayoutDirty || this.radarCssWidth <= 0 || this.radarCssHeight <= 0) {
            // Canvas pixels follow the untransformed content box. Bounding
            // rects include cockpit banking and can squash the drawn circles.
            const width = canvas.clientWidth, height = canvas.clientHeight;
            if (width > 0 && height > 0) {
                this.radarCssWidth = width;
                this.radarCssHeight = height;
                this.radarPixelRatio = ratio;
                this.radarLayoutDirty = false;
            }
        }
        const width = Math.max(1, Math.round((this.radarCssWidth || 150) * ratio));
        const height = Math.max(1, Math.round((this.radarCssHeight || 150) * ratio));
        const resized = canvas.width !== width || canvas.height !== height;
        if (resized) {
            canvas.width = width;
            canvas.height = height;
        }
        const ctx = this.radarContext;
        const cx = width / 2;
        const cy = height / 2;
        const radius = Math.min(width, height) * 0.44;
        // Exposure and equipment scan distance are measured on the same
        // changing scale as contacts. The 10,000 km sweep reaches .02 here.
        const ringFractions = rings && rings.length === 3 ? rings : [0.2, 0.5, 1];
        const scanFraction = ringFractions[1] ?? 0.5;
        const combat = Math.min(0.35, Math.max(0.02, warpCombat));
        const warp = (fraction) => radarWarpFraction(fraction, combat, scanFraction);
        const radialScale = (x, y) => {
            const r = Math.hypot(x, y);
            return r > 0 ? warp(r) / r : 1;
        };
        const graduated=this.cockpitArtwork?.interior?.id==='opus';
        let dial = this.radarDial;
        if (!dial || dial.graduated !== graduated || dial.width !== width || dial.height !== height || dial.ratio !== ratio) {
            const unit = Math.round(Math.max(10, Math.min(13, height / ratio * .085)) * ratio);
            dial = this.radarDial = {width, height, ratio, graduated, unit,
                scaleFont: `bold ${unit}px "Courier New", monospace`,
                paths: typeof Path2D === 'function' ? {} : undefined, marks: []};
        }
        // The animated rings share the fixed ticks, crosshair and own ship.
        // Changes to the pilot's heat alone only invalidate the exposure ring.
        if (dial.combat !== combat || dial.scan !== scanFraction || dial.inner !== ringFractions[0]) {
            if (dial.paths) {
                if (dial.combat !== combat || dial.scan !== scanFraction) dial.paths[1] = undefined;
                dial.paths[0] = undefined;
            }
            dial.combat = combat;
            dial.scan = scanFraction;
            dial.inner = ringFractions[0];
            dial.empty = false;
        }
        const label = Math.round(range/100)*100;
        if (dial.label !== label) {
            dial.label = label;
            dial.scaleText = String(label);
            dial.empty = false;
        }
        const empty = !contacts.length && !searchRings.length && !pulseRemaining && !this.radarPress;
        if (empty && dial.empty && !resized) return;
        dial.empty = empty;
        ctx.clearRect(0, 0, width, height);
        ctx.save();
        ctx.translate(cx, cy);
        // The scale sits outside the playable disc. It is built once per
        // dial size and leaves all range rings and contact positions intact.
        if (graduated && dial.paths) {
            if (!dial.paths.ticks) {
                const ticks = dial.paths.ticks = new Path2D();
                for (let i=0;i<48;i++) {
                    const a=i*Math.PI/24,x=Math.sin(a),y=Math.cos(a);
                    const r=radius*(i%12===0?1.12:i%3===0?1.083:1.047);
                    ticks.moveTo(x*radius*1.013,y*radius*1.013);
                    ticks.lineTo(x*r,y*r);
                }
                for(let i=0;i<4;i++){
                    const a=i*Math.PI/2;
                    ticks.moveTo(radius*Math.cos(a+.045),radius*Math.sin(a+.045));
                    ticks.arc(0,0,radius,a+.045,a+Math.PI/2-.045);
                }
            }
            ctx.strokeStyle='rgba(102,231,211,.58)';
            ctx.lineWidth=Math.max(1,ratio*.85);
            ctx.stroke(dial.paths.ticks);
        }
        this.drawRadarDial(ctx, radius, ratio, ringFractions, combat, dial.paths);
        // A second line keeps the units clear of contacts at eleven o'clock.
        const left = Math.round(-cx + 3*ratio), top = Math.round(-cy + 2*ratio);
        ctx.font = dial.scaleFont;
        ctx.fillStyle = '#a4ede1';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(dial.scaleText, left, top);
        ctx.fillStyle = '#72bcb3';
        ctx.fillText('km', left, top + dial.unit);
        const echoRemaining = pulseRemaining - (PULSE_COOLDOWN - ECHO_SECONDS);
        if (pulseExposure > 0 && echoRemaining > 0) {
            this.drawPulseExposure(ctx, radius, ratio, pulseExposure, warp(pulseExposure / range),
                echoRemaining, -left, top, dial.unit);
        }
        const now = performance.now();
        if(pulseRemaining>0 || this.radarPress){
            ctx.save();
            const ready=this.radarPress ? Math.min(1,(now-this.radarPress.start)/450) : 1-pulseRemaining/PULSE_COOLDOWN;
            ctx.beginPath();
            ctx.arc(0,0,radius*.98,-Math.PI/2,2*Math.PI*ready-Math.PI/2);
            ctx.strokeStyle=this.radarPress?'#ffcd5f':'#52bcc6';
            ctx.lineWidth=1.5*ratio;
            ctx.stroke();
            const sweep=(PULSE_COOLDOWN-pulseRemaining)/.82;
            if(sweep<1){
                ctx.globalAlpha=1-sweep;
                ctx.beginPath();
                ctx.arc(0,0,radius*sweep,0,Math.PI*2);
                ctx.strokeStyle='#89ffff';
                ctx.lineWidth=3*ratio;
                ctx.stroke();
            }
            ctx.restore();
        }
        // Reserve dashes for TX. A known search area is a quiet tint
        // beneath contacts, without a second reticle or distance label.
        for (const ring of searchRings) {
            const scale = radialScale(ring.x,ring.y) * radius;
            ctx.fillStyle = ctx.strokeStyle = ring.color === 'red' ? '#ff5a43' : '#6cc8e4';
            ctx.lineWidth = ratio;
            ctx.beginPath();
            ctx.arc(ring.x*scale,ring.y*scale,Math.max(3*ratio,warp(ring.fraction)*radius),0,Math.PI*2);
            ctx.globalAlpha = .1; ctx.fill();
            ctx.globalAlpha = .5; ctx.stroke();
        }
        if (contacts.length) {
            this.radarMotion ??= window.matchMedia('(prefers-reduced-motion: reduce)');
            drawRadarMarks(ctx,dial.marks,contacts,radius,ratio,radialScale,inCombat,echoRemaining,this.radarMotion.matches);
        } else dial.marks.length = 0;
        ctx.restore();
    }
    clearStatusMessages() {
        this.recentEvents=[];
        if (this.consoleNotice) this.consoleNotice.hidden = true;
    }
    showToast(message, tone = 'info', duration = 3400, summary) {
        this.pushEvent(message, tone, duration, summary);
    }
    // Own-ship flight recorder: combat/career events land on the own monitor's
    // ticker and persist in the ship menu's RECENT EVENTS (like the comms log).
    pushEvent(message, tone = 'info', duration = 5600, summary = '', {notice = true} = {}) {
        const now = this.save?.world?.time ?? 0;
        // `until` rides the sim clock (the ship-menu history ordering); the
        // ticker window itself expires on the REAL clock — sim time stalls
        // (throttled tab, frame drops, menu pauses), and a world-time-only
        // expiry left the last line stuck on the monitor forever (user
        // report: the bounty message never disappeared).
        const previous = this.recentEvents.at(-1);
        const outsideFlight = notice && (this.titleVisible || this.save?.player?.dockedAt || (this.root && this.isModalOpen))
            && this.showConsoleNotice(message, tone, duration);
        const expiresAt = outsideFlight ? 0 : performance.now() + duration;
        if (previous?.message === message && previous.tone === tone && now - previous.at < 5) {
            previous.count = (previous.count ?? 1) + 1;
            previous.at = now;
            previous.until = now + duration / 1000;
            previous.expiresAt = expiresAt;
            previous.summary = summary;
            return;
        }
        this.recentEvents.push({ message, summary, tone, count: 1, at: now, until: now + duration / 1000, expiresAt });
        if (this.recentEvents.length > 24)
            this.recentEvents.shift();
    }
    pushSensor(message, tone, duration, summary) {
        this.pushEvent(message, tone, duration, summary);
    }
    showConsoleNotice(message, tone, duration) {
        // Keep the lane in the screen that raised the notice. Hiding that
        // screen also hides its notice, including on the first flight frame.
        const panel = this.consoleNoticePanel();
        if (!panel) return false;
        const lane = this.consoleNotice ??= this.root.querySelector('#console-notice');
        panel.append(lane);
        lane.dataset.owner = panel.id;
        const header = panel.querySelector('.modal-card > header, .ship-console-header, .dock-header, .title-utilities, header');
        const bottom = header?.getBoundingClientRect().bottom ?? panel.getBoundingClientRect().top;
        lane.style.top = `${Math.max(0, bottom - panel.getBoundingClientRect().top) + 3}px`;
        lane.dataset.tone = tone;
        lane.hidden = false;
        lane.classList.remove('is-fading');
        lane.querySelector('span').textContent = message;
        clearTimeout(this.noticeTimer);
        clearTimeout(this.noticeFadeTimer);
        this.noticeTimer = setTimeout(() => {
            lane.classList.add('is-fading');
            this.noticeFadeTimer = setTimeout(() => { lane.hidden = true; }, 180);
        }, duration);
        return true;
    }
    consoleNoticePanel() {
        if (!this.root) return;
        for (const id of ['pause-panel','ship-panel','map-panel','chat-panel','adventure-panel','story-panel',
            'new-career-panel','multiplayer-panel','arena-panel','dock-screen','title-screen']) {
            const panel = this.el('#' + id);
            if (panel && !panel.classList.contains('is-hidden')) return panel;
        }
    }
    // The newest entry whose display window is still open; undefined when the
    // line has expired (the ticker then fades back to its idle state).
    currentEntry(log) {
        const nowReal = performance.now();
        const nowSim = this.save?.world?.time ?? 0;
        for (let index = log.length - 1; index >= 0; index -= 1) {
            const entry = log[index];
            // Prefer the real-clock window; fall back to the sim clock for
            // entries pushed before the real-clock field existed.
            if (entry.expiresAt !== undefined ? entry.expiresAt > nowReal : entry.until > nowSim)
                return entry;
        }
        return undefined;
    }
    // Pilot chatter: an edge-anchored comms bar showing the latest transmission
    // as just "callsign: message", colored by the speaker's relation (hostiles
    // red, allies blue, neutral white). No badges, no timestamps, no log tag —
    // the transmission is the whole bar. Last speaker wins; the full
    // transcript lives in the chat log, which opens when the bar is tapped.
    commsLog = [];
    encounterPortraitChoices = new Map();
    commsBarTimer;
    encounterPortraitSource(faction, identity, portraitIndex) {
        const portraits = ENCOUNTER_PORTRAITS_BY_FACTION[faction];
        if (!portraits)
            return undefined;
        const key = `${faction}:${String(identity ?? '').trim().normalize('NFKC').toLowerCase()}`;
        let index = Number.isInteger(portraitIndex) && portraitIndex >= 0 && portraitIndex < portraits.length
            ? portraitIndex
            : this.encounterPortraitChoices.get(key);
        if (index === undefined) {
            index = Math.floor(Math.random() * portraits.length);
            this.encounterPortraitChoices.set(key, index);
            if (this.encounterPortraitChoices.size > 128)
                this.encounterPortraitChoices.delete(this.encounterPortraitChoices.keys().next().value);
        }
        else if (!this.encounterPortraitChoices.has(key)) {
            this.encounterPortraitChoices.set(key, index);
        }
        return portraits[index];
    }
    commsPortrait(identity,faction,portraitIndex) {
        const id=COMMS_PORTRAIT_IDS.get(String(identity).split(' · ')[0]);
        return barPortrait(id)??NPC_PORTRAIT_BY_ID[id]??this.encounterPortraitSource(faction,identity,portraitIndex);
    }
    renderCommsMessage(bar,callsign,line,story=false,faction,portraitIndex,portraitIdentity=callsign) {
        if(this.commsMessage?.voice)this.voice?.stop(this.commsMessage.voice);
        this.commsMessage={callsign,line,story,pinned:false};
        delete bar.dataset.page;
        window.clearTimeout(this.commsPageTimer);
        bar.textContent='';
        const source=this.commsPortrait(portraitIdentity,faction,portraitIndex);
        bar.classList.toggle('has-portrait',Boolean(source));
        if(source){const img=document.createElement('img');img.className='comms-portrait';img.draggable=false;img.src=source;img.alt=callsign;img.addEventListener('error',()=>{img.remove();bar.classList.remove('has-portrait');this.scheduleCommsFit();},{once:true});bar.append(img);}
        const text=document.createElement('span');text.className='talker-text';text.textContent=commsPrefix(callsign)+line;bar.append(text);
        this.scheduleCommsFit();
    }
    speakTransmission(name,story,speaker) {
        const message=this.commsMessage;
        const hint=this.tutorialHint;
        const guidance=hint && hint.speaker===name && hint.text===message.line;
        if(guidance){
            message.hint=hint;
            // A reminder may return to the display after a call. Speak each
            // hint only once per step and keep the ship's notices silent.
            if(name==='Wanderer'||this.spokenGuidance?.has(hint.key))return;
        }
        const spoken=guidance?this.spokenGuidance:undefined;
        const ticket=this.voice?.play(speaker??name,message.line,{radio:true,story});
        if(!ticket)return;
        message.voice=ticket;
        message.ended=ticket.done.then(played=>{
            if(played)message.voiceHoldUntil=performance.now()+400;
            if(played&&spoken)spoken.add(hint.key);
        });
    }
    afterCommsVoice(message,action) {
        const finish=()=>{
            if(this.commsMessage!==message)return;
            const ms=(message.voiceHoldUntil??0)-performance.now();
            if(ms>0)window.setTimeout(()=>{if(this.commsMessage===message)action();},ms);
            else action();
        };
        if(message.ended)void message.ended.then(finish);else finish();
    }
    scheduleCommsFit() {
        if (this.commsFitFrame) cancelAnimationFrame(this.commsFitFrame);
        this.commsFitFrame=requestAnimationFrame(()=>{this.commsFitFrame=0;this.fitCommsMessage();});
    }
    fitCommsMessage() {
        const message=this.commsMessage,bar=this.el('#comms-bar'),text=bar?.querySelector('.talker-text');
        if(message&&text)text.textContent=commsPrefix(message.callsign)+message.line;
        // Reserve the wing-order buttons only when they share this hull's
        // comms area. This runs on message/layout changes, never per frame.
        const channel=bar?.parentElement,wing=this.el('#hud-wing-tactics');
        if(channel?.style){
            channel.style.removeProperty('--comms-wing-gap');
            if(wing?.children.length){
                const a=bar.getBoundingClientRect(),b=wing.getBoundingClientRect();
                if(a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top)
                    channel.style.setProperty('--comms-wing-gap',`${a.right-b.left+8}px`);
            }
        }
        if(!message||!text||!bar.classList.contains('active')||!text.clientWidth)return;
        window.clearTimeout(this.commsPageTimer);
        // Let ordinary transmissions grow to their full height inside the
        // hull's clear area. Exceptionally long text still uses bounded pages.
        const prefix=commsPrefix(message.callsign),pages=[];
        const fits=()=>text.scrollHeight<=text.clientHeight+1&&text.scrollWidth<=text.clientWidth+1;
        text.textContent=prefix+message.line;
        if(fits())pages.push(text.textContent);
        const words=message.line.split(/\s+/);
        let start=0;
        if(!pages.length)while(start<words.length){
            let lo=start+1,hi=words.length,best=start;
            while(lo<=hi){const end=(lo+hi)>>1;text.textContent=prefix+words.slice(start,end).join(' ');
                if(fits()){best=end;lo=end+1;}else hi=end-1;}
            if(best===start){
                const chars=Array.from(words[start]);let length=1;lo=1;hi=chars.length;
                while(lo<=hi){const end=(lo+hi)>>1;text.textContent=prefix+chars.slice(0,end).join('');if(fits()){length=end;lo=end+1;}else hi=end-1;}
                pages.push(prefix+chars.slice(0,length).join(''));words[start]=chars.slice(length).join('');if(!words[start])start++;
            }else{pages.push(prefix+words.slice(start,best).join(' '));start=best;}
        }
        if(!pages.length)pages.push(prefix);
        const revision=message.layout=(message.layout??0)+1;
        window.clearTimeout(this.commsBarTimer);
        const started=performance.now();
        let index=0;
        const show=()=>{if(this.commsMessage!==message||message.layout!==revision||!bar.classList.contains('active'))return;
            text.textContent=pages[index];bar.dataset.page=`${index+1}/${pages.length}`;
            const dwell=Math.max(4000,text.textContent.length*65);
            if(++index<pages.length)this.commsPageTimer=window.setTimeout(()=>this.afterCommsVoice(message,show),dwell);
            else if(!message.pinned){
                const remaining=(message.duration??6000)-(performance.now()-started);
                this.commsBarTimer=window.setTimeout(()=>this.afterCommsVoice(message,()=>{
                    if(message.layout===revision)this.clearPilotLine();
                }),Math.max(dwell,remaining));
            }};
        show();
    }
    storyDismissed = false;
    // story marks story-mission transmissions on the log entries; rendering
    // them distinctly (pinned bar, log tag) is later work — the flag is the
    // seam so the log already knows which lines are story.
    updateSpeakerBracket(speaker) {
        const bracket=this.el('#speaker-bracket');if(!bracket)return;
        bracket.classList.toggle('is-hidden',!speaker);
        bracket.classList.toggle('is-targeted',Boolean(speaker?.targeted));
        if(speaker)bracket.style.transform=`translate(${speaker.x}px, ${speaker.y}px)`;
    }
    logCommsLine(callsign,line,relation,story=false,portrait) {
        this.commsLog.push({callsign,line,relation,story,portrait});
        if(this.commsLog.length>40)this.commsLog.shift();
    }
    showPilotLine(callsign, line, relation = 'neutral', duration = 6000, story = false, faction, portraitIndex, portraitIdentity = callsign, speakerId, chatter = false, voiceSpeaker) {
        relation=commsRelation(portraitIdentity,relation);
        // Append to the comms log (capped) so the chat panel can review the
        // whole conversation — nobody misses a line that faded off the bar.
        this.logCommsLine(callsign,line,relation,story,this.commsPortrait(portraitIdentity??callsign,faction,portraitIndex));
        if (story && this.save) {
            this.save.world.dialogueHistory ??= [];
            this.save.world.dialogueHistory.push({speaker:callsign,text:line});
            this.save.world.dialogueHistory = this.save.world.dialogueHistory.slice(-160);
        }
        const bar = this.el('#comms-bar');
        if (!bar)
            return;
        if(chatter&&(this.voice?.current?.story||this.adventure))return;
        const color = relationColor(relation);
        this.renderCommsMessage(bar,callsign,line,story,faction,portraitIndex,portraitIdentity);
        const actor=regularKey(voiceSpeaker) ? voiceSpeaker : this.voice?.shipSpeaker?.(speakerId) ?? voiceSpeaker ?? this.distressVoice(callsign);
        this.speakTransmission(portraitIdentity,story||!chatter,actor);
        this.commsMessage.portraitIdentity=portraitIdentity;this.commsMessage.speakerId=speakerId;
        this.commsMessage.duration=duration;
        // Direct mission transmissions keep the channel through the last page.
        this.commsMessage.reserved=!chatter;
        bar.style.color = color;
        bar.style.borderColor = color;
        bar.classList.add('active');
        bar.classList.remove('story');
        bar.setAttribute('data-ui-command', 'open-chat');
        bar.setAttribute('aria-label', t('Open comms log'));
        window.clearTimeout(this.commsBarTimer);
        const message=this.commsMessage;
        this.commsBarTimer = window.setTimeout(() => this.afterCommsVoice(message,()=>this.clearPilotLine()), duration);
    }
    setTutorialHint(speaker,text,key,transient=false) {
        if(!text){
            const hint=this.tutorialHint;
            this.tutorialHint=undefined;
            if(hint&&this.commsMessage?.hint===hint)this.clearPilotLine();
            return;
        }
        if(this.tutorialHint?.key===key&&this.tutorialHint.text===text)return;
        if(this.voice?.current?.story&&this.commsMessage?.voice===this.voice.current)return false;
        const step=key.split(':')[0];
        if(this.guidanceStep!==step){
            this.guidanceStep=step;
            this.spokenGuidance=new Set();
        }
        // Combat coaching gets one pass through the radio. A pinned reminder
        // would reserve the channel indefinitely and suppress tail warnings.
        this.tutorialHint={speaker,text,key};
        // Ship instructions belong to the objective. Keep them out of
        // both the pilots' radio log and the saved story dialogue.
        if(speaker==='Wanderer' && !transient)return;
        if(transient){
            this.showPilotLine(speaker,text,'ally',5500,false,undefined,undefined,speaker,undefined,true);
            this.tutorialHint=undefined;
        }else this.showPilotLine(speaker,text,'ally',12000,true);
    }
    clearPilotLine() {
        this.updateSpeakerBracket();
        if(this.commsMessage?.voice)this.voice?.stop(this.commsMessage.voice);
        this.commsMessage=undefined; window.clearTimeout(this.commsPageTimer);
        const bar = this.el('#comms-bar');
        if (bar) {
            bar.classList.remove('active', 'story','has-portrait');
            bar.setAttribute('data-ui-command', 'open-chat');
            bar.setAttribute('aria-label', t('Open comms log'));
            bar.textContent = '';
            bar.style.color = '';
            bar.style.borderColor = '';
        }
        window.clearTimeout(this.commsBarTimer);
        if(bar&&this.tutorialHint&&this.tutorialHint.speaker!=='Wanderer'&&!this.dockLocation){
            bar.classList.add('active');
            this.renderCommsMessage(bar,this.tutorialHint.speaker,this.tutorialHint.text,true);
            this.commsMessage.hint=this.tutorialHint;
            this.commsMessage.pinned=true;
            bar.style.color=relationColor(commsRelation(this.tutorialHint.speaker,'ally'));bar.style.borderColor=bar.style.color;
        }
        this.scheduleCommsFit();
    }
    // A group transmission keeps all callsigns in the log; the flight label
    // shows the first handle and a count of the other senders.
    showGroupLine(callsigns, line, relation = 'neutral', duration = 6000, faction, portraitIndex, speakerId) {
        const names = callsigns.map((callsign) => callsignHandle(callsign)).join(', ');
        this.showPilotLine(names, line, relation, duration, false, faction, portraitIndex, callsigns[0] ?? names,speakerId,true);
    }
    // Story-mission display: a pinned transmission in the speaker relation color.
    // Unlike normal chatter it doesn't fade — it stays until dismissed (tap
    // the CONTINUE bar, or the game times it out) — and it's flagged story in
    // the log. The game holds the chatter mute (storyLineUntil) while it's up.
    distressVoice(name,conversationId) {
        const active=this.save?.world?.distress?.active;
        if(active && (name===active.caller || conversationId===active.id))
            return this.voice?.shipSpeaker?.(undefined,name,active.id) ?? (active.variant==='trap'?'stock-false-distress':'stock-distress');
    }
    showStoryLine(name, text, relation = 'neutral', conversationId, faction, portraitIndex, voiceSpeaker) {
        voiceSpeaker??=this.distressVoice(name,conversationId);
        relation=commsRelation(name,relation);
        if (conversationId || this.adventure) {
            this.openStoryAdventure(name,text,relation,conversationId,faction,portraitIndex,voiceSpeaker);
            return;
        }
        this.commsLog.push({ callsign: name, line: text, relation, story: true, portrait:this.commsPortrait(name,faction,portraitIndex) });
        const bar = this.el('#comms-bar');
        if (!bar)
            return;
        bar.textContent = '';
        bar.style.color = relationColor(relation);
        bar.style.borderColor = relationColor(relation);
        bar.classList.add('active', 'story');
        bar.setAttribute('data-ui-command', 'dismiss-story');
        bar.setAttribute('aria-label', t('CONTINUE'));
        this.renderCommsMessage(bar,name,text,true,faction,portraitIndex,name);
        this.speakTransmission(name,true,voiceSpeaker);
        this.commsMessage.pinned=true;
        window.clearTimeout(this.commsBarTimer);
        this.storyDismissed = false;
    }
    dismissStory() {
        this.updateSpeakerBracket();
        if(this.commsMessage?.voice)this.voice?.stop(this.commsMessage.voice);
        this.commsMessage=undefined; window.clearTimeout(this.commsPageTimer);
        const bar = this.el('#comms-bar');
        if (bar) {
            bar.classList.remove('active', 'story','has-portrait');
            bar.setAttribute('data-ui-command', 'open-chat');
            bar.setAttribute('aria-label', t('Open comms log'));
            bar.textContent = '';
            bar.style.color = '';
            bar.style.borderColor = '';
        }
        this.scheduleCommsFit();
        window.clearTimeout(this.commsBarTimer);
        this.storyDismissed = true;
    }
    openChatLog() {
        const panel = this.root.querySelector('#chat-panel');
        if (!panel)
            return;
        // Retain every recorded transmission; the bounded panel scrolls.
        const visible = this.commsLog;
        const rows = [...visible].reverse().map((entry) => {
            const color = relationColor(entry.relation);
            const portrait=entry.portrait??this.commsPortrait(entry.callsign);
            return `<div class="comms-row" style="border-left-color:${color};">${portrait?`<img loading="lazy" src="${escapeHtml(portrait)}" alt="">`:`<i>${uiIcon('comms',24)}</i>`}<b style="color:${color};">${escapeHtml(callsignHandle(entry.callsign))}</b><p>${escapeHtml(entry.line)}</p></div>`;
        }).join('');
        const countLabel = this.commsLog.length === 1
            ? t('{count} transmission recorded', { count: this.commsLog.length })
            : t('{count} transmissions recorded', { count: this.commsLog.length });
        panel.innerHTML = `
      <div class="modal-card comms-card">
        <header><div><h2>${t('COMMS LOG / PAUSED')}</h2><small>${countLabel}</small></div><button class="sx-btn sx-btn-primary" data-ui-command="close-chat">${t('CLOSE')}</button></header>
        <div class="comms-log-list">${rows.length ? rows : `<p class="comms-log-empty">${t('No transmissions received.')}</p>`}</div>
      </div>`;
        this.hidePause();
        this.hideShipMenu();
        panel.classList.remove('is-hidden');
    }
    hideChatLog() {
        this.root.querySelector('#chat-panel')?.classList.add('is-hidden');
    }
    setMapView(view) {
        if (view !== 'sector' && view !== 'galaxy')
            return;
        this.mapView = view;
        const card = this.root.querySelector('#map-panel .map-card');
        if (!card)
            return;
        card.dataset.activeView = view;
        card.querySelectorAll('[data-map-view]').forEach((button) => {
            const selected = button.dataset.mapView === view;
            button.classList.toggle('selected', selected);
            button.setAttribute('aria-selected', String(selected));
            button.tabIndex = selected ? 0 : -1;
        });
        card.querySelectorAll('[data-map-view-panel]').forEach((section) => {
            section.hidden = section.dataset.mapViewPanel !== view;
        });
        if(view==='sector')placeChartLabels(card.querySelector('.sector-system-map'));
    }
    mapContracts(missions, target) {
        const plate=missions.length?'':destinationArt(target);
        const rows = missions.map(mission => {
            const route = this.missionRoute(mission);
            // Two contracts can share a destination: the title tells them apart,
            // the second line says where and how far (LOCAL like the board).
            const where = route.hops ? `${route.targetName} · ${route.systemName ?? ''} · ${this.jumpCountLabel(route.hops)}` : `${route.targetName} · ${t('LOCAL')}`;
            return `<article class="map-contract"><div><strong>${escapeHtml(missionTitle(mission))}</strong>
              <small>${escapeHtml(where)}</small>
              <small>${t('DEADLINE')} · ${this.deadlineLabel(mission)}</small></div>
              <button class="sx-btn sx-btn-secondary" data-mission-course="${escapeHtml(route.targetId ?? '')}" ${LOCATIONS[route.targetId] ? '' : 'disabled'}>${t('SET COURSE')}</button></article>`;
        });
        return `<section class="map-section local-map-section dock-map-contracts">
            <div class="map-section-heading"><span>${t('ACTIVE CONTRACTS')}</span><b>${rows.length}</b></div>
            <div class="contact-list">${rows.join('') || `<div class="chart-destination">${plate?`<img class="chart-plate" src="${plate}" alt="">`:`<div class="chart-world world-${target.kind}" aria-hidden="true"><i></i></div>`}<b>${escapeHtml(mapLocationLabel(target))}</b><span>${escapeHtml(SYSTEMS[target.systemId].name)}</span><small>${t('No active contracts.')}</small></div>`}</div></section>`;
    }
    showMap(model, destinationId) {
        if (!this.save)
            return;
        const panel = this.root.querySelector('#map-panel');
        const focus = LOCATIONS[destinationId];
        const system = SYSTEMS[focus?.systemId ?? model.systemId] ?? SYSTEMS['helios-verge'];
        const here = system.id === model.systemId;
        const teachVesper = !focus && model.tutorial?.stepId==='fly-vesper' && !this.save.player.dockedAt &&
            system.id===LOCATIONS.vesper.systemId && !getTutorialQuest(this.save)?.flags?.['used-chart'];
        if (focus || teachVesper) this.mapView = 'sector';
        const chartedRoutes = JUMP_ROUTES.filter(route => routeAvailable(route, this.save.world.discoveredRouteIds));
        const chartIds = navLocationIdsForSystem(system.id).filter(id => locationCharted(LOCATIONS[id], this.save));
        const localIds = chartIds.filter(id => locationTargetable(LOCATIONS[id], this.save));
        const scenery = chartIds.filter(id => !localIds.includes(id));
        const signals = new Map();
        for (const id of localIds) {
            const signal = signalDetails(this.save, LOCATIONS[id]);
            if (signal) signals.set(id, signal);
        }
        const playerPoint = systemMapPoint(model.playerPosition, undefined, system.id);
        const dots = new Set(scenery.filter(id => !localIds.some(key => LOCATIONS[key].shortName === LOCATIONS[id].shortName)));
        const localMapPoints = layoutSystemMapPoints(chartIds, system.id, dots, here && playerPoint);
        const contactTone = (contact) => contact.gate ? 'gate' : contact.claim ? 'claim' : contact.hostile ? 'hostile' : contact.kind === 'asteroid' || contact.kind === 'pickup' ? 'resource' : contact.kind === 'wreck' ? 'wreck' : 'ship';
        const systems = model.systems ?? Object.values(SYSTEMS);
        const systemIds = new Set(systems.map(entry => entry.id));
        const routes = chartedRoutes.filter(route => systemIds.has(route.fromSystemId) && systemIds.has(route.toSystemId));
        const locations = new Map(), objectiveSystems = new Map(), sectors = new Map();
        const missions = [...this.save.activeMissions];
        const race = model.raceContract;
        if (race) missions.push(race);
        const objectives = missions.map(mission => this.missionTargetId(mission));
        if (model.tutorial?.active) objectives.push(model.tutorial.destinationId);
        if (model.storyDestination) objectives.push(model.storyDestination);
        for (const id of objectives) {
            const location = LOCATIONS[id];
            if (!location) continue;
            const sectorId = SYSTEMS[location.systemId].sectorId;
            locations.set(id, (locations.get(id) ?? 0) + 1);
            objectiveSystems.set(location.systemId, (objectiveSystems.get(location.systemId) ?? 0) + 1);
            sectors.set(sectorId, (sectors.get(sectorId) ?? 0) + 1);
        }
        // A chart contract can be flown in either order. Keep its other
        // local signals marked while counting the contract once per system.
        for (const mission of missions) {
            if (mission.kind !== 'chart') continue;
            const target = this.missionTargetId(mission);
            for (const site of sitesByRoute.get(mission.routeId) ?? []) {
                if (site.id !== target && signals.has(site.id))
                    locations.set(site.id, (locations.get(site.id) ?? 0) + 1);
            }
        }
        const plan = model.plannedSystemId && planRoute({systemId:model.systemId}, {systemId:model.plannedSystemId},
            {discoveredRouteIds:this.save.world.discoveredRouteIds});
        if (focus || this.galaxyChart?.model.systemId !== model.systemId) this.galaxySectorId = system.sectorId;
        this.galaxyChart = { model, systems, routes, reports:frontierReports(this.save), objectiveSystems, routeIds: new Set(plan?.routeIds) };
        const headingTarget = focus ?? LOCATIONS[model.navTargetId];
        panel.innerHTML = `
      <div class="modal-card map-card" data-active-view="${this.mapView}">
        <header>
          <div class="map-title"><h2>${escapeHtml(system.name)} ${t('System')}</h2>${plan?.ok ? `<small>${this.jumpCountLabel(plan.hopCount)}</small>` : ''}</div>
          <div class="map-header-controls">
            <div class="map-view-toggle" role="tablist" aria-label="${t('Switch navigation view')}">
              <button id="map-sector-tab" type="button" role="tab" data-map-view="sector" aria-controls="map-sector-view">${t('SECTOR')}</button>
              <button id="map-galaxy-tab" type="button" role="tab" data-map-view="galaxy" aria-controls="map-galaxy-view">${t('GALAXY')}</button>
            </div>
            <button type="button" data-ui-command="close-map">${t('CLOSE')}</button>
          </div>
        </header>
        <div id="map-sector-view" class="map-view map-view-sector" role="tabpanel" aria-labelledby="map-sector-tab" data-map-view-panel="sector">
          <div class="navigation-map-layout sector-map-layout">
            <section class="map-section system-map-section">
              <div class="map-section-heading"><span>${teachVesper?this.adventureLabel('VESPER WÄHLEN','SELECT VESPER'):t('SYSTEM POINTS')} <em class="system-star-key star-${escapeHtml(system.id)}"><i aria-hidden="true"></i>${t(stellarLabel(system))}</em></span><b>${escapeHtml(signals.get(headingTarget.id)?.name ?? mapLocationLabel(headingTarget))} · ${t('DANGER')}: ${t(liveRegion(this.save.world, system.id, headingTarget?.id).label)}</b></div>
              <div class="system-map sector-system-map map-stage" aria-label="${escapeHtml(system.name)} ${t('Sector chart')}">
                <svg class="chart-leaders" aria-hidden="true"></svg>
                <div class="map-orbit orbit-a" aria-hidden="true"></div><div class="map-orbit orbit-b" aria-hidden="true"></div><div class="map-orbit orbit-c" aria-hidden="true"></div>
                <div class="map-star star-${escapeHtml(system.id)}" aria-hidden="true"></div>
                ${here ? `<div class="map-player-marker" style="left:${playerPoint.left.toFixed(2)}%;top:${playerPoint.top.toFixed(2)}%" aria-label="${t('Current position')}"><i></i><span>${t('YOU')}</span></div>` : ''}
                ${scenery.map(id => {
            const site = LOCATIONS[id], point = localMapPoints.get(id);
            const body = site.kind === 'planet';
            const label = body && site.bodyKind !== 'comet' ? mapBodyLabel(site) : site.name;
            const shared = body && !dots.has(id);
            const signal = signalDetails(this.save, site);
            return `<span class="map-scenery ${body ? 'body' : ''}" data-scenery-id="${id}" style="left:${point.left.toFixed(2)}%;top:${point.top.toFixed(2)}%" role="img" aria-label="${escapeHtml(label)}" title="${escapeHtml(signal?.progress ?? label)}">${shared ? escapeHtml(label) : ''}</span>`;
        }).join('')}
                ${localIds.map((id) => {
            const location = LOCATIONS[id];
            const point = localMapPoints.get(id) ?? systemMapPoint(location.position, id, system.id);
            const selected = focus ? focus.id === id : model.navTargetId === id || model.currentTargetId === id;
            const signal = signals.get(id);
            const label = signal?.name ?? mapLocationLabel(location);
            const longWord = label.split(/\s+/).some(word => word.length >= 9);
            const objective = locations.get(id);
            const kind = this.save.player.discovered.includes(id) ? t(location.kind) : t('UNSURVEYED');
            return `<button class="map-node ${teachVesper && id==='vesper'?'lesson-destination':''} kind-${location.kind} ${longWord ? 'long-label' : ''} ${signal ? `passage-signal signal-${signal.state}` : ''} ${selected ? 'selected' : ''} ${objective ? 'mission-objective' : ''}" style="left:${point.left.toFixed(2)}%;top:${point.top.toFixed(2)}%" data-x="${point.left}" data-y="${point.top}" data-map-layout="spatial" data-map-target-kind="location" data-map-target-id="${id}" title="${escapeHtml(signal?.progress ? signal.progress + ' · ' + signal.detail : signal?.detail ?? label)}" aria-label="${escapeHtml(label)} · ${escapeHtml(kind)} · ${t('DANGER')}: ${t(liveRegion(this.save.world, system.id, id).label)}${objective ? ` · ${mapObjectiveCount(objective)}` : ''}"><i aria-hidden="true">${signal?.mark ?? ''}</i><b>${escapeHtml(label)}</b></button>`;
        }).join('')}
              </div>
            </section>
            ${this.save.player.dockedAt ? this.mapContracts(missions, headingTarget) : `<section class="map-section local-map-section">
              <div class="map-section-heading"><span>${t('LOCAL CONTACTS')}</span><b>${model.contacts.length + signals.size} ${t('TRACKED')}</b></div>
              <div class="tactical-map map-stage">
                <div class="tactical-rings"></div><div class="tactical-player"></div>
                ${(model.searchRings ?? []).map((ring) => `<span class="tactical-search-ring ${ring.color}" style="left:${(50 + ring.x * 42).toFixed(2)}%;top:${(50 + ring.y * 42).toFixed(2)}%;width:${Math.max(6, ring.fraction * 84).toFixed(1)}%;height:${Math.max(6, ring.fraction * 84).toFixed(1)}%"></span>`).join('')}
                ${model.contacts.map((contact) => `<button class="tactical-contact ${contactTone(contact)} ${contact.ghost ? 'ghost' : ''} ${contact.distress ? 'distress' : ''} ${contact.selected ? 'selected' : ''}" style="left:${(50 + contact.x * 42).toFixed(2)}%;top:${(50 + contact.y * 42).toFixed(2)}%;opacity:${contact.ghost ? (contact.lostAlpha ?? 0.9) : 1}" ${contact.faint ? 'disabled' : `data-map-target-kind="${contact.kind}" data-map-target-id="${escapeHtml(contact.id)}"`} aria-label="${escapeHtml(contact.name)}"><i></i>${contact.gate && Math.abs(contact.altitude ?? 0) > 0.02 ? `<b class="tactical-alt ${(contact.altitude ?? 0) > 0 ? 'up' : 'down'}" style="--alt:${Math.min(1, Math.abs(contact.altitude ?? 0)).toFixed(2)}"></b>` : ''}</button>`).join('')}
              </div>
              <div class="contact-list">
                ${Array.from(signals, ([id, signal]) => `<button class="contact-row passage-signal signal-${signal.state}" data-map-target-kind="location" data-map-target-id="${id}"><i aria-hidden="true">${signal.mark}</i><span><b>${escapeHtml(signal.name)}</b><small>${escapeHtml(signal.detail)}</small></span><em>${escapeHtml(signal.progress ?? '')}</em></button>`).join('')}
                ${model.contacts.length ? model.contacts.map((contact) => `<button class="contact-row ${contactTone(contact)} ${contact.selected ? 'selected' : ''}" ${contact.faint ? 'disabled' : `data-map-target-kind="${contact.kind}" data-map-target-id="${escapeHtml(contact.id)}"`}><i></i><span><b>${escapeHtml(contact.name)}</b><small>${escapeHtml(t(contact.subtitle))}</small></span><em>${formatNumber(contact.distance)} km</em></button>`).join('') : signals.size ? '' : `<div class="contact-empty"><b>${t('NO LOCAL CONTACTS')}</b><span>${t('Only contacts inside sensor range appear here.')}</span></div>`}
              </div>
            </section>`}
          </div>
        </div>
        <div id="map-galaxy-view" class="map-view map-view-galaxy" role="tabpanel" aria-labelledby="map-galaxy-tab" data-map-view-panel="galaxy" hidden>
          <section class="map-section galaxy-map-section">
            <div class="map-section-heading"><span>${t('ROUTE NETWORK')} · ${t('DANGER')}</span><b>${t('{count} SYSTEMS · {jumps} JUMPS', { count: systems.length, jumps: routes.length })}</b></div>
            <div class="galaxy-sector-tabs" role="group" aria-label="${t('Galaxy sectors')}">
              ${GALAXY_SECTORS.map(sector => `<button type="button" data-map-galaxy-sector="${sector.id}" aria-pressed="false" ${sectors.has(sector.id) ? `class="has-objectives" aria-label="${t(sector.name)} · ${mapObjectiveCount(sectors.get(sector.id))}"` : ''}>${t(sector.name)}</button>`).join('')}
            </div>
            <nav class="regional-galaxy-map galaxy-map-stage expanded-network" aria-label="${t('Regional systems')}"></nav>
            <div class="lane-reports" hidden></div>
            <div class="galaxy-sector-gates" aria-label="${t('Sector crossings')}"></div>
            <div class="galaxy-route-key">
              <span class="route-patrolled"><i aria-hidden="true"></i>${t('PATROLLED ROUTE')}</span>
              <span class="route-open"><i aria-hidden="true"></i>${t('OPEN ROUTE')}</span>
              <span class="route-exposed"><i aria-hidden="true"></i>${t('EXPOSED ROUTE')}</span>
              ${routes.some(route => route.kind === 'ungated') ? `<span class="route-ungated"><i aria-hidden="true"></i>${t('UNGATED ROUTE')}</span>` : ''}
            </div>
          </section>
        </div>
        <footer>${!model.autopilotAvailable?`<span>${t('HYPERDRIVE LOCKED — {threat}.', { threat: model.threatLabel ?? t('hostile proximity') })}</span>`:''}</footer>
      </div>`;
        this.hidePause();
        this.hideShipMenu();
        panel.classList.remove('is-hidden');
        if(this.dockLocation)this.setDockMapOpen(true);
        releaseViewObserver(this.chartObserver);
        const chart=panel.querySelector('.sector-system-map');
        this.chartObserver=observeView(()=>placeChartLabels(chart));
        this.chartObserver.observe(chart);
        this.setMapView(this.mapView);
        this.showGalaxySector(this.galaxySectorId ?? GALAXY_SECTORS[0].id);
    }
    showGalaxySector(id) {
        const chart = this.galaxyChart;
        const sector = GALAXY_SECTORS.find(entry => entry.id === id);
        if (!chart || !sector) return;
        this.galaxySectorId = id;
        const { model, systems, routes, objectiveSystems, routeIds } = chart;
        const local = systems.filter(entry => SYSTEMS[entry.id]?.sectorId === id);
        const points = layoutGalaxySector(local, matchMedia('(max-height: 520px)').matches);
        const panel = this.root.querySelector('#map-galaxy-view');
        const reports = chart.reports.filter(entry => entry.sector===id);
        const rail = panel.querySelector('.lane-reports');
        rail.hidden=!reports.length;
        rail.innerHTML=reports.map(r=>`
            <button type="button" class="lane-report ink-${r.tone}${r.stale?' old-fix':''}" data-map-target-kind="${r.targetKind}" data-map-target-id="${escapeHtml(r.targetId)}">
              <i aria-hidden="true">${r.mark}</i><span><b>${escapeHtml(SYSTEMS[r.system].name)} · ${r.label}</b>${r.detail?`<small>${escapeHtml(r.detail)}</small>`:''}</span>
              <time>${r.stale && r.stamp?'≈ ':''}${r.stamp}</time>
            </button>`).join('');
        rail.scrollLeft=0;
        const tone = route => route.kind === 'ungated' ? 'ungated' : route.security ?? 'open';
        // Rumours flag the system's approaches. Only a signed warrant
        // identifies the exact gate. Keep a plotted course visible over both.
        const routeClass=route=>{
            const hot=reports.some(r=>!r.stale && (r.kind==='nest'||r.kind==='blockade') && (r.gate
                ? r.gate===route.fromLocationId||r.gate===route.toLocationId
                : r.system===route.fromSystemId||r.system===route.toSystemId));
            return 'route-'+tone(route)+(routeIds.has(route.id)?' plotted-route':hot?' reported-danger':'')
                +(route.id===this.newPassageId && independentFlight(this.save)?' new-passage':'');
        };
        panel.querySelectorAll('[data-map-galaxy-sector]').forEach(button => {
            button.setAttribute('aria-pressed', String(button.dataset.mapGalaxySector === id));
            button.classList.toggle('has-reports', chart.reports.some(r=>r.sector===button.dataset.mapGalaxySector));
        });
        const stage = panel.querySelector('.galaxy-map-stage');
        stage.innerHTML = `
            <svg class="regional-route-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              ${routes.map(route => {
                  const from = points.get(route.fromSystemId), to = points.get(route.toSystemId);
                  return from && to ? `<line class="${routeClass(route)}" data-route-id="${route.id}" x1="${from.left}" y1="${from.top}" x2="${to.left}" y2="${to.top}"></line>` : '';
              }).join('')}
            </svg>
            ${local.map((entry, index) => {
                const current = entry.id === model.systemId, planned = entry.id === model.plannedSystemId;
                const objective = objectiveSystems.get(entry.id);
                const {left, top} = points.get(entry.id);
                const state = current ? t('CURRENT') : planned ? t('ROUTE SET') : t('VISIBLE');
                const danger = liveRegion(this.save.world, entry.id).label;
                const report=reports.find(r=>r.system===entry.id);
                const badge=report?`<strong aria-hidden="true" class="chart-report ink-${report.tone}${report.stale?' old-fix':''}">${report.mark}</strong>`:'';
                return `<button class="regional-system system-${entry.id} ${current ? 'current' : ''} ${planned ? 'planned' : ''} ${objective ? 'mission-objective' : ''}" style="--chart-x:${left}%;--chart-y:${top}%" data-system-order="${index + 1}" data-map-target-kind="system" data-map-target-id="${entry.id}" aria-label="${escapeHtml(entry.name)} · ${escapeHtml(state)}${objective ? ` · ${mapObjectiveCount(objective)}` : ''} · ${t('DANGER')}: ${t(danger)}${report?' · '+report.label:''}"><i aria-hidden="true"></i><b>${escapeHtml(entry.name)}</b>${badge}</button>`;
            }).join('')}`;
        const crossings = panel.querySelector('.galaxy-sector-gates');
        crossings.innerHTML = routes.filter(route => points.has(route.fromSystemId) !== points.has(route.toSystemId)).map(route => {
            const [from, to] = points.has(route.fromSystemId) ? [route.fromSystemId, route.toSystemId] : [route.toSystemId, route.fromSystemId];
            const destination = SYSTEMS[to];
            return `<button type="button" class="${routeClass(route)}" data-route-id="${route.id}" data-map-target-kind="system" data-map-target-id="${to}" aria-label="${escapeHtml(SYSTEMS[from].name)} → ${escapeHtml(destination.name)}"><small>${escapeHtml(SYSTEMS[from].name)}</small><b>→ ${escapeHtml(destination.name)}</b></button>`;
        }).join('');
        crossings.hidden = !crossings.firstElementChild;
    }
    setDockMapOpen(open) {
        if(open===Boolean(this.dockMapOpen))return;
        this.dockMapOpen=open;
        for(const view of this.shipPreviews)view.setMapOpen(open);
        if(this.concourseShip){
            this.concourseShip.mapOpen=open;
            if(!open&&!this.concourseShip.paused)this.concourseShip.resume();
        }
    }
    hideMap() {
        if (this.newPassageId && this.root.querySelector('#map-galaxy-view:not([hidden]) .new-passage'))
            this.newPassageId=undefined;
        releaseViewObserver(this.chartObserver);
        this.chartObserver=undefined;
        this.setDockMapOpen(false);
        this.root.querySelector('#map-panel')?.classList.add('is-hidden');
    }
    renderShipTutorial() {
        const content = this.renderTutorialNotice();
        return content ? `<section class="ship-menu-tutorial">${content}</section>` : '';
    }
    // The paused ship menu repeats the wing orders: one group per wingman (the
    // crew the cockpit last published via setWingTactics), so a mixed-tactics
    // wing can be read and set from the same screen. The section disappears
    // when nobody is flying on the wing.
    renderShipWingOrders() {
        const crew = this.wingTacticsCrew ?? [];
        if (!crew.length)
            return '';
        const groups = crew.slice(0, 3).map((entry) => {
            const current = normalizeWingOrder(entry.order);
            const label = entry.name ? `${t('WING')} ${Number(entry.index) + 1} · ${entry.name}` : `${t('WING')} ${Number(entry.index) + 1}`;
            const buttons = WING_ORDERS.map((order) => `<button type="button" data-ui-command="wing-order" data-wing-value="${order}" data-wing-index="${entry.index}" aria-pressed="${current === order}" class="${current === order ? 'is-selected' : ''}">${t(WING_ORDER_LABEL[order])}</button>`).join('');
            return `<div class="ship-menu-wing-group"><b>${escapeHtml(label)}</b><div class="wing-order-row" role="group" aria-label="${t('Wing order')}">${buttons}</div></div>`;
        }).join('');
        return `<section class="ship-menu-wing"><h3>${t('WING ORDERS')}</h3>${groups}</section>`;
    }
    renderShipWeaponControls() {
        const player=this.save.player,fit=loadoutFor(player),spec=HARDPOINT_SPECS[player.shipId];
        const guns=spec.guns.map((mount,index)=>({mount,index,item:OUTFIT_ITEMS[fit.guns[index]]})).filter(g=>g.item?.category==='gun');
        const command=(name,attrs,label,pressed,disabled=false)=>`<button type="button" data-ui-command="${name}" ${attrs} aria-pressed="${pressed}" ${disabled?'disabled':''}>${label}</button>`;
        const active=fit.fireGroups.activeGroup;
        const activeButtons=['A','B','ALL'].map(group=>command('fire-group-select',`data-group="${group}"`,group==='ALL'?t('FIRE ALL'):group,active===group,!guns.some(g=>group==='ALL'||fit.fireGroups.assignments[g.mount.id]===group))).join('');
        const groups=['A','B'].map(group=>{
            const fitted=guns.filter(g=>fit.fireGroups.assignments[g.mount.id]===group),mode=fit.fireGroups.firingModes?.[group]??'together';
            return `<section class="ship-gun-group" data-weapon-group="${group}" data-live="${fitted.length>0&&(active===group||active==='ALL')}"><header><h3>${t('FIRE GROUP')} ${group}<small>${fitted.length}</small></h3>${fitted.length?`<div class="ship-fire-modes" role="group" aria-label="${t('FIRING MODE')} ${group}">${['alternating','together'].map(value=>command('group-fire-mode',`data-group="${group}" data-fire-mode="${value}"`,t(value==='alternating'?'ALTERNATING':'TOGETHER'),mode===value)).join('')}</div>`:`<span class="bank-empty">${t('No guns assigned')}</span>`}</header>
            ${fitted.map(({mount,index,item})=>`<div class="ship-gun-row" data-gun-mount="${mount.id}"><span class="ship-gun-number">${index+1}</span>${(globalThis.navigator?.onLine===false?equipmentIcon:dockEquipmentIcon)(item,'ship-gun-icon')}<b>${escapeHtml(equipmentName(item,{affixes:false}))}</b><div class="ship-group-assignment" role="group" aria-label="${t('FIRE GROUP')} ${index+1}">${['A','B'].map(g=>command('weapon-group',`data-mount-id="${mount.id}" data-group="${g}"`,g,g===group)).join('')}</div></div>`).join('')}</section>`;
        }).join('');
        const racks=launcherMagazineEntries(player);
        const launchers=racks.length?`<section class="ship-launcher-controls"><header><h3>${t('LAUNCHER FIRING')}</h3>${racks.length>1?`<div class="ship-fire-modes">${['alternating','together','single'].map(mode=>command('launcher-fire-mode',`data-launcher-mode="${mode}"`,t(mode==='alternating'?'ALTERNATING':mode==='together'?'TOGETHER':'SELECTED RACK ONLY'),(player.launcherFireMode??'alternating')===mode)).join('')}</div>`:''}</header>${racks.map(entry=>`<div class="weapon-row"><span>${escapeHtml(equipmentName(OUTFIT_ITEMS[entry.itemId],{affixes:false}))}</span><em>${entry.rounds}/${entry.capacity}</em></div>`).join('')}</section>`:'';
        const summary=`<span class="ship-mount-summary">${uiIcon('equipment',16)} ${t('Guns')} · ${spec.guns.length} &nbsp; ${uiIcon('missile',16)} ${t('Missiles')} · ${spec.launchers.length}</span>`;
        return `<div class="ship-weapons"><div class="ship-weapon-toolbar"><nav class="ship-active-group" aria-label="${t('FIRE GROUP')}">${activeButtons}</nav>${summary}</div><div class="ship-weapon-columns">${groups}</div>${launchers}</div>`;
    }
    showShipMenu() {
        if (!this.save)
            return;
        const panel = this.root.querySelector('#ship-panel');
        if(this.inventoryView&&!this.save.arena){this.shipMenuTab='equipment';this.inventoryView=false;}
        const player = this.save.player;
        const ship = SHIPS[player.shipId];
        const combatValue = playerStrengthValue(player);
        const mass = cargoMass(player);
        const capacity = cargoCapacity(player);
        const loadPercent = capacity > 0 ? Math.min(100, Math.round((mass / capacity) * 100)) : 0;
        const standoff = this.mugStandoff?.();
        const missions = this.save.activeMissions;
        const missionRows = missions.length
            ? missions.map((mission) => {
                const destinationId = this.missionTargetId(mission);
                const destination = destinationId && Object.prototype.hasOwnProperty.call(LOCATIONS, destinationId) ? LOCATIONS[destinationId] : undefined;
                const where = mission.kind === 'bounty'
                    ? (destination ? t('HUNT NEAR {name}', { name: destination.name.toUpperCase() }) : t('HUNT TARGET UNKNOWN'))
                    : mission.kind === 'mining'
                        ? ((mission.mined ?? 0) >= mission.quantity
                            ? t('RETURN TO {name}', { name: (LOCATIONS[mission.destination]?.name ?? 'DOCK').toUpperCase() })
                            : t('MINE {name}', { name: (mission.claimName ?? 'SHATTERED CROWN CLAIM').toUpperCase() }))
                        : mission.kind === 'salvage'
                            ? ((mission.salvaged ?? 0) >= mission.quantity
                                ? t('RETURN TO {name}', { name: (LOCATIONS[mission.destination]?.name ?? 'DOCK').toUpperCase() })
                                : t('SALVAGE {name}', { name: (mission.targetName ?? 'MOURNING LINE CLAIM').toUpperCase() }))
                        : (destination ? t('FLY TO {name}', { name: (signalDetails(this.save, destination)?.name ?? destination.name).toUpperCase() }) : '—');
                const progress = mission.kind === 'mining' && mission.claimNodeId
                    ? `<div><dt>${t('PROGRESS')}</dt><dd>${Math.min(mission.mined ?? 0, mission.quantity)}/${mission.quantity} ${t('MINED')}</dd></div>`
                    : mission.kind === 'salvage' && mission.targetNodeId
                        ? `<div><dt>${t('PROGRESS')}</dt><dd>${mission.salvaged ?? 0}/${mission.quantity} ${t('RECOVERED')}</dd></div>`
                        : '';
                return `<article class="mission-card ${mission.kind} ship-mission-card">
                <header><span>${this.missionBadge(mission)}</span><b>${formatCredits(mission.reward)}</b></header>
                <h4>${escapeHtml(missionTitle(mission))}</h4>
                <dl><div><dt>${t('VECTOR')}</dt><dd>${escapeHtml(where)}</dd></div>${progress}<div><dt>${t('DEADLINE')}</dt><dd>${this.deadlineLabel(mission)}</dd></div></dl>
                ${this.miningOrderButton(mission)}
                ${destination ? `<button type="button" class="sx-btn sx-btn-secondary" data-mission-course="${escapeHtml(destinationId)}">${t('SET COURSE')}</button>` : ''}
              </article>`;
            }).join('')
            : `<p class="ship-menu-empty">${t('NONE')}</p>`;
        const events = [...this.recentEvents].reverse();
        const eventRow = (entry) => `<div class="event-row" data-tone="${escapeHtml(entry.tone)}"><span>${escapeHtml(entry.message)}</span>${entry.count > 1 ? `<small>×${entry.count}</small>` : ''}</div>`;
        const eventRows = events.length
            ? events.slice(0, 5).map(eventRow).join('') + (events.length > 5
                ? `<details><summary>${t('Earlier events')}</summary>${events.slice(5).map(eventRow).join('')}</details>` : '')
            : `<p class="ship-menu-empty">${t('NONE')}</p>`;
        const tutorialSection = this.renderShipTutorial();
        const wingSection = this.renderShipWingOrders();
        // The four numbers a pilot checks mid-flight, at the top of the panel
        // instead of scattered through the account and drone sections below.
        const stats = getEffectiveShipStats(player);
        const statusCells = [
            ['HULL', `${Math.ceil(player.hull)}/${Math.ceil(stats.hull)}`, (player.hull / Math.max(1, stats.hull)) * 100, 'hull'],
            ['SHIELDS', `${Math.round(player.shield)}/${Math.round(stats.shield)}`, (player.shield / Math.max(1, stats.shield)) * 100, 'shield'],
            ['ENERGY', `${Math.round(player.energy)}/${Math.round(stats.energyCapacity)}`, (player.energy / Math.max(1, stats.energyCapacity)) * 100, 'energy'],
            ['CARGO', `${mass.toFixed(1)}/${capacity}`, loadPercent, 'cargo'],
        ].map(([label, value, fill, tone]) => `<div class="ship-status-cell" data-tone="${tone}"><span>${t(label)}</span><b>${value}</b><i><em style="width:${Math.max(0, Math.min(100, fill)).toFixed(0)}%"></em></i></div>`).join('');
        // A pirate ultimatum is the one thing in the panel that decides what the
        // pilot must do in the next few seconds, so it sits above the vitals and
        // ahead of every scrolling section, with its own countdown and a single
        // compliance button. It used to be a row inside ACCOUNT, below the fold.
        const standoffBanner = (() => {
            const demand = standoff?.demand;
            if (!demand)
                return '';
            const cargo = demand.kind === 'cargo';
            const amount = demand.amount ?? 0;
            const affordable = cargo || player.credits >= amount;
            const crew = standoff.groupSize > 1
                ? t('{count} SHIPS HOLDING FIRE', { count: standoff.groupSize })
                : t('SHIP HOLDING FIRE');
            const who = [callsignHandle(standoff.leadName ?? ''), crew].filter(Boolean).join(' · ');
            const comply = cargo
                ? `<button type="button" class="primary" data-jettison="${escapeHtml(demand.commodity ?? '')}">${t('JETTISON {label}', { label: standoff.label })}</button>`
                : `<button type="button" class="primary" data-pay-mug="1" ${affordable ? '' : 'disabled'}>${t('PAY {label}', { label: standoff.label })}</button>`;
            const shortfall = affordable ? '' : t('Short by {credits}.', { credits: formatCredits(amount - player.credits) });
            return `<aside class="standoff-ultimatum" data-tone="danger" role="alert">
            <header><span>${t('PIRATE ULTIMATUM')}</span><em>${t('{seconds}s', { seconds: standoff.secondsLeft })}</em></header>
            <b class="standoff-demand">${escapeHtml(standoff.label)}</b>
            <small>${escapeHtml(who)}</small>
            <div class="standoff-actions">${comply}${demand.commodity===COPY?`<button data-ui-command="refuse-copy">${t('Refuse')}</button>`:''}${shortfall ? `<span>${escapeHtml(shortfall)}</span>` : ''}</div>
          </aside>`;
        })();
        const droneCount = Object.keys(player.droneFleet?.unitsById ?? {}).length;
        const tabs=[['flight','Flight'],['weapons','Weapons'],...(!this.save.arena?[['equipment','Equipment & Cargo']]:[]),
            ...(this.save.arena&&(droneBayLayoutFor(player.shipId).length||droneCount)?[['drones','Drones']]:[]),...(!this.save.arena?[['journal','Journal']]:[])];
        const tab=tabs.some(([id])=>id===this.shipMenuTab)?this.shipMenuTab:'flight';
        this.shipMenuTab=tab;
        const fit=loadoutFor(player);
        const pin=(name,value,section)=>`<button data-ui-command="ship-section" data-ship-section="${section}">${t(name)}<b>${escapeHtml(String(value))}</b></button>`;
        const exposure=this.actions?.exposure?.();
        const sensorDetails=exposure?`<div class="flight-signature">
            <b>${t('Signature')} · ${baseSignatureForVariant(ship?.variant)}</b>
            <span>${t('Your ship')} · ${Math.round(exposure.own)} km</span>
            ${exposure.wings.map(wing=>`<span>${escapeHtml(wing.name)} · ${Math.round(wing.range)} km</span>`).join('')}
            ${exposure.wings.length?`<b>${t('Formation')} · ${Math.round(exposure.formation)} km</b>`:''}
            <small>${t('Tap for map · Hold for radar pulse (C)')}</small>
            <small>${t('Pulse heard up to {range} km away · 10 s cooldown',{range:Math.round(stats.radarRange*4)})}</small>
        </div>`:'';
        const damage = this.actions?.damageReport?.();
        const flightPanel=`<div class="ship-console-grid flight-stations">
          <div class="deck-schematic" data-damage="${player.hull<stats.hull*.5?'critical':player.hull<stats.hull?'worn':'clear'}">
            <img src="./art/dock/hulls/${shipModel(player.shipId)}.webp" alt="">
            <svg viewBox="0 0 400 180" preserveAspectRatio="none" aria-hidden="true">
              <path d="M66 46H118L174 90 M334 134H282L230 92"/>
              <circle cx="174" cy="90" r="3"/><circle cx="230" cy="92" r="3"/>
            </svg>
            ${pin('Guns',fit.guns.filter(Boolean).length+' / '+HARDPOINT_SPECS[player.shipId].guns.length,'weapons')}
            ${this.save.arena?pin('Missiles',launcherMagazineEntries(player).reduce((n,r)=>n+r.rounds,0),'weapons'):pin('CARGO',mass.toFixed(1)+' / '+capacity,'equipment')}
            <strong>${t('HULL')} · ${Math.ceil(100*player.hull/stats.hull)}%</strong>
          </div>
          <section class="ship-flight-controls"><h3>${t('FLIGHT SYSTEMS')}</h3>
            ${damage ? `<div class="system-report" data-bypass="${damage.bypass}">
                <b>${escapeHtml(damage.title)}</b>
                <span>${escapeHtml(damage.effect)}</span>
                <span>${escapeHtml(damage.advice)}</span>
            </div>` : ''}
            ${this.lastHud?.canCoast?`<button type="button" data-ui-command="coast-toggle" aria-pressed="${!!this.lastHud.coasting}">${t(this.lastHud.coasting?'Stop coasting':'Coast')}</button>`:''}
            <button type="button" data-ui-command="transponder-toggle" aria-pressed="${player.transponder!==false}">${t(player.transponder!==false?'TRANSPONDER ON':'TRANSPONDER OFF')}</button>
            ${loadoutFor(player).turrets?.some(Boolean)?`<button type="button" data-ui-command="turret-toggle" aria-pressed="${!player.turretsHeld}">${t(player.turretsHeld?'TURRETS HOLD FIRE':'TURRETS ACTIVE')}</button>`:''}
            ${sensorDetails}
          </section>
          ${wingSection}
        </div>`;
        const explorationRows = [...(this.actions?.mailJournal?.() ?? []), ...explorationJournal(this.save)];
        const explorationSection = explorationRows.length ? `<section class="ship-menu-missions ship-discoveries">
            <h3>${escapeHtml(explorationText(['ENTDECKUNGEN','DISCOVERIES']))}</h3>
            ${explorationRows.map(row => {
                const actions = row.actions ?? (row.action ? [{ id: row.action, label: explorationText(row.action === 'navigate'
                    ? ['Wrack anvisieren', 'Target wreck'] : ['Notruf beantworten', 'Answer distress call']) }] : []);
                return `<details${row.open ? ' open' : ''}><summary>${escapeHtml(row.title)}</summary><div class="discovery-entry"><p>${escapeHtml(row.text)}</p><div>
                    ${player.dockedAt && !row.inPort ? '' : actions.map(a => `<button type="button" data-ui-command="exploration-journal" data-exploration-action="${escapeHtml(a.id)}">${escapeHtml(a.label)}</button>`).join('')}</div></div></details>`;
            }).join('')}</section>` : '';
        const distressRows=distressJournal(this.save);
        const distressSection=distressRows.length?`<section class="ship-menu-missions"><h3>${escapeHtml(distressText(['NOTRUFE','DISTRESS CALLS']))}</h3>${distressRows.map(row=>`<details><summary>${escapeHtml(row.title)}</summary><p>${escapeHtml(row.text)}</p>${!player.dockedAt&&row.actions?.length?`<div class="ship-menu-actions">${row.actions.map(action=>`<button type="button" data-ui-command="distress-journal" data-distress-action="${action.id}">${escapeHtml(distressText(action.label))}</button>`).join('')}</div>`:''}</details>`).join('')}</section>`:'';
        const journalPanel=`<div class="ship-console-grid ship-journal${missions.length && independentFlight(this.save)?' active-jobs':''}">
          ${tab==='journal'?renderPilotLog(this.save,escapeHtml):''}<section class="ship-menu-missions">
          <button type="button" class="journal-course" data-ui-command="map" data-destination="${player.navTargetId}">${uiIcon('map',18)} ${escapeHtml(LOCATIONS[player.navTargetId]?.name??t('NAV MAP'))} ›</button><h3>${t('ACTIVE CONTRACTS · {count}/6',{count:missions.length})}</h3>${missionRows}</section>
          <details open class="ship-menu-events"><summary>${t('RECENT EVENTS · {count}',{count:events.length})}</summary>${eventRows}</details>
          ${tutorialSection}${distressSection}${explorationSection}${tab==='journal'?this.renderStandings():''}
          <details class="ship-menu-account"><summary>${t('COMBAT VALUE')} · ${formatCredits(combatValue)}</summary><p>${t('SHIP + EQUIPMENT · HALF CASH · NO CARGO')}</p></details>
          </div>`;
        const prevPane=panel.querySelector('.ship-console')?.dataset.shipPane,wasHidden=panel.classList.contains('is-hidden');
        panel.innerHTML=`<div class="ship-console" data-ship-pane="${tab}">
          <header class="ship-console-header"><div class="ship-console-title"><span class="sx-label">${escapeHtml(t(shipRoleLabel(ship?.role ?? '')))}${ship?.tier ? ` · T${ship.tier}` : ''}</span><h2>${escapeHtml(ship?.name??'VOIDRUNNER')}</h2></div><div class="sx-chip ship-console-credits">${uiIcon('credits', 18)}<span><small>${t('CREDIT')}</small><b>${formatCredits(player.credits)}</b></span></div><button type="button" class="primary sx-btn sx-btn-primary" data-ui-command="close-ship">${t(player.dockedAt ? 'Close' : 'Resume flight')}</button></header>
          ${standoffBanner}
          <nav class="ship-console-tabs" role="tablist" aria-label="${t('Ship sections')}">${tabs.map(([id,label])=>`<button type="button" role="tab" class="sx-tab ${id===tab?'is-active':''}" data-ui-command="ship-section" data-ship-section="${id}" aria-selected="${id===tab}" aria-current="${id===tab?'page':'false'}">${uiIcon({flight:'flight',weapons:'weapons',equipment:'cargo',drones:'drones',journal:'journal'}[id]??'info')}<span>${t(label)}</span></button>`).join('')}</nav>
          ${tab==='flight'?`<div class="ship-status-strip">${statusCells}</div>`:''}
          <div class="ship-console-body" data-pane="${tab}">${tab==='flight'?flightPanel:tab==='weapons'?this.renderShipWeaponControls():tab==='equipment'?renderEquipmentInventory(this,{embedded:true}):tab==='drones'?this.renderDroneShipStatus():journalPanel}</div>
        </div>`;
        this.hidePause();
        this.hideMap();
        panel.classList.remove('is-hidden');
        if (wasHidden || prevPane !== tab) this.markEntering(panel);
    }
    hideShipMenu() {
        this.inventoryView=false;this.shipMenuTab='flight';
        this.root.querySelector('#ship-panel')?.classList.add('is-hidden');
    }
    // The settings sections shared by
    // the in-flight pause panel and the options panel on the title and dock
    // screens — one source of truth for the toggles and sliders.
    settingsTabs() {
        const current=this.settingsTab??'flight';
        return `<nav class="settings-tabs" role="tablist" aria-label="${t('Options')}">${[['flight','FLIGHT'],['controls','Controls'],['audio','AUDIO'],['display','DISPLAY']].map(([id,label])=>`<button type="button" id="settings-${id}-tab" role="tab" aria-controls="settings-${id}-pane" data-ui-command="settings-tab" data-settings-tab="${id}" aria-selected="${id===current}">${t(label)}</button>`).join('')}</nav>`;
    }
    syncSettingsTabs() {
        const panel=this.root.querySelector('#pause-panel');
        panel.querySelectorAll('[data-settings-pane]').forEach(p=>p.hidden=p.dataset.settingsPane!==this.settingsTab);
        panel.querySelectorAll('[data-settings-tab]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.settingsTab===this.settingsTab)));
    }
    async testControllerVibration(button) {
        const output = this.root.querySelector('[data-vibration-status]');
        button.disabled = true;
        if (output) output.textContent = t('Sending vibration test…');
        let result;
        try { result = await this.actions?.testControllerVibration?.(); }
        catch { result = 'failed'; }
        const messages = {
            sent: 'Vibration signal sent to the controller.',
            disabled: 'Enable vibration first.',
            'not-connected': 'Connect a controller and press a button first.',
            unsupported: 'This browser does not expose vibration for this controller.',
            failed: 'The controller rejected the vibration test. Try another connection or browser.',
            cancelled: 'Vibration test stopped.',
        };
        if (button.isConnected) button.disabled = false;
        if (output?.isConnected) output.textContent = t(messages[result] ?? messages.unsupported);
    }
    controllerButtonLabel(button) {
        return button === null ? t('Unassigned') : CONTROLLER_BUTTON_LABELS[button] ?? t('Button {number}',{number:button});
    }
    controllerBindingMarkup(settings) {
        const context=this.controllerBindingContext==='menus'?'menus':'flight';
        const bindings=normalizeControllerBindings(settings.controllerBindings)[context];
        const capture=this.controller?.bindingCapture;
        return `<svg class="binding-pad" viewBox="0 0 200 94" aria-hidden="true">
          <path fill="#102848" stroke="#7ea5c6" stroke-width="2" d="M28 10H70L79 17H121L130 10H172L186 25L197 79L190 89H174L149 65H51L26 89H10L3 79L14 25Z"/>
          <path fill="#85b7d4" d="M36 21H46V31H56V41H46V51H36V41H26V31H36Z"/>
          <g fill="#071729" stroke="#81bbd9"><circle cx="73" cy="50" r="13"/><circle cx="127" cy="50" r="13"/></g>
          ${['A','B','X','Y'].map((key,i)=>`<g data-controller-button="${i}" transform="translate(${[158,175,141,158][i]} ${[53,36,36,19][i]})"><circle r="10" fill="${['#80efbe','#ff9683','#80ccff','#ffdb78'][i]}"/><text y="4" text-anchor="middle">${key}</text></g>`).join('')}
        </svg><div class="controller-binding-context" role="group" aria-label="${t('Button context')}">${['flight','menus'].map(id=>`<button type="button" data-ui-command="controller-binding-context" data-binding-context="${id}" aria-pressed="${id===context}">${t(id==='flight'?'FLIGHT':'Menus')}</button>`).join('')}</div>
        <p class="settings-help">${t('Select an action, release all buttons, then press its new button. Occupied buttons swap actions. Stick movement stays unchanged.')}</p>
        <p class="settings-help" data-controller-binding-status role="status">${escapeHtml(this.controllerBindingMessage??t('Changes save automatically for every career.'))}</p>
        <p class="controller-binding-live" data-controller-live aria-live="polite">${t('Press a button to test its assignment.')}</p>
        <div class="controller-binding-rows">${CONTROLLER_ACTIONS[context].map(([action,label])=>{
            const button=bindings[action],waiting=capture?.context===context&&capture?.action===action;
            return `<div class="controller-bind-row" data-controller-button="${button??''}"><span>${escapeHtml(t(label))}</span><button type="button" class="${waiting?'is-capturing':''}" data-ui-command="controller-bind" data-binding-context="${context}" data-binding-action="${action}" aria-label="${escapeHtml(t(label)+': '+this.controllerButtonLabel(button))}">${waiting?t('Press a button…'):escapeHtml(this.controllerButtonLabel(button))}</button><button type="button" class="controller-bind-clear" data-ui-command="controller-unbind" data-binding-context="${context}" data-binding-action="${action}" aria-label="${escapeHtml(t('Clear {action}',{action:t(label)}))}" ${requiredMenuBinding(context,action)?`disabled title="${t('Confirm and Back must keep a button.')}"`:''}>×</button></div>`;
        }).join('')}</div>
        <div class="controller-binding-footer"><button type="button" data-ui-command="controller-binding-test" aria-pressed="${Boolean(this.controller?.bindingTest)}">${t(this.controller?.bindingTest?'Stop testing':'Test buttons')}</button><button type="button" data-ui-command="controller-binding-cancel" ${capture?'':'disabled'}>${t('Cancel assignment')}</button><button type="button" data-ui-command="controller-binding-reset">${t('Restore default buttons')}</button></div>
        <p class="settings-help">${t('Confirm and Back must keep a button. Use Esc to cancel an assignment.')}</p>`;
    }
    renderControllerBindings() {
        const region=this.root.querySelector('[data-controller-bindings]');
        if(!region)return;
        const active=region.contains(document.activeElement)?document.activeElement:undefined;
        const saved=active?.dataset?.uiCommand?{command:active.dataset.uiCommand,context:active.dataset.bindingContext,action:active.dataset.bindingAction}:undefined;
        region.innerHTML=this.controllerBindingMarkup(this.save?.settings??defaultSettings());
        if(saved){
            const selector=`[data-ui-command="${saved.command}"]${saved.context?`[data-binding-context="${saved.context}"]`:''}${saved.action?`[data-binding-action="${saved.action}"]`:''}`;
            region.querySelector(selector)?.focus({preventScroll:true});
        }
    }
    controllerBindingStatus(message) {
        this.controllerBindingMessage=message;
        const status=this.root.querySelector('[data-controller-binding-status]');
        if(status)status.textContent=message;
    }
    assignControllerBinding(context,action,button) {
        try {
            const result=rebindController(this.save?.settings?.controllerBindings,context,action,button);
            this.actions?.setSetting('controllerBindings',result.bindings);
            this.renderControllerBindings();
            const label=t(CONTROLLER_ACTIONS[context].find(entry=>entry[0]===action)[1]);
            const other=result.swapped?t(CONTROLLER_ACTIONS[context].find(entry=>entry[0]===result.swapped)[1]):null;
            this.controllerBindingStatus(other?t('{action}: {button}. Swapped with {other}.',{action:label,button:this.controllerButtonLabel(button),other}):t('{action}: {button}.',{action:label,button:this.controllerButtonLabel(button)}));
            return true;
        } catch {
            this.controllerBindingStatus(t('Confirm and Back must keep a button. Choose another button.'));
            return false;
        }
    }
    keyboardReference() {
        const bindings = [
            ['W/S · ↑/↓', 'Pitch'], ['A/D · ←/→', 'Yaw'], ['Q/E', 'Roll'], ['R/F · =/− · Num +/−', 'Throttle'],
            ['Shift', 'Boost / afterburner'], ['Space', 'Primary fire'], ['1–6', 'Select gun group'], ['X', 'Cycle fire group'],
            ['L', 'Cycle launcher'], ['M', 'Missile / charge / mining drones'], ['U', 'Activate fitted device'],
            ['T / Tab', 'Cycle target'], ['H', 'Nearest hostile'],
            ['V', 'Cycle capital subsystem'], ['Y / Z', 'Cycle wing order'], ['N', 'Cycle navigation destination'],
            ['I', 'Coast'], ['J', 'Hyperdrive / interact'], ['K', 'Navigation map'], ['C', 'Radar pulse'], ['B', 'Toggle transponder'], ['G', 'Drop cargo'], ['Esc / P', 'Pause'],
        ];
        return `<dl class="flight-key-list">${bindings.map(([keys, action]) =>
            `<div><dt>${t(keys)}</dt><dd>${t(action)}</dd></div>`).join('')}</dl>`;
    }
    settingsSections(settings) {
        const choices=(key,label,current,options)=>`<div class="settings-switch" role="group" aria-label="${t(label)}"><span>${t(label)}</span>
            ${options.map(([id,text])=>`<button type="button" data-ui-command="setting-choice" data-key="${key}" data-choice="${id}" aria-pressed="${id===current}">${text}</button>`).join('')}</div>`;
        const selected=this.settingsTab??'flight';
        return `
        <div class="settings-content">
        <div class="settings-pane" id="settings-flight-pane" data-settings-pane="flight" role="tabpanel" aria-labelledby="settings-flight-tab" ${selected==='flight'?'':'hidden'}><div class="pause-grid"><section><label><span>${t('Flight assist')}</span><input type="checkbox" data-setting="flightAssist" ${settings.flightAssist ? 'checked' : ''}></label>
            <label><span>${t('Target tracking')}</span><input type="checkbox" data-setting="targetTracking" aria-describedby="tracking-help" ${settings.targetTracking ? 'checked' : ''}></label>
            <p class="aim-help" id="tracking-help">${t('Bring a selected enemy near the crosshair to follow it. Steer to take over.')}</p>
            ${choices('aimAssist','Aim assistance',aimAssistMode(settings.aimAssist),[['off',t('Off')],['standard',t('Standard')],['enhanced',t('Enhanced')]])}
            <p class="aim-help">${t('Enhanced steadies the touch joystick near your aim point. Only shots at AI pilots get extra correction.')}</p>
            <label><span>${t('Easy mode · 50% damage taken')}</span><input type="checkbox" data-setting="easyMode" ${settings.easyMode ? 'checked' : ''}></label></section></div></div>
        <div class="settings-pane" id="settings-audio-pane" data-settings-pane="audio" role="tabpanel" aria-labelledby="settings-audio-tab" ${selected==='audio'?'':'hidden'}><div class="pause-grid"><section><label><span>${t('Music')}</span><input type="range" min="0" max="1" step="0.05" value="${settings.music}" data-setting="music"><output>${Math.round((settings.music)*100)}%</output></label><label><span>${t('Effects')}</span><input type="range" min="0" max="1" step="0.05" value="${settings.effects}" data-setting="effects"><output>${Math.round((settings.effects)*100)}%</output></label><label><span>${t('Voices')}</span><input type="range" min="0" max="1" step="0.05" value="${settings.voices ?? 1}" data-setting="voices"><output>${Math.round((settings.voices ?? 1)*100)}%</output></label></section></div></div>
        <div class="settings-pane" id="settings-display-pane" data-settings-pane="display" role="tabpanel" aria-labelledby="settings-display-tab" ${selected==='display'?'':'hidden'}><div class="pause-grid"><section>${choices('powerMode','Power use',settings.powerMode??'auto',[['auto',t('Automatic')],['battery','30 FPS'],['performance','60 FPS']])}<label><span>${t('Reduced damage effects')}</span><input type="checkbox" data-setting="reducedDamageEffects" ${settings.reducedDamageEffects ? 'checked' : ''}></label><label data-fullscreen-control><span>${t('Fullscreen')}</span><button type="button" class="fullscreen-switch" data-ui-command="toggle-fullscreen" role="switch" aria-label="${t('Toggle fullscreen')}" aria-checked="false">⛶</button></label><label data-fullscreen-auto><span>${t('Full screen on start')}</span><input type="checkbox" data-setting="fullscreenOnStart" ${settings.fullscreenOnStart ? 'checked' : ''}></label></section><section>${choices('language','Language',settings.language??'de',[['de','Deutsch'],['en','English']])}<div class="career-file-keys">${careerFileKeys()}</div></section></div></div>
        <div class="settings-pane" id="settings-controls-pane" data-settings-pane="controls" role="tabpanel" aria-labelledby="settings-controls-tab" ${selected==='controls'?'':'hidden'}><div class="pause-grid"><section><label><span>${t('Haptics')}</span><input type="checkbox" data-setting="vibration" ${settings.vibration ? 'checked' : ''}></label><label><span>${t('Touch scale')}</span><input type="range" min="0.8" max="1.3" step="0.05" value="${settings.touchScale}" data-setting="touchScale"><output>${Math.round((settings.touchScale)*100)}%</output></label><label><span>${t('Invert pitch')}</span><input type="checkbox" data-setting="tiltInvertPitch" ${settings.tiltInvertPitch ? 'checked' : ''}></label><label><span>${t('Invert yaw')}</span><input type="checkbox" data-setting="tiltInvertYaw" ${settings.tiltInvertYaw ? 'checked' : ''}></label><p class="settings-help">${t('Inversion applies to the joystick, keyboard and controller.')}</p><p class="settings-help">${t('Drag up or down over the right glove to adjust thrust. In Career and The Drift, flick left or right there to coast.')}</p><p class="settings-help">${this.adventureLabel('Rechten Monitor antippen, um Ziele zu wechseln. Halten, um den nächsten Gegner zu erfassen.','Tap the right monitor to cycle targets. Hold to lock the nearest hostile.')}</p></section><section class="controller-settings"><h3>${t('Controller')}</h3><p class="settings-help" data-controller-status aria-live="polite">${t('Connect a controller and press a button.')}</p><button type="button" data-ui-command="test-vibration">${t('Test vibration')}</button><p class="settings-help" data-vibration-status aria-live="polite"></p><label><span>${t('Stick deadzone')}</span><input type="range" min="0.05" max="0.35" step="0.01" value="${settings.controllerDeadzone ?? 0.13}" data-setting="controllerDeadzone"><output>${Math.round((settings.controllerDeadzone ?? 0.13)*100)}%</output></label><label><span>${t('Stick sensitivity')}</span><input type="range" min="0.5" max="1.8" step="0.05" value="${settings.controllerSensitivity ?? 1}" data-setting="controllerSensitivity"><output>${Math.round((settings.controllerSensitivity ?? 1)*100)}%</output></label><p class="settings-help">${t('Menus: left stick navigate · {confirm} confirm · {back} back · {next} next control · right stick scroll.',{confirm:this.controllerButtonLabel((settings.controllerBindings??defaultControllerBindings()).menus.confirm),back:this.controllerButtonLabel((settings.controllerBindings??defaultControllerBindings()).menus.back),next:this.controllerButtonLabel((settings.controllerBindings??defaultControllerBindings()).menus.nextControl)})}</p></section></div><details class="ui-details controller-binding-editor"><summary>${t('Button assignments')}</summary><div data-controller-bindings>${this.controllerBindingMarkup(settings)}</div></details><section class="controls-reference"><details class="ui-details"><summary>${t('KEYBOARD / CONTROLLER')}</summary>${this.keyboardReference()}<p>${t('Controller: left stick steer · right stick roll / throttle. See Button assignments for your current buttons.')}</p></details></section></div>
        </div>`;
    }
    showPause() {
        if (!this.save)
            return;
        const panel = this.root.querySelector('#pause-panel');
        const settings = this.save.settings;
        panel.innerHTML = `
      <div class="modal-card pause-card">
        <header><h2>${t('Paused')}</h2>${this.settingsTabs()}<button type="button" class="sx-btn sx-btn-primary" data-ui-command="resume-flight">${t('RESUME')}</button></header>
        ${this.settingsSections(settings)}
        ${this.chapterTest?.controls ?? ''}
        <footer class="pause-actions">
          ${this.save.arenaRun ? `<span class="arena-checkpoint-note" ${this.checkpointFailed ? 'hidden' : ''}>${t('Resume at the start of wave {wave}.', {wave:this.save.arenaRun.wave + 1})}</span>` : this.save.arena ? '' : `
          <button type="button" class="sx-btn sx-btn-secondary" data-ui-command="map">${t('NAV MAP')}</button>
          <button type="button" class="sx-btn sx-btn-secondary" data-ui-command="save">${t('SAVE NOW')}</button>`}
          <button type="button" class="sx-btn sx-btn-ghost" data-ui-command="quit-title">${t('QUIT TO TITLE')}</button>
        </footer>
      </div>`;
        this.hideShipMenu();
        panel.classList.remove('is-hidden');
        this.syncFullscreenButton();
    }
    // Options panel on the title and dock screens: the same settings grid as
    // the pause panel (sound lives here — Music / Effects default to the
    // designed listening levels and double as the mute switch), without the
    // in-flight footer. Works
    // before a career exists: settings fall back to the factory defaults and
    // changes persist via the no-session setSetting path.
    showOptions() {
        const panel = this.root.querySelector('#pause-panel');
        const settings = this.save?.settings ?? defaultSettings();
        panel.innerHTML = `
      <div class="modal-card pause-card">
        <header><h2>${t('Options')}</h2>${this.settingsTabs()}<button data-ui-command="close-options">${t('CLOSE')}</button></header>
        ${this.settingsSections(settings)}
        ${this.chapterTest?.controls ?? ''}
      </div>`;
        panel.classList.remove('is-hidden');
        this.syncFullscreenButton();
    }
    hideOptions() {
        const panel = this.root.querySelector('#pause-panel');
        panel?.classList.add('is-hidden');
        panel?.replaceChildren();
    }
    hidePause() {
        const panel = this.root.querySelector('#pause-panel');
        panel?.classList.add('is-hidden');
        panel?.replaceChildren();
    }
    setRunInbound(point){
        let marker=this.root.querySelector('#run-inbound');
        if(!marker){(this.root.querySelector('#hud')??this.root).insertAdjacentHTML('beforeend','<div id="run-inbound" class="run-inbound is-hidden" aria-hidden="true"><i></i><b></b></div>');marker=this.root.querySelector('#run-inbound');}
        marker.classList.toggle('is-hidden',!point);if(!point){marker.dataset.key='';return;}
        // Called every sim step: only touch the DOM when the drawn state changes.
        // Pinned to the edge, keep clear of the pause/fullscreen keys top-left.
        const x=Math.round(point.x),y=Math.round(point.edge&&point.x<130?Math.max(point.y,118):point.y),angle=point.edge?Math.round(point.angle):0;
        const key=`${x},${y},${angle},${point.edge?1:0},${point.seconds}`;
        if(marker.dataset.key===key)return;
        marker.dataset.key=key;
        marker.classList.toggle('is-edge',Boolean(point.edge));
        marker.style.transform=`translate(${x}px,${y}px)`;
        marker.style.setProperty('--inbound-angle',`${angle}deg`);
        marker.lastElementChild.textContent=point.seconds == null ? '' : String(point.seconds);
    }
    // Objective announcement: a centred title card that names the job when it
    // starts and its outcome when it is decided. It fades on its own.
    showObjectiveBanner({kicker='',title='',line='',tone='info',ms=4500}={}){
        let el=this.root.querySelector('#objective-banner');
        if(!el){(this.root.querySelector('#hud')??this.root).insertAdjacentHTML('beforeend','<div id="objective-banner" class="objective-banner is-hidden" role="status" aria-live="polite"><small></small><b></b><span></span></div>');el=this.root.querySelector('#objective-banner');}
        el.children[0].textContent=kicker;el.children[1].textContent=title;el.children[2].textContent=line;
        el.dataset.tone=tone;el.classList.remove('is-hidden');
        clearTimeout(this.objectiveBannerTimer);
        this.objectiveBannerTimer=setTimeout(()=>el.classList.add('is-hidden'),ms);
    }
    hideObjectiveBanner(){clearTimeout(this.objectiveBannerTimer);this.root.querySelector('#objective-banner')?.classList.add('is-hidden');}
    // Objective strip: the ship to protect, stop or destroy, with its shield
    // and hull (or a progress bar) and one status word, kept beside the pause
    // keys while the job lasts. Repainted only when a shown value changes.
    setObjectiveStrip(model){
        let el=this.root.querySelector('#objective-strip');
        if(!model){
            if(el && !el.classList.contains('is-hidden')){
                el.classList.add('is-hidden');
                el.dataset.key='';
                if(this.commsMessage)this.scheduleCommsFit();
            }
            return;
        }
        if(!el){(this.root.querySelector('#hud')??this.root).insertAdjacentHTML('beforeend','<div id="objective-strip" class="objective-strip is-hidden" role="status"><div class="objective-strip-head"><b></b><span></span></div><div class="objective-strip-bars"><i class="is-shield"><em></em></i><i class="is-hull"><em></em></i><i class="is-progress"><em></em></i></div></div>');el=this.root.querySelector('#objective-strip');}
        const pct=v=>v==null?-1:Math.round(Math.max(0,Math.min(1,v))*100);
        const shield=pct(model.shield),hull=pct(model.hull),progress=pct(model.progress);
        const key=`${model.name}|${model.status}|${model.tone}|${shield}|${hull}|${progress}`;
        if(el.dataset.key===key)return;
        if(el.classList.contains('is-hidden')){
            el.classList.remove('is-hidden');
            if(this.commsMessage)this.scheduleCommsFit();
        }
        el.dataset.key=key;el.dataset.tone=model.tone??'friendly';
        const [name,status]=el.firstElementChild.children;name.textContent=model.name;status.textContent=model.status??'';
        const [shieldBar,hullBar,progressBar]=el.lastElementChild.children;
        shieldBar.hidden=shield<0;hullBar.hidden=hull<0;progressBar.hidden=progress<0;
        if(shield>=0)shieldBar.firstElementChild.style.width=`${shield}%`;
        if(hull>=0)hullBar.firstElementChild.style.width=`${hull}%`;
        if(progress>=0)progressBar.firstElementChild.style.width=`${progress}%`;
        el.setAttribute('aria-label',[model.name,model.status,shield>=0?`${t('SHIELD')} ${shield}%`:'',hull>=0?`${t('HULL')} ${hull}%`:''].filter(Boolean).join(' · '));
    }
    async prepareArenaHud(model, actor, name, site, active) {
        const cover=this.el('#loading-screen'),hud=this.el('#hud');
        if(!cover||!hud||document.hidden)return;
        // The browser rasterizes the cockpit canvases and CSS filters on a
        // separate GPU queue. A WebGL fence alone cannot prepare first lock.
        cover.classList.add('preparing-cockpit');
        hud.inert=true;
        const radio=this.el('#comms-bar');
        let portrait,label;
        try{
            this.showRunCountdown(3,name,site);
            this.updateHud(model);
            this.updateCockpitKit(1/60,{});
            if(actor){
                const variant=actor.variant;
                const x=Math.round(innerWidth/2),y=Math.round(innerHeight*.4);
                const target={kind:'ship',variant,name:t('UNRESOLVED CONTACT'),hostile:true,relation:'hostile',
                    shield:1,maxShield:1,hull:1,maxHull:1,heading:.25,distance:700,onScreen:true,screenX:x,screenY:y};
                this.updateTarget(target,model.mode,this.droneHud,model);
                this.updateSpeakerBracket({x:x+48,y});
                const source=ENCOUNTER_PORTRAITS_BY_FACTION[actor.faction]?.[0];
                if(source&&radio&&!radio.classList.contains('active')){
                    portrait=new Image();
                    portrait.src=source;
                    portrait.className='comms-portrait';
                    label=document.createElement('span');
                    label.className='talker-text';
                    label.textContent=target.name;
                    radio.append(portrait,label);
                    radio.classList.add('active','has-portrait');
                    await settleWarmupPromise(portrait.decode(),false,250);
                }
                this.updateSight({x:x+16,y,inRange:true,solution:true,relation:'hostile'});
                this.drawRadar([...model.contacts,{x:.12,y:.15,type:'hostile',selected:true}],model.radarRings,model.searchRings,model.radarWarp,0,model.radarScale);
            }
            await settleWarmupPromise(new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))),false,350);
        }finally{
            if(portrait && portrait.parentNode===radio){
                portrait.remove();label.remove();
                radio.classList.remove('active','has-portrait');
            }
            if(active()){
                this.updateHud(model);
                this.updateSight();
            }
            hud.inert=false;
            cover.classList.remove('preparing-cockpit');
        }
    }
    showRunCountdown(seconds,name,site='') {
        let el=this.root.querySelector('#run-countdown');
        if(!el){el=document.createElement('div');el.id='run-countdown';el.setAttribute('aria-live','polite');(this.root.querySelector('#hud')??this.root).appendChild(el);}
        el.hidden=seconds<=0;
        if(seconds>0&&(el.dataset.seconds!==String(seconds)||el.dataset.name!==name||el.dataset.site!==site)){el.dataset.seconds=String(seconds);el.dataset.name=name;el.dataset.site=site;
            const opening = this.save?.arenaRun?.wave===0 && !this.save?.arena?.preview;
            let hint = '';
            if (opening && this.controller?.padIndex != null) {
                const {targetNext, fire} = normalizeControllerBindings(this.save.settings.controllerBindings).flight;
                if (targetNext != null && fire != null) hint = t('{target} selects a target · Hold {fire} to fire', {
                    target:this.controllerButtonLabel(targetNext), fire:this.controllerButtonLabel(fire),
                });
            } else if (opening) {
                hint = globalThis.matchMedia?.('(pointer: coarse)').matches
                    ? t('Hold FIRE · Aim for the diamond') : t('T selects a target · Hold Space to fire');
            }
            el.innerHTML=`<span>${escapeHtml(name)}</span>${site?`<small>${escapeHtml(site)}</small>`:''}<b>${seconds}</b>${hint?`<em>${escapeHtml(hint)}</em>`:''}`;}
    }
    // The wing cards hang off the top-right screen edge, one per wingman: the
    // stance word plus two slim fills for shield (top) and hull (bottom), so a
    // glance answers "who is hurt and what are they flying". Tapping a card — or
    // pressing Y for the whole crew — cycles attack, cover me, draw fire and break off
    // through the shared wing-order command. The list is keyed by crew index:
    // a card is created once and then only repainted when its state changes, so
    // the per-frame publish does no DOM churn. The cards also carry the last
    // crew for the paused ship menu, which is rendered from save state.
    setWingTactics(crew,count=0){
        this.wingTacticsCrew=Array.isArray(crew)?crew:[];this.wingOrderCount=count;
        const rail=this.root.querySelector('#hud-wing-tactics');
        if(!rail)return;
        const previousCount=rail.children.length;
        const list=this.wingTacticsCrew.slice(0,3);
        // Retire cards for wingmen that are gone (dead, or no wing at all).
        for(const card of [...rail.children])
            if(!list.some(entry=>String(entry.index)===card.dataset.wingIndex))card.remove?.();
        for(const entry of list){
            if(!entry)return;
            const index=String(entry.index),order=normalizeWingOrder(entry.order);
            const hullFill=Math.max(0,Math.min(1,(entry.maxHull>0?entry.hull/entry.maxHull:0))*100);
            const shieldFill=Math.max(0,Math.min(1,(entry.maxShield>0?entry.shield/entry.maxShield:0))*100);
            const state=`${order}|${!!entry.retreat}|${Math.round(hullFill)}|${Math.round(shieldFill)}|${entry.poweredDown?1:0}`;
            let card;
            for(const existing of rail.children)if(existing.dataset?.wingIndex===index){card=existing;break;}
            if(!card){
                // this.root is the document, not an element: createElement is
                // called on it directly (the test stand-ins expose their own).
                card=(this.root.createElement??document.createElement.bind(document))('button');
                card.type='button';
                card.className='hud-wing-btn';
                card.dataset.wingIndex=index;
                card.dataset.uiCommand='wing-order';
                card.setAttribute('aria-label','');
                rail.appendChild(card);
            }
            if(card.dataset.wingState!==state){
                card.dataset.wingState=state;
                card.dataset.wingOrder=order;
                card.innerHTML=`<i class="hud-wing-shield" aria-hidden="true"><b style="width:${shieldFill}%"></b></i><i class="hud-wing-hull" aria-hidden="true"><b style="width:${hullFill}%"></b></i><b>${entry.retreat?t('DMG'):t(WING_ORDER_SHORT[order])}</b>`;
                card.title=entry.retreat?t('Hull damaged · Withdrawing'):entry.name??'';
                card.setAttribute('aria-label',`${t('Wing order')} · ${t(WING_ORDER_LABEL[order])} · ${t('Press Y or tap')}`);
            }
            card.classList.toggle('is-powered-down',Boolean(entry.poweredDown));
        }
        if(previousCount!==rail.children.length){this.scheduleCommsFit();this.cockpitArtwork?.invalidate();}
    }
    selectArenaReward(value) {
        const panel = this.root.querySelector('#arena-panel');
        const cards = panel?.querySelectorAll?.('[data-run-action="reward"]');
        if (!cards || !Array.from(cards).some(card => card.dataset.runValue === value)) return false;
        for (const card of cards) {
            const selected = card.dataset.runValue === value;
            card.classList.toggle('is-selected', selected);
            card.setAttribute('aria-pressed', String(selected));
        }
        for (const button of panel.querySelectorAll('[data-run-action="accept"], [data-run-action="equip"]'))
            button.disabled = false;
        return true;
    }
    showArenaRun(save) {
        // Markup lives in arenaRunView.js; the click handler reads its data-run-* attributes.
        const panel=this.root.querySelector('#arena-panel');
        panel.innerHTML=renderArenaRun(this,save);
        // All three starters lead to the same gun art. Decode just those
        // small plates while the pilot is still looking at the hulls.
        const run=save.arenaRun;
        if (this.warmImageSlots && run.wave===0 && run.openingPicks===0 && !run.hullChosen && navigator.onLine!==false)
            void this.preloadImageSet('arena-guns', OPENING_GUNS.map(id=>`./art/dock/equipment/${id}-1.webp`));
        else if (this.warmImageSlots?.has('arena-guns')) this.clearWarmImageSlot('arena-guns');
        panel.classList.remove('is-hidden');
    }

    showArena() {
        const savedRun=readArenaRun(),record=arenaRecord();
        const panel = this.root.querySelector('#arena-panel');
        const wave = savedRun?.arenaRun.wave ?? 0;
        const backdrop = RUN_WAVES[wave]?.site ?? 'verge-lanes';
        const hull = savedRun?.player.shipId;
        const runCaption = savedRun
            ? t('Wave {wave} of {total}', {wave:wave + 1, total:RUN_WAVES.length}) + ' · ' + t(RUN_WAVES[wave]?.name ?? 'Arena Run')
            : t('Fight through {total} waves. Upgrade your ship between battles.', {total:RUN_WAVES.length});
        panel.innerHTML = `
      <div class="modal-card arena-card arena-hub">
        <header><h2>${t('Arena')}</h2><button data-ui-command="close-arena">${t('CLOSE')}</button></header>
        <div class="arena-menu-scroll arena-mode-grid">
          <section class="arena-mode-card arena-run-mode" aria-labelledby="arena-run-title">
            <div class="sortie-scene" aria-hidden="true" style="background-image:url('./art/dock/arenas/${backdrop}.webp')"><span style="background-image:url('./art/dock/hulls/${Object.hasOwn(SHIPS,hull)?hull:'talon'}.webp')"></span></div>
            ${record.best?`<span class="arena-mode-record">${t('Best score')} <b>${record.best}</b></span>`:''}
            <div class="arena-mode-copy"><h3 id="arena-run-title">${t('Arena Run')}</h3><p>${runCaption}</p></div>
            <div class="arena-mode-actions">${savedRun?`<button class="primary" data-ui-command="resume-arena-run">${t('Resume saved run')}</button>`:''}<div class="arena-mode-secondary"><button class="${savedRun?'':'primary'}" data-ui-command="new-arena-run">${t(savedRun?'New run — replace saved run':'New run')}</button>${record.unlockedHard?`<button data-ui-command="hard-arena-run">${t('Hard Run')}</button>`:''}</div></div>
          </section>
          <section class="arena-mode-card arena-observer-mode" aria-labelledby="arena-spectator-title">
            <div class="sortie-scene" aria-hidden="true"><span style="background-image:url('./art/dock/hulls/scrapper-pirates.webp')"></span><span style="background-image:url('./art/dock/hulls/speedster.webp')"></span></div>
            <div class="arena-mode-copy"><h3 id="arena-spectator-title">${t('Spectator')}</h3><p>${t('Build two fleets and watch them fight.')}</p></div>
            <div class="arena-mode-actions"><button class="primary" data-ui-command="observer-start">${t('OPEN OBSERVER')}</button></div>
          </section>
        </div>
      </div>`;
        panel.classList.remove('is-hidden');
    }
    hideArena() {
        if (this.warmImageSlots?.has('arena-guns')) this.clearWarmImageSlot('arena-guns');
        this.root.querySelector('#arena-panel')?.classList.add('is-hidden');
    }
    setObserverTray(tab,unitId,label) {
        const tray=this.root.querySelector('#observer-editor');
        if(!tray)return;
        if(!unitId&&tray.dataset.page===tab)tab='';
        const editing=unitId||(tab&&tab!=='match'&&tray.dataset.editing);
        tray.dataset.page=tab;
        tray.dataset.editing=editing||'';
        tray.classList.toggle('editing',!!editing);
        tray.querySelector('.observer-ship-section h3').textContent=t(editing?'Ships':'ADD SHIP');
        tray.querySelector('[data-page-id="fit"] h3').textContent=t(editing?'Loadout':'LOADOUT FOR NEXT SHIP');
        for(const button of tray.querySelectorAll('[data-tray]'))
            button.setAttribute('aria-expanded',String(button.dataset.tray===tab));
        for(const section of tray.querySelectorAll('[data-page-id]'))
            section.hidden=section.dataset.pageId!==tab;
        for(const button of tray.querySelectorAll('[data-observer-unit]'))
            button.dataset.observerUnit=editing||'';
        if(label)tray.querySelector('.observer-edit-label').textContent=label;
        tray.querySelector('.observer-pages').scrollTop=0;
    }
    showObserverView(config = {}) {
        const panel = this.root.querySelector('#observer-panel');
        if (!panel)
            return;
        const maps = [['open','OPEN SPACE','verge-lanes'],['asteroid-field','ASTEROID FIELD','shardbelt-rim'],['debris-field','DEBRIS FIELD','mourning-center']];
        const difficultyOptions = [['novice', 'ROOKIE'], ['veteran', 'VETERAN'], ['ace', 'ACE']];
        const fitOptions = [['varied', 'STOCK LOADOUT'], ['balanced', 'BALANCED FIT'], ['assault', 'CLOSE ASSAULT'], ['support', 'DEFENSIVE SUPPORT'], ['beam', 'BEAM FIT']];
        const paletteFitLabels = { varied: 'STOCK LOADOUT', balanced: 'BALANCED FIT', assault: 'CLOSE ASSAULT', support: 'DEFENSIVE SUPPORT', beam: 'BEAM FIT' };
        const ships = Array.isArray(config.catalog) && config.catalog.length
            ? config.catalog.map((entry) => [entry.id, entry.label, entry.capital ? 'CAPITAL HULL' : paletteFitLabels[entry.defaultFit] ?? paletteFitLabels.varied])
            : [
                ...PLAYER_FLYABLE_HULLS.map(id => [id, SHIPS[id].name.toUpperCase(), 'STOCK LOADOUT']),
                ...Object.entries(CONCORD_CAPITAL_CLASSES).map(([id, name]) => [id, `${name.toUpperCase()} · ${id.toUpperCase()}`, 'CAPITAL HULL']),
            ];
        this.observerNodes.clear();
        panel.innerHTML = `
      <div class="observer-toolbar">
        <div class="observer-heading"><b id="observer-matchup"></b><small id="observer-fit"></small></div>
        <div class="observer-clock"><small>${t('GAME TIME')}</small><strong id="observer-time">00:00.0</strong></div>
        <div id="observer-status" class="observer-status" aria-live="polite">${t('LIVE')}</div>
        <div class="observer-camera-tools" aria-label="${t('Observer camera')}"><span id="observer-camera-readout">${t('ZOOM')} 1250 · X 0 · Z 0</span><button type="button" data-ui-command="observer-zoom-out" title="${t('Zoom out')}" aria-label="${t('Zoom out')}">−</button><button type="button" data-ui-command="observer-center" title="${t('Center camera')}" aria-label="${t('Center camera')}">◎</button><button type="button" data-ui-command="observer-zoom-in" title="${t('Zoom in')}" aria-label="${t('Zoom in')}">+</button></div>
        <div class="observer-actions"><button id="observer-pause" data-ui-command="observer-toggle-pause" title="${t('PAUSE')}" aria-label="${t('PAUSE')}">Ⅱ</button><button id="observer-speed" data-ui-command="observer-speed" title="${t('SPEED')}" aria-label="${t('SPEED')}">1×</button><button data-ui-command="observer-restart" title="${t('RESTART')}" aria-label="${t('RESTART')}">↻</button><button data-ui-command="observer-fleet" title="${t('FLEET LAYOUT')}" aria-label="${t('FLEET LAYOUT')}">⌖</button><button data-ui-command="observer-exit" title="${t('EXIT OBSERVER')}" aria-label="${t('EXIT OBSERVER')}">⌂</button></div>
      </div>
      <aside id="observer-editor" class="observer-editor">
        <div class="observer-editor-card">
          <nav class="observer-tabs">${[['match','QUICK MATCH'],['ships','Ships'],['fit','Loadout'],['advanced','Pilots']].map(([id,name])=>`<button data-ui-command="observer-tray" data-tray="${id}">${t(name)}</button>`).join('')}</nav>
          <div class="observer-pages">
          <section data-page-id="match" class="observer-editor-section"><h3>${t('QUICK MATCH')}</h3><div class="observer-editor-options">${['1v1','2v1','3v3','10v10'].map(id => `<button data-ui-command="observer-preset" data-observer-preset="${id}">${id}</button>`).join('')}</div><small id="observer-preset-hull"></small></section>
          <section data-page-id="match" class="observer-editor-section"><h3>${t('MAP')}</h3><div class="observer-editor-options">${maps.map(([id,label,art]) => `<button data-ui-command="observer-map" data-observer-map="${id}" style="background-image:linear-gradient(transparent,#001027ec),url('./art/dock/arenas/${art}.webp')">${t(label)}</button>`).join('')}</div></section>
          <section data-page-id="ships" class="observer-editor-section"><h3>${t('SIDE')}</h3><div class="observer-editor-options observer-team-options"><button data-ui-command="observer-team" data-observer-team="blue">${t('BLUE')}</button><button data-ui-command="observer-team" data-observer-team="red">${t('RED')}</button></div></section>
          <section data-page-id="advanced" class="observer-editor-section"><h3>${t('PILOTS')}</h3><div class="observer-editor-options observer-difficulty-options">${difficultyOptions.map(([id, label]) => `<button data-ui-command="observer-difficulty" data-observer-difficulty="${id}">${t(label)}</button>`).join('')}</div></section>
          <section data-page-id="advanced" class="observer-editor-section observer-aim-section"><h3>${t('NPC AIM ERROR')}</h3><div class="observer-aim-control"><input type="range" min="1" max="2" step="0.05" value="${Number(config.aimError ?? 1.5).toFixed(2)}" data-observer-aim-error aria-label="${t('NPC AIM ERROR')}" title="${t('1.00 = PRECISE · 1.50 = DEFAULT · FRIGATES IGNORE THIS')}"><output id="observer-aim-error-value">1.50×</output></div></section>
          <section data-page-id="fit" class="observer-editor-section"><h3>${t('LOADOUT FOR NEXT SHIP')}</h3><div class="observer-editor-options observer-fit-options">${fitOptions.map(([id, label]) => `<button data-ui-command="observer-fit" data-observer-fit="${id}">${t(label)}</button>`).join('')}</div></section>
          <section data-page-id="ships" class="observer-editor-section observer-ship-section"><h3>${t('ADD SHIP')}</h3><div class="observer-ship-palette">${ships.map(([id, label, fit]) => `<button data-ui-command="observer-ship" data-observer-ship="${id}">${Object.hasOwn(SHIPS,id)?`<span aria-hidden="true" style="background-image:url('./art/dock/hulls/${id}.webp')"></span>`:''}<b>${t(label)}</b>${fit==='STOCK LOADOUT'?'':`<small>${t(fit)}</small>`}</button>`).join('')}</div></section>
          </div>
          <div class="observer-edit-tools"><b class="observer-edit-label"></b>
            <button data-ui-command="observer-remove" data-observer-unit>${t('Remove unit')}</button>
            <button class="primary" data-ui-command="observer-apply" data-observer-unit>${t('Apply')}</button>
          </div>
          <p id="observer-editor-hint" class="observer-editor-hint">${t('Select a ship, then tap the map to place it.')}</p>

          <div class="observer-editor-footer"><span id="observer-counts"></span><div><button data-ui-command="observer-clear">${t('CLEAR FORMATION')}</button><button id="observer-start" class="primary" data-ui-command="observer-start-battle">${t('START BATTLE')}</button></div></div>
        </div>
      </aside>
      <div class="observer-legend" aria-label="${t('Teams')}"><span><i data-team="blue"></i>${t('BLUE')}</span><span><i data-team="red"></i>${t('RED')}</span><span class="visual-bar-key"><i data-tone="shield"></i><i data-tone="hull"></i></span></div>
      <div id="observer-track" hidden></div>
      <section id="observer-report" hidden aria-live="polite"></section>
      <div id="observer-units" class="observer-units" aria-label="${t('Observed combat units')}"></div>`;
        this.setObserverTray('match');
        // Reading the toolbar after updating the clock and labels forces a
        // full layout every frame. Only a resize can move the legend.
        releaseViewObserver(this.observerToolbarSize);
        const toolbar = panel.querySelector('.observer-toolbar');
        const legend = panel.querySelector('.observer-legend');
        if (toolbar && legend && typeof ResizeObserver !== 'undefined') {
            this.observerToolbarSize = observeView(() => {
                legend.style.top = `${toolbar.getBoundingClientRect().bottom - panel.getBoundingClientRect().top + 8}px`;
            });
            this.observerToolbarSize.observe(toolbar);
            this.observerToolbarSize.observe(panel);
        }
        panel.dataset.observerEnvironment = config.environment ?? 'open';
        panel.classList.remove('is-hidden');
    }
    hideObserverView() {
        releaseViewObserver(this.observerToolbarSize);
        this.observerToolbarSize = undefined;
        const panel = this.root.querySelector('#observer-panel');
        this.observerNodes.clear();
        if (panel) {
            panel.classList.add('is-hidden');
            panel.innerHTML = '';
        }
    }
    updateObserverView(model = {}) {
        const panel = this.root.querySelector('#observer-panel');
        if (!panel || panel.classList.contains('is-hidden'))
            return;
        const editor = Boolean(model.editor);
        const mode = editor ? 'editor' : 'battle';
        if (panel.dataset.mode !== mode) panel.dataset.mode = mode;
        const time = panel.querySelector('#observer-time');
        const status = panel.querySelector('#observer-status');
        const matchup = panel.querySelector('#observer-matchup');
        const fit = panel.querySelector('#observer-fit');
        const pause = panel.querySelector('#observer-pause');
        const speed = panel.querySelector('#observer-speed');
        const fleet = panel.querySelector('[data-ui-command="observer-fleet"]');
        const cameraReadout = panel.querySelector('#observer-camera-readout');
        const aimError = panel.querySelector('[data-observer-aim-error]');
        const aimErrorValue = panel.querySelector('#observer-aim-error-value');
        const restart = panel.querySelector('[data-ui-command="observer-restart"]');
        const editorPanel = panel.querySelector('#observer-editor');
        const counts = panel.querySelector('#observer-counts');
        const hint = panel.querySelector('#observer-editor-hint');
        const start = panel.querySelector('#observer-start');
        const fitLabels = { varied: 'STOCK LOADOUT', balanced: 'BALANCED FIT', assault: 'CLOSE ASSAULT', support: 'DEFENSIVE SUPPORT', beam: 'BEAM FIT' };
        const catalog = model.catalog ?? [];
        const pending = catalog.find((entry) => entry.id === model.pendingShip);
        const pendingLabel = pending?.label ?? model.pendingShip;
        const pendingFitLabel = pending?.capital ? 'CAPITAL HULL' : fitLabels[model.pendingFit] ?? fitLabels.varied;
        const blueCount = model.counts?.blue ?? 0;
        const redCount = model.counts?.red ?? 0;
        const aimErrorFactor = Number(model.aimError ?? 1.5);
        const finished = Boolean(model.result);
        const track = panel.querySelector('#observer-track');
        const summary = panel.querySelector('#observer-report');
        const focused = model.followId && model.ships.find(s => s.id === model.followId);
        if (track) {
            track.hidden = editor || finished;
            setHudText(track, focused
                ? t('{unit} · ◎ for fleet view',{unit:focused.label.replace(/^(BLUE|RED)/,team=>t(team))})
                : t('Select a ship label to follow it.'));
        }
        if (summary) {
            summary.hidden = !finished;
            if (finished && summary.dataset.result !== model.result) {
                summary.dataset.result = model.result;
                summary.innerHTML = `<header><b>${escapeHtml(model.result==='DRAW'?t('Draw'):t(model.result))}</b><time>${observerTime(model.elapsed)}</time></header>
                    <table><thead><tr><th>${t('Side')}</th><th>${t('Survivors')}</th><th>${t('Kills')}</th>${model.reserves?`<th>${t('Reserves')}</th>`:''}</tr></thead>
                    <tbody>${['blue','red'].map(team=>`<tr data-team="${team}"><th>${t(team.toUpperCase())}</th><td>${model.counts[team]}</td><td>${model.kills?.[team]??0}</td>${model.reserves?`<td>${model.reserves[team]}</td>`:''}</tr>`).join('')}</tbody></table>
                    <footer><button data-ui-command="observer-fleet" class="sx-btn sx-btn-secondary">${t('FLEET LAYOUT')}</button><button data-ui-command="observer-restart" class="sx-btn sx-btn-primary">${t('RESTART')}</button></footer>`;
            } else if (!finished && summary.dataset.result) {
                delete summary.dataset.result;
                summary.replaceChildren();
            }
        }
        if (aimError) {
            aimError.value = aimErrorFactor.toFixed(2);
            aimError.disabled = !editor;
        }
        if (aimErrorValue)
            setHudText(aimErrorValue, `${aimErrorFactor.toFixed(2)}×`);
        if (cameraReadout) {
            const zoom = Math.round(Number(model.zoom ?? 1250));
            const panX = Math.round(Number(model.pan?.x ?? 0));
            const panZ = Math.round(Number(model.pan?.z ?? 0));
            setHudText(cameraReadout, `${t('ZOOM')} ${zoom} · X ${panX} · Z ${panZ}`);
        }
        if (time)
            setHudText(time, observerTime(model.elapsed));
        if (status) {
            setHudText(status, model.result ? (model.result==='DRAW' ? t('Draw').toUpperCase() : t(model.result)) : editor ? t('PLACE UNITS') : (model.paused ? t('PAUSED') : t('LIVE')));
            status.dataset.state = model.result ? 'complete' : editor ? 'editor' : model.paused ? 'paused' : 'live';
        }
        if (matchup)
            setHudText(matchup, editor
                ? t(model.environmentLabel ?? 'OPEN SPACE')
                : `${t('BLUE')} ${blueCount} · ${t('RED')} ${redCount}`);
        if (fit)
            setHudText(fit, editor
                ? (pendingLabel ? `${t('NEXT')}: ${t(pendingLabel)} · ${t(pendingFitLabel)}` : '')
                : `${t('MAP')}: ${t(model.environmentLabel ?? 'OPEN SPACE')} · ${t('AIM ERROR')} ${aimErrorFactor.toFixed(2)}×`);
        if (pause) {
            pause.hidden = editor || finished;
            pause.disabled = editor || finished;
            setHudText(pause, model.paused ? '▶' : 'Ⅱ');
            pause.title = pause.ariaLabel = model.paused ? t('RESUME') : t('PAUSE');
        }
        if (speed) {
            speed.hidden = editor || finished;
            speed.disabled = editor || finished;
            setHudText(speed, `${model.speed ?? 1}×`);
            speed.title = speed.ariaLabel = `${t('SPEED')} ${model.speed ?? 1}×`;
        }
        if (fleet)
            fleet.hidden = editor;
        if (restart)
            restart.title = restart.ariaLabel = editor ? t('RESET FORMATION') : t('RESTART');
        if (editorPanel)
            editorPanel.classList.toggle('is-hidden', !editor);
        panel.querySelectorAll('[data-observer-map]').forEach((button) => button.classList.toggle('selected', button.dataset.observerMap === model.environment));
        panel.querySelectorAll('[data-observer-team]').forEach((button) => button.classList.toggle('selected', button.dataset.observerTeam === model.team));
        panel.querySelectorAll('[data-observer-difficulty]').forEach((button) => button.classList.toggle('selected', button.dataset.observerDifficulty === model.difficulty));
        panel.querySelectorAll('[data-observer-fit]').forEach((button) => button.classList.toggle('selected', button.dataset.observerFit === model.pendingFit));
        panel.querySelectorAll('[data-observer-ship]').forEach((button) => button.classList.toggle('selected', button.dataset.observerShip === model.pendingShip));
        const presetHull = panel.querySelector('#observer-preset-hull');
        if (presetHull) setHudText(presetHull, `${t(pendingLabel ?? 'WAYFARER')} · ${t(fitLabels[model.pendingFit] ?? fitLabels.varied)} · ${t('REPLACES FORMATION')}`);
        if (counts)
            setHudText(counts, `${t('BLUE')} ${blueCount} · ${t('RED')} ${redCount}`);
        if (hint) {
            const placementHint = pendingLabel
                ? t('TAP TO PLACE {ship} FOR {team}', { ship: t(pendingLabel), team: t(model.team === 'red' ? 'RED' : 'BLUE') })
                : model.selectedShipId ? t('DRAG TO REPOSITION OR SELECT ANOTHER SHIP') : t('SELECT A SHIP TO PLACE');
            setHudText(hint, editor
                ? placementHint
                : '');
        }
        if (start)
            start.disabled = editor && (!blueCount || !redCount);
        const layer = panel.querySelector('#observer-units');
        if (!layer)
            return;
        const seen = new Set();
        for (const ship of model.ships ?? []) {
            seen.add(ship.id);
            let node = this.observerNodes.get(ship.id);
            if (!node) {
                node = document.createElement('div');
                node.className = 'observer-unit';
                layer.append(node);
                this.observerNodes.set(ship.id, node);
            }
            if (node.dataset.mode !== mode) {
                const hull=editor&&Object.hasOwn(SHIPS,ship.shipType)
                    ? `<img alt="" src="./art/dock/hulls/${ship.shipType}.webp">`:'';
                const label=editor
                    ? `<button class="observer-unit-edit" data-ui-command="observer-edit" data-observer-unit="${escapeHtml(ship.draftId??'')}">${hull}<b></b></button>`
                    : `<button class="observer-follow" data-ui-command="observer-follow" data-observer-ship-id="${escapeHtml(ship.id)}" title="${t('Follow ship')}"><b></b></button>`;
                node.innerHTML = `<div class="observer-unit-label"><i></i>${label}</div><div class="observer-unit-bars"><i class="observer-shield"><b data-observer-shield></b></i><i class="observer-hull"><b data-observer-hull></b></i></div><small></small>`;
                node.dataset.mode = mode;
                delete node.dataset.label;
            }
            const projection = ship.projection;
            const x = Number(projection?.x ?? -1000);
            const y = Number(projection?.y ?? -1000);
            if (node.dataset.team !== (ship.team ?? 'blue')) node.dataset.team = ship.team ?? 'blue';
            node.classList.toggle('is-selected', editor && model.selectedShipId === ship.draftId);
            node.classList.toggle('is-following', ship.id === model.followId);
            const follow = node.querySelector('.observer-follow');
            if (follow && follow.disabled !== (finished || ship.hull<=0)) follow.disabled = finished || ship.hull<=0;
            node.style.left = `${x.toFixed(1)}px`;
            node.style.top = `${y.toFixed(1)}px`;
            node.classList.toggle('is-offscreen', !projection?.visible);
            const label = node.querySelector('.observer-unit-label b');
            if (label && node.dataset.label!==ship.label) {
                node.dataset.label=ship.label;
                setHudText(label, (ship.label??ship.id).replace(/^(BLUE|RED) /,(_,team)=>t(team)+' '));
            }
            const shield = node.querySelector('[data-observer-shield]');
            const hull = node.querySelector('[data-observer-hull]');
            if (shield)
                shield.style.width = `${percent(ship.shield, ship.maxShield)}%`;
            if (hull)
                hull.style.width = `${percent(ship.hull, ship.maxHull)}%`;
            const state = node.querySelector('small');
            if (state) {
                const shipType = catalog.find((entry) => entry.id === ship.shipType);
                setHudText(state, ship.hull > 0
                    ? editor
                        ? `${t(shipType?.label ?? ship.shipType ?? ship.role ?? '')} · ${t(ship.capital ? 'CAPITAL HULL' : fitLabels[ship.fit] ?? fitLabels.varied)}`
                        : [t(shipType?.label ?? ship.hullId ?? ship.role ?? ''),ship.tier && t(ship.tier.toUpperCase())].filter(Boolean).join(' · ')
                    : t('DESTROYED'));
            }

        }
        for (const [id, node] of this.observerNodes) {
            if (seen.has(id))
                continue;
            node.remove();
            this.observerNodes.delete(id);
        }
    }
    setTouchScale(scale) {
        this.root.style.setProperty('--touch-scale', String(scale));
        this.cockpitArtwork?.invalidate();
    }
    setTouchSteering() {
        this.root.classList.remove('steering-tilt');
        this.root.classList.add('steering-stick');
    }
    // Every fullscreen control — the HUD corner button, the title-screen
    // switch, and the options/pause switch — mirrors the live fullscreen state
    // (icon flips between enter ⛶ and exit ⤡, active state glows gold).
    syncFullscreenButton = () => {
        this.fullscreen?.sync();
        // Standard plus the webkit-prefixed element (older Safari/Edge), so the
        // switch mirrors fullscreen state on every engine.
        const full = Boolean(document.fullscreenElement ?? document.webkitFullscreenElement);
        const icon = full ? '⤡' : '⛶';
        this.root.querySelectorAll('.fullscreen-button, .title-fullscreen-button, .fullscreen-switch').forEach((button) => {
            button.textContent = icon;
            button.classList.toggle('is-fullscreen', full);
            if (this.fullscreen?.mode.iosBrowser) {
                button.setAttribute('aria-label', t('PLAY FULL SCREEN'));
                button.setAttribute('aria-haspopup', 'dialog');
                button.removeAttribute('role');
                button.removeAttribute('aria-checked');
                return;
            }
            if (button.getAttribute('role') === 'switch')
                button.setAttribute('aria-checked', String(full));
            else
                button.setAttribute('aria-pressed', String(full));
        });
    };
    get isModalOpen() {
        if (this.unsavedDialog?.open || this.graphicsLost || this.fullscreen?.dialog.open || this.junkSale?.dialog.open || this.newCareerConfirm || this.storyOpen) return true;
        // The forced-landscape overlay is a modal too: while it blocks play the
        // sim must freeze (the frame loop drops the accumulator for any open
        // modal), so a pilot can't drift into a wall or a pirate's guns while
        // the game is waiting for the phone to be flipped.
        if (this.adventure) return true;
        // These shells survive panel content changes. Read the live classes,
        // as a modal can open in the middle of a multi-step flight frame.
        this.modalPanels ??= ['#map-panel', '#ship-panel', '#pause-panel', '#arena-panel', '#chat-panel', '#multiplayer-panel', '#rotate-notice']
            .map(selector => this.root.querySelector(selector));
        return this.modalPanels.some(panel => !panel?.classList.contains('is-hidden'));
    }
    get isTitleVisible() {
        return this.titleVisible;
    }
    // Forced landscape prompt: whenever the viewport is taller than it is wide
    // (phone, pad, or a portrait window on desktop) the overlay blocks play —
    // on the title screen, in the dock, and in flight — until the device is
    // flipped or the window widened. No dismiss: the game is built for
    // horizontal play.
    // Only viewport changes and entering or leaving the title affect this
    // permanent overlay. Reading innerHeight after replacing a menu would
    // force layout of the new panel before the input handler can return.
    updateOrientationNotice = () => {
        const notice = this.root.querySelector('#rotate-notice');
        if (!notice)
            return;
        const portrait = window.innerHeight > window.innerWidth;
        notice.classList.toggle('is-hidden', !portrait);
        // Switching catalogs reloads the document. Offer it before play only.
        const language = notice.querySelector('.rotate-language');
        if (language) language.hidden = !this.titleVisible;
    };
}
