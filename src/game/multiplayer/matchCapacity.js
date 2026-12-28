// The transport includes browser invites and native peers in the same limit.
// Raid wardens are simulated locally and never occupy a network seat.
export const MAX_PILOTS = 8;
export const MAX_GUESTS = MAX_PILOTS - 1;
export const TEAM_SIZES = Object.freeze([2, 3, 4]);
export const isFreeForAll = mode => mode === 'ffa' || mode === 'quick-dm';
export function pilotLimit({ mode, teamSize = 2 }) {
    if (mode === 'drift'||mode === 'squad') return 4;
    return isFreeForAll(mode) ? MAX_PILOTS : 2 * teamSize;
}
