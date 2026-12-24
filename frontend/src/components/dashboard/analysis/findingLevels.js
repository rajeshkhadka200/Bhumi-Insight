import { AlertTriangle, AlertCircle, Info, CheckCircle2 } from "lucide-react";

// How each finding level from the API is shown. Always an icon + word, never colour alone.
export const FINDING_LEVELS = {
  warning: { label: "Check carefully", icon: AlertTriangle, tone: "text-red-700 bg-red-50 ring-red-200" },
  caution: { label: "Worth checking", icon: AlertCircle, tone: "text-amber-800 bg-amber-50 ring-amber-200" },
  info: { label: "Good to know", icon: Info, tone: "text-charcoal-700 bg-paper ring-line" },
  good: { label: "Looks fine", icon: CheckCircle2, tone: "text-forest-700 bg-forest-50 ring-forest-100" },
};

export const LEVEL_ORDER = ["warning", "caution", "info", "good"];
