import { useState, useMemo, useCallback, useEffect } from "react";
import {
  ComposedChart, Line, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine, PieChart, Pie, Cell
} from "recharts";
import {
  ClipboardList, BarChart3, Lightbulb, Target, TrendingUp,
  Settings, Edit3, ArrowDownRight, ArrowRight, ArrowUpRight,
  Info, ChevronRight, Layers, BrainCircuit, Minus, Plus, CheckCircle, AlertTriangle
} from "lucide-react";

const PRODUCTIVE_DAYS_YEAR = 200;
const HOURS_PER_DAY = 8;
const AG_FACTOR = 1.375;
const UTILIZATIONS = [30, 40, 50, 60, 70, 80, 90, 100];

function calcMRev(hourly, utilPct) { return hourly * HOURS_PER_DAY * (PRODUCTIVE_DAYS_YEAR / 12) * (utilPct / 100); }
function calcMBrutto(hourly, utilPct) { return (hourly * HOURS_PER_DAY * PRODUCTIVE_DAYS_YEAR * (utilPct / 100)) / AG_FACTOR / 12; }
function fmtEur(v) { return Math.round(v).toLocaleString("de-DE") + " €"; }
function fmtR50(v) { return Math.round(v / 50) * 50; }
function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
function genCurve(mx, mn, f) {
  const r = {};
  UTILIZATIONS.forEach(u => {
    const t = (u - 30) / 70;
    r[u] = Math.round(mx - Math.pow(t, f) * (mx - mn));
  });
  return r;
}

/* ── Glass morphism helpers ── */
const G = {
  card: {
    background: "rgba(255,255,255,0.55)",
    backdropFilter: "blur(24px)",
    WebkitBackdropFilter: "blur(24px)",
    border: "1px solid rgba(255,255,255,0.5)",
    boxShadow: "0 8px 32px rgba(0,0,0,0.06), inset 0 1px 0 rgba(255,255,255,0.6)",
    borderRadius: 20,
  },
  cardSolid: {
    background: "rgba(255,255,255,0.72)",
    backdropFilter: "blur(24px)",
    WebkitBackdropFilter: "blur(24px)",
    border: "1px solid rgba(255,255,255,0.6)",
    boxShadow: "0 4px 24px rgba(0,0,0,0.05), inset 0 1px 0 rgba(255,255,255,0.7)",
    borderRadius: 20,
  },
  pill: {
    background: "rgba(255,255,255,0.45)",
    backdropFilter: "blur(16px)",
    WebkitBackdropFilter: "blur(16px)",
    border: "1px solid rgba(255,255,255,0.4)",
    borderRadius: 14,
  },
};

const WT = [
  { key: "simple", label: "Einfach", desc: "Contentpflege, organisatorische Aufgaben", color: "#007AFF", Icon: ClipboardList, dRate: 75, dShare: 30 },
  { key: "medium", label: "Mittel", desc: "Projektmanagement, Workshops", color: "#FF9500", Icon: BarChart3, dRate: 95, dShare: 45 },
  { key: "complex", label: "Herausfordernd", desc: "Beratung, Konzeption, Neuentwicklung", color: "#AF52DE", Icon: BrainCircuit, dRate: 120, dShare: 25 },
];

/* ── Responsive CSS ── */
const responsiveCSS = `
  input[type=number]::-webkit-outer-spin-button,
  input[type=number]::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
  input[type=number] { -moz-appearance: textfield; }

  @keyframes float1 { 0%,100% { transform: translate(0,0) scale(1) } 50% { transform: translate(30px,-20px) scale(1.05) } }
  @keyframes float2 { 0%,100% { transform: translate(0,0) scale(1) } 50% { transform: translate(-20px,30px) scale(1.08) } }
  @keyframes float3 { 0%,100% { transform: translate(0,0) scale(1) } 50% { transform: translate(15px,25px) scale(1.03) } }

  .sk-wrap {
    max-width: 1440px;
    margin: 0 auto;
    padding: 32px 48px;
    position: relative;
    z-index: 1;
  }

  /* ── Grid: 3 Leistungsarten + Mischsatz ── */
  .sk-grid-types {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 16px;
    margin-bottom: 20px;
  }
  .sk-summary-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;
    margin-bottom: 20px;
  }

  /* ── Grid: Aufschlüsselung + Pie ── */
  .sk-grid-detail {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;
    margin-bottom: 28px;
  }

  /* ── Grid: Staffel (Kurve) ── */
  .sk-grid-staffel {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 18px;
    margin-bottom: 28px;
  }
  .sk-grid-staffel.single {
    grid-template-columns: 1fr;
  }

  /* ── Grid: Manuelle Sätze ── */
  .sk-grid-manual {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 4px 28px;
  }

  /* ── Top bar ── */
  .sk-topbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 12px;
    margin-bottom: 24px;
  }

  /* ── Chart höher auf breiten Screens ── */
  .sk-chart-container { height: 380px; }

  /* ── Validation share summary ── */
  .sk-share-labels {
    display: flex;
    gap: 16px;
    flex-wrap: wrap;
    margin-top: 10px;
  }

  /* ── TABLET ── */
  @media (max-width: 1100px) {
    .sk-wrap { padding: 28px 32px; }
    .sk-grid-types { grid-template-columns: repeat(2, 1fr); }
    .sk-grid-manual { grid-template-columns: repeat(3, 1fr); }
  }

  /* ── MOBILE LANDSCAPE / SMALL TABLET ── */
  @media (max-width: 820px) {
    .sk-wrap { padding: 20px 20px; }
    .sk-grid-types { grid-template-columns: 1fr 1fr; }
    .sk-summary-row { grid-template-columns: 1fr; }
    .sk-grid-detail { grid-template-columns: 1fr; }
    .sk-grid-staffel { grid-template-columns: 1fr; }
    .sk-grid-manual { grid-template-columns: repeat(2, 1fr); }
    .sk-chart-container { height: 300px; }
  }

  /* ── MOBILE ── */
  @media (max-width: 560px) {
    .sk-wrap { padding: 16px 12px; }
    .sk-grid-types { grid-template-columns: 1fr; }
    .sk-grid-manual { grid-template-columns: 1fr; }
    .sk-topbar { flex-direction: column; align-items: stretch; }
    .sk-chart-container { height: 260px; }
    .sk-share-labels { flex-direction: column; gap: 6px; }
  }
`;

