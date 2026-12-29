import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Pause,
  Play,
  SkipForward,
  Square,
  Timer,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { FormReport, SessionExercise, Workout } from '../types';
import { calculateSessionXp } from '../utils/xp';
import { formatDuration } from '../utils/format';
import { playChime } from '../utils/audio';
import { ExerciseIllustration } from '../components/ui/ExerciseIllustration';
import { CameraSetupModal } from '../components/vision/CameraSetupModal';
import { AwakenVisionPanel } from '../components/vision/AwakenVisionPanel';
import { FormReportService } from '../vision/FormReportService';
import { VisionRuleKey } from '../vision/types';

const RESUME_KEY = 'awaken_active_session_v1';

interface ActiveSessionState {
  sessionId: string;
  workoutId: string | null;
  workoutName: string;
  category: Workout['category'];
  startedAt: string;
  elapsedSec: number;
  currentExIdx: number;
  exercises: SessionExercise[];
  notes: string;
}

export const TrainingSession: React.FC = () => {
  const {
    data,
    bridge,
    setData,
    activeWorkoutToStart,
    clearActiveWorkoutToStart,
    pushNotification,
    setActivePage,
  } = useApp();

  const [session, setSession] = useState<ActiveSessionState | null>(null);
  const [paused, setPaused] = useState(false);
  const [restRemaining, setRestRemaining] = useState(0);
  const [repsInput, setRepsInput] = useState(10);
  const [summary, setSummary] = useState<{
    workoutName: string;
    exercisesCompleted: number;
    setsCompleted: number;
    repsRecorded: number;
    durationSeconds: number;
    xpEarned: number;
    newlyUnlockedNodes: string[];
    newlyUnlockedAchievements: string[];
    formReport: FormReport | null;
  } | null>(null);

  const [cameraSetupOpen, setCameraSetupOpen] = useState(false);
  const [visionEnabled, setVisionEnabled] = useState(false);
  const [cameraDeviceId, setCameraDeviceId] = useState('');
  const reportServiceRef = useRef(new FormReportService());

  const [resumable, setResumable] = useState<ActiveSessionState | null>(() => {
    try {
      const raw = localStorage.getItem(RESUME_KEY);
      return raw ? (JSON.parse(raw) as ActiveSessionState) : null;
    } catch {
      return null;
    }
  });

  const exerciseMap = useMemo(() => {
    const m = new Map((data?.exercises || []).map((e) => [e.id, e]));
    return m;
  }, [data?.exercises]);

  const beginWorkout = (w: Workout) => {
    const sessionId = `sess-${Date.now()}`;
    const built: ActiveSessionState = {
      sessionId,
      workoutId: w.id,
      workoutName: w.name,
      category: w.category,
      startedAt: new Date().toISOString(),
      elapsedSec: 0,
      currentExIdx: 0,
      notes: '',
      exercises: w.exercises.map((item, idx) => {
        const ex = exerciseMap.get(item.exerciseId);
        return {
          id: `${sessionId}-ex-${idx}`,
          sessionId,
          exerciseId: item.exerciseId,
          exerciseName: ex?.name || item.exerciseId,
          orderIndex: idx,
          sets: Array.from({ length: item.sets }, (_, sIdx) => ({
            id: `${sessionId}-ex-${idx}-s-${sIdx + 1}`,
            sessionExerciseId: `${sessionId}-ex-${idx}`,
            setNumber: sIdx + 1,
            targetReps: item.targetReps,
            actualReps: item.targetReps,
            holdSeconds: item.holdSeconds,
            completed: false,
            completedAt: '',
          })),
        };
      }),
    };
    reportServiceRef.current.reset();
    setSummary(null);
    setSession(built);
    setPaused(false);
    setRestRemaining(0);
    setRepsInput(built.exercises[0]?.sets[0]?.targetReps ?? 10);
  };

  useEffect(() => {
    if (activeWorkoutToStart && data) {
      beginWorkout(activeWorkoutToStart);
      clearActiveWorkoutToStart();
    }
  }, [activeWorkoutToStart, data]);

  // Persist interrupted session locally
  useEffect(() => {
    if (session) {
      localStorage.setItem(RESUME_KEY, JSON.stringify(session));
    }
  }, [session]);

  // Elapsed & Rest Timers
  useEffect(() => {
    if (!session || paused) return;
    const timer = setInterval(() => {
      setSession((prev) => (prev ? { ...prev, elapsedSec: prev.elapsedSec + 1 } : null));
      setRestRemaining((r) => {
        if (r === 1) {
          playChime('restEnd', data?.settings.soundEnabled ?? true);
        }
        return r > 0 ? r - 1 : 0;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [session, paused, data?.settings.soundEnabled]);

  if (!data) return null;

  const currentEx = session?.exercises[session.currentExIdx];
  const currentExMeta = currentEx ? exerciseMap.get(currentEx.exerciseId) : undefined;
  const nextEx = session ? session.exercises[session.currentExIdx + 1] : undefined;
  const nextIncompleteSet = currentEx?.sets.find((s) => !s.completed);

  const totalSets = session ? session.exercises.reduce((a, e) => a + e.sets.length, 0) : 0;
  const completedSetsCount = session
    ? session.exercises.reduce((a, e) => a + e.sets.filter((s) => s.completed).length, 0)
    : 0;

  const handleCompleteSet = () => {
    if (!session || !currentEx || !nextIncompleteSet) return;
    const nowIso = new Date().toISOString();
    const updatedExercises = session.exercises.map((ex, idx) => {
      if (idx !== session.currentExIdx) return ex;
      return {
        ...ex,
        sets: ex.sets.map((st) =>
          st.id === nextIncompleteSet.id
            ? { ...st, completed: true, actualReps: repsInput, completedAt: nowIso }
            : st
        ),
      };
    });

    playChime('set', data.settings.soundEnabled);
    setSession({ ...session, exercises: updatedExercises });
    setRestRemaining(data.settings.defaultRestSec || 60);
  };

  const handleEndWorkout = async () => {
    if (!session) return;
    setVisionEnabled(false);
    localStorage.removeItem(RESUME_KEY);
    setResumable(null);

    const setsDone = session.exercises.reduce(
      (a, e) => a + e.sets.filter((s) => s.completed).length,
      0
    );
    const repsDone = session.exercises.reduce(
      (a, e) =>
        a + e.sets.filter((s) => s.completed).reduce((sa, s) => sa + (s.actualReps || 0), 0),
      0
    );
    const xpEarned = calculateSessionXp({
      completedSets: setsDone,
      totalReps: repsDone,
      durationSeconds: session.elapsedSec,
    });

    const res = await bridge.saveCompletedSession({
      id: session.sessionId,
      workoutId: session.workoutId,
      workoutName: session.workoutName,
      category: session.category,
      status: setsDone > 0 ? 'completed' : 'abandoned',
      startedAt: session.startedAt,
      endedAt: new Date().toISOString(),
      durationSeconds: session.elapsedSec,
      totalSetsCompleted: setsDone,
      totalRepsRecorded: repsDone,
      xpEarned,
      notes: session.notes,
      exercises: session.exercises,
    });

    let formReport: FormReport | null = null;
    const builtReport = reportServiceRef.current.buildReport(
      session.sessionId,
      session.workoutName
    );
    if (builtReport) {
      formReport = builtReport;
      const snapAfterReport = await bridge.saveFormReport(builtReport);
      setData(snapAfterReport);
    } else {
      setData(res.snapshot);
    }

    if (setsDone > 0) {
      playChime('complete', data.settings.soundEnabled);
      pushNotification(
        'Workout Complete!',
        `Earned +${xpEarned} XP from ${session.workoutName}.`,
        'success'
      );
    }

    setSummary({
      workoutName: session.workoutName,
      exercisesCompleted: session.exercises.filter((e) => e.sets.some((s) => s.completed)).length,
      setsCompleted: setsDone,
      repsRecorded: repsDone,
      durationSeconds: session.elapsedSec,
      xpEarned,
      newlyUnlockedNodes: res.newlyUnlockedNodes,
      newlyUnlockedAchievements: res.newlyUnlockedAchievements,
      formReport,
    });
    setSession(null);
  };

  // Summary Screen
  if (summary) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="rounded-2xl border border-[#B7F34A]/40 bg-[var(--bg-card)] p-6">
          <div className="flex items-center gap-3">
            <CheckCircle2 size={28} className="text-[#B7F34A]" />
            <div>
              <h1 className="text-2xl font-bold text-[var(--text-main)]">Workout Summary</h1>
              <p className="text-xs text-[var(--text-muted)]">{summary.workoutName}</p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-5">
            {[
              { label: 'Exercises', val: String(summary.exercisesCompleted) },
              { label: 'Sets Completed', val: String(summary.setsCompleted) },
              { label: 'Reps Recorded', val: String(summary.repsRecorded) },
              { label: 'Duration', val: formatDuration(summary.durationSeconds) },
              { label: 'XP Earned', val: `+${summary.xpEarned}` },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] p-3"
              >
                <div className="text-[11px] text-[var(--text-muted)]">{item.label}</div>
                <div className="mt-1 text-lg font-bold text-[var(--accent-primary)]">{item.val}</div>
              </div>
            ))}
          </div>

          {summary.newlyUnlockedNodes.length > 0 && (
            <div className="mt-4 rounded-xl border border-[#75D6A0]/40 bg-[#75D6A0]/10 p-3 text-xs text-[#75D6A0]">
              Newly Unlocked Skills: {summary.newlyUnlockedNodes.join(', ')}
            </div>
          )}
          {summary.newlyUnlockedAchievements.length > 0 && (
            <div className="mt-3 rounded-xl border border-[#E8B65C]/40 bg-[#E8B65C]/10 p-3 text-xs text-[#E8B65C]">
              Achievements Earned: {summary.newlyUnlockedAchievements.join(', ')}
            </div>
          )}

          {summary.formReport && (
            <div className="mt-5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] p-4">
              <h3 className="text-sm font-bold text-[var(--text-main)]">
                AWAKEN VISION — Post-Workout Form Report
              </h3>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                {summary.formReport.overallSummary}
              </p>
              <div className="mt-3 space-y-2">
                {summary.formReport.exercisesAnalysed.map((ex) => (
                  <div
                    key={ex.exerciseId}
                    className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between font-semibold">
                      <span>{ex.exerciseName}</span>
                      <span className="text-[#75D6A0]">
                        {ex.repsDetected} reps • {ex.holdSecondsTracked}s hold
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-[var(--text-muted)]">
                      Observations: {ex.observations.join(' ')}
                    </div>
                    <div className="mt-1 text-[11px] text-[#5CC8E8]">
                      Practice focus: {ex.practiceAreas.join(' ')}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-6 flex gap-3">
            <button
              onClick={() => {
                setSummary(null);
                setActivePage('overview');
              }}
              className="rounded-xl bg-[var(--accent-primary)] px-5 py-2.5 text-xs font-semibold text-[#090B0F]"
            >
              Return to Dashboard
            </button>
            <button
              onClick={() => {
                setSummary(null);
                setActivePage('history');
              }}
              className="rounded-xl border border-[var(--border-color)] px-4 py-2.5 text-xs font-medium"
            >
              View Training History
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Selector if no active session
  if (!session) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-main)]">Live Training Session</h1>
          <p className="text-xs text-[var(--text-muted)]">
            Select a workout to start your guided training session with optional AWAKEN VISION camera coaching.
          </p>
        </div>

        {resumable && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E8B65C]/50 bg-[#E8B65C]/10 p-4">
            <div>
              <div className="text-sm font-bold text-[#E8B65C]">Interrupted Session Found</div>
              <div className="text-xs text-[var(--text-main)]">
                {resumable.workoutName} • {formatDuration(resumable.elapsedSec)} elapsed
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  localStorage.removeItem(RESUME_KEY);
                  setResumable(null);
                }}
                className="rounded-xl border border-[var(--border-color)] px-3 py-1.5 text-xs"
              >
                Discard
              </button>
              <button
                onClick={() => {
                  setSession(resumable);
                  setResumable(null);
                }}
                className="rounded-xl bg-[#E8B65C] px-4 py-1.5 text-xs font-semibold text-[#090B0F]"
              >
                Resume Session
              </button>
            </div>
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {data.workouts.map((w) => (
            <div
              key={w.id}
              className="flex flex-col justify-between rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5"
            >
              <div>
                <span className="rounded-md bg-[var(--bg-main)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]">
                  {w.category}
                </span>
                <h3 className="mt-2 text-base font-bold text-[var(--text-main)]">{w.name}</h3>
                <p className="mt-1 text-xs text-[var(--text-muted)]">{w.description}</p>
              </div>
              <button
                onClick={() => beginWorkout(w)}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] py-2.5 text-xs font-semibold text-[#090B0F] hover:opacity-90"
              >
                <Play size={14} fill="currentColor" /> Start Session
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Session Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
        <div>
          <div className="text-xs font-semibold text-[var(--accent-primary)] uppercase">
            {session.category} Session
          </div>
          <h1 className="text-xl font-bold text-[var(--text-main)]">{session.workoutName}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] px-3 py-2 text-xs">
            <Clock size={14} className="text-[#75D6A0]" />
            <span className="font-mono font-semibold">{formatDuration(session.elapsedSec)}</span>
          </div>

          <button
            onClick={() => {
              if (visionEnabled) {
                setVisionEnabled(false);
              } else {
                setCameraSetupOpen(true);
              }
            }}
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
              visionEnabled
                ? 'border-[#75D6A0] bg-[#75D6A0]/15 text-[#75D6A0]'
                : 'border-[var(--border-color)] bg-[var(--bg-main)] text-[var(--text-main)] hover:border-[var(--accent-primary)]'
            }`}
          >
            <Camera size={14} />
            <span>{visionEnabled ? 'AWAKEN VISION Active' : 'Enable AI Camera Coach'}</span>
          </button>

          <button
            onClick={() => setPaused((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] px-3.5 py-2 text-xs font-medium"
          >
            {paused ? <Play size={14} /> : <Pause size={14} />}
            <span>{paused ? 'Resume' : 'Pause'}</span>
          </button>

          <button
            onClick={() => void handleEndWorkout()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#E36D6D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#d15c5c]"
          >
            <Square size={13} fill="currentColor" />
            <span>End Workout</span>
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div>
        <div className="mb-1 flex justify-between text-xs text-[var(--text-muted)]">
          <span>
            Exercise {session.currentExIdx + 1} of {session.exercises.length}
          </span>
          <span>
            {completedSetsCount} / {totalSets} sets completed
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-card)]">
          <div
            className="h-full rounded-full bg-[var(--accent-primary)] transition-all"
            style={{ width: `${totalSets > 0 ? Math.round((completedSetsCount / totalSets) * 100) : 0}%` }}
          />
        </div>
      </div>

      {/* Optional AWAKEN VISION Panel */}
      {currentEx && (
        <AwakenVisionPanel
          enabled={visionEnabled}
          deviceId={cameraDeviceId}
          exerciseId={currentEx.exerciseId}
          exerciseName={currentEx.exerciseName}
          ruleKey={(currentExMeta?.visionRuleKey as VisionRuleKey | null) ?? null}
          isStaticHold={Boolean(currentExMeta?.isStaticHold)}
          reportService={reportServiceRef.current}
          onRepCountChange={(r) => {
            if (r > 0) setRepsInput(r);
          }}
          onDisable={() => setVisionEnabled(false)}
        />
      )}

      {/* Main Active Exercise Card */}
      {currentEx && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 lg:col-span-7">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-2xl font-bold text-[var(--text-main)]">
                  {currentEx.exerciseName}
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  {currentExMeta?.difficulty} • {currentExMeta?.primaryMuscles.join(', ')}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  disabled={session.currentExIdx === 0}
                  onClick={() =>
                    setSession({ ...session, currentExIdx: Math.max(0, session.currentExIdx - 1) })
                  }
                  className="rounded-xl border border-[var(--border-color)] p-2 disabled:opacity-30"
                  title="Previous Exercise"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  disabled={session.currentExIdx >= session.exercises.length - 1}
                  onClick={() =>
                    setSession({
                      ...session,
                      currentExIdx: Math.min(session.exercises.length - 1, session.currentExIdx + 1),
                    })
                  }
                  className="rounded-xl border border-[var(--border-color)] p-2 disabled:opacity-30"
                  title="Skip / Next Exercise"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>

            {currentExMeta && (
              <ExerciseIllustration type={currentExMeta.illustrationKey} className="h-32 w-full" />
            )}

            <div>
              <h4 className="mb-1 text-xs font-semibold text-[var(--text-main)]">Instructions</h4>
              <ol className="list-decimal space-y-1 pl-4 text-xs text-[var(--text-muted)]">
                {(currentExMeta?.instructions || []).map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </div>
          </div>

          {/* Sets & Rest Timer */}
          <div className="flex flex-col justify-between space-y-4 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 lg:col-span-5">
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-[var(--text-main)]">Sets</h3>
              <div className="space-y-2">
                {currentEx.sets.map((st) => (
                  <div
                    key={st.id}
                    className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs ${
                      st.completed
                        ? 'border-[#75D6A0]/40 bg-[#75D6A0]/10 text-[#75D6A0]'
                        : nextIncompleteSet?.id === st.id
                          ? 'border-[var(--accent-primary)] bg-[var(--bg-main)]'
                          : 'border-[var(--border-color)] bg-[var(--bg-main)] text-[var(--text-muted)]'
                    }`}
                  >
                    <span className="font-semibold">Set {st.setNumber}</span>
                    <span>
                      {st.holdSeconds > 0
                        ? `Target ${st.holdSeconds}s hold`
                        : st.completed
                          ? `${st.actualReps} reps completed`
                          : `Target ${st.targetReps} reps`}
                    </span>
                  </div>
                ))}
              </div>

              {nextIncompleteSet ? (
                <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-[var(--text-muted)]">
                      {nextIncompleteSet.holdSeconds > 0 ? 'Hold Completed (sec)' : 'Reps Performed'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={200}
                      value={repsInput}
                      onChange={(e) => setRepsInput(Math.max(1, Number(e.target.value)))}
                      className="w-20 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] px-2.5 py-1 text-center text-sm font-bold"
                    />
                  </div>
                  <button
                    onClick={handleCompleteSet}
                    className="w-full rounded-xl bg-[var(--accent-primary)] py-2.5 text-xs font-semibold text-[#090B0F] hover:opacity-90"
                  >
                    Complete Set {nextIncompleteSet.setNumber}
                  </button>
                </div>
              ) : (
                <div className="rounded-xl border border-[#75D6A0]/40 bg-[#75D6A0]/10 p-3 text-center text-xs font-semibold text-[#75D6A0]">
                  All sets completed for {currentEx.exerciseName}!
                </div>
              )}

              {restRemaining > 0 && (
                <div className="flex items-center justify-between rounded-xl border border-[#5CC8E8]/40 bg-[#5CC8E8]/10 px-4 py-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#5CC8E8]">
                    <Timer size={16} />
                    <span>Rest Timer: {formatDuration(restRemaining)}</span>
                  </div>
                  <button
                    onClick={() => setRestRemaining(0)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#5CC8E8] hover:underline"
                  >
                    <SkipForward size={13} /> Skip
                  </button>
                </div>
              )}
            </div>

            <div className="border-t border-[var(--border-color)] pt-3 text-xs text-[var(--text-muted)]">
              Next Exercise:{' '}
              <span className="font-semibold text-[var(--text-main)]">
                {nextEx ? nextEx.exerciseName : 'Final Exercise'}
              </span>
            </div>
          </div>
        </div>
      )}

      {currentEx && (
        <CameraSetupModal
          open={cameraSetupOpen}
          exerciseName={currentEx.exerciseName}
          ruleKey={(currentExMeta?.visionRuleKey as VisionRuleKey | null) ?? null}
          onConfirm={(devId) => {
            setCameraDeviceId(devId);
            setCameraSetupOpen(false);
            setVisionEnabled(true);
          }}
          onClose={() => setCameraSetupOpen(false)}
        />
      )}
    </div>
  );
};
