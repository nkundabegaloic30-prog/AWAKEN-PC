import React, { useMemo, useState } from 'react';
import { Copy, Eye, Search, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { FormReport, TrainingSession } from '../types';
import { formatDateTime, formatDuration } from '../utils/format';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';

export const TrainingHistory: React.FC = () => {
  const { data, bridge, setData, startWorkout, pushNotification } = useApp();
  const [tab, setTab] = useState<'sessions' | 'vision'>('sessions');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [selectedSession, setSelectedSession] = useState<TrainingSession | null>(null);
  const [selectedReport, setSelectedReport] = useState<FormReport | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TrainingSession | null>(null);

  if (!data) return null;

  const filteredSessions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.sessions.filter((s) => {
      if (category !== 'All' && s.category !== category) return false;
      if (q && !`${s.workoutName} ${s.category} ${s.notes}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [data.sessions, search, category]);

  const handleDuplicateToBuilder = (s: TrainingSession) => {
    const matched = s.workoutId ? data.workouts.find((w) => w.id === s.workoutId) : null;
    if (matched) {
      startWorkout(matched);
    } else {
      pushNotification('Workout Ready', 'Create a custom workout from this session in Workout Builder.', 'info');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const snap = await bridge.deleteSession(deleteTarget.id);
    setData(snap);
    setDeleteTarget(null);
    pushNotification('Record Deleted', 'Training session removed from history.', 'warning');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-main)]">Training History</h1>
          <p className="text-xs text-[var(--text-muted)]">
            Review past workouts, recorded sets, and AWAKEN VISION form reports
          </p>
        </div>

        <div className="flex rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-1">
          <button
            onClick={() => setTab('sessions')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-medium ${
              tab === 'sessions'
                ? 'bg-[var(--accent-primary)] text-[#090B0F] font-semibold'
                : 'text-[var(--text-muted)]'
            }`}
          >
            Sessions ({data.sessions.length})
          </button>
          <button
            onClick={() => setTab('vision')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-medium ${
              tab === 'vision'
                ? 'bg-[var(--accent-primary)] text-[#090B0F] font-semibold'
                : 'text-[var(--text-muted)]'
            }`}
          >
            Form Reports ({data.formReports.length})
          </button>
        </div>
      </div>

      {tab === 'sessions' ? (
        <>
          <div className="flex flex-wrap gap-3 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
            <div className="relative min-w-52 flex-1">
              <Search
                size={14}
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[var(--text-muted)]"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search history..."
                className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] py-2 pr-3 pl-9 text-xs"
              />
            </div>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] px-3 py-2 text-xs"
            >
              {['All', 'Full Body', 'Push', 'Pull', 'Core', 'Legs', 'Mobility'].map((c) => (
                <option key={c} value={c}>
                  Category: {c}
                </option>
              ))}
            </select>
          </div>

          {filteredSessions.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] py-16 text-center text-xs text-[var(--text-muted)]">
              No training sessions recorded yet.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredSessions.map((s) => (
                <div
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-[var(--bg-main)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]">
                        {s.category}
                      </span>
                      <span className="text-xs text-[var(--text-muted)]">
                        {formatDateTime(s.startedAt)}
                      </span>
                    </div>
                    <h3 className="mt-1 text-base font-bold text-[var(--text-main)]">{s.workoutName}</h3>
                    <div className="mt-1 text-xs text-[var(--text-muted)]">
                      {formatDuration(s.durationSeconds)} • {s.totalSetsCompleted} sets •{' '}
                      {s.totalRepsRecorded} reps • +{s.xpEarned} XP
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setSelectedSession(s)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-color)] px-3 py-1.5 text-xs hover:bg-white/5"
                    >
                      <Eye size={13} /> Details
                    </button>
                    <button
                      onClick={() => handleDuplicateToBuilder(s)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-color)] px-3 py-1.5 text-xs hover:bg-white/5"
                    >
                      <Copy size={13} /> Repeat
                    </button>
                    <button
                      onClick={() => setDeleteTarget(s)}
                      className="rounded-xl p-2 text-[#E36D6D] hover:bg-[#E36D6D]/10"
                      title="Delete record"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-3">
          {data.formReports.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] py-16 text-center text-xs text-[var(--text-muted)]">
              No AWAKEN VISION form reports yet. Enable the AI Camera Coach during a workout to generate one.
            </div>
          ) : (
            data.formReports.map((r) => (
              <div
                key={r.id}
                onClick={() => setSelectedReport(r)}
                className="cursor-pointer rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4 hover:border-[var(--accent-primary)]/40"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[var(--text-main)]">{r.workoutName}</h3>
                  <span className="text-xs text-[var(--text-muted)]">{formatDateTime(r.createdAt)}</span>
                </div>
                <p className="mt-1 text-xs text-[var(--text-muted)]">{r.overallSummary}</p>
              </div>
            ))
          )}
        </div>
      )}

      <Modal
        open={Boolean(selectedSession)}
        onClose={() => setSelectedSession(null)}
        title={selectedSession?.workoutName || ''}
        subtitle={selectedSession ? formatDateTime(selectedSession.startedAt) : undefined}
      >
        {selectedSession && (
          <div className="space-y-3">
            {selectedSession.exercises.map((ex) => (
              <div
                key={ex.id}
                className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] p-3"
              >
                <div className="text-sm font-semibold">{ex.exerciseName}</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {ex.sets.map((st) => (
                    <span
                      key={st.id}
                      className={`rounded-lg px-2.5 py-1 text-xs ${
                        st.completed
                          ? 'bg-[#75D6A0]/15 text-[#75D6A0]'
                          : 'bg-[#252D38] text-[#87909D]'
                      }`}
                    >
                      Set {st.setNumber}: {st.completed ? `${st.actualReps} reps` : 'Skipped'}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(selectedReport)}
        onClose={() => setSelectedReport(null)}
        title="AWAKEN VISION Form Report"
        subtitle={selectedReport ? `${selectedReport.workoutName} • ${formatDateTime(selectedReport.createdAt)}` : undefined}
      >
        {selectedReport && (
          <div className="space-y-3">
            <p className="text-xs text-[var(--text-muted)]">{selectedReport.overallSummary}</p>
            {selectedReport.exercisesAnalysed.map((ex) => (
              <div
                key={ex.exerciseId}
                className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] p-3 text-xs space-y-1"
              >
                <div className="font-bold text-[var(--text-main)]">{ex.exerciseName}</div>
                <div className="text-[#75D6A0]">
                  Reps detected: {ex.repsDetected} • Hold tracked: {ex.holdSecondsTracked}s
                </div>
                <div className="text-[var(--text-muted)]">
                  Observations: {ex.observations.join(' ')}
                </div>
                <div className="text-[#5CC8E8]">
                  Practice areas: {ex.practiceAreas.join(' ')}
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Session Record"
        message={`Delete "${deleteTarget?.workoutName}" from your training history?`}
        confirmLabel="Delete"
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
