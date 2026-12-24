import { ArrowRight, PenLine } from "lucide-react";
import Button from "@/components/ui/Button";

export default function WelcomeSection() {
  return (
    <section className="relative overflow-hidden rounded-2xl bg-forest-900 px-6 py-8 text-white sm:px-8 sm:py-10">
      {/* Subtle contour lines */}
      <svg
        className="pointer-events-none absolute -right-10 -top-10 h-[130%] w-auto opacity-[0.12]"
        viewBox="0 0 400 300"
        fill="none"
        aria-hidden="true"
      >
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <ellipse key={i} cx="280" cy="150" rx={40 + i * 28} ry={26 + i * 20} stroke="currentColor" strokeWidth="1.2" />
        ))}
      </svg>

      <div className="relative max-w-2xl">
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-forest-100/70">Kathmandu Valley</p>
        <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
          Understand the Land Before You Invest.
        </h2>
        <p className="mt-3 text-[15px] leading-relaxed text-forest-100/85">
          Explore geographical history and discover the environmental characteristics of land across Kathmandu
          Valley.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button href="/" variant="secondary" size="lg" className="border-transparent">
            Explore Map <ArrowRight size={17} />
          </Button>
          <Button href="/?draw=1" variant="ghost" size="lg" className="text-white hover:bg-white/10">
            <PenLine size={16} /> Select land
          </Button>
        </div>
      </div>
    </section>
  );
}
