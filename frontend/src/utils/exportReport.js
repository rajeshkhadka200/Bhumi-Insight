 // The one-page land report (PDF), in Nepali.
//
//   ┌ BHUMI INSIGHT ───────────────┐
//   │ Basic details: location,     │
//   │ latitude/longitude, elevation│
//   │ Conclusion: river yes/no,    │
//   │ its path, possible risks     │
//   └──────────────────────────────┘
//
// Content comes from POST /api/report: every fact and number is measured by the server;
// Gemini only words the conclusion, path and risks (the server checks its numbers). The
// YES/NO verdict is printed from the facts, never from the model.
//
// The page is drawn on a canvas, which uses the browser's own text engine, so Nepali
// letters join correctly (jsPDF's text can't shape Devanagari), then placed in an A4 PDF.

import { jsPDF } from "jspdf";
import { formatsFor, formatLatLng } from "./format";

const ne = formatsFor("ne");

const PAGE_W = 595.28; // A4 in points
const PAGE_H = 841.89;
const SCALE = 3; // canvas pixels per point (≈ 216 dpi)
const M = 36; // margin
const W = PAGE_W - 2 * M;

const C = {
  brand950: "#14281f", brand800: "#1f4536", brand700: "#285a48", brand50: "#eef5f1",
  green700: "#15803d", green50: "#effaf3",
  charcoal900: "#1d211f", charcoal700: "#363b38", charcoal500: "#666d68", charcoal400: "#8c928d",
  line: "#e3e6e3", paper: "#f7f9f7", river: "#2f7fd1",
  red700: "#b91c1c", red50: "#fdeeee", sky800: "#075985", sky50: "#eef7fc",
};
// Annapurna SIL: the classic Nepali print style (like government notices), with matching Nepali digits.
const FONT = '"Annapurna SIL", "Poppins", serif';
const LOGO_FONT = '"Poppins", sans-serif';

const VERDICT = {
  buried: { text: "खोला छ — जमिनमुनि पुरिएको", fg: C.red700, bg: C.red50 },
  visible: { text: "खोला छ — देखिने गरी बग्छ", fg: C.sky800, bg: C.sky50 },
  none: { text: "खोला छैन", fg: C.green700, bg: C.green50 },
};

/* ---------- Drawing helpers (all sizes in points) ---------- */

function font(ctx, size, weight = 400) {
  ctx.font = `${weight >= 600 ? 700 : 400} ${size}px ${FONT}`;
}

/** Splits text into lines that fit `width`. */
function wrap(ctx, text, width) {
  const lines = [];
  for (const para of String(text || "").split("\n")) {
    let line = "";
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > width) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    lines.push(line);
  }
  return lines;
}

/** Draws wrapped text (when `draw`) and returns its height. */
function paragraph(ctx, text, x, y, width, { size, weight = 400, color = C.charcoal700, lead = 1.55, draw = true }) {
  font(ctx, size, weight);
  const lines = wrap(ctx, text, width);
  if (draw) {
    ctx.fillStyle = color;
    ctx.textBaseline = "top";
    lines.forEach((l, i) => ctx.fillText(l, x, y + i * size * lead));
  }
  return lines.length * size * lead;
}

function box(ctx, x, y, w, h, r, fill, stroke) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
}

/* ---------- River diagram ---------- */

function lineParts(geojson) {
  if (!geojson) return [];
  if (geojson.type === "LineString") return [geojson.coordinates];
  if (geojson.type === "MultiLineString") return geojson.coordinates;
  if (geojson.type === "GeometryCollection") return geojson.geometries.flatMap(lineParts);
  return [];
}

