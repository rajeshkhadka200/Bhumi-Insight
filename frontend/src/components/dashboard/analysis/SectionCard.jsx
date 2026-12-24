import { Loader2, RotateCw, CloudOff } from "lucide-react";
import Card, { CardHeader } from "@/components/ui/Card";

/**
 * A dashboard card for one analysis section.
 * Shows a loading state, an error with Retry, or `children(result.data)`.
 */
export default function SectionCard({ title, description, result, error, onRetry, className = "", loadingText, children }) {
  return (
    <Card className={`flex flex-col ${className}`}>
      <CardHeader title={title} description={description} />
      <div className="flex-1 px-5 pb-5 pt-4">
        {result ? (
          children(result.data, result)
        ) : error ? (
          <div className="flex h-full min-h-28 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line bg-paper/60 px-4 py-6 text-center">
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
          <div className="flex h-full min-h-28 items-center justify-center gap-2 rounded-xl bg-paper/60 text-sm text-charcoal-500" role="status">
            <Loader2 size={16} className="animate-spin text-forest-600" /> {loadingText || "Checking…"}
          </div>
        )}
      </div>
    </Card>
  );
}

/** Label/value row used inside section cards. */
export function Fact({ label, children, note }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className="text-sm text-charcoal-500">{label}</dt>
      <dd className="text-right text-sm font-medium text-charcoal-900">
        {children}
        {note && <span className="block text-xs font-normal text-charcoal-500">{note}</span>}
      </dd>
    </div>
  );
}
