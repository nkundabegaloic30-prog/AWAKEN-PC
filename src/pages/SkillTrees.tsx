import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Crown,
  Lock,
  Maximize2,
  RotateCcw,
  Save,
  Sparkles,
  Unlock,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { NodeState, SkillNode } from '../types';
import { ExerciseIllustration } from '../components/ui/ExerciseIllustration';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { playChime } from '../utils/audio';

const STATE_STYLES: Record<NodeState, { border: string; bg: string; badge: string; text: string }> = {
  Locked: {
    border: 'border-[#252D38]',
    bg: 'bg-[#0D1117]/80 opacity-65',
    badge: 'bg-[#252D38] text-[#87909D]',
    text: 'text-[#87909D]',
  },
  Available: {
    border: 'border-[#5CC8E8]/60',
    bg: 'bg-[#171D26]',
    badge: 'bg-[#5CC8E8]/15 text-[#5CC8E8]',
    text: 'text-[#F4F6F8]',
  },
  'In Progress': {
    border: 'border-[#E8B65C]',
    bg: 'bg-[#171D26]',
    badge: 'bg-[#E8B65C]/15 text-[#E8B65C]',
    text: 'text-[#F4F6F8]',
  },
  Completed: {
    border: 'border-[#75D6A0]',
    bg: 'bg-[#15221D]',
    badge: 'bg-[#75D6A0]/20 text-[#75D6A0]',
    text: 'text-[#F4F6F8]',
  },
  Mastered: {
    border: 'border-[#B7F34A] awaken-glow',
    bg: 'bg-[#192314]',
    badge: 'bg-[#B7F34A]/20 text-[#B7F34A]',
    text: 'text-[#B7F34A]',
  },
};

