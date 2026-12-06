import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  FileCheck2,
  GitBranch,
  HelpCircle,
  Layers,
  LayoutDashboard,
  Lock,
  Play,
  ShieldCheck,
  Sparkles,
  Workflow,
} from "lucide-react";
import { SpotlightCard } from "./ui/SpotlightCard";

interface LandingPageProps {
  onAnalyzeProject: () => void;
  onOpenDashboard: () => void;
}

interface DemoScenario {
  id: string;
  label: string;
  request: string;
  readiness: number;
  risk: number;
  confirmed: { text: string; quote: string }[];
  unclear: { phrase: string; reason: string }[];
  missing: string[];
  questions: string[];
}

const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: "bakery",
    label: "Bakery Ordering Site",
    request:
      "We need a modern website for our bakery that lets customers order cakes online and pay with Stripe. Needs to be fast and ready ASAP.",
    readiness: 42,
    risk: 64,
    confirmed: [
      { text: "Online cake ordering flow", quote: "lets customers order cakes online" },
      { text: "Stripe payment integration", quote: "pay with Stripe" },
    ],
    unclear: [
      { phrase: "modern website", reason: "No visual style, brand guidelines, or reference sites provided." },
      { phrase: "fast & ready ASAP", reason: "Subjective speed and no target calendar launch date." },
    ],
    missing: ["Project budget range", "Pickup vs. local delivery rules", "Required pages (Menu, About, Contact)"],
    questions: [
      "What is your target launch date and budget range?",
      "Will customers pick up cakes in-store or require local delivery?",
      "Which pages and product categories are needed for launch?",
    ],
  },
  {
    id: "saas",
    label: "SaaS Analytics MVP",
    request:
      "Build a flexible B2B analytics dashboard with team login and CSV export. We'll add additional features later as needed, with unlimited revisions on the UI.",
    readiness: 35,
    risk: 84,
    confirmed: [
      { text: "Team authentication / login", quote: "team login" },
      { text: "CSV data export", quote: "CSV export" },
    ],
    unclear: [
      { phrase: "flexible", reason: "Data sources, chart types, and role permissions are undefined." },
      { phrase: "unlimited revisions", reason: "Uncapped design iterations create severe scope-creep risk." },
    ],
    missing: ["Data source / API integration specs", "User roles & permissions matrix", "Target launch milestone"],
    questions: [
      "Which data sources or APIs will feed the analytics dashboard?",
      "Can we cap UI revisions to 2 structured rounds per milestone?",
      "Which user roles (Admin, Member, Viewer) are required for Phase 1?",
    ],
  },
  {
    id: "agency",
    label: "Marketing Redesign",
    request:
      "We want to redesign our company site to look like similar websites in fintech. Easy to use, mobile-friendly, and launch by June 30 with a $6,000 budget.",
    readiness: 68,
    risk: 38,
    confirmed: [
      { text: "Target launch date: June 30", quote: "launch by June 30" },
      { text: "Approved budget: $6,000", quote: "$6,000 budget" },
      { text: "Mobile-friendly responsive layout", quote: "mobile-friendly" },
    ],
    unclear: [
      { phrase: "similar websites in fintech", reason: "Specific reference URLs and desired features are not named." },
      { phrase: "easy to use", reason: "No concrete UX or accessibility benchmark defined." },
    ],
    missing: ["Exact page count & copywriting owner", "CMS preference (WordPress, Webflow, Custom)"],
    questions: [
      "Which 2–3 fintech reference websites best match your vision?",
      "Who will provide the final copy and brand assets?",
    ],
  },
];

const RISK_PHRASES = [
  {
    phrase: "Modern",
    weight: "+8 pts",
    why: "Subjective aesthetic term with no measurable acceptance criteria—often causes multiple design rejections.",
  },
  {
    phrase: "ASAP",
    weight: "+14 pts",
    why: "Creates unspoken urgency without an agreed calendar date, leading to rushed QA and perceived delays.",
  },
  {
    phrase: "Flexible",
    weight: "+12 pts",
    why: "Frequently masks undecided requirements and invites mid-sprint pivots without change orders.",
  },
  {
    phrase: "Unlimited revisions",
    weight: "+22 pts",
    why: "Removes all boundaries on design and engineering iterations, eroding project margin.",
  },
];

