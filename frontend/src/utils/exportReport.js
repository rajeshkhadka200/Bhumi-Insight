// Builds the "Export Insights" PDF for one plot, entirely in the browser.
//
// Everything in the report comes from the plot's stored analysis results
// (plot.analysis, filled by the API). Charts are drawn as PDF shapes.
// Suggestions and the conclusion are fixed rules applied to those results:
// no text is generated or guessed.

import { jsPDF } from "jspdf";
import { formatArea, formatSqft, formatLength, formatNumber, formatUnitsShort, toHillUnits } from "./format";
import { ANALYSIS_SECTIONS, isCurrentResult } from "@/content/analysisSections";

// Only results from checks the app still runs. Plots saved earlier can still hold
// results from removed checks (Land price, Demographics, Disaster risk); those are left out.
const CURRENT = new Set(ANALYSIS_SECTIONS.map((s) => s.id));
const currentResults = (analysis) =>
  Object.fromEntries(Object.entries(analysis || {}).filter(([id, r]) => CURRENT.has(id) && isCurrentResult(id, r)));

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const M = 40; // margin
const CONTENT_W = PAGE_W - 2 * M;
const C = {
  forest950: "#12241b", forest900: "#1a3326", forest800: "#234332", forest700: "#2e5841", forest600: "#3b6f52", forest100: "#e3ede6", forest50: "#f1f6f2",
  earth600: "#8a6a4f", earth100: "#f1e9e0", charcoal900: "#1d211f", charcoal700: "#3a403c", charcoal500: "#6b726d", charcoal400: "#8f958f",
  line: "#e5e2da", paper: "#f6f5f1", red700: "#b91c1c", red50: "#fef2f2", amber700: "#b45309", amber50: "#fffbeb",
};
const LEVEL = {
  warning: { label: "Serious concern", color: C.red700, bg: C.red50 },
  caution: { label: "Check this", color: C.amber700, bg: C.amber50 },
  info: { label: "Information", color: C.charcoal700, bg: C.paper },
  good: { label: "Reassuring", color: C.forest700, bg: C.forest50 },
};
const ORDER = { warning: 0, caution: 1, info: 2, good: 3 };
const SCOPE = { parcel: "This land", locality: "Neighbourhood", region: "Wider area" };
const BASIS = { measured: "Measured", official: "Official record", verified: "Verified", reported: "Reported", asking_price: "Asking price", estimate: "Estimate", unverified: "Unverified" };

// The PDF's built-in font covers Latin text only; drop other scripts (e.g. Devanagari) and unsupported symbols.
const clean = (s) =>
  String(s ?? "")
    .replace(/≈/g, "~")
    .replace(/[^\x20-\x7E\u00A0-\u00FF\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026]/g, "")
    .replace(/\(\s*\)/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();

/* ---------- small layout engine ---------- */

function makeDoc(title) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  doc.setProperties({ title, creator: "BHUMI-insights" });
  const ctx = { doc, y: M };

  ctx.color = (hex, kind = "text") => {
    const n = parseInt(hex.slice(1), 16);
    const rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    if (kind === "fill") doc.setFillColor(...rgb);
    else if (kind === "draw") doc.setDrawColor(...rgb);
    else doc.setTextColor(...rgb);
  };
  ctx.font = (size, style = "normal", color = C.charcoal900) => {
    doc.setFont("helvetica", style);
    doc.setFontSize(size);
    ctx.color(color);
  };
  ctx.space = (h) => {
    if (ctx.y + h > PAGE_H - M - 20) {
      doc.addPage();
      ctx.y = M;
      return true;
    }
    return false;
  };
  ctx.text = (str, { size = 10, style = "normal", color = C.charcoal700, width = CONTENT_W, x = M, gap = 4, lineH = 1.35 } = {}) => {
    ctx.font(size, style, color);
    const lines = doc.splitTextToSize(clean(str), width);
    const h = lines.length * size * lineH;
    ctx.space(h);
    doc.text(lines, x, ctx.y + size, { lineHeightFactor: lineH });
    ctx.y += h + gap;
  };
  ctx.heading = (str, sub) => {
    ctx.space(60);
    ctx.y += 8;
    ctx.color(C.forest600, "fill");
    doc.rect(M, ctx.y + 2, 3, 15, "F");
    ctx.font(14, "bold", C.charcoal900);
    doc.text(clean(str), M + 10, ctx.y + 14);
    ctx.y += 22;
    if (sub) ctx.text(sub, { size: 9, color: C.charcoal500, gap: 8 });
    else ctx.y += 4;
  };
  return ctx;
}

