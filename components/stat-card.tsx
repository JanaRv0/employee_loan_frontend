export function StatCard({
  label,
  value,
  helper,
  tone = 'indigo',
  icon,
}: Readonly<{
  label: string;
  value: string | number;
  helper?: string;
  tone?: 'indigo' | 'emerald' | 'amber' | 'rose';
  icon?: React.ReactNode;
}>) {
  return (
    <div className="kpi-card p-4 h-100 d-flex flex-column justify-content-between">
      <div className="d-flex align-items-start justify-content-between gap-3">
        <div>
          <div className="text-uppercase fw-bold" style={{ fontSize: '0.72rem', letterSpacing: '0.07em', color: '#786860' }}>
            {label}
          </div>
          <div className="fw-bold mt-2 tabular-nums kpi-value">
            {value}
          </div>
        </div>
        {icon ? <div className={`kpi-icon kpi-icon-${tone}`}>{icon}</div> : null}
      </div>
      {helper ? (
        <div className="mt-3 pt-2 border-top small" style={{ color: '#786860', borderColor: '#f2ebe4' }}>
          {helper}
        </div>
      ) : null}
    </div>
  );
}
