export type Role = 'ADMIN' | 'USER';

export interface UserSummary {
  id: number;
  fullName: string;
  email: string;
  role: Role;
  isActive: boolean;
}

export interface Employee {
  id: number;
  fullName: string;
  dob: string;
  nicNumber: string;
  phoneNumber?: string | null;
  gender?: 'MALE' | 'FEMALE' | 'OTHER' | null;
  designation?: string | null;
  designationOther?: string | null;
  grade?: string | null;
  email?: string | null;
  employeeId: string;
  marriedStatus: 'SINGLE' | 'MARRIED' | 'DIVORCED' | 'WIDOWED';
  dateOfJoinAssociation: string;
  dateOfAppointment: string;
  photoUrl?: string | null;
  dateOfRetirement: string;
  department: string;
  faculty: string;
  loanEmployees?: Array<any>;
  deathLoanEmployees?: Array<any>;
}

export interface LoanItem {
  id: number;
  amount: string;
  dateIssued: string;
  employee?: Employee;
  loan?: { loanName: string };
  fundingType?: { fundingName: string };
  toWhom?: string;
  dueAmount?: string;
}

export interface DashboardStats {
  year: number;
  years: number[];
  totalMembers: number;
  activeGeneralLoansCount: number;
  deathLoansCount: number;
}