function footer(ctx, generated) {
  const { doc } = ctx;
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    ctx.color(C.line, "draw");
    doc.setLineWidth(0.5);
    doc.line(M, PAGE_H - 30, PAGE_W - M, PAGE_H - 30);
    ctx.font(7.5, "normal", C.charcoal400);
    doc.text(`BHUMI-insights land report · ${generated} · Based on public data; not a legal survey or a valuation.`, M, PAGE_H - 18);
    doc.text(`Page ${i} of ${pages}`, PAGE_W - M, PAGE_H - 18, { align: "right" });
  }
}

/* ---------- data helpers ---------- */

function plotName(plot) {
  const l = plot.location;
  const place = clean(l?.locality || l?.road || l?.municipality);
  return place ? `Plot in ${place}` : "Your plot";
}

function allFindings(analysis) {
  const out = [];
  const seen = new Set();
  for (const [section, r] of Object.entries(analysis)) {
    for (const f of r?.findings || []) {
      const key = f.title;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ ...f, section });
    }
  }
  return out.sort((a, b) => ORDER[a.level] - ORDER[b.level]);
}

/* ---------- suggestions and conclusion (rules on measured data) ---------- */

function buildSuggestions(analysis) {
  const s = [];
  const river = analysis.river?.data;
  if (river?.status === "buried")
    s.push("The river is mapped as running covered (in a culvert) under this land. Get a soil test and ask the municipality where the culvert runs and whether building over it is allowed, before paying anything.");
  else if (river?.status === "visible")
    s.push("An open river runs through this land. Ask the municipality about the no-build setback along it before paying anything.");

  s.push("Before any payment, verify the ownership certificate (lalpurja), the plot's boundary on the cadastral map and any loans on it at the Land Revenue and Survey offices.");
  return s;
}

function buildConclusion(findings, plot) {
  const warnings = findings.filter((f) => f.level === "warning");
  const cautions = findings.filter((f) => f.level === "caution");
  const name = plotName(plot);
  let lead;
  if (warnings.length)
    lead = `The data shows ${warnings.length} serious concern${warnings.length > 1 ? "s" : ""} for ${name} (${warnings.map((w) => clean(w.title)).join("; ")}). Resolve ${warnings.length > 1 ? "them" : "it"} with the municipality or an engineer before paying any advance.`;
  else if (cautions.length)
    lead = `No serious red flags were found for ${name}, but ${cautions.length} point${cautions.length > 1 ? "s need" : " needs"} checking on site: ${cautions.map((c) => clean(c.title).toLowerCase()).join("; ")}.`;
  else lead = `No concerns were found for ${name} in the data we checked.`;
  return `${lead} This report combines satellite imagery, elevation, government records, the 2021 census and OpenStreetMap. It describes evidence, not certainty: it is not a legal survey, a title search or a price valuation.`;
}

/* ---------- drawing pieces ---------- */

function drawKeyValues(ctx, rows, x, width) {
  const { doc } = ctx;
  let y = ctx.y;
  for (const [k, v] of rows) {
    ctx.font(8.5, "normal", C.charcoal500);
    doc.text(clean(k), x, y + 9);
    ctx.font(9.5, "bold", C.charcoal900);
    const lines = doc.splitTextToSize(clean(v), width - 130);
    doc.text(lines, x + 128, y + 9, { lineHeightFactor: 1.3 });
    y += Math.max(18, lines.length * 12.5 + 5);
    ctx.color(C.line, "draw");
    doc.setLineWidth(0.4);
    doc.line(x, y - 4, x + width, y - 4);
  }
  return y;
}

function drawOutline(ctx, plot, x, y, size) {
  const { doc } = ctx;
  const pts = plot.points;
  const lat0 = plot.geometry.centroid[0];
  const k = Math.cos((lat0 * Math.PI) / 180);
  const xy = pts.map(([lat, lng]) => [lng * k, -lat]);
  const xs = xy.map((p) => p[0]);
  const ys = xy.map((p) => p[1]);
  const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) || 1;
  const scale = (size - 40) / span;
  const ox = x + (size - (Math.max(...xs) - Math.min(...xs)) * scale) / 2;
  const oy = y + (size - (Math.max(...ys) - Math.min(...ys)) * scale) / 2;
  const P = xy.map(([px, py]) => [ox + (px - Math.min(...xs)) * scale, oy + (py - Math.min(...ys)) * scale]);
  ctx.color(C.paper, "fill");
  ctx.color(C.line, "draw");
  doc.roundedRect(x, y, size, size, 8, 8, "FD");
  ctx.color(C.forest100, "fill");
  ctx.color(C.forest700, "draw");
  doc.setLineWidth(1.5);
  const lines = P.slice(1).map((p, i) => [p[0] - P[i][0], p[1] - P[i][1]]);
  doc.lines(lines, P[0][0], P[0][1], [1, 1], "FD", true);
  ctx.font(7, "normal", C.charcoal500);
  (plot.geometry.sides || []).forEach((len, i) => {
    const a = P[i];
    const b = P[(i + 1) % P.length];
    doc.text(`${Math.round(len)} m`, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 3, { align: "center" });
  });
  ctx.font(7, "normal", C.charcoal400);
  doc.text("Outline as drawn (north up)", x + size / 2, y + size - 6, { align: "center" });
}

