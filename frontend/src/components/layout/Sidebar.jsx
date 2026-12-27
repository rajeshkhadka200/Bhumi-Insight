import { Link, useLocation } from "react-router-dom";
import { X, PenLine } from "lucide-react";
import { NAV_ITEMS } from "@/content/navigation";
import Button from "@/components/ui/Button";
import { useT } from "@/i18n/language";

const YEAR = new Date().getFullYear();

function Brand() {
  const { t } = useT();
  return (
    <Link to="/dashboard" className="flex items-center gap-2.5 rounded-lg px-1 focus-visible:outline-2 focus-visible:outline-brand-600">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-gradient text-white shadow-sm">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
          <path d="M3 18 9 8l4 6 3-4 5 8H3Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="16.5" cy="5.5" r="1.8" fill="currentColor" />
        </svg>
      </span>
      <span className="leading-tight">
        <span className="block text-[15px] font-bold tracking-tight text-charcoal-900">Bhumi Insights</span>
        <span className="block text-[11px] text-charcoal-400">{t("brand.tagline")}</span>
      </span>
    </Link>
  );
}

function NavLink({ item, active, onClick }) {
  const { t } = useT();
  const { href, label, icon: Icon } = item;
  return (
    <Link
      to={href}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`group flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm transition-colors duration-150 ${
        active ? "bg-brand-50 font-medium text-brand-800" : "text-charcoal-700 hover:bg-charcoal-900/[0.04] hover:text-charcoal-900"
      }`}
    >
      <Icon size={17} strokeWidth={1.9} className={active ? "text-brand-600" : "text-charcoal-400 group-hover:text-charcoal-700"} />
      <span className="flex-1">{t(label)}</span>
    </Link>
  );
}

export default function Sidebar({ open, onClose }) {
  const { pathname } = useLocation();
  const { t } = useT();

  return (
    <>
      {/* Backdrop on small screens */}
      <div
        className={`fixed inset-0 z-[1100] bg-charcoal-900/30 transition-opacity lg:hidden ${open ? "opacity-100" : "pointer-events-none opacity-0"}`}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        className={`fixed inset-y-0 left-0 z-[1200] flex w-72 flex-col border-r border-line bg-white transition-transform duration-200 lg:z-30 lg:w-60 lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
        aria-label={t("nav.main")}
      >
        <div className="flex h-14 items-center justify-between px-4">
          <Brand />
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-charcoal-500 hover:bg-charcoal-900/5 lg:hidden" aria-label={t("nav.closeMenu")}>
            <X size={18} />
          </button>
        </div>

        <div className="px-3 pt-3">
          <Button href="/?draw=1" onClick={onClose} className="w-full justify-center">
            <PenLine size={15} /> {t("action.selectLand")}
          </Button>
        </div>

        <nav className="mt-5 flex flex-1 flex-col px-3">
          <ul className="space-y-0.5">
            {NAV_ITEMS.map((item) => (
              <li key={item.href}>
                <NavLink item={item} active={pathname === item.href} onClick={onClose} />
              </li>
            ))}
          </ul>
        </nav>

        <p className="border-t border-line px-4 py-3 text-[11px] text-charcoal-400">
          © {YEAR} Bhumi Insights
        </p>
      </aside>
    </>
  );
}
