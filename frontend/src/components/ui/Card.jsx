export default function Card({ as: Tag = "section", className = "", children, ...props }) {
  return (
    <Tag
      className={`rounded-2xl border border-line bg-white shadow-[0_1px_2px_rgb(0_0_0/0.04)] ${className}`}
      {...props}
    >
      {children}
    </Tag>
  );
}

export function CardHeader({ title, description, action, className = "" }) {
  return (
    <div className={`flex items-start justify-between gap-4 px-5 pt-5 ${className}`}>
      <div className="min-w-0">
        <h2 className="text-base font-semibold text-charcoal-900">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-charcoal-500">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
