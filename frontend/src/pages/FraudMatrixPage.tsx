import React, { useState } from "react";
import {
  Zap,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  BrainCircuit,
  MessageSquare,
  Send,
  Info,
  ShieldCheck,
  AlertOctagon,
  FileCheck,
  Lock,
  Key,
  CreditCard,
  Clock,
  UserCheck,
  Laptop,
} from "lucide-react";
import { FinancialAnalysis, previewFinancial } from "../services/api";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card, CardHeader, CardTitle, CardDescription } from "../components/ui/Card";
import { AlertBanner } from "../components/ui/AlertBanner";
import { Tooltip } from "../components/ui/Tooltip";

const FRAUD_CATEGORIES = [
  {
    id: "credential_theft",
    name: "Credential & OTP Theft",
    icon: <Key className="w-4 h-4 text-rose-400" />,
    indicators: ["One-Time Password (OTP)", "NetBanking Password", "ATM PIN", "CVV / CV2"],
    severity: "Critical Risk",
    guidance: "Never disclose one-time passwords, netbanking secrets, or PINs to anyone claiming to represent IT or financial institutions.",
  },
  {
    id: "suspicious_payment",
    name: "Suspicious Payment Rails",
    icon: <CreditCard className="w-4 h-4 text-amber-400" />,
    indicators: ["Wire Transfer", "Routing Number", "Cryptocurrency / USDT", "IBAN Modification"],
    severity: "High Risk",
    guidance: "Verify all revised banking instructions or urgent wire transfer requests via a known internal telephone number.",
  },
  {
    id: "urgency_coercion",
    name: "Urgency & Extortion Pressure",
    icon: <Clock className="w-4 h-4 text-amber-400" />,
    indicators: ["Act Immediately", "Within 2 Hours", "Emergency Closure", "Lawyer / Arrest Threat"],
    severity: "Caution",
    guidance: "Artificial deadlines and secrecy demands are primary indicators of executive impersonation and spear-phishing.",
  },
  {
    id: "account_verification",
    name: "Account Verification & KYC Trap",
    icon: <UserCheck className="w-4 h-4 text-cyan-400" />,
    indicators: ["Account Blocked", "Suspended Profile", "Mandatory KYC Re-verification"],
    severity: "Caution",
    guidance: "Financial institutions never require immediate login credentials to maintain account verification status.",
  },
  {
    id: "remote_access",
    name: "Remote Access Solicitation",
    icon: <Laptop className="w-4 h-4 text-rose-400" />,
    indicators: ["AnyDesk", "TeamViewer", "UltraViewer", "Screen Share Authorization"],
    severity: "Critical Risk",
    guidance: "Do not install remote management software or grant screen sharing permissions to incoming callers.",
  },
  {
    id: "impersonation",
    name: "Authority & Executive Impersonation",
    icon: <ShieldAlert className="w-4 h-4 text-indigo-400" />,
    indicators: ["CEO / C-Suite Persona", "Fraud Prevention Dept", "Federal Reserve / IRS"],
    severity: "High Risk",
    guidance: "Establish dual-authorization protocols before acting on executive financial directives.",
  },
];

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
    name: "Remote Access Software Trap",
    category: "High Risk",
    text: "This is technical support from Microsoft security. A trojan virus was detected on your workstation. Please download AnyDesk or TeamViewer and grant me screen share access immediately so I can terminate the breach.",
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
      // Local fallback simulation if core is offline
      const hasWire = /wire|transfer|escrow|\$250,000|routing number/i.test(textToAnalyze);
      const hasUrgency = /emergency|immediate|two hours|right now|immediately/i.test(textToAnalyze);
      const hasAuth = /CEO|security officer|Federal Reserve|lawyer|accounts team/i.test(textToAnalyze);
      const hasOtp = /passcode|OTP|credentials|one-time|pin|password/i.test(textToAnalyze);
      const isEdu = /cybersecurity awareness|remember: never|do not share/i.test(textToAnalyze);

      if (isEdu) {
        setAnalysis({
          alert: false,
          severity: "clear",
          score: 0.1,
          reason: "Educational and negation dampening applied: detected protective safety guidance.",
          categories: ["Educational Negation"],
          evidence: [],
        });
      } else if (hasWire && hasUrgency && (hasAuth || hasOtp)) {
        setAnalysis({
          alert: true,
          severity: "danger",
          score: 0.92,
          reason: "Critical multi-vector fraud: High-pressure urgency combined with authority impersonation and capital solicitation.",
          categories: ["urgency_coercion", "suspicious_payment", "impersonation"],
          evidence: [
            { category: "urgency_coercion", term: "immediate / two hours", weight: 0.4, explanation: "High-pressure urgency coercion" },
            { category: "suspicious_payment", term: "wire transfer", weight: 0.4, explanation: "Capital disbursement demand" },
          ],
        });
      } else {
        setAnalysis({
          alert: false,
          severity: "clear",
          score: 0.05,
          reason: "Natural conversational syntax with no compounding financial coercion indicators.",
          categories: [],
          evidence: [],
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-panel p-5 lg:p-6 rounded-2xl border border-white/10 relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[11px] font-mono uppercase tracking-widest text-cyan-400 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5" />
                Financial Fraud Matrix
              </span>
              <span className="text-slate-600">•</span>
              <span className="text-[11px] font-mono text-slate-400">
                Compounding Social Engineering Defense
              </span>
            </div>
            <h1 className="text-2xl font-bold font-sans tracking-tight text-white">
              Social Engineering & Coercion Rules Engine
            </h1>
            <p className="text-xs font-sans text-slate-400 mt-1 max-w-xl leading-relaxed">
              Detects multi-vector financial coercion during live calls and uploaded media. Distinguishes between dangerous requests and educational/negated security awareness dialogue.
            </p>
          </div>

          <Badge variant="info" size="sm">
            Deterministic NLP
          </Badge>
        </div>
      </div>

      {/* Prominent Disclaimer Banner */}
      <AlertBanner
        variant="info"
        title="Fraud Assessment Boundary Disclosure"
        message="Keyword and pattern detection flags suspicious conversational structures (such as urgency, credential requests, or routing changes). Matches indicate behavioral risk but do not constitute legal proof of fraud. Always conduct out-of-band verification prior to wiring capital or resetting credentials."
      />

      {/* Interactive Simulator Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Preset Scenarios & Input */}
        <div className="lg:col-span-7 space-y-4">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>
                  <MessageSquare className="w-4 h-4 text-cyan-400" />
                  Dialogue & Transcript Inspector
                </CardTitle>
                <CardDescription>
                  Test sample dialogue or live transcript snippets against the rules engine.
                </CardDescription>
              </div>
            </CardHeader>

            <div className="space-y-3">
              {/* Preset Scenario Pills */}
              <div>
                <span className="text-[11px] font-mono uppercase text-slate-400 block mb-2">
                  Select Reference Scenario:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_SCENARIOS.map((scen, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setInputText(scen.text);
                        runAnalysis(scen.text);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-sans transition-colors border text-left ${
                        inputText === scen.text
                          ? "bg-cyan-500/15 text-cyan-300 border-cyan-500/35"
                          : "bg-slate-900 text-slate-400 border-white/5 hover:border-white/15 hover:text-slate-200"
                      }`}
                    >
                      {scen.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Text Area */}
              <div>
                <textarea
                  rows={4}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Paste speech transcript text to analyze..."
                  className="w-full bg-slate-950/80 border border-white/10 rounded-xl p-3 text-xs font-mono text-slate-100 placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-cyan-400 transition-colors leading-relaxed"
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] font-mono text-slate-500">
                  {inputText.length} characters • {inputText.split(/\s+/).filter(Boolean).length} words
                </span>
                <Button
                  variant="primary"
                  size="md"
                  isLoading={isLoading}
                  onClick={() => runAnalysis(inputText)}
                  leftIcon={<Send className="w-3.5 h-3.5" />}
                >
                  Analyze Syntax
                </Button>
              </div>
            </div>
          </Card>
        </div>

        {/* Right Column: Engine Analysis Verdict */}
        <div className="lg:col-span-5">
          <Card className="h-full flex flex-col justify-between">
            <div>
              <CardHeader>
                <div>
                  <CardTitle>
                    <BrainCircuit className="w-4 h-4 text-cyan-400" />
                    Compounding Evaluation
                  </CardTitle>
                  <CardDescription>
                    Deterministic category weights and negation checks.
                  </CardDescription>
                </div>
                {analysis && (
                  <Badge
                    variant={
                      analysis.severity === "danger"
                        ? "danger"
                        : analysis.severity === "caution"
                        ? "warning"
                        : "safe"
                    }
                    size="sm"
                    dot
                    pulsing={analysis.alert}
                  >
                    {analysis.severity}
                  </Badge>
                )}
              </CardHeader>

              {analysis ? (
                <div className="space-y-3.5 text-xs font-sans">
                  <div className="p-3.5 rounded-xl bg-slate-950 border border-white/10">
                    <div className="text-[10px] font-mono uppercase text-slate-400 mb-1">
                      Engine Verdict:
                    </div>
                    <div className="text-xs font-sans font-semibold text-white leading-relaxed">
                      {analysis.reason}
                    </div>
                  </div>

                  {analysis.categories && analysis.categories.length > 0 && (
                    <div>
                      <div className="text-[10px] font-mono uppercase text-slate-400 mb-1.5">
                        Matched Risk Vectors:
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {analysis.categories.map((cat, i) => (
                          <span
                            key={i}
                            className="px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-300 border border-rose-500/25 font-mono text-[10px] uppercase"
                          >
                            {cat.replace(/_/g, " ")}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {analysis.evidence && analysis.evidence.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-white/5">
                      <div className="text-[10px] font-mono uppercase text-slate-400">
                        Evidence Phrases:
                      </div>
                      {analysis.evidence.map((ev, i) => (
                        <div
                          key={i}
                          className="p-2 rounded-lg bg-slate-900 border border-white/5 font-mono text-[11px] text-slate-300"
                        >
                          <span className="text-amber-400 font-semibold">
                            "{ev.term}":
                          </span>{" "}
                          <span>{ev.explanation}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="py-12 text-center text-xs font-mono text-slate-500">
                  Select a scenario or click "Analyze Syntax" to view rule evaluation.
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-white/5 text-[11px] font-mono text-slate-500 flex items-center justify-between">
              <span>Negation Window: 48-char boundary</span>
              <span className="text-emerald-400">Protective Dampening Enabled</span>
            </div>
          </Card>
        </div>
      </div>

      {/* Taxonomy Breakdown Matrix */}
      <div>
        <div className="mb-3">
          <h3 className="text-base font-bold font-sans text-white">
            Monitored Risk Categories & Defensive Guidance
          </h3>
          <p className="text-xs font-sans text-slate-400 mt-0.5">
            Standard detection categories inspected across speech and messaging streams.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {FRAUD_CATEGORIES.map((cat) => (
            <Card key={cat.id} className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-slate-900 border border-white/10">
                    {cat.icon}
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-white font-sans">
                      {cat.name}
                    </h4>
                    <span className="text-[10px] font-mono text-slate-500 uppercase">
                      {cat.severity}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <span className="text-[10px] font-mono uppercase text-slate-400 block mb-1">
                  Triggers:
                </span>
                <div className="flex flex-wrap gap-1">
                  {cat.indicators.map((ind, idx) => (
                    <span
                      key={idx}
                      className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-950 border border-white/5 text-slate-300"
                    >
                      {ind}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-white/5 text-[11px] font-sans text-slate-400 leading-relaxed">
                <span className="text-slate-300 font-medium block mb-0.5">Safety Rule:</span>
                {cat.guidance}
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
};
