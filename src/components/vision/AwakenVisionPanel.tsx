import React, { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, Minus, Pause, Play, Plus, RotateCcw } from 'lucide-react';
import { CameraService } from '../../vision/CameraService';
import { PoseDetectionService } from '../../vision/PoseDetectionService';
import { ExerciseAnalysisEngine } from '../../vision/ExerciseAnalysisEngine';
import { RepetitionCounter } from '../../vision/RepetitionCounter';
import { CameraPermissionManager } from '../../vision/CameraPermissionManager';
import { ExerciseAnalysisResult, NormalizedLandmark, VisionRuleKey } from '../../vision/types';
import { FormReportService } from '../../vision/FormReportService';
import { useApp } from '../../context/AppContext';

const POSE_CONNECTIONS: Array<[number, number]> = [
  [11, 12],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
  [11, 23],
  [12, 24],
  [23, 24],
  [23, 25],
  [25, 27],
  [24, 26],
  [26, 28],
];

interface AwakenVisionPanelProps {
  enabled: boolean;
  deviceId: string;
  exerciseId: string;
  exerciseName: string;
  ruleKey: VisionRuleKey | null;
  isStaticHold: boolean;
  reportService: FormReportService;
  onRepCountChange?: (reps: number) => void;
  onDisable: () => void;
}