/* ── Stepper ── */
const Stepper = ({ value, min, max, step = 1, onChange, unit, color = "#1d1d1f", big }) => {
  const dec = () => onChange(clamp(value - step, min, max));
  const inc = () => onChange(clamp(value + step, min, max));
  const sz = big ? 34 : 28;
  const fs = big ? 18 : 15;
  const iw = big ? 72 : 58;
  const bs = {
    display: "flex", alignItems: "center", justifyContent: "center",
    width: sz, height: sz, borderRadius: 10,
    border: "1px solid rgba(0,0,0,0.08)",
    background: "rgba(255,255,255,0.7)", cursor: "pointer", color: "#86868b", padding: 0,
    backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)",
    transition: "all 0.2s",
  };
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
      <button style={bs} onClick={dec}><Minus size={big ? 15 : 13} strokeWidth={2.5} /></button>
      <input
        type="number" value={value} min={min} max={max} step={step}
        onChange={e => { const n = parseFloat(e.target.value); if (!isNaN(n)) onChange(clamp(n, min, max)); }}
        onBlur={e => { const n = parseFloat(e.target.value); onChange(isNaN(n) ? min : clamp(n, min, max)); }}
        style={{
          width: iw, background: "rgba(255,255,255,0.7)", border: "1px solid rgba(0,0,0,0.08)", borderRadius: 10,
          padding: `${big ? 7 : 5}px 4px`, color, fontSize: fs, fontWeight: 700, textAlign: "center",
          fontVariantNumeric: "tabular-nums", outline: "none",
          backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)",
        }}
      />
      <button style={bs} onClick={inc}><Plus size={big ? 15 : 13} strokeWidth={2.5} /></button>
      {unit && <span style={{ fontSize: big ? 13 : 11, color: "#86868b", fontWeight: 600, marginLeft: 2 }}>{unit}</span>}
    </div>
  );
};

const VisualTrack = ({ value, min, max, color }) => {
  const pct = clamp(((value - min) / (max - min)) * 100, 0, 100);
  return (
    <div style={{ height: 4, borderRadius: 2, background: "rgba(0,0,0,0.06)", overflow: "hidden" }}>
      <div style={{ height: "100%", borderRadius: 2, background: color, width: `${pct}%`, transition: "width 0.2s ease" }} />
    </div>
  );
};

const Control = ({ label, sublabel, value, min, max, step = 1, onChange, unit, color = "#007AFF", big }) => (
  <div style={{ marginBottom: big ? 20 : 16 }}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
      <div>
        <span style={{ fontSize: 13, color: "#1d1d1f", fontWeight: 600 }}>{label}</span>
        {sublabel && <span style={{ fontSize: 11, color: "#86868b", marginLeft: 6 }}>{sublabel}</span>}
      </div>
      <Stepper value={value} min={min} max={max} step={step} onChange={onChange} unit={unit} color={color} big={big} />
    </div>
    <VisualTrack value={value} min={min} max={max} color={color} />
  </div>
);

const PeriodSwitch = ({ period, onChange }) => (
  <div style={{ ...G.pill, display: "inline-flex", padding: 3 }}>
    {[{ k: "month", l: "Monatlich" }, { k: "year", l: "Jährlich" }].map(p => (
      <button key={p.k} onClick={() => onChange(p.k)} style={{
        padding: "7px 18px", borderRadius: 11, border: "none", cursor: "pointer", fontSize: 12, fontWeight: 600,
        background: period === p.k ? "rgba(255,255,255,0.85)" : "transparent",
        color: period === p.k ? "#1d1d1f" : "#86868b",
        boxShadow: period === p.k ? "0 2px 8px rgba(0,0,0,0.08)" : "none",
        transition: "all 0.25s ease",
      }}>{p.l}</button>
    ))}
  </div>
);

const Tab = ({ active, label, icon: Icon, onClick }) => {
  const TabIcon = Icon;
  return (
    <button onClick={onClick} style={{
      display: "flex", alignItems: "center", gap: 7, padding: "10px 22px", borderRadius: 12,
      border: "none", cursor: "pointer", fontSize: 13, fontWeight: 600,
      background: active ? "rgba(255,255,255,0.85)" : "transparent",
      color: active ? "#1d1d1f" : "#86868b",
      boxShadow: active ? "0 2px 10px rgba(0,0,0,0.08)" : "none",
      transition: "all 0.25s ease",
    }}><TabIcon size={15} strokeWidth={2.2} />{label}</button>
  );
};

const CTip = ({ active, payload, period }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0]?.payload; if (!d) return null;
  const mul = period === "year" ? 12 : 1;
  const sfx = period === "year" ? "/Jahr" : "/Monat";
  return (
    <div style={{
      ...G.card, padding: "16px 20px", minWidth: 220,
      background: "rgba(255,255,255,0.82)",
      boxShadow: "0 16px 48px rgba(0,0,0,0.12), inset 0 1px 0 rgba(255,255,255,0.8)",
    }}>
      <div style={{ color: "#86868b", fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 10 }}>Auslastung {d.util} %</div>
      {[{ l: "Staffelsatz", v: `${d.rate} €/h`, c: "#007AFF" }, { l: `Umsatz ${sfx}`, v: fmtEur(d.revenue * mul), c: "#AF52DE" }, { l: `Äquiv. Brutto ${sfx}`, v: fmtEur(fmtR50(d.brutto * mul)), c: "#34C759" }].map(i => (
        <div key={i.l} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 5 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}><div style={{ width: 8, height: 8, borderRadius: "50%", background: i.c }} /><span style={{ color: "#86868b", fontSize: 12 }}>{i.l}</span></div>
          <span style={{ color: "#1d1d1f", fontSize: 13, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{i.v}</span>
        </div>
      ))}
    </div>
  );
};

