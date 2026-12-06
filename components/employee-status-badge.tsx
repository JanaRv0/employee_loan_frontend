import { employeeStatus } from '@/lib/employee-status';
import type { Employee } from '@/lib/types';

export function EmployeeStatusBadge({ employee }: { employee: Employee }) {
  const status = employeeStatus(employee);
  return <span className={`badge ${status === 'Active' ? 'bg-success-subtle text-success' : status === 'Retired' ? 'bg-warning-subtle text-warning-emphasis' : 'bg-secondary-subtle text-secondary'}`}>{status}</span>;
}
