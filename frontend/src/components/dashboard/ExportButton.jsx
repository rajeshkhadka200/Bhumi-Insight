import { useRef, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { ANALYSIS_SECTIONS, isCurrentResult } from "@/content/analysisSections";
import { analyzeSection } from "@/utils/api";
import { getPlots, updatePlot } from "@/utils/plotStorage";

// The report uses every check except the high-detail "Then and now" tiles,
// which are an interactive slider and have no place on paper.
// A check still running after this long is left out (and named as missing) rather than holding up the download.
const CHECK_TIMEOUT_MS = 120000;
const REPORT_SECTIONS = ANALYSIS_SECTIONS.map((s) => s.id).filter((id) => id !== "high_res");

/** "Export Insights": runs any checks not yet done for this plot, then downloads a PDF report. */
export default function ExportButton({ plot, className = "" }) {
  const [status, setStatus] = useState(null); // null | string (progress) | { error }
  const busy = typeof status === "string";
  const running = useRef(false);

  async function exportReport() {
    if (running.current) return;
    running.current = true;
    try {
      const missing = REPORT_SECTIONS.filter((id) => !isCurrentResult(id, plot.analysis?.[id]));
      let done = 0;
      setStatus(missing.length ? `Running checks 0/${missing.length}…` : "Preparing report…");
      await Promise.all(
        missing.map((section) =>
          analyzeSection(section, plot.points, { signal: AbortSignal.timeout(CHECK_TIMEOUT_MS) })
            .then((result) => updatePlot(plot.id, (p) => ({ analysis: { ...p.analysis, [section]: result } })))
            .catch(() => {}) // a check that fails is listed as missing in the report
            .finally(() => setStatus(`Running checks ${++done}/${missing.length}…`)),
        ),
      );
      const latest = getPlots().find((p) => p.id === plot.id) || plot;
      if (!REPORT_SECTIONS.some((id) => isCurrentResult(id, latest.analysis?.[id]))) throw new Error("no results");
      const { buildReport, reportFileName } = await import("@/utils/exportReport");
      const doc = await buildReport(latest, (msg) => setStatus(msg));
      doc.save(reportFileName(latest));
      setStatus(null);
    } catch {
      setStatus({ error: "Couldn’t make the report. Check the connection to the server and try again." });
    } finally {
      running.current = false;
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={exportReport}
        disabled={busy}
        aria-busy={busy}
        className={className}
      >
        {busy ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
        <span>{busy ? status : "Export Insights"}</span>
      </button>
      {status?.error && (
        <p role="alert" className="absolute right-0 top-full z-10 mt-2 w-64 rounded-lg bg-white p-2.5 text-xs text-red-700 shadow-lg">
          {status.error}
        </p>
      )}
    </div>
  );
}
