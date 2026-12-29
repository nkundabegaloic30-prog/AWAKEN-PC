import { app, BrowserWindow, dialog, ipcMain, session } from 'electron';
import fs from 'fs';
import path from 'path';
import { AwakenDatabase } from './database';

let mainWindow: BrowserWindow | null = null;
let db: AwakenDatabase;
let cameraPermissionGranted = false;

function resolveSqlWasmPath(): string {
  const devPath = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
  if (fs.existsSync(devPath)) return devPath;
  const asarUnpacked = path.join(process.resourcesPath, 'app.asar.unpacked', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
  if (fs.existsSync(asarUnpacked)) return asarUnpacked;
  return path.join(process.resourcesPath, 'app', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
}

function createWindow(): void {
  const iconPath = app.isPackaged
    ? path.join(process.resourcesPath, 'icon.png')
    : path.join(__dirname, '..', 'build', 'icon.png');

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 720,
    backgroundColor: '#090B0F',
    title: 'AWAKEN PC',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    void mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    void mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function setupPermissions(): void {
  session.defaultSession.setPermissionCheckHandler((_webContents, permission) => {
    if (permission === 'media') {
      return cameraPermissionGranted;
    }
    return false;
  });

  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback, details) => {
    if (permission === 'media') {
      const mediaTypes = (details as { mediaTypes?: string[] }).mediaTypes ?? [];
      // Never allow microphone access from AWAKEN VISION; video only when explicitly enabled
      const asksAudio = mediaTypes.includes('audio');
      callback(cameraPermissionGranted && !asksAudio);
      return;
    }
    callback(false);
  });
}

function registerIpcHandlers(): void {
  ipcMain.handle('db:getSnapshot', () => db.getSnapshot());
  ipcMain.handle('db:completeOnboarding', (_e, payload) => db.completeOnboarding(payload));
  ipcMain.handle('db:updateProfile', (_e, payload) => db.updateProfile(payload));
  ipcMain.handle('db:updateSettings', (_e, payload) => {
    const snap = db.updateSettings(payload);
    if (app.isPackaged) {
      app.setLoginItemSettings({ openAtLogin: Boolean(payload.launchAtStartup) });
    }
    return snap;
  });
  ipcMain.handle('db:toggleExerciseFavorite', (_e, exerciseId: string) =>
    db.toggleExerciseFavorite(exerciseId)
  );
  ipcMain.handle('db:markExerciseViewed', (_e, exerciseId: string) =>
    db.markExerciseViewed(exerciseId)
  );
  ipcMain.handle('db:markTreeExplored', (_e, treeId: string) => db.markTreeExplored(treeId));
  ipcMain.handle('db:updateNodeProgress', (_e, payload) => db.updateNodeProgress(payload));
  ipcMain.handle('db:resetSkillTrees', () => db.resetSkillTrees());
  ipcMain.handle('db:saveWorkout', (_e, payload) => db.saveWorkout(payload));
  ipcMain.handle('db:duplicateWorkout', (_e, workoutId: string) => db.duplicateWorkout(workoutId));
  ipcMain.handle('db:deleteWorkout', (_e, workoutId: string) => db.deleteWorkout(workoutId));
  ipcMain.handle('db:saveCompletedSession', (_e, payload) => db.saveCompletedSession(payload));
  ipcMain.handle('db:deleteSession', (_e, sessionId: string) => db.deleteSession(sessionId));
  ipcMain.handle('db:saveFormReport', (_e, payload) => db.saveFormReport(payload));
  ipcMain.handle('db:resetAllData', () => db.resetAllData());

  ipcMain.handle('vision:setCameraPermission', (_e, allowed: boolean) => {
    cameraPermissionGranted = Boolean(allowed);
    return cameraPermissionGranted;
  });

  ipcMain.handle('app:getInfo', () => ({
    version: app.getVersion(),
    platform: process.platform,
    arch: process.arch,
    userDataPath: app.getPath('userData'),
  }));

  ipcMain.handle('app:exportData', async () => {
    if (!mainWindow) return { canceled: true };
    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: 'Export AWAKEN Training Data',
      defaultPath: `awaken-export-${new Date().toISOString().slice(0, 10)}.json`,
      filters: [{ name: 'JSON Files', extensions: ['json'] }],
    });
    if (canceled || !filePath) return { canceled: true };
    fs.writeFileSync(filePath, db.exportJson(), 'utf-8');
    return { canceled: false, filePath };
  });

  ipcMain.handle('app:importData', async () => {
    if (!mainWindow) return { canceled: true };
    const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
      title: 'Import AWAKEN Training Data',
      filters: [{ name: 'JSON Files', extensions: ['json'] }],
      properties: ['openFile'],
    });
    if (canceled || !filePaths[0]) return { canceled: true };
    const raw = fs.readFileSync(filePaths[0], 'utf-8');
    const snapshot = db.importJson(raw);
    return { canceled: false, snapshot };
  });

  ipcMain.handle('app:createBackup', async () => {
    if (!mainWindow) return { canceled: true };
    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: 'Create AWAKEN SQLite Backup',
      defaultPath: `awaken-backup-${new Date().toISOString().slice(0, 10)}.db`,
      filters: [{ name: 'SQLite Database', extensions: ['db'] }],
    });
    if (canceled || !filePath) return { canceled: true };
    db.createBackupFile(filePath);
    return { canceled: false, filePath };
  });

  ipcMain.handle('app:restoreBackup', async () => {
    if (!mainWindow) return { canceled: true };
    const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
      title: 'Restore AWAKEN SQLite Backup',
      filters: [{ name: 'SQLite Database', extensions: ['db'] }],
      properties: ['openFile'],
    });
    if (canceled || !filePaths[0]) return { canceled: true };
    const snapshot = await db.restoreBackupFile(filePaths[0]);
    return { canceled: false, snapshot };
  });
}

app.whenReady().then(async () => {
  db = new AwakenDatabase(app.getPath('userData'), resolveSqlWasmPath());
  await db.init();
  setupPermissions();
  registerIpcHandlers();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
