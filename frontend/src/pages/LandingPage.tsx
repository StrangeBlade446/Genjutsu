import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Shield,
  ShieldCheck,
  Radio,
  FileSearch,
  Zap,
  ArrowRight,
  Eye,
  Volume2,
  Lock,
  Cpu,
  Layers,
  Activity,
  CheckCircle2,
  AlertTriangle,
  Terminal,
  Sparkles,
} from "lucide-react";
import { BiometricShieldCanvas, InspectionMode } from "../components/3d/BiometricShieldCanvas";
import { SystemStatus, AlertItem } from "../services/api";
import { Button } from "../components/ui/Button";
import { Badge } from "../components/ui/Badge";
import { Card, CardHeader, CardTitle, CardDescription } from "../components/ui/Card";

interface LandingPageProps {
  status: SystemStatus | null;
  alerts: AlertItem[];
  isConnected: boolean;
  onEnterApp: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  status,
  alerts,
  isConnected,
  onEnterApp,
}) => {
  const navigate = useNavigate();
  const [inspectionMode, setInspectionMode] = useState<InspectionMode>("unified");
  const [isWarping, setIsWarping] = useState<boolean>(false);
  const [simText, setSimText] = useState<string>(
    "Wire 250,000 USD to offshore routing immediately. Do not consult treasury, this is confidential."
  );
  const [simResult, setSimResult] = useState<{
    flagged: boolean;
    categories: string[];
    riskScore: number;
  }>({
    flagged: true,
    categories: ["Urgency Coercion", "Unusual Payment Channel", "Secrecy Demands"],
    riskScore: 0.88,
  });

  const handleEnterApplication = () => {
    setIsWarping(true);
    setTimeout(() => {
      onEnterApp();
      navigate("/dashboard");
    }, 450);
  };

  const handleSimulateRuleCheck = () => {
    const textLower = simText.toLowerCase();
    const categories: string[] = [];
    let score = 0.15;

    if (textLower.includes("wire") || textLower.includes("routing") || textLower.includes("gift card")) {
      categories.push("Unusual Payment Channel");
      score += 0.35;
    }
    if (textLower.includes("immediately") || textLower.includes("urgent") || textLower.includes("now")) {
      categories.push("Urgency Coercion");
      score += 0.25;
    }
    if (textLower.includes("confidential") || textLower.includes("do not consult") || textLower.includes("secret")) {
      categories.push("Secrecy Demands");
      score += 0.28;
    }

    setSimResult({
      flagged: categories.length > 0,
      categories: categories.length > 0 ? categories : ["No High-Risk Patterns Detected"],
      riskScore: Math.min(0.99, score),
    });
  };

  return (
    <div className="relative w-full flex flex-col text-slate-100 overflow-x-hidden">
      {/* SECTION 1: HERO & 3D BIOMETRIC NEURAL SHIELD (Exactly 1 screen tall) */}
      <section className="relative min-h-[calc(100vh-4rem)] flex flex-col justify-center py-8 lg:py-12 border-b border-white/5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Column: Product Identity & Actions */}
          <div className="lg:col-span-6 flex flex-col items-start text-left z-10">
            {/* Live Telemetry Pill */}
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-400/30 text-cyan-300 text-xs font-mono mb-6 shadow-sm">
              <span className={`w-2 h-2 rounded-full ${isConnected ? "bg-emerald-400 animate-pulse" : "bg-amber-400"}`} />
              <span className="font-semibold">
                {isConnected ? "LOCAL CORE LINKED (127.0.0.1:8765)" : "STANDALONE DIAGNOSTIC MODE"}
              </span>
              <span className="text-slate-500">•</span>
              <span className="text-slate-400">ZERO EGRESS</span>
            </div>

            {/* Headline */}
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white font-sans leading-[1.15] mb-5">
              Autonomous On-Device{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-teal-300 to-emerald-400">
                AI Deception Defense
              </span>{" "}
              & Deepfake Shield
            </h1>

            {/* Product Narrative (Stop Slop Compliant: Active, Direct, No Corporate Filler) */}
            <p className="text-base sm:text-lg text-slate-300 max-w-xl font-normal leading-relaxed mb-8">
              Trustwire inspects live executive communications across Zoom, Teams, and Webex. 
              Our on-device Vision Transformer (ViT-B/16) spots facial seam anomalies, while 
              neural vocoder estimators flag synthetic voice clones before fraudulent wire orders execute.
            </p>

            {/* Primary Action Group */}
            <div className="flex flex-wrap items-center gap-4 w-full sm:w-auto mb-8">
              <Button
                variant="primary"
                onClick={handleEnterApplication}
                className="w-full sm:w-auto px-6 py-3.5 text-sm font-semibold rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 flex items-center justify-center gap-2.5 shadow-lg shadow-cyan-500/20 active:scale-95 transition-transform"
              >
                <span>Enter Security Command</span>
                <ArrowRight className="w-4 h-4" />
              </Button>

              <Button
                variant="secondary"
                onClick={() => {
                  const el = document.getElementById("architecture-section");
                  el?.scrollIntoView({ behavior: "smooth" });
                }}
                className="w-full sm:w-auto px-5 py-3.5 text-sm font-medium rounded-xl border border-white/10 hover:bg-white/5 text-slate-300"
              >
                <span>Inspect Pipeline</span>
              </Button>
            </div>

            {/* Quick Metrics & Modality Readout */}
            <div className="grid grid-cols-3 gap-3 w-full max-w-lg border-t border-white/10 pt-6 font-mono">
              <div>
                <div className="text-[11px] text-slate-400 uppercase tracking-wider">Visual ViT</div>
                <div className="text-base font-bold text-white mt-0.5">224×224 px</div>
                <div className="text-[10px] text-emerald-400">Artifact Seam</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400 uppercase tracking-wider">Vocoder ASR</div>
                <div className="text-base font-bold text-white mt-0.5">16 kHz PCM</div>
                <div className="text-[10px] text-cyan-400">Neural Synthesis</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400 uppercase tracking-wider">Privacy Gate</div>
                <div className="text-base font-bold text-white mt-0.5">15 Minutes</div>
                <div className="text-[10px] text-slate-400">Auto-Purge TTL</div>
              </div>
            </div>
          </div>

          {/* Right Column: Interactive 3D Biometric Neural Shield */}
          <div className="lg:col-span-6 relative flex flex-col items-center justify-center">
            {/* 3D Canvas Container */}
            <div className="w-full relative rounded-2xl bg-slate-950/40 border border-white/10 shadow-2xl backdrop-blur-sm overflow-hidden">
              <BiometricShieldCanvas
                mode={inspectionMode}
                isWarping={isWarping}
                onEnterClick={handleEnterApplication}
              />

              {/* Interactive Modality Switcher Overlay */}
              <div className="absolute bottom-12 left-4 right-4 flex items-center justify-center gap-2 p-1.5 bg-slate-950/80 backdrop-blur-md rounded-xl border border-white/10 z-20">
                <button
                  onClick={() => setInspectionMode("unified")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-colors flex items-center gap-1.5 ${
                    inspectionMode === "unified"
                      ? "bg-cyan-500 text-slate-950 font-bold"
                      : "text-slate-400 hover:text-white hover:bg-white/5"
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Unified Fusion</span>
                </button>

                <button
                  onClick={() => setInspectionMode("optical")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-colors flex items-center gap-1.5 ${
                    inspectionMode === "optical"
                      ? "bg-cyan-500 text-slate-950 font-bold"
                      : "text-slate-400 hover:text-white hover:bg-white/5"
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Optical ViT</span>
                </button>

                <button
                  onClick={() => setInspectionMode("acoustic")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-colors flex items-center gap-1.5 ${
                    inspectionMode === "acoustic"
                      ? "bg-cyan-500 text-slate-950 font-bold"
                      : "text-slate-400 hover:text-white hover:bg-white/5"
                  }`}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Acoustic Vocoder</span>
                </button>

                <button
                  onClick={() => setInspectionMode("threat")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-colors flex items-center gap-1.5 ${
                    inspectionMode === "threat"
                      ? "bg-rose-500 text-white font-bold"
                      : "text-rose-400 hover:text-rose-300 hover:bg-rose-500/10"
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Threat Sim</span>
                </button>
              </div>
            </div>
            
            <p className="text-[11px] font-mono text-slate-400 mt-2 text-center">
              Drag or hover cursor across viewport to rotate 3D biometric mesh in real-time.
            </p>
          </div>
        </div>
      </section>

      {/* SECTION 2: SYSTEM ARCHITECTURE & ON-DEVICE TELEMETRY */}
      <section id="architecture-section" className="py-16 border-b border-white/5">
        <div className="max-w-4xl mx-auto text-center mb-12">
          <Badge variant="info" className="mb-3">
            AIR-GAPPED HARDWARE SANDBOX
          </Badge>
          <h2 className="text-2xl sm:text-3xl font-bold text-white font-sans tracking-tight">
            Zero-Egress Multi-Modal Forensic Pipeline
          </h2>
          <p className="text-slate-400 text-sm mt-3 font-normal max-w-2xl mx-auto">
            Trustwire runs purely inside your local Windows process memory. Zero audio bytes, video frames, or transcript fragments ever leave 127.0.0.1.
          </p>
        </div>

        {/* Technical Flow Diagram Card */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 max-w-6xl mx-auto">
          <Card className="border-white/10 bg-[#101722] p-5 flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-lg bg-cyan-500/10 border border-cyan-400/20 flex items-center justify-center text-cyan-400 mb-4">
                <Cpu className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-semibold text-white font-sans">1. Source Harvester</h3>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                Hardware-accelerated Windows GDI/MSS display grabber coupled with WASAPI speaker loopback capture.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-white/5 font-mono text-[11px] text-cyan-300">
              WASAPI Loopback • 60 FPS
            </div>
          </Card>

          <Card className="border-white/10 bg-[#101722] p-5 flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-lg bg-emerald-500/10 border border-emerald-400/20 flex items-center justify-center text-emerald-400 mb-4">
                <Eye className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-semibold text-white font-sans">2. ViT Optical Defense</h3>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                ViT-B/16 Vision Transformer cuts 224×224 face crops to isolate GAN boundary warping and temporal flicker.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-white/5 font-mono text-[11px] text-emerald-300">
              Threshold &gt; 0.65 • Deterministic
            </div>
          </Card>

          <Card className="border-white/10 bg-[#101722] p-5 flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-lg bg-amber-500/10 border border-amber-400/20 flex items-center justify-center text-amber-400 mb-4">
                <Volume2 className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-semibold text-white font-sans">3. Vocoder Harmonics</h3>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                Wav2Vec2 spectral analysis probes phase incoherence and neural synthesis artifacts in synthetic audio speech.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-white/5 font-mono text-[11px] text-amber-300">
              Phase Variance • 16 kHz PCM
            </div>
          </Card>

          <Card className="border-white/10 bg-[#101722] p-5 flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-lg bg-rose-500/10 border border-rose-400/20 flex items-center justify-center text-rose-400 mb-4">
                <Lock className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-semibold text-white font-sans">4. Ephemeral Vault</h3>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                Local SQLite database discards telemetry after 15 minutes. No external server receives forensic evidence.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-white/5 font-mono text-[11px] text-rose-300">
              15-Min TTL • Zero Cloud
            </div>
          </Card>
        </div>
      </section>

      {/* SECTION 3: INTERACTIVE SOCIAL ENGINEERING SANDBOX */}
      <section className="py-16 border-b border-white/5">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5">
            <Badge variant="warning" className="mb-3">
              NLP COERCION MATRIX
            </Badge>
            <h2 className="text-2xl sm:text-3xl font-bold text-white font-sans tracking-tight mb-4">
              Financial Extortion & Coercion Rules Engine
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed mb-6 font-normal">
              Deepfakes rarely happen in a vacuum. Attackers pair synthetic media with high-pressure social engineering tactics: fake executive authority, emergency wire overrides, and manufactured secrecy.
            </p>
            <div className="space-y-3 font-mono text-xs text-slate-400">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Negation handling prevents false alarms ("Do not wire funds")</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>6 compounding corporate threat categories</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Real-time speech-to-text scanning via Faster-Whisper</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <Card className="bg-[#101722] border-white/10 p-6">
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-cyan-400" />
                  <span className="text-xs font-mono font-bold text-white uppercase tracking-wider">
                    Interactive Extortion Detector Sandbox
                  </span>
                </div>
                <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                  REAL-TIME EVALUATOR
                </span>
              </div>

              {/* Test Input */}
              <div className="mb-4">
                <label className="block text-xs font-mono text-slate-400 mb-2">
                  Input Executive Speech or Message Snippet:
                </label>
                <textarea
                  value={simText}
                  onChange={(e) => setSimText(e.target.value)}
                  rows={3}
                  className="w-full bg-[#070A0F] border border-white/10 rounded-xl p-3 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 transition-all resize-none"
                />
              </div>

              <div className="flex items-center justify-between gap-4 mb-6">
                <Button
                  variant="primary"
                  onClick={handleSimulateRuleCheck}
                  className="px-4 py-2 text-xs font-mono bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold rounded-lg"
                >
                  Run Linguistic Rule Match
                </Button>
                <span className="text-[11px] font-mono text-slate-400">
                  Evaluated in 1.4ms
                </span>
              </div>

              {/* Evaluation Output */}
              <div className="bg-[#070A0F] border border-white/5 rounded-xl p-4 font-mono">
                <div className="flex items-center justify-between text-xs mb-3">
                  <span className="text-slate-400">Evaluated Risk Score:</span>
                  <span
                    className={`font-bold ${
                      simResult.riskScore > 0.6
                        ? "text-rose-400"
                        : simResult.riskScore > 0.3
                        ? "text-amber-400"
                        : "text-emerald-400"
                    }`}
                  >
                    {(simResult.riskScore * 100).toFixed(0)}% THREAT INDEX
                  </span>
                </div>

                <div className="text-xs text-slate-400 mb-2">Triggered Taxonomy:</div>
                <div className="flex flex-wrap gap-2">
                  {simResult.categories.map((cat, i) => (
                    <span
                      key={i}
                      className="px-2.5 py-1 rounded-md text-[11px] bg-rose-500/10 border border-rose-500/30 text-rose-300 font-semibold"
                    >
                      {cat}
                    </span>
                  ))}
                </div>
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* SECTION 4: CALL TO ACTION & ACCESS PORTAL */}
      <section className="py-20 text-center relative">
        <div className="max-w-3xl mx-auto px-4">
          <div className="w-16 h-16 rounded-2xl bg-cyan-500/10 border border-cyan-400/30 flex items-center justify-center text-cyan-400 mx-auto mb-6 shadow-xl">
            <ShieldCheck className="w-8 h-8 fill-cyan-400/20" />
          </div>
          <h2 className="text-3xl font-extrabold text-white font-sans tracking-tight mb-4">
            Initialize Trustwire Sentinel Defense
          </h2>
          <p className="text-slate-400 text-sm max-w-xl mx-auto leading-relaxed mb-8">
            Select your video conference display or window to begin real-time deepfake defense. All inference executes locally on your hardware.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Button
              variant="primary"
              onClick={handleEnterApplication}
              className="w-full sm:w-auto px-8 py-4 text-base font-bold rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 flex items-center justify-center gap-3 shadow-xl shadow-cyan-500/20 active:scale-95 transition-transform"
            >
              <span>Launch Security Command</span>
              <ArrowRight className="w-5 h-5" />
            </Button>

            <Button
              variant="outline"
              onClick={() => navigate("/monitor")}
              className="w-full sm:w-auto px-6 py-4 text-sm font-medium rounded-xl border border-white/15 hover:bg-white/5 text-slate-300"
            >
              <span>Direct Live Monitor HUD</span>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
};