/** The land, the 500 m zone and the river, north up. */
function drawDiagram(ctx, x, y, size, points, river) {
  box(ctx, x, y, size, size, 8, C.paper, C.line);
  const zone = river.drawing.zone.coordinates[0];
  const lat0 = zone.reduce((s, c) => s + c[1], 0) / zone.length;
  const k = Math.cos((lat0 * Math.PI) / 180);
  const xs = zone.map((c) => c[0] * k);
  const ys = zone.map((c) => c[1]);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const s = (size - 28) / Math.max(maxX - minX, maxY - minY);
  const cx = x + size / 2 - ((minX + maxX) / 2) * s;
  const cy = y + size / 2 + ((minY + maxY) / 2) * s;
  const P = ([lng, lat]) => [cx + lng * k * s, cy - lat * s];
  const path = (coords, close) => {
    ctx.beginPath();
    coords.forEach((c, i) => (i ? ctx.lineTo(...P(c)) : ctx.moveTo(...P(c))));
    if (close) ctx.closePath();
  };

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, 8);
  ctx.clip();
  path(zone, true);
  ctx.fillStyle = "rgba(40,90,72,0.07)";
  ctx.fill();
  ctx.setLineDash([4, 3]);
  ctx.strokeStyle = C.brand700;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineCap = "round";
  ctx.strokeStyle = C.river;
  for (const l of lineParts(river.drawing.open)) {
    path(l);
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }
  ctx.setLineDash([0.1, 4.2]);
  for (const l of lineParts(river.drawing.hidden)) {
    path(l);
    ctx.lineWidth = 2.8;
    ctx.stroke();
  }
  ctx.setLineDash([]);
  path(points.map(([lat, lng]) => [lng, lat]), true);
  ctx.fillStyle = "rgba(20,40,31,0.45)";
  ctx.fill();
  ctx.strokeStyle = C.brand950;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // A small plot is a dot at this scale: ring it so it's easy to find.
  const corners = points.map(([lat, lng]) => P([lng, lat]));
  const px = corners.map((c) => c[0]);
  const py = corners.map((c) => c[1]);
  const span = Math.max(Math.max(...px) - Math.min(...px), Math.max(...py) - Math.min(...py));
  if (span < 14) {
    ctx.beginPath();
    ctx.arc((Math.max(...px) + Math.min(...px)) / 2, (Math.max(...py) + Math.min(...py)) / 2, span / 2 + 7, 0, Math.PI * 2);
    ctx.strokeStyle = C.red700;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  ctx.restore();

  if (!lineParts(river.drawing.open).length && !lineParts(river.drawing.hidden).length) {
    font(ctx, 8.5);
    const note = "५०० मिटरभित्र खोला छैन";
    const nw = ctx.measureText(note).width + 14;
    box(ctx, x + size / 2 - nw / 2, y + size - 30, nw, 17, 8.5, "#fff", C.line);
    ctx.fillStyle = C.charcoal500;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(note, x + size / 2, y + size - 21);
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
  }

  // North marker
  font(ctx, 8, 600);
  ctx.fillStyle = C.charcoal700;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText("उ", x + size - 13, y + 6);
  ctx.beginPath();
  ctx.moveTo(x + size - 13, y + 18);
  ctx.lineTo(x + size - 16.5, y + 25);
  ctx.lineTo(x + size - 9.5, y + 25);
  ctx.closePath();
  ctx.fill();
  ctx.textAlign = "left";
}

function legend(ctx, x, y, width) {
  const items = [
    [(lx, ly) => { ctx.strokeStyle = C.river; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + 14, ly); ctx.stroke(); }, "खुला खोला"],
    [(lx, ly) => { ctx.setLineDash([0.1, 3.5]); ctx.lineCap = "round"; ctx.strokeStyle = C.river; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + 14, ly); ctx.stroke(); ctx.setLineDash([]); }, "पुरिएको खोला"],
    [(lx, ly) => { ctx.fillStyle = "rgba(20,40,31,0.55)"; ctx.fillRect(lx + 4, ly - 3, 6, 6); ctx.beginPath(); ctx.arc(lx + 7, ly, 6, 0, Math.PI * 2); ctx.strokeStyle = C.red700; ctx.lineWidth = 1.2; ctx.stroke(); }, "तपाईंको जग्गा"],
    [(lx, ly) => { ctx.setLineDash([3, 2]); ctx.strokeStyle = C.brand700; ctx.lineWidth = 1; ctx.strokeRect(lx + 1, ly - 4, 12, 8); ctx.setLineDash([]); }, "५०० मिटर घेरा"],
  ];
  items.forEach(([mark, label], i) => {
    const lx = x + (i % 2) * (width / 2);
    const ly = y + Math.floor(i / 2) * 14;
    mark(lx, ly);
    font(ctx, 8);
    ctx.fillStyle = C.charcoal500;
    ctx.textBaseline = "middle";
    ctx.fillText(label, lx + 19, ly);
  });
  ctx.textBaseline = "top";
  return 28;
}

