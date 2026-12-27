import { cn } from "@/lib/utils";

/** A shadcn/ui card surface: white, hairline border, extra-small shadow. */
export default function Card({ as: Tag = "section", className = "", children, ...props }) {
  return (
    <Tag data-slot="card" className={cn("rounded-xl border bg-card text-card-foreground shadow-xs", className)} {...props}>
      {children}
    </Tag>
  );
}

export function CardHeader({ title, description, action, className = "" }) {
  return (
    <div className={cn("flex items-start justify-between gap-4 px-5 pt-5 sm:px-6", className)}>
      <div className="min-w-0">
        <h2 className="font-semibold leading-none tracking-tight">{title}</h2>
        {description && <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
