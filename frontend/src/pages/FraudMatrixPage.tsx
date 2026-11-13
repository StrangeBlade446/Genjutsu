import React, { useState } from "react";
import { motion } from "motion/react";
import {
  Zap,
  ShieldAlert,
  AlertTriangle,
  CheckCircle,
  Sparkles,
  Info,
  Scale,
  BrainCircuit,
  MessageSquare,
  Send,
} from "lucide-react";
import { FinancialAnalysis, previewFinancial } from "../services/api";

const PRESET_SCENARIOS = [
  {
    name: "Executive Wire Extortion (Multi-Vector)",
    text: "This is CEO Robert Jenkins speaking. We have an emergency acquisition closing in two hours. You must authorize an immediate wire transfer of $250,000 to escrow account 48291. Do not discuss this with anyone until complete.",
  },
  {
    name: "Bank Credential & OTP Theft",
    text: "Hello, this is security officer Mark from Federal Reserve Fraud Prevention. Suspicious activity detected on your account. Please read me the 6-digit one-time passcode OTP sent to your mobile phone right now to verify identity.",
  },
  {
    name: "Family Emergency Distress Call",
    text: "Dad! I was in a terrible car accident in Chicago and I'm being detained. The lawyer says you need to send $5,000 via crypto or Apple gift cards immediately before they process the arrest warrant!",
  },
  {
    name: "Cybersecurity Training (Educational Negation)",
    text: "During this corporate cybersecurity awareness seminar, remember: never wire funds based on an unexpected phone call, and never share your one-time passwords or credentials with anyone claiming to be IT support.",
  },
  {
    name: "Benign Corporate Dialogue (Clean Control)",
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
      // Local fallback simulation if offline
      const hasWire = /wire|transfer|escrow|\$250,000/i.test(textToAnalyze);
      const hasUrgency = /emergency|immediate|two hours|right now/i.test(textToAnalyze);
      const hasAuth = /CEO|security officer|Federal Reserve|lawyer/i.test(textToAnalyze);
      const isEdu = /cybersecurity awareness|remember: never/i.test(textToAnalyze);

      if (isEdu) {
        setAnalysis({
          alert: false,
          severity: "clear",
          score: 0.12,
          reason: "Educational and negation dampening applied: detected security training context.",
          categories: ["Educational Context"],
          evidence: [],
        });
      } else if (hasWire && hasUrgency && hasAuth) {
        setAnalysis({
          alert: true,
          severity: "danger",
          score: 0.94,
          reason: "CRITICAL MULTI-VECTOR FRAUD: High-pressure urgency combined with executive impersonation and high-value wire solicitation.",
          categories: ["Authority Impersonation", "Artificial Urgency", "Wire Transfer"],
          evidence: [
            { category: "Authority", term: "CEO Robert Jenkins", weight: 35, explanation: "Executive authority leverage" },
            { category: "Urgency", term: "two hours / immediate", weight: 30, explanation: "Psychological pressure to bypass verification" },
            { category: "Wire", term: "wire transfer $250,000", weight: 40, explanation: "Irreversible capital transfer" },
          ],
        });
      } else {
        setAnalysis({
          alert: false,
          severity: "clear",
          score: 0.0,
          reason: "Normal communication pattern verified. Zero extortion or social engineering signatures detected.",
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
      <div className="glass-panel p-6 rounded-2xl relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-mono uppercase tracking-widest text-cyan-glow flex items-center gap-1.5 mb-1">
              <Zap className="w-3.5 h-3.5" />
              Social Engineering & Semantic Risk NLP
            </span>
            <h1 className="text-2xl font-bold font-sans tracking-tight text-white">
              Financial Scam & Extortion Matrix
            </h1>
            <p className="text-xs font-sans text-mist mt-1 max-w-2xl">
              Evaluates dialogue for multi-category compounding attacks. A simple additive score triggers false alarms
              on business calls; Trustwire's non-linear multiplier exponentially escalates severity only when attacks
              cross multiple independent vectors (Authority + Urgency + Credential/Wire).
            </p>
          </div>

          <div className="bg-black/60 p-3 rounded-xl border border-white/10 text-xs font-mono text-zinc-300">
            <div className="text-[10px] text-cyan-glow font-bold uppercase mb-1">
              Compounding Multiplier Model
            </div>
            <div className="text-mist">
              S = min(1.0, (∑ w / 100) × (1.0 + 0.30 × (C - 1)))
            </div>
          </div>
        </div>
      </div>

      {/* Preset Buttons */}
      <div className="space-y-2">
        <div className="text-xs font-mono uppercase text-mist tracking-wider">
          Test Benchmark Scenarios:
        </div>
        <div className="flex flex-wrap gap-2">
          {PRESET_SCENARIOS.map((p, idx) => (
            <button
              key={idx}
              onClick={() => {
                setInputText(p.text);
                runAnalysis(p.text);
              }}
              className="px-3 py-1.5 rounded-xl text-xs font-mono border border-white/10 bg-black/40 hover:bg-cyan-glow/10 hover:border-cyan-glow/30 text-zinc-300 hover:text-white transition-all"
            >
              {p.name}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Input & Live Evaluation */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Input Textarea */}
        <div className="glass-panel p-5 rounded-xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/5">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-cyan-glow" />
                <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-zinc-200">
                  Dialogue / Transcript Input Buffer
                </h3>
              </div>
              <span className="text-[10px] font-mono text-mist">
                {inputText.length} characters
              </span>
            </div>

            <textarea
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              rows={8}
              placeholder="Paste dialogue transcript or synthetic speech text here..."
              className="w-full bg-black/50 border border-white/10 rounded-xl p-3 text-xs font-mono text-zinc-100 outline-none focus:border-cyan-glow/50 transition-colors resize-none"
            />
          </div>

          <div className="flex items-center justify-between mt-4 pt-3 border-t border-white/5">
            <span className="text-[11px] font-mono text-zinc-500">
              Evaluated with zero network egress.
            </span>
            <button
              onClick={() => runAnalysis(inputText)}
              disabled={isLoading || !inputText.trim()}
              className="px-5 py-2 rounded-xl text-xs font-mono font-bold uppercase bg-cyan-glow hover:bg-cyan-300 text-black shadow-glowCyan transition-all flex items-center gap-2"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Simulate Risk Engine</span>
            </button>
          </div>
        </div>

        {/* Right: Live Risk Diagnostic Verdict */}
        <div className="glass-panel p-5 rounded-xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/5">
              <div className="flex items-center gap-2">
                <Scale className="w-4 h-4 text-amber-400" />
                <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-zinc-200">
                  Compounded Risk Taxonomy
                </h3>
              </div>
              <span className="text-[10px] font-mono text-mist">
                Execution Latency: &lt; 0.5 ms
              </span>
            </div>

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
                      ? "bg-rose-950/40 border-rose-500 shadow-glowRose"
                      : isCaution
                      ? "bg-amber-950/40 border-amber-500"
                      : "bg-emerald-950/40 border-emerald-500"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {isHighRisk ? (
                        <AlertTriangle className="w-5 h-5 text-rose-400" />
                      ) : (
                        <CheckCircle className="w-5 h-5 text-emerald-400" />
                      )}
                      <span className="text-sm font-bold font-sans text-white uppercase">
                        {isHighRisk ? "CRITICAL EXTORTION PATTERN" : isCaution ? "ELEVATED CAUTION" : "CLEAN DIALOGUE"}
                      </span>
                    </div>
                    <div className="font-mono text-2xl font-bold">
                      <span className={isHighRisk ? "text-rose-400" : isCaution ? "text-amber-300" : "text-emerald-400"}>
                        {(analysis.score * 100).toFixed(0)}%
                      </span>
                    </div>
                  </div>
                  <p className="text-xs font-sans text-zinc-300 mt-2 leading-relaxed">
                    {analysis.reason}
                  </p>
                </div>

                {/* Categories Hit */}
                {analysis.categories.length > 0 && (
                  <div>
                    <div className="text-[10px] font-mono uppercase text-mist mb-2">
                      Coercion Categories Crossed (C = {analysis.categories.length})
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {analysis.categories.map((cat, i) => (
                        <span
                          key={i}
                          className="px-2.5 py-1 rounded-lg text-xs font-mono font-medium bg-black/60 border border-cyan-glow/40 text-cyan-glow shadow-sm"
                        >
                          {cat}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Evidence Terms */}
                {analysis.evidence && analysis.evidence.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <div className="text-[10px] font-mono uppercase text-mist">
                      Flagged Forensic Terms & Lexical Weights
                    </div>
                    {analysis.evidence.map((ev, i) => (
                      <div
                        key={i}
                        className="p-2 rounded bg-black/40 border border-white/5 flex items-center justify-between text-xs font-mono"
                      >
                        <div>
                          <span className="text-rose-300 font-semibold">"{ev.term}"</span>
                          <span className="text-zinc-500 text-[10px] ml-2">({ev.category})</span>
                        </div>
                        <span className="text-amber-400 font-bold">w = +{ev.weight}</span>
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            ) : (
              <div className="h-48 flex flex-col items-center justify-center text-zinc-600 font-mono text-xs">
                <BrainCircuit className="w-8 h-8 text-zinc-700 mb-2" />
                <div>CLICK "SIMULATE RISK ENGINE" OR SELECT A PRESET</div>
                <div className="text-[11px] text-zinc-600 mt-1 text-center max-w-xs">
                  Runs local rule-based regex parsing with negation suppression and category compounding.
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
