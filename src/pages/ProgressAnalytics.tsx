import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { formatDuration } from '../utils/format';

type TimeRange = '7' | '30' | '90' | 'all';

export const ProgressAnalytics: React.FC = () => {
  const { data } = useApp();
  const [range, setRange] = useState<TimeRange>('30');

  if (!data) return null;
  const { sessions, skillTrees, skillNodes } = data;

  const filteredSessions = useMemo(() => {
    const completed = sessions.filter((s) => s.status === 'completed');
    if (range === 'all') return completed;
    const days = Number(range);
    const cutoff = Date.now() - days * 86400000;
    return completed.filter((s) => new Date(s.startedAt).getTime() >= cutoff);
  }, [sessions, range]);

  const totalTrainingSec = useMemo(
    () => filteredSessions.reduce((a, s) => a + s.durationSeconds, 0),
    [filteredSessions]
  );
  const totalReps = useMemo(
    () => filteredSessions.reduce((a, s) => a + s.totalRepsRecorded, 0),
    [filteredSessions]
  );

  // Activity over time
  const timelineData = useMemo(() => {
    const byDate = new Map<string, { date: string; minutes: number; reps: number }>();
    filteredSessions
      .slice()
      .reverse()
      .forEach((s) => {
        const key = s.startedAt.slice(0, 10);
        const existing = byDate.get(key) || { date: key.slice(5), minutes: 0, reps: 0 };
        existing.minutes += Math.round(s.durationSeconds / 60);
        existing.reps += s.totalRepsRecorded;
        byDate.set(key, existing);
      });
    return Array.from(byDate.values());
  }, [filteredSessions]);

  // Category breakdown
  const categoryData = useMemo(() => {
    const counts = new Map<string, number>();
    filteredSessions.forEach((s) => {
      counts.set(s.category, (counts.get(s.category) || 0) + 1);
    });
    return Array.from(counts.entries()).map(([category, count]) => ({ category, count }));
  }, [filteredSessions]);

  // Personal records from real sets
  const records = useMemo(() => {
    let bestRepsSet = 0;
    let bestRepsEx = '—';
    let longestSessionSec = 0;
    let highestXp = 0;

    filteredSessions.forEach((s) => {
      if (s.durationSeconds > longestSessionSec) longestSessionSec = s.durationSeconds;
      if (s.xpEarned > highestXp) highestXp = s.xpEarned;
      s.exercises.forEach((ex) => {
        ex.sets.forEach((st) => {
          if (st.completed && st.actualReps > bestRepsSet) {
            bestRepsSet = st.actualReps;
            bestRepsEx = ex.exerciseName;
          }
        });
      });
    });

    return { bestRepsSet, bestRepsEx, longestSessionSec, highestXp };
  }, [filteredSessions]);

  const completedNodes = skillNodes.filter(
    (n) => n.state === 'Completed' || n.state === 'Mastered'
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-main)]">Progress & Analytics</h1>
          <p className="text-xs text-[var(--text-muted)]">
            Real training metrics calculated from your saved sessions and skill tree progressions
          </p>
        </div>

        <div className="flex rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-1">
          {[
            { id: '7', label: '7 days' },
            { id: '30', label: '30 days' },
            { id: '90', label: '90 days' },
            { id: 'all', label: 'All time' },
          ].map((opt) => (
            <button
              key={opt.id}
              onClick={() => setRange(opt.id as TimeRange)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                range === opt.id
                  ? 'bg-[var(--accent-primary)] text-[#090B0F] font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: 'Sessions Completed', val: String(filteredSessions.length) },
          { label: 'Total Training Time', val: formatDuration(totalTrainingSec) },
          { label: 'Total Reps Recorded', val: String(totalReps) },
          { label: 'Skills Completed', val: `${completedNodes} / ${skillNodes.length}` },
        ].map((k) => (
          <div
            key={k.label}
            className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4"
          >
            <div className="text-xs text-[var(--text-muted)]">{k.label}</div>
            <div className="mt-1.5 text-2xl font-bold text-[var(--accent-primary)]">{k.val}</div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5">
          <h2 className="mb-3 text-sm font-bold text-[var(--text-main)]">Training Volume (Minutes)</h2>
          <div className="h-60">
            {timelineData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-[var(--text-muted)]">
                No completed sessions in this time window.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={timelineData}>
                  <XAxis dataKey="date" stroke="#87909D" fontSize={11} tickLine={false} />
                  <YAxis stroke="#87909D" fontSize={11} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#11151C',
                      borderColor: '#252D38',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="minutes"
                    stroke="#B7F34A"
                    fill="#B7F34A"
                    fillOpacity={0.2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5">
          <h2 className="mb-3 text-sm font-bold text-[var(--text-main)]">Sessions by Category</h2>
          <div className="h-60">
            {categoryData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-[var(--text-muted)]">
                Complete workouts to view category distribution.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryData}>
                  <XAxis dataKey="category" stroke="#87909D" fontSize={11} tickLine={false} />
                  <YAxis stroke="#87909D" fontSize={11} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#11151C',
                      borderColor: '#252D38',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" fill="#75D6A0" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Category Skill Completion & Personal Records */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 space-y-3">
          <h2 className="text-sm font-bold text-[var(--text-main)]">Skill Tree Completion</h2>
          {skillTrees.map((t) => {
            const nodes = skillNodes.filter((n) => n.treeId === t.id);
            const done = nodes.filter((n) => n.state === 'Completed' || n.state === 'Mastered').length;
            const pct = nodes.length > 0 ? Math.round((done / nodes.length) * 100) : 0;
            return (
              <div key={t.id}>
                <div className="mb-1 flex justify-between text-xs">
                  <span>{t.name}</span>
                  <span className="text-[var(--text-muted)]">
                    {done}/{nodes.length} ({pct}%)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[var(--bg-main)]">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${pct}%`, backgroundColor: t.accentColor }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5">
          <h2 className="mb-3 text-sm font-bold text-[var(--text-main)]">Personal Records</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] p-3">
              <div className="text-[11px] text-[var(--text-muted)]">Best Single-Set Reps</div>
              <div className="mt-1 text-lg font-bold text-[#B7F34A]">{records.bestRepsSet}</div>
              <div className="truncate text-[10px] text-[var(--text-muted)]">{records.bestRepsEx}</div>
            </div>
            <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] p-3">
              <div className="text-[11px] text-[var(--text-muted)]">Longest Session</div>
              <div className="mt-1 text-lg font-bold text-[#75D6A0]">
                {formatDuration(records.longestSessionSec)}
              </div>
            </div>
            <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] p-3">
              <div className="text-[11px] text-[var(--text-muted)]">Highest Session XP</div>
              <div className="mt-1 text-lg font-bold text-[#5CC8E8]">+{records.highestXp}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
