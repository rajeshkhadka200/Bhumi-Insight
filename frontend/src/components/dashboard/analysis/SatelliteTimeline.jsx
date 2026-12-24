import { useState } from "react";
import { ImageOff, RotateCw } from "lucide-react";
import { apiUrl } from "@/utils/api";
import { formatDistance, formatMonthYear } from "@/utils/format";

/** One true-colour picture every ~5 years since 1989, with a year picker. */
export default function SatelliteTimeline({ data, onReload }) {
  const shots = data.snapshots.filter((s) => s.available);
  const [index, setIndex] = useState(0);
  const [broken, setBroken] = useState({});
  const current = shots[Math.min(index, shots.length - 1)];

  if (!current) return <p className="text-sm text-charcoal-500">No clear satellite pictures were found for this area.</p>;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_14rem]">
      <figure>
        <div className="relative aspect-square overflow-hidden rounded-xl border border-line bg-charcoal-900">
          {broken[current.image] ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-sm text-white/80">
              <ImageOff size={22} />
              This picture is no longer stored on the server.
              <button type="button" onClick={onReload} className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 font-medium text-white hover:bg-white/20">
                <RotateCw size={14} /> Load pictures again
              </button>
            </div>
          ) : (
            <img
              key={current.image}
              src={apiUrl(current.image)}
              alt={`Satellite picture of the area around the land, ${formatMonthYear(current.date)}`}
              className="h-full w-full object-cover [image-rendering:auto]"
              onError={() => setBroken((b) => ({ ...b, [current.image]: true }))}
            />
          )}
          <span className="absolute left-3 top-3 rounded-md bg-black/60 px-2 py-1 text-sm font-semibold text-white">{current.date.slice(0, 4)}</span>
        </div>
        <figcaption className="mt-2 text-xs text-charcoal-500">
          {formatMonthYear(current.date)} · {current.satellite} · {current.pixel_size_m} m pixels · {formatDistance(data.view_size_m)} across. The white outline is your land.
        </figcaption>
      </figure>

      <div>
        <input
          type="range"
          min={0}
          max={shots.length - 1}
          value={Math.min(index, shots.length - 1)}
          onChange={(e) => setIndex(Number(e.target.value))}
          aria-label="Choose a year"
          className="w-full accent-forest-700 lg:hidden"
        />
        <ul className="mt-2 grid grid-cols-4 gap-1.5 lg:mt-0 lg:grid-cols-2">
          {shots.map((s, i) => (
            <li key={s.label}>
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-pressed={s === current}
                className={`w-full rounded-lg px-2 py-2 text-sm font-medium tabular-nums transition-colors ${
                  s === current ? "bg-forest-800 text-white" : "bg-paper text-charcoal-700 hover:bg-forest-50"
                }`}
              >
                {s.date.slice(0, 4)}
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-charcoal-400">
          Older pictures are blurry (30 m pixels) and show how the neighbourhood changed, not single buildings. Use the detailed pictures above for that.
        </p>
      </div>
    </div>
  );
}
