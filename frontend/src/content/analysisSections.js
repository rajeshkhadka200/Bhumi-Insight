// The analysis sections the API provides, in the order the dashboard asks for them.
// `id` matches POST /api/analysis/{id} in backend/app/analysis/__init__.py.
// `tab` is the plot-report tab that shows it (see PLOT_TABS below); a tab only
// runs its own sections, so opening a plot doesn't call every service at once.

export const ANALYSIS_SECTIONS = [
  { id: "elevation", label: "Elevation", tab: "overview" },
  { id: "nearby", label: "Hospitals, schools and the Ring Road", tab: "overview" },
  { id: "high_res", label: "Then and now", tab: "overview" },
  { id: "river", label: "River", tab: "overview" },
];

// Tabs of the plot report. `sections` = the API sections the tab needs.
export const PLOT_TABS = [
  { id: "overview", label: "Overview", sections: ["elevation", "river", "nearby", "high_res"] },
];

export const tabById = (id) => PLOT_TABS.find((t) => t.id === id) || PLOT_TABS[0];

// Results saved by an older version of a check have a different shape and must be run again.
//   river: before the visible/buried rule (2026-12-26) there was no `status`.
//   nearby: before the hospitals/schools/Ring Road rewrite (2026-12-26) there was no `ring_road`.
const CURRENT_SHAPE = {
  river: (d) => Boolean(d?.status),
  nearby: (d) => Boolean(d?.ring_road),
};
export const isCurrentResult = (id, result) => Boolean(result) && (CURRENT_SHAPE[id]?.(result.data) ?? true);

