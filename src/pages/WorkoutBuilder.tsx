import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Clock,
  Copy,
  Edit3,
  Play,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { TrainingCategory, Workout } from '../types';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';

interface DraftExercise {
  exerciseId: string;
  sets: number;
  targetReps: number;
  holdSeconds: number;
  restSeconds: number;
  notes: string;
}

const CATEGORIES: TrainingCategory[] = [
  'Full Body',
  'Push',
  'Pull',
  'Core',
  'Legs',
  'Mobility',
  'Warm-up',
  'Recovery',
];

export const WorkoutBuilder: React.FC = () => {
  const { data, bridge, setData, startWorkout, pushNotification } = useApp();
  const [editingWorkoutId, setEditingWorkoutId] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<TrainingCategory>('Full Body');
  const [description, setDescription] = useState('');
  const [items, setItems] = useState<DraftExercise[]>([]);
  const [addExerciseId, setAddExerciseId] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Workout | null>(null);

  if (!data) return null;
  const { workouts, exercises, settings } = data;

  const exerciseMap = useMemo(() => {
    const m = new Map(exercises.map((e) => [e.id, e]));
    return m;
  }, [exercises]);

  const openNew = () => {
    setIsCreating(true);
    setEditingWorkoutId(null);
    setName('');
    setCategory('Full Body');
    setDescription('');
    setItems([]);
    setAddExerciseId(exercises[0]?.id || '');
    setFormError(null);
  };

  const openEdit = (w: Workout) => {
    setIsCreating(true);
    setEditingWorkoutId(w.id);
    setName(w.name);
    setCategory(w.category);
    setDescription(w.description);
    setItems(
      w.exercises.map((e) => ({
        exerciseId: e.exerciseId,
        sets: e.sets,
        targetReps: e.targetReps,
        holdSeconds: e.holdSeconds,
        restSeconds: e.restSeconds,
        notes: e.notes,
      }))
    );
    setAddExerciseId(exercises[0]?.id || '');
    setFormError(null);
  };

  const addItem = () => {
    if (!addExerciseId) return;
    const ex = exerciseMap.get(addExerciseId);
    setItems((prev) => [
      ...prev,
      {
        exerciseId: addExerciseId,
        sets: 3,
        targetReps: ex?.isStaticHold ? 1 : 10,
        holdSeconds: ex?.isStaticHold ? 30 : 0,
        restSeconds: settings.defaultRestSec || 60,
        notes: '',
      },
    ]);
  };

  const moveItem = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [removed] = copy.splice(idx, 1);
    copy.splice(target, 0, removed);
    setItems(copy);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      setFormError('Please enter a workout name.');
      return;
    }
    if (items.length === 0) {
      setFormError('Add at least one exercise to save this workout.');
      return;
    }

    const totalSec = items.reduce(
      (acc, it) => acc + it.sets * ((it.holdSeconds > 0 ? it.holdSeconds : it.targetReps * 3) + it.restSeconds),
      0
    );
    const estMin = Math.max(5, Math.round(totalSec / 60));

    const snap = await bridge.saveWorkout({
      id: editingWorkoutId || undefined,
      name: name.trim(),
      category,
      description: description.trim(),
      estimatedDurationMin: estMin,
      exercises: items,
    });
    setData(snap);
    setIsCreating(false);
    pushNotification('Workout Saved', `"${name.trim()}" is ready for training.`, 'success');
  };

  const handleDuplicate = async (w: Workout) => {
    const snap = await bridge.duplicateWorkout(w.id);
    setData(snap);
    pushNotification('Workout Duplicated', `Created a copy of "${w.name}".`, 'info');
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const snap = await bridge.deleteWorkout(deleteTarget.id);
    setData(snap);
    pushNotification('Workout Deleted', `"${deleteTarget.name}" was removed.`, 'warning');
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-main)]">Workout Builder</h1>
          <p className="text-xs text-[var(--text-muted)]">
            Customize suggested templates or build your own structured calisthenics routines
          </p>
        </div>

        {!isCreating && (
          <button
            onClick={openNew}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-2.5 text-xs font-semibold text-[#090B0F] hover:opacity-90"
          >
            <Plus size={15} />
            <span>Create Custom Workout</span>
          </button>
        )}
      </div>

      {isCreating ? (
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[var(--text-main)]">
              {editingWorkoutId ? 'Edit Workout' : 'New Custom Workout'}
            </h2>
            <button
              onClick={() => setIsCreating(false)}
              className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-white/5"
            >
              <X size={18} />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-[var(--text-muted)]">
                Workout Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Morning Push & Core"
                className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] px-3.5 py-2 text-sm text-[var(--text-main)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-muted)]">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as TrainingCategory)}
                className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] px-3 py-2 text-sm text-[var(--text-main)]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-muted)]">
              Description / Notes
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Focus areas, tempo cues, or equipment notes..."
              className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] px-3.5 py-2 text-xs text-[var(--text-main)]"
            />
          </div>

          {/* Add Exercise Bar */}
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] p-3">
            <select
              value={addExerciseId}
              onChange={(e) => setAddExerciseId(e.target.value)}
              className="min-w-60 flex-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] px-3 py-2 text-xs text-[var(--text-main)]"
            >
              {exercises.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  [{ex.category}] {ex.name} ({ex.difficulty})
                </option>
              ))}
            </select>
            <button
              onClick={addItem}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#75D6A0] px-3.5 py-2 text-xs font-semibold text-[#090B0F]"
            >
              <Plus size={14} /> Add Exercise
            </button>
          </div>

          {/* Exercise List */}
          <div className="space-y-3">
            {items.map((it, idx) => {
              const ex = exerciseMap.get(it.exerciseId);
              return (
                <div
                  key={`${it.exerciseId}-${idx}`}
                  className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-semibold text-[var(--text-main)]">
                      {idx + 1}. {ex?.name || it.exerciseId}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => moveItem(idx, -1)}
                        disabled={idx === 0}
                        className="rounded-lg p-1 text-[var(--text-muted)] hover:text-white disabled:opacity-30"
                      >
                        <ArrowUp size={14} />
                      </button>
                      <button
                        onClick={() => moveItem(idx, 1)}
                        disabled={idx === items.length - 1}
                        className="rounded-lg p-1 text-[var(--text-muted)] hover:text-white disabled:opacity-30"
                      >
                        <ArrowDown size={14} />
                      </button>
                      <button
                        onClick={() => setItems(items.filter((_, i) => i !== idx))}
                        className="rounded-lg p-1 text-[#E36D6D] hover:bg-[#E36D6D]/10"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
                    <div>
                      <label className="text-[10px] text-[var(--text-muted)]">Sets</label>
                      <input
                        type="number"
                        min={1}
                        max={12}
                        value={it.sets}
                        onChange={(e) => {
                          const v = Math.max(1, Number(e.target.value));
                          setItems(items.map((x, i) => (i === idx ? { ...x, sets: v } : x)));
                        }}
                        className="mt-0.5 w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-[var(--text-muted)]">Target Reps</label>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={it.targetReps}
                        onChange={(e) => {
                          const v = Math.max(1, Number(e.target.value));
                          setItems(items.map((x, i) => (i === idx ? { ...x, targetReps: v } : x)));
                        }}
                        className="mt-0.5 w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-[var(--text-muted)]">Hold (sec)</label>
                      <input
                        type="number"
                        min={0}
                        max={300}
                        value={it.holdSeconds}
                        onChange={(e) => {
                          const v = Math.max(0, Number(e.target.value));
                          setItems(items.map((x, i) => (i === idx ? { ...x, holdSeconds: v } : x)));
                        }}
                        className="mt-0.5 w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-[var(--text-muted)]">Rest (sec)</label>
                      <input
                        type="number"
                        min={0}
                        max={300}
                        step={5}
                        value={it.restSeconds}
                        onChange={(e) => {
                          const v = Math.max(0, Number(e.target.value));
                          setItems(items.map((x, i) => (i === idx ? { ...x, restSeconds: v } : x)));
                        }}
                        className="mt-0.5 w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-[var(--text-muted)]">Note</label>
                      <input
                        type="text"
                        value={it.notes}
                        onChange={(e) =>
                          setItems(items.map((x, i) => (i === idx ? { ...x, notes: e.target.value } : x)))
                        }
                        placeholder="Cue..."
                        className="mt-0.5 w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {formError && <p className="text-xs text-[#E36D6D]">{formError}</p>}

          <div className="flex justify-end gap-3">
            <button
              onClick={() => setIsCreating(false)}
              className="rounded-xl border border-[var(--border-color)] px-4 py-2 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-5 py-2 text-xs font-semibold text-[#090B0F]"
            >
              <Save size={14} /> Save Workout
            </button>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {workouts.map((w) => (
            <div
              key={w.id}
              className="flex flex-col justify-between rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md bg-[var(--bg-main)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]">
                    {w.category}
                  </span>
                  {w.isTemplate && (
                    <span className="text-[10px] font-medium text-[var(--text-muted)]">Template</span>
                  )}
                </div>
                <h3 className="mt-2 text-base font-bold text-[var(--text-main)]">{w.name}</h3>
                <p className="mt-1 text-xs text-[var(--text-muted)]">{w.description}</p>

                <div className="mt-3 flex items-center gap-3 text-[11px] text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1">
                    <Clock size={12} /> ~{w.estimatedDurationMin} min
                  </span>
                  <span>{w.exercises.length} exercises</span>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between gap-2 border-t border-[var(--border-color)] pt-3">
                <button
                  onClick={() => startWorkout(w)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-[#090B0F] hover:opacity-90"
                >
                  <Play size={13} fill="currentColor" /> Start
                </button>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => openEdit(w)}
                    className="rounded-lg p-2 text-[var(--text-muted)] hover:bg-white/5 hover:text-[var(--text-main)]"
                    title="Edit"
                  >
                    <Edit3 size={14} />
                  </button>
                  <button
                    onClick={() => void handleDuplicate(w)}
                    className="rounded-lg p-2 text-[var(--text-muted)] hover:bg-white/5 hover:text-[var(--text-main)]"
                    title="Duplicate"
                  >
                    <Copy size={14} />
                  </button>
                  <button
                    onClick={() => setDeleteTarget(w)}
                    className="rounded-lg p-2 text-[var(--text-muted)] hover:bg-[#E36D6D]/10 hover:text-[#E36D6D]"
                    title="Delete"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Workout"
        message={`Are you sure you want to delete "${deleteTarget?.name}"?`}
        confirmLabel="Delete"
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
