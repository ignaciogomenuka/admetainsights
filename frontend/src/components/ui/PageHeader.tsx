interface PageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

export default function PageHeader({ title, subtitle, actions }: PageHeaderProps) {
  return (
    <div
      data-testid="page-header"
      className="flex items-start justify-between px-6 py-4 border-b border-surface-border bg-surface-base flex-shrink-0"
    >
      <div className="min-w-0">
        <h1 className="text-sm font-semibold text-zinc-100 leading-tight truncate">{title}</h1>
        {subtitle && (
          <p className="text-xs text-zinc-500 mt-0.5 truncate">{subtitle}</p>
        )}
      </div>
      {actions && (
        <div className="flex items-center gap-2 ml-4 flex-shrink-0">{actions}</div>
      )}
    </div>
  );
}
