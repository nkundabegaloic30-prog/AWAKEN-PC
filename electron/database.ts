import fs from 'fs';
import path from 'path';
import initSqlJs, { Database as SqlJsDatabase, SqlValue } from 'sql.js';
import {
  SEED_ACHIEVEMENTS,
  SEED_EXERCISES,
  SEED_NODES,
  SEED_TREES,
  SEED_WORKOUT_TEMPLATES,
} from './seed';

export interface DbSnapshot {
  user: Record<string, unknown> | null;
  settings: Record<string, unknown>;
  exercises: Record<string, unknown>[];
  skillTrees: Record<string, unknown>[];
  skillNodes: Record<string, unknown>[];
  workouts: Record<string, unknown>[];
  sessions: Record<string, unknown>[];
  achievements: Record<string, unknown>[];
  xpTransactions: Record<string, unknown>[];
  formReports: Record<string, unknown>[];
  exploredTrees: string[];
}

export class AwakenDatabase {
  private db!: SqlJsDatabase;
  private dbPath: string;
  private wasmPath: string;

  constructor(userDataDir: string, wasmPath: string) {
    this.dbPath = path.join(userDataDir, 'awaken.db');
    this.wasmPath = wasmPath;
  }

  async init(): Promise<void> {
    const SQL = await initSqlJs({
      locateFile: () => this.wasmPath,
    });

    if (fs.existsSync(this.dbPath)) {
      const fileBuffer = fs.readFileSync(this.dbPath);
      this.db = new SQL.Database(fileBuffer);
    } else {
      this.db = new SQL.Database();
    }

    this.db.run('PRAGMA foreign_keys = ON;');
    this.runMigrations();
    this.seedInitialData();
    this.persist();
  }

