import React, { useMemo, useState } from 'react';
import { AlertCircle, BookOpen, GitBranch, Heart, Search, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Exercise } from '../types';
import { ExerciseIllustration } from '../components/ui/ExerciseIllustration';
import { Modal } from '../components/ui/Modal';

const CATEGORIES = ['All', 'Push', 'Pull', 'Core', 'Legs', 'Mobility', 'Warm-up', 'Recovery'];
const DIFFICULTIES = ['All', 'Beginner', 'Novice', 'Intermediate', 'Advanced', 'Elite'];

export const ExerciseLibrary: React.FC = () => {
  const { data, bridge, setData, globalSearch, setGlobalSearch, setActivePage } = useApp();
  const [category, setCategory] = useState('All');
  const [difficulty, setDifficulty] = useState('All');
  const [equipmentFilter, setEquipmentFilter] = useState('All');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [selectedExercise, setSelectedExercise] = useState<Exercise | null>(null);

  if (!data) return null;
  const { exercises } = data;

  const allEquipment = useMemo(() => {
    const set = new Set<string>();
    exercises.forEach((e) => e.equipment.forEach((eq) => set.add(eq)));
    return ['All', ...Array.from(set).sort()];
  }, [exercises]);

  const recentlyViewed = useMemo(
    () =>
      exercises
        .filter((e) => e.lastViewedAt)
        .sort((a, b) => ((a.lastViewedAt || '') > (b.lastViewedAt || '') ? -1 : 1))
        .slice(0, 4),
    [exercises]
  );

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return exercises.filter((e) => {
      if (category !== 'All' && e.category !== category) return false;
      if (difficulty !== 'All' && e.difficulty !== difficulty) return false;
      if (equipmentFilter !== 'All' && !e.equipment.includes(equipmentFilter)) return false;
      if (onlyFavorites && !e.isFavorite) return false;
      if (q) {
        const hay = `${e.name} ${e.category} ${e.primaryMuscles.join(' ')} ${e.equipment.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [exercises, category, difficulty, equipmentFilter, onlyFavorites, globalSearch]);

  const openDetail = async (ex: Exercise) => {
    setSelectedExercise(ex);
    const snap = await bridge.markExerciseViewed(ex.id);
    setData(snap);
  };

  const toggleFav = async (e: React.MouseEvent, exId: string) => {
    e.stopPropagation();
    const snap = await bridge.toggleExerciseFavorite(exId);
    setData(snap);
    if (selectedExercise?.id === exId) {
      setSelectedExercise(snap.exercises.find((x) => x.id === exId) || null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-main)]">Exercise Library</h1>
          <p className="text-xs text-[var(--text-muted)]">
            {exercises.length} curated calisthenics movements with technique cues and safety guidance
          </p>
        </div>

        <button
          onClick={() => setOnlyFavorites((f) => !f)}
          className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
            onlyFavorites
              ? 'border-[#E36D6D] bg-[#E36D6D]/15 text-[#E36D6D]'
              : 'border-[var(--border-color)] bg-[var(--bg-card)] text-[var(--text-muted)]'
          }`}
        >
          <Heart size={14} fill={onlyFavorites ? 'currentColor' : 'none'} />
          <span>Favorites Only</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
        <div className="relative min-w-52 flex-1">
          <Search
            size={14}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[var(--text-muted)]"
          />
          <input
            type="text"
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            placeholder="Filter by name, muscle, or equipment..."
            className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] py-2 pr-3 pl-9 text-xs text-[var(--text-main)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
        </div>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] px-3 py-2 text-xs text-[var(--text-main)]"
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              Category: {c}
            </option>
          ))}
        </select>

        <select
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value)}
          className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] px-3 py-2 text-xs text-[var(--text-main)]"
        >
          {DIFFICULTIES.map((d) => (
            <option key={d} value={d}>
              Difficulty: {d}
            </option>
          ))}
        </select>

        <select
          value={equipmentFilter}
          onChange={(e) => setEquipmentFilter(e.target.value)}
          className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] px-3 py-2 text-xs text-[var(--text-main)]"
        >
          {allEquipment.map((eq) => (
            <option key={eq} value={eq}>
              Equipment: {eq}
            </option>
          ))}
        </select>
      </div>

      {/* Recently Viewed */}
      {recentlyViewed.length > 0 && (
        <div>
          <div className="mb-2 text-xs font-semibold text-[var(--text-muted)] uppercase">
            Recently Viewed
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {recentlyViewed.map((ex) => (
              <button
                key={ex.id}
                onClick={() => void openDetail(ex)}
                className="flex items-center justify-between rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] px-3.5 py-2.5 text-left transition hover:border-[var(--accent-primary)]/40"
              >
                <div className="truncate">
                  <div className="truncate text-xs font-semibold text-[var(--text-main)]">{ex.name}</div>
                  <div className="text-[10px] text-[var(--text-muted)]">
                    {ex.category} • {ex.difficulty}
                  </div>
                </div>
                <BookOpen size={14} className="shrink-0 text-[var(--accent-primary)]" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Exercise Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] py-16 text-center text-sm text-[var(--text-muted)]">
          No exercises match your current filters.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((ex) => (
            <div
              key={ex.id}
              onClick={() => void openDetail(ex)}
              className="group cursor-pointer rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4 transition hover:border-[var(--accent-primary)]/50"
            >
              <div className="mb-3 flex items-start justify-between gap-2">
                <div>
                  <span className="rounded-md bg-[var(--bg-main)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]">
                    {ex.category} • {ex.difficulty}
                  </span>
                  <h3 className="mt-1.5 text-base font-bold text-[var(--text-main)] group-hover:text-[var(--accent-primary)]">
                    {ex.name}
                  </h3>
                </div>
                <button
                  onClick={(e) => void toggleFav(e, ex.id)}
                  className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-white/5 hover:text-[#E36D6D]"
                  title="Toggle favorite"
                >
                  <Heart
                    size={16}
                    className={ex.isFavorite ? 'text-[#E36D6D]' : ''}
                    fill={ex.isFavorite ? 'currentColor' : 'none'}
                  />
                </button>
              </div>

              <ExerciseIllustration type={ex.illustrationKey} className="h-24 w-full" />

              <div className="mt-3 flex flex-wrap gap-1.5">
                {ex.primaryMuscles.slice(0, 3).map((m) => (
                  <span
                    key={m}
                    className="rounded-md border border-[var(--border-color)] bg-[var(--bg-main)] px-2 py-0.5 text-[10px] text-[var(--text-muted)]"
                  >
                    {m}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Detail Modal */}
      <Modal
        open={Boolean(selectedExercise)}
        onClose={() => setSelectedExercise(null)}
        title={selectedExercise?.name || ''}
        subtitle={
          selectedExercise
            ? `${selectedExercise.category} • ${selectedExercise.difficulty} • Equipment: ${selectedExercise.equipment.join(', ')}`
            : undefined
        }
      >
        {selectedExercise && (
          <div className="space-y-4">
            <ExerciseIllustration type={selectedExercise.illustrationKey} className="h-32 w-full" />

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] p-3">
                <div className="text-[11px] font-semibold text-[var(--accent-primary)]">Primary Muscles</div>
                <div className="mt-1 text-xs text-[var(--text-main)]">
                  {selectedExercise.primaryMuscles.join(', ')}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] p-3">
                <div className="text-[11px] font-semibold text-[#75D6A0]">Secondary Muscles</div>
                <div className="mt-1 text-xs text-[var(--text-main)]">
                  {selectedExercise.secondaryMuscles.join(', ') || 'None'}
                </div>
              </div>
            </div>

            <div>
              <h4 className="mb-1.5 text-xs font-semibold text-[var(--text-main)]">Instructions</h4>
              <ol className="list-decimal space-y-1 pl-4 text-xs text-[var(--text-muted)]">
                {selectedExercise.instructions.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ol>
            </div>

            <div>
              <h4 className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#E8B65C]">
                <AlertCircle size={14} /> Common Technique Mistakes
              </h4>
              <ul className="list-disc space-y-1 pl-4 text-xs text-[var(--text-muted)]">
                {selectedExercise.commonMistakes.map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] p-3">
                <div className="text-[11px] font-semibold text-[#75D6A0]">Easier Variations</div>
                <div className="mt-1 text-xs text-[var(--text-muted)]">
                  {selectedExercise.easierVariations.join(', ')}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] p-3">
                <div className="text-[11px] font-semibold text-[#5CC8E8]">Harder Variations</div>
                <div className="mt-1 text-xs text-[var(--text-muted)]">
                  {selectedExercise.harderVariations.join(', ')}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[#75D6A0]/30 bg-[#75D6A0]/10 p-3">
              <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-[#75D6A0]">
                <ShieldCheck size={14} /> Safety Considerations
              </div>
              <ul className="list-disc space-y-0.5 pl-4 text-xs text-[var(--text-main)]">
                {selectedExercise.safetyNotes.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            </div>

            {selectedExercise.relatedNodeId && (
              <div className="flex justify-end">
                <button
                  onClick={() => {
                    setSelectedExercise(null);
                    setActivePage('skill-trees');
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[#090B0F]"
                >
                  <GitBranch size={14} />
                  <span>View in Skill Tree</span>
                </button>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
