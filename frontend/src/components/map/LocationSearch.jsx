import { useEffect, useId, useRef, useState } from "react";
import { Search, MapPin, Loader2, X, History } from "lucide-react";
import { useLocationSearch } from "@/hooks/useLocationSearch";
import { addToSearchHistory, clearSearchHistory, getSearchHistory, removeFromSearchHistory } from "@/utils/searchHistory";
import { formatDigits } from "@/utils/format";
import { useT } from "@/i18n/language";

const MAX_RECENT_MATCHES = 3;

const INPUT_STYLES = {
  default:
    "h-9 rounded-lg border border-line bg-subtle pl-9 pr-9 text-sm transition-colors hover:border-charcoal-400/40 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-3 focus:ring-brand-500/15",
  floating:
    "h-11 rounded-xl border-0 bg-white pl-11 pr-10 text-[15px] shadow-float ring-1 ring-black/5 focus:outline-none focus:ring-2 focus:ring-brand-500/40",
};

/**
 * Place search (Kathmandu Valley only) with suggestions.
 * onSelect({ name, description, position }); onClear() when the text is cleared.
 * `history`: remember picked places and suggest them (empty box → recent places;
 * typing → matching recent places above the live results).
 */
export default function LocationSearch({
  onSelect,
  onClear,
  placeholder,
  variant = "default",
  className = "",
  autoFocus = false,
  history = false,
}) {
  const [query, setQuery] = useState("");
  const [recent, setRecent] = useState(() => (history ? getSearchHistory() : []));
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const { t, lang } = useT();
  const { status, results, minLength } = useLocationSearch(query, lang);
  const containerRef = useRef(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open]);

  const choose = (place) => {
    setQuery(place.name);
    setOpen(false);
    if (history) setRecent(addToSearchHistory(place));
    onSelect(place);
  };

  // Recent places: all of them while the box is empty, otherwise those whose name matches.
  const typed = query.trim().toLowerCase();
  const recentShown = !history
    ? []
    : typed
      ? recent.filter((p) => p.name.toLowerCase().includes(typed)).slice(0, MAX_RECENT_MATCHES)
      : recent;
  const recentIds = new Set(recentShown.map((p) => p.id));
  const liveShown = typed ? results.filter((p) => !recentIds.has(p.id)) : [];
  const options = [...recentShown.map((p) => ({ ...p, recent: true })), ...liveShown];

  const onKeyDown = (e) => {
    if (e.key === "Escape") return setOpen(false);
    if (!options.length) return undefined;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setHighlight((h) => (h + 1) % options.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlight((h) => (h - 1 + options.length) % options.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      choose(options[Math.min(highlight, options.length - 1)]);
    }
    return undefined;
  };

  const showPanel = open && (query.trim().length > 0 || recentShown.length > 0);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <Search
        size={variant === "floating" ? 18 : 16}
        className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-charcoal-400 ${variant === "floating" ? "left-4" : "left-3"}`}
      />
      <input
        type="search"
        role="combobox"
        aria-expanded={showPanel}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-label={t("search.label")}
        autoFocus={autoFocus}
        value={query}
        placeholder={placeholder ?? t("search.placeholder")}
        onChange={(e) => {
          setQuery(e.target.value);
          if (!e.target.value) onClear?.();
          setHighlight(0);
          setOpen(true);
        }}
        onFocus={() => {
          if (history) setRecent(getSearchHistory());
          setHighlight(0);
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
        className={`w-full text-charcoal-900 placeholder:text-charcoal-400 [&::-webkit-search-cancel-button]:hidden ${INPUT_STYLES[variant]}`}
      />
      <span className={`absolute top-1/2 -translate-y-1/2 ${variant === "floating" ? "right-3.5" : "right-2.5"}`}>
        {status === "loading" ? (
          <Loader2 size={16} className="animate-spin text-charcoal-400" aria-label={t("search.searching")} />
        ) : (
          query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setOpen(false);
                onClear?.();
              }}
              className="rounded p-0.5 text-charcoal-400 hover:text-charcoal-700"
              aria-label={t("search.clear")}
            >
              <X size={15} />
            </button>
          )
        )}
      </span>

      {showPanel && (
        <div className="absolute left-0 right-0 top-full z-[1300] mt-1.5 overflow-hidden rounded-xl border border-line bg-white shadow-float">
          {recentShown.length > 0 && (
            <div className="flex items-center justify-between px-4 pb-0.5 pt-2.5">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-charcoal-400">{t("search.recent")}</span>
              {!typed && (
                <button
                  type="button"
                  onClick={() => setRecent(clearSearchHistory())}
                  className="rounded text-xs font-medium text-charcoal-500 hover:text-charcoal-900"
                >
                  {t("search.clearAll")}
                </button>
              )}
            </div>
          )}
          {typed && recentShown.length === 0 && status === "idle" && (
            <p className="px-4 py-3 text-sm text-charcoal-500">
              {t("search.minLength", { n: formatDigits(minLength) })}
            </p>
          )}
          {typed && status === "loading" && options.length === 0 && (
            <p className="px-4 py-3 text-sm text-charcoal-500">{t("search.searching")}</p>
          )}
          {typed && status === "empty" && recentShown.length === 0 && (
            <p className="px-4 py-3 text-sm text-charcoal-500">
              {t("search.empty", { query: query.trim() })}
            </p>
          )}
          {typed && status === "error" && <p className="px-4 py-3 text-sm text-red-700">{t("search.error")}</p>}
          {options.length > 0 && (
            <ul id={listId} role="listbox" className="max-h-72 overflow-y-auto py-1">
              {options.map((place, i) => (
                <li key={`${place.recent ? "r" : "s"}-${place.id}`} role="option" aria-selected={i === highlight} className="group relative">
                  <button
                    type="button"
                    onMouseEnter={() => setHighlight(i)}
                    onClick={() => choose(place)}
                    className={`flex w-full items-start gap-3 px-4 py-2.5 text-left ${place.recent ? "pr-11" : ""} ${
                      i === highlight ? "bg-brand-50" : ""
                    }`}
                  >
                    {place.recent ? (
                      <History size={16} className="mt-0.5 shrink-0 text-charcoal-400" aria-label={t("search.recentOne")} />
                    ) : (
                      <MapPin size={16} className="mt-0.5 shrink-0 text-brand-600" />
                    )}
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-charcoal-900">
                        {place.name}
                      </span>
                      <span className="block truncate text-xs text-charcoal-500">
                        {place.description}
                      </span>
                    </span>
                  </button>
                  {place.recent && (
                    <button
                      type="button"
                      onClick={() => {
                        setRecent(removeFromSearchHistory(place.id));
                        setHighlight(0);
                      }}
                      aria-label={t("search.remove", { name: place.name })}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-charcoal-400 hover:bg-paper hover:text-charcoal-700"
                    >
                      <X size={14} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {typed && (
            <p className="border-t border-line px-4 py-1.5 text-[10px] text-charcoal-400">
              {t("search.credit")}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
