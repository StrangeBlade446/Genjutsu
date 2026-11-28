# Genjutsu V2 — Setup & Local Runtime Guide

## Prerequisites

- **OS:** Windows 10 / Windows 11 (supports DPAPI `CryptProtectData` & Windows Security Event Log inspection)
- **Python:** 3.11+ (`fastapi`, `uvicorn`, `pydantic`, `psutil`, `torch`, `transformers`, `faster-whisper`, `av`, `opencv-python-headless`, `mss`, `SoundCard`, `pytest`, `ruff`)
- **Node.js:** 20+ (`frontend/package.json`: React `18.3.1`, Vite `6.0.6`, Electron `45.3.2`, Vitest `2.1.8`)

## Installation

```powershell
# 1. Install Python backend dependencies
pip install -r requirements.txt

# 2. Install Frontend & Electron dependencies
cd frontend
npm install
npm run build
cd ..
```

## Running the Application

### Option A: Integrated FastAPI + Built React UI (`launch.py`)
```powershell
python launch.py
```
Starts `uvicorn backend.app:create_app --factory` on `http://127.0.0.1:8765` and serves `frontend/dist`.

### Option B: Windows Electron Desktop Shell
```powershell
cd frontend
npm run electron:dev
```
`frontend/electron/main.cjs` automatically checks `127.0.0.1:8765/api/health`, starts the Python FastAPI server in headless desktop mode if not already running, loads the GUI, and cleans up spawned backend child processes on quit.

## Running Automated Tests & Linters

```powershell
# Backend lint + tests
python -m ruff check backend
python -m pytest -v

# Frontend tests, TypeScript check & production build
cd frontend
npm run test
npx tsc --noEmit
npm run build
```