/* ════════════════════════════════════════════ MAIN ════════════════════════════════════════════ */
export default function StaffelKalkulator() {
  const [wts, setWts] = useState(WT.map(w => ({ ...w, rate: w.dRate, share: w.dShare })));
  const [cf, setCf] = useState(1.0);
  const [editMode, setEditMode] = useState("curve");
  const [manRates, setManRates] = useState(null);
  const [period, setPeriod] = useState("month");
  const [tab, setTab] = useState("mix");
  const [staffelMax, setStaffelMax] = useState(null);
  const [staffelMin, setStaffelMin] = useState(null);

  const totS = wts.reduce((s, w) => s + w.share, 0);
  const blend = useMemo(() => totS === 0 ? 0 : wts.reduce((s, w) => s + w.rate * (w.share / totS), 0), [wts, totS]);
  const mxDefault = Math.round(blend * 1.15), mnDefault = Math.round(blend * 0.85);
  const staffelMaxMin = Math.ceil(blend);
  const staffelMaxMax = Math.floor(blend * 2);
  const staffelMinMin = Math.ceil(blend * 0.5);
  const staffelMinMax = Math.floor(blend);
  const mx = clamp(staffelMax ?? mxDefault, staffelMaxMin, staffelMaxMax);
  const mn = clamp(staffelMin ?? mnDefault, staffelMinMin, staffelMinMax);
  const cRates = useMemo(() => genCurve(mx, mn, cf), [mx, mn, cf]);
  const sRates = editMode === "manual" && manRates ? manRates : cRates;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setStaffelMax(current => current == null ? current : clamp(current, staffelMaxMin, staffelMaxMax));
      setStaffelMin(current => current == null ? current : clamp(current, staffelMinMin, staffelMinMax));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [staffelMaxMin, staffelMaxMax, staffelMinMin, staffelMinMax]);

  const toMan = useCallback(() => { setManRates({ ...cRates }); setEditMode("manual"); }, [cRates]);
  const toCurve = useCallback(() => setEditMode("curve"), []);
  const selectCurvePreset = useCallback(value => { setCf(value); setEditMode("curve"); }, []);
  const setMR = useCallback((u, v) => setManRates(p => ({ ...p, [u]: v })), []);
  const setWT = (k, f, v) => setWts(p => p.map(w => w.key === k ? { ...w, [f]: v } : w));

  const mul = period === "year" ? 12 : 1;
  const pSfx = period === "year" ? "/Jahr" : "/Monat";
  const pLbl = period === "year" ? "Jahres" : "Monats";

  const cdStf = useMemo(() => UTILIZATIONS.map(u => ({ util: u, rate: sRates[u], revenue: calcMRev(sRates[u], u), brutto: calcMBrutto(sRates[u], u) })), [sRates]);
  const cd = cdStf;
  const cds = cd.map(d => ({ ...d, revS: d.revenue * mul, brS: d.brutto * mul }));

  const pie = wts.filter(w => w.share > 0).map(w => ({ name: w.label, value: w.share, color: w.color }));
  const ptd = wts.map(w => {
    const ns = totS > 0 ? w.share / totS : 0;
    const mh = (PRODUCTIVE_DAYS_YEAR / 12) * 0.8 * HOURS_PER_DAY;
    return { ...w, hours: Math.round(mh * ns), revenue: w.rate * mh * ns };
  });

  const cLabels = [
    { v: 0.3, l: "Aggressiv", d: "Früher Rabatt", I: ArrowDownRight },
    { v: 0.6, l: "Degressiv", d: "Sanft fallend", I: ArrowDownRight },
    { v: 1.0, l: "Linear", d: "Gleichmäßig", I: ArrowRight },
    { v: 1.5, l: "Progressiv", d: "Spät fallend", I: ArrowUpRight },
    { v: 2.5, l: "Konservativ", d: "Erst am Ende", I: ArrowUpRight },
  ];

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(160deg, #e8f0fe 0%, #f3e8ff 25%, #fce7f3 50%, #e0f2fe 75%, #f0fdf4 100%)",
      color: "#1d1d1f",
      fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text', 'Helvetica Neue', system-ui, sans-serif",
      position: "relative",
      overflow: "hidden",
    }}>
      <style>{responsiveCSS}</style>

      {/* Decorative gradient orbs */}
      <div style={{ position: "fixed", top: -120, right: -80, width: 400, height: 400, borderRadius: "50%", background: "radial-gradient(circle, rgba(0,122,255,0.15) 0%, transparent 70%)", animation: "float1 20s ease-in-out infinite", pointerEvents: "none" }} />
      <div style={{ position: "fixed", bottom: -100, left: -60, width: 350, height: 350, borderRadius: "50%", background: "radial-gradient(circle, rgba(175,82,222,0.12) 0%, transparent 70%)", animation: "float2 25s ease-in-out infinite", pointerEvents: "none" }} />
      <div style={{ position: "fixed", top: "40%", left: "50%", width: 300, height: 300, borderRadius: "50%", background: "radial-gradient(circle, rgba(52,199,89,0.08) 0%, transparent 70%)", animation: "float3 22s ease-in-out infinite", pointerEvents: "none" }} />

      <div className="sk-wrap">

        {/* ── Header ── */}
        <div style={{ ...G.card, padding: "36px 36px 30px", marginBottom: 28 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
            <div style={{
              width: 36, height: 36, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center",
              background: "linear-gradient(135deg, #007AFF, #AF52DE)",
              boxShadow: "0 4px 12px rgba(0,122,255,0.3)",
            }}><Layers size={18} color="#fff" strokeWidth={2.5} /></div>
            <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: "#86868b" }}>Freelancer Staffelkalkulator</span>
          </div>
          <h1 style={{ fontSize: 28, fontWeight: 800, margin: "0 0 6px", color: "#1d1d1f", letterSpacing: "-0.02em" }}>Mischkalkulation und Staffelung</h1>
          <p style={{ fontSize: 14, color: "#86868b", margin: 0, lineHeight: 1.6, maxWidth: 680 }}>Drei Leistungsarten mit unterschiedlichen Stundensätzen. Der gewichtete Mischsatz fließt in die Staffelung nach Auslastung ein.</p>
        </div>

        {/* ── Top bar ── */}
        <div className="sk-topbar">
          <div style={{ ...G.pill, display: "flex", gap: 4, padding: 4 }}>
            <Tab active={tab === "mix"} label="Mischkalkulation" icon={Target} onClick={() => setTab("mix")} />
            <Tab active={tab === "staffel"} label="Staffelung" icon={TrendingUp} onClick={() => setTab("staffel")} />
          </div>
          <PeriodSwitch period={period} onChange={setPeriod} />
        </div>

        {/* ═══════════════════ MIX TAB ═══════════════════ */}
        {tab === "mix" && (<>

          {/* 3 Leistungsarten */}
          <div className="sk-grid-types">
            {wts.map(wt => {
              const WI = wt.Icon;
              const pct = totS > 0 ? Math.round(wt.share / totS * 100) : 0;
              return (
                <div key={wt.key} style={{
                  ...G.card, padding: "24px 26px 16px",
                  background: "linear-gradient(135deg, rgba(255,255,255,0.65), rgba(255,255,255,0.4))",
                }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 6 }}>
                    <div style={{
                      width: 36, height: 36, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center",
                      background: `${wt.color}18`, border: `1px solid ${wt.color}25`,
                    }}><WI size={18} color={wt.color} strokeWidth={2.2} /></div>
                    <div>
                      <div style={{ fontSize: 15, fontWeight: 700, color: "#1d1d1f" }}>{wt.label}</div>
                      <div style={{ fontSize: 11, color: "#86868b", lineHeight: 1.3 }}>{wt.desc}</div>
                    </div>
                  </div>
                  <div style={{ height: 1, background: "rgba(0,0,0,0.05)", margin: "14px 0 16px" }} />
                  <Control label="Stundensatz" value={wt.rate} min={30} max={250} step={5} onChange={v => setWT(wt.key, "rate", v)} unit="€/h" color={wt.color} big />
                  <Control label="Anteil" sublabel={`(effektiv ${pct} %)`} value={wt.share} min={0} max={100} step={5} onChange={v => setWT(wt.key, "share", v)} unit="%" color={wt.color} />
                </div>
              );
            })}
          </div>

          {/* Mischsatz-Ergebnis + Verteilung */}
          <div className="sk-summary-row">
            {/* Gewichteter Mischsatz */}
            <div style={{
              ...G.card, padding: "28px 30px",
              background: "linear-gradient(135deg, rgba(52,199,89,0.08), rgba(255,255,255,0.55))",
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
                <Layers size={15} color="#34C759" strokeWidth={2.2} />
                <span style={{ fontSize: 11, fontWeight: 700, color: "#34C759", letterSpacing: "0.06em", textTransform: "uppercase" }}>Gewichteter Mischsatz</span>
              </div>
              <div style={{ fontSize: 52, fontWeight: 800, color: "#1d1d1f", lineHeight: 1, letterSpacing: "-0.03em" }}>
                {Math.round(blend)} <span style={{ fontSize: 24, color: "#86868b", fontWeight: 600 }}>€/h</span>
              </div>
              <div style={{ fontSize: 12, color: "#86868b", margin: "10px 0 20px" }}>Gewichteter Durchschnitt aller Leistungsarten</div>

              {wts.map(wt => (
                <div key={wt.key} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 7 }}>
                  <span style={{ fontSize: 11, color: "#86868b", width: 100, textAlign: "right", flexShrink: 0 }}>{wt.label}</span>
                  <div style={{ flex: 1, height: 10, borderRadius: 5, background: "rgba(0,0,0,0.05)", overflow: "hidden" }}>
                    <div style={{ height: "100%", borderRadius: 5, background: wt.color, opacity: 0.8, width: `${(wt.rate / 250) * 100}%`, transition: "width 0.3s ease" }} />
                  </div>
                  <span style={{ fontSize: 12, fontWeight: 700, color: "#1d1d1f", width: 55, textAlign: "right", fontVariantNumeric: "tabular-nums", flexShrink: 0 }}>{wt.rate} €</span>
                </div>
              ))}
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 8, paddingTop: 10, borderTop: "1px solid rgba(52,199,89,0.2)" }}>
                <span style={{ fontSize: 11, color: "#34C759", width: 100, textAlign: "right", fontWeight: 700, flexShrink: 0 }}>Mischsatz</span>
                <div style={{ flex: 1, height: 10, borderRadius: 5, background: "rgba(0,0,0,0.05)", overflow: "hidden" }}>
                  <div style={{ height: "100%", borderRadius: 5, background: "linear-gradient(90deg,#007AFF,#FF9500,#AF52DE)", width: `${(blend / 250) * 100}%`, transition: "width 0.3s ease" }} />
                </div>
                <span style={{ fontSize: 12, fontWeight: 800, color: "#34C759", width: 55, textAlign: "right", fontVariantNumeric: "tabular-nums", flexShrink: 0 }}>{Math.round(blend)} €</span>
              </div>
            </div>

            {/* Verteilung / Pie */}
            <div style={{ ...G.card, padding: "28px 30px", display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
                <Target size={14} color="#86868b" strokeWidth={2.2} />
                <span style={{ fontSize: 11, fontWeight: 700, color: "#86868b", letterSpacing: "0.06em", textTransform: "uppercase" }}>Verteilung</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 24, flex: 1 }}>
                <div style={{ width: 160, height: 160, flexShrink: 0 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart><Pie data={pie} dataKey="value" cx="50%" cy="50%" innerRadius={40} outerRadius={70} paddingAngle={3} strokeWidth={0}>{pie.map(e => <Cell key={e.name} fill={e.color} />)}</Pie></PieChart>
                  </ResponsiveContainer>
                </div>
                <div style={{ flex: 1 }}>
                  {wts.map(wt => {
                    const pct = totS > 0 ? Math.round(wt.share / totS * 100) : 0;
                    return (
                      <div key={wt.key} style={{ marginBottom: 14 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                            <div style={{ width: 10, height: 10, borderRadius: 4, background: wt.color }} />
                            <span style={{ fontSize: 13, fontWeight: 600, color: "#1d1d1f" }}>{wt.label}</span>
                          </div>
                          <span style={{ fontSize: 13, fontWeight: 700, color: "#1d1d1f" }}>{pct} %</span>
                        </div>
                        <div style={{ height: 6, borderRadius: 3, background: "rgba(0,0,0,0.06)", overflow: "hidden" }}>
                          <div style={{ height: "100%", borderRadius: 3, background: wt.color, width: `${pct}%`, transition: "width 0.3s ease" }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Validierung */}
          {(() => {
            const rawSum = wts.reduce((s, w) => s + w.share, 0);
            const isOk = rawSum === 100;
            const isZero = rawSum === 0;
            const diff = 100 - rawSum;
            const accent = isOk ? "#34C759" : rawSum > 100 ? "#FF3B30" : "#FF9500";
            return (
              <div style={{
                ...G.cardSolid, padding: "16px 24px", marginBottom: 22,
                background: isOk ? "rgba(52,199,89,0.08)" : rawSum > 100 ? "rgba(255,59,48,0.08)" : "rgba(255,149,0,0.08)",
                border: `1px solid ${accent}30`,
                transition: "all 0.3s ease",
              }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, flexWrap: "wrap", gap: 8 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    {isOk
                      ? <CheckCircle size={16} color="#34C759" strokeWidth={2.5} />
                      : <AlertTriangle size={16} color={accent} strokeWidth={2.5} />
                    }
                    <span style={{ fontSize: 13, fontWeight: 700, color: accent }}>
                      {isOk ? "Anteile korrekt verteilt" : isZero ? "Keine Anteile vergeben" : rawSum > 100 ? `${rawSum - 100} % zu viel vergeben` : `Noch ${diff} % nicht vergeben`}
                    </span>
                  </div>
                  <span style={{ fontSize: 18, fontWeight: 800, color: accent, fontVariantNumeric: "tabular-nums" }}>
                    {rawSum} / 100 %
                  </span>
                </div>
                <div style={{ height: 8, borderRadius: 4, background: "rgba(0,0,0,0.06)", overflow: "hidden", display: "flex" }}>
                  {wts.map(wt => {
                    const w = rawSum > 0 ? Math.min((wt.share / Math.max(rawSum, 100)) * 100, 100) : 0;
                    return <div key={wt.key} style={{ height: "100%", width: `${w}%`, background: wt.color, transition: "width 0.3s ease" }} />;
                  })}
                </div>
                <div className="sk-share-labels">
                  {wts.map(wt => (
                    <div key={wt.key} style={{ display: "flex", alignItems: "center", gap: 5 }}>
                      <div style={{ width: 8, height: 8, borderRadius: 3, background: wt.color }} />
                      <span style={{ fontSize: 11, color: "#86868b" }}>{wt.label}</span>
                      <span style={{ fontSize: 12, fontWeight: 700, color: "#1d1d1f", fontVariantNumeric: "tabular-nums" }}>{wt.share} %</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* Aufschlüsselung bei 80% */}
          <div style={{ ...G.card, padding: "24px 30px", marginBottom: 22 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 16 }}>
              <ChevronRight size={12} color="#86868b" strokeWidth={2.5} />
              <span style={{ fontSize: 10, fontWeight: 700, color: "#86868b", letterSpacing: "0.08em", textTransform: "uppercase" }}>Aufschlüsselung bei 80 % Auslastung</span>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
              {ptd.map(wt => (
                <div key={wt.key} style={{
                  flex: "1 1 200px", display: "flex", justifyContent: "space-between", alignItems: "center",
                  padding: "12px 16px", borderRadius: 12,
                  background: `${wt.color}08`, border: `1px solid ${wt.color}18`,
                }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <div style={{ width: 10, height: 10, borderRadius: 4, background: wt.color }} />
                    <span style={{ fontSize: 13, color: "#1d1d1f", fontWeight: 600 }}>{wt.label}</span>
                    <span style={{ fontSize: 11, color: "#aeaeb2" }}>{wt.rate} €/h × {wt.hours} h</span>
                  </div>
                  <span style={{ fontSize: 14, fontWeight: 700, color: "#1d1d1f", fontVariantNumeric: "tabular-nums" }}>{fmtEur(wt.revenue * mul)}</span>
                </div>
              ))}
              <div style={{
                flex: "1 1 200px", display: "flex", justifyContent: "space-between", alignItems: "center",
                padding: "12px 16px", borderRadius: 12,
                background: "rgba(52,199,89,0.06)", border: "1px solid rgba(52,199,89,0.18)",
              }}>
                <span style={{ fontSize: 14, fontWeight: 700, color: "#34C759" }}>Gesamt {pSfx}</span>
                <span style={{ fontSize: 17, fontWeight: 800, color: "#1d1d1f", fontVariantNumeric: "tabular-nums" }}>{fmtEur(ptd.reduce((s, w) => s + w.revenue, 0) * mul)}</span>
              </div>
            </div>
          </div>

          {/* Kurven-Vorschau */}
          <div style={{ ...G.card, padding: "20px 26px", marginBottom: 28 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <TrendingUp size={14} color="#007AFF" strokeWidth={2.2} />
                <span style={{ fontSize: 11, fontWeight: 700, color: "#86868b", letterSpacing: "0.06em", textTransform: "uppercase" }}>Staffelkurve</span>
              </div>
              <span style={{ fontSize: 13, fontWeight: 700, color: "#007AFF", fontVariantNumeric: "tabular-nums" }}>
                {mn}–{mx} €/h
                <span style={{ fontSize: 11, color: "#86868b", fontWeight: 500, marginLeft: 6 }}>bei {editMode === "manual" ? "Manuell" : cLabels.find(cl => Math.abs(cf - cl.v) < 0.05)?.l || "Benutzerdefiniert"}{staffelMax != null || staffelMin != null ? " (angepasst)" : ""}</span>
              </span>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {cLabels.map(cl => {
                const active = editMode === "curve" && Math.abs(cf - cl.v) < 0.05;
                const CI = cl.I;
                return (
                  <button key={cl.v} onClick={() => selectCurvePreset(cl.v)} aria-pressed={active} style={{
                    display: "flex", alignItems: "center", gap: 5, padding: "8px 14px", borderRadius: 10,
                    border: `1.5px solid ${active ? "#007AFF" : "rgba(0,0,0,0.08)"}`,
                    background: active ? "rgba(0,122,255,0.1)" : "rgba(255,255,255,0.6)",
                    color: active ? "#007AFF" : "#86868b", cursor: "pointer", fontSize: 12, fontWeight: 600,
                    backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)",
                    transition: "all 0.2s ease",
                  }}><CI size={12} strokeWidth={2.2} />{cl.l}</button>
                );
              })}
            </div>
          </div>
        </>)}

        {/* ═══════════════════ STAFFEL TAB ═══════════════════ */}
        {tab === "staffel" && (<>
          <div style={{
            ...G.cardSolid, display: "flex", alignItems: "center", gap: 12, marginBottom: 22, padding: "14px 24px",
            background: "rgba(52,199,89,0.08)", border: "1px solid rgba(52,199,89,0.2)", flexWrap: "wrap",
          }}>
            <Layers size={16} color="#34C759" strokeWidth={2.2} />
            <span style={{ fontSize: 13, color: "#1d8348" }}>Mischsatz:</span>
            <span style={{ fontSize: 16, fontWeight: 800, color: "#34C759" }}>{Math.round(blend)} €/h</span>
            <span style={{ fontSize: 12, color: "#86868b" }}>→ Staffelbereich {mn}–{mx} €/h{staffelMax == null && staffelMin == null ? " (±15 %)" : " (angepasst)"}</span>
          </div>

          <div style={{ ...G.pill, display: "flex", gap: 4, padding: 4, width: "fit-content", marginBottom: 22 }}>
            <Tab active={editMode === "curve"} label="Kurvenmodus" icon={Settings} onClick={toCurve} />
            <Tab active={editMode === "manual"} label="Manuell" icon={Edit3} onClick={toMan} />
          </div>

          <div className={`sk-grid-staffel${editMode !== "curve" ? " single" : ""}`}>
            {editMode === "curve" ? (<>
              <div style={{ ...G.card, padding: "24px 28px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 20 }}>
                  <TrendingUp size={14} color="#86868b" strokeWidth={2.2} />
                  <span style={{ fontSize: 11, fontWeight: 700, color: "#86868b", letterSpacing: "0.06em", textTransform: "uppercase" }}>Staffelbereich</span>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                  <div style={{
                    padding: "16px 18px", borderRadius: 14,
                    background: "rgba(255,149,0,0.08)", border: "1px solid rgba(255,149,0,0.2)",
                  }}>
                    <div style={{ fontSize: 11, color: "#FF9500", marginBottom: 8, fontWeight: 600, textAlign: "center" }}>Höchstsatz</div>
                    <div style={{ display: "flex", justifyContent: "center" }}>
                      <Stepper value={mx} min={staffelMaxMin} max={staffelMaxMax} step={1} onChange={v => setStaffelMax(v)} unit="€/h" color="#FF9500" big />
                    </div>
                    <div style={{ fontSize: 10, color: "#86868b", marginTop: 6, textAlign: "center" }}>niedrige Auslastung</div>
                  </div>
                  <div style={{
                    padding: "16px 18px", borderRadius: 14,
                    background: "rgba(0,122,255,0.08)", border: "1px solid rgba(0,122,255,0.2)",
                  }}>
                    <div style={{ fontSize: 11, color: "#007AFF", marginBottom: 8, fontWeight: 600, textAlign: "center" }}>Mindestsatz</div>
                    <div style={{ display: "flex", justifyContent: "center" }}>
                      <Stepper value={mn} min={staffelMinMin} max={staffelMinMax} step={1} onChange={v => setStaffelMin(v)} unit="€/h" color="#007AFF" big />
                    </div>
                    <div style={{ fontSize: 10, color: "#86868b", marginTop: 6, textAlign: "center" }}>volle Auslastung</div>
                  </div>
                </div>
                <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
                  <div style={{
                    flex: 1, display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 16px",
                    borderRadius: 12, background: "rgba(52,199,89,0.08)", border: "1px solid rgba(52,199,89,0.2)",
                  }}>
                    <span style={{ fontSize: 12, color: "#34C759", fontWeight: 600 }}>Rabattspanne</span>
                    <span style={{ fontSize: 18, fontWeight: 800, color: "#34C759" }}>{mx > 0 ? Math.round((1 - mn / mx) * 100) : 0} %</span>
                  </div>
                  {(staffelMax != null || staffelMin != null) && (
                    <button onClick={() => { setStaffelMax(null); setStaffelMin(null); }} style={{
                      padding: "12px 16px", borderRadius: 12, border: "1px solid rgba(0,0,0,0.08)",
                      background: "rgba(255,255,255,0.6)", color: "#86868b", cursor: "pointer",
                      fontSize: 11, fontWeight: 600, whiteSpace: "nowrap",
                      backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)",
                      transition: "all 0.2s ease",
                    }}>±15 % Reset</button>
                  )}
                </div>
              </div>
              <div style={{ ...G.card, padding: "24px 28px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
                  <Settings size={14} color="#86868b" strokeWidth={2.2} />
                  <span style={{ fontSize: 11, fontWeight: 700, color: "#86868b", letterSpacing: "0.06em", textTransform: "uppercase" }}>Kurvenverlauf</span>
                </div>
                <Control label="Steigungsfaktor" value={cf} min={0.1} max={3.0} step={0.1} onChange={setCf} unit="" color="#007AFF" big />
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 18, marginTop: 4 }}>
                  {cLabels.map(cl => {
                    const active = Math.abs(cf - cl.v) < 0.05;
                    const CI = cl.I;
                    return (
                      <button key={cl.v} onClick={() => selectCurvePreset(cl.v)} aria-pressed={active} style={{
                        display: "flex", alignItems: "center", gap: 6, padding: "9px 14px", borderRadius: 11,
                        border: `1.5px solid ${active ? "#007AFF" : "rgba(0,0,0,0.08)"}`,
                        background: active ? "rgba(0,122,255,0.1)" : "rgba(255,255,255,0.6)",
                        color: active ? "#007AFF" : "#86868b", cursor: "pointer", fontSize: 12, fontWeight: 600,
                        backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)",
                        transition: "all 0.2s ease",
                      }}><CI size={13} strokeWidth={2.2} /><div><div>{cl.l}</div><div style={{ fontSize: 10, fontWeight: 400, marginTop: 1 }}>{cl.d}</div></div></button>
                    );
                  })}
                </div>
                <div style={{
                  display: "flex", alignItems: "flex-start", gap: 10, padding: "12px 16px", borderRadius: 12,
                  background: "rgba(0,122,255,0.06)", border: "1px solid rgba(0,122,255,0.15)",
                  fontSize: 12, color: "#007AFF", lineHeight: 1.5,
                }}>
                  <Info size={16} color="#007AFF" strokeWidth={2} style={{ flexShrink: 0, marginTop: 1 }} />
                  <span>{cf < 0.8 ? "Rabatt greift schnell, schon bei mittlerer Auslastung nahe am Mindestsatz." : cf < 1.2 ? "Gleichmäßiger Rückgang über alle Auslastungsstufen." : "Rabatt greift erst bei hoher Auslastung. Premiumsatz bleibt lange erhalten."}</span>
                </div>
              </div>
            </>) : (
              <div style={{ ...G.card, padding: "24px 28px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 18 }}>
                  <Edit3 size={14} color="#86868b" strokeWidth={2.2} />
                  <span style={{ fontSize: 11, fontWeight: 700, color: "#86868b", letterSpacing: "0.06em", textTransform: "uppercase" }}>Mischsatz pro Auslastungsstufe</span>
                </div>
                <div className="sk-grid-manual">
                  {UTILIZATIONS.map(u => (
                    <Control key={u} label={`${u} %`} value={manRates?.[u] || Math.round(blend)} min={40} max={200} step={1} onChange={v => setMR(u, v)} unit="€/h" color="#007AFF" />
                  ))}
                </div>
              </div>
            )}
          </div>
        </>)}

        {/* ═══════════════════ CHART ═══════════════════ */}
        <div style={{ ...G.card, padding: "24px 10px 10px 0", marginBottom: 28 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0 24px 16px", flexWrap: "wrap", gap: 8 }}>
            <span style={{ fontSize: 15, fontWeight: 700, color: "#1d1d1f" }}>{tab === "mix" ? "Gestaffelter Mischsatz" : "Staffelsatz"} und {pLbl}umsatz nach Auslastung</span>
            <span style={{ fontSize: 11, color: "#86868b", fontWeight: 600 }}>Beträge {period === "year" ? "jährlich" : "monatlich"}</span>
          </div>
          <div className="sk-chart-container">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={cds} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                <defs>
                  <linearGradient id="rvG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#AF52DE" stopOpacity={0.18} /><stop offset="100%" stopColor="#AF52DE" stopOpacity={0.01} /></linearGradient>
                  <linearGradient id="brG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#34C759" stopOpacity={0.15} /><stop offset="100%" stopColor="#34C759" stopOpacity={0.01} /></linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" />
                <XAxis dataKey="util" tickFormatter={v => `${v}%`} tick={{ fill: "#86868b", fontSize: 12, fontWeight: 600 }} axisLine={{ stroke: "rgba(0,0,0,0.08)" }} tickLine={false} />
                <YAxis yAxisId="rate" orientation="left" tickFormatter={v => `${v} €`} tick={{ fill: "#007AFF", fontSize: 11, fontWeight: 600 }} axisLine={false} tickLine={false} label={{ value: "€/Stunde", angle: -90, position: "insideLeft", offset: 10, fill: "#007AFF", fontSize: 11, fontWeight: 600 }} />
                <YAxis yAxisId="money" orientation="right" tickFormatter={v => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : `${v}`} tick={{ fill: "#AF52DE", fontSize: 11, fontWeight: 600 }} axisLine={false} tickLine={false} label={{ value: `€${pSfx}`, angle: 90, position: "insideRight", offset: 10, fill: "#AF52DE", fontSize: 11, fontWeight: 600 }} />
                <Tooltip content={<CTip period={period} />} />
                <ReferenceLine yAxisId="rate" x={70} stroke="#34C759" strokeDasharray="6 4" strokeOpacity={0.35} />
                <ReferenceLine yAxisId="rate" x={80} stroke="#34C759" strokeDasharray="6 4" strokeOpacity={0.35} />
                <Area yAxisId="money" type="monotone" dataKey="revS" fill="url(#rvG)" stroke="none" />
                <Area yAxisId="money" type="monotone" dataKey="brS" fill="url(#brG)" stroke="none" />
                <Line yAxisId="money" type="monotone" dataKey="revS" stroke="#AF52DE" strokeWidth={2} dot={{ r: 4, fill: "#AF52DE", stroke: "#fff", strokeWidth: 2 }} />
                <Line yAxisId="money" type="monotone" dataKey="brS" stroke="#34C759" strokeWidth={2} dot={{ r: 4, fill: "#34C759", stroke: "#fff", strokeWidth: 2 }} strokeDasharray="6 3" />
                <Line yAxisId="rate" type="monotone" dataKey="rate" stroke="#007AFF" strokeWidth={3} dot={{ r: 5, fill: "#007AFF", stroke: "#fff", strokeWidth: 2 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <div style={{ display: "flex", justifyContent: "center", gap: 24, padding: "12px 0 8px", flexWrap: "wrap" }}>
            {[{ c: "#007AFF", l: "Staffelsatz (€/h)", d: false }, { c: "#AF52DE", l: `Umsatz ${pSfx}`, d: false }, { c: "#34C759", l: `Äquiv. Bruttogehalt ${pSfx}`, d: true }].map(x => (
              <div key={x.l} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: "#86868b" }}>
                <div style={{ width: 16, height: x.d ? 0 : 2, background: x.c, borderTop: x.d ? `2px dashed ${x.c}` : "none" }} />{x.l}
              </div>
            ))}
          </div>
        </div>

        {/* ═══════════════════ TABLE ═══════════════════ */}
        <div style={{ ...G.card, overflow: "hidden", marginBottom: 28 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 24px 14px", borderBottom: "1px solid rgba(0,0,0,0.05)", flexWrap: "wrap", gap: 8 }}>
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: "#1d1d1f" }}>{tab === "mix" ? "Mischsatz vs. Staffelung" : "Staffelübersicht"}</h3>
            <span style={{
              fontSize: 11, fontWeight: 700, color: "#86868b",
              background: "rgba(0,0,0,0.04)", padding: "5px 12px", borderRadius: 8,
            }}>{period === "year" ? "Jahreswerte" : "Monatswerte"}</span>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: tab === "mix" ? 740 : 640 }}>
              <thead><tr>
                {[
                  "Auslastung",
                  period === "year" ? "Std./Jahr" : "Std./Monat",
                  ...(tab === "mix" ? ["Mischsatz"] : []),
                  "Staffelsatz",
                  `Umsatz${pSfx}`,
                  `Äquiv. Brutto${pSfx}`,
                ].map((h, i) => (
                  <th key={h} style={{ padding: "12px 16px", textAlign: i === 0 ? "left" : "right", fontSize: 11, fontWeight: 700, color: "#86868b", letterSpacing: "0.04em", textTransform: "uppercase", borderBottom: "1px solid rgba(0,0,0,0.06)", background: "rgba(0,0,0,0.02)" }}>{h}</th>
                ))}
              </tr></thead>
              <tbody>
                {cd.map(d => {
                  const isR = d.util === 70 || d.util === 80;
                  const hb = PRODUCTIVE_DAYS_YEAR / 12 * d.util / 100 * 8;
                  const hrs = period === "year" ? Math.round(hb * 12) : Math.round(hb);
                  return (
                    <tr key={d.util} style={{ background: isR ? "rgba(52,199,89,0.06)" : "transparent", transition: "background 0.2s" }}>
                      <td style={{ padding: "12px 16px", fontWeight: 700, fontSize: 13, color: isR ? "#34C759" : "#1d1d1f", borderBottom: "1px solid rgba(0,0,0,0.04)" }}>{d.util} %</td>
                      <td style={{ padding: "12px 16px", textAlign: "right", fontSize: 13, color: "#86868b", fontVariantNumeric: "tabular-nums", borderBottom: "1px solid rgba(0,0,0,0.04)" }}>{hrs.toLocaleString("de-DE")}</td>
                      {tab === "mix" && (
                        <td style={{ padding: "12px 16px", textAlign: "right", fontSize: 13, fontWeight: 600, color: "#86868b", fontVariantNumeric: "tabular-nums", borderBottom: "1px solid rgba(0,0,0,0.04)" }}>{Math.round(blend)} €</td>
                      )}
                      <td style={{ padding: "12px 16px", textAlign: "right", fontSize: 14, fontWeight: 800, color: "#007AFF", fontVariantNumeric: "tabular-nums", borderBottom: "1px solid rgba(0,0,0,0.04)" }}>{d.rate} €</td>
                      <td style={{ padding: "12px 16px", textAlign: "right", fontSize: 13, fontWeight: 600, color: "#AF52DE", fontVariantNumeric: "tabular-nums", borderBottom: "1px solid rgba(0,0,0,0.04)" }}>{fmtEur(Math.round(d.revenue * mul))}</td>
                      <td style={{ padding: "12px 16px", textAlign: "right", fontSize: 13, fontWeight: 600, color: "#34C759", fontVariantNumeric: "tabular-nums", borderBottom: "1px solid rgba(0,0,0,0.04)" }}>{fmtEur(fmtR50(d.brutto * mul))}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* ── Info ── */}
        <div style={{
          ...G.card, padding: "18px 24px", marginBottom: 24,
          background: "rgba(255,149,0,0.06)", border: "1px solid rgba(255,149,0,0.18)",
        }}>
          <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
            <div style={{
              width: 30, height: 30, borderRadius: 9, display: "flex", alignItems: "center", justifyContent: "center",
              background: "rgba(255,149,0,0.12)", flexShrink: 0, marginTop: 1,
            }}><Lightbulb size={15} color="#FF9500" strokeWidth={2.2} /></div>
            <div style={{ fontSize: 13, color: "#8a6d3b", lineHeight: 1.6 }}>
              <strong style={{ color: "#996515" }}>Verhandlungsbasis:</strong> Die Stundensätze sind Ausgangspunkt für Verhandlungen. Bei höherer Beauftragung (Rahmenverträge, langfristige Projekte) sind Nachlässe von 5–15 % auf den jeweiligen Stufensatz üblich. Die Staffelung honoriert die höhere Planungssicherheit für den Freelancer.
            </div>
          </div>
        </div>

        <div style={{ textAlign: "center", padding: "12px 0 24px", color: "#aeaeb2", fontSize: 11, fontWeight: 500 }}>200 produktive Tage/Jahr · 8h/Tag · AG-Vollkostenfaktor 1,375 · Stand 2025</div>
      </div>
    </div>
  );
}
