import React, { useMemo } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  Dumbbell,
  Flame,
  GitBranch,
  Play,
  Sparkles,
  TrendingUp,
  Zap,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { calculateTrainingStreak, getLevelProgress } from '../utils/xp';
import { formatDateTime } from '../utils/format';
import { RankBadge } from '../components/ui/RankBadge';

export const Dashboard: React.FC = () => {
  const { data, startWorkout, setActivePage } = useApp();
  if (!data || !data.user) return null;

  const { user, skillTrees, skillNodes, workouts, sessions, achievements, xpTransactions, exercises } = data;
  const completedSessions = sessions.filter((s) => s.status === 'completed');
  const unlockedNodes = skillNodes.filter((n) => n.state !== 'Locked');
  const streak = calculateTrainingStreak(sessions);
  const level = getLevelProgress(user.xp);

  // Choose recommended workout based on experience/history
  const recommendedWorkout = useMemo(() => {
    if (workouts.length === 0) return null;
    if (completedSessions.length === 0) {
      return workouts.find((w) => w.id === 'tpl-beginner-full-body') || workouts[0];
    }
    const lastCategory = completedSessions[0].category;
    const nextCandidate = workouts.find((w) => w.category !== lastCategory);
    return nextCandidate || workouts[0];
  }, [workouts, completedSessions]);

  const exerciseMap = useMemo(() => {
    const m = new Map<string, string>();
    exercises.forEach((e) => m.set(e.id, e.name));
    return m;
  }, [exercises]);

  // Weekly activity chart data (real data for the last 7 days)
  const weeklyData = useMemo(() => {
    const days: Array<{ day: string; dateKey: string; minutes: number; sessions: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const label = d.toLocaleDateString(undefined, { weekday: 'short' });
      const daySessions = completedSessions.filter((s) => s.startedAt.slice(0, 10) === dateKey);
      const minutes = Math.round(daySessions.reduce((acc, s) => acc + s.durationSeconds, 0) / 60);
      days.push({ day: label, dateKey, minutes, sessions: daySessions.length });
    }
    return days;
  }, [completedSessions]);

  // Recent activity feed
  const recentActivity = useMemo(() => {
    const items: Array<{ id: string; title: string; subtitle: string; date: string; kind: string }> = [];
    completedSessions.slice(0, 4).forEach((s) => {
      items.push({
        id: `act-s-${s.id}`,
        title: `Completed ${s.workoutName}`,
        subtitle: `${s.totalSetsCompleted} sets • ${s.totalRepsRecorded} reps • +${s.xpEarned} XP`,
        date: s.endedAt || s.startedAt,
        kind: 'workout',
      });
    });
    achievements
      .filter((a) => a.unlocked && a.unlockedAt)
      .slice(0, 3)
      .forEach((a) => {
        items.push({
          id: `act-a-${a.id}`,
          title: `Achievement: ${a.title}`,
          subtitle: a.description,
          date: a.unlockedAt!,
          kind: 'achievement',
        });
      });
    xpTransactions
      .filter((t) => t.source === 'skill_node' || t.source === 'skill_mastery')
      .slice(0, 3)
      .forEach((t) => {
        items.push({
          id: `act-x-${t.id}`,
          title: t.description,
          subtitle: `+${t.amount} XP`,
          date: t.createdAt,
          kind: 'skill',
        });
      });
    return items.sort((a, b) => (a.date > b.date ? -1 : 1)).slice(0, 6);
  }, [completedSessions, achievements, xpTransactions]);

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--border-color)] bg-gradient-to-r from-[#11151C] via-[#151C26] to-[#11151C] p-6 lg:flex-row lg:items-center">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-[var(--text-main)]">
              Welcome back, {user.displayName}
            </h1>
            <RankBadge xp={user.xp} />
          </div>
          <p className="mt-1.5 text-sm text-[var(--text-muted)]">
            Your next level begins with your next session.
          </p>
        </div>

        <div className="w-full max-w-xs">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-medium text-[var(--text-main)]">{level.rank.name} Progress</span>
            <span className="text-[var(--text-muted)]">
              {user.xp} XP {level.rank.nextXp ? `/ ${level.rank.nextXp} XP` : '(Max Rank)'}
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#090B0F]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#B7F34A] to-[#75D6A0] transition-all duration-300"
              style={{ width: `${level.progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-6">
        {[
          { label: 'Current Rank', value: level.rank.name, icon: Award, accent: level.rank.color },
          { label: 'Completed Workouts', value: String(completedSessions.length), icon: CheckCircle2, accent: '#75D6A0' },
          { label: 'Skills Unlocked', value: `${unlockedNodes.length}/${skillNodes.length}`, icon: GitBranch, accent: '#5CC8E8' },
          { label: 'Training XP', value: `${user.xp}`, icon: Zap, accent: '#B7F34A' },
          { label: 'Training Streak', value: `${streak} day${streak === 1 ? '' : 's'}`, icon: Flame, accent: '#E8B65C' },
          { label: 'Total Sessions', value: String(sessions.length), icon: TrendingUp, accent: '#B7F34A' },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-[var(--text-muted)]">{stat.label}</span>
                <Icon size={15} style={{ color: stat.accent }} />
              </div>
              <div className="mt-2 text-xl font-bold text-[var(--text-main)]">{stat.value}</div>
            </div>
          );
        })}
      </div>

      {/* Middle Row: Today's Training + Skill Progression Overview */}
      <div className="grid gap-6 lg:grid-cols-5">
        {/* Today's Training */}
        <div className="flex flex-col justify-between rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 lg:col-span-3">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold tracking-widest text-[var(--accent-primary)] uppercase">
                Today&apos;s Recommended Training
              </span>
              {recommendedWorkout && (
                <span className="rounded-full border border-[var(--border-color)] bg-[var(--bg-main)] px-2.5 py-0.5 text-xs text-[var(--text-muted)]">
                  {recommendedWorkout.category}
                </span>
              )}
            </div>

            {recommendedWorkout ? (
              <>
                <h2 className="mt-2 text-xl font-bold text-[var(--text-main)]">
                  {recommendedWorkout.name}
                </h2>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  {recommendedWorkout.description}
                </p>

                <div className="mt-4 flex items-center gap-4 text-xs text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock size={14} className="text-[#75D6A0]" />
                    ~{recommendedWorkout.estimatedDurationMin} min
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Dumbbell size={14} className="text-[#B7F34A]" />
                    {recommendedWorkout.exercises.length} exercises
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {recommendedWorkout.exercises.map((item) => (
                    <span
                      key={item.id}
                      className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-main)] px-2.5 py-1 text-xs text-[var(--text-main)]"
                    >
                      {exerciseMap.get(item.exerciseId) || item.exerciseId} • {item.sets}×
                      {item.holdSeconds > 0 ? `${item.holdSeconds}s` : item.targetReps}
                    </span>
                  ))}
                </div>
              </>
            ) : (
              <p className="mt-3 text-sm text-[var(--text-muted)]">
                Create your first workout in Workout Builder to get started.
              </p>
            )}
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            {recommendedWorkout && (
              <button
                onClick={() => startWorkout(recommendedWorkout)}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-5 py-2.5 text-sm font-semibold text-[#090B0F] transition hover:opacity-90"
              >
                <Play size={16} fill="currentColor" />
                <span>Start Workout</span>
              </button>
            )}
            <button
              onClick={() => setActivePage('workout-builder')}
              className="rounded-xl border border-[var(--border-color)] px-4 py-2.5 text-xs font-medium text-[var(--text-main)] transition hover:bg-white/5"
            >
              Choose Another Workout
            </button>
          </div>
        </div>

        {/* Skill Progression Overview */}
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-[var(--text-main)]">Skill Progression</h2>
            <button
              onClick={() => setActivePage('skill-trees')}
              className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
            >
              Open Trees
            </button>
          </div>

          <div className="space-y-4">
            {skillTrees.map((tree) => {
              const nodes = skillNodes.filter((n) => n.treeId === tree.id);
              const done = nodes.filter(
                (n) => n.state === 'Completed' || n.state === 'Mastered'
              ).length;
              const pct = nodes.length > 0 ? Math.round((done / nodes.length) * 100) : 0;
              return (
                <div key={tree.id}>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-[var(--text-main)]">{tree.name}</span>
                    <span className="text-[var(--text-muted)]">
                      {done}/{nodes.length} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-main)]">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${pct}%`, backgroundColor: tree.accentColor }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Row: Weekly Activity Chart + Recent Activity */}
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 lg:col-span-3">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[var(--text-main)]">Weekly Activity</h2>
              <p className="text-xs text-[var(--text-muted)]">
                Training minutes recorded over the last 7 days
              </p>
            </div>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyData}>
                <XAxis dataKey="day" stroke="#87909D" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#87909D" fontSize={12} tickLine={false} axisLine={false} unit="m" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#11151C',
                    borderColor: '#252D38',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="minutes" name="Minutes" fill="#B7F34A" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 lg:col-span-2">
          <h2 className="mb-4 text-base font-semibold text-[var(--text-main)]">Recent Activity</h2>
          {recentActivity.length === 0 ? (
            <div className="flex h-44 flex-col items-center justify-center text-center">
              <Sparkles size={24} className="mb-2 text-[var(--text-muted)]" />
              <p className="text-xs text-[var(--text-muted)]">
                Complete your first workout or skill milestone to see your activity feed.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {recentActivity.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] p-3"
                >
                  <div className="text-xs font-semibold text-[var(--text-main)]">{item.title}</div>
                  <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">{item.subtitle}</div>
                  <div className="mt-1 text-[10px] text-[var(--text-muted)]">
                    {formatDateTime(item.date)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
