import { Loader2, RotateCw, CloudOff } from "lucide-react";
import { useT } from "@/i18n/language";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/shadcn/button";
import { Skeleton } from "@/components/ui/shadcn/skeleton";

/** Title row of a card: icon tile, title, optional description and an action on the right. */
export function SectionHeader({ icon: Icon, title, description, action, className = "" }) {
  return (
    <div className={cn("flex items-start justify-between gap-4", className)}>
      <div className="flex min-w-0 items-start gap-3">
        {Icon && (
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-brand-100 bg-brand-50 text-brand-700" aria-hidden="true">
            <Icon size={17} strokeWidth={1.9} />
          </span>
        )}
        <div className="min-w-0">
          <h2 className="font-semibold leading-tight tracking-tight text-foreground">{title}</h2>
          {description && <p className="mt-1 max-w-3xl text-sm leading-relaxed text-muted-foreground">{description}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/** Loading and error states shared by every analysis panel. */
export function SectionState({ error, onRetry, loadingText, className = "" }) {
  const { t } = useT();
  if (error)
    return (
      <div className={cn("flex min-h-44 flex-col items-center justify-center gap-2 rounded-lg border border-dashed bg-muted/40 px-4 py-6 text-center", className)}>
        <CloudOff size={20} strokeWidth={1.75} className="text-muted-foreground" />
        <p className="text-sm text-foreground">{t(error)}</p>
        <Button variant="outline" size="sm" onClick={onRetry}>
          <RotateCw /> {t("state.retry")}
        </Button>
      </div>
    );
  return (
    <div className={cn("space-y-3", className)} role="status">
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 size={15} className="animate-spin" /> {loadingText || t("state.checking")}
      </p>
      <Skeleton className="h-4 w-2/3" />
      <Skeleton className="h-32 w-full" />
    </div>
  );
}

/**
 * One analysis section of the plot report, as a shadcn card: header (icon, title,
 * description) then the content. Shows loading skeletons, an error with "Try again",
 * or `children(result.data)`.
 */
export default function SectionCard({ id, icon, title, description, action, result, error, onRetry, className = "", bodyClassName = "p-5 sm:p-6", loadingText, children }) {
  return (
    <section
      id={id}
      aria-labelledby={id ? `${id}-title` : undefined}
      data-slot="card"
      className={cn("scroll-target overflow-hidden rounded-xl border bg-card text-card-foreground shadow-xs", className)}
    >
      <SectionHeader
        icon={icon}
        title={<span id={id ? `${id}-title` : undefined}>{title}</span>}
        description={description}
        action={action}
        className="border-b px-5 py-4 sm:px-6"
      />
      <div className={result ? bodyClassName : "p-5 sm:p-6"}>
        {result ? children(result.data, result) : <SectionState error={error} onRetry={onRetry} loadingText={loadingText} />}
      </div>
    </section>
  );
}
