// Gage's three-card game. The deck follows from the save seed and the number of
// the hand, and the stake leaves the wallet when the cards are dealt, so leaving
// the table or reloading never buys a second look.
import {seededRandom} from './random.js';
import {PURSE, STAKES, regularState} from './barRegulars.js';
import {recordSortieCredit} from './careerMetrics.js';

const REFILL = 600;

function deck(seed, n) {
    const rng = seededRandom(seed + ':wager:' + n);
    const cards = Array.from({length:36}, (_, i) => i % 9 + 1);
    for (let i = cards.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    // Drawn with the deal, so swapping cannot change his mind.
    return {cards, nerve:rng(), slip:rng()};
}

// Three of a kind, run, pair, high card. The kickers break every other tie.
export function score(hand) {
    const c = [...hand].sort((a, b) => b - a);
    if (c[0] === c[2]) return 3e6 + c[0];
    if (c[0] - c[1] === 1 && c[1] - c[2] === 1) return 2e6 + c[0];
    if (c[0] === c[1]) return 1e6 + c[0] * 100 + c[2];
    if (c[1] === c[2]) return 1e6 + c[1] * 100 + c[0];
    return c[0] * 10000 + c[1] * 100 + c[2];
}

// He throws away the card that spoils a pair or a run, or else the lowest.
function hisSwap(cards) {
    const value = score(cards);
    if (value >= 2e6) return -1;
    const pair = cards.findIndex((c, i) => cards.filter(x => x === c).length === 1 && value >= 1e6);
    return pair >= 0 ? pair : cards.indexOf(Math.min(...cards));
}

export function table(save) {
    const {wager} = regularState(save), {hand} = wager;
    if (!hand) return;
    const {cards, nerve, slip} = deck(save.world.seed, wager.n);
    const mine = cards.slice(0, 3), his = cards.slice(3, 6);
    const drops = hisSwap(his);
    if (drops >= 0) his[drops] = cards[7];
    if (hand.swap !== undefined) mine[hand.swap] = cards[6];
    const value = score(his);
    const bluff = value < 1e6 && nerve < .35;
    const raises = value >= 1e6 + 500 || bluff;
    // He gives a bluff away most of the time. Now and then a good hand makes
    // him fidget as well.
    const fidgets = bluff ? slip < .85 : slip < .12;
    return {mine, his, raises, bluff, fidgets, stake:hand.stake, phase:hand.phase, drew:drops >= 0, value};
}

export function purse(save) {
    const {wager} = regularState(save), elapsed = save.world.time - wager.at;
    if (elapsed > 0) {
        if (wager.purse < PURSE) wager.purse = Math.min(PURSE, Math.round(wager.purse + elapsed * PURSE / REFILL));
        wager.at = save.world.time;
    }
    return wager.purse;
}
// Both players can put in the stake twice. He never plays for money he does not have.
export const stakesOpen = save => STAKES.filter(stake => save.player.credits >= 2 * stake && purse(save) >= 2 * stake);

function pay(save, credits) {
    save.player.credits += credits;
    recordSortieCredit(save, credits, 'other');
}

export function deal(save, stake) {
    const {wager} = regularState(save);
    if (wager.hand || !stakesOpen(save).includes(stake)) return false;
    wager.n++;
    wager.hand = {stake, phase:'swap'};
    pay(save, -stake);
    return true;
}
export function swapCard(save, index) {
    const {hand} = regularState(save).wager;
    if (hand?.phase !== 'swap') return;
    if ([0, 1, 2].includes(index)) hand.swap = index;
    hand.phase = table(save).raises ? 'answer' : 'bet';
}

// Settle a hand and return what everybody at the table saw.
export function finish(save, move) {
    const {wager} = regularState(save), view = table(save);
    if (!view || view.phase === 'swap') return;
    const {stake, mine, his} = view;
    let bet = stake, result;
    if (move === 'fold') result = 'folded';
    else {
        if (view.phase === 'answer' || move === 'raise') {
            // A short wallet cannot put in the second stake. It was checked at
            // the deal, but the pilot may have spent money since.
            if (save.player.credits < stake) return;
            // After a check he pays to see a raise with any pair.
            if (move === 'raise' && view.value < 1e6 + 300) result = 'backed-down';
            else {
                bet += stake;
                pay(save, -stake);
            }
        }
        const difference = score(mine) - score(his);
        result ??= difference > 0 ? 'won' : difference < 0 ? 'lost' : 'split';
    }
    if (result === 'won' || result === 'backed-down') {
        pay(save, 2 * bet);
        wager.purse = Math.max(0, wager.purse - bet);
    } else if (result === 'split') pay(save, bet);
    else wager.purse += bet;
    delete wager.hand;
    return {result, mine, his, bet, bluff:view.bluff, raised:view.raises, seen:!['folded', 'backed-down'].includes(result), n:wager.n};
}
