import { useNavigate } from "react-router-dom";
import { Menu, Bell, UserRound, ChevronRight } from "lucide-react";
import LocationSearch from "@/components/map/LocationSearch";
import Popover from "@/components/ui/Popover";
import { useMapFocus } from "@/hooks/useMapFocus";


const iconButton =
  "flex h-10 w-10 items-center justify-center rounded-lg text-charcoal-700 hover:bg-black/5";

export default function Header({ title, onMenuClick }) {
  const navigate = useNavigate();
  const { setFocus } = useMapFocus();

  const handleSelect = (place) => {
    setFocus(place);
    navigate("/");
  };

  return (
    <header className="sticky top-0 z-[1000] bg-paper/85 backdrop-blur">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-3 px-4 py-3 sm:px-6 lg:px-8">
        <button type="button" onClick={onMenuClick} className={`${iconButton} lg:hidden`} aria-label="Open menu">
          <Menu size={20} />
        </button>

        <div className="min-w-0 flex-1">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-charcoal-500">
            <span>BHUMI-insights</span>
            <ChevronRight size={12} />
            <span className="truncate text-charcoal-700">{title}</span>
          </nav>
          <h1 className="truncate text-lg font-semibold tracking-tight text-charcoal-900">{title}</h1>
        </div>

        <LocationSearch
          onSelect={handleSelect}
          placeholder="Search location…"
          className="order-last w-full md:order-none md:w-72 lg:w-80"
        />

        <div className="flex items-center gap-1">
          <Popover
            className="w-72 p-4"
            trigger={({ toggle, open }) => (
              <button type="button" onClick={toggle} className={iconButton} aria-label="Notifications" aria-expanded={open}>
                <Bell size={19} />
              </button>
            )}
          >
            <p className="text-sm font-semibold text-charcoal-900">Notifications</p>
            <p className="mt-1 text-sm text-charcoal-500">You’re all caught up.</p>
          </Popover>

          <Popover
            className="w-64 p-4"
            trigger={({ toggle, open }) => (
              <button
                type="button"
                onClick={toggle}
                className="ml-1 flex h-9 w-9 items-center justify-center rounded-full bg-forest-100 text-forest-800 hover:bg-forest-50"
                aria-label="Account"
                aria-expanded={open}
              >
                <UserRound size={18} />
              </button>
            )}
          >
            <p className="text-sm font-semibold text-charcoal-900">Guest</p>
            <p className="mt-1 text-sm text-charcoal-500">
              Accounts are coming soon. Your plots are kept in this browser for now.
            </p>
          </Popover>
        </div>
      </div>
    </header>
  );
}