const FAQS = [
  {
    q: "What is BriefReady?",
    a: "BriefReady is an AI-powered requirement intelligence and scope-control platform that turns messy client messages into verified, versioned project briefs.",
  },
  {
    q: "Who should use BriefReady?",
    a: "Freelancers, digital agencies, and product teams who want to eliminate guesswork, align with clients faster, and prevent scope creep before writing code.",
  },
  {
    q: "How does AI analyze client requirements?",
    a: "Google Gemini extracts structured requirements, ambiguous phrases, missing details, and open decisions—then a deterministic Python validator verifies every claim.",
  },
  {
    q: "Does BriefReady invent requirements?",
    a: "Never. Every Confirmed Requirement must match an exact verbatim quotation in the client's original text. Unverified assumptions are automatically downgraded.",
  },
  {
    q: "What is the Readiness Score?",
    a: "A transparent 0–100 score based on confirmed details vs. critical, important, and optional gaps (0–39 Not ready, 40–74 Needs clarification, 75–100 Ready to plan).",
  },
  {
    q: "How does Scope Risk detection work?",
    a: "Scope Risk Score (0–100) scans for high-risk phrases (like 'ASAP', 'flexible', 'unlimited revisions') and unresolved critical gaps, populating an editable Risk Register.",
  },
  {
    q: "Can I update a project after receiving client replies?",
    a: "Yes. Paste the client's reply into the Client Reply Loop to verify new answers, preview score changes, and append a new immutable Living Brief version (v2, v3...).",
  },
  {
    q: "Can I export project briefs?",
    a: "Yes. Export full Living Brief audit trails (JSON), Risk Registers (CSV & PDF/Print), and interactive Workflow Diagrams (PNG, SVG, PDF, JSON).",
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  onAnalyzeProject,
  onOpenDashboard,
}) => {
  // Interactive Hero state
  const [heroTab, setHeroTab] = useState<"confirmed" | "unclear" | "missing" | "pending">("confirmed");

  // Interactive Product Demo state
  const [demoId, setDemoId] = useState<string>("bakery");
  const [demoAnalyzed, setDemoAnalyzed] = useState(true);
  const [demoLoading, setDemoLoading] = useState(false);
  const [demoLens, setDemoLens] = useState<"confirmed" | "unclear" | "missing" | "questions">("confirmed");
  const activeDemo = DEMO_SCENARIOS.find((s) => s.id === demoId) || DEMO_SCENARIOS[0];

  // Feature 1: Requirement Intelligence clickable card
  const [activeIntel, setActiveIntel] = useState<number>(0);

  // Feature 2: Animated circular readiness score on viewport entry
  const [scoreDisplay, setScoreDisplay] = useState(0);
  const scoreRef = useRef<HTMLDivElement>(null);

  // Feature 3: Risk Radar selected phrase
  const [activeRiskPhrase, setActiveRiskPhrase] = useState(0);

  // Feature 4: Living Brief version toggle
  const [briefVersion, setBriefVersion] = useState<1 | 2 | 3>(2);

  // Feature 5: Interactive Decision Card
  const [selectedPlatform, setSelectedPlatform] = useState<"WordPress" | "Shopify" | "Custom React">("Shopify");
  const [decisionApproved, setDecisionApproved] = useState(false);

  // Feature 6: Workflow node selection
  const [activeWfNode, setActiveWfNode] = useState<string>("Checkout");

  // FAQ
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [legalNotice, setLegalNotice] = useState<string | null>(null);

  useEffect(() => {
    const el = scoreRef.current;
    if (!el) return;
    const target = 82;
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting) return;
        if (prefersReduced) {
          setScoreDisplay(target);
          observer.disconnect();
          return;
        }
        let current = 0;
        const step = () => {
          current += 3;
          if (current >= target) {
            setScoreDisplay(target);
          } else {
            setScoreDisplay(current);
            requestAnimationFrame(step);
          }
        };
        requestAnimationFrame(step);
        observer.disconnect();
      },
      { threshold: 0.3 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handleRunDemo = (id: string) => {
    setDemoId(id);
    setDemoLoading(true);
    setDemoAnalyzed(false);
    window.setTimeout(() => {
      setDemoLoading(false);
      setDemoAnalyzed(true);
    }, 320);
  };

  return (
    <div className="relative overflow-x-clip">
      {/* Subtle layered ambient background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[520px] opacity-35"
        style={{
          background:
            "radial-gradient(ellipse 70% 55% at 50% 0%, rgba(99, 102, 241, 0.22), transparent 70%)",
        }}
      />

      {/* 1. HERO SECTION */}
      <section className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-12 sm:pt-20 pb-16 space-y-12">
        <div className="text-center max-w-3xl mx-auto space-y-5">
          <div
            className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full border text-xs font-medium"
            style={{
              backgroundColor: "var(--color-surface)",
              borderColor: "var(--color-border)",
              color: "var(--color-ink-secondary)",
            }}
          >
            <Sparkles className="w-3.5 h-3.5" style={{ color: "var(--color-accent)" }} />
            Built for freelancers, agencies &amp; product teams.
          </div>

          <h1
            className="text-3xl sm:text-5xl lg:text-[54px] font-semibold tracking-tight leading-[1.12]"
            style={{ color: "var(--color-ink)" }}
          >
            Turn Vague Client Requests Into Clear Project Plans.
          </h1>

          <p
            className="text-base sm:text-lg leading-relaxed max-w-2xl mx-auto"
            style={{ color: "var(--color-ink-muted)" }}
          >
            Stop guessing what clients mean. Analyze requirements, uncover missing details, manage scope risks, and turn unclear requests into actionable project briefs.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onAnalyzeProject}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-medium text-white shadow-sm transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer"
              style={{ backgroundColor: "var(--color-accent)" }}
            >
              Analyze a Project
              <ArrowRight className="w-4 h-4" />
            </button>
            <a
              href="#features"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border text-sm font-medium transition-colors duration-150 cursor-pointer"
              style={{
                backgroundColor: "var(--color-surface)",
                borderColor: "var(--color-border)",
                color: "var(--color-ink)",
              }}
            >
              Explore Features
            </a>
            <button
              type="button"
              onClick={onOpenDashboard}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border text-sm font-medium cursor-pointer"
              style={{
                backgroundColor: "var(--color-surface)",
                borderColor: "var(--color-border)",
                color: "var(--color-ink-secondary)",
              }}
            >
              <LayoutDashboard className="w-4 h-4" />
              Dashboard
            </button>
          </div>
        </div>

        {/* Interactive Hero Visualization */}
        <div
          className="rounded-2xl border p-4 sm:p-6 shadow-md backdrop-blur-sm"
          style={{
            backgroundColor: "var(--color-glass-surface)",
            borderColor: "var(--color-border)",
          }}
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Left: Messy Client Request */}
            <div
              className="lg:col-span-5 p-5 rounded-xl border flex flex-col justify-between gap-4"
              style={{
                backgroundColor: "var(--color-surface)",
                borderColor: "var(--color-border)",
              }}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold uppercase tracking-wider" style={{ color: "var(--color-ink-muted)" }}>
                    Raw Client Message
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[11px]" style={{ backgroundColor: "var(--color-unclear-bg)", color: "var(--color-unclear-ink)" }}>
                    Unstructured
                  </span>
                </div>
                <p className="text-sm sm:text-base leading-relaxed" style={{ color: "var(--color-ink)" }}>
                  &ldquo;We need a{" "}
                  <mark className="px-1 rounded" style={{ backgroundColor: "var(--color-unclear-bg)", color: "var(--color-unclear-ink)" }}>
                    modern
                  </mark>{" "}
                  website that&apos;s{" "}
                  <mark className="px-1 rounded" style={{ backgroundColor: "var(--color-unclear-bg)", color: "var(--color-unclear-ink)" }}>
                    fast
                  </mark>
                  ,{" "}
                  <mark className="px-1 rounded" style={{ backgroundColor: "var(--color-unclear-bg)", color: "var(--color-unclear-ink)" }}>
                    easy to use
                  </mark>
                  , and should be ready{" "}
                  <mark className="px-1 rounded" style={{ backgroundColor: "var(--color-missing-bg)", color: "var(--color-missing-ink)" }}>
                    ASAP
                  </mark>
                  .&rdquo;
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-3 border-t" style={{ borderColor: "var(--color-border)" }}>
                <div className="p-3 rounded-lg" style={{ backgroundColor: "var(--color-surface-raised)" }}>
                  <div className="text-[11px] uppercase tracking-wider" style={{ color: "var(--color-ink-muted)" }}>
                    Readiness Score
                  </div>
                  <div className="text-xl font-semibold mt-0.5" style={{ color: "var(--color-missing-ink)" }}>
                    28 / 100
                  </div>
                </div>
                <div className="p-3 rounded-lg" style={{ backgroundColor: "var(--color-surface-raised)" }}>
                  <div className="text-[11px] uppercase tracking-wider" style={{ color: "var(--color-ink-muted)" }}>
                    Scope Risk
                  </div>
                  <div className="text-xl font-semibold mt-0.5" style={{ color: "var(--color-missing-ink)" }}>
                    72 / 100
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Structured AI Analysis */}
            <div
              className="lg:col-span-7 p-5 rounded-xl border space-y-4"
              style={{
                backgroundColor: "var(--color-surface)",
                borderColor: "var(--color-border)",
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--color-ink-muted)" }}>
                  Verified BriefReady Breakdown
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: "confirmed", label: "Confirmed (1)" },
                      { id: "unclear", label: "Unclear (3)" },
                      { id: "missing", label: "Missing (3)" },
                      { id: "pending", label: "Decisions (2)" },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setHeroTab(t.id)}
                      className="px-2.5 py-1 rounded-lg text-xs font-medium transition-colors duration-150 cursor-pointer"
                      style={{
                        backgroundColor: heroTab === t.id ? "var(--color-accent)" : "var(--color-surface-raised)",
                        color: heroTab === t.id ? "#ffffff" : "var(--color-ink-muted)",
                      }}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="min-h-[120px] space-y-2 text-xs">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={heroTab}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                    className="space-y-2"
                  >
                    {heroTab === "confirmed" && (
                      <div className="p-3 rounded-lg border space-y-1" style={{ backgroundColor: "var(--color-confirmed-bg)", borderColor: "var(--color-confirmed-border)", color: "var(--color-confirmed-ink)" }}>
                        <div className="font-semibold">Website build requested</div>
                        <div className="italic opacity-90">Quote: &ldquo;We need a modern website&rdquo;</div>
                      </div>
                    )}
                    {heroTab === "unclear" && (
                      <div className="space-y-2">
                        <div className="p-2.5 rounded-lg border" style={{ backgroundColor: "var(--color-unclear-bg)", borderColor: "var(--color-unclear-border)", color: "var(--color-unclear-ink)" }}>
                          <strong>&ldquo;modern&rdquo;</strong> — Aesthetic style &amp; brand guidelines undefined.
                        </div>
                        <div className="p-2.5 rounded-lg border" style={{ backgroundColor: "var(--color-unclear-bg)", borderColor: "var(--color-unclear-border)", color: "var(--color-unclear-ink)" }}>
                          <strong>&ldquo;fast&rdquo; &amp; &ldquo;easy to use&rdquo;</strong> — No measurable performance or UX criteria.
                        </div>
                      </div>
                    )}
                    {heroTab === "missing" && (
                      <div className="space-y-2">
                        <div className="p-2.5 rounded-lg border" style={{ backgroundColor: "var(--color-missing-bg)", borderColor: "var(--color-missing-border)", color: "var(--color-missing-ink)" }}>
                          <strong>Critical:</strong> Budget range, target launch date (&ldquo;ASAP&rdquo;), and required pages.
                        </div>
                      </div>
                    )}
                    {heroTab === "pending" && (
                      <div className="p-3 rounded-lg border" style={{ backgroundColor: "var(--color-pending-bg)", borderColor: "var(--color-pending-border)", color: "var(--color-pending-ink)" }}>
                        <strong>Website Platform &amp; CMS:</strong> WordPress vs. Shopify vs. Custom React awaiting client approval.
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>

              <div className="pt-2 border-t text-xs" style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}>
                <strong>Suggested Clarification:</strong> &ldquo;What is your target launch date, budget range, and core page list?&rdquo;
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. INTERACTIVE PRODUCT DEMO */}
      <section id="demo" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-6">
        <div className="text-center space-y-2">
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium border" style={{ backgroundColor: "var(--color-surface)", borderColor: "var(--color-border)", color: "var(--color-accent)" }}>
            Interactive Demo · Predefined Sample Data
          </span>
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight" style={{ color: "var(--color-ink)" }}>
            See clarity happen.
          </h2>
          <p className="text-sm max-w-xl mx-auto" style={{ color: "var(--color-ink-muted)" }}>
            Select a sample client request below to preview how BriefReady structures requirements and surfaces hidden risks.
          </p>
        </div>

        <div className="rounded-2xl border p-5 sm:p-6 space-y-5" style={{ backgroundColor: "var(--color-surface)", borderColor: "var(--color-border)" }}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {DEMO_SCENARIOS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleRunDemo(s.id)}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors duration-150 cursor-pointer"
                  style={{
                    backgroundColor: demoId === s.id ? "var(--color-surface-subtle)" : "var(--color-surface-raised)",
                    borderColor: demoId === s.id ? "var(--color-accent)" : "var(--color-border)",
                    color: demoId === s.id ? "var(--color-accent)" : "var(--color-ink-secondary)",
                  }}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => handleRunDemo(demoId)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium text-white cursor-pointer"
              style={{ backgroundColor: "var(--color-accent)" }}
            >
              <Play className="w-3.5 h-3.5" />
              Analyze Sample
            </button>
          </div>

          <div className="p-4 rounded-xl border text-sm" style={{ backgroundColor: "var(--color-surface-raised)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}>
            &ldquo;{activeDemo.request}&rdquo;
          </div>

          {demoLoading ? (
            <div className="h-36 rounded-xl animate-pulse" style={{ backgroundColor: "var(--color-surface-raised)" }} />
          ) : (
            demoAnalyzed && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        { id: "confirmed", label: `Confirmed (${activeDemo.confirmed.length})` },
                        { id: "unclear", label: `Unclear (${activeDemo.unclear.length})` },
                        { id: "missing", label: `Missing (${activeDemo.missing.length})` },
                        { id: "questions", label: `Questions (${activeDemo.questions.length})` },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setDemoLens(tab.id)}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                        style={{
                          backgroundColor: demoLens === tab.id ? "var(--color-accent)" : "var(--color-surface-raised)",
                          color: demoLens === tab.id ? "#ffffff" : "var(--color-ink-muted)",
                        }}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                  <div className="text-xs font-medium" style={{ color: "var(--color-ink-muted)" }}>
                    Readiness: <strong style={{ color: "var(--color-ink)" }}>{activeDemo.readiness}/100</strong> · Scope Risk: <strong style={{ color: "var(--color-ink)" }}>{activeDemo.risk}/100</strong>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  {demoLens === "confirmed" &&
                    activeDemo.confirmed.map((c) => (
                      <div key={c.text} className="p-3 rounded-lg border" style={{ backgroundColor: "var(--color-confirmed-bg)", borderColor: "var(--color-confirmed-border)", color: "var(--color-confirmed-ink)" }}>
                        <div className="font-semibold">{c.text}</div>
                        <div className="italic mt-0.5">Quote: &ldquo;{c.quote}&rdquo;</div>
                      </div>
                    ))}
                  {demoLens === "unclear" &&
                    activeDemo.unclear.map((u) => (
                      <div key={u.phrase} className="p-3 rounded-lg border" style={{ backgroundColor: "var(--color-unclear-bg)", borderColor: "var(--color-unclear-border)", color: "var(--color-unclear-ink)" }}>
                        <div className="font-semibold">&ldquo;{u.phrase}&rdquo;</div>
                        <div className="mt-0.5">{u.reason}</div>
                      </div>
                    ))}
                  {demoLens === "missing" &&
                    activeDemo.missing.map((m) => (
                      <div key={m} className="p-3 rounded-lg border" style={{ backgroundColor: "var(--color-missing-bg)", borderColor: "var(--color-missing-border)", color: "var(--color-missing-ink)" }}>
                        {m}
                      </div>
                    ))}
                  {demoLens === "questions" &&
                    activeDemo.questions.map((q) => (
                      <div key={q} className="p-3 rounded-lg border" style={{ backgroundColor: "var(--color-pending-bg)", borderColor: "var(--color-pending-border)", color: "var(--color-pending-ink)" }}>
                        {q}
                      </div>
                    ))}
                </div>
              </div>
            )
          )}
        </div>
      </section>

      {/* 3. HOW IT WORKS (4 Steps) */}
      <section id="how-it-works" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-8">
        <div className="text-center space-y-2">
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight" style={{ color: "var(--color-ink)" }}>
            How BriefReady Works
          </h2>
          <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>
            A structured four-step workflow from raw message to signed-off scope.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 relative">
          {[
            { num: "01", title: "Paste the Request", desc: "Drop in any email, Slack message, or RFP." },
            { num: "02", title: "AI Analyzes Requirements", desc: "Gemini extracts facts and Python verifies every quote." },
            { num: "03", title: "Identify Risks & Gaps", desc: "Surface ambiguous words, missing specs, and open choices." },
            { num: "04", title: "Generate Clear Brief", desc: "Produce a versioned 13-field brief, risk register, and workflow." },
          ].map((s, idx) => (
            <SpotlightCard key={s.num} delay={idx * 0.06} className="p-5 space-y-2">
              <span className="font-mono text-xs font-semibold" style={{ color: "var(--color-accent)" }}>
                STEP {s.num}
              </span>
              <h3 className="font-semibold text-sm" style={{ color: "var(--color-ink)" }}>
                {s.title}
              </h3>
              <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                {s.desc}
              </p>
            </SpotlightCard>
          ))}
        </div>
      </section>

      {/* 4. FEATURE SHOWCASE (6 Interactive Visualizations) */}
      <section id="features" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-10">
        <div className="text-center space-y-2">
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight" style={{ color: "var(--color-ink)" }}>
            Built for Scope Ownership &amp; Risk Control
          </h2>
          <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>
            Explore the six core capabilities that separate BriefReady from generic AI summarizers.
          </p>
        </div>

        {/* Feature 1: Requirement Intelligence */}
        <div className="p-6 rounded-2xl border space-y-4" style={{ backgroundColor: "var(--color-surface)", borderColor: "var(--color-border)" }}>
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4" style={{ color: "var(--color-accent)" }} />
            <h3 className="font-semibold text-base" style={{ color: "var(--color-ink)" }}>
              1. Requirement Intelligence (Click any lens)
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              {
                title: "Confirmed Requirements",
                icon: <CheckCircle2 className="w-4 h-4" />,
                bg: "var(--color-confirmed-bg)",
                ink: "var(--color-confirmed-ink)",
                detail: "Backed by an exact verbatim quote traced to character offsets in the original message.",
              },
              {
                title: "Unclear Statements",
                icon: <HelpCircle className="w-4 h-4" />,
                bg: "var(--color-unclear-bg)",
                ink: "var(--color-unclear-ink)",
                detail: "Flags subjective descriptors ('modern', 'fast') and explains what measurable criteria are needed.",
              },
              {
                title: "Missing Information",
                icon: <AlertCircle className="w-4 h-4" />,
                bg: "var(--color-missing-bg)",
                ink: "var(--color-missing-ink)",
                detail: "Surfaces absent budget, deadlines, pages, and integrations ranked Critical, Important, or Optional.",
              },
              {
                title: "Decisions Pending",
                icon: <Sparkles className="w-4 h-4" />,
                bg: "var(--color-pending-bg)",
                ink: "var(--color-pending-ink)",
                detail: "Captures platform, auth, and scope choices awaiting explicit client sign-off.",
              },
            ].map((card, idx) => (
              <button
                key={card.title}
                type="button"
                onClick={() => setActiveIntel(idx)}
                className="text-left p-4 rounded-xl border space-y-2 transition-all duration-150 cursor-pointer"
                style={{
                  backgroundColor: activeIntel === idx ? card.bg : "var(--color-surface-raised)",
                  borderColor: activeIntel === idx ? "var(--color-accent)" : "var(--color-border)",
                  color: activeIntel === idx ? card.ink : "var(--color-ink)",
                }}
              >
                <div className="flex items-center gap-2 font-semibold text-xs">
                  {card.icon}
                  {card.title}
                </div>
                <p className="text-xs opacity-90">{card.detail}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Feature 2 (Readiness Score) + Feature 3 (Scope Risk Radar) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div ref={scoreRef} className="p-6 rounded-2xl border space-y-4" style={{ backgroundColor: "var(--color-surface)", borderColor: "var(--color-border)" }}>
            <h3 className="font-semibold text-base" style={{ color: "var(--color-ink)" }}>
              2. Explainable Readiness Score
            </h3>
            <div className="flex items-center gap-6">
              <div className="relative w-28 h-28 shrink-0">
                <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                  <circle cx="50" cy="50" r="42" fill="none" stroke="var(--color-surface-raised)" strokeWidth="10" />
                  <circle
                    cx="50"
                    cy="50"
                    r="42"
                    fill="none"
                    stroke="var(--color-accent)"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={`${(scoreDisplay / 100) * 264} 264`}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-bold" style={{ color: "var(--color-ink)" }}>{scoreDisplay}</span>
                  <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>READY</span>
                </div>
              </div>
              <div className="space-y-1.5 text-xs" style={{ color: "var(--color-ink-secondary)" }}>
                <div className="font-semibold" style={{ color: "var(--color-confirmed-ink)" }}>Category: Ready to Plan (75–100)</div>
                <div>• Confirmed Budget &amp; Timeline (+30 pts)</div>
                <div>• Core Deliverables Defined (+28 pts)</div>
                <div>• Platform Decision Approved (+24 pts)</div>
              </div>
            </div>
          </div>

          <div className="p-6 rounded-2xl border space-y-4" style={{ backgroundColor: "var(--color-surface)", borderColor: "var(--color-border)" }}>
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-base" style={{ color: "var(--color-ink)" }}>
                3. Scope Risk Radar
              </h3>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium" style={{ backgroundColor: "var(--color-missing-bg)", color: "var(--color-missing-ink)" }}>
                High Risk · 68/100
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {RISK_PHRASES.map((rp, idx) => (
                <button
                  key={rp.phrase}
                  type="button"
                  onClick={() => setActiveRiskPhrase(idx)}
                  className="px-3 py-1.5 rounded-lg border text-xs font-mono cursor-pointer"
                  style={{
                    backgroundColor: activeRiskPhrase === idx ? "var(--color-missing-bg)" : "var(--color-surface-raised)",
                    borderColor: activeRiskPhrase === idx ? "var(--color-missing-border)" : "var(--color-border)",
                    color: activeRiskPhrase === idx ? "var(--color-missing-ink)" : "var(--color-ink)",
                  }}
                >
                  &ldquo;{rp.phrase}&rdquo; ({rp.weight})
                </button>
              ))}
            </div>
            <p className="text-xs p-3 rounded-lg border" style={{ backgroundColor: "var(--color-surface-raised)", borderColor: "var(--color-border)", color: "var(--color-ink-secondary)" }}>
              <strong>Why &ldquo;{RISK_PHRASES[activeRiskPhrase].phrase}&rdquo; is risky:</strong> {RISK_PHRASES[activeRiskPhrase].why}
            </p>
          </div>
        </div>

        {/* Feature 4 (Living Brief) + Feature 5 (Interactive Decision Cards) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-6 rounded-2xl border space-y-4" style={{ backgroundColor: "var(--color-surface)", borderColor: "var(--color-border)" }}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <GitBranch className="w-4 h-4" style={{ color: "var(--color-accent)" }} />
                <h3 className="font-semibold text-base" style={{ color: "var(--color-ink)" }}>
                  4. Living Project Brief
                </h3>
              </div>
              <div className="flex gap-1">
                {([1, 2, 3] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setBriefVersion(v)}
                    className="px-2.5 py-1 rounded text-xs font-mono cursor-pointer"
                    style={{
                      backgroundColor: briefVersion === v ? "var(--color-accent)" : "var(--color-surface-raised)",
                      color: briefVersion === v ? "#ffffff" : "var(--color-ink-muted)",
                    }}
                  >
                    v{v}
                  </button>
                ))}
              </div>
            </div>
            <div className="p-3.5 rounded-xl border space-y-1.5 text-xs font-mono" style={{ backgroundColor: "var(--color-surface-raised)", borderColor: "var(--color-border)" }}>
              {briefVersion === 1 && (
                <>
                  <div style={{ color: "var(--color-missing-ink)" }}>- Budget: Missing</div>
                  <div style={{ color: "var(--color-missing-ink)" }}>- Timeline: Missing (&ldquo;ASAP&rdquo;)</div>
                  <div style={{ color: "var(--color-unclear-ink)" }}>~ Delivery: Unknown</div>
                </>
              )}
              {briefVersion === 2 && (
                <>
                  <div style={{ color: "var(--color-confirmed-ink)" }}>+ Budget confirmed: ₹2,50,000</div>
                  <div style={{ color: "var(--color-confirmed-ink)" }}>+ Timeline confirmed: December 20</div>
                  <div style={{ color: "var(--color-unclear-ink)" }}>~ Delivery: Pickup only</div>
                </>
              )}
              {briefVersion === 3 && (
                <>
                  <div style={{ color: "var(--color-confirmed-ink)" }}>+ Platform approved: Shopify</div>
                  <div style={{ color: "var(--color-confirmed-ink)" }}>+ Readiness Score: 86/100 (Ready)</div>
                </>
              )}
            </div>
          </div>

          <div className="p-6 rounded-2xl border space-y-4" style={{ backgroundColor: "var(--color-surface)", borderColor: "var(--color-border)" }}>
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-base" style={{ color: "var(--color-ink)" }}>
                5. Interactive Decision Cards
              </h3>
              <span
                className="px-2.5 py-0.5 rounded-full text-[11px] font-medium"
                style={{
                  backgroundColor: decisionApproved ? "var(--color-confirmed-bg)" : "var(--color-pending-bg)",
                  color: decisionApproved ? "var(--color-confirmed-ink)" : "var(--color-pending-ink)",
                }}
              >
                {decisionApproved ? "Approved by Client" : "Awaiting Client Approval"}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(["WordPress", "Shopify", "Custom React"] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => {
                    setSelectedPlatform(opt);
                    setDecisionApproved(false);
                  }}
                  className="p-2.5 rounded-lg border text-xs font-medium flex items-center justify-between cursor-pointer"
                  style={{
                    backgroundColor: selectedPlatform === opt ? "var(--color-surface-subtle)" : "var(--color-surface-raised)",
                    borderColor: selectedPlatform === opt ? "var(--color-accent)" : "var(--color-border)",
                    color: "var(--color-ink)",
                  }}
                >
                  <span>{opt}</span>
                  {selectedPlatform === opt && <Check className="w-3.5 h-3.5" style={{ color: "var(--color-accent)" }} />}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between text-xs">
              <span style={{ color: "var(--color-ink-muted)" }}>
                Selected: <strong>{selectedPlatform}</strong>
              </span>
              <button
                type="button"
                onClick={() => setDecisionApproved((v) => !v)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-white cursor-pointer"
                style={{ backgroundColor: decisionApproved ? "var(--color-confirmed-ink)" : "var(--color-accent)" }}
              >
                {decisionApproved ? "Approved ✓" : "Simulate Client Approval"}
              </button>
            </div>
          </div>
        </div>

        {/* Feature 6: Workflow Visualization */}
        <div className="p-6 rounded-2xl border space-y-4" style={{ backgroundColor: "var(--color-surface)", borderColor: "var(--color-border)" }}>
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <Workflow className="w-4 h-4" style={{ color: "var(--color-accent)" }} />
              <h3 className="font-semibold text-base" style={{ color: "var(--color-ink)" }}>
                6. Interactive Workflow Visualization
              </h3>
            </div>
            <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
              Selected node: <strong>{activeWfNode}</strong> (click any node)
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 py-4">
            {[
              { name: "Browse Catalog", status: "Confirmed" },
              { name: "Select Cake", status: "Confirmed" },
              { name: "Checkout", status: "Confirmed (Stripe)" },
              { name: "Pickup vs Delivery?", status: "Decision Gate" },
            ].map((node, i, arr) => (
              <React.Fragment key={node.name}>
                <button
                  type="button"
                  onClick={() => setActiveWfNode(node.name)}
                  className="px-4 py-2.5 rounded-xl border text-xs font-medium transition-all duration-150 cursor-pointer"
                  style={{
                    backgroundColor: activeWfNode === node.name ? "var(--color-surface-subtle)" : "var(--color-surface-raised)",
                    borderColor: activeWfNode === node.name ? "var(--color-accent)" : "var(--color-border)",
                    color: "var(--color-ink)",
                  }}
                >
                  <div>{node.name}</div>
                  <div className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>{node.status}</div>
                </button>
                {i < arr.length - 1 && (
                  <ArrowRight className="w-4 h-4 hidden sm:block" style={{ color: "var(--color-accent)" }} />
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
      </section>

      {/* 5. TRUST SECTION (No Fabricated Metrics) */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <div className="p-6 sm:p-8 rounded-2xl border grid grid-cols-1 md:grid-cols-3 gap-6" style={{ backgroundColor: "var(--color-surface)", borderColor: "var(--color-border)" }}>
          {[
            { icon: <ShieldCheck className="w-5 h-5" />, title: "Zero Fabricated Scope", desc: "Python validation strips any assumption not grounded in the client's exact words." },
            { icon: <FileCheck2 className="w-5 h-5" />, title: "Auditable Version Trail", desc: "Every clarification round is saved as an immutable snapshot so nothing is lost." },
            { icon: <Lock className="w-5 h-5" />, title: "Private & Server-Validated", desc: "API keys remain server-side with isolated per-user workspaces." },
          ].map((t) => (
            <div key={t.title} className="space-y-2">
              <span style={{ color: "var(--color-accent)" }}>{t.icon}</span>
              <h3 className="font-semibold text-sm" style={{ color: "var(--color-ink)" }}>{t.title}</h3>
              <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{t.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 6. FAQ SECTION */}
      <section id="faq" className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-6">
        <h2 className="text-2xl sm:text-3xl font-semibold text-center tracking-tight" style={{ color: "var(--color-ink)" }}>
          Frequently Asked Questions
        </h2>
        <div className="space-y-2.5">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={item.q}
                className="rounded-xl border"
                style={{ backgroundColor: "var(--color-surface)", borderColor: "var(--color-border)" }}
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="w-full p-4 flex items-center justify-between text-left text-sm font-medium cursor-pointer"
                  style={{ color: "var(--color-ink)" }}
                >
                  <span>{item.q}</span>
                  <ChevronDown className={`w-4 h-4 transition-transform duration-150 ${isOpen ? "rotate-180" : ""}`} />
                </button>
                {isOpen && (
                  <div className="px-4 pb-4 text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 7. FINAL CTA */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-12">
        <div
          className="p-8 sm:p-12 rounded-2xl border text-center space-y-4"
          style={{
            background: "linear-gradient(135deg, rgba(67, 56, 202, 0.08), rgba(99, 102, 241, 0.14))",
            borderColor: "var(--color-border)",
          }}
        >
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight" style={{ color: "var(--color-ink)" }}>
            Start Every Project With Clarity.
          </h2>
          <p className="text-sm max-w-lg mx-auto" style={{ color: "var(--color-ink-muted)" }}>
            Understand the requirements before the development begins.
          </p>
          <button
            type="button"
            onClick={onAnalyzeProject}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-medium text-white shadow-sm cursor-pointer hover:opacity-95"
            style={{ backgroundColor: "var(--color-accent)" }}
          >
            Create Your First Project
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* 8. FOOTER */}
      <footer className="border-t py-10 mt-8" style={{ borderColor: "var(--color-border)", backgroundColor: "var(--color-surface)" }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs" style={{ color: "var(--color-ink-muted)" }}>
          <div className="flex items-center gap-2 font-semibold" style={{ color: "var(--color-ink)" }}>
            <Sparkles className="w-4 h-4" style={{ color: "var(--color-accent)" }} />
            <span>BriefReady</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <a href="#demo" className="hover:underline">Product</a>
            <a href="#features" className="hover:underline">Features</a>
            <a href="#how-it-works" className="hover:underline">How It Works</a>
            <a href="#faq" className="hover:underline">FAQ</a>
            <button type="button" onClick={() => setLegalNotice("Privacy: Client requests are analyzed server-side with store=False and isolated per user workspace.")} className="hover:underline cursor-pointer">
              Privacy
            </button>
            <button type="button" onClick={() => setLegalNotice("Terms: BriefReady provides requirement analysis and audit trails; final commercial scope sign-off remains with your team and client.")} className="hover:underline cursor-pointer">
              Terms
            </button>
          </div>
          <div>© {new Date().getFullYear()} BriefReady</div>
        </div>
        {legalNotice && (
          <div className="max-w-3xl mx-auto mt-4 px-4 text-center text-xs" style={{ color: "var(--color-ink-secondary)" }}>
            {legalNotice}
          </div>
        )}
      </footer>
    </div>
  );
};
