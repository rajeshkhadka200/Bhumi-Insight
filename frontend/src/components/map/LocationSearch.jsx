import { useEffect, useId, useRef, useState } from "react";
import { Search, MapPin, Loader2, X } from "lucide-react";
import { useLocationSearch } from "@/hooks/useLocationSearch";

const INPUT_STYLES = {
  default:
    "h-10 rounded-lg border border-line bg-white pl-9 pr-9 text-sm focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20",
  floating:
    "h-12 rounded-xl border-0 bg-white pl-11 pr-10 text-[15px] shadow-lg ring-1 ring-black/5 focus:outline-none focus:ring-2 focus:ring-forest-500/40",
};

/**
 * Place search (Kathmandu Valley only) with suggestions.
 * onSelect({ name, description, position }); onClear() when the text is cleared.
 */
export default function LocationSearch({
  onSelect,
  onClear,
  placeholder = "Search a place in Kathmandu Valley",
  variant = "default",
  className = "",
  autoFocus = false,
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const { status, results, error, minLength } = useLocationSearch(query);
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
    onSelect(place);
  };

  const onKeyDown = (e) => {
    if (e.key === "Escape") return setOpen(false);
    if (!results.length) return undefined;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setHighlight((h) => (h + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlight((h) => (h - 1 + results.length) % results.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      choose(results[Math.min(highlight, results.length - 1)]);
    }
    return undefined;
  };

  const showPanel = open && query.trim().length > 0;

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
        aria-label="Search location"
        autoFocus={autoFocus}
        value={query}
        placeholder={placeholder}
        onChange={(e) => {
          setQuery(e.target.value);
          if (!e.target.value) onClear?.();
          setHighlight(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        className={`w-full text-charcoal-900 placeholder:text-charcoal-400 [&::-webkit-search-cancel-button]:hidden ${INPUT_STYLES[variant]}`}
      />
      <span className={`absolute top-1/2 -translate-y-1/2 ${variant === "floating" ? "right-3.5" : "right-2.5"}`}>
        {status === "loading" ? (
          <Loader2 size={16} className="animate-spin text-charcoal-400" aria-label="Searching" />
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
              aria-label="Clear search"
            >
              <X size={15} />
            </button>
          )
        )}
      </span>

      {showPanel && (
        <div className="absolute left-0 right-0 top-full z-[1300] mt-1.5 overflow-hidden rounded-xl border border-line bg-white shadow-xl">
          {status === "idle" && (
            <p className="px-4 py-3 text-sm text-charcoal-500">
              Type at least {minLength} letters to search.
            </p>
          )}
          {status === "loading" && results.length === 0 && (
            <p className="px-4 py-3 text-sm text-charcoal-500">Searching…</p>
          )}
          {status === "empty" && (
            <p className="px-4 py-3 text-sm text-charcoal-500">
              No places in Kathmandu Valley match “{query.trim()}”.
            </p>
          )}
          {status === "error" && <p className="px-4 py-3 text-sm text-red-700">{error}</p>}
          {results.length > 0 && (
            <ul id={listId} role="listbox" className="max-h-72 overflow-y-auto py-1">
              {results.map((place, i) => (
                <li key={place.id} role="option" aria-selected={i === highlight}>
                  <button
                    type="button"
                    onMouseEnter={() => setHighlight(i)}
                    onClick={() => choose(place)}
                    className={`flex w-full items-start gap-3 px-4 py-2.5 text-left ${
                      i === highlight ? "bg-forest-50" : ""
                    }`}
                  >
                    <MapPin size={16} className="mt-0.5 shrink-0 text-forest-600" />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-charcoal-900">
                        {place.name}
                      </span>
                      <span className="block truncate text-xs text-charcoal-500">
                        {place.description}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="border-t border-line px-4 py-1.5 text-[10px] text-charcoal-400">
            Search by OpenStreetMap Nominatim
          </p>
        </div>
      )}
    </div>
  );
}
