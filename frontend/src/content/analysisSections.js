export const ANALYSIS_SECTIONS = [
  { id: "elevation", label: "Elevation", tab: "overview" },
  { id: "nearby", label: "Hospitals, schools and the Ring Road", tab: "overview" },
  { id: "river", label: "River", tab: "overview" },
  { id: "development", label: "Future development", tab: "overview" },
];

// Tabs of the plot report. `sections` = the API sections the tab needs.
export const PLOT_TABS = [
  { id: "overview", label: "Overview", sections: ["elevation", "river", "nearby", "development"] },
];

export const tabById = (id) => PLOT_TABS.find((t) => t.id === id) || PLOT_TABS[0];

// Results saved by an older version of a check have a different shape and must be run again.
//   river: before the visible/buried rule (2026-12-26) there was no `status`; the measured figures
//          (`hidden_distance_m` and the rest) came after that.
//   nearby: before the map (2026-12-26) there was no `radius_area` (and before that, no `ring_road`).
//   development: early results had no `compiled` date for the news list.
const CURRENT_SHAPE = {
  river: (d) => Boolean(d?.status) && d.hidden_distance_m !== undefined,
  nearby: (d) => Boolean(d?.radius_area),
  development: (d) => Boolean(d?.compiled) && Array.isArray(d.projects),
};

/** Sections whose saved result has an old shape (so it should be run again). */
export const staleSections = (analysis, ids) => ids.filter((id) => Boolean(analysis[id]) && !isCurrentResult(id, analysis[id]));
export const isCurrentResult = (id, result) => Boolean(result) && (CURRENT_SHAPE[id]?.(result.data) ?? true);

