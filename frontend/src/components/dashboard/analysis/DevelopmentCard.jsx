import { Construction, ExternalLink } from "lucide-react";
import { formatDigits, formatMetres, formatMonthYear } from "@/utils/format";
import { useT } from "@/i18n/language";
import SectionCard from "./SectionCard";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/shadcn/badge";
import { Progress as Bar } from "@/components/ui/shadcn/progress";

// Status as the latest source reports it. Always shown as words, never colour alone.
// Labels are message keys "dev.status.<id>".
const STATUS_TONE = {
  proposed: "border-border bg-muted/60 text-foreground",
  approved: "border-amber-200 bg-amber-50 text-amber-800",
  funded: "border-amber-200 bg-amber-50 text-amber-800",
  tendered: "border-amber-200 bg-amber-50 text-amber-800",
  ongoing: "border-sky-200 bg-sky-50 text-sky-800",
};

const PRECISION_NOTE = new Set(["approximate", "area"]); // message keys "dev.precision.<id>"

// Project names, notes, cost, dates and agencies are shown as the news reported them.
function Detail({ label, value }) {
  const { t } = useT();
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={cn("mt-0.5 text-sm", value ? "font-medium text-foreground" : "text-muted-foreground")}>{value || t("dev.notStated")}</dd>
    </div>
  );
}

function Project({ p, radius }) {
  const { t } = useT();
  const status = STATUS_TONE[p.status]
    ? { label: t(`dev.status.${p.status}`), tone: STATUS_TONE[p.status] }
    : { label: p.status, tone: STATUS_TONE.proposed };
  const type = t(`dev.type.${p.type}`) === `dev.type.${p.type}` ? p.type : t(`dev.type.${p.type}`);
  return (
    <li className="rounded-lg border p-4 transition-colors hover:bg-muted/30 sm:p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[15px] font-semibold leading-snug text-foreground">{p.name}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Badge variant="outline" className={status.tone}>{status.label}</Badge>
            <span className="text-xs text-muted-foreground">{type}</span>
          </div>
        </div>
        <div className="w-24 shrink-0 text-right sm:w-32">
          <p className="whitespace-nowrap text-lg font-semibold tabular-nums tracking-tight text-foreground">
            {p.distance_m === 0 ? t("dev.onYourLand") : formatMetres(p.distance_m)}
          </p>
          <Bar value={Math.min(100, Math.max(2, (p.distance_m / radius) * 100))} className="mt-1.5 h-1 bg-muted" aria-hidden="true" />
        </div>
      </div>

      {p.status_note && <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{p.status_note}</p>}

      <dl className="mt-4 grid grid-cols-3 gap-x-4 gap-y-2 rounded-md bg-muted/40 px-3 py-2.5 sm:gap-x-6">
        <Detail label={t("dev.cost")} value={p.cost} />
        <Detail label={t("dev.completion")} value={p.completion} />
        <Detail label={t("dev.agency")} value={p.agency} />
      </dl>

      {PRECISION_NOTE.has(p.precision) && <p className="mt-2.5 text-xs text-muted-foreground">{t(`dev.precision.${p.precision}`)}</p>}

      <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1">
        {p.sources.map((s) => (
          <li key={s.url}>
            <a
              href={s.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-foreground underline underline-offset-4 decoration-border hover:decoration-foreground"
              title={s.title}
            >
              {s.name}, {formatMonthYear(s.date)} <ExternalLink size={12} aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
    </li>
  );
}

export default function DevelopmentCard(props) {
  const { t } = useT();
  return (
    <SectionCard
      icon={Construction}
      title={t("dev.title")}
      description={t("dev.description")}
      loadingText={t("dev.loading")}
      {...props}
    >
      {(d) => (
        <>
          <p className="mb-4 text-sm font-medium text-foreground">
            {d.projects.length
              ? t("dev.count", { n: formatDigits(d.projects.length), count: d.projects.length, r: formatMetres(d.radius_m) })
              : t("dev.none", { r: formatMetres(d.radius_m) })}
          </p>
          {d.projects.length > 0 && (
            <ul className="space-y-3">
              {d.projects.map((p) => (
                <Project key={p.id} p={p} radius={d.radius_m} />
              ))}
            </ul>
          )}
          {d.compiled && (
            <p className="mt-5 border-t pt-4 text-xs text-muted-foreground">
              {t("dev.footnote", { date: formatMonthYear(d.compiled) })}
            </p>
          )}
        </>
      )}
    </SectionCard>
  );
}
