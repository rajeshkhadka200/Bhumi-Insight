import {
  LayoutDashboard,
  Map,
  ChartNoAxesCombined,
  FileText,
} from "lucide-react";

// `ready: false` items open a "coming soon" page instead of a feature.
export const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, ready: true },
  { href: "/", label: "Explore Map", icon: Map, ready: true },
  { href: "/analyses", label: "My Analyses", icon: ChartNoAxesCombined, ready: true },
  {
    href: "/reports",
    label: "Reports",
    icon: FileText,
    ready: false,
    description: "Downloadable land reports, based on real imagery and terrain data, are on the way.",
  },
];

