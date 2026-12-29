import { contextBridge, ipcRenderer } from 'electron';

export const awakenApi = {
  getSnapshot: () => ipcRenderer.invoke('db:getSnapshot'),
  completeOnboarding: (payload: unknown) => ipcRenderer.invoke('db:completeOnboarding', payload),
  updateProfile: (payload: unknown) => ipcRenderer.invoke('db:updateProfile', payload),
  updateSettings: (payload: unknown) => ipcRenderer.invoke('db:updateSettings', payload),
  toggleExerciseFavorite: (exerciseId: string) =>
    ipcRenderer.invoke('db:toggleExerciseFavorite', exerciseId),
  markExerciseViewed: (exerciseId: string) =>
    ipcRenderer.invoke('db:markExerciseViewed', exerciseId),
  markTreeExplored: (treeId: string) => ipcRenderer.invoke('db:markTreeExplored', treeId),
  updateNodeProgress: (payload: unknown) => ipcRenderer.invoke('db:updateNodeProgress', payload),
  resetSkillTrees: () => ipcRenderer.invoke('db:resetSkillTrees'),
  saveWorkout: (payload: unknown) => ipcRenderer.invoke('db:saveWorkout', payload),
  duplicateWorkout: (workoutId: string) => ipcRenderer.invoke('db:duplicateWorkout', workoutId),
  deleteWorkout: (workoutId: string) => ipcRenderer.invoke('db:deleteWorkout', workoutId),
  saveCompletedSession: (payload: unknown) => ipcRenderer.invoke('db:saveCompletedSession', payload),
  deleteSession: (sessionId: string) => ipcRenderer.invoke('db:deleteSession', sessionId),
  saveFormReport: (payload: unknown) => ipcRenderer.invoke('db:saveFormReport', payload),
  exportData: () => ipcRenderer.invoke('app:exportData'),
  importData: () => ipcRenderer.invoke('app:importData'),
  createBackup: () => ipcRenderer.invoke('app:createBackup'),
  restoreBackup: () => ipcRenderer.invoke('app:restoreBackup'),
  resetAllData: () => ipcRenderer.invoke('db:resetAllData'),
  getAppInfo: () => ipcRenderer.invoke('app:getInfo'),
  setCameraPermissionAllowed: (allowed: boolean) =>
    ipcRenderer.invoke('vision:setCameraPermission', allowed),
};

contextBridge.exposeInMainWorld('awaken', awakenApi);
