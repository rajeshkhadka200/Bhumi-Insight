import {
  LayoutDashboard,
  Map,
  ChartNoAxesCombined,
  Bookmark,
  FileText,
  Settings,
} from "lucide-react";

// `ready: false` items open a "coming soon" page instead of a feature.
export const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, ready: true },
  { href: "/", label: "Explore Map", icon: Map, ready: true },
  {
    href: "/analyses",
    label: "My Analyses",
    icon: ChartNoAxesCombined,
    ready: false,
    description: "Historical land analyses of your plots will be listed here once that feature is ready.",
  },
  {
    href: "/parcels",
    label: "Saved Parcels",
    icon: Bookmark,
    ready: false,
    description: "You will be able to name, save and revisit plots across devices. For now, recent plots appear on the Overview.",
  },
  {
    href: "/reports",
    label: "Reports",
    icon: FileText,
    ready: false,
    description: "Downloadable land reports, based on real imagery and terrain data, are on the way.",
  },
  {
    href: "/settings",
    label: "Settings",
    icon: Settings,
    ready: false,
    description: "Account and display preferences will live here.",
  },
];

export function getNavItem(pathname) {
  return NAV_ITEMS.find((item) => item.href === pathname);
}
