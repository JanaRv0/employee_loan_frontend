type Column<T> = {
  header: string;
  render: (item: T) => React.ReactNode;
};

export function DataTable<T>({
  columns,
  rows,
  emptyMessage = 'No records found.',
}: Readonly<{
  columns: Column<T>[];
  rows: T[];
  emptyMessage?: string;
}>) {
  return (
    <div className="admin-table-wrap">
      <div className="table-responsive">
        <table className="table table-hover align-middle mb-0">
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.header}>{column.header}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="text-center py-5" style={{ color: '#64748b' }}>
                  <div className="mb-2" style={{ opacity: 0.45 }}>
                    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                      <circle cx="11" cy="11" r="8" />
                      <line x1="21" y1="21" x2="16.65" y2="16.65" />
                    </svg>
                  </div>
                  <div className="fw-medium">{emptyMessage}</div>
                </td>
              </tr>
            ) : (
              rows.map((row, index) => (
                <tr key={index}>
                  {columns.map((column) => (
                    <td key={column.header}>{column.render(row)}</td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
