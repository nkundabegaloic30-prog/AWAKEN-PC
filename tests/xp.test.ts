import { describe, expect, it } from 'vitest';
import { calculateSessionXp, getLevelProgress, getRankForXp } from '../src/utils/xp';

describe('AWAKEN XP and Rank System', () => {
  it('computes ranks accurately at threshold boundaries', () => {
    expect(getRankForXp(0).name).toBe('Initiate');
    expect(getRankForXp(300).name).toBe('Apprentice');
    expect(getRankForXp(900).name).toBe('Disciplined');
    expect(getRankForXp(2000).name).toBe('Warrior');
    expect(getRankForXp(10500).name).toBe('Awakened');
  });

  it('never awards XP for zero completed sets', () => {
    expect(
      calculateSessionXp({ completedSets: 0, totalReps: 0, durationSeconds: 600 })
    ).toBe(0);
  });

  it('calculates positive XP for valid completed sets', () => {
    const xp = calculateSessionXp({ completedSets: 6, totalReps: 60, durationSeconds: 600 });
    expect(xp).toBeGreaterThan(50);
  });

  it('computes level progress percentage accurately', () => {
    const prog = getLevelProgress(150);
    expect(prog.rank.name).toBe('Initiate');
    expect(prog.progressPercent).toBe(50);
    expect(prog.xpNeededForNext).toBe(150);
  });
});