/* ---------- Page ---------- */

const GAP = 16; // space between sections

/** Section title: a short green bar and bold text. Returns its height. */
function heading(ctx, text, y, draw) {
  if (draw) {
    ctx.fillStyle = C.brand700;
    ctx.fillRect(M, y - 0.5, 3, 13);
    font(ctx, 13.5, 700);
    ctx.fillStyle = C.charcoal900;
    ctx.textBaseline = "top";
    ctx.fillText(text, M + 10, y);
  }
  return 24;
}

/** Four small figure cards, 2 × 2. Returns their height. */
function figureCards(ctx, figures, x, y, width, draw) {
  const fw = (width - 8) / 2;
  if (draw) {
    figures.forEach(([label, value], i) => {
      const fx = x + (i % 2) * (fw + 8);
      const fy = y + Math.floor(i / 2) * 42;
      box(ctx, fx, fy, fw, 36, 8, "#fff", C.line);
      font(ctx, 8.5);
      ctx.fillStyle = C.charcoal500;
      ctx.textBaseline = "top";
      ctx.fillText(label, fx + 10, fy + 5);
      font(ctx, 11, 700);
      ctx.fillStyle = C.charcoal900;
      ctx.fillText(value, fx + 10, fy + 18);
    });
  }
  return 42 * Math.ceil(figures.length / 2) - 6;
}

/** "Path" text and figures. With a river on the land they come from the facts and Gemini;
 *  without one they describe the nearest river, built from the facts only. */
function pathContent(river, text) {
  const on = river.on_land;
  if (on) {
    return {
      text: text.path,
      figures: [
        ["जग्गाभित्र लम्बाइ", ne.formatLength(on.length_m)],
        ["पस्ने दिशा", on.enters.ne],
        ["निस्कने दिशा", on.leaves.ne],
        ["अनुमानित क्षेत्रफल*", `${ne.formatNumber(on.corridor_area_sqm)} वर्ग मि (${ne.formatDigits(Math.round(on.corridor_share_pct * 10) / 10)}%)`],
      ],
    };
  }
  const near = river.nearby;
  const nearest = river.nearest_m;
  const dir = river.nearest_direction?.ne;
  let sentence = near
    ? `जग्गा वरिपरि ५०० मिटरभित्र करिब ${ne.formatNumber(near.length_m)} मिटर खोला ${near.comes_from.ne} दिशाबाट ${near.goes_towards.ne} दिशातर्फ बग्छ, तर त्यो यो जग्गाभित्र पस्दैन।`
    : "जग्गा वरिपरि ५०० मिटरभित्र खोलाको कुनै भाग नक्सामा छैन।";
  if (nearest != null && dir) sentence += ` सबैभन्दा नजिकको खोला जग्गाबाट करिब ${ne.formatNumber(nearest)} मिटर ${dir} दिशामा छ।`;
  return {
    text: sentence,
    figures: [
      ["जग्गाभित्र खोला", "छैन"],
      ["सबैभन्दा नजिकको खोला", nearest != null ? `${ne.formatNumber(nearest)} मिटर` : "भेटिएन"],
      ["नजिकको खोलाको दिशा", dir || "—"],
      ["५०० मिटरभित्र खोला", near ? `${ne.formatNumber(near.length_m)} मिटर` : "छैन"],
    ],
  };
}

/** Lays out the page (painting it when `draw`) and returns where the content ends. `body` = paragraph text size.
 *  Every case (buried, visible, none) has the same five parts in the same order. */
