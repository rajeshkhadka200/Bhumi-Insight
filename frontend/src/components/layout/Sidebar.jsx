import { Link, useLocation } from "react-router-dom";
import { X, PenLine } from "lucide-react";
import { NAV_ITEMS } from "@/content/navigation";
import Button from "@/components/ui/Button";

function Brand() {
  return (
    <Link to="/dashboard" className="flex items-center gap-3 px-2">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-forest-800 text-white">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
          <path
            d="M3 18 9 8l4 6 3-4 5 8H3Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="16.5" cy="5.5" r="1.8" fill="currentColor" />
        </svg>
      </span>
      <span className="leading-tight">
        <span className="block text-[15px] font-semibold tracking-tight text-charcoal-900">
          BHUMI<span className="font-normal text-forest-600">-insights</span>
        </span>
        <span className="block text-xs text-charcoal-500">Historical Land Intelligence</span>
      </span>
    </Link>
  );
}

export default function Sidebar({ open, onClose }) {
  const { pathname } = useLocation();

  return (
    <>
      {/* Backdrop on small screens */}
      <div
        className={`fixed inset-0 z-[1100] bg-black/30 transition-opacity lg:hidden ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        className={`fixed inset-y-0 left-0 z-[1200] flex w-72 flex-col p-3 transition-transform lg:z-30 lg:w-64 lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
        aria-label="Main navigation"
      >
        <div className="flex h-full flex-col rounded-2xl border border-line bg-white px-3 py-5 shadow-sm">
          <div className="flex items-center justify-between">
            <Brand />
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-charcoal-500 hover:bg-black/5 lg:hidden"
              aria-label="Close menu"
            >
              <X size={18} />
            </button>
          </div>

          <div className="my-5 h-px bg-line" />

          <nav className="flex flex-1 flex-col gap-1">
            {NAV_ITEMS.map(({ href, label, icon: Icon, ready }) => {
              const active = pathname === href;
              return (
                <Link
                  key={href}
                  to={href}
                  onClick={onClose}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-forest-800 text-white shadow-sm"
                      : "text-charcoal-700 hover:bg-forest-50 hover:text-forest-800"
                  }`}
                >
                  <Icon size={18} strokeWidth={1.75} />
                  <span className="flex-1">{label}</span>
                  {!ready && (
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide ${
                        active ? "bg-white/15 text-white" : "bg-paper text-charcoal-400"
                      }`}
                    >
                      Soon
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="rounded-xl bg-forest-50 p-4">
            <p className="text-sm font-semibold text-forest-900">Check a plot</p>
            <p className="mt-1 text-xs text-charcoal-500">
              Mark the corners of a plot on the map to see its size and terrain.
            </p>
            <Button href="/?draw=1" onClick={onClose} size="sm" className="mt-3 w-full justify-center">
              <PenLine size={15} /> Select land
            </Button>
          </div>
        </div>
      </aside>
    </>
  );
}
