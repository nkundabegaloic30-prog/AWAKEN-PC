import React from 'react';
import { Award, CheckCircle2, Lock } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatShortDate } from '../utils/format';

export const Achievements: React.FC = () => {
  const { data } = useApp();
  if (!data) return null;

  const unlocked = data.achievements.filter((a) => a.unlocked);
  const locked = data.achievements.filter((a) => !a.unlocked);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-main)]">Achievements</h1>
          <p className="text-xs text-[var(--text-muted)]">
            {unlocked.length} of {data.achievements.length} milestones unlocked
          </p>
        </div>
      </div>

      {/* Unlocked */}
      <div>
        <h2 className="mb-3 text-sm font-semibold text-[#B7F34A]">
          Unlocked ({unlocked.length})
        </h2>
        {unlocked.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-muted)]">
            Complete workouts and explore skill trees to unlock your first achievement.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {unlocked.map((a) => (
              <div
                key={a.id}
                className="rounded-2xl border border-[#B7F34A]/40 bg-[var(--bg-card)] p-4 awaken-glow"
              >
                <div className="flex items-start justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#B7F34A]/15 text-[#B7F34A]">
                    <Award size={20} />
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#75D6A0]">
                    <CheckCircle2 size={13} /> +{a.xpReward} XP
                  </span>
                </div>
                <h3 className="mt-3 text-sm font-bold text-[var(--text-main)]">{a.title}</h3>
                <p className="mt-1 text-xs text-[var(--text-muted)]">{a.description}</p>
                {a.unlockedAt && (
                  <div className="mt-2 text-[10px] text-[var(--text-muted)]">
                    Unlocked {formatShortDate(a.unlockedAt)}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Locked */}
      <div>
        <h2 className="mb-3 text-sm font-semibold text-[var(--text-muted)]">
          Locked ({locked.length})
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {locked.map((a) => (
            <div
              key={a.id}
              className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)]/60 p-4 opacity-80"
            >
              <div className="flex items-start justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--bg-main)] text-[var(--text-muted)]">
                  <Lock size={18} />
                </div>
                <span className="text-[11px] font-medium text-[var(--text-muted)]">
                  +{a.xpReward} XP
                </span>
              </div>
              <h3 className="mt-3 text-sm font-bold text-[var(--text-main)]">{a.title}</h3>
              <p className="mt-1 text-xs text-[var(--text-muted)]">{a.description}</p>
              <div className="mt-2 text-[10px] text-[var(--text-muted)]">Category: {a.category}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
