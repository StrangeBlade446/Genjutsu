import React, { useState, useEffect } from "react";
import {
  Settings,
  Lock,
  Cpu,
  Trash2,
  Clock,
  HardDrive,
  CheckCircle2,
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
  HelpCircle,
  Bell,
  BellOff,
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
import { Tabs, TabsList, TabsTrigger, TabsContent } from "../components/ui/Tabs";
import { AlertBanner } from "../components/ui/AlertBanner";
import { Tooltip } from "../components/ui/Tooltip";

interface SettingsPageProps {
  status: SystemStatus | null;
  onRefresh: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  status,
  onRefresh,
}) => {
  const [activeTab, setActiveTab] = useState("privacy");
  const [settings, setSettings] = useState<SettingsData | null>(null);
  const [models, setModels] = useState<ModelCard[]>([]);
  const [secondsRemaining, setSecondsRemaining] = useState(900);
  const [isPurgingTemp, setIsPurgingTemp] = useState(false);
  const [isPurgingEvents, setIsPurgingEvents] = useState(false);
  const [loadingModelId, setLoadingModelId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "danger" | "info"; message: string } | null>(null);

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
      setFeedback({ type: "success", message: `Updated preference: ${key}` });
      setTimeout(() => setFeedback(null), 3000);
    } catch (e: any) {
      setFeedback({ type: "danger", message: e.message || "Failed to update setting" });
    }
  };

  const handleClearTemp = async () => {
    setIsPurgingTemp(true);
    try {
      await clearTemp();
      setSecondsRemaining(900);
      setFeedback({ type: "success", message: "Ephemeral diagnostic cache wiped from disk." });
      onRefresh();
      setTimeout(() => setFeedback(null), 4000);
    } catch (e: any) {
      setFeedback({ type: "danger", message: e.message || "Failed to purge temp cache" });
    } finally {
      setIsPurgingTemp(false);
    }
  };

  const handleClearEvents = async () => {
    setIsPurgingEvents(true);
    try {
      await clearEvents();
      setFeedback({ type: "success", message: "Historical events cleared from local SQLite database." });
      onRefresh();
      setTimeout(() => setFeedback(null), 4000);
    } catch (e: any) {
      setFeedback({ type: "danger", message: e.message || "Failed to clear events" });
    } finally {
      setIsPurgingEvents(false);
    }
  };

  const handleReloadModel = async (id: string) => {
    setLoadingModelId(id);
    try {
      await loadModel(id);
      setFeedback({ type: "success", message: `Model '${id}' loaded and verified in memory.` });
      onRefresh();
      const updated = await fetchModels();
      setModels(updated);
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      setFeedback({ type: "danger", message: err.message || "Failed to reload model" });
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
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[11px] font-mono uppercase tracking-widest text-cyan-400 flex items-center gap-1.5">
                <Settings className="w-3.5 h-3.5" />
                Configuration & Zero-Egress Governance
              </span>
              <span className="text-slate-600">•</span>
              <span className="text-[11px] font-mono text-slate-400">
                Local-Only Settings
              </span>
            </div>
            <h1 className="text-2xl font-bold font-sans tracking-tight text-white">
              System Settings & Privacy Vault
            </h1>
            <p className="text-xs font-sans text-slate-400 mt-1 max-w-2xl leading-relaxed">
              Manage data retention windows, audio notification alerts, on-device neural model runtimes,
              and hardware performance preferences.
            </p>
          </div>

          <Badge variant="safe" size="sm" dot>
            Zero Cloud Egress
          </Badge>
        </div>
      </div>

      {feedback && (
        <AlertBanner
          variant={feedback.type === "success" ? "success" : "danger"}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {/* Tabbed Navigation */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList aria-label="Settings categories">
          <TabsTrigger value="privacy" icon={<Lock className="w-3.5 h-3.5" />}>
            Privacy & Retention Vault
          </TabsTrigger>
          <TabsTrigger value="preferences" icon={<Settings className="w-3.5 h-3.5" />}>
            Alerts & Performance
          </TabsTrigger>
          <TabsTrigger value="models" icon={<Cpu className="w-3.5 h-3.5" />}>
            On-Device Neural Runtimes
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Privacy & Ephemeral Data Retention */}
        <TabsContent value="privacy">
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>
                    <Clock className="w-4 h-4 text-cyan-400" />
                    Ephemeral Data Lifespan & Janitor Sweep
                  </CardTitle>
                  <CardDescription>
                    All extracted frames, audio loopback buffers, and temporary media files are automatically scrubbed from disk every 15 minutes.
                  </CardDescription>
                </div>
                <Badge variant="safe" size="sm" dot>
                  Janitor Daemon Active
                </Badge>
              </CardHeader>

              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-slate-950/80 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                      <Clock className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-white font-sans">
                        Next Scheduled Memory & Cache Wipe
                      </div>
                      <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                        T-minus {minutes}m {seconds.toString().padStart(2, "0")}s until automatic sweep
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      isLoading={isPurgingTemp}
                      onClick={handleClearTemp}
                      leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                    >
                      Sweep Now
                    </Button>
                  </div>
                </div>

                {/* Progress bar */}
                <div>
                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 mb-1">
                    <span>900s Ephemeral Window</span>
                    <span>{progressPercent.toFixed(0)}% Elapsed</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-900 overflow-hidden">
                    <div
                      className="h-full bg-cyan-400 transition-all duration-1000"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono text-slate-300 pt-2">
                  <div className="p-3 rounded-xl bg-slate-900 border border-white/5">
                    <div className="text-[10px] text-slate-500 uppercase">Temp Storage Path</div>
                    <div className="text-slate-200 mt-0.5 truncate text-[11px]">
                      {status?.privacy?.temp_dir || "tmp/trustwire-temp"}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-900 border border-white/5">
                    <div className="text-[10px] text-slate-500 uppercase">Retention Boundary</div>
                    <div className="text-slate-200 mt-0.5 text-[11px]">
                      {status?.privacy?.max_retention_seconds || 900} Seconds (Strict FIFO)
                    </div>
                  </div>
                </div>
              </div>
            </Card>

            {/* Permanent Purge Section */}
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>
                    <FolderLock className="w-4 h-4 text-rose-400" />
                    Local Database Sanitization
                  </CardTitle>
                  <CardDescription>
                    Permanently delete forensic logs and historical incidents stored on this device.
                  </CardDescription>
                </div>
              </CardHeader>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-rose-950/20 border border-rose-500/30">
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-rose-200">
                    Purge Incident Event Store
                  </div>
                  <div className="text-[11px] font-sans text-slate-400 leading-relaxed max-w-lg">
                    Empties all recorded security incidents from <code className="font-mono text-slate-300">tmp/trustwire-events.sqlite</code>. This action is immediate and non-recoverable.
                  </div>
                </div>
                <Button
                  variant="danger"
                  size="sm"
                  isLoading={isPurgingEvents}
                  onClick={handleClearEvents}
                  leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                >
                  Purge Database
                </Button>
              </div>
            </Card>
          </div>
        </TabsContent>

        {/* Tab 2: Alerts & Performance Preferences */}
        <TabsContent value="preferences">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>
                  <Settings className="w-4 h-4 text-cyan-400" />
                  Operational Preferences & Notification Controls
                </CardTitle>
                <CardDescription>
                  Configure audio warnings, preview privacy, and CPU resource utilization.
                </CardDescription>
              </div>
            </CardHeader>

            <div className="divide-y divide-white/5">
              {/* Transcript Preview Toggle */}
              <div className="py-4 flex items-center justify-between gap-4">
                <div className="space-y-0.5 max-w-xl">
                  <div className="text-xs font-semibold text-slate-200 font-sans">
                    Speech Transcript Text Preview
                  </div>
                  <div className="text-[11px] text-slate-400 font-sans leading-relaxed">
                    When disabled, transcribed text is evaluated by the NLP engine in memory but never rendered on screen, preventing shoulder surfing during sensitive calls.
                  </div>
                </div>
                <Switch
                  checked={settings?.transcript_preview ?? true}
                  onChange={(val) => handleUpdateSetting("transcript_preview", val)}
                />
              </div>

              {/* Mute Audio Alerts */}
              <div className="py-4 flex items-center justify-between gap-4">
                <div className="space-y-0.5 max-w-xl">
                  <div className="text-xs font-semibold text-slate-200 font-sans">
                    Mute High-Risk Chimes
                  </div>
                  <div className="text-[11px] text-slate-400 font-sans leading-relaxed">
                    Silence audible synth alert beeps when anomalies or financial risk triggers are detected. Visual toasts remain active.
                  </div>
                </div>
                <Switch
                  checked={settings?.mute ?? false}
                  onChange={(val) => handleUpdateSetting("mute", val)}
                />
              </div>

              {/* Low Resource Mode */}
              <div className="py-4 flex items-center justify-between gap-4">
                <div className="space-y-0.5 max-w-xl">
                  <div className="text-xs font-semibold text-slate-200 font-sans">
                    Low Resource Mode (Laptop Battery Saver)
                  </div>
                  <div className="text-[11px] text-slate-400 font-sans leading-relaxed">
                    Throttles optical sampling to 0.5 FPS and limits Wav2Vec2 windowing to reduce CPU and battery consumption on portable Windows hardware.
                  </div>
                </div>
                <Switch
                  checked={settings?.low_resource_mode ?? false}
                  onChange={(val) => handleUpdateSetting("low_resource_mode", val)}
                />
              </div>
            </div>
          </Card>
        </TabsContent>

        {/* Tab 3: On-Device Neural Runtimes */}
        <TabsContent value="models">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>
                  <Cpu className="w-4 h-4 text-cyan-400" />
                  Local AI Model Registry & Runtimes
                </CardTitle>
                <CardDescription>
                  Status of quantized on-device models executing in the local Python inference sandbox.
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => fetchModels().then(setModels)}
                leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
              >
                Scan Runtimes
              </Button>
            </CardHeader>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {models.map((m) => (
                <div
                  key={m.id}
                  className="p-4 rounded-xl bg-slate-950/60 border border-white/10 flex flex-col justify-between space-y-3"
                >
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-white font-sans">
                          {m.name}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400 uppercase">
                          ({m.modality})
                        </span>
                      </div>
                      <Badge
                        variant={m.loaded ? "safe" : m.installed ? "info" : "neutral"}
                        size="sm"
                        dot={m.loaded}
                      >
                        {m.loaded ? "Loaded" : m.installed ? "Available" : "Not Installed"}
                      </Badge>
                    </div>

                    <p className="text-xs text-slate-400 font-sans leading-relaxed">
                      {m.description || `Framework: ${m.framework} • Size: ${m.size_mb} MB`}
                    </p>

                    {m.error && (
                      <div className="mt-2 text-[10px] font-mono text-rose-400">
                        Error: {m.error}
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-white/5 flex items-center justify-between text-[11px] font-mono text-slate-400">
                    <span>Target: {status?.resources?.device || "CPU AVX2"}</span>
                    {!m.loaded && m.installed && (
                      <Button
                        size="sm"
                        variant="secondary"
                        isLoading={loadingModelId === m.id}
                        onClick={() => handleReloadModel(m.id)}
                      >
                        Load to RAM
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};
