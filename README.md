# AWAKEN PC

**Build Strength. Master Movement. Awaken Your Potential.**

AWAKEN PC is a standalone, offline-first Windows desktop calisthenics training application built with Electron, React, TypeScript, Tailwind CSS, SQLite (`sql.js`), Recharts, and MediaPipe Pose Landmarker (**AWAKEN VISION**).

## Download for Windows (64-bit)
- **Windows Installer**: [Download AWAKEN-PC-Setup.exe](https://github.com/nkundabegaloic30-prog/AWAKEN-PC/releases/latest/download/AWAKEN-PC-Setup.exe)
- **Portable Executable**: [Download AWAKEN-PC-Portable.exe](https://github.com/nkundabegaloic30-prog/AWAKEN-PC/releases/latest/download/AWAKEN-PC-Portable.exe)
- **All Releases**: [GitHub Releases](https://github.com/nkundabegaloic30-prog/AWAKEN-PC/releases)

## Features
- **Four Interactive Skill Trees**: Push, Pull, Core, and Legs with prerequisite unlocking, pan/zoom canvas, attempt logging, session tracking, and mastery progression.
- **Exercise Library**: Curated calisthenics database with custom SVG movement illustrations, technique cues, common mistakes, variations, safety guidance, and favorites.
- **Workout Builder & Live Training Session**: Customizable templates, set/rep/hold configuration, rest timer with audio chimes, interrupted-session recovery, and XP rewards.
- **AWAKEN VISION (Local AI Camera Coach)**: Real-time webcam pose skeleton overlay, exercise-specific posture checks, repetition/hold tracking, and post-workout form reports — processed 100% locally in memory with no video uploads or recordings.
- **Analytics, Achievements, History & Backups**: Persistent SQLite database with JSON export/import and `.db` backup/restore.

## Development

```bash
npm install
npm run test
npm run build
npm start
```

## Building the Windows Installer

```bash
npm run dist:win
```

Outputs are generated in `release/`:
- `AWAKEN-PC-Setup.exe` (NSIS Windows x64 Installer)
- `AWAKEN-PC-Portable.exe` (Portable Windows x64 executable)
