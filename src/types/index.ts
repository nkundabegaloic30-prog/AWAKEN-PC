export type TrainingCategory = 'Push' | 'Pull' | 'Core' | 'Legs' | 'Mobility' | 'Warm-up' | 'Recovery' | 'Full Body';
export type DifficultyLevel = 'Beginner' | 'Novice' | 'Intermediate' | 'Advanced' | 'Elite';
export type NodeState = 'Locked' | 'Available' | 'In Progress' | 'Completed' | 'Mastered';

export interface UserProfile {
  id: number;
  displayName: string;
  avatarId: string;
  profileTheme: string;
  experienceLevel: string;
  trainingGoals: string[];
  preferredDays: string[];
  availableEquipment: string[];
  preferredDurationMin: number;
  assessmentData: Record<string, string>;
  xp: number;
  currentRank: string;
  onboardingCompleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UserSettings {
  userId: number;
  themeMode: 'dark' | 'light';
  accentColor: string;
  uiScale: number;
  animationsEnabled: boolean;
  defaultRestSec: number;
  defaultDurationMin: number;
  remindersEnabled: boolean;
  reminderTime: string;
  soundEnabled: boolean;
  launchAtStartup: boolean;
  cameraEnabled: boolean;
  preferredCameraId: string;
}

export interface Exercise {
  id: string;
  name: string;
  category: Exclude<TrainingCategory, 'Full Body'>;
  difficulty: DifficultyLevel;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  equipment: string[];
  instructions: string[];
  commonMistakes: string[];
  easierVariations: string[];
  harderVariations: string[];
  safetyNotes: string[];
  relatedNodeId: string | null;
  illustrationKey: string;
  isStaticHold: boolean;
  visionRuleKey: string | null;
  isFavorite?: boolean;
  lastViewedAt?: string | null;
}

export interface SkillTree {
  id: string;
  name: string;
  category: 'Push' | 'Pull' | 'Core' | 'Legs';
  description: string;
  accentColor: string;
  iconName: string;
}

export interface SkillNode {
  id: string;
  treeId: string;
  exerciseId: string;
  name: string;
  description: string;
  difficulty: DifficultyLevel;
  tier: number;
  posX: number;
  posY: number;
  setsGuidance: string;
  repsGuidance: string;
  requiredSessions: number;
  requiredTargetReps: number;
  xpReward: number;
  prerequisites: string[];
  // User progress fields
  state: NodeState;
  attempts: number;
  successfulSessions: number;
  milestonesCompleted: number;
  personalNotes: string;
  unlockedAt: string | null;
  completedAt: string | null;
}

export interface WorkoutExerciseItem {
  id: string;
  workoutId: string;
  exerciseId: string;
  orderIndex: number;
  sets: number;
  targetReps: number;
  holdSeconds: number;
  restSeconds: number;
  notes: string;
  // Joined fields
  exercise?: Exercise;
}

export interface Workout {
  id: string;
  userId: number;
  name: string;
  category: TrainingCategory;
  description: string;
  estimatedDurationMin: number;
  isTemplate: boolean;
  exercises: WorkoutExerciseItem[];
  createdAt: string;
  updatedAt: string;
}

export interface SessionSet {
  id: string;
  sessionExerciseId: string;
  setNumber: number;
  targetReps: number;
  actualReps: number;
  holdSeconds: number;
  completed: boolean;
  completedAt: string;
}

export interface SessionExercise {
  id: string;
  sessionId: string;
  exerciseId: string;
  exerciseName: string;
  orderIndex: number;
  sets: SessionSet[];
}

export interface TrainingSession {
  id: string;
  userId: number;
  workoutId: string | null;
  workoutName: string;
  category: TrainingCategory;
  status: 'in_progress' | 'completed' | 'abandoned';
  startedAt: string;
  endedAt: string | null;
  durationSeconds: number;
  totalSetsCompleted: number;
  totalRepsRecorded: number;
  xpEarned: number;
  notes: string;
  exercises: SessionExercise[];
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  iconName: string;
  category: string;
  conditionType: string;
  conditionValue: number;
  xpReward: number;
  unlocked: boolean;
  unlockedAt: string | null;
}

export interface XpTransaction {
  id: string;
  userId: number;
  amount: number;
  source: string;
  description: string;
  createdAt: string;
}

export interface FormReportExerciseSummary {
  exerciseId: string;
  exerciseName: string;
  repsDetected: number;
  holdSecondsTracked: number;
  greenFrames: number;
  yellowFrames: number;
  greyFrames: number;
  observations: string[];
  needsBetterVisibility: boolean;
  practiceAreas: string[];
}

export interface FormReport {
  id: string;
  sessionId: string;
  workoutName: string;
  createdAt: string;
  exercisesAnalysed: FormReportExerciseSummary[];
  totalRepsDetected: number;
  overallSummary: string;
}

export interface RankInfo {
  name: string;
  minXp: number;
  nextXp: number | null;
  color: string;
  description: string;
  badgeIcon: string;
}

export interface AppDataSnapshot {
  user: UserProfile | null;
  settings: UserSettings;
  exercises: Exercise[];
  skillTrees: SkillTree[];
  skillNodes: SkillNode[];
  workouts: Workout[];
  sessions: TrainingSession[];
  achievements: Achievement[];
  xpTransactions: XpTransaction[];
  formReports: FormReport[];
  exploredTrees: string[];
}
