import {
  LayoutDashboard,
  Map,
  ChartNoAxesCombined,
} from "lucide-react";

// `label` and `description` are message keys (src/i18n/messages.js).
export const NAV_ITEMS = [
  { href: "/dashboard", label: "nav.dashboard", icon: LayoutDashboard },
  { href: "/", label: "nav.map", icon: Map },
  { href: "/analyses", label: "nav.analyses", icon: ChartNoAxesCombined },
];