export const AwakenVisionPanel: React.FC<AwakenVisionPanelProps> = ({
  enabled,
  deviceId,
  exerciseId,
  exerciseName,
  ruleKey,
  isStaticHold,
  reportService,
  onRepCountChange,
  onDisable,
}) => {
  const { bridge } = useApp();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cameraRef = useRef(new CameraService());
  const poseRef = useRef(new PoseDetectionService());
  const engineRef = useRef(new ExerciseAnalysisEngine());
  const counterRef = useRef(new RepetitionCounter());

  const [paused, setPaused] = useState(false);
  const [modelStatus, setModelStatus] = useState<string>('Initializing local pose model...');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [repCount, setRepCount] = useState(0);
  const [holdSec, setHoldSec] = useState(0);
  const [analysis, setAnalysis] = useState<ExerciseAnalysisResult>({
    status: 'GREY',
    confidence: 0,
    visibilityOk: false,
    angleOk: false,
    phase: 'uncertain',
    postureLabel: 'Waiting for pose...',
    alignmentLabel: 'Position yourself in frame',
    controlLabel: 'Standby',
    primaryCue: 'Ensure your body is clearly visible in good lighting.',
    repCompletedThisFrame: false,
    isStaticHold,
    holdActive: false,
    keyAngles: {},
  });

  // Reset per-exercise counters when exercise changes
  useEffect(() => {
    engineRef.current.reset();
    counterRef.current.reset();
    setRepCount(0);
    setHoldSec(0);
  }, [exerciseId]);

  useEffect(() => {
    if (!enabled) {
      cameraRef.current.stop(videoRef.current);
      void CameraPermissionManager.revokeConsent(bridge.setCameraPermissionAllowed);
      return;
    }

    let cancelled = false;
    let rafId = 0;
    let lastInferMs = 0;

    const startPipeline = async () => {
      try {
        setCameraError(null);
        if (videoRef.current) {
          await cameraRef.current.start(videoRef.current, deviceId || undefined);
        }
        const initRes = await poseRef.current.init();
        if (cancelled) return;
        if (!initRes.ok) {
          setCameraError(initRes.error || 'Pose model failed to load.');
          return;
        }
        setModelStatus(`Local Pose Engine (${initRes.delegate})`);

        const loop = (now: number) => {
          if (cancelled) return;
          rafId = requestAnimationFrame(loop);
          if (paused || !videoRef.current || !canvasRef.current) return;

          // Throttle inference to ~15 FPS for smooth performance on Intel UHD 620
          if (now - lastInferMs < 65) return;
          lastInferMs = now;

          const video = videoRef.current;
          const canvas = canvasRef.current;
          if (video.videoWidth > 0 && (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight)) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
          }

          const landmarks = poseRef.current.detectFrame(video, performance.now());
          const res = engineRef.current.analyze(ruleKey, landmarks, now);
          setAnalysis(res);

          if (res.repCompletedThisFrame && !isStaticHold) {
            const nextReps = counterRef.current.incrementRep();
            setRepCount(nextReps);
            onRepCountChange?.(nextReps);
          }

          if (isStaticHold || res.isStaticHold) {
            const sec = counterRef.current.updateHold(res.holdActive && res.status !== 'GREY', now);
            setHoldSec(sec);
          }

          reportService.recordFrame(exerciseId, exerciseName, res, counterRef.current.getHoldSeconds());
          drawSkeleton(canvas, landmarks, res.status);
        };

        rafId = requestAnimationFrame(loop);
      } catch (err) {
        if (!cancelled) {
          setCameraError(
            err instanceof Error
              ? err.message
              : 'Camera disconnected or unavailable. You can continue training without camera.'
          );
        }
      }
    };

    void startPipeline();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      cameraRef.current.stop(videoRef.current);
    };
  }, [enabled, deviceId, paused, ruleKey, isStaticHold, exerciseId, exerciseName, reportService, bridge, onRepCountChange]);

  const drawSkeleton = (
    canvas: HTMLCanvasElement,
    landmarks: NormalizedLandmark[] | null,
    status: ExerciseAnalysisResult['status']
  ) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!landmarks) return;

    const color =
      status === 'GREEN' ? '#75D6A0' : status === 'YELLOW' ? '#E8B65C' : '#87909D';

    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    for (const [aIdx, bIdx] of POSE_CONNECTIONS) {
      const a = landmarks[aIdx];
      const b = landmarks[bIdx];
      if (!a || !b) continue;
      if ((a.visibility ?? 0.7) < 0.4 || (b.visibility ?? 0.7) < 0.4) continue;
      ctx.beginPath();
      ctx.moveTo(a.x * canvas.width, a.y * canvas.height);
      ctx.lineTo(b.x * canvas.width, b.y * canvas.height);
      ctx.stroke();
    }

    ctx.fillStyle = '#B7F34A';
    for (const idx of [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) {
      const lm = landmarks[idx];
      if (!lm || (lm.visibility ?? 0.7) < 0.4) continue;
      ctx.beginPath();
      ctx.arc(lm.x * canvas.width, lm.y * canvas.height, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  if (!enabled) return null;

  const statusBadgeClass =
    analysis.status === 'GREEN'
      ? 'border-[#75D6A0]/50 bg-[#75D6A0]/15 text-[#75D6A0]'
      : analysis.status === 'YELLOW'
        ? 'border-[#E8B65C]/50 bg-[#E8B65C]/15 text-[#E8B65C]'
        : 'border-[#87909D]/40 bg-[#87909D]/15 text-[#87909D]';

  return (
    <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E36D6D]/15 px-2.5 py-1 text-[11px] font-semibold text-[#E36D6D]">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[#E36D6D]" />
            CAMERA ACTIVE (LOCAL ONLY)
          </span>
          <span className="text-[11px] text-[var(--text-muted)]">{modelStatus}</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setPaused((p) => !p)}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-main)] px-2.5 py-1 text-xs text-[var(--text-main)]"
          >
            {paused ? <Play size={12} /> : <Pause size={12} />}
            <span>{paused ? 'Resume AI' : 'Pause AI'}</span>
          </button>
          <button
            onClick={onDisable}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E36D6D]/40 bg-[#E36D6D]/10 px-2.5 py-1 text-xs text-[#E36D6D]"
          >
            <CameraOff size={12} />
            <span>Stop Camera</span>
          </button>
        </div>
      </div>

      {cameraError ? (
        <div className="rounded-xl border border-[#E36D6D]/40 bg-[#E36D6D]/10 p-4 text-xs text-[#E36D6D]">
          <div className="flex items-center gap-2 font-semibold">
            <Camera size={15} />
            <span>Camera Unavailable</span>
          </div>
          <p className="mt-1">{cameraError}</p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Video + Skeleton Overlay */}
          <div className="relative overflow-hidden rounded-xl border border-[var(--border-color)] bg-black lg:col-span-7">
            <video
              ref={videoRef}
              muted
              playsInline
              className="h-64 w-full object-cover"
            />
            <canvas
              ref={canvasRef}
              className="pointer-events-none absolute inset-0 h-64 w-full object-cover"
            />
            <div className="absolute bottom-2 left-2 rounded-lg bg-black/75 px-2.5 py-1 text-[11px] text-white">
              Confidence: {Math.round(analysis.confidence * 100)}%
            </div>
          </div>

          {/* Technique Analysis Panel */}
          <div className="flex flex-col justify-between space-y-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] p-3.5 lg:col-span-5">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[var(--text-muted)] uppercase">
                  {exerciseName}
                </span>
                <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${statusBadgeClass}`}>
                  {analysis.status}
                </span>
              </div>

              <div className="mt-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] p-2.5 text-xs font-medium text-[var(--text-main)]">
                {analysis.primaryCue}
              </div>

              <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px]">
                <div className="rounded-lg border border-[var(--border-color)] p-2">
                  <div className="text-[var(--text-muted)]">Posture</div>
                  <div className="font-semibold text-[var(--text-main)]">{analysis.postureLabel}</div>
                </div>
                <div className="rounded-lg border border-[var(--border-color)] p-2">
                  <div className="text-[var(--text-muted)]">Alignment</div>
                  <div className="font-semibold text-[var(--text-main)]">{analysis.alignmentLabel}</div>
                </div>
              </div>
            </div>

            {/* Rep / Hold Tracker */}
            <div className="flex items-center justify-between rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] px-3 py-2">
              <div>
                <div className="text-[10px] text-[var(--text-muted)] uppercase">
                  {isStaticHold || analysis.isStaticHold ? 'Tracked Hold' : 'Detected Reps'}
                </div>
                <div className="text-lg font-bold text-[var(--accent-primary)]">
                  {isStaticHold || analysis.isStaticHold ? `${holdSec}s` : repCount}
                </div>
              </div>

              {!(isStaticHold || analysis.isStaticHold) && (
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => {
                      const v = counterRef.current.adjustManual(-1);
                      setRepCount(v);
                      onRepCountChange?.(v);
                    }}
                    className="rounded-lg border border-[var(--border-color)] p-1.5 text-[var(--text-muted)] hover:text-white"
                    title="Decrease rep"
                  >
                    <Minus size={12} />
                  </button>
                  <button
                    onClick={() => {
                      const v = counterRef.current.adjustManual(1);
                      setRepCount(v);
                      onRepCountChange?.(v);
                    }}
                    className="rounded-lg border border-[var(--border-color)] p-1.5 text-[var(--text-muted)] hover:text-white"
                    title="Increase rep"
                  >
                    <Plus size={12} />
                  </button>
                  <button
                    onClick={() => {
                      counterRef.current.reset();
                      setRepCount(0);
                      onRepCountChange?.(0);
                    }}
                    className="rounded-lg border border-[var(--border-color)] p-1.5 text-[var(--text-muted)] hover:text-white"
                    title="Reset count"
                  >
                    <RotateCcw size={12} />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
