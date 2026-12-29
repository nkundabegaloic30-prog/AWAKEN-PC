import { RankInfo, TrainingSession } from '../types';

export const RANKS: RankInfo[] = [
  {
    name: 'Initiate',
    minXp: 0,
    nextXp: 300,
    color: '#87909D',
    description: 'Stepping onto the mat and building foundational movement awareness.',
    badgeIcon: 'Shield',
  },
  {
    name: 'Apprentice',
    minXp: 300,
    nextXp: 900,
    color: '#75D6A0',
    description: 'Developing consistent training habits and clean basic patterns.',
    badgeIcon: 'Compass',
  },
  {
    name: 'Disciplined',
    minXp: 900,
    nextXp: 2000,
    color: '#5CC8E8',
    description: 'Demonstrating steady progression across push, pull, core, and legs.',
    badgeIcon: 'Flame',
  },
  {
    name: 'Warrior',
    minXp: 2000,
    nextXp: 3800,
    color: '#B7F34A',
    description: 'Commanding bodyweight control with intermediate strength skills.',
    badgeIcon: 'Swords',
  },
  {
    name: 'Elite',
    minXp: 3800,
    nextXp: 6500,
    color: '#E8B65C',
    description: 'Mastering unilateral strength, strict levers, and high-control holds.',
    badgeIcon: 'Crown',
  },
  {
    name: 'Master',
    minXp: 6500,
    nextXp: 10500,
    color: '#C084FC',
    description: 'Refining advanced calisthenics skills with precision and poise.',
    badgeIcon: 'Award',
  },
  {
    name: 'Awakened',
    minXp: 10500,
    nextXp: null,
    color: '#B7F34A',
    description: 'Peak movement mastery, discipline, and mind-body control.',
    badgeIcon: 'Sparkles',
  },
];

export function getRankForXp(xp: number): RankInfo {
  let current = RANKS[0];
  for (const rank of RANKS) {
    if (xp >= rank.minXp) {
      current = rank;
    }
  }
  return current;
}

export function getLevelProgress(xp: number): {
  rank: RankInfo;
  progressPercent: number;
  xpInLevel: number;
  xpNeededForNext: number;
} {
  const rank = getRankForXp(xp);
  if (rank.nextXp === null) {
    return { rank, progressPercent: 100, xpInLevel: xp - rank.minXp, xpNeededForNext: 0 };
  }
  const span = rank.nextXp - rank.minXp;
  const inLevel = Math.max(0, xp - rank.minXp);
  const progressPercent = Math.min(100, Math.round((inLevel / span) * 100));
  return {
    rank,
    progressPercent,
    xpInLevel: inLevel,
    xpNeededForNext: Math.max(0, rank.nextXp - xp),
  };
}

export function calculateSessionXp(params: {
  completedSets: number;
  totalReps: number;
  durationSeconds: number;
}): number {
  if (params.completedSets <= 0) return 0;
  // Require real recorded training activity: base + sets + reps/duration
  const setXp = params.completedSets * 12;
  const repXp = Math.min(80, Math.floor(params.totalReps * 0.6));
  const timeBonus = params.durationSeconds >= 180 ? Math.min(40, Math.floor(params.durationSeconds / 60) * 2) : 0;
  return Math.max(15, setXp + repXp + timeBonus);
}

export function calculateTrainingStreak(sessions: TrainingSession[]): number {
  const completed = sessions.filter((s) => s.status === 'completed');
  if (completed.length === 0) return 0;

  const uniqueDays = Array.from(
    new Set(
      completed.map((s) => {
        const d = new Date(s.startedAt);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      })
    )
  ).sort((a, b) => (a > b ? -1 : 1));

  if (uniqueDays.length === 0) return 0;

  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;

  if (uniqueDays[0] !== todayStr && uniqueDays[0] !== yesterdayStr) {
    return 0;
  }

  let streak = 1;
  for (let i = 1; i < uniqueDays.length; i++) {
    const prev = new Date(uniqueDays[i - 1] + 'T00:00:00');
    const curr = new Date(uniqueDays[i] + 'T00:00:00');
    const diffDays = Math.round((prev.getTime() - curr.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays === 1) {
      streak++;
    } else {
      break;
    }
  }
  return streak;
}
