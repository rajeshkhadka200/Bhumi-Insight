import { ANALYSIS_SECTIONS } from "@/content/analysisSections";

/** Every data source used on the page, without repeats. */
export default function SourcesList({ analysis }) {
  const seen = new Map();
  for (const { id } of ANALYSIS_SECTIONS) {
    for (const s of analysis[id]?.sources || []) if (!seen.has(s.name)) seen.set(s.name, s);
  }
  seen.set("OpenStreetMap Nominatim", { name: "OpenStreetMap Nominatim", url: "https://nominatim.org/", note: "Address." });

  return (
    <details className="group rounded-2xl border border-line bg-white px-5 py-4 text-sm">
      <summary className="cursor-pointer select-none font-medium text-charcoal-900">Data sources ({seen.size})</summary>
      <ul className="mt-3 space-y-2">
        {[...seen.values()].map((s) => (
          <li key={s.name} className="text-charcoal-700">
            {s.url ? (
              <a href={s.url} target="_blank" rel="noreferrer" className="text-forest-700 hover:underline">
                {s.name}
              </a>
            ) : (
              s.name
            )}
            {s.note && <span className="text-charcoal-500"> — {s.note}</span>}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-charcoal-400">Area and lengths are calculated from your outline and depend on how accurately the corners were placed. This is not a legal survey.</p>
    </details>
  );
}