function layout(ctx, report, plot, body, draw) {
  const { basic, river, text } = report;
  let y = M;

  // 1. Header
  if (draw) {
    const band = ctx.createLinearGradient(M, 0, M + W, 0);
    band.addColorStop(0, C.brand950);
    band.addColorStop(1, C.brand700);
    box(ctx, M, y, W, 64, 12, band);
    ctx.font = `700 22px ${LOGO_FONT}`;
    ctx.fillStyle = "#fff";
    ctx.textBaseline = "top";
    ctx.fillText("BHUMI INSIGHT", M + 20, y + 12);
    font(ctx, 10.5);
    ctx.fillStyle = "rgba(255,255,255,0.82)";
    ctx.fillText("जग्गाको ऐतिहासिक खोला रिपोर्ट", M + 20, y + 41);
    ctx.textAlign = "right";
    ctx.fillText(`मिति: ${ne.formatDate(new Date().toISOString()).replace(/, [०-९]{2}:[०-९]{2}$/, "")}`, M + W - 20, y + 41);
    ctx.textAlign = "left";
  }
  y += 64 + GAP + 4;

  // 2. Basic details
  y += heading(ctx, "आधारभूत विवरण", y, draw);
  const elevation =
    `${ne.formatNumber(basic.elevation_m)} मिटर (समुद्र सतहदेखि)` +
    (basic.elevation_max_m - basic.elevation_min_m >= 1
      ? ` · जग्गाभरि ${ne.formatNumber(basic.elevation_min_m)}–${ne.formatNumber(basic.elevation_max_m)} मिटर`
      : "");
  const rows = [
    ["स्थान", basic.location || "ठेगाना भेटिएन"],
    ["अक्षांश, देशान्तर", formatLatLng([basic.latitude, basic.longitude], 6)],
    ["उचाइ", elevation],
  ];
  const pad = 14;
  const labelW = 104;
  const valueW = W - 2 * pad - labelW;
  const rowH = rows.map(([, v]) => Math.max(paragraph(ctx, v, 0, 0, valueW, { size: 10.5, lead: 1.5, draw: false }), 16));
  const cardH = pad * 2 + rowH.reduce((a, b) => a + b, 0) + 8 * (rows.length - 1);
  if (draw) box(ctx, M, y, W, cardH, 10, C.paper, C.line);
  let ry = y + pad;
  rows.forEach(([label, value], i) => {
    if (draw) {
      font(ctx, 10);
      ctx.fillStyle = C.charcoal500;
      ctx.textBaseline = "top";
      ctx.fillText(label, M + pad, ry + 1);
      paragraph(ctx, value, M + pad + labelW, ry, valueW, { size: 10.5, lead: 1.5, color: C.charcoal900 });
      if (i < rows.length - 1) {
        ctx.strokeStyle = C.line;
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(M + pad, ry + rowH[i] + 4);
        ctx.lineTo(M + W - pad, ry + rowH[i] + 4);
        ctx.stroke();
      }
    }
    ry += rowH[i] + 8;
  });
  y += cardH + GAP;

  // 3. Conclusion: the verdict comes from the facts, the paragraph from Gemini (or the fixed wording).
  y += heading(ctx, "निष्कर्ष", y, draw);
  const verdict = VERDICT[river.status] || VERDICT.none;
  font(ctx, 13, 700);
  if (draw) {
    box(ctx, M, y, ctx.measureText(verdict.text).width + 30, 28, 14, verdict.bg);
    ctx.fillStyle = verdict.fg;
    ctx.textBaseline = "middle";
    ctx.fillText(verdict.text, M + 15, y + 15);
    ctx.textBaseline = "top";
  }
  y += 38;
  y += paragraph(ctx, text.conclusion, M, y, W, { size: body, draw }) + GAP;

  // 4. River path: text and figures on the left, the diagram on the right.
  y += heading(ctx, "खोलाको बाटो", y, draw);
  const D = 164;
  const tw = W - D - 20;
  const path = pathContent(river, text);
  let ly = y + paragraph(ctx, path.text, M, y, tw, { size: body, draw }) + 10;
  ly += figureCards(ctx, path.figures, M, ly, tw, draw);
  if (draw) drawDiagram(ctx, M + W - D, y, D, plot.points, river);
  const ry2 = y + D + 10 + (draw ? legend(ctx, M + W - D + 2, y + D + 12, D) : 28);
  y = Math.max(ly, ry2) + GAP;

  // 5. Possible risks (with a river), or a positive note (without one).
  y += heading(ctx, "सम्भावित जोखिमहरू", y, draw);
  const risks = river.status !== "none" && text.risks?.length ? text.risks : null;
  const items = risks || ["नक्सामा रहेको खोलाको कारणले यस जग्गामा थप जोखिम देखिँदैन।"];
  for (const item of items) {
    if (draw) {
      ctx.fillStyle = risks ? C.red700 : C.green700;
      ctx.beginPath();
      ctx.arc(M + 4, y + body * 0.36, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    y += paragraph(ctx, item, M + 14, y, W - 14, { size: body, draw }) + 3;
  }
  return y;
}

/** Sources and notes at the foot of the page; returns their height. */
function footer(ctx, report, draw) {
  const notes = [
    report.river.on_land
      ? "* अनुमानित क्षेत्रफल: नक्साको खोलाको रेखाको दुवैतर्फ ५ मिटरको पट्टी मानेर गणना गरिएको; खोलाको वास्तविक चौडाइ नक्सामा छैन।"
      : null,
    "स्रोत: खोलाको रेखा — OpenStreetMap (स्वयंसेवकले बनाएको, नापी होइन) · उचाइ — Copernicus DEM GLO-30 · ठेगाना — OpenStreetMap Nominatim।",
    report.text.model
      ? `निष्कर्षको भाषा Google Gemini (${report.text.model}) ले लेखेको हो; सबै तथ्य र अंक BHUMI-insights ले गणना गरेका हुन्।`
      : "सबै तथ्य र अंक BHUMI-insights ले नक्सा र तथ्याङ्कबाट गणना गरेका हुन्।",
    "यो रिपोर्ट जानकारीका लागि मात्र हो, कानुनी नापी वा प्रमाण होइन। किनबेचअघि नापी कार्यालय र स्थानीय निकायसँग जाँच गर्नुहोस्।",
  ].filter(Boolean);
  const heights = notes.map((n) => paragraph(ctx, n, 0, 0, W, { size: 8, lead: 1.45, draw: false }) + 2);
  const total = heights.reduce((a, b) => a + b, 0);
  if (draw) {
    let y = PAGE_H - M - total;
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(M, y - 8);
    ctx.lineTo(M + W, y - 8);
    ctx.stroke();
    notes.forEach((n, i) => {
      paragraph(ctx, n, M, y, W, { size: 8, lead: 1.45, color: C.charcoal500 });
      y += heights[i];
    });
  }
  return total + 18;
}

/** Builds the one-page PDF from the plot and its /api/report data. */
export async function buildReport(plot, report) {
  await Promise.all(
    [
      document.fonts.load('400 12px "Annapurna SIL"', "नेपाली ०१२ Abc"),
      document.fonts.load('700 12px "Annapurna SIL"', "नेपाली ०१२ Abc"),
      document.fonts.load("700 22px Poppins", "BHUMI INSIGHT"),
    ],
  ).catch(() => {});

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(PAGE_W * SCALE);
  canvas.height = Math.round(PAGE_H * SCALE);
  const ctx = canvas.getContext("2d");
  ctx.scale(SCALE, SCALE);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  // Strictly one page: shrink the paragraph text until everything fits above the footer.
  const room = PAGE_H - M - footer(ctx, report, false);
  let body = 11.5;
  while (body > 8.5 && layout(ctx, report, plot, body, false) > room) body -= 0.25;
  layout(ctx, report, plot, body, true);
  footer(ctx, report, true);

  const doc = new jsPDF({ unit: "pt", format: "a4", compress: true });
  doc.setProperties({ title: "BHUMI INSIGHT — land river report", creator: "BHUMI-insights" });
  doc.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, PAGE_W, PAGE_H);
  return doc;
}

export function reportFileName(plot) {
  const place = (plot.location?.locality || plot.location?.road || plot.location?.municipality || "plot")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");
  const d = new Date();
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return `BHUMI-insights-${place}-${date}.pdf`;
}
