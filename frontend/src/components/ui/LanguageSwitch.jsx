import { useT } from "@/i18n/language";

const OPTIONS = [
  { id: "en", label: "EN", name: "English" },
  { id: "ne", label: "नेपाली", name: "नेपाली" },
];

/** English / Nepali segmented control. `variant="floating"` sits on the map; the default sits in the header. */
export default function LanguageSwitch({ variant = "default", className = "" }) {
  const { lang, setLang, t } = useT();
  const floating = variant === "floating";
  return (
    <div
      role="radiogroup"
      aria-label={t("lang.label")}
      className={`inline-flex shrink-0 items-center gap-0.5 rounded-lg p-0.5 ${
        floating ? "h-11 bg-white/95 shadow-float ring-1 ring-black/5 backdrop-blur" : "h-9 border border-line bg-subtle"
      } ${className}`}
    >
      {OPTIONS.map((o) => {
        const active = lang === o.id;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={o.name}
            lang={o.id}
            onClick={() => setLang(o.id)}
            className={`h-full rounded-md px-2.5 text-[13px] font-medium transition-colors duration-150 ${
              active ? "bg-white text-charcoal-900 shadow-sm ring-1 ring-black/5" : "text-charcoal-500 hover:text-charcoal-900"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