  private persist(): void {
    const data = this.db.export();
    const buffer = Buffer.from(data);
    const dir = path.dirname(this.dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tmpPath = `${this.dbPath}.tmp`;
    fs.writeFileSync(tmpPath, buffer);
    fs.renameSync(tmpPath, this.dbPath);
  }

  private queryAll<T = Record<string, unknown>>(sql: string, params: SqlValue[] = []): T[] {
    const stmt = this.db.prepare(sql);
    stmt.bind(params);
    const rows: T[] = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject() as T);
    }
    stmt.free();
    return rows;
  }

  private queryOne<T = Record<string, unknown>>(sql: string, params: SqlValue[] = []): T | null {
    const rows = this.queryAll<T>(sql, params);
    return rows.length > 0 ? rows[0] : null;
  }

  private run(sql: string, params: SqlValue[] = []): void {
    const stmt = this.db.prepare(sql);
    stmt.bind(params);
    stmt.step();
    stmt.free();
  }

  private runMigrations(): void {
    this.db.run(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        applied_at TEXT NOT NULL
      );
    `);

    const applied = this.queryOne<{ version: number }>('SELECT MAX(version) as version FROM schema_migrations');
    const currentVersion = applied?.version ?? 0;

    if (currentVersion < 1) {
      this.db.run(`
        CREATE TABLE IF NOT EXISTS users (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          display_name TEXT NOT NULL,
          avatar_id TEXT NOT NULL DEFAULT 'crest-1',
          profile_theme TEXT NOT NULL DEFAULT 'obsidian',
          experience_level TEXT NOT NULL DEFAULT 'Beginner',
          training_goals_json TEXT NOT NULL DEFAULT '[]',
          preferred_days_json TEXT NOT NULL DEFAULT '[]',
          available_equipment_json TEXT NOT NULL DEFAULT '[]',
          preferred_duration_min INTEGER NOT NULL DEFAULT 30,
          assessment_json TEXT NOT NULL DEFAULT '{}',
          xp INTEGER NOT NULL DEFAULT 0,
          current_rank TEXT NOT NULL DEFAULT 'Initiate',
          onboarding_completed INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS user_settings (
          user_id INTEGER PRIMARY KEY,
          theme_mode TEXT NOT NULL DEFAULT 'dark',
          accent_color TEXT NOT NULL DEFAULT '#B7F34A',
          ui_scale REAL NOT NULL DEFAULT 1.0,
          animations_enabled INTEGER NOT NULL DEFAULT 1,
          default_rest_sec INTEGER NOT NULL DEFAULT 60,
          default_duration_min INTEGER NOT NULL DEFAULT 30,
          reminders_enabled INTEGER NOT NULL DEFAULT 0,
          reminder_time TEXT NOT NULL DEFAULT '18:00',
          sound_enabled INTEGER NOT NULL DEFAULT 1,
          launch_at_startup INTEGER NOT NULL DEFAULT 0,
          camera_enabled INTEGER NOT NULL DEFAULT 0,
          preferred_camera_id TEXT NOT NULL DEFAULT '',
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS exercises (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          category TEXT NOT NULL,
          difficulty TEXT NOT NULL,
          primary_muscles_json TEXT NOT NULL,
          secondary_muscles_json TEXT NOT NULL,
          equipment_json TEXT NOT NULL,
          instructions_json TEXT NOT NULL,
          common_mistakes_json TEXT NOT NULL,
          easier_variations_json TEXT NOT NULL,
          harder_variations_json TEXT NOT NULL,
          safety_notes_json TEXT NOT NULL,
          related_node_id TEXT,
          illustration_key TEXT NOT NULL,
          is_static_hold INTEGER NOT NULL DEFAULT 0,
          vision_rule_key TEXT
        );

        CREATE TABLE IF NOT EXISTS exercise_user_meta (
          exercise_id TEXT PRIMARY KEY,
          is_favorite INTEGER NOT NULL DEFAULT 0,
          last_viewed_at TEXT,
          FOREIGN KEY (exercise_id) REFERENCES exercises(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS skill_trees (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          category TEXT NOT NULL,
          description TEXT NOT NULL,
          accent_color TEXT NOT NULL,
          icon_name TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS skill_nodes (
          id TEXT PRIMARY KEY,
          tree_id TEXT NOT NULL,
          exercise_id TEXT NOT NULL,
          name TEXT NOT NULL,
          description TEXT NOT NULL,
          difficulty TEXT NOT NULL,
          tier INTEGER NOT NULL,
          pos_x INTEGER NOT NULL,
          pos_y INTEGER NOT NULL,
          sets_guidance TEXT NOT NULL,
          reps_guidance TEXT NOT NULL,
          required_sessions INTEGER NOT NULL DEFAULT 2,
          required_target_reps INTEGER NOT NULL DEFAULT 8,
          xp_reward INTEGER NOT NULL DEFAULT 100,
          FOREIGN KEY (tree_id) REFERENCES skill_trees(id) ON DELETE CASCADE,
          FOREIGN KEY (exercise_id) REFERENCES exercises(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS skill_prerequisites (
          node_id TEXT NOT NULL,
          prerequisite_node_id TEXT NOT NULL,
          PRIMARY KEY (node_id, prerequisite_node_id),
          FOREIGN KEY (node_id) REFERENCES skill_nodes(id) ON DELETE CASCADE,
          FOREIGN KEY (prerequisite_node_id) REFERENCES skill_nodes(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS user_skill_progress (
          user_id INTEGER NOT NULL,
          node_id TEXT NOT NULL,
          state TEXT NOT NULL DEFAULT 'Locked',
          attempts INTEGER NOT NULL DEFAULT 0,
          successful_sessions INTEGER NOT NULL DEFAULT 0,
          milestones_completed INTEGER NOT NULL DEFAULT 0,
          personal_notes TEXT NOT NULL DEFAULT '',
          unlocked_at TEXT,
          completed_at TEXT,
          PRIMARY KEY (user_id, node_id),
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
          FOREIGN KEY (node_id) REFERENCES skill_nodes(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS workouts (
          id TEXT PRIMARY KEY,
          user_id INTEGER NOT NULL,
          name TEXT NOT NULL,
          category TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          estimated_duration_min INTEGER NOT NULL DEFAULT 30,
          is_template INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS workout_exercises (
          id TEXT PRIMARY KEY,
          workout_id TEXT NOT NULL,
          exercise_id TEXT NOT NULL,
          order_index INTEGER NOT NULL,
          sets INTEGER NOT NULL DEFAULT 3,
          target_reps INTEGER NOT NULL DEFAULT 10,
          hold_seconds INTEGER NOT NULL DEFAULT 0,
          rest_seconds INTEGER NOT NULL DEFAULT 60,
          notes TEXT NOT NULL DEFAULT '',
          FOREIGN KEY (workout_id) REFERENCES workouts(id) ON DELETE CASCADE,
          FOREIGN KEY (exercise_id) REFERENCES exercises(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS training_sessions (
          id TEXT PRIMARY KEY,
          user_id INTEGER NOT NULL,
          workout_id TEXT,
          workout_name TEXT NOT NULL,
          category TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'in_progress',
          started_at TEXT NOT NULL,
          ended_at TEXT,
          duration_seconds INTEGER NOT NULL DEFAULT 0,
          total_sets_completed INTEGER NOT NULL DEFAULT 0,
          total_reps_recorded INTEGER NOT NULL DEFAULT 0,
          xp_earned INTEGER NOT NULL DEFAULT 0,
          notes TEXT NOT NULL DEFAULT '',
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS session_exercises (
          id TEXT PRIMARY KEY,
          session_id TEXT NOT NULL,
          exercise_id TEXT NOT NULL,
          exercise_name TEXT NOT NULL,
          order_index INTEGER NOT NULL,
          FOREIGN KEY (session_id) REFERENCES training_sessions(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS session_sets (
          id TEXT PRIMARY KEY,
          session_exercise_id TEXT NOT NULL,
          set_number INTEGER NOT NULL,
          target_reps INTEGER NOT NULL DEFAULT 10,
          actual_reps INTEGER NOT NULL DEFAULT 0,
          hold_seconds INTEGER NOT NULL DEFAULT 0,
          completed INTEGER NOT NULL DEFAULT 0,
          completed_at TEXT NOT NULL,
          FOREIGN KEY (session_exercise_id) REFERENCES session_exercises(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS achievements (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          description TEXT NOT NULL,
          icon_name TEXT NOT NULL,
          category TEXT NOT NULL,
          condition_type TEXT NOT NULL,
          condition_value INTEGER NOT NULL,
          xp_reward INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS user_achievements (
          user_id INTEGER NOT NULL,
          achievement_id TEXT NOT NULL,
          unlocked_at TEXT NOT NULL,
          PRIMARY KEY (user_id, achievement_id),
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
          FOREIGN KEY (achievement_id) REFERENCES achievements(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS xp_transactions (
          id TEXT PRIMARY KEY,
          user_id INTEGER NOT NULL,
          amount INTEGER NOT NULL,
          source TEXT NOT NULL,
          description TEXT NOT NULL,
          created_at TEXT NOT NULL,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS training_notes (
          id TEXT PRIMARY KEY,
          user_id INTEGER NOT NULL,
          reference_type TEXT NOT NULL,
          reference_id TEXT NOT NULL,
          content TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS explored_trees (
          user_id INTEGER NOT NULL,
          tree_id TEXT NOT NULL,
          explored_at TEXT NOT NULL,
          PRIMARY KEY (user_id, tree_id),
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS form_reports (
          id TEXT PRIMARY KEY,
          user_id INTEGER NOT NULL,
          session_id TEXT NOT NULL,
          workout_name TEXT NOT NULL,
          exercises_json TEXT NOT NULL,
          total_reps_detected INTEGER NOT NULL DEFAULT 0,
          overall_summary TEXT NOT NULL,
          created_at TEXT NOT NULL,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS idx_sessions_user_date ON training_sessions(user_id, started_at);
        CREATE INDEX IF NOT EXISTS idx_xp_user_date ON xp_transactions(user_id, created_at);
        CREATE INDEX IF NOT EXISTS idx_workout_exercises_wid ON workout_exercises(workout_id);
        CREATE INDEX IF NOT EXISTS idx_skill_nodes_tree ON skill_nodes(tree_id);
      `);

      this.run('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)', [
        1,
        new Date().toISOString(),
      ]);
    }
  }

  private seedInitialData(): void {
    const now = new Date().toISOString();

    for (const tree of SEED_TREES) {
      this.run(
        `INSERT OR IGNORE INTO skill_trees (id, name, category, description, accent_color, icon_name) VALUES (?, ?, ?, ?, ?, ?)`,
        [tree.id, tree.name, tree.category, tree.description, tree.accentColor, tree.iconName]
      );
    }

    for (const ex of SEED_EXERCISES) {
      this.run(
        `INSERT OR IGNORE INTO exercises (
          id, name, category, difficulty, primary_muscles_json, secondary_muscles_json,
          equipment_json, instructions_json, common_mistakes_json, easier_variations_json,
          harder_variations_json, safety_notes_json, related_node_id, illustration_key,
          is_static_hold, vision_rule_key
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          ex.id,
          ex.name,
          ex.category,
          ex.difficulty,
          JSON.stringify(ex.primaryMuscles),
          JSON.stringify(ex.secondaryMuscles),
          JSON.stringify(ex.equipment),
          JSON.stringify(ex.instructions),
          JSON.stringify(ex.commonMistakes),
          JSON.stringify(ex.easierVariations),
          JSON.stringify(ex.harderVariations),
          JSON.stringify(ex.safetyNotes),
          ex.relatedNodeId,
          ex.illustrationKey,
          ex.isStaticHold ? 1 : 0,
          ex.visionRuleKey,
        ]
      );
    }

    for (const node of SEED_NODES) {
      this.run(
        `INSERT OR IGNORE INTO skill_nodes (
          id, tree_id, exercise_id, name, description, difficulty, tier,
          pos_x, pos_y, sets_guidance, reps_guidance, required_sessions, required_target_reps, xp_reward
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          node.id,
          node.treeId,
          node.exerciseId,
          node.name,
          node.description,
          node.difficulty,
          node.tier,
          node.posX,
          node.posY,
          node.setsGuidance,
          node.repsGuidance,
          node.requiredSessions,
          node.requiredTargetReps,
          node.xpReward,
        ]
      );

      for (const prereq of node.prerequisites) {
        this.run(
          `INSERT OR IGNORE INTO skill_prerequisites (node_id, prerequisite_node_id) VALUES (?, ?)`,
          [node.id, prereq]
        );
      }
    }

    for (const ach of SEED_ACHIEVEMENTS) {
      this.run(
        `INSERT OR IGNORE INTO achievements (
          id, title, description, icon_name, category, condition_type, condition_value, xp_reward
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          ach.id,
          ach.title,
          ach.description,
          ach.iconName,
          ach.category,
          ach.conditionType,
          ach.conditionValue,
          ach.xpReward,
        ]
      );
    }

    // Ensure default user row exists if empty
    const existingUser = this.queryOne<{ id: number }>('SELECT id FROM users LIMIT 1');
    let userId: number;
    if (!existingUser) {
      this.run(
        `INSERT INTO users (
          display_name, avatar_id, profile_theme, experience_level,
          training_goals_json, preferred_days_json, available_equipment_json,
          preferred_duration_min, assessment_json, xp, current_rank,
          onboarding_completed, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ['Athlete', 'crest-1', 'obsidian', 'Beginner', '[]', '["Mon","Wed","Fri"]', '["None","Floor Mat"]', 30, '{}', 0, 'Initiate', 0, now, now]
      );
      const inserted = this.queryOne<{ id: number }>('SELECT id FROM users ORDER BY id DESC LIMIT 1');
      userId = inserted!.id;
    } else {
      userId = existingUser.id;
    }

    this.run(`INSERT OR IGNORE INTO user_settings (user_id) VALUES (?)`, [userId]);

    // Initialize skill progress for root nodes as Available
    for (const node of SEED_NODES) {
      const initialState = node.prerequisites.length === 0 ? 'Available' : 'Locked';
      this.run(
        `INSERT OR IGNORE INTO user_skill_progress (user_id, node_id, state, unlocked_at) VALUES (?, ?, ?, ?)`,
        [userId, node.id, initialState, initialState === 'Available' ? now : null]
      );
    }

    // Seed suggested workout templates if none exist
    const existingWorkouts = this.queryOne<{ cnt: number }>('SELECT COUNT(*) as cnt FROM workouts WHERE user_id = ?', [userId]);
    if (!existingWorkouts || existingWorkouts.cnt === 0) {
      for (const tpl of SEED_WORKOUT_TEMPLATES) {
        this.run(
          `INSERT INTO workouts (id, user_id, name, category, description, estimated_duration_min, is_template, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [tpl.id, userId, tpl.name, tpl.category, tpl.description, tpl.estimatedDurationMin, 1, now, now]
        );
        tpl.exercises.forEach((item, index) => {
          this.run(
            `INSERT INTO workout_exercises (id, workout_id, exercise_id, order_index, sets, target_reps, hold_seconds, rest_seconds, notes)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              `${tpl.id}-ex-${index}`,
              tpl.id,
              item.exerciseId,
              index,
              item.sets,
              item.targetReps,
              item.holdSeconds,
              item.restSeconds,
              item.notes,
            ]
          );
        });
      }
    }
  }

  private getActiveUserId(): number {
    const u = this.queryOne<{ id: number }>('SELECT id FROM users ORDER BY id ASC LIMIT 1');
    return u ? u.id : 1;
  }

  private computeRank(xp: number): string {
    const thresholds = [
      { min: 0, name: 'Initiate' },
      { min: 300, name: 'Apprentice' },
      { min: 900, name: 'Disciplined' },
      { min: 2000, name: 'Warrior' },
      { min: 3800, name: 'Elite' },
      { min: 6500, name: 'Master' },
      { min: 10500, name: 'Awakened' },
    ];
    let rank = 'Initiate';
    for (const t of thresholds) {
      if (xp >= t.min) rank = t.name;
    }
    return rank;
  }

  private awardXp(userId: number, amount: number, source: string, description: string): void {
    if (amount <= 0) return;
    const now = new Date().toISOString();
    const user = this.queryOne<{ xp: number }>('SELECT xp FROM users WHERE id = ?', [userId]);
    const newXp = (user?.xp ?? 0) + amount;
    const newRank = this.computeRank(newXp);
    this.run('UPDATE users SET xp = ?, current_rank = ?, updated_at = ? WHERE id = ?', [
      newXp,
      newRank,
      now,
      userId,
    ]);
    this.run(
      'INSERT INTO xp_transactions (id, user_id, amount, source, description, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [`xp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, userId, amount, source, description, now]
    );
  }

  private evaluateAchievements(userId: number): string[] {
    const newlyUnlocked: string[] = [];
    const now = new Date().toISOString();
    const achievements = this.queryAll<{
      id: string;
      condition_type: string;
      condition_value: number;
      xp_reward: number;
      title: string;
    }>('SELECT * FROM achievements');

    const unlockedRows = this.queryAll<{ achievement_id: string }>(
      'SELECT achievement_id FROM user_achievements WHERE user_id = ?',
      [userId]
    );
    const unlockedSet = new Set(unlockedRows.map((r) => r.achievement_id));

    const workoutsCompleted =
      this.queryOne<{ cnt: number }>(
        "SELECT COUNT(*) as cnt FROM training_sessions WHERE user_id = ? AND status = 'completed'",
        [userId]
      )?.cnt ?? 0;

    const nodesUnlocked =
      this.queryOne<{ cnt: number }>(
        "SELECT COUNT(*) as cnt FROM user_skill_progress WHERE user_id = ? AND state != 'Locked'",
        [userId]
      )?.cnt ?? 0;

    const nodesCompleted =
      this.queryOne<{ cnt: number }>(
        "SELECT COUNT(*) as cnt FROM user_skill_progress WHERE user_id = ? AND state IN ('Completed','Mastered')",
        [userId]
      )?.cnt ?? 0;

    const completedByTree = (treeId: string) =>
      this.queryOne<{ cnt: number }>(
        `SELECT COUNT(*) as cnt FROM user_skill_progress p
         JOIN skill_nodes n ON n.id = p.node_id
         WHERE p.user_id = ? AND n.tree_id = ? AND p.state IN ('Completed','Mastered')`,
        [userId, treeId]
      )?.cnt ?? 0;

    const treesExplored =
      this.queryOne<{ cnt: number }>('SELECT COUNT(*) as cnt FROM explored_trees WHERE user_id = ?', [userId])
        ?.cnt ?? 0;

    const formReportsCount =
      this.queryOne<{ cnt: number }>('SELECT COUNT(*) as cnt FROM form_reports WHERE user_id = ?', [userId])
        ?.cnt ?? 0;

    // Calculate streak
    const completedDates = this.queryAll<{ started_at: string }>(
      "SELECT started_at FROM training_sessions WHERE user_id = ? AND status = 'completed' ORDER BY started_at DESC",
      [userId]
    ).map((r) => r.started_at.slice(0, 10));
    const uniqueDays = Array.from(new Set(completedDates));
    let streakDays = 0;
    if (uniqueDays.length > 0) {
      streakDays = 1;
      for (let i = 1; i < uniqueDays.length; i++) {
        const d1 = new Date(uniqueDays[i - 1] + 'T00:00:00').getTime();
        const d2 = new Date(uniqueDays[i] + 'T00:00:00').getTime();
        if (Math.round((d1 - d2) / 86400000) === 1) streakDays++;
        else break;
      }
    }

    const metrics: Record<string, number> = {
      workouts_completed: workoutsCompleted,
      nodes_unlocked: nodesUnlocked,
      nodes_completed: nodesCompleted,
      push_nodes_completed: completedByTree('tree-push'),
      pull_nodes_completed: completedByTree('tree-pull'),
      core_nodes_completed: completedByTree('tree-core'),
      legs_nodes_completed: completedByTree('tree-legs'),
      trees_explored: treesExplored,
      form_reports_count: formReportsCount,
      streak_days: streakDays,
    };

    for (const ach of achievements) {
      if (unlockedSet.has(ach.id)) continue;
      const val = metrics[ach.condition_type] ?? 0;
      if (val >= ach.condition_value) {
        this.run('INSERT OR IGNORE INTO user_achievements (user_id, achievement_id, unlocked_at) VALUES (?, ?, ?)', [
          userId,
          ach.id,
          now,
        ]);
        this.awardXp(userId, ach.xp_reward, 'achievement', `Achievement unlocked: ${ach.title}`);
        newlyUnlocked.push(ach.title);
      }
    }

    return newlyUnlocked;
  }

  private refreshAvailableNodes(userId: number): string[] {
    const now = new Date().toISOString();
    const newlyAvailable: string[] = [];
    const nodes = this.queryAll<{ id: string; name: string }>('SELECT id, name FROM skill_nodes');

    for (const node of nodes) {
      const progress = this.queryOne<{ state: string }>(
        'SELECT state FROM user_skill_progress WHERE user_id = ? AND node_id = ?',
        [userId, node.id]
      );
      if (progress && progress.state !== 'Locked') continue;

      const prereqs = this.queryAll<{ prerequisite_node_id: string }>(
        'SELECT prerequisite_node_id FROM skill_prerequisites WHERE node_id = ?',
        [node.id]
      );
      if (prereqs.length === 0) continue;

      let allSatisfied = true;
      for (const p of prereqs) {
        const pProg = this.queryOne<{ state: string }>(
          'SELECT state FROM user_skill_progress WHERE user_id = ? AND node_id = ?',
          [userId, p.prerequisite_node_id]
        );
        if (!pProg || (pProg.state !== 'Completed' && pProg.state !== 'Mastered')) {
          allSatisfied = false;
          break;
        }
      }

      if (allSatisfied) {
        this.run(
          `INSERT INTO user_skill_progress (user_id, node_id, state, unlocked_at)
           VALUES (?, ?, 'Available', ?)
           ON CONFLICT(user_id, node_id) DO UPDATE SET state = 'Available', unlocked_at = COALESCE(unlocked_at, excluded.unlocked_at)`,
          [userId, node.id, now]
        );
        newlyAvailable.push(node.name);
      }
    }
    return newlyAvailable;
  }

  getSnapshot(): DbSnapshot {
    const userId = this.getActiveUserId();
    const u = this.queryOne<Record<string, unknown>>('SELECT * FROM users WHERE id = ?', [userId]);
    const user = u
      ? {
          id: u.id,
          displayName: u.display_name,
          avatarId: u.avatar_id,
          profileTheme: u.profile_theme,
          experienceLevel: u.experience_level,
          trainingGoals: JSON.parse(String(u.training_goals_json || '[]')),
          preferredDays: JSON.parse(String(u.preferred_days_json || '[]')),
          availableEquipment: JSON.parse(String(u.available_equipment_json || '[]')),
          preferredDurationMin: u.preferred_duration_min,
          assessmentData: JSON.parse(String(u.assessment_json || '{}')),
          xp: u.xp,
          currentRank: u.current_rank,
          onboardingCompleted: Boolean(u.onboarding_completed),
          createdAt: u.created_at,
          updatedAt: u.updated_at,
        }
      : null;

    const s = this.queryOne<Record<string, unknown>>('SELECT * FROM user_settings WHERE user_id = ?', [userId]) || {};
    const settings = {
      userId,
      themeMode: s.theme_mode || 'dark',
      accentColor: s.accent_color || '#B7F34A',
      uiScale: Number(s.ui_scale ?? 1.0),
      animationsEnabled: Boolean(s.animations_enabled ?? 1),
      defaultRestSec: Number(s.default_rest_sec ?? 60),
      defaultDurationMin: Number(s.default_duration_min ?? 30),
      remindersEnabled: Boolean(s.reminders_enabled ?? 0),
      reminderTime: s.reminder_time || '18:00',
      soundEnabled: Boolean(s.sound_enabled ?? 1),
      launchAtStartup: Boolean(s.launch_at_startup ?? 0),
      cameraEnabled: Boolean(s.camera_enabled ?? 0),
      preferredCameraId: s.preferred_camera_id || '',
    };

    const exercises = this.queryAll<Record<string, unknown>>(
      `SELECT e.*, COALESCE(m.is_favorite, 0) as is_favorite, m.last_viewed_at
       FROM exercises e
       LEFT JOIN exercise_user_meta m ON m.exercise_id = e.id
       ORDER BY e.category, e.name`
    ).map((e) => ({
      id: e.id,
      name: e.name,
      category: e.category,
      difficulty: e.difficulty,
      primaryMuscles: JSON.parse(String(e.primary_muscles_json)),
      secondaryMuscles: JSON.parse(String(e.secondary_muscles_json)),
      equipment: JSON.parse(String(e.equipment_json)),
      instructions: JSON.parse(String(e.instructions_json)),
      commonMistakes: JSON.parse(String(e.common_mistakes_json)),
      easierVariations: JSON.parse(String(e.easier_variations_json)),
      harderVariations: JSON.parse(String(e.harder_variations_json)),
      safetyNotes: JSON.parse(String(e.safety_notes_json)),
      relatedNodeId: e.related_node_id,
      illustrationKey: e.illustration_key,
      isStaticHold: Boolean(e.is_static_hold),
      visionRuleKey: e.vision_rule_key,
      isFavorite: Boolean(e.is_favorite),
      lastViewedAt: e.last_viewed_at,
    }));

    const skillTrees = this.queryAll<Record<string, unknown>>('SELECT * FROM skill_trees').map((t) => ({
      id: t.id,
      name: t.name,
      category: t.category,
      description: t.description,
      accentColor: t.accent_color,
      iconName: t.icon_name,
    }));

    const prereqRows = this.queryAll<{ node_id: string; prerequisite_node_id: string }>(
      'SELECT node_id, prerequisite_node_id FROM skill_prerequisites'
    );
    const prereqMap = new Map<string, string[]>();
    for (const r of prereqRows) {
      const list = prereqMap.get(r.node_id) || [];
      list.push(r.prerequisite_node_id);
      prereqMap.set(r.node_id, list);
    }

    const skillNodes = this.queryAll<Record<string, unknown>>(
      `SELECT n.*, COALESCE(p.state, 'Locked') as state,
              COALESCE(p.attempts, 0) as attempts,
              COALESCE(p.successful_sessions, 0) as successful_sessions,
              COALESCE(p.milestones_completed, 0) as milestones_completed,
              COALESCE(p.personal_notes, '') as personal_notes,
              p.unlocked_at, p.completed_at
       FROM skill_nodes n
       LEFT JOIN user_skill_progress p ON p.node_id = n.id AND p.user_id = ?
       ORDER BY n.tier ASC, n.pos_y ASC`,
      [userId]
    ).map((n) => ({
      id: n.id,
      treeId: n.tree_id,
      exerciseId: n.exercise_id,
      name: n.name,
      description: n.description,
      difficulty: n.difficulty,
      tier: n.tier,
      posX: n.pos_x,
      posY: n.pos_y,
      setsGuidance: n.sets_guidance,
      repsGuidance: n.reps_guidance,
      requiredSessions: n.required_sessions,
      requiredTargetReps: n.required_target_reps,
      xpReward: n.xp_reward,
      prerequisites: prereqMap.get(String(n.id)) || [],
      state: n.state,
      attempts: n.attempts,
      successfulSessions: n.successful_sessions,
      milestonesCompleted: n.milestones_completed,
      personalNotes: n.personal_notes,
      unlockedAt: n.unlocked_at,
      completedAt: n.completed_at,
    }));

    const workoutsRaw = this.queryAll<Record<string, unknown>>(
      'SELECT * FROM workouts WHERE user_id = ? ORDER BY is_template DESC, updated_at DESC',
      [userId]
    );
    const workouts = workoutsRaw.map((w) => {
      const items = this.queryAll<Record<string, unknown>>(
        'SELECT * FROM workout_exercises WHERE workout_id = ? ORDER BY order_index ASC',
        [String(w.id)]
      ).map((we) => ({
        id: we.id,
        workoutId: we.workout_id,
        exerciseId: we.exercise_id,
        orderIndex: we.order_index,
        sets: we.sets,
        targetReps: we.target_reps,
        holdSeconds: we.hold_seconds,
        restSeconds: we.rest_seconds,
        notes: we.notes,
      }));
      return {
        id: w.id,
        userId: w.user_id,
        name: w.name,
        category: w.category,
        description: w.description,
        estimatedDurationMin: w.estimated_duration_min,
        isTemplate: Boolean(w.is_template),
        exercises: items,
        createdAt: w.created_at,
        updatedAt: w.updated_at,
      };
    });

    const sessionsRaw = this.queryAll<Record<string, unknown>>(
      'SELECT * FROM training_sessions WHERE user_id = ? ORDER BY started_at DESC',
      [userId]
    );
    const sessions = sessionsRaw.map((sRow) => {
      const exRows = this.queryAll<Record<string, unknown>>(
        'SELECT * FROM session_exercises WHERE session_id = ? ORDER BY order_index ASC',
        [String(sRow.id)]
      );
      const exList = exRows.map((er) => {
        const setRows = this.queryAll<Record<string, unknown>>(
          'SELECT * FROM session_sets WHERE session_exercise_id = ? ORDER BY set_number ASC',
          [String(er.id)]
        ).map((sr) => ({
          id: sr.id,
          sessionExerciseId: sr.session_exercise_id,
          setNumber: sr.set_number,
          targetReps: sr.target_reps,
          actualReps: sr.actual_reps,
          holdSeconds: sr.hold_seconds,
          completed: Boolean(sr.completed),
          completedAt: sr.completed_at,
        }));
        return {
          id: er.id,
          sessionId: er.session_id,
          exerciseId: er.exercise_id,
          exerciseName: er.exercise_name,
          orderIndex: er.order_index,
          sets: setRows,
        };
      });
      return {
        id: sRow.id,
        userId: sRow.user_id,
        workoutId: sRow.workout_id,
        workoutName: sRow.workout_name,
        category: sRow.category,
        status: sRow.status,
        startedAt: sRow.started_at,
        endedAt: sRow.ended_at,
        durationSeconds: sRow.duration_seconds,
        totalSetsCompleted: sRow.total_sets_completed,
        totalRepsRecorded: sRow.total_reps_recorded,
        xpEarned: sRow.xp_earned,
        notes: sRow.notes,
        exercises: exList,
      };
    });

    const achievements = this.queryAll<Record<string, unknown>>(
      `SELECT a.*, ua.unlocked_at
       FROM achievements a
       LEFT JOIN user_achievements ua ON ua.achievement_id = a.id AND ua.user_id = ?`,
      [userId]
    ).map((a) => ({
      id: a.id,
      title: a.title,
      description: a.description,
      iconName: a.icon_name,
      category: a.category,
      conditionType: a.condition_type,
      conditionValue: a.condition_value,
      xpReward: a.xp_reward,
      unlocked: Boolean(a.unlocked_at),
      unlockedAt: a.unlocked_at || null,
    }));

    const xpTransactions = this.queryAll<Record<string, unknown>>(
      'SELECT * FROM xp_transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 50',
      [userId]
    ).map((x) => ({
      id: x.id,
      userId: x.user_id,
      amount: x.amount,
      source: x.source,
      description: x.description,
      createdAt: x.created_at,
    }));

    const formReports = this.queryAll<Record<string, unknown>>(
      'SELECT * FROM form_reports WHERE user_id = ? ORDER BY created_at DESC',
      [userId]
    ).map((r) => ({
      id: r.id,
      sessionId: r.session_id,
      workoutName: r.workout_name,
      exercisesAnalysed: JSON.parse(String(r.exercises_json || '[]')),
      totalRepsDetected: r.total_reps_detected,
      overallSummary: r.overall_summary,
      createdAt: r.created_at,
    }));

    const exploredTrees = this.queryAll<{ tree_id: string }>(
      'SELECT tree_id FROM explored_trees WHERE user_id = ?',
      [userId]
    ).map((r) => r.tree_id);

    return {
      user,
      settings,
      exercises,
      skillTrees,
      skillNodes,
      workouts,
      sessions,
      achievements,
      xpTransactions,
      formReports,
      exploredTrees,
    };
  }

  completeOnboarding(payload: {
    displayName: string;
    avatarId: string;
    experienceLevel: string;
    trainingGoals: string[];
    preferredDays: string[];
    availableEquipment: string[];
    preferredDurationMin: number;
    assessmentData: Record<string, string>;
  }): DbSnapshot {
    const userId = this.getActiveUserId();
    const now = new Date().toISOString();
    this.run(
      `UPDATE users SET
        display_name = ?, avatar_id = ?, experience_level = ?,
        training_goals_json = ?, preferred_days_json = ?, available_equipment_json = ?,
        preferred_duration_min = ?, assessment_json = ?, onboarding_completed = 1, updated_at = ?
       WHERE id = ?`,
      [
        payload.displayName.trim() || 'Athlete',
        payload.avatarId,
        payload.experienceLevel,
        JSON.stringify(payload.trainingGoals),
        JSON.stringify(payload.preferredDays),
        JSON.stringify(payload.availableEquipment),
        payload.preferredDurationMin,
        JSON.stringify(payload.assessmentData),
        now,
        userId,
      ]
    );
    this.run('UPDATE user_settings SET default_duration_min = ? WHERE user_id = ?', [
      payload.preferredDurationMin,
      userId,
    ]);
    this.persist();
    return this.getSnapshot();
  }

  updateProfile(payload: {
    displayName: string;
    avatarId: string;
    profileTheme: string;
    experienceLevel: string;
    trainingGoals: string[];
    preferredDays: string[];
    availableEquipment: string[];
    preferredDurationMin: number;
  }): DbSnapshot {
    const userId = this.getActiveUserId();
    const now = new Date().toISOString();
    this.run(
      `UPDATE users SET
        display_name = ?, avatar_id = ?, profile_theme = ?, experience_level = ?,
        training_goals_json = ?, preferred_days_json = ?, available_equipment_json = ?,
        preferred_duration_min = ?, updated_at = ?
       WHERE id = ?`,
      [
        payload.displayName.trim() || 'Athlete',
        payload.avatarId,
        payload.profileTheme,
        payload.experienceLevel,
        JSON.stringify(payload.trainingGoals),
        JSON.stringify(payload.preferredDays),
        JSON.stringify(payload.availableEquipment),
        payload.preferredDurationMin,
        now,
        userId,
      ]
    );
    this.persist();
    return this.getSnapshot();
  }

  updateSettings(payload: Record<string, unknown>): DbSnapshot {
    const userId = this.getActiveUserId();
    this.run(
      `UPDATE user_settings SET
        theme_mode = ?, accent_color = ?, ui_scale = ?, animations_enabled = ?,
        default_rest_sec = ?, default_duration_min = ?, reminders_enabled = ?,
        reminder_time = ?, sound_enabled = ?, launch_at_startup = ?,
        camera_enabled = ?, preferred_camera_id = ?
       WHERE user_id = ?`,
      [
        String(payload.themeMode ?? 'dark'),
        String(payload.accentColor ?? '#B7F34A'),
        Number(payload.uiScale ?? 1.0),
        payload.animationsEnabled ? 1 : 0,
        Number(payload.defaultRestSec ?? 60),
        Number(payload.defaultDurationMin ?? 30),
        payload.remindersEnabled ? 1 : 0,
        String(payload.reminderTime ?? '18:00'),
        payload.soundEnabled ? 1 : 0,
        payload.launchAtStartup ? 1 : 0,
        payload.cameraEnabled ? 1 : 0,
        String(payload.preferredCameraId ?? ''),
        userId,
      ]
    );
    this.persist();
    return this.getSnapshot();
  }

  toggleExerciseFavorite(exerciseId: string): DbSnapshot {
    const existing = this.queryOne<{ is_favorite: number }>(
      'SELECT is_favorite FROM exercise_user_meta WHERE exercise_id = ?',
      [exerciseId]
    );
    const next = existing && existing.is_favorite ? 0 : 1;
    this.run(
      `INSERT INTO exercise_user_meta (exercise_id, is_favorite) VALUES (?, ?)
       ON CONFLICT(exercise_id) DO UPDATE SET is_favorite = excluded.is_favorite`,
      [exerciseId, next]
    );
    this.persist();
    return this.getSnapshot();
  }

  markExerciseViewed(exerciseId: string): DbSnapshot {
    const now = new Date().toISOString();
    this.run(
      `INSERT INTO exercise_user_meta (exercise_id, last_viewed_at) VALUES (?, ?)
       ON CONFLICT(exercise_id) DO UPDATE SET last_viewed_at = excluded.last_viewed_at`,
      [exerciseId, now]
    );
    this.persist();
    return this.getSnapshot();
  }

  markTreeExplored(treeId: string): DbSnapshot {
    const userId = this.getActiveUserId();
    const now = new Date().toISOString();
    this.run('INSERT OR IGNORE INTO explored_trees (user_id, tree_id, explored_at) VALUES (?, ?, ?)', [
      userId,
      treeId,
      now,
    ]);
    this.evaluateAchievements(userId);
    this.persist();
    return this.getSnapshot();
  }

  updateNodeProgress(payload: {
    nodeId: string;
    action: 'attempt' | 'record_session' | 'complete' | 'master' | 'notes';
    notes?: string;
    repsLogged?: number;
  }): { snapshot: DbSnapshot; newlyUnlockedNodes: string[]; newlyUnlockedAchievements: string[] } {
    const userId = this.getActiveUserId();
    const now = new Date().toISOString();
    const node = this.queryOne<{
      id: string;
      name: string;
      required_sessions: number;
      xp_reward: number;
    }>('SELECT id, name, required_sessions, xp_reward FROM skill_nodes WHERE id = ?', [payload.nodeId]);
    if (!node) {
      return { snapshot: this.getSnapshot(), newlyUnlockedNodes: [], newlyUnlockedAchievements: [] };
    }

    const prog = this.queryOne<{
      state: string;
      attempts: number;
      successful_sessions: number;
      milestones_completed: number;
    }>('SELECT state, attempts, successful_sessions, milestones_completed FROM user_skill_progress WHERE user_id = ? AND node_id = ?', [
      userId,
      payload.nodeId,
    ]);

    if (!prog || prog.state === 'Locked') {
      return { snapshot: this.getSnapshot(), newlyUnlockedNodes: [], newlyUnlockedAchievements: [] };
    }

    if (payload.action === 'notes') {
      this.run('UPDATE user_skill_progress SET personal_notes = ? WHERE user_id = ? AND node_id = ?', [
        payload.notes ?? '',
        userId,
        payload.nodeId,
      ]);
      this.persist();
      return { snapshot: this.getSnapshot(), newlyUnlockedNodes: [], newlyUnlockedAchievements: [] };
    }

    if (payload.action === 'attempt') {
      const nextState = prog.state === 'Available' ? 'In Progress' : prog.state;
      this.run(
        'UPDATE user_skill_progress SET attempts = attempts + 1, state = ? WHERE user_id = ? AND node_id = ?',
        [nextState, userId, payload.nodeId]
      );
    } else if (payload.action === 'record_session') {
      const nextSessions = prog.successful_sessions + 1;
      const nextMilestones = prog.milestones_completed + 1;
      const nextState =
        prog.state === 'Mastered'
          ? 'Mastered'
          : nextSessions >= node.required_sessions
            ? 'Completed'
            : 'In Progress';
      const completedAt = nextState === 'Completed' && prog.state !== 'Completed' ? now : null;

      this.run(
        `UPDATE user_skill_progress
         SET attempts = attempts + 1,
             successful_sessions = ?,
             milestones_completed = ?,
             state = ?,
             completed_at = COALESCE(completed_at, ?)
         WHERE user_id = ? AND node_id = ?`,
        [nextSessions, nextMilestones, nextState, completedAt, userId, payload.nodeId]
      );

      if (nextState === 'Completed' && prog.state !== 'Completed') {
        this.awardXp(userId, node.xp_reward, 'skill_node', `Completed skill: ${node.name}`);
      } else {
        this.awardXp(userId, 20, 'skill_practice', `Practiced skill: ${node.name}`);
      }
    } else if (payload.action === 'complete') {
      // Only allow completion if user has recorded at least 1 successful session or satisfies required_sessions
      if (prog.successful_sessions >= node.required_sessions && prog.state !== 'Completed' && prog.state !== 'Mastered') {
        this.run(
          "UPDATE user_skill_progress SET state = 'Completed', completed_at = COALESCE(completed_at, ?) WHERE user_id = ? AND node_id = ?",
          [now, userId, payload.nodeId]
        );
        this.awardXp(userId, node.xp_reward, 'skill_node', `Completed skill: ${node.name}`);
      }
    } else if (payload.action === 'master') {
      if ((prog.state === 'Completed' || prog.successful_sessions >= node.required_sessions) && prog.state !== 'Mastered') {
        this.run(
          "UPDATE user_skill_progress SET state = 'Mastered', completed_at = COALESCE(completed_at, ?) WHERE user_id = ? AND node_id = ?",
          [now, userId, payload.nodeId]
        );
        this.awardXp(userId, Math.round(node.xp_reward * 0.5), 'skill_mastery', `Mastered skill: ${node.name}`);
      }
    }

    const newlyUnlockedNodes = this.refreshAvailableNodes(userId);
    const newlyUnlockedAchievements = this.evaluateAchievements(userId);
    this.persist();
    return { snapshot: this.getSnapshot(), newlyUnlockedNodes, newlyUnlockedAchievements };
  }

  resetSkillTrees(): DbSnapshot {
    const userId = this.getActiveUserId();
    const now = new Date().toISOString();
    for (const node of SEED_NODES) {
      const initialState = node.prerequisites.length === 0 ? 'Available' : 'Locked';
      this.run(
        `UPDATE user_skill_progress
         SET state = ?, attempts = 0, successful_sessions = 0, milestones_completed = 0,
             unlocked_at = ?, completed_at = NULL
         WHERE user_id = ? AND node_id = ?`,
        [initialState, initialState === 'Available' ? now : null, userId, node.id]
      );
    }
    this.persist();
    return this.getSnapshot();
  }

  saveWorkout(payload: {
    id?: string;
    name: string;
    category: string;
    description: string;
    estimatedDurationMin: number;
    exercises: Array<{
      exerciseId: string;
      sets: number;
      targetReps: number;
      holdSeconds: number;
      restSeconds: number;
      notes: string;
    }>;
  }): DbSnapshot {
    const userId = this.getActiveUserId();
    const now = new Date().toISOString();
    const workoutId = payload.id || `wk-${Date.now()}`;

    const existing = this.queryOne<{ id: string }>('SELECT id FROM workouts WHERE id = ?', [workoutId]);
    if (existing) {
      this.run(
        `UPDATE workouts SET name = ?, category = ?, description = ?, estimated_duration_min = ?, updated_at = ?
         WHERE id = ?`,
        [payload.name, payload.category, payload.description, payload.estimatedDurationMin, now, workoutId]
      );
      this.run('DELETE FROM workout_exercises WHERE workout_id = ?', [workoutId]);
    } else {
      this.run(
        `INSERT INTO workouts (id, user_id, name, category, description, estimated_duration_min, is_template, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)`,
        [workoutId, userId, payload.name, payload.category, payload.description, payload.estimatedDurationMin, now, now]
      );
    }

    payload.exercises.forEach((ex, index) => {
      this.run(
        `INSERT INTO workout_exercises (id, workout_id, exercise_id, order_index, sets, target_reps, hold_seconds, rest_seconds, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          `${workoutId}-item-${index}-${Date.now()}`,
          workoutId,
          ex.exerciseId,
          index,
          ex.sets,
          ex.targetReps,
          ex.holdSeconds,
          ex.restSeconds,
          ex.notes,
        ]
      );
    });

    this.persist();
    return this.getSnapshot();
  }

  duplicateWorkout(workoutId: string): DbSnapshot {
    const userId = this.getActiveUserId();
    const orig = this.queryOne<Record<string, unknown>>('SELECT * FROM workouts WHERE id = ?', [workoutId]);
    if (!orig) return this.getSnapshot();
    const now = new Date().toISOString();
    const newId = `wk-${Date.now()}`;
    this.run(
      `INSERT INTO workouts (id, user_id, name, category, description, estimated_duration_min, is_template, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)`,
      [
        newId,
        userId,
        `${orig.name} (Copy)`,
        String(orig.category),
        String(orig.description || ''),
        Number(orig.estimated_duration_min || 30),
        now,
        now,
      ]
    );
    const items = this.queryAll<Record<string, unknown>>(
      'SELECT * FROM workout_exercises WHERE workout_id = ? ORDER BY order_index ASC',
      [workoutId]
    );
    items.forEach((item, idx) => {
      this.run(
        `INSERT INTO workout_exercises (id, workout_id, exercise_id, order_index, sets, target_reps, hold_seconds, rest_seconds, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          `${newId}-item-${idx}`,
          newId,
          String(item.exercise_id),
          idx,
          Number(item.sets),
          Number(item.target_reps),
          Number(item.hold_seconds),
          Number(item.rest_seconds),
          String(item.notes || ''),
        ]
      );
    });
    this.persist();
    return this.getSnapshot();
  }

  deleteWorkout(workoutId: string): DbSnapshot {
    this.run('DELETE FROM workouts WHERE id = ?', [workoutId]);
    this.persist();
    return this.getSnapshot();
  }

  saveCompletedSession(payload: {
    id: string;
    workoutId: string | null;
    workoutName: string;
    category: string;
    status: 'in_progress' | 'completed' | 'abandoned';
    startedAt: string;
    endedAt: string | null;
    durationSeconds: number;
    totalSetsCompleted: number;
    totalRepsRecorded: number;
    xpEarned: number;
    notes: string;
    exercises: Array<{
      id: string;
      exerciseId: string;
      exerciseName: string;
      orderIndex: number;
      sets: Array<{
        id: string;
        setNumber: number;
        targetReps: number;
        actualReps: number;
        holdSeconds: number;
        completed: boolean;
        completedAt: string;
      }>;
    }>;
  }): { snapshot: DbSnapshot; newlyUnlockedNodes: string[]; newlyUnlockedAchievements: string[] } {
    const userId = this.getActiveUserId();
    const existing = this.queryOne<{ id: string; status: string }>(
      'SELECT id, status FROM training_sessions WHERE id = ?',
      [payload.id]
    );

    if (existing) {
      this.run(
        `UPDATE training_sessions SET
          status = ?, ended_at = ?, duration_seconds = ?,
          total_sets_completed = ?, total_reps_recorded = ?, xp_earned = ?, notes = ?
         WHERE id = ?`,
        [
          payload.status,
          payload.endedAt,
          payload.durationSeconds,
          payload.totalSetsCompleted,
          payload.totalRepsRecorded,
          payload.xpEarned,
          payload.notes,
          payload.id,
        ]
      );
      this.run('DELETE FROM session_exercises WHERE session_id = ?', [payload.id]);
    } else {
      this.run(
        `INSERT INTO training_sessions (
          id, user_id, workout_id, workout_name, category, status,
          started_at, ended_at, duration_seconds, total_sets_completed,
          total_reps_recorded, xp_earned, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          payload.id,
          userId,
          payload.workoutId,
          payload.workoutName,
          payload.category,
          payload.status,
          payload.startedAt,
          payload.endedAt,
          payload.durationSeconds,
          payload.totalSetsCompleted,
          payload.totalRepsRecorded,
          payload.xpEarned,
          payload.notes,
        ]
      );
    }

    for (const ex of payload.exercises) {
      this.run(
        `INSERT INTO session_exercises (id, session_id, exercise_id, exercise_name, order_index)
         VALUES (?, ?, ?, ?, ?)`,
        [ex.id, payload.id, ex.exerciseId, ex.exerciseName, ex.orderIndex]
      );
      for (const st of ex.sets) {
        this.run(
          `INSERT INTO session_sets (id, session_exercise_id, set_number, target_reps, actual_reps, hold_seconds, completed, completed_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [st.id, ex.id, st.setNumber, st.targetReps, st.actualReps, st.holdSeconds, st.completed ? 1 : 0, st.completedAt]
        );
      }
    }

    let newlyUnlockedNodes: string[] = [];
    let newlyUnlockedAchievements: string[] = [];

    if (payload.status === 'completed' && (!existing || existing.status !== 'completed')) {
      if (payload.xpEarned > 0 && payload.totalSetsCompleted > 0) {
        this.awardXp(userId, payload.xpEarned, 'workout', `Completed workout: ${payload.workoutName}`);
      }
      // Advance related available/in-progress skill nodes when sets were completed
      for (const ex of payload.exercises) {
        const completedSets = ex.sets.filter((s) => s.completed).length;
        if (completedSets <= 0) continue;
        const relatedNode = this.queryOne<{ id: string; name: string; required_sessions: number; xp_reward: number }>(
          'SELECT id, name, required_sessions, xp_reward FROM skill_nodes WHERE exercise_id = ?',
          [ex.exerciseId]
        );
        if (!relatedNode) continue;
        const prog = this.queryOne<{ state: string; successful_sessions: number }>(
          'SELECT state, successful_sessions FROM user_skill_progress WHERE user_id = ? AND node_id = ?',
          [userId, relatedNode.id]
        );
        if (!prog || prog.state === 'Locked') continue;
        const nextSessions = prog.successful_sessions + 1;
        const nextState =
          prog.state === 'Mastered'
            ? 'Mastered'
            : nextSessions >= relatedNode.required_sessions
              ? 'Completed'
              : 'In Progress';
        const now = new Date().toISOString();
        this.run(
          `UPDATE user_skill_progress
           SET attempts = attempts + 1,
               successful_sessions = ?,
               milestones_completed = milestones_completed + 1,
               state = ?,
               completed_at = COALESCE(completed_at, ?)
           WHERE user_id = ? AND node_id = ?`,
          [nextSessions, nextState, nextState === 'Completed' ? now : null, userId, relatedNode.id]
        );
        if (nextState === 'Completed' && prog.state !== 'Completed') {
          this.awardXp(userId, relatedNode.xp_reward, 'skill_node', `Completed skill: ${relatedNode.name}`);
        }
      }
      newlyUnlockedNodes = this.refreshAvailableNodes(userId);
      newlyUnlockedAchievements = this.evaluateAchievements(userId);
    }

    this.persist();
    return { snapshot: this.getSnapshot(), newlyUnlockedNodes, newlyUnlockedAchievements };
  }

  deleteSession(sessionId: string): DbSnapshot {
    this.run('DELETE FROM training_sessions WHERE id = ?', [sessionId]);
    this.persist();
    return this.getSnapshot();
  }

  saveFormReport(payload: {
    id: string;
    sessionId: string;
    workoutName: string;
    exercisesAnalysed: unknown[];
    totalRepsDetected: number;
    overallSummary: string;
  }): DbSnapshot {
    const userId = this.getActiveUserId();
    const now = new Date().toISOString();
    this.run(
      `INSERT INTO form_reports (id, user_id, session_id, workout_name, exercises_json, total_reps_detected, overall_summary, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        payload.id,
        userId,
        payload.sessionId,
        payload.workoutName,
        JSON.stringify(payload.exercisesAnalysed),
        payload.totalRepsDetected,
        payload.overallSummary,
        now,
      ]
    );
    this.evaluateAchievements(userId);
    this.persist();
    return this.getSnapshot();
  }

  exportJson(): string {
    const snapshot = this.getSnapshot();
    return JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), data: snapshot }, null, 2);
  }

  createBackupFile(destPath: string): void {
    this.persist();
    fs.copyFileSync(this.dbPath, destPath);
  }

  async restoreBackupFile(srcPath: string): Promise<DbSnapshot> {
    const SQL = await initSqlJs({ locateFile: () => this.wasmPath });
    const buf = fs.readFileSync(srcPath);
    const testDb = new SQL.Database(buf);
    // Basic validation
    const check = testDb.exec("SELECT name FROM sqlite_master WHERE type='table' AND name='users'");
    if (!check.length || !check[0].values.length) {
      testDb.close();
      throw new Error('Selected file is not a valid AWAKEN PC database backup.');
    }
    this.db.close();
    this.db = testDb;
    this.db.run('PRAGMA foreign_keys = ON;');
    this.runMigrations();
    this.persist();
    return this.getSnapshot();
  }

  importJson(rawJson: string): DbSnapshot {
    const parsed = JSON.parse(rawJson);
    const data = parsed.data ?? parsed;
    if (!data || !data.user) {
      throw new Error('Invalid AWAKEN export file.');
    }
    const userId = this.getActiveUserId();
    const u = data.user;
    const now = new Date().toISOString();

    this.run(
      `UPDATE users SET
        display_name = ?, avatar_id = ?, profile_theme = ?, experience_level = ?,
        training_goals_json = ?, preferred_days_json = ?, available_equipment_json = ?,
        preferred_duration_min = ?, assessment_json = ?, xp = ?, current_rank = ?,
        onboarding_completed = ?, updated_at = ?
       WHERE id = ?`,
      [
        String(u.displayName ?? 'Athlete'),
        String(u.avatarId ?? 'crest-1'),
        String(u.profileTheme ?? 'obsidian'),
        String(u.experienceLevel ?? 'Beginner'),
        JSON.stringify(u.trainingGoals ?? []),
        JSON.stringify(u.preferredDays ?? []),
        JSON.stringify(u.availableEquipment ?? []),
        Number(u.preferredDurationMin ?? 30),
        JSON.stringify(u.assessmentData ?? {}),
        Number(u.xp ?? 0),
        String(u.currentRank ?? 'Initiate'),
        u.onboardingCompleted ? 1 : 0,
        now,
        userId,
      ]
    );

    if (Array.isArray(data.skillNodes)) {
      for (const n of data.skillNodes) {
        this.run(
          `UPDATE user_skill_progress SET state = ?, attempts = ?, successful_sessions = ?,
           milestones_completed = ?, personal_notes = ?, unlocked_at = ?, completed_at = ?
           WHERE user_id = ? AND node_id = ?`,
          [
            String(n.state ?? 'Locked'),
            Number(n.attempts ?? 0),
            Number(n.successfulSessions ?? 0),
            Number(n.milestonesCompleted ?? 0),
            String(n.personalNotes ?? ''),
            n.unlockedAt ?? null,
            n.completedAt ?? null,
            userId,
            String(n.id),
          ]
        );
      }
    }

    this.persist();
    return this.getSnapshot();
  }

  resetAllData(): DbSnapshot {
    const userId = this.getActiveUserId();
    const now = new Date().toISOString();
    this.run('DELETE FROM training_sessions WHERE user_id = ?', [userId]);
    this.run('DELETE FROM xp_transactions WHERE user_id = ?', [userId]);
    this.run('DELETE FROM user_achievements WHERE user_id = ?', [userId]);
    this.run('DELETE FROM explored_trees WHERE user_id = ?', [userId]);
    this.run('DELETE FROM form_reports WHERE user_id = ?', [userId]);
    this.run('DELETE FROM workouts WHERE user_id = ? AND is_template = 0', [userId]);
    this.run(
      `UPDATE users SET xp = 0, current_rank = 'Initiate', onboarding_completed = 0, updated_at = ? WHERE id = ?`,
      [now, userId]
    );
    this.resetSkillTrees();
    this.persist();
    return this.getSnapshot();
  }
}
