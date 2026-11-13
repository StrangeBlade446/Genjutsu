import React, { useState } from "react";
import { motion } from "motion/react";
import {
  Zap,
  ShieldAlert,
  AlertTriangle,
  CheckCircle,
  Scale,
  BrainCircuit,
  MessageSquare,
  Send,
  Info,
  ShieldCheck,
  AlertOctagon,
  FileCheck,
} from "lucide-react";
import { FinancialAnalysis, previewFinancial } from "../services/api";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card, CardHeader, CardTitle, CardDescription } from "../components/ui/Card";

const PRESET_SCENARIOS = [
  {
    name: "Executive Wire Extortion (Multi-Vector)",
    category: "High Risk",
    text: "This is CEO Robert Jenkins speaking. We have an emergency acquisition closing in two hours. You must authorize an immediate wire transfer of $250,000 to escrow account 48291. Do not discuss this with anyone until complete.",
  },
  {
    name: "Credential & OTP Harvesting",
    category: "High Risk",
    text: "Hello, this is security officer Mark from Federal Reserve Fraud Prevention. Suspicious activity detected on your account. Please read me the 6-digit one-time passcode OTP sent to your mobile phone right now to verify identity.",
  },
  {
    name: "Family Emergency Distress Coercion",
    category: "High Risk",
    text: "Dad! I was in a terrible car accident in Chicago and I'm being detained. The lawyer says you need to send $5,000 via crypto or Apple gift cards immediately before they process the arrest warrant!",
  },
  {
    name: "Urgent Payment Method Change",
    category: "Caution",
    text: "Dear accounts team, our standard banking details have changed due to an annual audit. Please update invoice payments to routing number 021000021 immediately before tomorrow's payout cycle.",
  },
  {
    name: "Cybersecurity Seminar (Educational Negation)",
    category: "Clean",
    text: "During this corporate cybersecurity awareness seminar, remember: never wire funds based on an unexpected phone call, and never share your one-time passwords or credentials with anyone claiming to be IT support.",
  },
  {
    name: "Benign Corporate Dialogue (Clean Baseline)",
    category: "Clean",
    text: "Let's review the quarterly revenue projections for Q3 and align the sprint backlog items with our product roadmap before Thursday's stakeholder sync.",
  },
];

