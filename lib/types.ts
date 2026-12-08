export type Role = 'ADMIN' | 'USER';

export interface UserSummary {
  id: number;
  fullName: string;
  email: string;
  role: Role;
  isActive: boolean;
}

export interface Employee {
  isActive?: boolean;
  id: number;
  fullName?: string | null;
  dob?: string | null;
  nicNumber: string;
  phoneNumber?: string | null;
  gender?: 'MALE' | 'FEMALE' | 'OTHER' | null;
  designation?: string | null;
  grade?: string | null;
  email?: string | null;
  employeeId: string;
  marriedStatus?: 'SINGLE' | 'MARRIED' | 'DIVORCED' | 'WIDOWED' | null;
  dateOfJoinAssociation?: string | null;
  dateOfAppointment?: string | null;
  photoUrl?: string | null;
  dateOfRetirement?: string | null;
  department?: string | null;
  faculty?: string | null;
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
  recipientType?: string | null;
  deathCertificateId?: string | null;
  repaidAmount?: string;
  outstandingAmount?: string;
  dueDate?: string;
  repaymentStatus?: 'OPEN' | 'OVERDUE' | 'PAID';
  createdBy?: { id: number; fullName: string } | null;
}

export interface LoanRepayment {
  id: number;
  amount: string;
  datePaid: string;
  reference?: string | null;
  createdAt: string;
  createdBy?: { id: number; fullName: string } | null;
}

export interface LoanDefinitions {
  loans: Array<{ id: number; loanName: string; maxAmount: string }>;
  fundingTypes: Array<{ id: number; fundingName: string; maxAmount: string }>;
}

export interface DeathLoanPayment {
  id: number;
  amount: string;
  datePaid: string;
  entryType: 'PAYMENT' | 'LEGACY_BALANCE';
  createdBy?: { id: number; fullName: string } | null;
}

export interface DashboardStats {
  year: number;
  years: number[];
  totalMembers: number;
  activeGeneralLoansCount: number;
  medicalLoansCount: number;
  personalLoansCount: number;
  deathLoansCount: number;
}
