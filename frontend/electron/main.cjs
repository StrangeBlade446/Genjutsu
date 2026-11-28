const { app, BrowserWindow } = require("electron");
const { spawn } = require("child_process");
const http = require("http");
const path = require("path");

const BACKEND_HOST = "127.0.0.1";
const BACKEND_PORT = 8765;
const BACKEND_URL = `http://${BACKEND_HOST}:${BACKEND_PORT}`;

let backendProc = null;

function checkHealth() {
  return new Promise((resolve) => {
    const req = http.get(`${BACKEND_URL}/api/health`, (res) => {
      resolve(res.statusCode === 200);
      res.resume();
    });
    req.on("error", () => resolve(false));
    req.setTimeout(1200, () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function ensureBackendRunning() {
  if (await checkHealth()) {
    return true;
  }
  const repoRoot = path.resolve(__dirname, "../..");
  const pythonCmd = process.env.GENJUTSU_PYTHON || "python";
  backendProc = spawn(
    pythonCmd,
    [
      "-m",
      "uvicorn",
      "backend.app:create_app",
      "--factory",
      "--host",
      BACKEND_HOST,
      "--port",
      String(BACKEND_PORT),
    ],
    {
      cwd: repoRoot,
      stdio: "ignore",
      windowsHide: true,
    }
  );
  backendProc.on("exit", () => {
    backendProc = null;
  });

  for (let i = 0; i < 30; i += 1) {
    if (await checkHealth()) {
      return true;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

async function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    backgroundColor: "#F8F9FA",
    title: "GENJUTSU — Human Trust Firewall",
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    await win.loadURL(devUrl);
    return;
  }

  const ready = await ensureBackendRunning();
  if (ready) {
    await win.loadURL(BACKEND_URL);
  } else {
    await win.loadFile(path.join(__dirname, "../dist/index.html"));
  }
}

app.whenReady().then(() => {
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("before-quit", () => {
  if (backendProc) {
    try {
      backendProc.kill();
    } catch {
      // ignore
    }
    backendProc = null;
  }
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
