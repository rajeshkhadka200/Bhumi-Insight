import { Loader2, RotateCw, CloudOff } from "lucide-react";
import Card from "@/components/ui/Card";

/** Card title row with a small icon tile, used by every plot section. */
export function SectionHeader({ icon: Icon, title, description, action }) {
  return (
    <div className="flex items-start justify-between gap-4 px-5 pt-5 sm:px-6">
      <div className="flex min-w-0 items-start gap-3">
        {Icon && (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-forest-50 text-forest-700 ring-1 ring-inset ring-forest-100">
            <Icon size={17} strokeWidth={1.9} />
          </span>
        )}
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-charcoal-900">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-charcoal-500">{description}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/**
 * A dashboard card for one analysis section.
 * Shows a loading state, an error with "Try again", or `children(result.data)`.
 */
export default function SectionCard({ icon, title, description, result, error, onRetry, className = "", loadingText, children }) {
  return (
    <Card className={`flex flex-col ${className}`}>
      <SectionHeader icon={icon} title={title} description={description} />
      <div className="flex-1 px-5 pb-5 pt-5 sm:px-6 sm:pb-6">
        {result ? (
          children(result.data, result)
        ) : error ? (
          <div className="flex h-full min-h-36 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line bg-paper/60 px-4 py-6 text-center">
            <CloudOff size={20} strokeWidth={1.75} className="text-charcoal-400" />
            <p className="text-sm text-charcoal-700">{error}</p>
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-sm font-medium text-forest-700 hover:bg-forest-50"
            >
              <RotateCw size={14} /> Try again
            </button>
          </div>
        ) : (
          <div className="flex h-full min-h-36 items-center justify-center gap-2 rounded-xl bg-paper/60 text-sm text-charcoal-500" role="status">
            <Loader2 size={16} className="animate-spin text-forest-600" /> {loadingText || "Checking…"}
          </div>
        )}
      </div>
    </Card>
  );
}
