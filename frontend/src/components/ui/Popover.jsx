import { useEffect, useRef, useState } from "react";

/** Minimal click-to-open popover that closes on outside click or Escape. */
// placement: "bottom-right" | "bottom-left" | "left"
const PLACEMENTS = {
  "bottom-right": "top-full right-0 mt-2",
  "bottom-left": "top-full left-0 mt-2",
  left: "right-full top-0 mr-2",
};

export default function Popover({ trigger, children, placement = "bottom-right", className = "" }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      {trigger({ open, toggle: () => setOpen((o) => !o) })}
      {open && (
        <div
          className={`absolute z-[1300] rounded-xl border border-line bg-white shadow-lg ${PLACEMENTS[placement]} ${className}`}
        >
          {typeof children === "function" ? children({ close: () => setOpen(false) }) : children}
        </div>
      )}
    </div>
  );
}
