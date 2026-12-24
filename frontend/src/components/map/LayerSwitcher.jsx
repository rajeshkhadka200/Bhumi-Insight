import { BASEMAPS, KATHMANDU_VALLEY } from "@/content/mapConfig";

const THUMB_ZOOM = 13;

/** URL of the single tile covering the valley centre, used as a thumbnail. */
function thumbnailUrl(basemap) {
  const [lat, lng] = KATHMANDU_VALLEY.center;
  const n = 2 ** THUMB_ZOOM;
  const rad = (lat * Math.PI) / 180;
  const x = Math.floor(((lng + 180) / 360) * n);
  const y = Math.floor(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n);
  return basemap.layers[0].url.replace("{z}", THUMB_ZOOM).replace("{x}", x).replace("{y}", y);
}

/** Google-Maps-style toggle: a thumbnail of the other view; click to switch. */
export default function LayerSwitcher({ basemapId, onChange }) {
  const next = Object.values(BASEMAPS).find((b) => b.id !== basemapId);

  return (
    <button
      type="button"
      onClick={() => onChange(next.id)}
      aria-label={`Switch to ${next.label.toLowerCase()} view`}
      title={`Switch to ${next.label.toLowerCase()} view`}
      className="group relative h-[72px] w-[72px] overflow-hidden rounded-xl border-2 border-white bg-white shadow-lg ring-1 ring-black/10 transition-transform hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
    >
      <img src={thumbnailUrl(next)} alt="" className="h-full w-full object-cover" draggable="false" />
      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-1 pb-1 pt-4 text-center text-[11px] font-medium text-white">
        {next.label}
      </span>
    </button>
  );
}
