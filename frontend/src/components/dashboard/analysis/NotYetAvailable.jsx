import { Lock } from "lucide-react";
import Card, { CardHeader } from "@/components/ui/Card";
import { NOT_YET_AVAILABLE } from "@/content/analysisSections";

/** Checks we can't do yet, so nobody reads silence as "no risk". */
export default function NotYetAvailable() {
  return (
    <Card>
      <CardHeader title="Not checked yet" description="These matter in Kathmandu, but reliable data isn’t available to us yet. No result here does not mean no risk." />
      <ul className="grid gap-3 p-5 sm:grid-cols-2 xl:grid-cols-5">
        {NOT_YET_AVAILABLE.map(({ title, text }) => (
          <li key={title} className="rounded-xl border border-dashed border-line bg-paper/60 p-4">
            <Lock size={16} strokeWidth={1.75} className="text-earth-600" />
            <p className="mt-2 text-sm font-medium text-charcoal-900">{title}</p>
            <p className="mt-1 text-xs text-charcoal-500">{text}</p>
          </li>
        ))}
      </ul>
    </Card>
  );
}
