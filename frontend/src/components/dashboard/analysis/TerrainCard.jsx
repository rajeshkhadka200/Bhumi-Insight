import { formatDistance } from "@/utils/format";
import SectionCard, { Fact } from "./SectionCard";

export default function TerrainCard(props) {
  return (
    <SectionCard title="Terrain" description="Height and slope from a 30 m elevation model." {...props}>
      {(d) => (
        <>
          <dl className="divide-y divide-line">
            <Fact label="Elevation" note={d.elevation_max_m - d.elevation_min_m >= 1 ? `${d.elevation_min_m}–${d.elevation_max_m} m across the land` : "Nearly flat across the land"}>
              {d.elevation_mean_m} m above sea level
            </Fact>
            <Fact label="Slope" note={`Steepest part about ${d.slope_max_deg}°`}>
              {d.slope_label} ({d.slope_mean_deg}°)
            </Fact>
            <Fact label={`Ground within ${d.surroundings_radius_m} m`} note={d.surroundings_higher_pct >= 75 ? "This land sits low, so water may collect here" : null}>
              {d.surroundings_higher_pct}% is higher
            </Fact>
            {d.nearest_river && (
              <Fact label="Height above nearest river" note={`${d.nearest_river.name}, ${formatDistance(d.nearest_river.distance_m)} away`}>
                {d.nearest_river.height_above_m >= 0 ? `About ${d.nearest_river.height_above_m} m` : "Below river level"}
              </Fact>
            )}
          </dl>
          <p className="mt-3 text-xs text-charcoal-400">Heights are approximate (±2–4 m). Buildings and trees can raise the readings.</p>
        </>
      )}
    </SectionCard>
  );
}
