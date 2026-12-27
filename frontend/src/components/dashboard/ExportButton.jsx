import { useRef, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { fetchReport } from "@/utils/api";
import { useT } from "@/i18n/language";

// Gemini can take a while on a plot's first report; the server answers from its cache after that.
const REPORT_TIMEOUT_MS = 150000;

/** "Export Insights": asks the server for the report's facts and Nepali wording, then downloads a one-page PDF. */
export default function ExportButton({ plot, className = "" }) {
  const { t } = useT();
  const [status, setStatus] = useState(null); // null | { key } (progress) | { error }
  const busy = Boolean(status && !status.error);
  const running = useRef(false);

  async function exportReport() {
    if (running.current) return;
    running.current = true;
    try {
      setStatus({ key: "export.writing" });
      const report = await fetchReport(plot.points, plot.location?.label, { signal: AbortSignal.timeout(REPORT_TIMEOUT_MS) });
      setStatus({ key: "export.preparing" });
      const { buildReport, reportFileName } = await import("@/utils/exportReport");
      const doc = await buildReport(plot, report);
      doc.save(reportFileName(plot));
      setStatus(null);
    } catch {
      setStatus({ error: "export.error" });
    } finally {
      running.current = false;
    }
  }

  return (
    <div className="relative">
      <button type="button" onClick={exportReport} disabled={busy} aria-busy={busy} className={className}>
        {busy ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
        <span>{busy ? t(status.key) : t("export.button")}</span>
      </button>
      {status?.error && (
        <p role="alert" className="absolute right-0 top-full z-10 mt-2 w-64 rounded-lg bg-white p-2.5 text-xs text-red-700 shadow-lg">
          {t(status.error)}
        </p>
      )}
    </div>
  );
}
