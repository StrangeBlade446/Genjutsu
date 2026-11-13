import React, { useState, useEffect } from "react";
import {
  Settings,
  Lock,
  Cpu,
  Trash2,
  Clock,
  HardDrive,
  CheckCircle,
  EyeOff,
  Shield,
  Volume2,
  VolumeX,
  Gauge,
  RefreshCw,
  FolderLock,
  Layers,
  Sparkles,
  Info,
} from "lucide-react";
import {
  SystemStatus,
  ModelCard,
  SettingsData,
  fetchSettings,
  updateSettings,
  clearTemp,
  clearEvents,
  fetchModels,
  loadModel,
} from "../services/api";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card, CardHeader, CardTitle, CardDescription } from "../components/ui/Card";
import { Switch } from "../components/ui/Switch";
import { Dialog } from "../components/ui/Dialog";

interface SettingsPageProps {
  status: SystemStatus | null;
  onRefresh: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  status,
  onRefresh,
}) => {
  const [activeTab, setActiveTab] = useState<"privacy" | "preferences" | "models">("privacy");
  const [settings, setSettings] = useState<SettingsData | null>(null);
  const [models, setModels] = useState<ModelCard[]>([]);
  const [secondsRemaining, setSecondsRemaining] = useState(900);
  const [isPurgingTemp, setIsPurgingTemp] = useState(false);
  const [isPurgingEvents, setIsPurgingEvents] = useState(false);
  const [loadingModelId, setLoadingModelId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // 15-minute countdown sweep simulation
  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsRemaining((prev) => (prev > 0 ? prev - 1 : 900));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Fetch initial settings & models
  useEffect(() => {
    fetchSettings()
      .then(setSettings)
      .catch(() => {});
    fetchModels()
      .then(setModels)
      .catch(() => {});
  }, []);

  const handleUpdateSetting = async (key: keyof SettingsData, value: boolean) => {
    try {
      const updated = await updateSettings({ [key]: value });
      setSettings(updated);
      onRefresh();
    } catch (e) {
      console.error(e);
    }
  };

  const handleClearTemp = async () => {
    setIsPurgingTemp(true);
    try {
      await clearTemp();
      setSecondsRemaining(900);
      setFeedback("Ephemeral diagnostic files purged from disk.");
      onRefresh();
      setTimeout(() => setFeedback(null), 4000);
    } catch (e: any) {
      setFeedback(e.message || "Failed to purge temp cache");
    } finally {
      setIsPurgingTemp(false);
    }
  };

  const handleClearEvents = async () => {
    setIsPurgingEvents(true);
    try {
      await clearEvents();
      setFeedback("Historical events cleared from local SQLite database.");
      onRefresh();
      setTimeout(() => setFeedback(null), 4000);
    } catch (e: any) {
      setFeedback(e.message || "Failed to clear events");
    } finally {
      setIsPurgingEvents(false);
    }
  };

  const handleReloadModel = async (id: string) => {
    setLoadingModelId(id);
    try {
      await loadModel(id);
      setFeedback(`Model '${id}' loaded and verified in memory.`);
      onRefresh();
      const updated = await fetchModels();
      setModels(updated);
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      setFeedback(err.message || "Failed to reload model");
    } finally {
      setLoadingModelId(null);
    }
  };

  const minutes = Math.floor(secondsRemaining / 60);
  const seconds = secondsRemaining % 60;
  const progressPercent = ((900 - secondsRemaining) / 900) * 100;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-panel p-5 lg:p-6 rounded-2xl border border-white/10 relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-mono uppercase tracking-widest text-cyan-400 flex items-center gap-1.5 mb-1">
              <Settings className="w-3.5 h-3.5" />
              Configuration & Zero-Egress Governance
            </span>
            <h1 className="text-2xl font-bold font-sans tracking-tight text-white">
              System Settings & Privacy Vault
            </h1>
            <p className="text-xs font-sans text-slate-400 mt-1 max-w-2xl leading-relaxed">
              Manage data retention windows, audio notification alerts, on-device neural model runtimes,
              and hardware performance preferences.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Badge variant="safe" size="md" dot>
              Zero Cloud Telemetry
            </Badge>
          </div>
        </div>

        {/* Tab selection */}
        <div className="flex items-center gap-2 mt-5 pt-4 border-t border-white/10 text-xs font-sans">
          <button
            onClick={() => setActiveTab("privacy")}
            className={`px-3.5 py-1.5 rounded-lg font-medium transition-colors ${
              activeTab === "privacy"
                ? "bg-cyan-500/15 text-cyan-300 border border-cyan-500/35"
                : "text-slate-400 hover:text-white hover:bg-white/5"
            }`}
          >
            Ephemeral Data Vault
          </button>
          <button
            onClick={() => setActiveTab("preferences")}
            className={`px-3.5 py-1.5 rounded-lg font-medium transition-colors ${
              activeTab === "preferences"
                ? "bg-cyan-500/15 text-cyan-300 border border-cyan-500/35"
                : "text-slate-400 hover:text-white hover:bg-white/5"
            }`}
          >
            Alerts & Detection Preferences
          </button>
          <button
            onClick={() => setActiveTab("models")}
            className={`px-3.5 py-1.5 rounded-lg font-medium transition-colors ${
              activeTab === "models"
                ? "bg-cyan-500/15 text-cyan-300 border border-cyan-500/35"
                : "text-slate-400 hover:text-white hover:bg-white/5"
            }`}
          >
            Neural Cores Runtime
          </button>
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-cyan-950/40 border border-cyan-500/40 text-xs font-mono text-cyan-200 flex items-center justify-between">
          <span>{feedback}</span>
          <button
            onClick={() => setFeedback(null)}
            className="text-cyan-400 font-bold ml-2 hover:underline"
          >
            ✕
          </button>
        </div>
      )}

      {/* Tab 1: Ephemeral Privacy Vault */}
      {activeTab === "privacy" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* 15-Minute Countdown Timer */}
            <Card className="md:col-span-2 space-y-4">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-cyan-400" />
                  <CardTitle>15-Minute Rolling Retention Window</CardTitle>
                </div>
                <span className="text-xs font-mono text-cyan-400 font-semibold">
                  {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")} Next Sweep
                </span>
              </CardHeader>

              <div className="space-y-2">
                <div className="w-full bg-slate-950 rounded-full h-2.5 overflow-hidden border border-white/10">
                  <div
                    className="bg-cyan-500 h-full transition-all duration-1000 shadow-sm"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                  <span>Artifact Ingestion (T+0s)</span>
                  <span>Automated Eviction (T+900s)</span>
                </div>
              </div>

              <p className="text-xs font-sans text-slate-300 leading-relaxed pt-1">
                The retention janitor scans the ephemeral cache every 60 seconds. Frame crops, audio waveforms,
                and transcription tensors older than 900 seconds are securely deleted. On application launch,
                an automated sweep flushes any orphaned files from prior abnormal terminations.
              </p>
            </Card>

            {/* Retention Directory & Nuclear Actions */}
            <Card className="flex flex-col justify-between space-y-4">
              <div>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <FolderLock className="w-4 h-4 text-rose-400" />
                    <CardTitle>Manual Purge Controls</CardTitle>
                  </div>
                </CardHeader>

                <div className="text-xs font-mono text-slate-400 space-y-1 mt-1">
                  <div className="text-[10px] uppercase text-slate-500">
                    Ephemeral Temp Directory:
                  </div>
                  <div className="text-slate-300 text-[10px] break-all bg-slate-950 p-2.5 rounded-lg border border-white/5">
                    {status?.privacy?.temp_dir || "Local App Temp Safe"}
                  </div>
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <Button
                  variant="danger"
                  size="sm"
                  className="w-full"
                  isLoading={isPurgingTemp}
                  onClick={handleClearTemp}
                  leftIcon={<Trash2 className="w-3.5 h-3.5 text-rose-400" />}
                >
                  Purge Temporary Diagnostics
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  isLoading={isPurgingEvents}
                  onClick={handleClearEvents}
                >
                  Clear SQLite Event History
                </Button>
              </div>
            </Card>
          </div>

          {/* 4 Core Privacy Guarantees */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="p-4 space-y-2">
              <div className="w-8 h-8 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
                <EyeOff className="w-4 h-4" />
              </div>
              <h4 className="text-xs font-bold font-mono uppercase text-white">
                No Camera/Mic Hijack
              </h4>
              <p className="text-[11px] font-sans text-slate-400 leading-relaxed">
                Captures screen pixels and system audio loopback only with explicit consent. Never opens the webcam or hardware microphone.
              </p>
            </Card>

            <Card className="p-4 space-y-2">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <HardDrive className="w-4 h-4" />
              </div>
              <h4 className="text-xs font-bold font-mono uppercase text-white">
                Zero Raw Media Stored
              </h4>
              <p className="text-[11px] font-sans text-slate-400 leading-relaxed">
                Alerts store mathematical confidence scores and extracted keyword explanations. Raw media bits are never written to audit logs.
              </p>
            </Card>

            <Card className="p-4 space-y-2">
              <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
                <Clock className="w-4 h-4" />
              </div>
              <h4 className="text-xs font-bold font-mono uppercase text-white">
                Strict 900s Expiration
              </h4>
              <p className="text-[11px] font-sans text-slate-400 leading-relaxed">
                In-memory and cached tensors expire after 15 minutes. Background janitors enforce continuous unlink cycles.
              </p>
            </Card>

            <Card className="p-4 space-y-2">
              <div className="w-8 h-8 rounded-lg bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400">
                <Shield className="w-4 h-4" />
              </div>
              <h4 className="text-xs font-bold font-mono uppercase text-white">
                Offline Air-Gap Ready
              </h4>
              <p className="text-[11px] font-sans text-slate-400 leading-relaxed">
                All ONNX and PyTorch neural models execute on localhost CPU/GPU. The system operates fully even without an internet connection.
              </p>
            </Card>
          </div>
        </div>
      )}

      {/* Tab 2: Alerts & Detection Preferences */}
      {activeTab === "preferences" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card className="space-y-4">
            <CardHeader>
              <div>
                <CardTitle>Detection & Privacy Preferences</CardTitle>
                <CardDescription>
                  Configure how Trustwire handles live speech transcription and resource usage.
                </CardDescription>
              </div>
            </CardHeader>

            <div className="space-y-4 divide-y divide-white/5 pt-1">
              <div className="pt-2">
                <Switch
                  checked={Boolean(settings?.transcript_preview)}
                  onChange={(checked) =>
                    handleUpdateSetting("transcript_preview", checked)
                  }
                  label="Display Live Speech Transcripts in HUD"
                  description="When disabled, speech is transcribed in memory for risk scanning and immediately discarded without showing text in the UI."
                />
              </div>

              <div className="pt-4">
                <Switch
                  checked={Boolean(settings?.low_resource_mode)}
                  onChange={(checked) =>
                    handleUpdateSetting("low_resource_mode", checked)
                  }
                  label="Low Resource Mode"
                  description="Throttles optical frame sampling intervals to reduce CPU load and extend battery life on portable systems."
                />
              </div>
            </div>
          </Card>

          <Card className="space-y-4">
            <CardHeader>
              <div>
                <CardTitle>Alert Notification Preferences</CardTitle>
                <CardDescription>
                  Configure audio chimes and system alert handling.
                </CardDescription>
              </div>
            </CardHeader>

            <div className="space-y-4 divide-y divide-white/5 pt-1">
              <div className="pt-2">
                <Switch
                  checked={!Boolean(settings?.mute)}
                  onChange={(checked) => handleUpdateSetting("mute", !checked)}
                  label="Audio Alert Chime"
                  description="Plays a subtle synthesized audio tone when critical or caution-level security disparities are detected."
                />
              </div>

              <div className="pt-4">
                <Switch
                  checked={Boolean(settings?.sound_enabled ?? true)}
                  onChange={(checked) =>
                    handleUpdateSetting("sound_enabled", checked)
                  }
                  label="Toast Sound Notifications"
                  description="Enables browser Web Audio API synthesized chimes on toast notifications."
                />
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Tab 3: Neural Cores Runtime */}
      {activeTab === "models" && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>
                  <Cpu className="w-4 h-4 text-cyan-400" />
                  Neural Inference Engines & Hardware Cores
                </CardTitle>
                <CardDescription>
                  Quantized ONNX and PyTorch architectures running locally via CPU SIMD/AVX2 acceleration.
                </CardDescription>
              </div>
              <div className="flex items-center gap-3 text-xs font-mono">
                <span className="text-slate-400">DEVICE:</span>
                <Badge variant="info" size="sm">
                  {status?.resources?.device || "CPU AVX2"}
                </Badge>
              </div>
            </CardHeader>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
              {models.length === 0 ? (
                <div className="col-span-2 py-8 text-center text-xs font-mono text-slate-500">
                  Scanning local model registry...
                </div>
              ) : (
                models.map((m) => {
                  const isReloading = loadingModelId === m.id;
                  return (
                    <div
                      key={m.id}
                      className="p-4 rounded-xl bg-slate-950/60 border border-white/10 flex flex-col justify-between space-y-3"
                    >
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 uppercase">
                            {m.modality}
                          </span>
                          <span className="text-[10px] font-mono text-emerald-400 flex items-center gap-1">
                            <CheckCircle className="w-3 h-3" /> READY
                          </span>
                        </div>

                        <h4 className="text-sm font-semibold text-white font-sans">
                          {m.name}
                        </h4>
                        <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                          Engine: {m.framework} • {m.size_mb} MB
                        </div>

                        {m.description && (
                          <p className="text-xs text-slate-300 font-sans mt-2 leading-relaxed">
                            {m.description}
                          </p>
                        )}
                      </div>

                      <div className="pt-2 border-t border-white/5">
                        <Button
                          variant="secondary"
                          size="sm"
                          className="w-full"
                          isLoading={isReloading}
                          onClick={() => handleReloadModel(m.id)}
                          leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                        >
                          Verify & Reload Memory Graph
                        </Button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};
