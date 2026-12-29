export interface NormalizedLandmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

export type FeedbackStatus = 'GREEN' | 'YELLOW' | 'GREY';

export type MovementPhase = 'uncertain' | 'start' | 'descending' | 'bottom' | 'ascending' | 'holding';

export interface ExerciseAnalysisResult {
  status: FeedbackStatus;
  confidence: number; // 0..1
  visibilityOk: boolean;
  angleOk: boolean;
  phase: MovementPhase;
  postureLabel: string;
  alignmentLabel: string;
  controlLabel: string;
  primaryCue: string;
  repCompletedThisFrame: boolean;
  isStaticHold: boolean;
  holdActive: boolean;
  keyAngles: Record<string, number>;
}

export interface CameraDeviceInfo {
  deviceId: string;
  label: string;
}

export type VisionRuleKey = 'pushup' | 'squat' | 'plank' | 'pullup' | 'lunge';
