import { useNavigate } from "react-router-dom";
import { Menu } from "lucide-react";
import LocationSearch from "@/components/map/LocationSearch";
import { useMapFocus } from "@/hooks/useMapFocus";
import { useT } from "@/i18n/language";
import LanguageSwitch from "@/components/ui/LanguageSwitch";

export default function Header({ title, onMenuClick }) {
  const navigate = useNavigate();
  const { setFocus } = useMapFocus();
  const { t } = useT();

  const handleSelect = (place) => {
    setFocus(place);
    navigate("/");
  };

  return (
    <header className="sticky top-0 z-[1000] border-b border-line bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-3 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onMenuClick}
          className="-ml-1.5 flex h-9 w-9 items-center justify-center rounded-lg text-charcoal-700 hover:bg-charcoal-900/5 lg:hidden"
          aria-label={t("nav.openMenu")}
        >
          <Menu size={19} />
        </button>
        <h1 className="min-w-0 flex-1 truncate text-[15px] font-semibold text-charcoal-900">{title}</h1>
        <LocationSearch onSelect={handleSelect} placeholder={t("search.placeholderHeader")} className="hidden w-64 md:block lg:w-80" />
        <LanguageSwitch />
      </div>
      {/* Small screens: search gets its own row */}
      <div className="px-4 pb-3 sm:px-6 md:hidden">
        <LocationSearch onSelect={handleSelect} placeholder={t("search.placeholderHeader")} className="w-full" />
      </div>
    </header>
  );
}
