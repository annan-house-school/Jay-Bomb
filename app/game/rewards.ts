export const cupRewards = [5000, 10000, 15000, 20000];
export function winReward(mode: string, completedRounds: number) {
  return mode === 'cup'
    ? cupRewards[Math.max(0, Math.min(3, Math.floor(completedRounds)))]
    : 5000;
}
