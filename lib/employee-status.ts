import type { Employee } from './types';

export function employeeStatus(employee: Pick<Employee, 'dateOfRetirement' | 'isActive'>): 'Retired' | 'Inactive' | 'Active' {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Colombo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  if (employee.dateOfRetirement && employee.dateOfRetirement.slice(0, 10) <= today) return 'Retired';
  return employee.isActive === false ? 'Inactive' : 'Active';
}