export async function buildReport(plot, onProgress = () => {}) {
  const a = currentResults(plot.analysis);
  const g = plot.geometry;
  const loc = plot.location || {};
  const generated = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const title = `${plotName(plot)} — Land insights report`;
  const ctx = makeDoc(title);
  const { doc } = ctx;

  // 1. Cover band + plot details
  onProgress("Writing plot details…");
  ctx.color(C.forest900, "fill");
  doc.rect(0, 0, PAGE_W, 150, "F");
  ctx.color(C.forest700, "fill");
  doc.circle(PAGE_W - 40, 10, 90, "F");
  ctx.font(8, "bold", "#b9cdbf");
  doc.text("BHUMI-INSIGHTS  ·  LAND INSIGHTS REPORT", M, 44);
  ctx.font(24, "bold", "#ffffff");
  doc.text(clean(plotName(plot)), M, 76);
  ctx.font(9, "normal", "#d7e3da");
  doc.text(doc.splitTextToSize(clean(loc.label || "Kathmandu Valley, Nepal"), CONTENT_W - 60).slice(0, 2), M, 96);
  doc.text(`Generated ${generated}  ·  Plot selected ${new Date(plot.createdAt).toLocaleDateString("en-GB")}`, M, 128);
  ctx.y = 172;

  const elev = a.elevation?.data;
  const nearby = a.nearby?.data;
  const ring = nearby?.ring_road;
  const hospital = nearby?.hospitals?.[0];
  const school = nearby?.schools?.[0];
  const river = a.river?.data;
  const RIVER_TEXT = { buried: "YES, the river is invisible, and buried under land", visible: "YES, the river is visible, not buried under land", none: "NO" };
  const [lat, lng] = g.centroid;
  const rows = [
    ["Location", [loc.municipality, loc.district && `${loc.district} District`].filter(Boolean).join(", ") || "Kathmandu Valley"],
    ["Centre point", `${lat.toFixed(6)}, ${lng.toFixed(6)}`],
    ["Area", `${formatUnitsShort(toHillUnits(g.areaSqm))}  ·  ${formatArea(g.areaSqm)}  ·  ${formatSqft(g.areaSqm)}`],
    ["Boundary length", `${formatLength(g.perimeterM)} (${g.cornerCount} sides)`],
    ["Elevation", elev ? `${formatNumber(elev.mean_m)} m above sea level` : "Not available"],
    ["Ring Road", !ring ? "Not available" : `${ring.position === "inside" ? "Inside" : "Outside"} the Ring Road, ${formatNumber(ring.distance_m)} m from it`],
    ["Nearest hospital", !nearby ? "Not available" : hospital ? `${clean(hospital.name)} — ${formatNumber(hospital.distance_m)} m` : `None within ${nearby.radius_m} m`],
    ["Nearest school / college", !nearby ? "Not available" : school ? `${clean(school.name)} — ${formatNumber(school.distance_m)} m` : `None within ${nearby.radius_m} m`],
    ["River under the land", river?.status ? RIVER_TEXT[river.status] : "Not available"],
  ];
  const tableW = CONTENT_W - 190;
  const startY = ctx.y;
  const endY = drawKeyValues(ctx, rows, M, tableW);
  drawOutline(ctx, plot, M + tableW + 20, startY, 170);
  ctx.y = Math.max(endY, startY + 180) + 6;

  // Summary tiles
  const findings = allFindings(a);
  const counts = ["warning", "caution", "good"].map((l) => [l, findings.filter((f) => f.level === l).length]);
  const tileW = (CONTENT_W - 20) / 3;
  counts.forEach(([l, n], i) => {
    const x = M + i * (tileW + 10);
    ctx.color(LEVEL[l].bg, "fill");
    doc.roundedRect(x, ctx.y, tileW, 50, 6, 6, "F");
    ctx.font(20, "bold", LEVEL[l].color);
    doc.text(String(n), x + 12, ctx.y + 28);
    ctx.font(8.5, "normal", C.charcoal700);
    doc.text(l === "warning" ? "serious concerns" : l === "caution" ? "points to check" : "reassuring results", x + 12, ctx.y + 42);
  });
  ctx.y += 64;

  // Most important findings, so page 1 works as a one-page summary.
  const top = findings.filter((f) => f.level !== "info").slice(0, 5);
  if (top.length) {
    ctx.font(11, "bold", C.charcoal900);
    doc.text("At a glance", M, ctx.y + 10);
    ctx.y += 20;
    for (const f of top) {
      const L = LEVEL[f.level];
      ctx.font(9, "normal");
      const lines = doc.splitTextToSize(clean(f.title), CONTENT_W - 20);
      if (ctx.y + lines.length * 12 + 8 > PAGE_H - M - 20) break;
      ctx.color(L.color, "fill");
      doc.circle(M + 4, ctx.y + 6, 3, "F");
      ctx.font(9.5, "normal", C.charcoal900);
      doc.text(lines, M + 14, ctx.y + 9, { lineHeightFactor: 1.25 });
      ctx.y += lines.length * 12 + 6;
    }
    ctx.text("Details for each are on the following pages.", { size: 8, color: C.charcoal500 });
  }

  // 2. Findings
  ctx.heading("What the data shows", "Every finding from the checks, most important first, with how far it reaches and what it is based on.");
  if (!findings.length) ctx.text("No findings available.", { color: C.charcoal500 });
  for (const f of findings) {
    const L = LEVEL[f.level] || LEVEL.info;
    const tags = [SCOPE[f.scope], BASIS[f.basis]].filter(Boolean).join(" · ");
    ctx.font(9.5, "bold");
    const titleLines = doc.splitTextToSize(clean(f.title), CONTENT_W - 150);
    ctx.font(8.5, "normal");
    const detailLines = f.detail ? doc.splitTextToSize(clean(f.detail), CONTENT_W - 150) : [];
    const h = Math.max(34, 14 + titleLines.length * 12 + detailLines.length * 11);
    ctx.space(h + 6);
    ctx.color(L.bg, "fill");
    doc.roundedRect(M, ctx.y, CONTENT_W, h, 5, 5, "F");
    ctx.color(L.color, "fill");
    doc.rect(M, ctx.y, 3, h, "F");
    ctx.font(7.5, "bold", L.color);
    doc.text(L.label.toUpperCase(), M + 12, ctx.y + 13);
    ctx.font(7, "normal", C.charcoal500);
    doc.text(tags, M + 12, ctx.y + 23);
    ctx.font(9.5, "bold", C.charcoal900);
    doc.text(titleLines, M + 140, ctx.y + 13, { lineHeightFactor: 1.25 });
    if (detailLines.length) {
      ctx.font(8.5, "normal", C.charcoal700);
      doc.text(detailLines, M + 140, ctx.y + 13 + titleLines.length * 12, { lineHeightFactor: 1.25 });
    }
    ctx.y += h + 6;
  }

  // 3. Suggestions
  ctx.heading("Suggestions", "What to check before buying, based on the results above.");
  buildSuggestions(a).forEach((s, i) => {
    ctx.font(9.5, "normal");
    const lines = doc.splitTextToSize(clean(s), CONTENT_W - 24);
    ctx.space(lines.length * 13 + 6);
    ctx.color(C.forest700, "fill");
    doc.circle(M + 7, ctx.y + 7, 7, "F");
    ctx.font(8, "bold", "#ffffff");
    doc.text(String(i + 1), M + 7, ctx.y + 10, { align: "center" });
    ctx.font(9.5, "normal", C.charcoal700);
    doc.text(lines, M + 22, ctx.y + 10, { lineHeightFactor: 1.3 });
    ctx.y += lines.length * 12.5 + 8;
  });

  // 4. Conclusion
  ctx.heading("Conclusion");
  ctx.space(40);
  const concl = buildConclusion(findings, plot);
  ctx.font(10, "normal");
  const cl = doc.splitTextToSize(clean(concl), CONTENT_W - 28);
  const ch = cl.length * 13.5 + 22;
  ctx.space(ch);
  ctx.color(C.forest50, "fill");
  doc.roundedRect(M, ctx.y, CONTENT_W, ch, 6, 6, "F");
  ctx.font(10, "normal", C.charcoal900);
  doc.text(cl, M + 14, ctx.y + 18, { lineHeightFactor: 1.35 });
  ctx.y += ch + 10;

  // 5. Sources
  const sources = [];
  for (const r of Object.values(a)) for (const s of r?.sources || []) if (!sources.some((x) => x.name === s.name)) sources.push(s);
  if (sources.length) {
    ctx.heading("Data sources");
    for (const s of sources) ctx.text(`• ${s.name}${s.url ? ` — ${s.url}` : ""}`, { size: 7.5, color: C.charcoal500, gap: 2 });
  }
  const missing = ["nearby", "river"].filter((id) => !a[id]);
  if (missing.length) ctx.text(`Not included because the check couldn't finish: ${missing.join(", ")}.`, { size: 8, color: C.amber700 });

  footer(ctx, generated);
  return doc;
}

export function reportFileName(plot) {
  const name = plotName(plot).replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `BHUMI-insights-${name || "plot"}-${new Date().toISOString().slice(0, 10)}.pdf`;
}
