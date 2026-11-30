// Cup rivals grow by rank, squad size and gear. Bots still use the same
// fighting rules as friendly bots at the same rank.
export const cupRounds = [
  { tier: 0, weapon: 0, sizeScale: .8, minSize: 5 },
  { tier: 1, weapon: 1, sizeScale: 1, minSize: 7 },
  { tier: 2, weapon: 1, sizeScale: 1.2, minSize: 9 },
  { tier: 3, weapon: 3, sizeScale: 1.4, minSize: 11 },
];
export function cupOpponent(size: number, completedRounds: number) {
  const round = cupRounds[Math.max(0, Math.min(3, Math.floor(completedRounds)))];
  return {
    size: Math.min(10000, Math.max(round.minSize, Math.ceil(size * round.sizeScale))),
    tier: round.tier,
    weapon: round.weapon,
    ammo: 0,
    human: false,
  };
}

// Save a whole cup's rivals once. Upgrades during that cup only help the player.
export function createCupArmies(size: number) {
  return cupRounds.map((_, round) => cupOpponent(size, round));
}

export function normalOpponent(profile: { size: number; wins: number }) {
  const stage = profile.wins;
  return {
    size: profile.size,
    tier: Math.min(4, Math.floor(stage / 2)),
    weapon: Math.min(4, Math.floor(stage / 3)),
    ammo: 0,
    human: false,
  };
}

// Each loss softens only this cup round's retry; a new cup resets the help.
export function cupRetryEase(losses: number) {
  return Math.max(.55, 1 - Math.max(0, losses) * .1);
}