export const SkillTrees: React.FC = () => {
  const { data, bridge, setData, pushNotification } = useApp();
  const [selectedTreeId, setSelectedTreeId] = useState<string>('tree-push');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(0.85);
  const [pan, setPan] = useState({ x: 30, y: 20 });
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0 });
  const [notesDraft, setNotesDraft] = useState('');
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  useEffect(() => {
    if (!data) return;
    if (!data.exploredTrees.includes(selectedTreeId)) {
      void bridge.markTreeExplored(selectedTreeId).then((snap) => setData(snap));
    }
  }, [selectedTreeId, data, bridge, setData]);

  if (!data) return null;
  const { skillTrees, skillNodes, exercises, settings } = data;

  const activeTree = skillTrees.find((t) => t.id === selectedTreeId) || skillTrees[0];
  const treeNodes = useMemo(
    () => skillNodes.filter((n) => n.treeId === activeTree.id),
    [skillNodes, activeTree.id]
  );

  const selectedNode: SkillNode | null = useMemo(
    () => treeNodes.find((n) => n.id === selectedNodeId) || treeNodes[0] || null,
    [treeNodes, selectedNodeId]
  );

  const selectedExercise = useMemo(
    () => (selectedNode ? exercises.find((e) => e.id === selectedNode.exerciseId) || null : null),
    [selectedNode, exercises]
  );

  useEffect(() => {
    if (selectedNode) {
      setNotesDraft(selectedNode.personalNotes || '');
    }
  }, [selectedNode?.id, selectedNode?.personalNotes]);

  const nodeMap = useMemo(() => {
    const m = new Map<string, SkillNode>();
    treeNodes.forEach((n) => m.set(n.id, n));
    return m;
  }, [treeNodes]);

  const handleNodeAction = async (
    action: 'attempt' | 'record_session' | 'complete' | 'master' | 'notes'
  ) => {
    if (!selectedNode) return;
    const res = await bridge.updateNodeProgress({
      nodeId: selectedNode.id,
      action,
      notes: action === 'notes' ? notesDraft : undefined,
    });
    setData(res.snapshot);

    if (action === 'record_session') {
      playChime('set', settings.soundEnabled);
      pushNotification('Session Recorded', `Logged progress for ${selectedNode.name}.`, 'success');
    } else if (action === 'master') {
      playChime('unlock', settings.soundEnabled);
      pushNotification('Skill Mastered', `${selectedNode.name} is now Mastered!`, 'success');
    } else if (action === 'notes') {
      pushNotification('Notes Saved', `Updated personal notes for ${selectedNode.name}.`, 'info');
    }

    if (res.newlyUnlockedNodes.length > 0) {
      playChime('unlock', settings.soundEnabled);
      pushNotification(
        'New Skill Unlocked!',
        `Unlocked: ${res.newlyUnlockedNodes.join(', ')}`,
        'success'
      );
    }
    if (res.newlyUnlockedAchievements.length > 0) {
      pushNotification(
        'Achievement Unlocked!',
        res.newlyUnlockedAchievements.join(', '),
        'success'
      );
    }
  };

  const handleReset = async () => {
    const snap = await bridge.resetSkillTrees();
    setData(snap);
    setResetConfirmOpen(false);
    pushNotification('Skill Trees Reset', 'All skill tree progress has been reset to defaults.', 'warning');
  };

  return (
    <div className="flex h-[calc(100vh-7.5rem)] flex-col gap-4">
      {/* Header & Tree Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {skillTrees.map((tree) => {
            const nodes = skillNodes.filter((n) => n.treeId === tree.id);
            const done = nodes.filter((n) => n.state === 'Completed' || n.state === 'Mastered').length;
            const active = tree.id === activeTree.id;
            return (
              <button
                key={tree.id}
                onClick={() => {
                  setSelectedTreeId(tree.id);
                  setSelectedNodeId(null);
                  setPan({ x: 30, y: 20 });
                }}
                className={`flex items-center gap-2.5 rounded-xl border px-4 py-2 text-xs font-semibold transition ${
                  active
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/12 text-[var(--text-main)]'
                    : 'border-[var(--border-color)] bg-[var(--bg-card)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: tree.accentColor }}
                />
                <span>{tree.name}</span>
                <span className="rounded-md bg-black/30 px-1.5 py-0.5 text-[10px]">
                  {done}/{nodes.length}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setZoom((z) => Math.max(0.45, +(z - 0.1).toFixed(2)))}
            className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] p-2 text-[var(--text-muted)] hover:text-[var(--text-main)]"
            title="Zoom Out"
          >
            <ZoomOut size={15} />
          </button>
          <span className="w-12 text-center text-xs text-[var(--text-muted)]">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={() => setZoom((z) => Math.min(1.5, +(z + 0.1).toFixed(2)))}
            className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] p-2 text-[var(--text-muted)] hover:text-[var(--text-main)]"
            title="Zoom In"
          >
            <ZoomIn size={15} />
          </button>
          <button
            onClick={() => {
              setZoom(0.85);
              setPan({ x: 30, y: 20 });
            }}
            className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] p-2 text-[var(--text-muted)] hover:text-[var(--text-main)]"
            title="Reset View"
          >
            <Maximize2 size={15} />
          </button>
          <button
            onClick={() => setResetConfirmOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E36D6D]/40 bg-[#E36D6D]/10 px-3 py-2 text-xs font-medium text-[#E36D6D] hover:bg-[#E36D6D]/20"
          >
            <RotateCcw size={14} />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Main Split: Interactive Canvas + Inspector Drawer */}
      <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-12">
        {/* Interactive Canvas */}
        <div
          className="relative overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[#0B0E14] lg:col-span-8 cursor-grab active:cursor-grabbing"
          style={{
            backgroundImage: 'radial-gradient(rgba(255,255,255,0.06) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
          onMouseDown={(e) => {
            if ((e.target as HTMLElement).closest('[data-node-card]')) return;
            setDragging(true);
            dragStart.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
          }}
          onMouseMove={(e) => {
            if (!dragging) return;
            setPan({ x: e.clientX - dragStart.current.x, y: e.clientY - dragStart.current.y });
          }}
          onMouseUp={() => setDragging(false)}
          onMouseLeave={() => setDragging(false)}
          onWheel={(e) => {
            const delta = e.deltaY > 0 ? -0.06 : 0.06;
            setZoom((z) => Math.min(1.5, Math.max(0.45, +(z + delta).toFixed(2))));
          }}
        >
          <div className="pointer-events-none absolute top-3 left-4 z-10 rounded-lg bg-[#090B0F]/80 px-3 py-1.5 text-[11px] text-[var(--text-muted)]">
            Drag to pan • Scroll or use buttons to zoom • Click any node to inspect
          </div>

          <div
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: '0 0',
              width: '2050px',
              height: '520px',
              position: 'relative',
            }}
          >
            {/* SVG Edges */}
            <svg width="2050" height="520" className="pointer-events-none absolute inset-0">
              {treeNodes.map((node) =>
                node.prerequisites.map((preId) => {
                  const pre = nodeMap.get(preId);
                  if (!pre) return null;
                  const x1 = pre.posX + 160;
                  const y1 = pre.posY + 42;
                  const x2 = node.posX;
                  const y2 = node.posY + 42;
                  const midX = (x1 + x2) / 2;
                  const completedPath =
                    (pre.state === 'Completed' || pre.state === 'Mastered') &&
                    node.state !== 'Locked';
                  return (
                    <path
                      key={`${preId}->${node.id}`}
                      d={`M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`}
                      fill="none"
                      stroke={completedPath ? activeTree.accentColor : '#252D38'}
                      strokeWidth={completedPath ? 3 : 2}
                      strokeDasharray={completedPath ? undefined : '5 5'}
                    />
                  );
                })
              )}
            </svg>

            {/* Skill Nodes */}
            {treeNodes.map((node) => {
              const st = STATE_STYLES[node.state];
              const isSelected = selectedNode?.id === node.id;
              return (
                <button
                  key={node.id}
                  data-node-card
                  onClick={() => setSelectedNodeId(node.id)}
                  style={{ left: `${node.posX}px`, top: `${node.posY}px`, width: '164px' }}
                  className={`absolute rounded-xl border p-3 text-left transition ${st.border} ${st.bg} ${
                    isSelected ? 'ring-2 ring-[var(--accent-primary)]' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${st.badge}`}>
                      {node.state}
                    </span>
                    {node.state === 'Locked' ? (
                      <Lock size={12} className="text-[#87909D]" />
                    ) : node.state === 'Mastered' ? (
                      <Crown size={12} className="text-[#B7F34A]" />
                    ) : node.state === 'Completed' ? (
                      <CheckCircle2 size={12} className="text-[#75D6A0]" />
                    ) : (
                      <Unlock size={12} className="text-[#5CC8E8]" />
                    )}
                  </div>
                  <div className={`mt-1.5 truncate text-xs font-bold ${st.text}`}>{node.name}</div>
                  <div className="mt-0.5 text-[10px] text-[var(--text-muted)]">
                    Tier {node.tier} • {node.successfulSessions}/{node.requiredSessions} sessions
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Node Inspector */}
        <div className="flex flex-col overflow-y-auto rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 lg:col-span-4">
          {selectedNode && selectedExercise ? (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-semibold tracking-wider text-[var(--accent-primary)] uppercase">
                    Tier {selectedNode.tier} • {selectedNode.difficulty}
                  </span>
                  <h3 className="text-lg font-bold text-[var(--text-main)]">{selectedNode.name}</h3>
                </div>
                <span
                  className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${
                    STATE_STYLES[selectedNode.state].badge
                  }`}
                >
                  {selectedNode.state}
                </span>
              </div>

              <ExerciseIllustration type={selectedExercise.illustrationKey} className="h-28 w-full" />

              <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                {selectedNode.description}
              </p>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] p-2.5">
                  <div className="text-[10px] text-[var(--text-muted)]">Guidance</div>
                  <div className="mt-0.5 font-semibold">
                    {selectedNode.setsGuidance} • {selectedNode.repsGuidance}
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] p-2.5">
                  <div className="text-[10px] text-[var(--text-muted)]">Progression Target</div>
                  <div className="mt-0.5 font-semibold">
                    {selectedNode.successfulSessions}/{selectedNode.requiredSessions} sessions (+
                    {selectedNode.xpReward} XP)
                  </div>
                </div>
              </div>

              <div>
                <div className="mb-1 text-[11px] font-semibold text-[var(--text-main)]">
                  Muscles & Equipment
                </div>
                <div className="text-xs text-[var(--text-muted)]">
                  Primary: {selectedExercise.primaryMuscles.join(', ')} • Equipment:{' '}
                  {selectedExercise.equipment.join(', ')}
                </div>
              </div>

              {selectedNode.prerequisites.length > 0 && (
                <div>
                  <div className="mb-1 text-[11px] font-semibold text-[var(--text-main)]">
                    Prerequisites
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedNode.prerequisites.map((pid) => {
                      const pNode = nodeMap.get(pid);
                      return (
                        <button
                          key={pid}
                          onClick={() => setSelectedNodeId(pid)}
                          className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-main)] px-2 py-1 text-[11px] text-[var(--text-main)] hover:border-[var(--accent-primary)]"
                        >
                          {pNode?.name || pid} ({pNode?.state})
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <div className="mb-1 text-[11px] font-semibold text-[var(--text-main)]">
                  Key Technique Steps
                </div>
                <ul className="list-disc space-y-1 pl-4 text-xs text-[var(--text-muted)]">
                  {selectedExercise.instructions.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ul>
              </div>

              {/* Action Buttons */}
              {selectedNode.state === 'Locked' ? (
                <div className="rounded-xl border border-[#252D38] bg-[#090B0F] p-3 text-xs text-[#87909D]">
                  Complete all prerequisite nodes to unlock {selectedNode.name}.
                </div>
              ) : (
                <div className="space-y-2 pt-1">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => void handleNodeAction('attempt')}
                      className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] px-3 py-2 text-xs font-medium text-[var(--text-main)] hover:bg-white/5"
                    >
                      Log Attempt ({selectedNode.attempts})
                    </button>
                    <button
                      onClick={() => void handleNodeAction('record_session')}
                      className="rounded-xl bg-[var(--accent-primary)] px-3 py-2 text-xs font-semibold text-[#090B0F] hover:opacity-90"
                    >
                      Record Successful Session
                    </button>
                  </div>

                  {selectedNode.state === 'Completed' && (
                    <button
                      onClick={() => void handleNodeAction('master')}
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#B7F34A]/50 bg-[#B7F34A]/15 px-3 py-2 text-xs font-semibold text-[#B7F34A] hover:bg-[#B7F34A]/25"
                    >
                      <Sparkles size={14} />
                      <span>Mark as Mastered</span>
                    </button>
                  )}
                </div>
              )}

              {/* Personal Notes */}
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[var(--text-main)]">
                    Personal Notes
                  </span>
                  <button
                    onClick={() => void handleNodeAction('notes')}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-primary)] hover:underline"
                  >
                    <Save size={12} /> Save Note
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Record form cues, tempo, or milestones..."
                  className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] p-2.5 text-xs text-[var(--text-main)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>
            </div>
          ) : (
            <div className="text-xs text-[var(--text-muted)]">Select a node to inspect.</div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={resetConfirmOpen}
        title="Reset Skill Tree Progression"
        message="This will reset all nodes across Push, Pull, Core, and Legs back to their starting state. Your workout history and achievements will remain intact."
        confirmLabel="Reset Trees"
        onConfirm={() => void handleReset()}
        onCancel={() => setResetConfirmOpen(false)}
      />
    </div>
  );
};
