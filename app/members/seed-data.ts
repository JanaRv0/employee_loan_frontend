import { apiRequest } from '@/lib/api';
import type { Employee } from '@/lib/types';

const demoEmployees: Partial<Employee>[] = [
  {
    fullName: 'Alice Smith',
    dob: '1990-05-15',
    nicNumber: '901234567V',
    employeeId: 'EMP001',
    marriedStatus: 'SINGLE',
    dateOfJoinAssociation: '2020-01-01',
    dateOfAppointment: '2020-01-15',
    photoUrl: 'https://i.pravatar.cc/150?img=1',
    dateOfRetirement: '',
    department: 'Engineering',
    faculty: 'Computer Science',
  },
  {
    fullName: 'Bob Johnson',
    dob: '1985-11-22',
    nicNumber: '859876543V',
    employeeId: 'EMP002',
    marriedStatus: 'MARRIED',
    dateOfJoinAssociation: '2019-03-10',
    dateOfAppointment: '2019-03-20',
    photoUrl: 'https://i.pravatar.cc/150?img=2',
    dateOfRetirement: '',
    department: 'Marketing',
    faculty: 'Business Administration',
  },
  {
    fullName: 'Charlie Brown',
    dob: '1992-07-01',
    nicNumber: '923456789V',
    employeeId: 'EMP003',
    marriedStatus: 'SINGLE',
    dateOfJoinAssociation: '2021-06-01',
    dateOfAppointment: '2021-06-10',
    photoUrl: 'https://i.pravatar.cc/150?img=3',
    dateOfRetirement: '',
    department: 'Human Resources',
    faculty: 'Management',
  },
  {
    fullName: 'Diana Prince',
    dob: '1988-02-29',
    nicNumber: '887654321V',
    employeeId: 'EMP004',
    marriedStatus: 'DIVORCED',
    dateOfJoinAssociation: '2018-09-01',
    dateOfAppointment: '2018-09-15',
    photoUrl: 'https://i.pravatar.cc/150?img=4',
    dateOfRetirement: '',
    department: 'Finance',
    faculty: 'Economics',
  },
  {
    fullName: 'Eve Adams',
    dob: '1995-09-10',
    nicNumber: '956789012V',
    employeeId: 'EMP005',
    marriedStatus: 'WIDOWED',
    dateOfJoinAssociation: '2022-01-01',
    dateOfAppointment: '2022-01-05',
    photoUrl: 'https://i.pravatar.cc/150?img=5',
    dateOfRetirement: '',
    department: 'Operations',
    faculty: 'Engineering',
  },
];

async function seedDemoData() {
  console.log('Starting to seed demo employee data...');
  for (const employee of demoEmployees) {
    try {
      await apiRequest('/employees', {
        method: 'POST',
        body: JSON.stringify(employee),
        headers: {
          'Content-Type': 'application/json',
        },
      });
      console.log(`Successfully added employee: ${employee.fullName}`);
    } catch (error) {
      console.error(`Failed to add employee ${employee.fullName}:`, error);
    }
  }
  console.log('Demo employee data seeding complete.');
}

seedDemoData().catch((error) => {
  console.error('An error occurred during seeding:', error);
  process.exit(1);
});