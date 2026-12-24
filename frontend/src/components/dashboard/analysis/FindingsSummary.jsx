import { Loader2 } from "lucide-react";
import Card, { CardHeader } from "@/components/ui/Card";
import { ANALYSIS_SECTIONS } from "@/content/analysisSections";
import { FINDING_LEVELS, LEVEL_ORDER } from "./findingLevels";

/** Every finding from every finished section, most important first. */
export default function FindingsSummary({ analysis, errors }) {
  const done = ANALYSIS_SECTIONS.filter((s) => analysis[s.id]);
  const failed = ANALYSIS_SECTIONS.filter((s) => !analysis[s.id] && errors[s.id]);
  const running = ANALYSIS_SECTIONS.length - done.length - failed.length;

  const findings = done
    .flatMap((s) => analysis[s.id].findings.map((f) => ({ ...f, section: s.label })))
    .sort((a, b) => LEVEL_ORDER.indexOf(a.level) - LEVEL_ORDER.indexOf(b.level));

  const counts = LEVEL_ORDER.map((level) => [level, findings.filter((f) => f.level === level).length]).filter(([, n]) => n);

  let status;
  if (running > 0) status = `Checking ${running} of ${ANALYSIS_SECTIONS.length} topics…`;
  else if (failed.length) status = `${failed.length} topic${failed.length > 1 ? "s" : ""} couldn’t be checked. See below to try again.`;
  else status = `All ${ANALYSIS_SECTIONS.length} topics checked.`;

  return (
    <Card>
      <CardHeader
        title="What we found"
        description={status}
        action={
          running > 0 && <Loader2 size={18} className="animate-spin text-forest-600" aria-label="Checking" />
        }
      />
      {counts.length > 0 && (
        <div className="flex flex-wrap gap-2 px-5 pt-3">
          {counts.map(([level, n]) => {
            const { label, icon: Icon, tone } = FINDING_LEVELS[level];
            return (
              <span key={level} className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${tone}`}>
                <Icon size={13} /> {n} {label.toLowerCase()}
              </span>
            );
          })}
        </div>
      )}
      <ul className="grid gap-x-6 px-5 pb-4 pt-2 md:grid-cols-2">
        {findings.map((f, i) => {
          const { label, icon: Icon, tone } = FINDING_LEVELS[f.level] || FINDING_LEVELS.info;
          return (
            <li key={i} className="flex gap-3 border-b border-line py-3">
              <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ring-1 ring-inset ${tone}`} title={label}>
                <Icon size={15} aria-hidden="true" />
                <span className="sr-only">{label}:</span>
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium text-charcoal-900">{f.title}</p>
                {f.detail && <p className="mt-0.5 text-sm text-charcoal-500">{f.detail}</p>}
                <p className="mt-1 text-[11px] uppercase tracking-wide text-charcoal-400">{f.section}</p>
              </div>
            </li>
          );
        })}
        {findings.length === 0 && running > 0 && (
          <li className="py-4 text-sm text-charcoal-500 md:col-span-2">Results appear here as each check finishes. This usually takes under 20 seconds.</li>
        )}
      </ul>
      <p className="border-t border-line px-5 py-3 text-xs text-charcoal-500">
        These are indicators from public data, not a survey or legal opinion. Confirm anything important with the municipality and a licensed surveyor.
      </p>
    </Card>
  );
}
