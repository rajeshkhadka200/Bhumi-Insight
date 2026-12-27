import { ArrowRight, PenLine } from "lucide-react";
import Button from "@/components/ui/Button";
import { useT } from "@/i18n/language";

/** Shown on the dashboard before any land has been selected. */
export default function WelcomeSection() {
  const { t } = useT();
  return (
    <section className="relative overflow-hidden rounded-xl border border-line bg-white px-6 py-12 shadow-surface sm:px-10 sm:py-16">
      {/* Contour lines: a quiet nod to terrain */}
      <svg
        className="pointer-events-none absolute -right-16 -top-12 h-[140%] w-auto text-brand-200"
        viewBox="0 0 400 300"
        fill="none"
        aria-hidden="true"
      >
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <ellipse key={i} cx="290" cy="150" rx={36 + i * 28} ry={24 + i * 20} stroke="currentColor" strokeWidth="1" opacity={1 - i * 0.1} />
        ))}
      </svg>

      <div className="relative max-w-xl">
        <p className="text-[13px] font-medium text-brand-700">{t("welcome.eyebrow")}</p>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight text-charcoal-900 sm:text-[32px] sm:leading-tight">{t("welcome.title")}</h2>
        <p className="mt-3 text-[15px] leading-relaxed text-charcoal-500">{t("welcome.text")}</p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Button href="/?draw=1" size="lg">
            <PenLine size={16} /> {t("action.selectLand")}
          </Button>
          <Button href="/" variant="secondary" size="lg">
            {t("nav.map")} <ArrowRight size={17} />
          </Button>
        </div>
      </div>
    </section>
  );
}
