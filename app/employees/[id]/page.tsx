import EmployeeProfileClient from './employee-profile-client';

export default async function EmployeeProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  return <EmployeeProfileClient id={resolvedParams.id} />;
}
