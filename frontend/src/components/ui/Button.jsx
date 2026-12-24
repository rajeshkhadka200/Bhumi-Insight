import { Link } from "react-router-dom";

const VARIANTS = {
  primary:
    "bg-forest-800 text-white hover:bg-forest-700 shadow-sm disabled:bg-charcoal-400 disabled:shadow-none",
  secondary:
    "bg-white text-charcoal-900 border border-line hover:bg-paper disabled:text-charcoal-400",
  ghost: "text-charcoal-700 hover:bg-black/5 disabled:text-charcoal-400",
  danger: "text-red-700 hover:bg-red-50 disabled:text-charcoal-400",
};

const SIZES = {
  sm: "h-8 px-3 text-sm gap-1.5",
  md: "h-10 px-4 text-sm gap-2",
  lg: "h-11 px-5 text-[15px] gap-2",
  icon: "h-9 w-9 justify-center",
};

function buttonClasses({ variant = "primary", size = "md", className = "" } = {}) {
  return [
    "inline-flex items-center rounded-lg font-medium transition-colors",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-600",
    "disabled:cursor-not-allowed",
    VARIANTS[variant],
    SIZES[size],
    className,
  ].join(" ");
}

export default function Button({ variant, size, className, href, type = "button", ...props }) {
  const classes = buttonClasses({ variant, size, className });
  if (href) return <Link to={href} className={classes} {...props} />;
  return <button type={type} className={classes} {...props} />;
}