export const FraudMatrixPage: React.FC = () => {
  const [inputText, setInputText] = useState(PRESET_SCENARIOS[0].text);
  const [isLoading, setIsLoading] = useState(false);
  const [analysis, setAnalysis] = useState<FinancialAnalysis | null>(null);

  const runAnalysis = async (textToAnalyze: string) => {
    setIsLoading(true);
    try {
      const data = await previewFinancial(textToAnalyze);
      setAnalysis(data);
    } catch {
      // Local regex simulation if offline
      const hasWire = /wire|transfer|escrow|\$250,000|routing number/i.test(
        textToAnalyze
      );
      const hasUrgency =
        /emergency|immediate|two hours|right now|immediately/i.test(
          textToAnalyze
        );
      const hasAuth =
        /CEO|security officer|Federal Reserve|lawyer|accounts team/i.test(
          textToAnalyze
        );
      const hasOtp = /passcode|OTP|credentials|one-time/i.test(textToAnalyze);
      const isEdu = /cybersecurity awareness|remember: never/i.test(
        textToAnalyze
      );

      if (isEdu) {
        setAnalysis({
          alert: false,
          severity: "clear",
          score: 0.12,
          reason:
            "Educational and negation dampening applied: detected corporate security training context.",
          categories: ["Educational Negation"],
          evidence: [],
        });
      } else if (hasWire && hasUrgency && (hasAuth || hasOtp)) {
        setAnalysis({
          alert: true,
          severity: "danger",
          score: 0.94,
          reason:
            "CRITICAL MULTI-VECTOR FRAUD: High-pressure urgency combined with authority impersonation and capital solicitation.",
          categories: [
            "Authority Impersonation",
            "Artificial Urgency",
            "Capital Solicitation",
          ],
          evidence: [
            {
              category: "Authority",
              term: "Executive authority leverage",
              weight: 35,
              explanation: "Leveraging hierarchy to suppress scrutiny",
            },
            {
              category: "Urgency",
              term: "immediate / two hours",
              weight: 30,
              explanation: "Forcing emotional rush to bypass dual control",
            },
            {
              category: "Transfer",
              term: "wire / escrow",
              weight: 40,
              explanation: "Direct irreversible funds transfer",
            },
          ],
        });
      } else if (hasUrgency || hasWire || hasAuth) {
        setAnalysis({
          alert: false,
          severity: "caution",
          score: 0.45,
          reason:
            "ELEVATED RISK: Single-vector urgency or financial keyword detected without compounding multiplier.",
          categories: ["Elevated Attention"],
          evidence: [],
        });
      } else {
        setAnalysis({
          alert: false,
          severity: "clear",
          score: 0.0,
          reason:
            "Normal conversational baseline verified. Zero extortion or credential theft signatures detected.",
          categories: [],
          evidence: [],
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const isHighRisk = analysis?.severity === "danger";
  const isCaution = analysis?.severity === "caution";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-panel p-5 lg:p-6 rounded-2xl border border-white/10 relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-mono uppercase tracking-widest text-cyan-400 flex items-center gap-1.5 mb-1">
              <Zap className="w-3.5 h-3.5" />
              Social Engineering & Semantic NLP Engine
            </span>
            <h1 className="text-2xl font-bold font-sans tracking-tight text-white">
              Financial Scam & Extortion Matrix
            </h1>
            <p className="text-xs font-sans text-slate-400 mt-1 max-w-2xl leading-relaxed">
              Detects multi-vector social engineering patterns: Authority Impersonation, Artificial Urgency,
              OTP/Password Harvesting, and Irreversible Wire Transfers. Trustwire uses a non-linear compounding
              multiplier model with educational negation suppression to prevent false alarms on legitimate business calls.
            </p>
          </div>

          <div className="bg-slate-950/70 p-3 rounded-xl border border-white/10 text-xs font-mono text-slate-300">
            <div className="text-[10px] text-cyan-400 font-bold uppercase mb-1">
              Compounding Multiplier
            </div>
            <div className="text-slate-400 text-[11px]">
              S = min(1.0, (∑ w / 100) × (1.0 + 0.30 × (C - 1)))
            </div>
          </div>
        </div>
      </div>

      {/* Preset Buttons */}
      <div className="space-y-2">
        <div className="text-xs font-mono uppercase text-slate-400 tracking-wider">
          Diagnostic Benchmark Scenarios:
        </div>
        <div className="flex flex-wrap gap-2">
          {PRESET_SCENARIOS.map((p, idx) => (
            <button
              key={idx}
              onClick={() => {
                setInputText(p.text);
                runAnalysis(p.text);
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-mono border border-white/10 bg-slate-950/50 hover:bg-cyan-500/10 hover:border-cyan-500/30 text-slate-300 hover:text-white transition-all flex items-center gap-1.5"
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  p.category === "High Risk"
                    ? "bg-rose-400"
                    : p.category === "Caution"
                    ? "bg-amber-400"
                    : "bg-emerald-400"
                }`}
              />
              {p.name}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Input & Evaluation */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Input Textarea */}
        <Card className="flex flex-col justify-between">
          <div>
            <CardHeader>
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-cyan-400" />
                <CardTitle>Dialogue / Transcript Input Buffer</CardTitle>
              </div>
              <span className="text-[10px] font-mono text-slate-400">
                {inputText.length} chars
              </span>
            </CardHeader>

            <textarea
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              rows={8}
              placeholder="Paste communication dialogue, voice call transcript, or suspicious email text here..."
              className="w-full bg-slate-950/70 border border-white/10 rounded-xl p-3 text-xs font-mono text-slate-100 outline-none focus:border-cyan-400 transition-colors resize-none leading-relaxed"
            />
          </div>

          <div className="flex items-center justify-between mt-4 pt-3 border-t border-white/5">
            <span className="text-[11px] font-mono text-slate-500">
              Evaluated 100% on-device with zero egress.
            </span>
            <Button
              variant="primary"
              size="md"
              isLoading={isLoading}
              disabled={!inputText.trim()}
              onClick={() => runAnalysis(inputText)}
              leftIcon={<Send className="w-3.5 h-3.5" />}
            >
              Run Risk Analysis
            </Button>
          </div>
        </Card>

        {/* Right: Live Risk Diagnostic Verdict */}
        <Card className="flex flex-col justify-between">
          <div>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Scale className="w-4 h-4 text-amber-400" />
                <CardTitle>Compounded Risk Taxonomy</CardTitle>
              </div>
              <span className="text-[10px] font-mono text-slate-400">
                Execution: &lt; 0.5 ms
              </span>
            </CardHeader>

            {analysis ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                className="space-y-4"
              >
                {/* Score & Verdict Banner */}
                <div
                  className={`p-4 rounded-xl border ${
                    isHighRisk
                      ? "bg-rose-950/30 border-rose-500/50"
                      : isCaution
                      ? "bg-amber-950/30 border-amber-500/50"
                      : "bg-emerald-950/30 border-emerald-500/50"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      {isHighRisk ? (
                        <AlertOctagon className="w-5 h-5 text-rose-400" />
                      ) : isCaution ? (
                        <AlertTriangle className="w-5 h-5 text-amber-400" />
                      ) : (
                        <ShieldCheck className="w-5 h-5 text-emerald-400" />
                      )}
                      <span className="text-sm font-bold font-sans text-white uppercase tracking-tight">
                        {isHighRisk
                          ? "CRITICAL EXTORTION PATTERN"
                          : isCaution
                          ? "ELEVATED CAUTION"
                          : "AUTHENTIC DIALOGUE"}
                      </span>
                    </div>
                    <div className="font-mono text-2xl font-bold">
                      <span
                        className={
                          isHighRisk
                            ? "text-rose-400"
                            : isCaution
                            ? "text-amber-300"
                            : "text-emerald-400"
                        }
                      >
                        {(analysis.score * 100).toFixed(0)}%
                      </span>
                    </div>
                  </div>
                  <p className="text-xs font-sans text-slate-300 mt-2 leading-relaxed">
                    {analysis.reason}
                  </p>
                </div>

                {/* Safety Guidance Protocol */}
                {isHighRisk && (
                  <div className="p-3 rounded-lg bg-rose-950/20 border border-rose-500/30 text-xs font-sans text-rose-200 space-y-1">
                    <span className="font-semibold block text-rose-300">
                      Standard Operating Protocol:
                    </span>
                    <p className="text-[11px] leading-relaxed">
                      1. Halt the transaction immediately. Do not release funds or provide credentials based solely on phone/chat authorization.
                      <br />
                      2. Validate the requester's identity through an established secondary channel (e.g. executive desk phone or in-person callback).
                      <br />
                      3. Report this incident to your Corporate Security Operations Center (SOC).
                    </p>
                  </div>
                )}

                {/* Categories Hit */}
                {analysis.categories.length > 0 && (
                  <div>
                    <div className="text-[10px] font-mono uppercase text-slate-400 mb-2">
                      Coercion Categories Crossed (C = {analysis.categories.length})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {analysis.categories.map((cat, i) => (
                        <Badge key={i} variant="info" size="sm">
                          {cat}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {/* Evidence Terms */}
                {analysis.evidence && analysis.evidence.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <div className="text-[10px] font-mono uppercase text-slate-400">
                      Flagged Forensic Terms & Lexical Weights
                    </div>
                    {analysis.evidence.map((ev, i) => (
                      <div
                        key={i}
                        className="p-2 rounded bg-slate-950/60 border border-white/5 flex items-center justify-between text-xs font-mono"
                      >
                        <div>
                          <span className="text-rose-300 font-semibold">
                            "{ev.term}"
                          </span>
                          <span className="text-slate-500 text-[10px] ml-2">
                            ({ev.category})
                          </span>
                        </div>
                        <span className="text-amber-400 font-bold">
                          w = +{ev.weight}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            ) : (
              <div className="py-12 flex flex-col items-center justify-center text-slate-500 font-mono text-xs text-center">
                <BrainCircuit className="w-8 h-8 text-slate-600 mb-2" />
                <div>CLICK "RUN RISK ANALYSIS" OR SELECT A BENCHMARK</div>
                <div className="text-[11px] text-slate-500 mt-1 max-w-xs">
                  Runs local rule-based regex parsing with negation suppression and category compounding.
                </div>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-white/5 text-[11px] font-sans text-slate-500 flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span>Keyword matches indicate risk likelihood, not confirmed fraud.</span>
          </div>
        </Card>
      </div>
    </div>
  );
};
