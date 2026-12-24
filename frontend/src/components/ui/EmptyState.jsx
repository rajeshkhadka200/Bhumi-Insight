export default function EmptyState({ icon: Icon, title, description, action, className = "" }) {
  return (
    <div className={`flex flex-col items-center px-6 py-10 text-center ${className}`}>
      {Icon && (
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-forest-50 text-forest-700">
          <Icon size={22} strokeWidth={1.75} />
        </div>
      )}
      <h3 className="text-[15px] font-semibold text-charcoal-900">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-charcoal-500">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
