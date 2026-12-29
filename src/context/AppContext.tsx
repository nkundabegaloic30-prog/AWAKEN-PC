import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AppDataSnapshot, Workout } from '../types';

export type PageId =
  | 'overview'
  | 'skill-trees'
  | 'exercise-library'
  | 'workout-builder'
  | 'training-session'
  | 'progress'
  | 'achievements'
  | 'history'
  | 'profile'
  | 'settings';

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  createdAt: string;
  read: boolean;
}

interface AwakenBridge {
  getSnapshot: () => Promise<AppDataSnapshot>;
  completeOnboarding: (payload: unknown) => Promise<AppDataSnapshot>;
  updateProfile: (payload: unknown) => Promise<AppDataSnapshot>;
  updateSettings: (payload: unknown) => Promise<AppDataSnapshot>;
  toggleExerciseFavorite: (exerciseId: string) => Promise<AppDataSnapshot>;
  markExerciseViewed: (exerciseId: string) => Promise<AppDataSnapshot>;
  markTreeExplored: (treeId: string) => Promise<AppDataSnapshot>;
  updateNodeProgress: (payload: unknown) => Promise<{
    snapshot: AppDataSnapshot;
    newlyUnlockedNodes: string[];
    newlyUnlockedAchievements: string[];
  }>;
  resetSkillTrees: () => Promise<AppDataSnapshot>;
  saveWorkout: (payload: unknown) => Promise<AppDataSnapshot>;
  duplicateWorkout: (workoutId: string) => Promise<AppDataSnapshot>;
  deleteWorkout: (workoutId: string) => Promise<AppDataSnapshot>;
  saveCompletedSession: (payload: unknown) => Promise<{
    snapshot: AppDataSnapshot;
    newlyUnlockedNodes: string[];
    newlyUnlockedAchievements: string[];
  }>;
  deleteSession: (sessionId: string) => Promise<AppDataSnapshot>;
  saveFormReport: (payload: unknown) => Promise<AppDataSnapshot>;
  exportData: () => Promise<{ canceled: boolean; filePath?: string }>;
  importData: () => Promise<{ canceled: boolean; snapshot?: AppDataSnapshot }>;
  createBackup: () => Promise<{ canceled: boolean; filePath?: string }>;
  restoreBackup: () => Promise<{ canceled: boolean; snapshot?: AppDataSnapshot }>;
  resetAllData: () => Promise<AppDataSnapshot>;
  getAppInfo: () => Promise<{ version: string; platform: string; arch: string; userDataPath: string }>;
  setCameraPermissionAllowed: (allowed: boolean) => Promise<boolean>;
}

declare global {
  interface Window {
    awaken?: AwakenBridge;
  }
}

interface AppContextValue {
  data: AppDataSnapshot | null;
  loading: boolean;
  error: string | null;
  activePage: PageId;
  setActivePage: (page: PageId) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (v: boolean) => void;
  globalSearch: string;
  setGlobalSearch: (s: string) => void;
  notifications: AppNotification[];
  pushNotification: (title: string, message: string, type?: AppNotification['type']) => void;
  markAllNotificationsRead: () => void;
  activeWorkoutToStart: Workout | null;
  startWorkout: (workout: Workout) => void;
  clearActiveWorkoutToStart: () => void;
  refreshSnapshot: () => Promise<void>;
  setData: React.Dispatch<React.SetStateAction<AppDataSnapshot | null>>;
  bridge: AwakenBridge;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<AppDataSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activePage, setActivePage] = useState<PageId>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [activeWorkoutToStart, setActiveWorkoutToStart] = useState<Workout | null>(null);

  const bridge = window.awaken as AwakenBridge;

  const pushNotification = useCallback(
    (title: string, message: string, type: AppNotification['type'] = 'info') => {
      setNotifications((prev) => [
        {
          id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title,
          message,
          type,
          createdAt: new Date().toISOString(),
          read: false,
        },
        ...prev.slice(0, 19),
      ]);
    },
    []
  );

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const refreshSnapshot = useCallback(async () => {
    try {
      if (!bridge) {
        throw new Error('Electron IPC bridge is unavailable. Please run AWAKEN PC via Electron.');
      }
      const snap = await bridge.getSnapshot();
      setData(snap);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load application data');
    } finally {
      setLoading(false);
    }
  }, [bridge]);

  useEffect(() => {
    void refreshSnapshot();
  }, [refreshSnapshot]);

  // Apply theme, accent color, scaling, and animation preferences
  useEffect(() => {
    if (!data?.settings) return;
    const root = document.documentElement;
    if (data.settings.themeMode === 'light') {
      root.classList.add('light');
      root.classList.remove('dark');
    } else {
      root.classList.add('dark');
      root.classList.remove('light');
    }
    root.style.setProperty('--accent-primary', data.settings.accentColor || '#B7F34A');
    root.style.fontSize = `${Math.round((data.settings.uiScale || 1) * 16)}px`;
    if (!data.settings.animationsEnabled) {
      root.classList.add('no-animations');
    } else {
      root.classList.remove('no-animations');
    }
  }, [data?.settings]);

  const startWorkout = useCallback((workout: Workout) => {
    setActiveWorkoutToStart(workout);
    setActivePage('training-session');
  }, []);

  const clearActiveWorkoutToStart = useCallback(() => {
    setActiveWorkoutToStart(null);
  }, []);

  return (
    <AppContext.Provider
      value={{
        data,
        loading,
        error,
        activePage,
        setActivePage,
        sidebarCollapsed,
        setSidebarCollapsed,
        globalSearch,
        setGlobalSearch,
        notifications,
        pushNotification,
        markAllNotificationsRead,
        activeWorkoutToStart,
        startWorkout,
        clearActiveWorkoutToStart,
        refreshSnapshot,
        setData,
        bridge,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
