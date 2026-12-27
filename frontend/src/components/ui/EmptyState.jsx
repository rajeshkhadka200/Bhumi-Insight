export default function EmptyState({ icon: Icon, title, description, action, className = "" }) {
  return (
    <div className={`flex flex-col items-center px-6 py-12 text-center ${className}`}>
      {Icon && (
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-subtle text-charcoal-500">
          <Icon size={20} strokeWidth={1.75} />
        </div>
      )}
      <h3 className="text-[15px] font-semibold text-charcoal-900">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm leading-relaxed text-charcoal-500">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
