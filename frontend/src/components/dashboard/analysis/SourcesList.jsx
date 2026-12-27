import { ChevronDown, Database, ExternalLink } from "lucide-react";
import { ANALYSIS_SECTIONS } from "@/content/analysisSections";
import { formatDigits } from "@/utils/format";
import { useT } from "@/i18n/language";

/**
 * Every data source used on the page, without repeats. Collapsed by default.
 * `sections` limits it to the open tab's sections (default: all).
 */
export default function SourcesList({ analysis, sections }) {
  const { t } = useT();
  const seen = new Map();
  for (const id of sections || ANALYSIS_SECTIONS.map((s) => s.id)) {
    for (const s of analysis[id]?.sources || []) if (!seen.has(s.name)) seen.set(s.name, s);
  }
  seen.set("OpenStreetMap Nominatim", { name: "OpenStreetMap Nominatim", url: "https://nominatim.org/", note: t("sources.nominatimNote") });

  return (
    <details id="sources" className="scroll-target group rounded-xl border bg-card shadow-xs">
      <summary className="flex cursor-pointer list-none items-center gap-3 rounded-xl px-5 py-3.5 transition-colors select-none hover:bg-muted/40 sm:px-6 [&::-webkit-details-marker]:hidden">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-brand-100 bg-brand-50 text-brand-700">
          <Database size={15} strokeWidth={1.9} />
        </span>
        <span className="flex-1">
          <span className="block font-semibold text-foreground">{t("sources.title")}</span>
          <span className="block text-sm text-muted-foreground">{t("sources.count", { n: formatDigits(seen.size), count: seen.size })}</span>
        </span>
        <ChevronDown size={18} className="text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <ul className="grid gap-3 border-t px-5 py-4 sm:grid-cols-2 sm:px-6">
        {[...seen.values()].map((s) => (
          <li key={s.name} className="rounded-lg border p-3 text-sm">
            {s.url ? (
              <a href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-start gap-1 font-medium text-foreground underline-offset-4 hover:underline">
                {s.name} <ExternalLink size={12} className="mt-1 shrink-0" />
              </a>
            ) : (
              <span className="font-medium text-foreground">{s.name}</span>
            )}
            {s.note && <p className="mt-1 text-xs text-muted-foreground">{s.note}</p>}
          </li>
        ))}
      </ul>
    </details>
  );
}
