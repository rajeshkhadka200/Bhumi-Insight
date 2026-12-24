import { useState } from "react";
import { formatPercent } from "@/utils/format";
import SectionCard from "./SectionCard";

// One fixed colour per land class, in a validated categorical order
// (adjacent pairs stay distinguishable with colour-vision deficiency).
// The stacking order below matches the colour order.
const CLASS_COLORS = [
  ["Water", "#257de0"],
  ["Built area", "#f47230"],
  ["Rangeland", "#00b894"],
  ["Crops", "#f2a600"],
  ["Bare ground", "#ee7fac"],
  ["Trees", "#008a17"],
  ["Flooded vegetation", "#6a4ce2"],
];
const OTHER = ["Other", "#9a9f9b"];
const KNOWN = new Set(CLASS_COLORS.map(([name]) => name));

function segments(composition) {
  const list = CLASS_COLORS.filter(([name]) => composition[name] > 0).map(([name, color]) => ({ name, color, share: composition[name] }));
  const other = Object.entries(composition).filter(([name]) => !KNOWN.has(name)).reduce((sum, [, v]) => sum + v, 0);
  if (other > 0) list.push({ name: OTHER[0], color: OTHER[1], share: other });
  return list;
}

function YearBar({ year, parts }) {
  const [hover, setHover] = useState(false);
  return (
    <div
      className="relative flex items-center gap-3 py-1"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => setHover(true)}
      onBlur={() => setHover(false)}
      tabIndex={0}
      aria-label={`${year}: ${parts.map((p) => `${p.name} ${formatPercent(p.share)}`).join(", ")}`}
    >
      <span className="w-10 shrink-0 text-xs tabular-nums text-charcoal-500">{year}</span>
      <div className="flex h-4 flex-1 gap-[2px] overflow-hidden rounded">
        {parts.length ? (
          parts.map((p) => <span key={p.name} style={{ width: `${p.share * 100}%`, background: p.color }} className="h-full first:rounded-l last:rounded-r" />)
        ) : (
          <span className="h-full w-full rounded bg-line" />
        )}
      </div>
      {hover && parts.length > 0 && (
        <div className="pointer-events-none absolute left-12 top-full z-10 mt-1 w-max rounded-lg border border-line bg-white px-3 py-2 text-xs shadow-lg">
          <p className="mb-1 font-medium text-charcoal-900">{year}</p>
          {parts.map((p) => (
            <p key={p.name} className="flex items-center gap-2 text-charcoal-700">
              <span className="h-2 w-2 rounded-sm" style={{ background: p.color }} /> {p.name}
              <span className="ml-auto pl-4 font-medium tabular-nums text-charcoal-900">{formatPercent(p.share)}</span>
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

export default function LandCoverChart(props) {
  const [asTable, setAsTable] = useState(false);
  return (
    <SectionCard title="Land cover" description="What covered this land each year, from 10 m satellite maps." {...props}>
      {(d) => {
        const rows = d.timeline.map((t) => ({ year: t.year, parts: segments(t.plot) }));
        const present = [...CLASS_COLORS, OTHER].filter(([name]) => rows.some((r) => r.parts.some((p) => p.name === name)));
        const first = d.timeline[0];
        const last = d.timeline[d.timeline.length - 1];
        return (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <ul className="flex flex-wrap gap-x-4 gap-y-1">
                {present.map(([name, color]) => (
                  <li key={name} className="flex items-center gap-1.5 text-xs text-charcoal-700">
                    <span className="h-2.5 w-2.5 rounded-sm" style={{ background: color }} /> {name}
                  </li>
                ))}
              </ul>
              <button type="button" onClick={() => setAsTable((v) => !v)} className="text-xs font-medium text-forest-700 hover:underline">
                {asTable ? "Show chart" : "Show table"}
              </button>
            </div>

            {asTable ? (
              <table className="mt-3 w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-charcoal-500">
                    <th className="py-1.5 font-medium">Year</th>
                    <th className="py-1.5 font-medium">On the land</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map((r) => (
                    <tr key={r.year}>
                      <td className="py-1.5 tabular-nums text-charcoal-500">{r.year}</td>
                      <td className="py-1.5 text-charcoal-900">{r.parts.map((p) => `${p.name} ${formatPercent(p.share)}`).join(", ") || "No data"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="mt-3">
                {rows.map((r) => (
                  <YearBar key={r.year} {...r} />
                ))}
              </div>
            )}

            {first && last && (
              <p className="mt-4 rounded-xl bg-paper/70 px-4 py-3 text-sm text-charcoal-700">
                Within {d.neighbourhood_radius_m} m, built-up land went from{" "}
                <strong className="font-semibold text-charcoal-900">{formatPercent(first.neighbourhood_built)}</strong> in {first.year} to{" "}
                <strong className="font-semibold text-charcoal-900">{formatPercent(last.neighbourhood_built)}</strong> in {last.year}.
              </p>
            )}
            <p className="mt-3 text-xs text-charcoal-400">Automated maps can mislabel individual pixels. Read the trend, not single years.</p>
          </>
        );
      }}
    </SectionCard>
  );
}
