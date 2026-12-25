import { ChevronDown, Database, ExternalLink } from "lucide-react";
import { ANALYSIS_SECTIONS } from "@/content/analysisSections";

/**
 * Every data source used on the page, without repeats. Collapsed by default.
 * `sections` limits it to the open tab's sections (default: all).
 */
export default function SourcesList({ analysis, sections }) {
  const seen = new Map();
  for (const id of sections || ANALYSIS_SECTIONS.map((s) => s.id)) {
    for (const s of analysis[id]?.sources || []) if (!seen.has(s.name)) seen.set(s.name, s);
  }
  seen.set("OpenStreetMap Nominatim", { name: "OpenStreetMap Nominatim", url: "https://nominatim.org/", note: "Address and place names." });

  return (
    <details className="group rounded-2xl border border-line bg-white shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
      <summary className="flex cursor-pointer list-none items-center gap-3 px-5 py-4 select-none sm:px-6 [&::-webkit-details-marker]:hidden">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-forest-50 text-forest-700 ring-1 ring-inset ring-forest-100">
          <Database size={17} strokeWidth={1.9} />
        </span>
        <span className="flex-1">
          <span className="block text-base font-semibold text-charcoal-900">Data sources</span>
          <span className="block text-sm text-charcoal-500">{seen.size} free, public sources</span>
        </span>
        <ChevronDown size={18} className="text-charcoal-400 transition-transform group-open:rotate-180" />
      </summary>
      <ul className="grid gap-3 border-t border-line px-5 py-4 sm:grid-cols-2 sm:px-6">
        {[...seen.values()].map((s) => (
          <li key={s.name} className="rounded-xl bg-paper/70 p-3 text-sm">
            {s.url ? (
              <a href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-start gap-1 font-medium text-forest-700 hover:underline">
                {s.name} <ExternalLink size={12} className="mt-1 shrink-0" />
              </a>
            ) : (
              <span className="font-medium text-charcoal-900">{s.name}</span>
            )}
            {s.note && <p className="mt-0.5 text-xs text-charcoal-500">{s.note}</p>}
          </li>
        ))}
      </ul>
    </details>
  );
}
